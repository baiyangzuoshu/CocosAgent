import { EventManager } from '../../FrameWork/manager/EventManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { AppLevel, BundleName, MainMapBg, ModelName, ServiceName, SoundID } from '../Config/Constant';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import CloudFogResources from '../../FrameWork/Fog/CloudFogResources';
import { FogRuntimeConfig } from '../../FrameWork/Fog/FogConfig';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import MainAsset from '../Main/MainAsset';
import MapCloud from '../Main/MapCloud';
import DataManager from '../Manager/DataManager';
import type MapDataModel from '../DataModel/MapDataModel';
import PlayerManager from '../Manager/PlayerManager';
import ErrorMessage from '../ErrorMessage';
import { type LoginResponse } from '../Config/types';

export interface IResHelpService {
    update(): void;
    dispose(): void;
    prepareFogResources(): Promise<void>;
    requestMiniCloudWarmup(): Promise<void>;
    isMiniCloudWarmupReady(): boolean;
    getMiniCloudWarmupProgress(): number;
    requestLockedCloudWarmup(): Promise<boolean>;
}

export default class ResHelpService implements IResHelpService {
    private static readonly MiniCloudStallTimeoutMs = 30000;
    private readonly fogResources = new CloudFogResources();
    private readonly rootNode: cc.Node;
    private readonly ownerComponent: cc.Component;
    private readonly mainAsset: MainAsset;
    private readonly onPreloadDelayElapsedCallback = (): void => this.onPreloadDelayElapsed();
    private soundPreloadRequested = false;
    private preloadVersion = 0;
    private activePreloadVersion = 0;
    private preloading = false;
    private preloadLevel = 0;
    private loginReady = false;
    private mainVisible = false;
    private preloadDelayPending = false;
    private miniCloudWarmupActive = false;
    private silentMiniCloudWarmupActive = false;
    private miniCloudWarmupPromise: Promise<void> | null = null;
    private miniCloudWarmupReady = false;
    private miniCloudWarmupFailed = false;
    private miniCloudAttemptId = 0;
    private miniCloudStagingNode: cc.Node | null = null;
    private miniCloudStallTimer: ReturnType<typeof setTimeout> | null = null;
    private rejectMiniCloudStall: ((error: Error) => void) | null = null;
    private miniCloudWarmupProgress = 0;
    private miniCloudStartedAt = 0;
    private miniCloudLastProgressAt = 0;
    private miniCloudDiagnosticPhase = 'not_started';
    private miniCloudFailureDetails: { [key: string]: string | number | boolean } | null = null;
    private skipMiniCloudWarmupForNewRole = false;
    private largeCloudWarmupKey = '';
    private largeCloudWarmupPromise: Promise<boolean> | null = null;
    private largeCloudWarmupReady = false;
    private largeCloudWarmupActive = false;
    private exitStarted = false;

    update(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const useForegroundBudget =
            this.largeCloudWarmupActive ||
            (!this.silentMiniCloudWarmupActive && (this.mainVisible || this.miniCloudWarmupActive));
        const frameBudget = useForegroundBudget
            ? FogRuntimeConfig.cache.bakeFrameBudgetMs
            : FogRuntimeConfig.cache.backgroundBakeFrameBudgetMs;
        this.fogResources.update(frameBudget);
    }

