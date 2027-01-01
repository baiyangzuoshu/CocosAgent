import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ServiceName, Items, MainTaskType, ModelName, SoundID, TipText } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type { TBBuilding } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { BuildPlacementResult, IMapService } from '../Service/MapService';
import PlayerManager from '../Manager/PlayerManager';
import type { BuildData } from '../Config/types';
import MainBuildControl from './MainBuildControl';
import MapBuild from './MapBuild';
import MapCloud from './MapCloud';
import BuildMoveController from './Build/BuildMoveController';
import BuildPreviewView from './Build/BuildPreviewView';
import BuildProgressPresenter, { type BuildMapTouch } from './Build/BuildProgressPresenter';
import BuildPlacementController from './Build/BuildPlacementController';
import BuildTouchInputController from './Build/BuildTouchInputController';
import BuildPlacementControlsView from './Build/BuildPlacementControlsView';
import MainBuildAccess from './MainBuildAccess';

export default class BuildTouch extends UIComponent {
    private readonly buildMoveController = new BuildMoveController();
    private readonly placementController = new BuildPlacementController();
    private previewView!: BuildPreviewView;
    private progressPresenter!: BuildProgressPresenter;
    private inputController!: BuildTouchInputController;
    private controlsView!: BuildPlacementControlsView;
    private guidePlacementTarget: { buildId: number; gridX: number; gridY: number; cancelable: boolean } | null = null;
    private selectedBuild: MapBuild | null = null;
    private placingBuild: TBBuilding | null = null;
    private placePreviewBuildData: BuildData | null = null;
    private placePreviewPlacement: BuildPlacementResult | null = null;
    private placePreviewCells: Array<{ x: number; y: number }> = [];
    private placeDragGridOffset: cc.Vec2 | null = null;
    private lastPlacementFailureKey: string | null = null;
    private guidePlacementLocked = false;
    private guidePlacementCancelable = false;
    private readonly placePreviewSpOffsetY = 25;

