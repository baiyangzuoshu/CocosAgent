import { FogRuntimeConfig, IS_CREATOR_EDITOR } from './FogConfig';
import CloudFog from './CloudFog';
import FogRegion from './FogRegion';
import PerformanceHUD from './PerformanceHUD';
import type CloudFogResources from './CloudFogResources';
import { ServiceLocator } from '../ServiceLocator';
import { ServiceName } from '../../Scripts/Config/Constant';

interface DebugPanel {
    node: cc.Node;
    refresh: () => void;
}

/** Runtime controller for the fog mask and region unlock lifecycle. */
export default class MapFog extends cc.Component {
    public effectAsset: cc.EffectAsset = null as unknown as cc.EffectAsset;

    public debugShortcuts = FogRuntimeConfig.mapFog.debugShortcuts;

    public showPerformance = FogRuntimeConfig.mapFog.showPerformance;

    public performanceFontSize = FogRuntimeConfig.mapFog.performanceFontSize;

    public speed = FogRuntimeConfig.mapFog.speed;

    public density = FogRuntimeConfig.mapFog.density;

    public cloudScale = FogRuntimeConfig.mapFog.cloudScale;

    public textureSize = FogRuntimeConfig.mapFog.textureSize;

    public unlockDuration = FogRuntimeConfig.mapFog.unlockDuration;

    public clickReveal = FogRuntimeConfig.mapFog.clickReveal;

    public initiallyOpenedRegionIds: string[] = [];

    public initialBakePriorityRegionIds: string[] = [];

    public deferredBakePaused = true;
    public incrementalBaking = false;

    public ready = false;
    private configured = false;
    private failed = false;
    private disposed = false;
    private pending: string[] = [];
    private cover: cc.Graphics = null as unknown as cc.Graphics;
    private fog: CloudFog = null as unknown as CloudFog;
    private ids: string[] = [];
    private debugPanel: DebugPanel = null as unknown as DebugPanel;
    private performanceHUD: PerformanceHUD | null = null;
    private warmupRequested = false;
    private warmupQueued = false;

    public onEnable(): void {
        if (!IS_CREATOR_EDITOR) this.syncPerformanceHUD();
        if (!IS_CREATOR_EDITOR && this.debugPanel) {
            this.debugPanel.node.active = this.debugShortcuts;
        }
    }

    public onDisable(): void {
        if (this.performanceHUD) this.performanceHUD.node.active = false;
        if (!IS_CREATOR_EDITOR && this.debugPanel) {
            this.debugPanel.node.active = false;
        }
    }

    public onLoad(): void {
        if (IS_CREATOR_EDITOR) {
            return;
        }

        // Always apply code-owned defaults. Runtime-created components do not
        // receive Inspector serialization, and old prefabs must not override
        // the fixed FogTool values.
        Object.assign(this, FogRuntimeConfig.mapFog);
        this.ready = false;
        this.pending = [];
        this.failed = false;
        this.cover = this.node.addComponent(cc.Graphics);
        this.cover.fillColor = cc.color(238, 241, 242);
        this.cover.rect(-this.node.width / 2, -this.node.height / 2, this.node.width, this.node.height);
        this.cover.fill();
        this.node.on('unlock-region', this.unlockRegion, this);
        this.syncPerformanceHUD();

        void this.loadEffect();
    }

    private async loadEffect(): Promise<void> {
        try {
            const resources = ServiceLocator.get<CloudFogResources>(ServiceName.FogResources);
            await resources.prepare();
            if (!cc.isValid(this, true) || this.disposed) {
                return;
            }
            this.effectAsset = resources.getEffect();
            this.createFog();
        } catch (error) {
            if (cc.isValid(this, true) && !this.disposed) {
                this.fail(error as Error);
            }
        }
    }

    private regions(): FogRegion[] {
        return this.node.getComponentsInChildren(FogRegion);
    }

    private createFog(): void {
        try {
            if (!this.effectAsset) {
                throw new Error('CloudFog.effect is required by MapFog');
            }
            const node = new cc.Node('FogLayer');
            node.active = false;
            node.group = this.node.group;
            this.node.addChild(node);
            node.setContentSize(this.node.getContentSize());
            node.on('fog-render-error', this.fail, this);
            node.on('region-unlock-finished', this.onRegionUnlockFinished, this);
            this.fog = node.addComponent(CloudFog);
            this.fog.effectAsset = this.effectAsset;
            this.fog.density = this.density;
            this.fog.textureSize = this.textureSize;
            this.fog.deferredBakePaused = this.deferredBakePaused;
            this.fog.incrementalBaking = this.incrementalBaking;
            node.active = true;
            const definitions = this.regions().map(region => region.toFogDefinition(node));
            this.ids = definitions.map(definition => definition.id);
            this.fog.setRegions(definitions, this.initiallyOpenedRegionIds, this.initialBakePriorityRegionIds);
            this.fog.cloudScale = this.getBaseCloudScale();
            this.configured = true;
        } catch (error) {
            this.fail(error as Error);
        }
    }

