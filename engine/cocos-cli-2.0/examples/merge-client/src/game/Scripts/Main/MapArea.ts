import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import {
    ServiceName,
    AreaIDMax,
    HapticStyle,
    Items,
    LayerZIndex,
    ModelName,
    MainPrefabPath,
    SoundID,
    TipText,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type { TBArea } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import PlayerManager from '../Manager/PlayerManager';
import { BuildData } from '../Config/types';
import MainAsset from './MainAsset';
import MainBuildAccess from './MainBuildAccess';
import MapBuild from './MapBuild';
import MapCloud from './MapCloud';
import MainTouch from './MainTouch';
import ErrorMessage from '../ErrorMessage';
import { util } from '../../FrameWork/Utils/util';

type AreaUnlockPercentTextLabel = cc.Component & {
    string: string;
    fontSize?: number;
    spacingX?: number;
    font?: cc.Font;
};

type AreaUnlockPercentFontDictionary = {
    getLetterDefinitionForChar: (character: string) => { xAdvance: number } | null;
};

type AreaUnlockPercentLayout = {
    percentNode: cc.Node;
    goldNode: cc.Node;
    numNode: cc.Node;
    goldWidth: number;
    horizontalGap: number;
    horizontalPadding: number;
    groupCenterX: number;
};

export default class MapArea extends UIComponent {
    areaLockTemplate: cc.Prefab | null = null;
    miniLockTemplate: cc.Prefab | null = null;
    buildTaskTemplate: cc.Prefab | null = null;
    private loadingTemplate = false;
    private lastCurArea = -1;
    private lastOrderState = '';
    private areaUnlockMaskActive = false;
    private miniAreaRevealMaskActive = false;
    private miniAreaRevealWaiters: Array<() => void> = [];
    private miniAreaRevealFocusWaiters = new Set<(focused: boolean) => void>();
    private pendingMiniAreaRevealPromise: Promise<void> | null = null;
    private areaLockScaleNode: cc.Node | null = null;
    private areaLockScaleTween: cc.Tween<cc.Node> | null = null;
    private areaLockBaseScaleX = 1;
    private areaLockBaseScaleY = 1;
    private areaLockAppliedMapScale = 0;
    private exitStarted = false;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.onRefreshUI, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_refreshUI, this.onRefreshUI, this);
        this.addUIEventListener(UIEventName.AreaLock_BuyFailed, this.onAreaUnlockFailed, this);
        this.addUIEventListener(UIEventName.Map_MiniAreaOpened, this.onMiniAreaOpened, this);
        this.addUIEventListener(UIEventName.Map_ScaleChanged, this.onMapScaleChanged, this);
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.pendingMiniAreaRevealPromise = null;
        this.miniAreaRevealWaiters.splice(0).forEach(resolve => resolve());
        this.miniAreaRevealFocusWaiters.forEach(resolve => resolve(false));
        this.miniAreaRevealFocusWaiters.clear();
        this.releaseMiniAreaRevealMask();
        if (this.areaUnlockMaskActive) {
            this.areaUnlockMaskActive = false;
            this.emitUI(UIEventName.UIMain_setMask, false);
        }
        this.stopAreaLockScaleTween();
        this.areaLockScaleNode = null;
        this.releaseTemplates();
    }

    public initData(): Promise<void> {
        if (this.exitStarted) return Promise.resolve();
        this.lastCurArea = -1;
        void this.refreshAreas(true, false);
        return this.syncOpenedMiniAreas(true)
            .then(() => this.playCompletedMiniAreaReveal())
            .catch(error => {
                if (this.exitStarted || ResManager.Instance?.isExiting) return;
                ErrorMessage.reportMainEntryError(error, 'main_mini_area');
                console.error('[MapArea] mini-area sync failed', error);
            });
    }

    private onRefreshUI(): void {
        this.refreshAreas(false);
    }

    private onMiniAreaOpened(): void {
        void this.refreshAreas(true, false);
    }

    public playCompletedMiniAreaReveal(): Promise<void> {
        if (this.exitStarted) return Promise.resolve();
        if (this.areaUnlockMaskActive) {
            return new Promise<void>(resolve => this.miniAreaRevealWaiters.push(resolve));
        }
        if (this.pendingMiniAreaRevealPromise) {
            return this.pendingMiniAreaRevealPromise.then(
                () => this.playCompletedMiniAreaReveal(),
                () => this.playCompletedMiniAreaReveal(),
            );
        }

        const revealPromise = this.playPendingMiniAreaReveals();
        this.pendingMiniAreaRevealPromise = revealPromise;
        void revealPromise.then(
            () => this.clearPendingMiniAreaReveal(revealPromise),
            () => this.clearPendingMiniAreaReveal(revealPromise),
        );
        return revealPromise;
    }

    public waitForPendingMiniAreaReveal(): Promise<void> {
        return this.pendingMiniAreaRevealPromise || Promise.resolve();
    }

    private clearPendingMiniAreaReveal(revealPromise: Promise<void>): void {
        if (this.pendingMiniAreaRevealPromise === revealPromise) {
            this.pendingMiniAreaRevealPromise = null;
        }
    }

    public focusMiniAreaForTask(taskId: number): boolean {
        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId);
        const miniAreaId = Number(task?.miniarea) || 0;
        if (miniAreaId <= 0 || miniAreaId === 99) return false;

        const mapCloud = this.node.getComponent(MapCloud);
        const target = mapCloud?.getMiniAreaFocusTarget(miniAreaId);
        const mainTouch = this.node.getComponent(MainTouch);
        if (!target || target.unlocked || !mainTouch) return false;

        mainTouch.cancelGuideCameraAnimation();
        mainTouch.focusGuideLayerPoint(target.mapWorld, target.position);
        return true;
    }

    private async syncOpenedMiniAreas(isInitialSync = false): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | null;
        const mapCloud = this.node.getComponent(MapCloud);
        if (!taskModel || !mapCloud) {
            return;
        }

        const miniAreaIds = taskModel.getOpenedMiniAreaIds();
        await mapCloud.syncOpenedMiniAreas(miniAreaIds, false, miniAreaId => {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            this.emitUI(UIEventName.Map_MiniAreaOpened, { miniAreaId });
        });
        if (!this.exitStarted && !ResManager.Instance?.isExiting && this.node && cc.isValid(this.node, true)) {
            const succeeded = miniAreaIds.every(miniAreaId => mapCloud.getMiniAreaFocusTarget(miniAreaId)?.unlocked);
            this.emitUI(UIEventName.Map_MiniAreaSyncFinished, { succeeded, isInitialSync });
        }
    }

    private async playPendingMiniAreaReveals(): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel | null;
        const mapCloud = this.node.getComponent(MapCloud);
        if (!mapModel || !mapCloud) {
            return;
        }

        const pendingMiniAreaIds = mapModel.getPendingMiniAreaRevealIds();
        if (pendingMiniAreaIds.length === 0) {
            return;
        }

        this.acquireMiniAreaRevealMask();
        const mainTouch = this.node.getComponent(MainTouch);
        try {
            mainTouch?.setMiniAreaRevealCameraLocked(true);
            for (const miniAreaId of pendingMiniAreaIds) {
                const target = mapCloud.getMiniAreaFocusTarget(miniAreaId);
                if (!target) {
                    continue;
                }
                if (target.unlocked) {
                    mapModel.completeMiniAreaReveal(miniAreaId);
                    continue;
                }

                const focused = await this.focusMiniAreaBeforeReveal(target);
                if (
                    !focused ||
                    this.exitStarted ||
                    this.areaUnlockMaskActive ||
                    ResManager.Instance?.isExiting ||
                    !cc.isValid(this.node, true)
                ) {
                    return;
                }

                await mapCloud.syncOpenedMiniAreas([miniAreaId], true);
                if (this.exitStarted || ResManager.Instance?.isExiting || !cc.isValid(this.node, true)) {
                    return;
                }
                if (mapCloud.getMiniAreaFocusTarget(miniAreaId)?.unlocked) {
                    mapModel.completeMiniAreaReveal(miniAreaId);
                    this.emitUI(UIEventName.Map_MiniAreaOpened, { miniAreaId });
                }
            }
        } finally {
            try {
                mainTouch?.setMiniAreaRevealCameraLocked(false);
            } finally {
                this.releaseMiniAreaRevealMask();
            }
        }
    }

    private acquireMiniAreaRevealMask(): void {
        if (this.miniAreaRevealMaskActive) return;
        this.miniAreaRevealMaskActive = true;
        this.emitUI(UIEventName.UIMain_setMask, true);
    }

    private releaseMiniAreaRevealMask(): void {
        if (!this.miniAreaRevealMaskActive) return;
        this.miniAreaRevealMaskActive = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
    }

    private focusMiniAreaBeforeReveal(target: { mapWorld: cc.Node; position: cc.Vec2 }): Promise<boolean> {
        const mainTouch = this.node.getComponent(MainTouch);
        if (!mainTouch || !target.mapWorld || !target.mapWorld.isValid) {
            return Promise.resolve(false);
        }

        return new Promise<boolean>(resolve => {
            const finish = (focused: boolean): void => {
                if (!this.miniAreaRevealFocusWaiters.delete(finish)) {
                    return;
                }
                resolve(focused);
            };
            this.miniAreaRevealFocusWaiters.add(finish);
            mainTouch.focusGuideLayerPointAnimatedWithCancel({
                layerNode: target.mapWorld,
                localPoint: target.position,
                onComplete: () => finish(true),
                onCancel: () => finish(false),
            });
        });
    }

    private onAreaUnlockFailed(): void {
        this.releaseAreaUnlockMask();
    }

    private async refreshAreas(force: boolean, syncMiniAreas = force): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting || !this.node || !this.node.isValid) {
            return;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            return;
        }
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | null;
        const currentTask = taskModel?.curLineTask;
        if (syncMiniAreas) {
            void this.syncOpenedMiniAreas(true)
                .then(() => this.playPendingMiniAreaReveals())
                .catch(error => console.error('[MapArea] mini-area sync failed', error));
        }

        const needsBuildTaskTemplate = this.getBuildTaskAreas().some(area => area.id <= mapModel.area);
        if (!this.areaLockTemplate || !this.miniLockTemplate || (needsBuildTaskTemplate && !this.buildTaskTemplate)) {
            if (this.loadingTemplate) {
                return;
            }

            this.loadingTemplate = true;
            try {
                if (!this.areaLockTemplate) {
                    this.areaLockTemplate = await this.loadTemplate(MainPrefabPath.MainAreaLock);
                }
                this.miniLockTemplate =
                    this.miniLockTemplate || (await this.loadTemplate(MainPrefabPath.MainMiniAreaLock));
                if (needsBuildTaskTemplate && !this.buildTaskTemplate) {
                    this.buildTaskTemplate = await this.loadTemplate(MainPrefabPath.MainBuildTask);
                }
            } finally {
                this.loadingTemplate = false;
            }
        }
        if (this.exitStarted || ResManager.Instance?.isExiting) return;

        const curArea = mapModel.area;
        const previousCurArea = this.lastCurArea;
        const shouldPlayUnlockCloud = !force && previousCurArea >= 0 && previousCurArea < curArea;
        const areaState = [
            mapModel.buildOrder,
            mapModel.buildOrderState,
            currentTask?.task_id || 0,
            currentTask?.status || 0,
            currentTask?.count || 0,
        ].join('_');
        if (!force && this.lastCurArea === curArea && this.lastOrderState === areaState) {
            return;
        }

        if (shouldPlayUnlockCloud) {
            this.acquireAreaUnlockMask();
            this.emitUI(UIEventName.Map_AreaUnlockFxStarted, { areaID: curArea });
        }

        let unlockAnimation: Promise<void> | null = null;
        let unlockAnimationFinished = false;
        try {
            this.lastCurArea = curArea;
            this.lastOrderState = areaState;
            this.clearMapWorldOverlayNodes();
            if (shouldPlayUnlockCloud) {
                unlockAnimation = this.playAreaUnlockAnimation(curArea);
            }
            await this.createAreaLock(curArea, mapModel);
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            await this.createBuildTaskEntrances(mapModel);
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            await this.createMiniAreaLock(mapModel, taskModel);
            if (this.exitStarted || ResManager.Instance?.isExiting) return;

            if (unlockAnimation) {
                await unlockAnimation;
                unlockAnimationFinished = true;
            }
        } finally {
            if (shouldPlayUnlockCloud) {
                this.releaseAreaUnlockMask();
            }
        }

        if (unlockAnimationFinished) {
            this.emitUI(UIEventName.Map_AreaUnlockFxFinished, { areaID: curArea });
        }
    }

    private async createAreaLock(curArea: number, mapModel: MapDataModel): Promise<void> {
        if (!this.areaLockTemplate) return;

        const targetArea = this.getNextLockedArea(curArea);
        if (targetArea <= 0 || AreaIDMax === targetArea) return;

        const centerPos = this.getAreaCenterPosition(targetArea);
        if (!centerPos) return;

        const mapWorld = await this.waitForMapWorld();
        if (!mapWorld) return;
        const lockPosition = this.convertMapPositionToMapWorld(mapWorld, centerPos);
        if (!lockPosition) return;

        const areaLockNode = cc.instantiate(this.areaLockTemplate);
        const areaLockScaleNode = new cc.Node(`areaLock_area_${targetArea}`);
        areaLockScaleNode.anchorX = areaLockNode.anchorX;
        areaLockScaleNode.anchorY = areaLockNode.anchorY;
        areaLockScaleNode.parent = mapWorld;
        areaLockScaleNode.setPosition(lockPosition);
        areaLockScaleNode.zIndex = LayerZIndex.AreaLock;
        areaLockNode.name = 'areaLockContent';
        areaLockNode.parent = areaLockScaleNode;
        areaLockNode.setPosition(cc.v2());
        this.areaLockScaleNode = areaLockScaleNode;
        this.areaLockBaseScaleX = areaLockScaleNode.scaleX;
        this.areaLockBaseScaleY = areaLockScaleNode.scaleY;
        this.areaLockAppliedMapScale = 0;
        this.updateAreaLockScale();

        const isCurrentAreaUnlockTask = MainBuildAccess.canUnlockArea(mapModel, targetArea);
        const areaConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(targetArea);
        const lockNode = areaLockNode.getChildByName('lock');
        if (lockNode) {
            lockNode.active = !isCurrentAreaUnlockTask;
        }

        const areaNameNode = areaLockNode.getChildByName('text');
        if (areaNameNode) {
            areaNameNode.active = true;
            const areaNameLabel = (areaNameNode.getComponent(cc.Label) ||
                areaNameNode.getComponent('cc.LabelSDF')) as cc.Label | null;
            if (areaNameLabel && areaConfig) areaNameLabel.string = `解锁:${areaConfig.name}`;
        }

        const loadingNode = areaLockNode.getChildByName('loading');
        if (loadingNode) {
            loadingNode.active = isCurrentAreaUnlockTask;
            const areaCoin = areaConfig?.coin[0];
            const percentLayout = this.createAreaUnlockPercentLayout(loadingNode);
            const coinNumNode = loadingNode.getChildByName('percent')?.getChildByName('num');
            const coinNumLabel = coinNumNode
                ? ((coinNumNode.getComponent(cc.Label) || coinNumNode.getComponent('cc.LabelSDF')) as cc.Label | null)
                : null;
            if (coinNumLabel && areaCoin) {
                coinNumLabel.string = `${util.formatToWan(PlayerManager.getInstance().getItemNum(Items.Coin))}/${areaCoin.num}`;
                this.updateAreaUnlockPercentLayout(percentLayout, coinNumLabel as AreaUnlockPercentTextLabel);
            }
        }

        areaLockNode.on(cc.Node.EventType.TOUCH_START, (event: cc.Event.EventTouch) => {
            event.stopPropagation();
        });
        areaLockNode.on(cc.Node.EventType.TOUCH_MOVE, (event: cc.Event.EventTouch) => {
            event.stopPropagation();
        });
        areaLockNode.on(cc.Node.EventType.TOUCH_END, (event: cc.Event.EventTouch) => {
            event.stopPropagation();
        });
        const onAreaLockClick = (): void => {
            if (isCurrentAreaUnlockTask) {
                this.emitUI(UIEventName.MainTaskGuide_AreaLoadingClicked, { targetArea });
                return;
            }
            this.showAreaUnlockConfirm(curArea, targetArea);
        };

        areaLockNode.on('click', onAreaLockClick);
        const eventButtonNode = loadingNode?.getChildByName('event');
        if (eventButtonNode?.getComponent(cc.Button)) {
            eventButtonNode.on('click', onAreaLockClick);
        }
    }

    private async createBuildTaskEntrances(mapModel: MapDataModel): Promise<void> {
        if (!this.buildTaskTemplate) return;

        const activeOrderID = this.getActiveLongOrderID(mapModel);
        const mapCloud = this.node.getComponent(MapCloud);
        if (!mapCloud) return;
        const mapWorld = await this.waitForMapWorld();
        if (!mapWorld) return;

        const taskAreas = this.getBuildTaskAreas();
        for (const area of taskAreas) {
            if (area.id > mapModel.area) {
                continue;
            }

            const grid = this.parseGridPosition(area.pos);
            if (!grid || ServiceLocator.get<IMapService>(ServiceName.Map).findBuildDataAtGrid(grid.x, grid.y)) {
                continue;
            }

            const buildData = this.createBuildTaskData(area, grid);
            const taskPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildPosition(buildData);
            const taskLocalPosition = this.convertMapPositionToMapWorld(mapWorld, taskPosition);
            if (!taskLocalPosition || mapCloud.isMiniAreaOpenAtMapWorldPosition(taskLocalPosition) === false) {
                continue;
            }

            const buildNode = cc.instantiate(this.buildTaskTemplate);
            const isActiveOrder = area.lot === activeOrderID;
            buildNode.parent = mapWorld;
            buildNode.name = `buildTask_area_${area.id}_order_${area.lot}`;
            const mapBuild = buildNode.getComponent(MapBuild) || buildNode.addComponent(MapBuild);
            const building = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(area.building);
            const previewFrameName = building ? `${building.itemid}_1` : undefined;
            mapBuild.updateData(buildData, previewFrameName);
            // updateData() exits move mode by reparenting to buildLayer; restore the long-order overlay parent.
            buildNode.parent = mapWorld;
            // Render long-line order nodes above Fog so their previews stay visible over clouds.
            buildNode.zIndex = LayerZIndex.MapWorldBuildTask;
            buildNode.setPosition(taskLocalPosition);
            const offsetParts = area.offset.split(',');
            const offsetX = offsetParts.length === 2 && offsetParts[0].trim() ? Number(offsetParts[0]) : NaN;
            const offsetY = offsetParts.length === 2 && offsetParts[1].trim() ? Number(offsetParts[1]) : NaN;
            const lock = buildNode.getChildByName('lock');
            if (lock && Number.isFinite(offsetX) && Number.isFinite(offsetY)) {
                lock.setPosition(lock.x + offsetX, lock.y + offsetY);
            }
            const entranceState = this.getBuildTaskEntranceState(area, activeOrderID, mapModel.buildOrderState);
            mapBuild.initBuildTaskLock({
                areaID: area.id,
                orderID: area.lot,
                imageID: area.image,
                orderState: isActiveOrder ? mapModel.buildOrderState : undefined,
                entranceState,
                prerequisiteText:
                    entranceState === 'blocked' ? this.getBuildTaskPrerequisiteText(area, taskAreas) : undefined,
                buildingID: area.building,
            });
        }
    }

    private getBuildTaskEntranceState(
        area: TBArea,
        activeOrderID: number,
        orderState: number,
    ): 'available' | 'inProgress' | 'blocked' {
        if (area.lot !== activeOrderID) {
            return 'blocked';
        }
        return orderState === 1 ? 'available' : 'inProgress';
    }

    private getBuildTaskPrerequisiteText(area: TBArea, taskAreas: TBArea[]): string {
        const previousArea = taskAreas.filter(candidate => candidate.lot < area.lot).sort((a, b) => b.lot - a.lot)[0];
        if (!previousArea) {
            return '';
        }

        const previousAreaName = previousArea.name || `区域${previousArea.id}`;
        const previousBuildingName =
            ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(previousArea.building)?.name || '地标';
        return `完成${previousAreaName}的${previousBuildingName}后，\n就可以开始建造这里啦！`;
    }

    private async createMiniAreaLock(mapModel: MapDataModel, taskModel: TaskDataModel | null): Promise<void> {
        const miniLockTemplate = this.miniLockTemplate;
        if (!miniLockTemplate) return;

        const mapCloud = this.node.getComponent(MapCloud);
        const mapWorld = await this.waitForMapWorld();
        if (!mapCloud || !mapWorld || !this.node || !this.node.isValid) return;

        mapCloud.getMiniAreaIds().forEach(miniAreaId => {
            if (mapModel.isMiniAreaOpened(miniAreaId)) return;
            const target = mapCloud.getMiniAreaFocusTarget(miniAreaId);
            if (!target || target.unlocked) return;
            const regionCenter = mapCloud.getMiniAreaFogRegionCenter(miniAreaId);
            if (!regionCenter) return;

            const miniLockNode = cc.instantiate(miniLockTemplate);
            const button = miniLockNode.getComponent(cc.Button);
            if (button) button.enabled = false;
            miniLockNode.parent = mapWorld;
            miniLockNode.name = `miniLock_area_${miniAreaId}`;
            miniLockNode.setPosition(regionCenter);
            miniLockNode.zIndex = LayerZIndex.AreaLock;

            const taskCount = taskModel?.getRemainingLineTaskCountUntilMiniAreaUnlock(miniAreaId) ?? null;
            const backgroundNode = miniLockNode.getChildByName('bg');
            const textNode = miniLockNode.getChildByName('text');
            if (taskCount === null) {
                if (backgroundNode) backgroundNode.active = false;
                if (textNode) textNode.active = false;
                return;
            }

            const label = textNode
                ? ((textNode.getComponent(cc.Label) || textNode.getComponent('cc.LabelSDF')) as cc.Label | null)
                : null;
            if (label) {
                label.overflow = cc.Label.Overflow.NONE;
                label.enableWrapText = false;
                label.string =
                    taskCount === 0 ? '领取当前任务奖励后解锁该地块' : `再完成${taskCount}个任务后解锁该地块`;
                const renderLabel = label as cc.Label & {
                    _forceUpdateRenderData?: (force?: boolean) => void;
                    _updateRenderData?: (force?: boolean) => void;
                    updateRenderData?: (force?: boolean) => void;
                };
                if (renderLabel._forceUpdateRenderData) {
                    renderLabel._forceUpdateRenderData(true);
                } else if (renderLabel._updateRenderData) {
                    renderLabel._updateRenderData(true);
                } else {
                    renderLabel.updateRenderData?.(true);
                }
                if (backgroundNode) {
                    backgroundNode.width = textNode.width + 40;
                }
            }
        });
    }

    private getBuildTaskAreas(): TBArea[] {
        return ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getAreaData()
            .filter(area => area.lot > 0 && area.building > 0 && area.pos && area.pos.length >= 2)
            .sort((a, b) => a.id - b.id);
    }

    private getActiveLongOrderID(mapModel: MapDataModel): number {
        if (mapModel.buildOrderState === 2) {
            return 0;
        }
        if (mapModel.buildOrder > 0) {
            return mapModel.buildOrder;
        }

        return ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.long_order || 0;
    }

    private parseGridPosition(pos: number[]): cc.Vec2 | null {
        if (!pos || pos.length < 2) {
            return null;
        }

        const x = Number(pos[0]);
        const y = Number(pos[1]);
        if (isNaN(x) || isNaN(y)) {
            return null;
        }

        return cc.v2(x, y);
    }

    private createBuildTaskData(area: TBArea, grid: cc.Vec2): BuildData {
        const buildData = new BuildData();
        buildData.id = area.building;
        buildData.gitemid = -area.lot;
        buildData.level = 0;
        buildData.area = area.id;
        buildData.x = grid.x;
        buildData.y = grid.y;
        return buildData;
    }

    public getAreaCenterMapWorldPosition(areaID: number): cc.Vec2 | null {
        const centerPos = this.getAreaCenterPosition(areaID);
        const mapWorld = this.getMapWorld();
        return centerPos && mapWorld ? this.convertMapPositionToMapWorld(mapWorld, centerPos) : null;
    }

    public getMapWorld(): cc.Node | null {
        if (!this.node || !this.node.isValid) return null;
        const mapCloud = this.node.getComponent(MapCloud);
        return mapCloud ? mapCloud.getMapWorld() : null;
    }

    public setAreaUnlockCameraPanTouchLocked(active: boolean): void {
        this.node.getComponent(MainTouch)?.setUpgradeGuideTouchLocked(active);
    }

    public getAreaLockTargetNode(areaID: number): cc.Node | null {
        const mapWorld = this.getMapWorld();
        const areaLockContainer = mapWorld?.getChildByName(`areaLock_area_${areaID}`) || null;
        const areaLockNode = areaLockContainer?.getChildByName('areaLockContent') || areaLockContainer;
        if (!areaLockNode || !areaLockNode.isValid || !areaLockNode.activeInHierarchy) {
            return null;
        }

        return areaLockNode;
    }

    public showAreaUnlockConfirm(curArea: number, targetArea: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            return false;
        }

        if (this.areaUnlockMaskActive) {
            return false;
        }

        if (!MainBuildAccess.canUnlockArea(mapModel, targetArea)) {
            MainBuildAccess.showAreaUnlockLockedTip();
            return false;
        }

        if (this.showAreaUnlockInsufficientCoinTip(targetArea)) {
            return false;
        }

        this.acquireAreaUnlockMask();
        this.emitUI(UIEventName.AreaLock_Click, {
            curArea,
            targetArea,
        });
        mapModel.netBuyarea();
        return true;
    }

    public showAreaUnlockInsufficientCoinTip(targetArea: number): boolean {
        const areaCost = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(targetArea)?.coin?.[0];
        if (!areaCost || PlayerManager.getInstance().getItemNum(areaCost.id) >= areaCost.num) {
            return false;
        }

        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            text: TipText.mainTaskCoinGetByOrder,
            confirmText: '去完成',
            confirmCallBack: UIEventName.gotoGame,
            cancelText: '取消',
        });
        return true;
    }

    public _getAreaUnlockText(areaID: number): string {
        const areaConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(areaID);
        if (!areaConfig) {
            return `是否解锁区域${areaID}`;
        }

        const coinCost = Array.isArray(areaConfig.coin) && areaConfig.coin.length > 0 ? areaConfig.coin[0] : null;
        if (!coinCost) {
            return `是否解锁${areaConfig.name}`;
        }

        const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData().get(coinCost.id);
        const itemName = itemData?.name || `${coinCost.id}`;
        return `是否花费${coinCost.num}${itemName}解锁${areaConfig.name}`;
    }

    private getNextLockedArea(curArea: number): number {
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        let nextArea = Number.MAX_SAFE_INTEGER;

        for (let y = 0; y < mapService.mapHeight; y++) {
            for (let x = 0; x < mapService.mapWidth; x++) {
                const areaID = mapService.getAreaByGrid(x, y);
                if (areaID > curArea && areaID < nextArea) {
                    nextArea = areaID;
                }
            }
        }

        return nextArea === Number.MAX_SAFE_INTEGER ? 0 : nextArea;
    }

    private createAreaUnlockPercentLayout(loadingNode: cc.Node | null): AreaUnlockPercentLayout | null {
        const percentNode = loadingNode?.getChildByName('percent');
        const goldNode = percentNode?.getChildByName('gold');
        const numNode = percentNode?.getChildByName('num');
        if (!percentNode || !goldNode || !numNode) {
            return null;
        }

        const goldLeft = goldNode.x - goldNode.width * goldNode.anchorX;
        const goldRight = goldNode.x + goldNode.width * (1 - goldNode.anchorX);
        const numLeft = numNode.x - numNode.width * numNode.anchorX;
        const numRight = numNode.x + numNode.width * (1 - numNode.anchorX);
        const groupLeft = Math.min(goldLeft, numLeft);
        const groupRight = Math.max(goldRight, numRight);

        return {
            percentNode,
            goldNode,
            numNode,
            goldWidth: goldNode.width,
            horizontalGap: Math.max(0, numLeft - goldRight),
            horizontalPadding: Math.max(0, percentNode.width - (groupRight - groupLeft)),
            groupCenterX: (groupLeft + groupRight) * 0.5,
        };
    }

    private updateAreaUnlockPercentLayout(
        layout: AreaUnlockPercentLayout | null,
        label: AreaUnlockPercentTextLabel,
    ): void {
        if (!layout || !cc.isValid(layout.percentNode) || !cc.isValid(layout.goldNode) || !cc.isValid(layout.numNode)) {
            return;
        }

        const font = label.font as
            | (cc.BitmapFont & { fontSize?: number; _fontDefDictionary?: AreaUnlockPercentFontDictionary })
            | undefined;
        const fontDictionary = font?._fontDefDictionary;
        let textWidth = 0;
        if (fontDictionary && label.fontSize) {
            const sourceFontSize = font.fontSize && font.fontSize > 0 ? font.fontSize : label.fontSize;
            const fontScale = label.fontSize / sourceFontSize;
            for (let index = 0; index < label.string.length; index++) {
                const letter = fontDictionary.getLetterDefinitionForChar(label.string.charAt(index));
                if (!letter) {
                    textWidth = layout.numNode.width;
                    break;
                }
                textWidth += letter.xAdvance * fontScale;
            }
            textWidth += Math.max(0, label.string.length - 1) * (label.spacingX || 0);
        } else {
            textWidth = layout.numNode.width;
        }

        const totalWidth = layout.goldWidth + layout.horizontalGap + textWidth;
        const groupLeft = layout.groupCenterX - totalWidth * 0.5;
        layout.numNode.width = textWidth;
        layout.goldNode.x = groupLeft + layout.goldWidth * layout.goldNode.anchorX;
        layout.numNode.x = groupLeft + layout.goldWidth + layout.horizontalGap + textWidth * layout.numNode.anchorX;
        layout.percentNode.width = totalWidth + layout.horizontalPadding;
    }

    private getAreaCenterPosition(areaID: number): cc.Vec2 | null {
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const centerGrid = mapService.getAreaCenterGrid(areaID);
        return centerGrid ? mapService.getGridPosition(centerGrid.x, centerGrid.y) : null;
    }

    private async playAreaUnlockAnimation(areaID: number): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        DataManager.getInstance().playVibrateShort(HapticStyle.Heavy);
        SoundManager.Instance.PlaySound(SoundID.area);
        const mapCloud = this.node.getComponent(MapCloud);
        if (mapCloud) {
            await mapCloud.openCloud(areaID);
        }
    }

    private acquireAreaUnlockMask(): void {
        if (this.areaUnlockMaskActive) {
            return;
        }

        this.areaUnlockMaskActive = true;
        this.emitUI(UIEventName.UIMain_setMask, true);
    }

    private releaseAreaUnlockMask(): void {
        if (!this.areaUnlockMaskActive) {
            return;
        }

        this.areaUnlockMaskActive = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
        const waiters = this.miniAreaRevealWaiters.splice(0);
        if (waiters.length) {
            const finish = (): void => waiters.forEach(resolve => resolve());
            void this.playCompletedMiniAreaReveal().then(finish, finish);
        }
    }

    private clearMapWorldOverlayNodes(): void {
        this.stopAreaLockScaleTween();
        this.areaLockScaleNode = null;
        this.areaLockAppliedMapScale = 0;
        const mapCloud = this.node.getComponent(MapCloud);
        const mapWorld = mapCloud ? mapCloud.getMapWorld() : null;
        if (!mapWorld) {
            return;
        }

        mapWorld.children
            .filter(
                child =>
                    child.name.indexOf('areaLock_area_') === 0 ||
                    child.name.indexOf('miniLock_area_') === 0 ||
                    child.name.indexOf('buildTask_area_') === 0,
            )
            .forEach(child => child.destroy());
    }

    private onMapScaleChanged(data?: unknown): void {
        const transition = data as { fromScale?: number; targetScale?: number; duration?: number } | undefined;
        const scaleNode = this.areaLockScaleNode;
        if (!scaleNode || !scaleNode.isValid) {
            this.areaLockScaleNode = null;
            this.areaLockAppliedMapScale = 0;
            return;
        }

        const mapWorld = scaleNode.parent;
        const mapContent = mapWorld?.parent;
        if (!mapContent || !mapContent.isValid) {
            return;
        }

        const currentMapScale = Math.abs(mapContent.scale);
        const reportedFromScale = Math.abs(Number(transition?.fromScale));
        const hasMatchingFromScale =
            Number.isFinite(reportedFromScale) &&
            reportedFromScale > 0 &&
            Math.abs(reportedFromScale - currentMapScale) < 0.0001;
        const fromScale = hasMatchingFromScale ? reportedFromScale : currentMapScale;
        const targetScale = Math.abs(Number(transition?.targetScale));
        const duration = Number(transition?.duration) || 0;
        if (!Number.isFinite(targetScale) || targetScale <= 0) {
            this.updateAreaLockScale();
            return;
        }

        this.stopAreaLockScaleTween();
        this.updateAreaLockScale(currentMapScale);
        if (duration <= 0 || Math.abs(targetScale - fromScale) < 0.0001) {
            this.updateAreaLockScale(targetScale);
            return;
        }

        const scaleTween = cc
            .tween(scaleNode)
            .to(
                duration,
                {
                    scaleX: this.areaLockBaseScaleX / targetScale,
                    scaleY: this.areaLockBaseScaleY / targetScale,
                },
                {
                    // Match MapTouch's sineInOut zoom with the reciprocal map-scale curve.
                    easing: (ratio: number): number => this.getInverseScaleTweenRatio(ratio, fromScale, targetScale),
                },
            )
            .call(() => {
                if (this.areaLockScaleTween === scaleTween) {
                    this.areaLockScaleTween = null;
                    this.updateAreaLockScale(targetScale);
                }
            });
        this.areaLockScaleTween = scaleTween;
        this.areaLockAppliedMapScale = 0;
        scaleTween.start();
    }

    private updateAreaLockScale(mapScaleOverride?: number): void {
        const scaleNode = this.areaLockScaleNode;
        if (!scaleNode || !scaleNode.isValid) {
            this.areaLockScaleNode = null;
            this.areaLockAppliedMapScale = 0;
            return;
        }

        const mapWorld = scaleNode.parent;
        const mapContent = mapWorld?.parent;
        if (!mapContent || !mapContent.isValid) {
            return;
        }

        const mapScale = Math.abs(mapScaleOverride === undefined ? mapContent.scale : mapScaleOverride);
        if (!Number.isFinite(mapScale) || mapScale <= 0 || Math.abs(mapScale - this.areaLockAppliedMapScale) < 0.0001) {
            return;
        }

        scaleNode.setScale(this.areaLockBaseScaleX / mapScale, this.areaLockBaseScaleY / mapScale);
        this.areaLockAppliedMapScale = mapScale;
    }

    private getInverseScaleTweenRatio(ratio: number, fromScale: number, targetScale: number): number {
        const mapRatio = (1 - Math.cos(Math.PI * ratio)) * 0.5;
        const currentScale = fromScale + (targetScale - fromScale) * mapRatio;
        const inverseScaleDelta = 1 / targetScale - 1 / fromScale;
        if (Math.abs(inverseScaleDelta) < 0.000001) {
            return mapRatio;
        }

        const inverseRatio = (1 / currentScale - 1 / fromScale) / inverseScaleDelta;
        return Math.max(0, Math.min(1, inverseRatio));
    }

    private stopAreaLockScaleTween(): void {
        this.areaLockScaleTween?.stop();
        this.areaLockScaleTween = null;
    }

    private async waitForMapWorld(): Promise<cc.Node | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting || !this.node || !this.node.isValid) return null;
        const mapCloud = this.node.getComponent(MapCloud);
        const mapWorld = mapCloud ? await mapCloud.waitForMapWorld() : null;
        return !this.exitStarted && !ResManager.Instance?.isExiting && mapWorld && mapWorld.isValid ? mapWorld : null;
    }

    private convertMapPositionToWorld(localPosition: cc.Vec2): cc.Vec2 | null {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        return buildLayer && buildLayer.isValid ? buildLayer.convertToWorldSpaceAR(localPosition) : null;
    }

    private convertMapPositionToMapWorld(mapWorld: cc.Node, localPosition: cc.Vec2): cc.Vec2 | null {
        const worldPosition = this.convertMapPositionToWorld(localPosition);
        return worldPosition ? mapWorld.convertToNodeSpaceAR(worldPosition) : null;
    }

    private async loadTemplate(path: string): Promise<cc.Prefab | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        const mainAsset = this.node.getComponent(MainAsset) as MainAsset | null;
        if (!mainAsset) {
            return null;
        }

        return mainAsset.getPrefab(path);
    }

    private releaseTemplates(): void {
        this.areaLockTemplate = null;
        this.miniLockTemplate = null;
        this.buildTaskTemplate = null;
    }
}
