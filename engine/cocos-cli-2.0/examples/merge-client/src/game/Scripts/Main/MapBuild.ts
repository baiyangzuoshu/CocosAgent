import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    AppLevel,
    BundleName,
    BuildType,
    BuildScale,
    GridHeight,
    GridWidth,
    HapticStyle,
    MainBuildEditType,
    MainMapDepth,
    ModelName,
    LayerZIndex,
    SoundID,
    TaskMain,
} from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type { TBBuilding } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import PlayerManager from '../Manager/PlayerManager';
import type { BuildData } from '../Config/types';
import MainAsset from './MainAsset';
import BuildPlacementGrid from './Build/BuildPlacementGrid';
import MainBuildAccess from './MainBuildAccess';
import { ArtPath } from '../Config/ArtPath';

export interface BuildTaskLockData {
    areaID: number;
    orderID: number;
    imageID: number;
    orderState?: number;
    entranceState?: 'available' | 'inProgress' | 'blocked';
    prerequisiteText?: string;
    buildingID: number;
}

type StaticDecorationOptions = {
    buildData: BuildData;
    itemID: string;
    frame: cc.SpriteFrame | null;
    lotx?: number;
    loty?: number;
};

type SpriteFrameLoadOptions = {
    playUpgradeFx?: boolean;
    upgradeFxOptions?: UpgradeFxOptions;
    allowHidden?: boolean;
};

type UpgradeFxOptions = {
    playUpgradeSound?: boolean;
    renderAboveClouds?: boolean;
    hidePreviousBuild?: boolean;
    notifyFrameReveal?: boolean;
    canApplyFrame?: () => boolean;
    onFrameUpdated?: () => void;
};

type UpgradeFxOverlayContext = {
    layer: cc.Node;
    parent: cc.Node;
    position: cc.Vec2;
    zIndex: number;
};

// FX 挂在地图层，独立销毁时也必须归还本次 prefab 引用。
class BuildCreateFxReference extends cc.Component {
    public releaseCallback: (() => void) | null = null;

    protected onDestroy(): void {
        const release = this.releaseCallback;
        this.releaseCallback = null;
        release?.();
    }
}

type ActiveBuildCreateFx = {
    prefab: cc.Prefab;
    node: cc.Node | null;
    animation: cc.Animation | null;
    onFinished: (() => void) | null;
    reference: BuildCreateFxReference | null;
};

export default class MapBuild extends UIComponent {
    public static findNodeByUid(buildLayer: cc.Node | null | undefined, gitemid: number): cc.Node | undefined {
        if (!buildLayer) {
            return;
        }

        for (const buildNode of buildLayer.children) {
            const mapBuild = buildNode.getComponent(MapBuild);
            if (mapBuild && mapBuild.gitemid === gitemid) {
                return buildNode;
            }
        }

        const preBuild = MapBuild.getPreBuildLayer();
        if (preBuild && preBuild !== buildLayer) {
            for (const buildNode of preBuild.children) {
                const mapBuild = buildNode.getComponent(MapBuild);
                if (mapBuild && mapBuild.gitemid === gitemid) {
                    return buildNode;
                }
            }
        }

        return;
    }

    private static getPreBuildLayer(): cc.Node | null {
        const mainView = UIManager.Instance ? UIManager.Instance.GetUIView(UIName.UIMain) : null;
        const preBuild = mainView ? mainView.getChildByName('preBuild') : null;
        return preBuild && cc.isValid(preBuild) ? preBuild : null;
    }

    // LIFE-CYCLE CALLBACKS:
    public gitemid = 0;
    private buildData: BuildData | null = null;
    private spriteFrameResourcePath: string | null = null;
    private ownedSpriteFramePath: string | null = null;
    private ownedSpriteFrame: cc.SpriteFrame | null = null;
    private spriteFrameLoadPromise: Promise<cc.SpriteFrame | null> | null = null;
    private spriteFrameLoadPath: string | null = null;
    private spriteFrameLoadVersion = 0;
    private entryFrameAttempt = 0;
    private entryFrameState: 'unknown' | 'loading' | 'retry_wait' = 'unknown';
    private pendingUpgradeFrame: { frame: cc.SpriteFrame; finish?: () => void } | null = null;
    private readonly temporarySpriteFrames: cc.SpriteFrame[] = [];
    private spriteFrameReadyCallback: (() => void) | null = null;
    private renderVisible = true;
    private preserveSpriteFrameLoad = false;
    private staticDecoration = false;
    private buildTaskLockData: BuildTaskLockData | null = null;
    private buildTaskLockFaceVersion = 0;
    private buildTaskLockFacePromise: Promise<cc.SpriteFrame | null> = Promise.resolve(null);
    private previewData: BuildData | null = null;
    private moveRollbackData: BuildData | null = null;
    private previewValid = true;
    private touchSize: cc.Size | null = null;
    private moveMode = false;
    private movePreviewParent: cc.Node | null = null;
    private moveModeOriginalSiblingIndex = -1;
    private moveModeOriginalScale: cc.Vec2 | null = null;
    private moveModeMapScale = 1;
    private placementGrid: BuildPlacementGrid | null = null;
    private readonly moveModeSpMinOffsetY = 100;
    private readonly moveModeSpOffsetRatio = 0.18;
    private readonly moveFloatY = 18;
    private readonly moveFloatTime = 0.45;
    private readonly activeUpgradeFxPrefabs: cc.Prefab[] = [];
    private readonly activeUpgradeFxNodes = new Set<cc.Node>();
    private readonly activeCreateFx = new Set<ActiveBuildCreateFx>();
    private upgradeFxOverlayContext: UpgradeFxOverlayContext | null = null;
    private moveFloatBaseY: number | null = null;
    private moveModeRootSpriteWasEnabled: boolean | null = null;
    private renderCullInitialized = false;
    private renderCullBaseActive = true;
    private static readonly MaxSpriteFrameLoadRetries = 2;
    private static readonly SpriteFrameLoadRetryDelayMs = 1000;
    private static readonly BuildUpgradeSoundDelay = 0.75;
    private buildUpgradeFxMaskVisible = false;
    private buildTaskLockListenerRegistered = false;
    private generatorBeamEffect: cc.Node | null = null;
    private generatorBeamEffectLoading = false;
    private generatorBeamEffectLoadVersion = 0;
    private generatorBeamAnime = 0;
    private exitStarted = false;