    private onRegionUnlockFinished(regionId: string): void {
        this.node.emit('region-unlock-finished', regionId);
    }

    private fail(error: Error): void {
        this.ready = false;
        this.configured = false;
        this.failed = true;
        this.pending.length = 0;
        cc.error('MapFog:', error && (error.message || error));
        this.node.emit('fog-error', error);
    }

    public unlockRegion(id: string, duration?: number): boolean {
        if (!this.ready) {
            if (!this.failed && this.pending.indexOf(id) === -1 && (!this.ids.length || this.ids.indexOf(id) !== -1)) {
                this.pending.push(id);
            }
            return false;
        }
        if (!this.fog || !this.fog.unlockRegion(id, duration === undefined ? this.unlockDuration : duration)) {
            return false;
        }
        this.node.emit('region-unlocked', id);
        if (this.debugPanel) {
            this.debugPanel.refresh();
        }
        return true;
    }

    public isRegionUnlocked(id: string): boolean {
        return this.ready && !!this.fog && this.fog.isRegionUnlocked(id);
    }

    public isRegionFullyOpen(id: string): boolean {
        return this.ready && !!this.fog && this.fog.isRegionFullyOpen(id);
    }

    public isFailed(): boolean {
        return this.failed;
    }

    public waitForInitialMiniCloudsReady(): Promise<boolean> {
        if (this.disposed || this.failed || !this.ready || !this.fog) return Promise.resolve(false);
        return this.fog.waitForInitialMiniCloudsReady();
    }

    public waitForInitialLargeCloudsReady(): Promise<boolean> {
        if (this.disposed || this.failed || !this.ready || !this.fog) return Promise.resolve(false);
        return this.fog.waitForInitialLargeCloudsReady();
    }

    public resumeDeferredBaking(allLockedRegionIds: string[] = []): void {
        this.warmupRequested = true;
        // Preserve the full request even if shared artwork has not created CloudFog yet.
        allLockedRegionIds.forEach(id => {
            if (this.initialBakePriorityRegionIds.indexOf(id) === -1) this.initialBakePriorityRegionIds.push(id);
        });
        if (this.fog) {
            this.fog.requestRegionBakes(allLockedRegionIds);
            this.queueRootWarmup();
        }
        this.deferredBakePaused = false;
        if (this.fog) this.fog.deferredBakePaused = false;
    }

    public requestRegionBakes(regionIds: string[]): void {
        if (this.fog) this.fog.requestRegionBakes(regionIds);
    }

    private queueRootWarmup(): void {
        if (!this.warmupRequested || this.warmupQueued || !this.fog || !this.fog.hasMaterial()) return;
        this.fog.prewarmDeferredRegions();
        this.warmupQueued = true;
    }

    public resetProgress(): void {
        if (!this.ready || !this.fog) {
            return;
        }
        this.fog.resetFog();
        if (this.debugPanel) {
            this.debugPanel.refresh();
        }
    }

    public update(_deltaTime: number): void {
        if (IS_CREATOR_EDITOR || this.disposed) return;
        this.syncPerformanceHUD();
        if (!this.fog) return;
        this.fog.density = this.density;
        this.fog.textureSize = this.textureSize;
        this.fog.cloudScale = this.cloudScale;
        if (!this.ready && this.configured && this.fog.hasMaterial()) {
            this.ready = true;
            if (this.cover) {
                this.cover.destroy();
                this.cover = null as unknown as cc.Graphics;
            }
            this.pending.splice(0).forEach(id => this.unlockRegion(id));
            this.node.emit('fog-ready', this);
        }
        this.queueRootWarmup();
        if (this.ready && this.debugShortcuts && !this.debugPanel) {
            this.debugPanel = this.createDebugPanel();
        }
        if (this.debugPanel) {
            this.debugPanel.node.active = this.ready && this.debugShortcuts;
        }
    }

    private getBaseCloudScale(): number {
        return this.cloudScale;
    }