    public constructor(ownerComponent: cc.Component, mainAsset: MainAsset) {
        this.ownerComponent = ownerComponent;
        this.rootNode = ownerComponent.node;
        this.mainAsset = mainAsset;
        ServiceLocator.register(ServiceName.FogResources, this.fogResources);
        const eventManager = EventManager.getInstance();
        eventManager.on(UIEventName.UILogin_getLoginData, this.onLoginSuccess, this);
        eventManager.on(UIControllerName.UIController_enterMain, this.onEnterMain, this);
        eventManager.on(UIEventName.UIMain_Loaded, this.onMainLoaded, this);
        eventManager.on(UIEventName.levelChanged, this.onLevelChanged, this);
        eventManager.on(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
        eventManager.on(UIControllerName.UIController_uiGame, this.onLeaveMain, this);
        eventManager.on(UIControllerName.UIController_uiGameMist, this.onLeaveMain, this);
        eventManager.on(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
    }

    private onLoginSuccess(responseData: LoginResponse): void {
        if (this.exitStarted) return;
        this.loginReady = true;
        this.skipMiniCloudWarmupForNewRole = responseData?.['role']?.['new_role'] === 0;
        this.schedulePreload();
    }

    public prepareFogResources(): Promise<void> {
        return this.fogResources.prepare();
    }

    public requestMiniCloudWarmup(): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        if (this.skipMiniCloudWarmupForNewRole) {
            this.startSilentMiniCloudWarmup();
            return Promise.resolve();
        }
        if (this.miniCloudWarmupPromise) return this.miniCloudWarmupPromise;
        if (this.miniCloudWarmupReady || this.miniCloudWarmupFailed) return Promise.resolve();
        return this.startMiniCloudWarmup(false);
    }

    private startSilentMiniCloudWarmup(): void {
        if (
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            this.miniCloudWarmupPromise ||
            this.miniCloudWarmupReady ||
            this.miniCloudWarmupFailed
        )
            return;
        void this.startMiniCloudWarmup(true).catch(error => {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            cc.warn('[ResHelpService] silent mini-cloud warmup failed', error);
        });
    }

    private startMiniCloudWarmup(silent: boolean): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        if (this.miniCloudWarmupPromise) return this.miniCloudWarmupPromise;
        if (this.miniCloudWarmupReady || this.miniCloudWarmupFailed) return Promise.resolve();
        this.miniCloudWarmupProgress = 0;
        this.miniCloudStartedAt = Date.now();
        this.miniCloudLastProgressAt = this.miniCloudStartedAt;
        this.miniCloudDiagnosticPhase = 'preparing_fog_resources';
        this.miniCloudFailureDetails = null;
        const attemptId = ++this.miniCloudAttemptId;
        const pending = new Promise<void>((resolve, reject) => {
            this.rejectMiniCloudStall = reject;
            this.resetMiniCloudStallTimer(attemptId);
            void this.preloadMiniClouds(silent, attemptId).then(resolve, reject);
        })
            .catch(error => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return;
                const details = this.miniCloudFailureDetails || this.getMiniCloudFailureDetails();
                this.miniCloudWarmupFailed = true;
                this.miniCloudWarmupProgress = 1;
                ErrorMessage.reportMainEntryError(error, 'mini_cloud_warmup', details);
            })
            .then(() => {
                this.clearMiniCloudStallTimer();
            });
        this.miniCloudWarmupPromise = pending;
        void pending.then(
            () => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return;
                if (this.miniCloudWarmupPromise !== pending) return;
                this.miniCloudWarmupPromise = null;
            },
            () => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return;
                if (this.miniCloudWarmupPromise === pending) this.miniCloudWarmupPromise = null;
            },
        );
        return pending;
    }

    public isMiniCloudWarmupReady(): boolean {
        return this.miniCloudWarmupReady || this.miniCloudWarmupFailed;
    }

    public getMiniCloudWarmupProgress(): number {
        return this.miniCloudWarmupProgress;
    }

    private onEnterMain(): void {
        if (this.exitStarted) return;
        void this.requestLockedCloudWarmup();
    }

    public requestLockedCloudWarmup(): Promise<boolean> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve(false);
        const mapData = DataManager.getInstance()?.getModel<MapDataModel>(ModelName.MapData);
        if (!mapData) return Promise.resolve(false);

        const openedMiniAreaIds = mapData.getOpenedMiniAreaIds();
        const warmupKey = this.getLargeCloudWarmupKey(mapData);
        if (warmupKey === this.largeCloudWarmupKey) {
            if (this.largeCloudWarmupPromise) return this.largeCloudWarmupPromise;
            return Promise.resolve(this.largeCloudWarmupReady);
        }

        this.largeCloudWarmupKey = warmupKey;
        this.largeCloudWarmupReady = false;
        this.largeCloudWarmupActive = true;
        const pending = this.preloadLockedClouds(mapData.area, openedMiniAreaIds).then(
            () => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return false;
                if (this.largeCloudWarmupKey === warmupKey) {
                    this.largeCloudWarmupReady = true;
                }
                return true;
            },
            error => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return false;
                if (this.largeCloudWarmupKey === warmupKey) {
                    cc.warn('[ResHelpService] locked-cloud warmup failed', error);
                }
                return false;
            },
        );
        this.largeCloudWarmupPromise = pending;
        void pending.then(() => {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (this.largeCloudWarmupPromise !== pending) return;
            this.largeCloudWarmupPromise = null;
            this.largeCloudWarmupActive = false;
        });
        return pending;
    }

    private getLargeCloudWarmupKey(mapData: MapDataModel): string {
        const openedMiniAreaIds = mapData.getOpenedMiniAreaIds();
        return `${mapData.area}:${openedMiniAreaIds.sort((left, right) => left - right).join(',')}`;
    }

    private async preloadLockedClouds(maxAreaId: number, openedMiniAreaIds: number[]): Promise<void> {
        let stagingNode: cc.Node | null = null;
        try {
            await this.prepareFogResources();
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (!cc.isValid(this.rootNode, true)) throw new Error('UIRoot was destroyed during locked-cloud warmup');

            stagingNode = new cc.Node('LockedCloudWarmup');
            stagingNode.opacity = 0;
            stagingNode.setPosition(0, MainMapBg.Height * 2);
            stagingNode.parent = this.rootNode;
            stagingNode.addComponent(MainAsset);
            const mapCloud = stagingNode.addComponent(MapCloud);
            mapCloud.initData(stagingNode, maxAreaId, openedMiniAreaIds);

            // Keep the staging map alive until both mini and large cloud Sprites
            // are ready, so UIRoot can hold its loading screen for the full group.
            const miniCloudsReady = await mapCloud.requestWarmup();
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (!miniCloudsReady) throw new Error('Locked-cloud warmup could not initialize the map fog');
            const largeCloudsReady = await mapCloud.waitForLockedLargeCloudsReady();
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (!largeCloudsReady) throw new Error('Locked large-area clouds did not become ready');
            // Replace the prior snapshot while the staging map still owns
            // leases; otherwise trimming may remove an oversized group before
            // UIMain can borrow it.
            this.fogResources.releaseRetainedBakes();
            this.fogResources.retainCachedBakes();
        } finally {
            if (!this.exitStarted && stagingNode && cc.isValid(stagingNode, true)) stagingNode.destroy();
        }
    }

    private async preloadMiniClouds(silent: boolean, attemptId: number): Promise<void> {
        this.miniCloudWarmupActive = !silent;
        this.silentMiniCloudWarmupActive = silent;
        let stagingNode: cc.Node | null = null;
        try {
            await this.prepareFogResources();
            if (this.exitStarted || ResManager.Instance?.isExiting || attemptId !== this.miniCloudAttemptId) return;
            if (!cc.isValid(this.rootNode, true)) throw new Error('UIRoot was destroyed during mini-cloud warmup');

            this.miniCloudDiagnosticPhase = 'loading_map_cloud';
            stagingNode = new cc.Node('MiniCloudWarmup');
            stagingNode.opacity = 0;
            // Opacity does not reliably cascade to the Fog prefab renderers.
            // Shift the entire staging map outside the UIRoot camera while its
            // relative map/fog coordinates stay unchanged for baking.
            stagingNode.setPosition(0, MainMapBg.Height * 2);
            stagingNode.parent = this.rootNode;
            this.miniCloudStagingNode = stagingNode;
            stagingNode.on(MapCloud.MiniCloudProgressEvent, this.onMiniCloudWarmupProgress, this);
            stagingNode.addComponent(MainAsset);
            const mapCloud = stagingNode.addComponent(MapCloud);
            // Login data is not available yet. Warm all authored mini regions
            // in their locked state; region 1 is the only default-open area.
            mapCloud.initData(stagingNode, 1, []);
            const ready = await mapCloud.requestWarmup(true);
            if (this.exitStarted || ResManager.Instance?.isExiting || attemptId !== this.miniCloudAttemptId) return;
            if (!ready) throw new Error('Mini-cloud warmup did not complete');
            this.fogResources.retainCachedBakes();
            this.miniCloudWarmupProgress = 1;
            this.miniCloudWarmupReady = true;
        } catch (error) {
            if (attemptId === this.miniCloudAttemptId) this.miniCloudFailureDetails = this.getMiniCloudFailureDetails();
            throw error;
        } finally {
            if (this.miniCloudStagingNode === stagingNode) this.miniCloudStagingNode = null;
            if (stagingNode && cc.isValid(stagingNode, true)) {
                stagingNode.off(MapCloud.MiniCloudProgressEvent, this.onMiniCloudWarmupProgress, this);
            }
            if (!this.exitStarted) {
                if (stagingNode && cc.isValid(stagingNode, true)) stagingNode.destroy();
                this.miniCloudWarmupActive = false;
                this.silentMiniCloudWarmupActive = false;
            }
        }
    }

    private onMiniCloudWarmupProgress(progress: number): void {
        if (this.exitStarted || !this.rejectMiniCloudStall || !Number.isFinite(progress)) return;
        const nextProgress = Math.max(this.miniCloudWarmupProgress, Math.max(0, Math.min(1, progress)));
        if (nextProgress > this.miniCloudWarmupProgress) {
            this.miniCloudLastProgressAt = Date.now();
            this.resetMiniCloudStallTimer(this.miniCloudAttemptId);
        }
        this.miniCloudWarmupProgress = nextProgress;
    }

    private resetMiniCloudStallTimer(attemptId: number): void {
        if (this.miniCloudStallTimer !== null) clearTimeout(this.miniCloudStallTimer);
        this.miniCloudStallTimer = setTimeout(() => {
            if (this.exitStarted || attemptId !== this.miniCloudAttemptId) return;
            if (typeof document !== 'undefined' && document.hidden) {
                this.resetMiniCloudStallTimer(attemptId);
                return;
            }
            this.miniCloudFailureDetails = this.getMiniCloudFailureDetails();
            this.miniCloudAttemptId++;
            this.miniCloudWarmupActive = false;
            this.silentMiniCloudWarmupActive = false;
            if (this.miniCloudStagingNode && cc.isValid(this.miniCloudStagingNode, true)) {
                this.miniCloudStagingNode.off(MapCloud.MiniCloudProgressEvent, this.onMiniCloudWarmupProgress, this);
                this.miniCloudStagingNode.destroy();
            }
            this.miniCloudStagingNode = null;
            this.rejectMiniCloudStall?.(new Error('Mini-cloud warmup stalled for 30 seconds'));
        }, ResHelpService.MiniCloudStallTimeoutMs);
    }

    private getMiniCloudFailureDetails(): { [key: string]: string | number | boolean } {
        try {
            const now = Date.now();
            const stats = this.fogResources.getStats();
            const mapCloud = this.miniCloudStagingNode?.getComponent(MapCloud);
            return {
                'cloud_phase': this.miniCloudDiagnosticPhase,
                'elapsed_ms': Math.max(0, now - this.miniCloudStartedAt),
                'last_progress_age_ms': Math.max(0, now - this.miniCloudLastProgressAt),
                'mini_progress': this.miniCloudWarmupProgress,
                'silent': this.silentMiniCloudWarmupActive,
                'pending_bake_jobs': stats.pendingJobs,
                'cached_bakes': stats.entries,
                ...(mapCloud ? mapCloud.getMiniCloudDiagnostic() : {}),
            };
        } catch {
            return { 'cloud_phase': this.miniCloudDiagnosticPhase, 'mini_progress': this.miniCloudWarmupProgress };
        }
    }

    private clearMiniCloudStallTimer(): void {
        if (this.miniCloudStallTimer !== null) clearTimeout(this.miniCloudStallTimer);
        this.miniCloudStallTimer = null;
        this.rejectMiniCloudStall = null;
    }

    public dispose(): void {
        this.onPrepareSDKExit();
    }

    private removeEventListeners(): void {
        const eventManager = EventManager.getInstance();
        eventManager.off(UIEventName.UILogin_getLoginData, this.onLoginSuccess, this);
        eventManager.off(UIControllerName.UIController_enterMain, this.onEnterMain, this);
        eventManager.off(UIEventName.UIMain_Loaded, this.onMainLoaded, this);
        eventManager.off(UIEventName.levelChanged, this.onLevelChanged, this);
        eventManager.off(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
        eventManager.off(UIControllerName.UIController_uiGame, this.onLeaveMain, this);
        eventManager.off(UIControllerName.UIController_uiGameMist, this.onLeaveMain, this);
        eventManager.off(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
    }

    private onPrepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.miniCloudAttemptId++;
        this.clearMiniCloudStallTimer();
        this.removeEventListeners();
        this.onLeaveMain();
        this.miniCloudWarmupActive = false;
        this.silentMiniCloudWarmupActive = false;
        this.largeCloudWarmupActive = false;
        this.miniCloudWarmupPromise = null;
        this.largeCloudWarmupPromise = null;
        ServiceLocator.unregister(ServiceName.FogResources, this.fogResources);
        this.fogResources.dispose();
    }

    private onMainLoaded(): void {
        if (this.exitStarted) return;
        this.mainVisible = true;
        this.schedulePreload();
    }

    private onLevelChanged(): void {
        if (this.exitStarted || !this.mainVisible || this.preloadDelayPending) {
            return;
        }
        this.startPreload();
    }

    private onEffectModeChanged(data?: { mode?: number }): void {
        if (this.exitStarted) return;
        const mode = data?.mode ?? PlayerManager.getInstance().gettexiao();
        if (mode === AppLevel.High) {
            this.schedulePreload();
            return;
        }

        this.preloadVersion++;
        this.activePreloadVersion = this.preloadVersion;
        this.preloading = false;
        if (this.preloadDelayPending) {
            this.ownerComponent.unschedule(this.onPreloadDelayElapsedCallback);
            this.preloadDelayPending = false;
        }
        this.mainAsset.releasePreloadedPrefabs();
    }

    private onLeaveMain(): void {
        this.mainVisible = false;
        this.preloadDelayPending = false;
        this.ownerComponent.unschedule(this.onPreloadDelayElapsedCallback);
        this.preloadVersion++;
        this.activePreloadVersion = this.preloadVersion;
        this.preloading = false;
    }

    private schedulePreload(): void {
        if (this.exitStarted || !this.loginReady || !this.mainVisible || this.preloadDelayPending) {
            return;
        }

        this.preloadDelayPending = true;
        this.ownerComponent.scheduleOnce(this.onPreloadDelayElapsedCallback, 5);
    }

    private onPreloadDelayElapsed(): void {
        this.preloadDelayPending = false;
        if (!this.exitStarted && !ResManager.Instance?.isExiting && this.mainVisible) {
            this.preloadSoundAssets();
            this.startPreload();
        }
    }

    private preloadSoundAssets(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || this.soundPreloadRequested) return;
        if (!cc.isValid(this.rootNode, true) || !SoundManager.Instance?.GetSoundMute()) return;

        const bundle = cc.assetManager.getBundle(BundleName.BundleMain);
        if (!bundle) return;
        const soundIds: readonly string[] = [
            SoundID.point,
            SoundID.openUI,
            SoundID.transition,
            SoundID.build,
            SoundID.level1,
            SoundID.level2,
            SoundID.shouqian,
        ];
        const paths = soundIds
            .map((id: string): string => `Sound/${id}`)
            .filter((path: string): boolean => !bundle.get(path, cc.AudioClip));

        this.soundPreloadRequested = true;
        if (!paths.length) return;
        // 可选预热失败时不弹下载提示，下次进入主城只重试未缓存的音效。
        try {
            bundle.load(paths, cc.AudioClip, (error: Error | null): void => {
                if (!error || this.exitStarted || ResManager.Instance?.isExiting) return;
                if (cc.isValid(this.rootNode, true)) this.soundPreloadRequested = false;
            });
        } catch {
            this.soundPreloadRequested = false;
        }
    }

    private startPreload(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const effectLevel = PlayerManager.getInstance().gettexiao();
        const playerLevel = PlayerManager.getInstance().level;
        if (this.preloading) {
            if (playerLevel <= this.preloadLevel) {
                return;
            }

            this.preloadVersion++;
            this.activePreloadVersion = this.preloadVersion;
            this.preloading = false;
        }
        if (!this.loginReady) {
            return;
        }
        if (effectLevel !== AppLevel.High) {
            return;
        }
        if (!cc.isValid(this.rootNode, true)) {
            return;
        }

        const version = ++this.preloadVersion;
        this.activePreloadVersion = version;
        this.preloading = true;
        this.preloadLevel = playerLevel;
        void this.preloadUnlockedPrefabs(version).then(
            () => this.finishPreload(version),
            () => this.finishPreload(version),
        );
    }

    private async preloadUnlockedPrefabs(_version: number): Promise<void> {
        // 还没有分机型，暂不预加载对应模型资源。
    }

    private finishPreload(version: number): void {
        const isActive = this.activePreloadVersion === version;
        if (isActive) {
            this.preloading = false;
        }
    }
}