    onLoad() {
        super.onLoad();
        this.registerBuildTaskLockListener();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.addUIEventListener(UIEventName.Map_MoveBuildFailed, this.onMoveBuildFailed, this);
        this.addUIEventListener(UIEventName.Map_ScaleChanged, this.onMapScaleChanged, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
        this.syncGeneratorBeamEffect();
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.unscheduleAllCallbacks();
        this.generatorBeamEffectLoadVersion++;
        this.buildTaskLockFaceVersion++;
        this.buildTaskLockData = null;
        this.buildTaskLockFacePromise = Promise.resolve(null);
        this.releaseSpriteFrame();
        this.stopMoveFloat();
        this.hidePathGrid();
        this.releaseAllUpgradeFxPrefabs();
        this.activeUpgradeFxNodes.forEach(node => {
            if (cc.isValid(node, true)) node.destroy();
        });
        this.activeUpgradeFxNodes.clear();
        Array.from(this.activeCreateFx).forEach(effect => this.releaseCreateFx(effect));
        this.restoreUpgradeFxOverlay(false);
        this.hideBuildUpgradeFxMask();
        cc.Tween.stopAllByTarget(this.node);
        const spriteNode = this.node.getChildByName('sp');
        if (spriteNode) cc.Tween.stopAllByTarget(spriteNode);
        if (this.generatorBeamEffect && cc.isValid(this.generatorBeamEffect, true)) {
            this.generatorBeamEffect.destroy();
        }
        this.generatorBeamEffect = null;
    }

    deleteBuildEvent() {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (
            mapModel &&
            !MainBuildAccess.canEditBuildOperation({
                mapModel,
                action: MainBuildEditType.Delete,
                buildData: this.buildData,
            })
        ) {
            MainBuildAccess.showBuildEditLockedTip();
            return;
        }

        this.emitUI(UIControllerName.UIController_UIBuildDelete, { gitemid: this.gitemid });
    }

    moveSureBuildEvent() {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (
            mapModel &&
            !MainBuildAccess.canEditBuildOperation({
                mapModel,
                action: MainBuildEditType.Move,
                buildData: this.buildData,
            })
        ) {
            MainBuildAccess.showBuildEditLockedTip();
            return;
        }

        this.setMoveMode(true);
        this.emitUI(UIEventName.Map_BuildMoveStart, { gitemid: this.gitemid });
    }

    public confirmPreviewMove(): boolean {
        if (!this.previewData || !this.buildData) {
            this.setMoveMode(false);
            return false;
        }

        if (!this.previewValid) {
            this.restorePosition();
            return false;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (
            !mapModel ||
            !MainBuildAccess.canEditBuildOperation({
                mapModel,
                action: MainBuildEditType.Move,
                buildData: this.buildData,
                targetArea: this.previewData.area,
                targetX: this.previewData.x,
                targetY: this.previewData.y,
            })
        ) {
            this.restorePosition();
            if (mapModel) {
                MainBuildAccess.showBuildEditLockedTip();
            }
            return false;
        }

        if (this.previewData.x === this.buildData.x && this.previewData.y === this.buildData.y) {
            this.restorePosition();
            return true;
        }

        this.moveRollbackData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(this.buildData);
        mapModel.netMoveBuilding({
            'gitemid': this.gitemid,
            'x': this.previewData.x,
            'y': this.previewData.y,
            'area': this.previewData.area,
        });
        this.buildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(this.previewData);
        this.previewData = null;
        this.setPreviewValid(true);
        this.setMoveMode(false);
        return true;
    }

    infoBuildEvent() {
        this.emitUI(UIEventName.MainTaskGuide_Cancel);
        this.emitUI(UIEventName.Build_ClickInfo, { gitemid: this.gitemid });
        this.emitUI(UIControllerName.UIController_UIBuildInfo, { gitemid: this.gitemid });
    }

    upgradeBuildEvent() {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (
            mapModel &&
            !MainBuildAccess.canEditBuildOperation({
                mapModel,
                action: MainBuildEditType.Upgrade,
                buildData: this.buildData,
            })
        ) {
            MainBuildAccess.showBuildEditLockedTip();
            return;
        }

        this.emitUI(UIEventName.Build_ClickUpgrade, { gitemid: this.gitemid });
        this.emitUI(UIControllerName.UIController_UIBuildUpgrade, { gitemid: this.gitemid });
    }

    public setSelected(active: boolean): void {
        if (this.staticDecoration) {
            return;
        }

        if (!active) {
            this.setMoveMode(false);
        }
    }

    public isStaticDecoration(): boolean {
        return this.staticDecoration;
    }

    public setRenderVisible(visible: boolean, loadSpriteFrame = true, preserveSpriteFrameLoad = false): void {
        if (!this.renderCullInitialized) {
            this.renderCullInitialized = true;
            this.renderCullBaseActive = this.node.active;
        }

        this.renderVisible = visible;
        this.preserveSpriteFrameLoad = preserveSpriteFrameLoad;
        const active = this.renderCullBaseActive && visible;
        if (this.node.active !== active) {
            this.node.active = active;
        }

        if (!visible) {
            if (!preserveSpriteFrameLoad && (this.spriteFrameLoadPromise || this.pendingUpgradeFrame)) {
                this.invalidateSpriteFrameLoad();
            }
            return;
        }

        // 同一可见状态下，缩放结束或上次加载失败后仍需补图。
        const path = this.spriteFrameResourcePath;
        if (loadSpriteFrame && path && !this.getOwnedFrame(path) && !this.getFrameRequest(path)) {
            void this.ensureSpriteFrameLoaded();
        }
    }

    public setSpriteFrameReadyCallback(callback: (() => void) | null): void {
        this.spriteFrameReadyCallback = callback;
    }

    public getAreaID(): number {
        if (!this.buildData) {
            return 0;
        }
        return (
            this.buildData.area ||
            ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(this.buildData.x, this.buildData.y)
        );
    }

    public hasOwnedSpriteFrame(): boolean {
        return !!this.ownedSpriteFrame && cc.isValid(this.ownedSpriteFrame);
    }

    public releaseSpriteFrame(): void {
        this.invalidateSpriteFrameLoad();
        this.temporarySpriteFrames.forEach(frame => {
            if (cc.isValid(frame)) frame.decRef();
        });
        this.temporarySpriteFrames.length = 0;

        const sprite = this.node.getComponent(cc.Sprite);
        const spSprite = this.node.getChildByName('sp')?.getComponent(cc.Sprite);
        if (sprite) (sprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;
        if (spSprite) (spSprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;

        const ownedSpriteFrame = this.ownedSpriteFrame;
        this.ownedSpriteFrame = null;
        this.ownedSpriteFramePath = null;
        if (ownedSpriteFrame && cc.isValid(ownedSpriteFrame)) {
            ownedSpriteFrame.decRef();
        }
    }

    public getDepthBaseWorldY(): number {
        return this.node.convertToWorldSpaceAR(cc.v2(0, 0)).y;
    }

    public initStaticDecoration(options: StaticDecorationOptions): void {
        const { buildData, itemID, frame, lotx = 1, loty = 1 } = options;
        this.staticDecoration = true;
        this.gitemid = 0;
        this.buildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(buildData);
        this.spriteFrameResourcePath = ServiceLocator.get<IMapService>(ServiceName.Map).getDecorationSpriteFramePath(
            itemID,
        );
        this.touchSize = null;
        this.moveMode = false;
        this.applyFallbackSpriteSize(lotx, loty);
        this.applyPosition(buildData, lotx, loty);

        if (frame && this.spriteFrameResourcePath) {
            this.installOwnedSpriteFrame(frame, this.spriteFrameResourcePath);
        } else if (this.renderVisible) {
            void this.ensureSpriteFrameLoaded();
        }

        const lock = this.node.getChildByName('lock');
        if (lock) {
            lock.active = false;
        }
    }

    public isMoveMode(): boolean {
        return this.moveMode;
    }

    public canConfirmMove(): boolean {
        return this.moveMode && this.previewValid;
    }

    public getMoveControlWorldPosition(): cc.Vec2 {
        if (this.moveMode) {
            const currentData = this.previewData || this.buildData;
            if (currentData) {
                this.applyPosition(currentData);
            }
        }
        const size = this.touchSize || this.node.getContentSize();
        const offsetY = this.moveMode ? this.getMoveModeSpOffsetY(size) : 0;
        return this.node.convertToWorldSpaceAR(cc.v2(0, size.height + offsetY));
    }

    public getMapDepthBaseY(): number {
        if (!this.moveMode) {
            return this.node.y;
        }

        const currentData = this.previewData || this.buildData;
        return currentData
            ? ServiceLocator.get<IMapService>(ServiceName.Map).getBuildPosition(currentData).y
            : this.node.y;
    }

    public getMapDepthZIndex(): number {
        if (!this.moveMode) {
            return this.node.zIndex;
        }

        const currentData = this.previewData || this.buildData;
        return currentData ? this.getDepthZIndexForData(currentData) : this.node.zIndex;
    }

    public getMapDepthSiblingIndex(): number {
        return this.moveMode && this.moveModeOriginalSiblingIndex >= 0
            ? this.moveModeOriginalSiblingIndex
            : this.node.getSiblingIndex();
    }

    public setMoveMode(active: boolean): void {
        const rootSprite = this.node.getComponent(cc.Sprite);
        if (active && !this.moveMode) {
            this.moveModeRootSpriteWasEnabled = rootSprite ? rootSprite.enabled : null;
            const mapContent = this.getMapContentNode();
            this.moveModeMapScale = mapContent ? mapContent.scaleX : 1;
            this.moveModeOriginalScale = cc.v2(this.node.scaleX, this.node.scaleY);
        }

        this.moveMode = active;
        this.syncMovePreviewParent(active);
        if (active) {
            this.updateMoveModeScale(this.moveModeMapScale, 0);
        } else {
            cc.Tween.stopAllByTarget(this.node);
            if (this.moveModeOriginalScale) {
                this.node.setScale(this.moveModeOriginalScale.x, this.moveModeOriginalScale.y);
            }
            this.moveModeOriginalScale = null;
        }
        const positionData = active ? this.previewData || this.buildData : this.buildData;
        if (positionData) {
            this.applyPosition(positionData);
        }
        if (rootSprite) {
            if (active) {
                // The root and child `sp` use the same building frame. Keep only the lifted child visible.
                rootSprite.enabled = false;
            } else if (this.moveModeRootSpriteWasEnabled !== null) {
                rootSprite.enabled = this.moveModeRootSpriteWasEnabled;
            }
        }
        if (!active) {
            this.moveModeRootSpriteWasEnabled = null;
            this.moveModeOriginalSiblingIndex = -1;
        }
        this.applyVisualState();
        if (active && positionData) {
            this.refreshPathGrid(positionData);
        } else if (!active) {
            this.hidePathGrid();
        }
    }

    private onMapScaleChanged(data?: { targetScale?: number; duration?: number }): void {
        if (!this.moveMode || typeof data?.targetScale !== 'number') {
            return;
        }
        this.updateMoveModeScale(data.targetScale, data.duration || 0);
    }

    private updateMoveModeScale(mapScale: number, duration: number): void {
        const originalScale = this.moveModeOriginalScale;
        const previewParent = this.movePreviewParent;
        if (!originalScale || !previewParent || !cc.isValid(previewParent, true)) {
            return;
        }

        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const mapContent = this.getMapContentNode();
        if (!buildLayer || !mapContent || !cc.isValid(buildLayer, true) || !cc.isValid(mapContent, true)) {
            return;
        }

        const mapContentScale = mapContent.scaleX || 1;
        const mapScaleRatio = this.getNodeWorldScale(buildLayer) / mapContentScale;
        const previewParentScaleX = this.getNodeWorldScale(previewParent);
        const previewParentScaleY = this.getNodeWorldScale(previewParent, true);
        const scaleX = (originalScale.x * mapScale * mapScaleRatio) / previewParentScaleX;
        const scaleY = (originalScale.y * mapScale * mapScaleRatio) / previewParentScaleY;
        cc.Tween.stopAllByTarget(this.node);
        if (duration > 0) {
            cc.tween(this.node).to(duration, { scaleX, scaleY }, { easing: 'sineInOut' }).start();
            return;
        }
        this.node.setScale(scaleX, scaleY);
    }

    private getMapContentNode(): cc.Node | null {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const mapRoot = buildLayer && buildLayer.parent;
        const mapContent = mapRoot && mapRoot.parent;
        return mapContent && cc.isValid(mapContent, true) ? mapContent : null;
    }

    private getNodeWorldScale(node: cc.Node, useY = false): number {
        const origin = node.convertToWorldSpaceAR(cc.v2(0, 0));
        const unit = node.convertToWorldSpaceAR(useY ? cc.v2(0, 1) : cc.v2(1, 0));
        const deltaX = unit.x - origin.x;
        const deltaY = unit.y - origin.y;
        return Math.sqrt(deltaX * deltaX + deltaY * deltaY) || 1;
    }

    public getData(): BuildData | null {
        return this.buildData ? ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(this.buildData) : null;
    }

    public getMovePreviewData(): BuildData | null {
        const currentData = this.previewData || this.buildData;
        return currentData ? ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(currentData) : null;
    }

    public initBuildTaskLock(data: BuildTaskLockData): void {
        this.registerBuildTaskLockListener();
        this.buildTaskLockData = data;
        const faceVersion = ++this.buildTaskLockFaceVersion;
        const lock = this.node.getChildByName('lock');
        if (lock) {
            lock.active = true;
        }
        const redPoint = lock?.getChildByName('common_icon_gth_red');
        if (redPoint) {
            redPoint.active = this.buildTaskLockData.entranceState === 'available';
        }
        this.buildTaskLockFacePromise = this.loadBuildTaskLockFace(data.imageID, data.orderID, faceVersion);
    }

    public getBuildTaskLockFace(): Promise<cc.SpriteFrame | null> {
        return this.buildTaskLockFacePromise;
    }

    private registerBuildTaskLockListener(): void {
        if (this.buildTaskLockListenerRegistered) {
            return;
        }

        const lock = this.node.getChildByName('lock');
        if (!lock || !lock.getComponent(cc.Button)) {
            return;
        }

        lock.on('click', this.onBuildTaskLockClick, this);
        this.buildTaskLockListenerRegistered = true;
    }

    private async loadBuildTaskLockFace(
        imageID: number,
        orderID: number,
        faceVersion: number,
    ): Promise<cc.SpriteFrame | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting || imageID <= 0 || orderID <= 0) {
            return null;
        }

        let spriteFrame: cc.SpriteFrame | null = null;
        try {
            spriteFrame = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `build/line/${imageID}`,
                cc.SpriteFrame,
            )) as cc.SpriteFrame | null;
        } catch {
            return null;
        }
        if (
            !spriteFrame ||
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            !cc.isValid(this.node, true) ||
            faceVersion !== this.buildTaskLockFaceVersion ||
            this.buildTaskLockData?.orderID !== orderID
        ) {
            return null;
        }

        const lockSprite = this.node.getChildByName('lock')?.getChildByName('sp')?.getComponent(cc.Sprite);
        if (lockSprite) {
            lockSprite.spriteFrame = spriteFrame;
            lockSprite.enabled = true;
        }
        return spriteFrame;
    }