    private syncPerformanceHUD(): void {
        if (this.disposed) return;
        if (this.showPerformance && !this.performanceHUD) {
            const node = new cc.Node('FogPerformance');
            node.active = false;
            node.group = cc.Canvas.instance ? cc.Canvas.instance.node.group : this.node.group;
            node.zIndex = cc.macro.MAX_ZINDEX;
            cc.director.getScene().addChild(node);
            this.performanceHUD = node.addComponent(PerformanceHUD);
        }
        if (this.performanceHUD) {
            this.performanceHUD.initData(this.fog);
            this.performanceHUD.fontSize = this.performanceFontSize;
            this.performanceHUD.node.active = this.showPerformance && this.enabledInHierarchy;
        }
    }

    private createDebugPanel(): DebugPanel {
        const root = new cc.Node('FogDebugPanel');
        root.groupIndex = this.node.groupIndex;
        root.zIndex = cc.macro.MAX_ZINDEX;
        root.setAnchorPoint(0, 0);
        root.setContentSize(310, 160);
        cc.director.getScene().addChild(root);
        root.addComponent(cc.BlockInputEvents);
        const graphics = root.addComponent(cc.Graphics);
        graphics.fillColor = cc.color(20, 27, 35, 230);
        graphics.roundRect(0, 0, 310, 160, 8);
        graphics.fill();

        const titleNode = new cc.Node('Title');
        root.addChild(titleNode);
        titleNode.setPosition(155, 132);
        const title = titleNode.addComponent(cc.Label);
        title.fontSize = 20;
        title.string = '区域调试';

        const button = (data: { name: string; text: string; x: number; y: number; action: () => void }): void => {
            const { name, text, x, y, action } = data;
            const node = new cc.Node(name);
            root.addChild(node);
            node.setPosition(x, y);
            node.setContentSize(130, 40);
            const background = node.addComponent(cc.Graphics);
            background.fillColor = cc.color(57, 83, 104);
            background.roundRect(-65, -20, 130, 40, 7);
            background.fill();
            const labelNode = new cc.Node('Label');
            node.addChild(labelNode);
            const label = labelNode.addComponent(cc.Label);
            label.fontSize = 16;
            label.string = text;
            const buttonComponent = node.addComponent(cc.Button);
            buttonComponent.transition = cc.Button.Transition.NONE;
            node.on('click', () => {
                if (this.ready && this.debugShortcuts && this.enabledInHierarchy) {
                    action();
                }
            });
        };

        button({
            name: 'UnlockNext',
            text: '解锁下一区域',
            x: 80,
            y: 82,
            action: () => {
                const id = this.ids.find(regionId => !this.fog.isRegionUnlocked(regionId));
                if (id !== undefined) {
                    this.unlockRegion(id);
                }
            },
        });
        button({ name: 'Reset', text: '重置进度', x: 230, y: 82, action: () => this.resetProgress() });
        const panel: DebugPanel = {
            node: root,
            refresh: () => undefined,
        };
        return panel;
    }

    public prepareSDKExit(emitDisposedError = false): void {
        if (IS_CREATOR_EDITOR) {
            return;
        }
        if (this.disposed) return;
        this.disposed = true;
        if (emitDisposedError) this.node.emit('fog-error', new Error('MapFog disposed'));
        this.node.off('unlock-region', this.unlockRegion, this);
        if (this.performanceHUD && cc.isValid(this.performanceHUD.node, true)) {
            this.performanceHUD.node.active = false;
            this.performanceHUD.node.destroy();
        }
        this.performanceHUD = null;
        if (this.debugPanel && cc.isValid(this.debugPanel.node, true)) {
            this.debugPanel.node.destroy();
        }
        this.debugPanel = null as unknown as DebugPanel;
        if (this.fog && cc.isValid(this.fog.node, true)) {
            this.fog.node.off('fog-render-error', this.fail, this);
            this.fog.node.off('region-unlock-finished', this.onRegionUnlockFinished, this);
            this.fog.node.destroy();
        }
        if (cc.isValid(this.cover, true)) {
            this.cover.destroy();
        }
        this.ready = false;
        this.pending = null as unknown as string[];
        this.ids = null as unknown as string[];
        this.effectAsset = null as unknown as cc.EffectAsset;
        this.fog = null as unknown as CloudFog;
        this.cover = null as unknown as cc.Graphics;
    }

    public onDestroy(): void {
        this.prepareSDKExit(true);
    }
}