    onLoad() {
        super.onLoad();
        this.previewView = new BuildPreviewView({
            ownerNode: this.node,
            spriteOffsetY: this.placePreviewSpOffsetY,
            isMainTaskPreview: () => {
                const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
                const currentTask = taskModel?.curLineTask;
                if (!this.placingBuild || !currentTask || currentTask.status !== 1) return false;

                const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
                    currentTask.task_id,
                );
                return (
                    !!task &&
                    (task.cate === MainTaskType.BuyBuild || task.cate === MainTaskType.HaveBuild) &&
                    (task.Building || []).indexOf(this.placingBuild.id) >= 0
                );
            },
            onSpriteFrameReady: () => this.refreshBuyBuildButtons(),
        });
        this.progressPresenter = new BuildProgressPresenter({
            ownerNode: this.node,
            emitUI: (eventName, data) => this.emitUI(eventName, data),
            onZoomStateChanged: () => this.refreshBuyBuildButtons(),
        });
        this.controlsView = new BuildPlacementControlsView({
            ownerNode: this.node,
            addButtonListener: (path, callback) => this.AddButtonListener(path, callback, this),
            onDelete: () => this.onDeletePlaceBuildClick(),
            onConfirm: () => this.onConfirmPlaceBuildClick(),
            onConfirmOff: () => this.onConfirmPlaceBuildOffClick(),
            getControlWorldPosition: () => this.getPlacePreviewControlWorldPosition(),
        });
        this.inputController = new BuildTouchInputController({
            buildMoveController: this.buildMoveController,
            port: {
                getSelectedBuild: () => this.selectedBuild,
                setSelectedBuild: build => (this.selectedBuild = build),
                hasPlacingBuild: () => !!this.placingBuild,
                isTouchOnPlacePreview: location =>
                    this.previewView.hasActivePreview() && this.previewView.isLocationOnPreview(location),
                isGuidePlacementDragLocked: () => this.isGuidePlacementDragLocked(),
                isTouchOnControl: location => this.isTouchOnControl(location),
                isWorldPositionCoveredByLockedCloud: location =>
                    !!this.node.getComponent(MapCloud)?.isWorldPositionCoveredByLockedCloud(location),
                beginPlaceDrag: location => {
                    this.placeDragGridOffset = this.getPlaceDragGridOffset(location);
                    this.updatePlacePreview(location);
                },
                updatePlacePreview: location => this.updatePlacePreview(location),
                settlePlacePreview: location => this.settlePlacePreview(location),
                clearSelectedBuild: () => this.clearSelectedBuild(),
                selectBuild: build => this.selectBuild(build),
                refreshBuyBuildButtons: () => this.refreshBuyBuildButtons(),
                hideBuyBuildButtons: () => this.hideBuyBuildButtons(),
                getMainBuildControl: () => this.getMainBuildControl(),
                resetPlaceDragGridOffset: () => (this.placeDragGridOffset = null),
            },
        });
    }

    initData(mapTouch: BuildMapTouch): void {
        this.progressPresenter.setMapTouch(mapTouch);
        this.addUIEventListener(UIEventName.Map_SelectBuild, this.onSelectPlaceBuild, this);
        this.addUIEventListener(UIEventName.Map_DeleteBuild, this.onMapDeleteBuild, this);
        this.addUIEventListener(UIEventName.Map_AddBuilding, this.onMapAddBuilding, this);
        this.addUIEventListener(UIEventName.Map_BuildCreateFxFinished, this.onBuildCreateFxFinished, this);
        this.addUIEventListener(UIEventName.Map_BuyBuildingFailed, this.onBuyBuildingFailed, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_rewardFailed, this.onBuildTaskRewardFailed, this);
        this.addUIEventListener(UIEventName.Map_BuildMoveStart, this.onBuildMoveStart, this);
        this.addUIEventListener(UIEventName.Map_ViewChanged, this.refreshBuyBuildButtons, this);
        this.addUIEventListener(UIEventName.coinChange, this.refreshBuyBuildButtons, this);
        this.bindBuyBuildButtons();
    }

    private bindBuyBuildButtons(): void {
        this.controlsView.initialize();
        this.refreshBuyBuildButtons();
    }

    private onDeletePlaceBuildClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode()) {
            this.selectedBuild.restorePosition();
            this.clearSelectedBuild();
            this.emitUI(UIEventName.Map_BuildMoveFinished);
            return;
        }

        if (this.guidePlacementLocked && !this.guidePlacementCancelable) {
            return;
        }

        const shouldCancelGuide = this.guidePlacementLocked && this.guidePlacementCancelable;
        this.clearPlacingBuild();
        this.finishBuildPlacementZoom();
        this.emitUI(UIEventName.Map_SelectBuild, null);
        if (shouldCancelGuide) {
            this.emitUI(UIEventName.MainTaskGuide_Cancel);
        }
    }

    private onConfirmPlaceBuildClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode()) {
            if (!this.selectedBuild.canConfirmMove()) {
                return;
            }

            this.selectedBuild.confirmPreviewMove();
            this.clearSelectedBuild();
            this.emitUI(UIEventName.Map_BuildMoveFinished);
            return;
        }

        this.confirmBuyBuild();
    }

    private onConfirmPlaceBuildOffClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.isCurrentPlacementValid()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: this.getInvalidPlacementTip() });
            return;
        }

        this.showPlaceBuildCoinInsufficientTip();
    }

    private getInvalidPlacementTip(): string {
        const placement = this.placePreviewPlacement;
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!this.placingBuild || !placement || !mapModel) {
            return TipText.mainBuildCannotCreate;
        }

        const areaID = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(
            placement.build.x,
            placement.build.y,
        );
        const isMainTaskRestricted =
            placement.reason === 'noActiveMainTask' ||
            placement.reason === 'taskConfigMissing' ||
            placement.reason === 'taskDoesNotAllowBuild' ||
            placement.reason === 'taskPositionMismatch';
        if (areaID === mapModel.area && isMainTaskRestricted) {
            return TipText.mainBuildAreaTaskIncomplete;
        }

        return TipText.mainBuildCannotCreate;
    }

    private onMapDeleteBuild(data: BuildData): void {
        if (this.selectedBuild && this.selectedBuild.gitemid === data.gitemid) {
            this.selectedBuild = null;
            this.getMainBuildControl()?.hide();
            this.hideBuyBuildButtons();
        }
        this.inputController.onBuildDeleted(data.gitemid);
    }

    private onBuildMoveStart(data: { gitemid: number } | null): void {
        if (!data) {
            return;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            data.gitemid,
        );
        const build = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!build) {
            return;
        }

        this.clearPlacingBuild();
        this.finishBuildPlacementZoom();
        this.selectedBuild = build;
        this.selectedBuild.setSelected(true);
        this.refreshBuyBuildButtons();
    }

    protected onDestroy(): void {
        this.inputController?.dispose();
        this.progressPresenter?.dispose();
        this.previewView?.dispose();
        super.onDestroy();
    }

    lateUpdate(): void {
        if (!this.placingBuild || !this.placePreviewPlacement || !this.previewView.hasActivePreview()) {
            return;
        }

        this.previewView.syncTransform(this.placePreviewPlacement.build);
        this.refreshBuyBuildButtons();
    }

    public onTouchStart(event: cc.Event.EventTouch): boolean {
        return this.inputController.onTouchStart(event);
    }

    public isPlacementInteractionActive(): boolean {
        return (
            !!this.placingBuild ||
            !!(this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode())
        );
    }

    public onTouchMove(event: cc.Event.EventTouch): boolean {
        return this.inputController.onTouchMove(event);
    }

    public onTouchEnd(event: cc.Event.EventTouch): boolean {
        return this.inputController.onTouchEnd(event);
    }

    public onTouchCancel(event: cc.Event.EventTouch): boolean {
        return this.inputController.onTouchCancel(event);
    }

    public clearSelectedBuild(): void {
        if (!this.selectedBuild) return;

        if (!this.selectedBuild.isValid) {
            this.selectedBuild = null;
            this.getMainBuildControl()?.hide();
            return;
        }

        this.selectedBuild.setSelected(false);
        this.selectedBuild.restorePosition();
        this.selectedBuild = null;
        this.getMainBuildControl()?.hide();
        this.hideBuyBuildButtons();
    }

    public selectBuildForGuide(build: MapBuild): void {
        if (!build || !build.isValid) {
            return;
        }

        this.selectBuild(build);
    }

    public startGuidePlacement(options: {
        build: TBBuilding;
        gridX: number;
        gridY: number;
        cancelable?: boolean;
    }): void {
        const { build, gridX, gridY, cancelable = false } = options;
        this.clearSelectedBuild();
        this.placingBuild = build;
        this.guidePlacementLocked = true;
        this.guidePlacementCancelable = cancelable;
        this.placeDragGridOffset = null;
        this.showPlacePreviewAtGrid(gridX, gridY);
        this.emitUI(UIEventName.Map_BuildPreviewStarted);
        this.refreshBuyBuildButtons();
        this.startBuildPlacementZoom(build, gridX, gridY);
    }

    public cancelPlacingBuild(): void {
        this.clearPlacingBuild();
        this.finishBuildPlacementZoom();
    }

    public isBuildPreviewActive(): boolean {
        return !!this.placingBuild && this.previewView.hasActivePreview();
    }

    public getGuideBuildPreviewNode(): cc.Node | null {
        return this.placingBuild ? this.previewView.getGuideTargetNode() : null;
    }

    public confirmGuidePlacementAtGrid(gridX: number, gridY: number): boolean {
        if (!this.placingBuild) {
            return false;
        }

        const placement = this.showPlacePreviewAtGrid(gridX, gridY);
        if (!placement || !placement.ok) {
            return false;
        }

        return this.confirmBuyBuild();
    }

    public prepareGuidePlacementTarget(options: {
        buildId: number;
        gridX: number;
        gridY: number;
        cancelable?: boolean;
    }): void {
        const { buildId, gridX, gridY, cancelable = false } = options;
        this.guidePlacementTarget = { buildId, gridX, gridY, cancelable };
    }

    public clearGuidePlacementTarget(): void {
        this.guidePlacementTarget = null;
    }

    public getBuyBuildConfirmWorldPosition(): cc.Vec2 | null {
        const rect = this.getBuyBuildConfirmWorldRect();
        if (!rect) {
            return null;
        }

        return cc.v2(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
    }

    public getBuyBuildConfirmWorldRect(): cc.Rect | null {
        return this.controlsView.getConfirmWorldRect();
    }

    private selectBuild(build: MapBuild): void {
        if (this.isPlacementInteractionActive() && this.selectedBuild !== build) {
            return;
        }
        if (this.selectedBuild && this.selectedBuild !== build) {
            if (this.selectedBuild.isValid) {
                this.selectedBuild.setSelected(false);
                this.selectedBuild.restorePosition();
            }
        }

        this.selectedBuild = build;
        this.selectedBuild.setSelected(true);
        if (build.isMoveMode()) {
            this.getMainBuildControl()?.hide();
        } else {
            this.getMainBuildControl()?.showForBuild(build);
        }
        this.refreshBuyBuildButtons();
        this.emitUI(UIEventName.Map_SelectPlacedBuild, { gitemid: build.gitemid });
    }

    private onSelectPlaceBuild(build: TBBuilding | null): void {
        if (!build) {
            this.clearGuidePlacementTarget();
            this.clearPlacingBuild();
            this.finishBuildPlacementZoom();
            return;
        }

        if (this.placingBuild && this.guidePlacementLocked) {
            return;
        }

        if (this.progressPresenter.isZoomActive && !this.progressPresenter.isZoomCompleted) {
            return;
        }

        this.clearSelectedBuild();
        this.placingBuild = build;
        this.placeDragGridOffset = null;
        if (this.guidePlacementTarget && this.guidePlacementTarget.buildId === build.id) {
            const guideGridX = this.guidePlacementTarget.gridX;
            const guideGridY = this.guidePlacementTarget.gridY;
            this.guidePlacementLocked = true;
            this.guidePlacementCancelable = this.guidePlacementTarget.cancelable;
            this.showPlacePreviewAtGrid(guideGridX, guideGridY);
            this.clearGuidePlacementTarget();
            this.emitUI(UIEventName.Map_BuildPreviewStarted);
            this.refreshBuyBuildButtons();
            this.startBuildPlacementZoom(build, guideGridX, guideGridY);
        } else {
            this.guidePlacementLocked = false;
            this.guidePlacementCancelable = false;
            this.showPlacePreviewAtScreenCenter();
            this.emitUI(UIEventName.Map_BuildPreviewStarted);
            this.refreshBuyBuildButtons();
            this.startBuildPlacementZoom();
        }
    }

    private settlePlacePreview(location: cc.Vec2): void {
        if (!this.placingBuild) return;

        const placement = this.updatePlacePreview(location);
        if (!placement) return;

        if (!placement.ok) {
            return;
        }

        this.refreshBuyBuildButtons();
    }

    private buySelectedBuild(): void {
        if (!this.placingBuild || !this.placePreviewPlacement) return;

        const placement = ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(
            this.placePreviewPlacement.build,
            0,
        );
        const finalPlacement = this.applyMainBuildRuleToPlacement(placement);
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(
            finalPlacement.build.x,
            finalPlacement.build.y,
        );

        if (!finalPlacement.ok) {
            this.applyPlacementPreview(finalPlacement);
            this.refreshBuyBuildButtons();
            return;
        }

        this.progressPresenter.startBuildProgress({
            placement: this.placePreviewPlacement?.build || null,
            buildId: this.placingBuild?.id || 0,
        });
        this.emitUI(UIEventName.Map_BuyBuildingRequested, {
            'gitemid': this.placingBuild.id,
            'x': finalPlacement.build.x,
            'y': finalPlacement.build.y,
            'area': area,
        });
        this.clearPlacingBuild();
    }

    public runAfterBuildZoomCompleted(callback: () => void, waitForNextZoom = false): void {
        this.progressPresenter.runAfterBuildZoomCompleted(callback, waitForNextZoom);
    }

    public prepareBuildProgressRewardTarget(): void {
        this.progressPresenter.prepareBuildProgressRewardTarget();
    }

    public isWaitingForTaskBuildRestore(): boolean {
        return this.progressPresenter.isWaitingForTaskBuildRestore();
    }

    public isTaskBuildProgressActive(): boolean {
        return this.progressPresenter.isTaskBuildProgressActive();
    }

    private onMapAddBuilding(data: BuildData | null): void {
        this.progressPresenter.onMapAddBuilding(data);
    }

    private onBuildCreateFxFinished(data: { gitemid: number } | null): void {
        this.progressPresenter.onBuildCreateFxFinished(data);
    }

    private onBuyBuildingFailed(): void {
        this.progressPresenter.onBuyBuildingFailed();
    }

    private onBuildTaskRewardFailed(): void {
        this.progressPresenter.onBuildTaskRewardFailed();
    }

    private startBuildPlacementZoom(build?: TBBuilding, gridX?: number, gridY?: number): void {
        this.progressPresenter.startBuildPlacementZoom({ build, gridX, gridY });
    }

    private finishBuildPlacementZoom(): void {
        this.progressPresenter.finishBuildPlacementZoom();
    }

    private confirmBuyBuild(): boolean {
        if (!this.progressPresenter.isZoomCompleted) {
            return false;
        }

        const build = this.placingBuild;
        const placement = this.placePreviewPlacement;
        if (!build || !placement) {
            return false;
        }

        const finalPlacement = this.applyMainBuildRuleToPlacement(placement);
        if (!finalPlacement.ok) {
            this.applyPlacementPreview(finalPlacement);
            return false;
        }

        if (this.showPlaceBuildCoinInsufficientTip()) {
            return false;
        }

        this.buySelectedBuild();
        return true;
    }

    private updatePlacePreview(location: cc.Vec2): BuildPlacementResult | null {
        const placement = this.getPlacementAt(location);
        if (!placement) return null;

        return this.applyPlacementPreview(placement);
    }

    private showPlacePreviewAtGrid(gridX: number, gridY: number): BuildPlacementResult | null {
        if (!this.placingBuild) return null;
        const placement = this.placementController.getAtGrid({ build: this.placingBuild, gridX, gridY });
        return this.applyPlacementPreview(placement);
    }

    private applyPlacementPreview(placement: BuildPlacementResult): BuildPlacementResult {
        const build = this.placingBuild;
        if (!build) return placement;

        this.logPlacementFailure(placement, build.id);

        this.placePreviewBuildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(placement.build);
        this.placePreviewPlacement = placement;
        this.placePreviewCells = placement.cells.slice();

        const preview = this.previewView.show(placement, build);
        if (!preview) return placement;

        this.refreshBuyBuildButtons();
        return placement;
    }

    private logPlacementFailure(placement: BuildPlacementResult, buildId: number): void {
        if (placement.ok) {
            this.lastPlacementFailureKey = null;
            return;
        }

        const reason = placement.reason || 'unknown';
        const failureKey = `${buildId}:${reason}`;
        if (failureKey === this.lastPlacementFailureKey) {
            return;
        }
        this.lastPlacementFailureKey = failureKey;

        const reasonText: { [key: string]: string } = {
            outOfMap: '建筑占地超出地图边界',
            overlap: `建筑占地与已有建筑重叠${placement.overlapBuild ? `，冲突建筑 ID=${placement.overlapBuild.id}` : ''}`,
            noArea: '建筑占地包含未开放或不可建造的地图格',
            mapDataUnavailable: '地图数据不可用',
            areaNotEditable: '所在区域当前不可自由建造',
            noActiveMainTask: '当前没有可执行的主线建造任务',
            taskConfigMissing: '当前主线任务配置不存在',
            taskDoesNotAllowBuild: '当前主线任务不允许建造此建筑',
            taskPositionMismatch: '建筑没有放在主线任务要求的位置',
            unknown: '未提供失败原因',
        };

        console.warn('[BuildTouch] 建筑无法建造', {
            buildId,
            grid: { x: placement.build.x, y: placement.build.y },
            reason,
            message: reasonText[reason] || reasonText['unknown'],
            detail: placement.reasonDetail,
        });
    }

    private getPlacementAt(location: cc.Vec2): BuildPlacementResult | null {
        if (!this.placingBuild) return null;
        return this.placementController.getAtLocation({
            build: this.placingBuild,
            location,
            dragGridOffset: this.placeDragGridOffset,
        });
    }

    private applyMainBuildRuleToPlacement(placement: BuildPlacementResult): BuildPlacementResult {
        return this.placementController.applyMainBuildRule({ placement, buildId: this.placingBuild?.id || 0 });
    }

    private clearPlacingBuild(): void {
        const hadPreview = !!this.placingBuild || this.previewView.hasActivePreview();
        this.placingBuild = null;
        this.placePreviewBuildData = null;
        this.placePreviewPlacement = null;
        this.placePreviewCells = [];
        this.placeDragGridOffset = null;
        this.guidePlacementLocked = false;
        this.guidePlacementCancelable = false;
        this.clearGuidePlacementTarget();
        this.hidePlacePreview();
        this.hideBuyBuildButtons();
        if (hadPreview) {
            this.emitUI(UIEventName.Map_BuildPreviewFinished);
        }
    }

    private refreshBuyBuildButtons(): void {
        this.controlsView.refresh({
            hasPlacementPreview:
                !!this.placingBuild && this.previewView.hasActivePreview() && this.previewView.hasLoadedSpriteFrame(),
            selectedBuild: this.selectedBuild,
            guidePlacementLocked: this.guidePlacementLocked,
            zoomActive: this.progressPresenter.isZoomActive,
            zoomCompleted: this.progressPresenter.isZoomCompleted,
            canPlace: this.getBuyBuildCanPlace(),
            canConfirm: this.getBuyBuildCanConfirm(),
        });
    }

    private getPlacePreviewControlWorldPosition(): cc.Vec2 {
        if (this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode()) {
            return this.selectedBuild.getMoveControlWorldPosition();
        }

        return this.previewView.getControlWorldPosition();
    }

    private getBuyBuildCanConfirm(): boolean {
        if (this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode()) {
            return this.selectedBuild.canConfirmMove();
        }

        return this.progressPresenter.isZoomCompleted && this.getBuyBuildCanPlace();
    }

    private getBuyBuildCanPlace(): boolean {
        return (
            this.isCurrentPlacementValid() && (this.guidePlacementLocked || this.hasEnoughBuildCurrencyForPlaceBuild())
        );
    }

    private isCurrentPlacementValid(): boolean {
        if (this.selectedBuild && this.selectedBuild.isValid && this.selectedBuild.isMoveMode()) {
            return this.selectedBuild.canConfirmMove();
        }

        return !!this.placePreviewPlacement && this.placePreviewPlacement.ok;
    }

    private hasEnoughBuildCurrencyForPlaceBuild(): boolean {
        const coinCost = this.placingBuild?.coin.find(item => item.id === Items.Coin);
        if (!coinCost) {
            return true;
        }

        const playerManager = PlayerManager.getInstance();
        const build = this.placePreviewPlacement?.build;
        const taskID = build
            ? MainBuildAccess.getCurrentLinearTaskIdForBuildAction({
                  buildingID: build.id,
                  x: build.x,
                  y: build.y,
                  categories: [MainTaskType.BuyBuild],
              })
            : 0;
        const availableBuildCurrency =
            playerManager.getItemNum(Items.Coin) + (taskID ? 0 : playerManager.getItemNum(Items.Change));
        return availableBuildCurrency >= coinCost.num;
    }

    private showPlaceBuildCoinInsufficientTip(): boolean {
        if (this.hasEnoughBuildCurrencyForPlaceBuild()) {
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

    public hideBuyBuildButtons(): void {
        this.controlsView.hide();
    }

    public hidePlacePreview(): void {
        this.previewView.hide();
    }

    public shouldBlockMapTouch(): boolean {
        return this.inputController.shouldBlockMapTouch();
    }

    private isGuidePlacementDragLocked(): boolean {
        return this.guidePlacementLocked && !!this.placingBuild;
    }

    private showPlacePreviewAtScreenCenter(): void {
        const location = this.getScreenCenterLocation();
        const placement = this.updatePlacePreview(location);
        if (!placement) return;
    }

    private getScreenCenterLocation(): cc.Vec2 {
        const visibleSize = cc.view.getVisibleSize();
        return cc.v2(visibleSize.width * 0.5, visibleSize.height * 0.5);
    }

    public _getGuidePlacementLocation(gridX: number, gridY: number): cc.Vec2 {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer) {
            return cc.v2();
        }

        const localPoint = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(gridX, gridY);
        return buildLayer.convertToWorldSpaceAR(localPoint);
    }

    private getPlaceDragGridOffset(location: cc.Vec2): cc.Vec2 | null {
        if (!this.placePreviewBuildData || this.placePreviewCells.length <= 0) {
            return null;
        }

        const layerPosition = this.buildMoveController.getBuildLayerPosition(location);
        if (!layerPosition) return null;

        const grid = ServiceLocator.get<IMapService>(ServiceName.Map).mapPositionToGrid(layerPosition);
        const hitPreviewCell = this.placePreviewCells.some(cell => cell.x === grid.x && cell.y === grid.y);
        const hitPreviewNode = this.previewView.hasActivePreview() && this.previewView.isLocationOnPreview(location);
        if (!hitPreviewCell && !hitPreviewNode) {
            return null;
        }

        if (!hitPreviewCell && hitPreviewNode && this.placingBuild) {
            return this.buildMoveController.getNearestFootprintOffsetFromWorldPoint({
                location,
                buildX: this.placePreviewBuildData.x,
                buildY: this.placePreviewBuildData.y,
                lotx: Math.max(1, this.placingBuild.lotx || 1),
                loty: Math.max(1, this.placingBuild.loty || 1),
            });
        }

        return cc.v2(grid.x - this.placePreviewBuildData.x, grid.y - this.placePreviewBuildData.y);
    }

    private isTouchOnControl(location: cc.Vec2): boolean {
        if (this.controlsView.isTouchOnControl(location)) {
            return true;
        }

        return !!this.getMainBuildControl()?.isTouchOnControl(location);
    }

    private getMainBuildControl(): MainBuildControl | null {
        return this.node.getComponent(MainBuildControl);
    }
}