    public getControlWorldPosition(): cc.Vec2 {
        const size = this.touchSize || this.node.getContentSize();
        return this.node.convertToWorldSpaceAR(cc.v2(0, size.height));
    }

    public containsWorldPoint(point: cc.Vec2): boolean {
        if (this.node.getBoundingBoxToWorld().contains(point)) {
            return true;
        }

        const spNode = this.node.getChildByName('sp');
        return !!(spNode && spNode.isValid && spNode.getBoundingBoxToWorld().contains(point));
    }

    public previewMoveTo(gridX: number, gridY: number): boolean {
        if (!this.buildData) return false;

        const preview = ServiceLocator.get<IMapService>(ServiceName.Map).buildPreviewAt(this.buildData, gridX, gridY);
        preview.area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        const placement = ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(preview, this.gitemid);
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const canMove =
            !!mapModel &&
            MainBuildAccess.canEditBuildOperation({
                mapModel,
                action: MainBuildEditType.Move,
                buildData: this.buildData,
                targetArea: preview.area,
                targetX: preview.x,
                targetY: preview.y,
            });
        this.previewData = preview;
        this.applyPosition(preview);
        this.setPreviewValid(placement.ok && canMove);
        if (this.moveMode) {
            this.refreshPathGrid(preview);
        }
        return placement.ok && canMove;
    }

    public restorePosition(): void {
        if (!this.buildData) return;

        this.applyPosition(this.buildData);
        this.previewData = null;
        this.setPreviewValid(true);
        this.setMoveMode(false);
    }

    public updatePosition(buildData: BuildData): void {
        if (!this.buildData) {
            return;
        }

        this.buildData.area = buildData.area;
        this.buildData.x = buildData.x;
        this.buildData.y = buildData.y;
        this.applyPosition(this.buildData);
    }

    private syncMovePreviewParent(active: boolean): void {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const targetParent = active ? MapBuild.getPreBuildLayer() : buildLayer;
        if (!targetParent || !cc.isValid(targetParent)) {
            return;
        }

        if (active && this.node.parent === buildLayer && this.moveModeOriginalSiblingIndex < 0) {
            this.moveModeOriginalSiblingIndex = this.node.getSiblingIndex();
        }

        if (this.node.parent !== targetParent) {
            const worldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
            this.node.parent = targetParent;
            this.node.setPosition(targetParent.convertToNodeSpaceAR(worldPosition));
        }

        if (active) {
            this.movePreviewParent = targetParent;
            return;
        }

        if (this.moveModeOriginalSiblingIndex >= 0) {
            this.node.setSiblingIndex(Math.min(this.moveModeOriginalSiblingIndex, targetParent.children.length - 1));
        }
        this.movePreviewParent = null;
    }

