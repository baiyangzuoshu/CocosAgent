import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIControllerName } from '../Config/UIEventName';
import MainAsset from '../Main/MainAsset';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ServiceName } from '../Config/Constant';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../Service/SpriteAtlasService';

export interface ModulePreloadResources {
    prefabPaths: string[];
    atlasDocuments: string[];
}

export interface ModulePreloadProvider {
    readonly id: string;
    readonly priority: number;
    readonly triggerEvents: string[];
    readonly releaseEvents: string[];

    isEnabled(): boolean;
    prepare?(): void;
    canPreload?(): boolean;
    getVersion(): string;
    getResources(): ModulePreloadResources;
}

const enum ModulePreloadStatus {
    Idle,
    Queued,
    Loading,
    Ready,
}

interface ModulePreloadState {
    provider: ModulePreloadProvider;
    status: ModulePreloadStatus;
    version: string;
    generation: number;
    promise?: Promise<void>;
    complete?: () => void;
    ownerNode?: cc.Node;
    mainAsset?: MainAsset;
    activeAtlasRetentions: Set<SpriteAtlasRetention>;
    atlasRetentions: Map<string, SpriteAtlasRetention>;
    refreshHandler: () => void;
    releaseHandler: () => void;
}

export default class ModulePreloadService extends UIComponent {
    private readonly states = new Map<string, ModulePreloadState>();
    private readonly pendingModuleIds: string[] = [];
    private readonly maxConcurrentLoads = 2;
    private activeLoadCount = 0;
    private exitStarted = false;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
    }

    public register(provider: ModulePreloadProvider): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || !provider?.id) {
            return;
        }

        this.unregister(provider.id);

        const refreshHandler = () => {
            void this.refresh(provider.id);
        };
        const releaseHandler = () => {
            this.release(provider.id);
        };
        const state: ModulePreloadState = {
            provider,
            status: ModulePreloadStatus.Idle,
            version: '',
            generation: 0,
            activeAtlasRetentions: new Set(),
            atlasRetentions: new Map(),
            refreshHandler,
            releaseHandler,
        };
        this.states.set(provider.id, state);

        for (const eventName of this.getUniqueEventNames(provider.triggerEvents)) {
            this.addUIEventListener(eventName, refreshHandler, this);
        }
        for (const eventName of this.getUniqueEventNames(provider.releaseEvents)) {
            this.addUIEventListener(eventName, releaseHandler, this);
        }

        void this.refresh(provider.id);
    }

    public unregister(moduleId: string): void {
        const state = this.states.get(moduleId);
        if (!state) {
            return;
        }

        for (const eventName of this.getUniqueEventNames(state.provider.triggerEvents)) {
            this.removeUIEventListener(eventName, state.refreshHandler, this);
        }
        for (const eventName of this.getUniqueEventNames(state.provider.releaseEvents)) {
            this.removeUIEventListener(eventName, state.releaseHandler, this);
        }

        this.releaseState(state);
        this.states.delete(moduleId);
    }

    public refresh(moduleId: string): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        const state = this.states.get(moduleId);
        if (!state || !cc.isValid(this.node, true)) {
            return Promise.resolve();
        }

        let enabled = false;
        try {
            enabled = state.provider.isEnabled();
        } catch (error) {
            console.error('[ModulePreloadService] check module failed', moduleId, error);
            return Promise.resolve();
        }

        if (!enabled) {
            return state.promise || Promise.resolve();
        }

        try {
            state.provider.prepare?.();
            if (state.provider.canPreload && !state.provider.canPreload()) {
                return state.promise || Promise.resolve();
            }
        } catch (error) {
            console.error('[ModulePreloadService] prepare module failed', moduleId, error);
            return Promise.resolve();
        }

        let version = '';
        try {
            version = state.provider.getVersion().trim();
        } catch (error) {
            console.error('[ModulePreloadService] get module version failed', moduleId, error);
            return Promise.resolve();
        }

        if (!version) {
            return state.promise || Promise.resolve();
        }

        if (state.version === version && state.status !== ModulePreloadStatus.Idle) {
            return state.promise || Promise.resolve();
        }

        if (state.status !== ModulePreloadStatus.Idle) {
            this.invalidateState(state);
        }

        return this.enqueue(state, version);
    }

    public ensureReady(moduleId: string): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        const promise = this.refresh(moduleId);
        const state = this.states.get(moduleId);
        if (state?.status === ModulePreloadStatus.Queued) {
            this.removePendingModuleId(moduleId);
            this.pendingModuleIds.unshift(moduleId);
            this.pumpQueue();
        }
        return promise;
    }

    public release(moduleId: string): void {
        const state = this.states.get(moduleId);
        if (state) {
            this.releaseState(state);
        }
    }

    public releaseAll(): void {
        this.states.forEach(state => this.releaseState(state));
    }

    private enqueue(state: ModulePreloadState, version: string): Promise<void> {
        state.status = ModulePreloadStatus.Queued;
        state.version = version;
        state.generation++;
        state.promise = new Promise<void>(resolve => {
            state.complete = resolve;
        });

        this.pendingModuleIds.push(state.provider.id);
        this.pendingModuleIds.sort((leftId, rightId) => {
            const leftPriority = this.states.get(leftId)?.provider.priority ?? 0;
            const rightPriority = this.states.get(rightId)?.provider.priority ?? 0;
            return rightPriority - leftPriority;
        });
        this.pumpQueue();
        return state.promise;
    }

    private pumpQueue(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || !cc.isValid(this.node, true)) {
            return;
        }

        while (this.activeLoadCount < this.maxConcurrentLoads && this.pendingModuleIds.length > 0) {
            const moduleId = this.pendingModuleIds.shift();
            if (!moduleId) {
                continue;
            }

            const state = this.states.get(moduleId);
            if (!state || state.status !== ModulePreloadStatus.Queued) {
                continue;
            }

            const generation = state.generation;
            state.status = ModulePreloadStatus.Loading;
            this.activeLoadCount++;

            this.loadState(state, generation).then(
                () => this.finishLoad(state, generation, true),
                error => {
                    console.error('[ModulePreloadService] preload module failed', moduleId, error);
                    this.finishLoad(state, generation, false);
                },
            );
        }
    }

    private async loadState(state: ModulePreloadState, generation: number): Promise<void> {
        const resources = state.provider.getResources();
        const prefabPaths = Array.from(new Set((resources.prefabPaths || []).filter(path => !!path)));
        const atlasDocuments = Array.from(
            new Set((resources.atlasDocuments || []).map(document => document.trim()).filter(document => !!document)),
        );
        const previousDocuments = Array.from(state.atlasRetentions.keys());
        const previousDocumentSet = new Set(previousDocuments);
        const currentDocumentSet = new Set(atlasDocuments);
        const addedDocuments = atlasDocuments.filter(document => !previousDocumentSet.has(document));
        const removedDocuments = previousDocuments.filter(document => !currentDocumentSet.has(document));
        const mainAsset = this.createMainAsset(state);
        const addedRetentions = new Map<string, SpriteAtlasRetention>();
        let committed = false;
        const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);

        try {
            let failed = false;
            let failure: unknown;
            // 等全部分支收口，失败后不会再有晚到的资源取得引用。
            await Promise.all(
                [
                    ...prefabPaths.map(async path => {
                        const prefab = await mainAsset.registerPrefab(path);
                        if (!prefab) {
                            throw new Error(`cannot preload prefab: ${path}`);
                        }
                    }),
                    ...addedDocuments.map(async document => {
                        const retention = await spriteAtlasService.retainSpriteAtlasBatch([document]);
                        if (
                            state.generation !== generation ||
                            this.exitStarted ||
                            ResManager.Instance?.isExiting ||
                            !cc.isValid(this.node, true)
                        ) {
                            retention.release();
                            return;
                        }
                        addedRetentions.set(document, retention);
                        state.activeAtlasRetentions.add(retention);
                    }),
                ].map(load =>
                    load.catch(error => {
                        if (!failed) {
                            failed = true;
                            failure = error;
                        }
                    }),
                ),
            );

            if (failed) {
                throw failure;
            }
            if (
                state.generation !== generation ||
                this.exitStarted ||
                ResManager.Instance?.isExiting ||
                this.states.get(state.provider.id) !== state ||
                !cc.isValid(this.node, true) ||
                !cc.isValid(mainAsset.node, true)
            ) {
                return;
            }

            // 共有图集继续使用旧引用，只有本批次新增的引用需要转交。
            const oldOwnerNode = state.ownerNode;
            state.ownerNode = mainAsset.node;
            state.mainAsset = mainAsset;
            addedRetentions.forEach((retention, document) => state.atlasRetentions.set(document, retention));
            committed = true;
            if (oldOwnerNode && cc.isValid(oldOwnerNode, true)) {
                oldOwnerNode.destroy();
            }
            for (const document of removedDocuments) {
                state.atlasRetentions.get(document)?.release();
                state.atlasRetentions.delete(document);
            }
        } finally {
            addedRetentions.forEach(retention => {
                state.activeAtlasRetentions.delete(retention);
                if (!committed) {
                    retention.release();
                }
            });
            if (!committed) {
                if (cc.isValid(mainAsset.node, true)) {
                    mainAsset.node.destroy();
                }
            }
        }
    }

    private finishLoad(state: ModulePreloadState, generation: number, success: boolean): void {
        this.activeLoadCount = Math.max(0, this.activeLoadCount - 1);

        if (state.generation !== generation) {
            this.pumpQueue();
            return;
        }

        const complete = state.complete;
        state.complete = undefined;
        if (success) {
            state.status = ModulePreloadStatus.Ready;
        } else {
            state.status = ModulePreloadStatus.Idle;
            state.version = '';
            state.promise = undefined;
        }
        complete?.();
        this.pumpQueue();
    }

    private createMainAsset(state: ModulePreloadState): MainAsset {
        const ownerNode = new cc.Node(`ModulePreload_${state.provider.id}`);
        ownerNode.parent = this.node;
        return ownerNode.addComponent(MainAsset);
    }

    private invalidateState(state: ModulePreloadState): void {
        this.removePendingModuleId(state.provider.id);
        state.generation++;

        const complete = state.complete;
        state.complete = undefined;
        complete?.();

        state.status = ModulePreloadStatus.Idle;
        state.version = '';
        state.promise = undefined;
    }

    private releaseState(state: ModulePreloadState): void {
        this.invalidateState(state);
        state.activeAtlasRetentions.forEach(retention => retention.release());
        state.activeAtlasRetentions.clear();
        this.destroyMainAsset(state);
        state.atlasRetentions.forEach(retention => retention.release());
        state.atlasRetentions.clear();
    }

    private destroyMainAsset(state: ModulePreloadState): void {
        const ownerNode = state.ownerNode;
        state.ownerNode = undefined;
        state.mainAsset = undefined;
        if (ownerNode && cc.isValid(ownerNode)) {
            ownerNode.destroy();
        }
    }

    private removePendingModuleId(moduleId: string): void {
        for (let index = this.pendingModuleIds.length - 1; index >= 0; index--) {
            if (this.pendingModuleIds[index] === moduleId) {
                this.pendingModuleIds.splice(index, 1);
            }
        }
    }

    private getUniqueEventNames(eventNames: string[]): string[] {
        return Array.from(new Set((eventNames || []).filter(eventName => !!eventName)));
    }

    protected onDestroy(): void {
        this.exitStarted = true;
        this.releaseAll();
        this.pendingModuleIds.length = 0;
        this.states.clear();
        super.onDestroy();
    }

    private onPrepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.releaseAll();
        this.pendingModuleIds.length = 0;
        this.states.clear();
    }
}