    public updateData(
        buildData: BuildData,
        spriteFrameName?: string,
        playUpgradeFx = true,
    ): Promise<cc.SpriteFrame | null> {
        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
            buildData.id,
        ) as TBBuilding | null;
        const generator =
            config?.type === BuildType.Generator
                ? ServiceLocator.get<IJsonService>(ServiceName.Json)
                      .getTbGeneratorDataList()
                      .find(item => item.series === buildData.id && item.level === buildData.level)
                : undefined;
        this.generatorBeamAnime = Number(generator?.anime) || 0;
        const prevLevel = this.buildData ? this.buildData.level : 0;
        const nextResourcePath = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildSpriteFramePath(
            buildData,
            spriteFrameName,
        );
        const pathChanged = nextResourcePath !== this.spriteFrameResourcePath;
        const hasLevelIncrease = prevLevel > 0 && buildData.level > prevLevel;
        const shouldPlayUpgradeFx = playUpgradeFx && hasLevelIncrease;
        const canPlayUpgradeFx =
            shouldPlayUpgradeFx && this.renderVisible && !!this.ownedSpriteFrame && cc.isValid(this.ownedSpriteFrame);
        this.gitemid = buildData.gitemid;
        this.buildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(buildData);
        this.spriteFrameResourcePath = nextResourcePath;
        this.moveRollbackData = null;
        this.previewData = null;
        this.setMoveMode(false);
        this.setPreviewValid(true);
        this.syncGeneratorBeamEffect();

        if (pathChanged) {
            this.invalidateSpriteFrameLoad();
            if (!canPlayUpgradeFx) {
                this.releaseCurrentSpriteFrame();
            }
        }
        if (!canPlayUpgradeFx) {
            this.applyFallbackSpriteSize(config?.lotx || 1, config?.loty || 1);
        }
        this.applyPosition(buildData);

        if (!nextResourcePath) {
            this.releaseCurrentSpriteFrame();
            return Promise.resolve(null);
        }
        if (
            !pathChanged &&
            this.ownedSpriteFrame &&
            cc.isValid(this.ownedSpriteFrame) &&
            this.ownedSpriteFramePath === nextResourcePath
        ) {
            const currentFrame = this.ownedSpriteFrame;
            if (!canPlayUpgradeFx) {
                return Promise.resolve(currentFrame);
            }

            DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
            return this.playUpgradeFx(currentFrame, true, {
                playUpgradeSound: true,
                renderAboveClouds: true,
                canApplyFrame: () =>
                    !this.exitStarted &&
                    !ResManager.Instance?.isExiting &&
                    cc.isValid(this.node, true) &&
                    this.renderVisible &&
                    this.ownedSpriteFrame === currentFrame &&
                    this.ownedSpriteFramePath === nextResourcePath &&
                    this.spriteFrameResourcePath === nextResourcePath,
            }).then(() => (this.ownedSpriteFrame === currentFrame ? currentFrame : null));
        }
        if (!this.renderVisible) {
            return Promise.resolve(null);
        }

        return this.loadAndInstallSpriteFrame({
            playUpgradeFx: canPlayUpgradeFx,
            upgradeFxOptions: { playUpgradeSound: true, renderAboveClouds: true },
        });
    }

    public ensureSpriteFrameLoaded(): Promise<cc.SpriteFrame | null> {
        if (!this.renderVisible || this.exitStarted || ResManager.Instance?.isExiting) {
            return Promise.resolve(null);
        }
        return this.loadAndInstallSpriteFrame({});
    }

    public getEntrySpriteFramePath(): string | null {
        return this.spriteFrameResourcePath;
    }

    public getEntryBuildID(): number {
        return this.buildData?.id ?? 0;
    }

    public getEntryFrameDiagnostics(): { attempt: number; state: string } {
        return { attempt: this.entryFrameAttempt, state: this.entryFrameState };
    }

    public prepareSpriteFrameForDisplay(): Promise<cc.SpriteFrame | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return Promise.resolve(null);
        }
        return this.loadAndInstallSpriteFrame({ allowHidden: true });
    }

    private async loadSpriteFrameWithRetries(
        resourcePath: string,
        isRequestCurrent: () => boolean,
    ): Promise<cc.SpriteFrame | null> {
        for (let attempt = 0; attempt <= MapBuild.MaxSpriteFrameLoadRetries; attempt++) {
            if (!isRequestCurrent()) return null;

            this.entryFrameAttempt = attempt + 1;
            this.entryFrameState = 'loading';
            let spriteFrame: cc.SpriteFrame | null = null;
            try {
                spriteFrame = await ServiceLocator.get<IMapService>(ServiceName.Map).loadSpriteFrame(resourcePath);
            } catch {}

            if (spriteFrame) {
                return spriteFrame;
            }

            if (!isRequestCurrent()) return null;
            if (attempt >= MapBuild.MaxSpriteFrameLoadRetries) {
                return null;
            }

            const delayMs = MapBuild.SpriteFrameLoadRetryDelayMs * (attempt + 1);
            this.entryFrameState = 'retry_wait';
            await new Promise<void>(resolve => setTimeout(resolve, delayMs));
        }

        return null;
    }

    private getOwnedFrame(resourcePath: string): cc.SpriteFrame | null {
        return this.ownedSpriteFramePath === resourcePath && this.hasOwnedSpriteFrame() ? this.ownedSpriteFrame : null;
    }

    private getFrameRequest(resourcePath: string): Promise<cc.SpriteFrame | null> | null {
        return this.spriteFrameLoadPath === resourcePath ? this.spriteFrameLoadPromise : null;
    }

    private loadAndInstallSpriteFrame(options: SpriteFrameLoadOptions): Promise<cc.SpriteFrame | null> {
        const resourcePath = this.spriteFrameResourcePath;
        if (!resourcePath || this.exitStarted || ResManager.Instance?.isExiting) {
            return Promise.resolve(null);
        }
        const ownedFrame = this.getOwnedFrame(resourcePath);
        if (ownedFrame) return Promise.resolve(ownedFrame);
        const request = this.getFrameRequest(resourcePath);
        if (request) return request;

        const loadVersion = ++this.spriteFrameLoadVersion;
        const loadStartedAt = Date.now();
        const isCurrentRequest = (): boolean =>
            !this.exitStarted &&
            !ResManager.Instance?.isExiting &&
            cc.isValid(this.node, true) &&
            (this.renderVisible || options.allowHidden || this.preserveSpriteFrameLoad) &&
            loadVersion === this.spriteFrameLoadVersion &&
            this.spriteFrameResourcePath === resourcePath;
        let loadPromise: Promise<cc.SpriteFrame | null>;
        loadPromise = this.loadSpriteFrameWithRetries(resourcePath, isCurrentRequest)
            .then(async spriteFrame => {
                if (!spriteFrame) {
                    return null;
                }
                if (!isCurrentRequest()) {
                    spriteFrame.decRef();
                    return null;
                }

                if (options.playUpgradeFx && this.ownedSpriteFrame) {
                    const pending = { frame: spriteFrame };
                    this.pendingUpgradeFrame = pending;
                    const canApplyFrame = (): boolean =>
                        this.pendingUpgradeFrame === pending && this.renderVisible && isCurrentRequest();
                    try {
                        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
                        await this.playUpgradeFx(spriteFrame, true, {
                            playUpgradeSound: true,
                            renderAboveClouds: true,
                            ...options.upgradeFxOptions,
                            canApplyFrame,
                            onFrameUpdated: () => {
                                if (!canApplyFrame()) return;
                                this.pendingUpgradeFrame = null;
                                this.installOwnedSpriteFrame(spriteFrame, resourcePath);
                            },
                        });
                    } finally {
                        if (this.pendingUpgradeFrame === pending) this.releasePendingUpgradeFrame();
                    }
                    return isCurrentRequest() && this.ownedSpriteFrame === spriteFrame ? spriteFrame : null;
                }

                this.installOwnedSpriteFrame(spriteFrame, resourcePath);
                return spriteFrame;
            })
            .catch(error => {
                if (!this.exitStarted && !ResManager.Instance?.isExiting) {
                    console.error('[MapBuild] sprite frame load failed', {
                        gitemid: this.gitemid,
                        path: resourcePath,
                        durationMs: Date.now() - loadStartedAt,
                        error,
                    });
                }
                return null;
            })
            .then(spriteFrame => {
                if (this.spriteFrameLoadPromise === loadPromise) {
                    this.spriteFrameLoadPromise = null;
                    this.spriteFrameLoadPath = null;
                }
                return spriteFrame;
            });

        this.spriteFrameLoadPromise = loadPromise;
        this.spriteFrameLoadPath = resourcePath;
        return loadPromise;
    }

    private installOwnedSpriteFrame(spriteFrame: cc.SpriteFrame, resourcePath: string): void {
        const previousFrame = this.ownedSpriteFrame;
        this.ownedSpriteFrame = spriteFrame;
        this.ownedSpriteFramePath = resourcePath;
        this.setNodeSpriteFrame(spriteFrame);
        if (previousFrame && cc.isValid(previousFrame)) {
            previousFrame.decRef();
        }
        this.spriteFrameReadyCallback?.();
    }

    private releasePendingUpgradeFrame(): void {
        const pending = this.pendingUpgradeFrame;
        if (!pending) return;
        this.pendingUpgradeFrame = null;
        pending.finish?.();
        if (cc.isValid(pending.frame)) pending.frame.decRef();
    }

    private isSpriteFrameRetained(spriteFrame: cc.SpriteFrame): boolean {
        return (
            this.ownedSpriteFrame === spriteFrame ||
            this.pendingUpgradeFrame?.frame === spriteFrame ||
            this.temporarySpriteFrames.indexOf(spriteFrame) >= 0
        );
    }

    private releaseCurrentSpriteFrame(): void {
        const sprite = this.node.getComponent(cc.Sprite);
        const spSprite = this.node.getChildByName('sp')?.getComponent(cc.Sprite);
        if (sprite) (sprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;
        if (spSprite) (spSprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;

        const ownedSpriteFrame = this.ownedSpriteFrame;
        this.ownedSpriteFrame = null;
        this.ownedSpriteFramePath = null;
        if (ownedSpriteFrame && cc.isValid(ownedSpriteFrame)) {
            ownedSpriteFrame.decRef();
        }
    }

    private invalidateSpriteFrameLoad(): void {
        this.spriteFrameLoadVersion++;
        this.spriteFrameLoadPromise = null;
        this.spriteFrameLoadPath = null;
        this.preserveSpriteFrameLoad = false;
        this.releasePendingUpgradeFrame();
    }

    private setNodeSpriteFrame(spriteFrame: cc.SpriteFrame): void {
        const sprite = this.node.getComponent(cc.Sprite);
        if (sprite) {
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            sprite.trim = false;
            sprite.spriteFrame = spriteFrame;
        }
        this.touchSize = spriteFrame.getOriginalSize();
        this.syncSpriteNode(spriteFrame);
    }

    private applyFallbackSpriteSize(lotx: number, loty: number): void {
        const spriteNode = this.node.getChildByName('sp');
        const templateSize = spriteNode ? spriteNode.getContentSize() : cc.size(552, 424);
        const footprintWidth = (lotx + loty) * BuildScale * GridWidth;
        const footprintHeight = (lotx + loty) * BuildScale * GridHeight + 250;
        const fallbackSize = cc.size(
            Math.max(templateSize.width, footprintWidth),
            Math.max(templateSize.height, footprintHeight),
        );
        this.touchSize = fallbackSize;
        this.node.setContentSize(fallbackSize);
        if (spriteNode) {
            const spSprite = spriteNode.getComponent(cc.Sprite);
            if (spSprite && !spSprite.spriteFrame) {
                spriteNode.setContentSize(fallbackSize);
            }
        }
        this.updateGeneratorBeamEffectPosition();
    }

    private onEffectModeChanged(data?: { mode?: number }): void {
        const mode = data?.mode ?? PlayerManager.getInstance().gettexiao();
        this.syncGeneratorBeamEffect(mode);
    }

    private syncGeneratorBeamEffect(mode = PlayerManager.getInstance().gettexiao()): void {
        if (!cc.isValid(this.node)) {
            return;
        }

        const build = this.buildData;
        const config = build
            ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id) as TBBuilding | null)
            : null;
        if (!this.generatorBeamEffect || !cc.isValid(this.generatorBeamEffect)) {
            this.generatorBeamEffect = this.findGeneratorBeamEffect(this.node);
        }
        const effectNode =
            this.generatorBeamEffect && cc.isValid(this.generatorBeamEffect) ? this.generatorBeamEffect : null;
        if (effectNode) {
            this.updateGeneratorBeamEffectPosition();
        }
        if (
            !build ||
            !config ||
            config.type !== BuildType.Generator ||
            build.level <= 0 ||
            this.generatorBeamAnime <= 0
        ) {
            if (effectNode && effectNode.active) {
                effectNode.active = false;
            }
            return;
        }

        const shouldShow = mode === AppLevel.High;
        if (!effectNode) {
            void this.loadGeneratorBeamEffect();
        } else if (effectNode.active !== shouldShow) {
            effectNode.active = shouldShow;
            if (shouldShow) {
                this.restartGeneratorBeamParticles(effectNode);
            }
        }
    }

    private async loadGeneratorBeamEffect(): Promise<void> {
        if (
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            this.generatorBeamEffectLoading ||
            !this.node ||
            !this.node.isValid
        ) {
            return;
        }

        this.generatorBeamEffectLoading = true;
        const loadVersion = ++this.generatorBeamEffectLoadVersion;
        const path = ArtPath['FX_fasheqiguang'].path;
        try {
            const mainView = UIManager.Instance ? UIManager.Instance.GetUIView(UIName.UIMain) : null;
            const mainAsset = mainView ? mainView.getComponent(MainAsset) : null;
            const prefab = mainAsset ? await mainAsset.getPrefab(path) : null;
            if (loadVersion !== this.generatorBeamEffectLoadVersion || !this.node.isValid) {
                return;
            }

            const currentBuild = this.buildData;
            const config = currentBuild
                ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
                      currentBuild.id,
                  ) as TBBuilding | null)
                : null;
            if (
                !currentBuild ||
                currentBuild.level <= 0 ||
                this.generatorBeamAnime <= 0 ||
                !config ||
                config.type !== BuildType.Generator
            ) {
                return;
            }
            if (!prefab) {
                return;
            }

            const effectNode = cc.instantiate(prefab);
            effectNode.name = 'FX_fasheqiguang';
            effectNode.active =
                this.generatorBeamAnime > 0 && PlayerManager.getInstance().gettexiao() === AppLevel.High;
            effectNode.parent = this.node;
            this.generatorBeamEffect = effectNode;
            this.updateGeneratorBeamEffectPosition();
            if (effectNode.active) {
                this.restartGeneratorBeamParticles(effectNode);
            }
        } catch {
            return;
        } finally {
            if (loadVersion === this.generatorBeamEffectLoadVersion) {
                this.generatorBeamEffectLoading = false;
            }
        }
    }

    private findGeneratorBeamEffect(node: cc.Node): cc.Node | null {
        for (const child of node.children) {
            if (child.name === 'FX_fasheqiguang') {
                return child;
            }

            const nestedEffect = this.findGeneratorBeamEffect(child);
            if (nestedEffect) {
                return nestedEffect;
            }
        }
        return null;
    }

    private restartGeneratorBeamParticles(node: cc.Node): void {
        node.getComponents(cc.ParticleSystem).forEach(particleSystem => particleSystem.resetSystem());
        node.children.forEach(child => this.restartGeneratorBeamParticles(child));
    }

    private updateGeneratorBeamEffectPosition(): void {
        const effectNode = this.generatorBeamEffect;
        if (!effectNode || !cc.isValid(this.node) || !cc.isValid(effectNode)) {
            return;
        }
        effectNode.setPosition(cc.v2(0, this.node.height / 2));
    }

    public playBuildCreateFx(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
        SoundManager.Instance.PlaySound(SoundID.buildMap);
        // 根据建筑占地格子大小播放对应的建造星点特效
        const config = this.buildData
            ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(this.buildData.id) as TBBuilding)
            : null;
        let fxPath: string | null = null;
        let fxClip: string | null = null;
        if (config) {
            const lot = config.lotx * config.loty;
            if (lot <= 1) {
                fxPath = ArtPath['FX_jianzaoxingdian1'].path;
                fxClip = ArtPath['FX_jianzaoxingdian1'].clip;
            } else if (lot <= 4) {
                fxPath = ArtPath['FX_jianzaoxingdian2'].path;
                fxClip = ArtPath['FX_jianzaoxingdian2'].clip;
            } else {
                fxPath = ArtPath['FX_jianzaoxingdian3'].path;
                fxClip = ArtPath['FX_jianzaoxingdian3'].clip;
            }
        }

        // 缩放动画期间预加载 FX prefab
        const fxPrefabPromise = fxPath
            ? ResManager.Instance.IE_GetAsset(BundleName.BundleMain, fxPath, cc.Prefab).catch(error => {
                  console.error('[MainMapBuildCreateEffect] load failed', error);
                  return null;
              })
            : null;

        // 原有缩放弹跳动画
        const baseScaleX = this.node.scaleX || 1;
        const baseScaleY = this.node.scaleY || 1;
        cc.Tween.stopAllByTarget(this.node);
        this.node.setScale(baseScaleX * 0.1, baseScaleY * 0.1);
        cc.tween(this.node)
            .to(0.18, { scaleX: baseScaleX * 1.5, scaleY: baseScaleY * 1.5 })
            .to(0.12, { scaleX: baseScaleX, scaleY: baseScaleY })
            .call(() => {
                // 缩放动画播完后，再播放闪光特效
                if (fxPrefabPromise && fxClip) {
                    this.playBuildCreateFxEffect(fxPrefabPromise, fxClip);
                } else {
                    this.emitUI(UIEventName.Map_BuildCreateFxFinished, { gitemid: this.gitemid });
                }
            })
            .start();
    }

    public playOrderCompleteFx(
        beforeFrame?: cc.SpriteFrame,
        emitFinished = false,
        options: UpgradeFxOptions = {},
    ): boolean {
        const sprite = this.node.getComponent(cc.Sprite);
        if (!sprite || !sprite.spriteFrame) {
            return false;
        }

        const newFrame = sprite.spriteFrame;
        if (beforeFrame) {
            this.temporarySpriteFrames.push(beforeFrame);
            sprite.spriteFrame = beforeFrame;
            this.syncSpriteNode(beforeFrame);
        }

        void this.playUpgradeFx(newFrame, emitFinished, {
            ...options,
            notifyFrameReveal: !!beforeFrame && emitFinished,
            onFrameUpdated: () => {
                if (beforeFrame) {
                    const frameIndex = this.temporarySpriteFrames.indexOf(beforeFrame);
                    if (frameIndex >= 0) {
                        this.temporarySpriteFrames.splice(frameIndex, 1);
                        if (cc.isValid(beforeFrame)) {
                            beforeFrame.decRef();
                        }
                    }
                }
            },
        });
        return true;
    }

    public isUpgradeFxPresentationActive(): boolean {
        return this.buildUpgradeFxMaskVisible;
    }

    private async playBuildCreateFxEffect(
        prefabPromise: Promise<cc.Asset | null | undefined>,
        fxClip: string,
    ): Promise<void> {
        const gitemid = this.gitemid;
        let finished = false;
        const isOwnerValid = (): boolean =>
            !this.exitStarted &&
            !ResManager.Instance?.isExiting &&
            cc.isValid(this, true) &&
            cc.isValid(this.node, true);
        const emitFinished = (): void => {
            if (finished) return;
            finished = true;
            if (!isOwnerValid()) return;
            this.scheduleOnce(() => {
                if (isOwnerValid()) {
                    this.emitUI(UIEventName.Map_BuildCreateFxFinished, { gitemid });
                }
            }, 0.1);
        };

        let activeFx: ActiveBuildCreateFx | null = null;
        try {
            const prefab = (await prefabPromise) as cc.Prefab | null;
            if (!isOwnerValid()) return;
            if (!prefab) {
                emitFinished();
                return;
            }
            const placement = this.getMapEffectPlacement(cc.v2(this.node.x, this.node.y + this.node.height / 2));
            if (!placement || !cc.isValid(placement.parent, true) || !placement.parent.activeInHierarchy) {
                emitFinished();
                return;
            }

            prefab.addRef();
            const effect: ActiveBuildCreateFx = {
                prefab,
                node: null,
                animation: null,
                onFinished: null,
                reference: null,
            };
            activeFx = effect;
            this.activeCreateFx.add(effect);
            const finishEffect = (): void => {
                if (!this.activeCreateFx.has(effect)) return;
                this.releaseCreateFx(effect);
                emitFinished();
            };
            const fxNode = cc.instantiate(prefab);
            effect.node = fxNode;
            const reference = fxNode.addComponent(BuildCreateFxReference);
            effect.reference = reference;
            reference.releaseCallback = finishEffect;
            fxNode.parent = placement.parent;
            fxNode.zIndex = LayerZIndex.MapBuildFx;
            fxNode.setPosition(placement.position);
            // 从未激活的组件不会收到 onDestroy，不能依赖它归还引用。
            if (!fxNode.activeInHierarchy) {
                finishEffect();
                return;
            }
            const anim = fxNode.getComponent(cc.Animation);
            effect.animation = anim;
            if (anim) {
                effect.onFinished = finishEffect;
                anim.on('finished', finishEffect, this);
                if (!anim.play(fxClip)) finishEffect();
            } else {
                reference.scheduleOnce(finishEffect, 2);
            }
        } catch (error) {
            if (activeFx) this.releaseCreateFx(activeFx);
            console.error('[MainMapBuildCreateEffect] play failed', error);
            emitFinished();
        }
    }

    private releaseCreateFx(effect: ActiveBuildCreateFx): void {
        if (!this.activeCreateFx.delete(effect)) return;
        if (effect.reference) {
            effect.reference.releaseCallback = null;
            if (cc.isValid(effect.reference, true)) effect.reference.unscheduleAllCallbacks();
        }
        if (effect.animation && effect.onFinished && cc.isValid(effect.animation, true)) {
            effect.animation.off('finished', effect.onFinished, this);
        }
        if (effect.node && cc.isValid(effect.node, true)) effect.node.destroy();
        if (cc.isValid(effect.prefab, true)) effect.prefab.decRef();
        effect.node = null;
        effect.animation = null;
        effect.onFinished = null;
        effect.reference = null;
    }

    private showBuildUpgradeFxMask(): void {
        if (!this.buildUpgradeFxMaskVisible) {
            this.emitUI(UIEventName.UIMain_setMask, true);
        }
        this.buildUpgradeFxMaskVisible = true;
    }

    private hideBuildUpgradeFxMask(): void {
        if (!this.buildUpgradeFxMaskVisible) {
            return;
        }

        this.buildUpgradeFxMaskVisible = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
    }

    private moveBuildAboveClouds(): void {
        const parent = this.node.parent;
        const mapRoot = parent && parent.parent;
        if (!parent || !mapRoot || !cc.isValid(parent) || !cc.isValid(mapRoot)) {
            return;
        }

        const layer = new cc.Node(`upgradeFxOverlay-${this.gitemid}`);
        layer.setAnchorPoint(parent.anchorX, parent.anchorY);
        layer.setContentSize(parent.getContentSize());
        layer.setPosition(parent.position);
        layer.setScale(parent.scaleX, parent.scaleY);
        layer.angle = parent.angle;
        layer.zIndex = LayerZIndex.MapBuildFx;
        layer.parent = mapRoot;

        const context: UpgradeFxOverlayContext = {
            layer,
            parent,
            position: cc.v2(this.node.position.x, this.node.position.y),
            zIndex: this.node.zIndex,
        };
        this.upgradeFxOverlayContext = context;
        this.node.parent = layer;
        this.node.setPosition(context.position);
        this.node.zIndex = context.zIndex;
    }

    private restoreUpgradeFxOverlay(restoreBuild = true): void {
        const context = this.upgradeFxOverlayContext;
        this.upgradeFxOverlayContext = null;
        if (!context) {
            return;
        }

        if (restoreBuild && cc.isValid(this.node) && cc.isValid(context.parent)) {
            this.node.parent = context.parent;
            this.node.setPosition(context.position);
            this.node.zIndex = context.zIndex;
        }
        if (cc.isValid(context.layer)) {
            context.layer.destroy();
        }
    }

    private releaseUpgradeFxPrefab(prefab: cc.Prefab): void {
        const index = this.activeUpgradeFxPrefabs.indexOf(prefab);
        if (index < 0) {
            return;
        }

        this.activeUpgradeFxPrefabs.splice(index, 1);
        prefab.decRef();
    }

    private releaseAllUpgradeFxPrefabs(): void {
        while (this.activeUpgradeFxPrefabs.length > 0) {
            const prefab = this.activeUpgradeFxPrefabs.pop();
            if (prefab && cc.isValid(prefab, true)) {
                prefab.decRef();
            }
        }
    }

    private getMapEffectPlacement(position: cc.Vec2): { parent: cc.Node; position: cc.Vec2 } | null {
        const buildLayer = this.node.parent;
        if (!buildLayer) {
            return null;
        }

        const mapRoot = buildLayer.parent;
        if (!mapRoot) {
            return { parent: buildLayer, position };
        }

        const worldPosition = buildLayer.convertToWorldSpaceAR(position);
        return {
            parent: mapRoot,
            position: mapRoot.convertToNodeSpaceAR(worldPosition),
        };
    }

    private async playUpgradeFx(
        newFrame: cc.SpriteFrame,
        emitEvent = true,
        options: UpgradeFxOptions = {},
    ): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return;
        }
        const pending = this.pendingUpgradeFrame?.frame === newFrame ? this.pendingUpgradeFrame : null;
        const buildRootSprite = this.node.getComponent(cc.Sprite);
        const buildRootSpriteWasEnabled = !!buildRootSprite && buildRootSprite.enabled;
        const buildSpriteNode = this.node.getChildByName('sp');
        const buildSprite = buildSpriteNode?.getComponent(cc.Sprite);
        const buildSpriteWasEnabled = !!buildSprite && buildSprite.enabled;
        if (options.hidePreviousBuild) {
            if (buildRootSprite) buildRootSprite.enabled = false;
            if (buildSprite) buildSprite.enabled = false;
        }
        const restoreBuildSprites = (): void => {
            if (buildRootSprite && cc.isValid(buildRootSprite)) buildRootSprite.enabled = buildRootSpriteWasEnabled;
            if (buildSprite && cc.isValid(buildSprite)) buildSprite.enabled = buildSpriteWasEnabled;
        };
        const eventData = { gitemid: this.gitemid };
        this.showBuildUpgradeFxMask();
        if (emitEvent) {
            this.emitUI(UIEventName.Map_BuildUpgradeFxStarted, eventData);
        }
        let assets: Array<cc.Asset | null | undefined>;
        try {
            assets = await Promise.all([
                ResManager.Instance.IE_GetAsset(BundleName.BundleMain, ArtPath['FX_jianzhushengji'].path, cc.Prefab),
                ResManager.Instance.IE_GetAsset(BundleName.BundleMain, ArtPath['FX_jianzhushengji1'].path, cc.Prefab),
            ]);
        } catch {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (cc.isValid(this.node)) restoreBuildSprites();
            if (
                cc.isValid(this.node) &&
                cc.isValid(newFrame) &&
                this.isSpriteFrameRetained(newFrame) &&
                (!options.canApplyFrame || options.canApplyFrame())
            ) {
                const sprite = this.node.getComponent(cc.Sprite);
                if (sprite) sprite.spriteFrame = newFrame;
                this.syncSpriteNode(newFrame);
                options.onFrameUpdated?.();
                this.hideBuildUpgradeFxMask();
                if (emitEvent) {
                    this.emitUI(UIEventName.Map_BuildUpgradeFxFinished, eventData);
                }
            }
            return;
        }
        if (this.exitStarted || ResManager.Instance?.isExiting || !cc.isValid(this.node)) {
            return;
        }

        const [frontAsset, backAsset] = assets;
        const frontPrefab = frontAsset as cc.Prefab | null;
        const backPrefab = backAsset as cc.Prefab | null;
        if (options.renderAboveClouds) {
            this.moveBuildAboveClouds();
        }
        if (buildSpriteNode) {
            cc.Tween.stopAllByTarget(buildSpriteNode);
            buildSpriteNode.setScale(1);
        }
        const fxEntries: Array<{
            prefab: cc.Prefab;
            node: cc.Node;
            animation: cc.Animation | null;
            clip: string;
        }> = [];
        const buildLayer = this.node.parent;
        const buildCenterHeight = cc.isValid(newFrame) ? newFrame.getOriginalSize().height / 2 : this.node.height / 2;
        const buildCenterWorldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, buildCenterHeight));
        const fxPosition = buildLayer
            ? buildLayer.convertToNodeSpaceAR(buildCenterWorldPosition)
            : cc.v2(this.node.x, this.node.y);
        // Keep the prefab's authored horizontal pivot correction.
        fxPosition.x += 100;
        const fxDepthOffset = MainMapDepth.DepthYScale * 0.5;
        const addFxEntry = (
            prefab: cc.Prefab | null,
            config: { clip: string; diffX?: number; diffY?: number },
            zIndex: number,
        ): void => {
            if (this.exitStarted || ResManager.Instance?.isExiting || !prefab || !buildLayer) {
                return;
            }

            const effectPosition = cc.v2(fxPosition.x + (config.diffX || 0), fxPosition.y + (config.diffY || 0));
            prefab.addRef();
            this.activeUpgradeFxPrefabs.push(prefab);
            const node = cc.instantiate(prefab);
            this.activeUpgradeFxNodes.add(node);
            node.parent = buildLayer;
            node.zIndex = zIndex;
            node.setPosition(effectPosition);
            const animation = node.getComponent(cc.Animation);
            fxEntries.push({
                prefab,
                node,
                animation,
                clip: config.clip,
            });
        };

        addFxEntry(backPrefab, ArtPath['FX_jianzhushengji1'], this.node.zIndex - fxDepthOffset);
        addFxEntry(frontPrefab, ArtPath['FX_jianzhushengji'], this.node.zIndex + fxDepthOffset);

        let finishedCount = 0;
        let finished = false;
        let presentationFinished = false;
        let frameUpdated = false;
        let newBuildScaleInStarted = false;
        let newBuildScaleInFinished = false;
        const finishPresentation = (): void => {
            if (!finished || !newBuildScaleInFinished || presentationFinished) {
                return;
            }

            presentationFinished = true;
            this.restoreUpgradeFxOverlay();
            this.hideBuildUpgradeFxMask();
            if (emitEvent) {
                this.emitUI(UIEventName.Map_BuildUpgradeFxFinished, eventData);
            }
        };
        const playUpgradeSoundAtHammer = (): void => {
            if (!finished) {
                SoundManager.Instance.PlaySound(SoundID.buildUpgrade);
            }
        };
        const updateBuildFrame = (): void => {
            if (frameUpdated) {
                return;
            }

            frameUpdated = true;
            try {
                if (
                    cc.isValid(this.node) &&
                    cc.isValid(newFrame) &&
                    this.isSpriteFrameRetained(newFrame) &&
                    (!options.canApplyFrame || options.canApplyFrame())
                ) {
                    const sprite = this.node.getComponent(cc.Sprite);
                    if (sprite) sprite.spriteFrame = newFrame;
                    this.syncSpriteNode(newFrame);
                    options.onFrameUpdated?.();
                }
            } finally {
                pending?.finish?.();
            }
        };
        const startOldBuildScaleOut = (): void => {
            if (finished || options.hidePreviousBuild || !cc.isValid(buildSpriteNode)) {
                return;
            }

            if (buildRootSprite && buildRootSpriteWasEnabled) {
                buildRootSprite.enabled = false;
            }
            cc.Tween.stopAllByTarget(buildSpriteNode);
            buildSpriteNode.setScale(1);
            cc.tween(buildSpriteNode)
                .to(TaskMain.UpgradeFxOldBuildScaleTime, { scale: 0 }, { easing: 'sineInOut' })
                .start();
        };
        const showNewBuild = (): void => {
            if (newBuildScaleInStarted) {
                return;
            }

            newBuildScaleInStarted = true;
            if (cc.isValid(buildSpriteNode)) {
                cc.Tween.stopAllByTarget(buildSpriteNode);
                buildSpriteNode.setScale(0);
            }
            updateBuildFrame();
            if (cc.isValid(buildSpriteNode)) {
                if (options.hidePreviousBuild && buildSprite) {
                    buildSprite.enabled = buildSpriteWasEnabled;
                }
                if (options.notifyFrameReveal || (options.hidePreviousBuild && buildSprite)) {
                    this.emitUI(UIEventName.Map_BuildUpgradeFxReveal, eventData);
                }
                cc.tween(buildSpriteNode)
                    .to(TaskMain.UpgradeFxOldBuildScaleTime, { scale: 1 }, { easing: 'sineInOut' })
                    .call(() => {
                        if (buildRootSprite && cc.isValid(this.node)) {
                            buildRootSprite.enabled = buildRootSpriteWasEnabled;
                        }
                        newBuildScaleInFinished = true;
                        finishPresentation();
                    })
                    .start();
                return;
            }

            if (buildRootSprite && cc.isValid(this.node)) {
                buildRootSprite.enabled = buildRootSpriteWasEnabled;
            }
            newBuildScaleInFinished = true;
            finishPresentation();
        };
        const finishEntry = (): void => {
            if (finished || this.exitStarted || ResManager.Instance?.isExiting) {
                return;
            }

            finishedCount++;
            if (finishedCount < fxEntries.length) {
                return;
            }

            finished = true;
            this.unschedule(playUpgradeSoundAtHammer);
            this.unschedule(startOldBuildScaleOut);
            if (cc.isValid(buildSpriteNode) && !newBuildScaleInStarted) {
                cc.Tween.stopAllByTarget(buildSpriteNode);
            }
            this.unschedule(showNewBuild);
            this.unschedule(updateBuildFrame);
            for (const entry of fxEntries) {
                if (entry.animation) {
                    entry.animation.off('finished', finishEntry, this);
                }
                this.releaseUpgradeFxPrefab(entry.prefab);
                this.activeUpgradeFxNodes.delete(entry.node);
                if (cc.isValid(entry.node)) {
                    entry.node.destroy();
                }
            }
            if (!frameUpdated) {
                showNewBuild();
            } else {
                updateBuildFrame();
            }
            finishPresentation();
        };

        if (fxEntries.length <= 0) {
            updateBuildFrame();
            restoreBuildSprites();
            this.restoreUpgradeFxOverlay();
            this.hideBuildUpgradeFxMask();
            if (emitEvent) {
                this.emitUI(UIEventName.Map_BuildUpgradeFxFinished, eventData);
            }
            return;
        }

        this.scheduleOnce(playUpgradeSoundAtHammer, MapBuild.BuildUpgradeSoundDelay);
        this.scheduleOnce(startOldBuildScaleOut, TaskMain.UpgradeFxOldBuildScaleDelay);
        this.scheduleOnce(showNewBuild, TaskMain.UpgradeFxOldBuildScaleDelay + TaskMain.UpgradeFxOldBuildScaleTime);

        for (const entry of fxEntries) {
            const animation = entry.animation;
            const animationState = animation ? animation.getAnimationState(entry.clip) : null;
            if (!animation || !animationState) {
                finishEntry();
                continue;
            }

            animation.on('finished', finishEntry, this);
            animation.play(entry.clip);
        }

        // 新图在缩放交接时才归建筑持有，启动特效不能结束本次加载。
        if (!frameUpdated && pending && this.pendingUpgradeFrame === pending) {
            return new Promise<void>(resolve => {
                pending.finish = resolve;
            });
        }
    }

    private onBuildTaskLockClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.buildTaskLockData) {
            return;
        }

        this.emitUI(UIControllerName.UIController_UIBuildTaskTip, this.buildTaskLockData);
    }

    private onMoveBuildFailed(data: { gitemid: number } | null): void {
        if (!data || data.gitemid !== this.gitemid || !this.moveRollbackData) {
            return;
        }

        this.buildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(this.moveRollbackData);
        this.moveRollbackData = null;
        this.previewData = null;
        this.setPreviewValid(true);
        this.setMoveMode(false);
        this.applyPosition(this.buildData);
    }

    private applyPosition(buildData: BuildData, lotx?: number, loty?: number): void {
        const position = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildPosition(buildData, lotx, loty);
        this.node.setAnchorPoint(0.5, 0);
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (this.movePreviewParent && this.node.parent === this.movePreviewParent && buildLayer) {
            const worldPosition = buildLayer.convertToWorldSpaceAR(position);
            this.node.setPosition(this.movePreviewParent.convertToNodeSpaceAR(worldPosition));
            this.node.zIndex = LayerZIndex.BuildPreview;
            return;
        }

        this.node.setPosition(position);
        // 以 x + y 作为主深度，同一深度再按 y 排序。
        this.node.zIndex = this.getDepthZIndexForData(buildData);
        //this.node.scale = BuildScale;
    }

    private getDepthZIndexForData(buildData: BuildData): number {
        const depth = buildData.x + buildData.y;
        return depth * MainMapDepth.DepthScale + buildData.y * MainMapDepth.DepthYScale;
    }

    private syncSpriteNode(frame: cc.SpriteFrame): void {
        const size = frame.getOriginalSize();
        this.node.setContentSize(size);
        this.updateGeneratorBeamEffectPosition();

        const spNode = this.node.getChildByName('sp');
        if (!spNode) {
            return;
        }

        const spSprite = spNode.getComponent(cc.Sprite);
        if (!spSprite) {
            return;
        }

        spSprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        spSprite.trim = false;
        spSprite.spriteFrame = frame;
        spNode.setAnchorPoint(this.node.getAnchorPoint());
        spNode.setContentSize(size);
        spNode.setPosition(cc.v2(0, 0));
    }

    // 移动建筑时显示与新建预览一致的 20 x 20 path 上下文网格。
    private refreshPathGrid(buildData: BuildData): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || !this.moveMode) return;

        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildData.id);
        if (!config) {
            this.hidePathGrid();
            console.error('[MapBuild] missing move grid config', buildData.id);
            return;
        }
        if (!this.placementGrid || !cc.isValid(this.placementGrid, true)) {
            const mainView = UIManager.Instance?.GetUIView(UIName.UIMain);
            if (!mainView || !cc.isValid(mainView, true)) {
                console.error('[MapBuild] main view unavailable for move grid');
                return;
            }
            this.placementGrid = BuildPlacementGrid.getOrCreate(mainView);
        }
        this.placementGrid.show(this, {
            x: buildData.x,
            y: buildData.y,
            lotx: Math.max(1, config.lotx || 1),
            loty: Math.max(1, config.loty || 1),
            ignoreGitemid: this.gitemid,
            showAllAvailable: false,
        });
    }

    private hidePathGrid(): void {
        this.placementGrid?.hide(this);
        this.placementGrid = null;
    }

    private setPreviewValid(valid: boolean): void {
        this.previewValid = valid;
        this.applyVisualState();
    }

    private applyVisualState(): void {
        this.node.opacity = this.previewValid && !this.moveMode ? 255 : 180;
        this.node.color = this.previewValid ? new cc.Color(255, 255, 255, 255) : new cc.Color(255, 90, 90, 255);

        const spNode = this.node.getChildByName('sp');
        if (spNode) {
            const size = this.touchSize || spNode.getContentSize();
            if (this.moveMode) {
                this.playMoveFloat(spNode, this.getMoveModeSpOffsetY(size));
            } else {
                this.stopMoveFloat();
            }
        }
    }

    private playMoveFloat(spNode: cc.Node, baseY: number): void {
        if (this.moveFloatBaseY === baseY) {
            return;
        }

        this.moveFloatBaseY = baseY;
        cc.Tween.stopAllByTarget(spNode);
        spNode.setPosition(cc.v2(0, baseY));
        cc.tween(spNode)
            .repeatForever(
                cc
                    .tween()
                    .to(this.moveFloatTime, { y: baseY + this.moveFloatY })
                    .to(this.moveFloatTime, { y: baseY }),
            )
            .start();
    }

    private stopMoveFloat(): void {
        const spNode = this.node.getChildByName('sp');
        if (!spNode) {
            return;
        }

        cc.Tween.stopAllByTarget(spNode);
        this.moveFloatBaseY = null;
        spNode.setPosition(cc.v2(0, 0));
    }

    private getMoveModeSpOffsetY(size: cc.Size): number {
        return Math.max(this.moveModeSpMinOffsetY, Math.floor(size.height * this.moveModeSpOffsetRatio));
    }

    // update (dt) {}
}
