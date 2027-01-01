import { UIManager } from '../../FrameWork/manager/UIManager';
import GuideTapGuard from '../Guide/GuideTapGuard';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    MainTaskType,
    MainTaskEventName,
    LayerZIndex,
    ModelName,
    TaskMain,
    MainPrefabPath,
} from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import type { LinkTaskData } from '../Config/types';
import { BuildData, type CommonRewardFlyItemData } from '../Config/types';
import type MapBuild from './MapBuild';
import type { TBBuilding, TBLineTask } from '../Config/JsonTypes';
import SelectBuild from './SelectBuild';
import MainTaskBuyArea from '../Guide/MainTaskBuyArea';
import MainTaskBuyBuild from '../Guide/MainTaskBuyBuild';
import MainTaskEventQueue, { type QueueTask } from '../Guide/MainTaskEventQueue';
import MainTaskHaveBuild from '../Guide/MainTaskHaveBuild';
import MainTaskUpgradeBuild from '../Guide/MainTaskUpgradeBuild';
import MainTaskNewPlayerBuildBridge from '../Guide/MainTaskNewPlayerBuildBridge';
import LinearTaskBuildWorkflow, {
    type LinearTaskBuildPrepareCallbacks,
    type LinearTaskBuildTarget,
    type LinearTaskBuildWorkflowPort,
} from '../Workflow/LinearTaskBuild';
import MainBuildControl from './MainBuildControl';
import MainAsset from './MainAsset';
import MainTouch from './MainTouch';
import BuildTouch from './BuildTouch';
import UIMainGuideUICtrl from '../UI/Guide/UIMainGuideUICtrl';
import UIUtil from '../UI/Util/UIUtil';
type GuidePopupTouchResult = 'none' | 'allow' | 'block';

interface GuidePopupNodeHitData {
    viewName: string;
    childPath: string;
    location: cc.Vec2;
    hitScale?: number;
}
type MainTaskRewardFlightState = {
    mainSceneLoaded: boolean;
    mainSceneTransitionClosed: boolean;
    flyItems: CommonRewardFlyItemData[];
    callBack?: string;
    pendingPresentationFinish: boolean;
    flightStarted: boolean;
    openGiftAfterFlight: boolean;
};

export default class MainTaskGuide extends UIComponent implements LinearTaskBuildWorkflowPort {
    private readonly guideSelectFingerOffset = cc.v2(5, -5);
    private readonly fingerTargetOffset = cc.v2(50, -50);
    private guideView: cc.Node | null = null;
    private maskNode: cc.Node | null = null;
    private overlayNode: cc.Node | null = null;
    private fingerNode: cc.Node | null = null;
    private lightQuanNode: cc.Node | null = null;
    private fingerAnimTime = 0;
    private idleTimer = 0;
    private readonly guideIdleTimeout = 5 * 60;
    private ensureGuideViewPromise: Promise<cc.Node | null> | null = null;
    private isDestroyed = false;
    private pendingShowFinger = false;
    private lastObservedMainTaskId = 0;
    private buildModeActive = false;
    private mainTaskCompletionMaskVisible = false;
    private buildCreateFxMaskReleaseScheduled = false;
    private upgradeRewardMaskVisible = false;
    private mainTaskRewardPopSleep = false;
    private mainTaskRewardPopSleepWaitingForBuildFinish = false;
    private pendingBuildProgressGiftOpen = false;
    private mainTaskRewardFlight: MainTaskRewardFlightState = {
        mainSceneLoaded: false,
        mainSceneTransitionClosed: false,
        flyItems: [],
        pendingPresentationFinish: false,
        flightStarted: false,
        openGiftAfterFlight: false,
    };
    private readonly endMainTaskRewardPopSleepCallback = () => this.endMainTaskRewardPopSleep();
    private readonly releaseBuildCreateFxMaskCallback = () => this.releaseBuildCreateFxMask();
    private readonly releaseUpgradeRewardMaskCallback = () => this.releaseUpgradeRewardMask();
    private eventQueue: MainTaskEventQueue | null = null;
    private readonly linearTaskBuildWorkflow = new LinearTaskBuildWorkflow(this);
    private readonly newPlayerBuildBridge = new MainTaskNewPlayerBuildBridge({
        waitForNextGuide: isFirstBuildConfirm => this.waitForNextGuide(isFirstBuildConfirm),
        onTaskCompleted: () => this.showMainTaskCompleted(),
        refreshMainTaskInfo: () => this.refreshMainTaskInfo(),
    });
    private readonly buyBuildGuide = new MainTaskBuyBuild(this);
    private readonly upgradeBuildGuide = new MainTaskUpgradeBuild(this);
    private readonly buyAreaGuide = new MainTaskBuyArea(this);
    private readonly haveAreaGuide = new MainTaskHaveBuild(this);

    onLoad() {
        super.onLoad();
        this.eventQueue = this.node.getComponent(MainTaskEventQueue) || this.node.addComponent(MainTaskEventQueue);

        if (!this.isMainGuideActive()) {
            void this.ensureGuideView();
        }

        this.addUIEventListener(MainTaskEventName.MainTaskGuide_Start, this.onTaskPanelGuideStart, this);
        this.addUIEventListener(UIEventName.MainTaskGuide_AreaLoadingClicked, this.onAreaLoadingClicked, this);
        this.addUIEventListener(MainTaskEventName.Map_AddBuilding, this.onMapAddBuilding, this);
        this.addUIEventListener(MainTaskEventName.Map_BuyBuildingFailed, this.onBuyBuildingFailed, this);
        this.addUIEventListener(MainTaskEventName.Map_UpdateBuild, this.onMapUpdateBuild, this);
        this.addUIEventListener(MainTaskEventName.Map_SelectBuild, this.onMapSelectBuild, this);
        this.addUIEventListener(MainTaskEventName.Map_SelectPlacedBuild, this.onMapSelectPlacedBuild, this);
        this.addUIEventListener(MainTaskEventName.Build_ClickUpgrade, this.onBuildClickUpgrade, this);
        this.addUIEventListener(MainTaskEventName.AreaLock_Click, this.onAreaLockClick, this);
        this.addUIEventListener(MainTaskEventName.AreaLock_BuyFailed, this.onAreaLockBuyFailed, this);
        this.addUIEventListener(MainTaskEventName.MainTaskGuide_Cancel, this.onGuideCancel, this);
        this.addUIEventListener(UIEventName.UIMain_FreeBuildModeChanged, this.onBuildModeChanged, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_LinearBuildConfirmClicked,
            this.onLinearBuildConfirmClicked,
            this,
        );
        this.addUIEventListener(MainTaskEventName.UIMain_refreshUI, this.onMainRefreshUI, this);
        this.addUIEventListener(UIEventName.MainTaskGuide_DestroyView, this.destroyGuideView, this);
        this.addUIEventListener(UIEventName.UIMainTask_Completed, this.onMainTaskCompleted, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_rewardSuccess, this.onMainTaskRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.onMainSceneLoaded, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.onMainSceneTransitionClosed, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressRewardReady, this.tryStartMainTaskRewardFlight, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.addUIEventListener(
            UIEventName.GuideTrigger_AreaUnlockNoticeFinished,
            this.onAreaUnlockNoticeGuideFinished,
            this,
        );
        this.addUIEventListener(UIEventName.Map_BuildProgressRestoreStarted, this.onBuildProgressRestoreStarted, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onMainTaskRewardPresentationFinished,
            this,
        );
        const openView = UIManager.Instance.GetUIView(UIName.UIOpen);
        this.mainTaskRewardFlight.mainSceneTransitionClosed = !openView || !openView.activeInHierarchy;
        this.addUIEventListener(UIEventName.Map_BuildCreateFxFinished, this.onBuildCreateFxFinished, this);
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFailed, this.onBuildUpgradeFailed, this);
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onBuildUpgradeFxFinished, this);

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (taskModel?.curLineTask.status === 2) {
            this.onMainTaskCompleted(taskModel.curLineTask);
        }
    }

    protected onDestroy(): void {
        this.isDestroyed = true;
        if (this.mainTaskRewardFlight.pendingPresentationFinish && !this.mainTaskRewardFlight.flightStarted) {
            this.mainTaskRewardFlight.pendingPresentationFinish = false;
            this.emitUI(UIEventName.MainTaskGuide_RewardPresentationFinished);
        }
        this.endMainTaskRewardPopSleep();
        this.releaseUpgradeRewardMask();
        // The guide views are being destroyed with UIMain. Do not run the interactive
        // reset here: shared controls such as SelectBuild may be owned by tbguide or
        // tbguidetrigger, and their child nodes can already be destroyed at this point.
        this.destroyGuideView();
        super.onDestroy();
    }

    private onMainTaskGuideStart(task: TBLineTask, clickAreaWhenReady = false): void {
        this.lastObservedMainTaskId = task.id;
        this.idleTimer = 0;
        this.closeOrdinaryMainGuide();
        switch (task.cate) {
            case MainTaskType.BuyBuild: {
                this.buyBuildGuide.start(task);
                break;
            }
            case MainTaskType.UpgradeBuild: {
                this.upgradeBuildGuide.start(task);
                break;
            }
            case MainTaskType.BuyArea: {
                if (!this.buyAreaGuide.isActive() || this.buyAreaGuide.getTargetArea() !== task.value) {
                    this.buyAreaGuide.start(task.value, clickAreaWhenReady);
                }
                break;
            }
            case MainTaskType.HaveBuild: {
                this.haveAreaGuide.start(task);
                break;
            }
            default:
                this.clearGuide();
        }
        this.syncUpgradeGuideTouchLock();
    }

    private onTaskPanelGuideStart(task: TBLineTask): void {
        if (!task) {
            return;
        }

        const mainGuideView = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        const mainGuideCtrl = mainGuideView?.getComponent(UIMainGuideUICtrl);
        const hasOrdinaryMainGuide = !!mainGuideCtrl && !mainGuideCtrl.isTriggerGuide();
        if (hasOrdinaryMainGuide && task.cate === MainTaskType.BuyBuild) {
            this.onNewPlayerBuildGuideStart(task);
            return;
        }

        if (!hasOrdinaryMainGuide && task.cate === MainTaskType.BuyBuild) {
            this.onMainTaskFixedBuildGuideStart(task);
            return;
        }

        if (!hasOrdinaryMainGuide && task.cate === MainTaskType.UpgradeBuild) {
            this.onMainTaskDirectUpgradeStart(task);
            return;
        }

        this.onMainTaskGuideStart(task);
    }

    private onNewPlayerBuildGuideStart(task: TBLineTask): void {
        if (!task || task.cate !== MainTaskType.BuyBuild) {
            return;
        }

        this.idleTimer = 0;
        this.closeOrdinaryMainGuide();
        this.clearGuide();
        if (!this.newPlayerBuildBridge.start(task) || !this.linearTaskBuildWorkflow.start(task)) {
            this.clearGuide();
        }
    }

    private onAreaLoadingClicked(data: { targetArea: number } | null): void {
        const targetArea = Number(data?.targetArea) || 0;
        if (targetArea <= 0) return;

        if (this.buyAreaGuide.isActive()) {
            if (this.buyAreaGuide.getTargetArea() === targetArea) {
                this.buyAreaGuide.onLoadingClick();
            }
            return;
        }

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | null;
        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            taskModel?.curLineTask.task_id || 0,
        );
        if (!task || task.cate !== MainTaskType.BuyArea || task.value !== targetArea) return;

        this.onMainTaskGuideStart(task, true);
    }

    private onMainTaskFixedBuildGuideStart(task: TBLineTask): void {
        if (!task || task.cate !== MainTaskType.BuyBuild) {
            return;
        }

        this.idleTimer = 0;
        this.closeOrdinaryMainGuide();
        this.closeBuildPanel();
        this.buyBuildGuide.startFixedBuild(task);
        this.syncUpgradeGuideTouchLock();
    }

    private onMainTaskDirectUpgradeStart(task: TBLineTask): void {
        if (!task || task.cate !== MainTaskType.UpgradeBuild) {
            return;
        }

        this.idleTimer = 0;
        this.closeOrdinaryMainGuide();
        this.closeBuildPanel();
        this.upgradeBuildGuide.startDirectUpgrade(task);
        this.syncUpgradeGuideTouchLock();
    }

    private closeOrdinaryMainGuide(): void {
        const mainGuideView = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        if (!mainGuideView || !mainGuideView.isValid || !mainGuideView.activeInHierarchy) {
            return;
        }

        const mainGuideCtrl = mainGuideView.getComponent(UIMainGuideUICtrl);
        if (!mainGuideCtrl || mainGuideCtrl.isTriggerGuide()) {
            return;
        }

        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    update(dt: number): void {
        if (this.isMainGuideActive()) {
            this.destroyGuideView();
            return;
        }

        if (!this.hasActiveGuide()) {
            return;
        }

        if (this.pendingShowFinger) {
            this.showFinger();
            return;
        }

        this.idleTimer += dt;
        if (this.idleTimer > this.guideIdleTimeout) {
            this.clearGuide();
            return;
        }

        if (!this.fingerNode || !this.fingerNode.active) {
            return;
        }

        this.fingerAnimTime += dt;
        this.updateFingerPosition();
    }

    public clearGuide(): void {
        if (this.isDestroyed) {
            return;
        }

        this.linearTaskBuildWorkflow.clear();
        this.newPlayerBuildBridge.clear();
        if (this.eventQueue) {
            this.eventQueue.clear();
        }
        this.buyBuildGuide.clear();
        this.upgradeBuildGuide.clear();
        this.buyAreaGuide.clear();
        this.haveAreaGuide.clear();
        this.syncUpgradeGuideTouchLock();
        this.hideFinger();
        this.hideGuideMask();
        if (!this.buildCreateFxMaskReleaseScheduled) {
            this.hideMainTaskCompletionMask();
        }
    }

    public showMainTaskCompletionMask(): void {
        if (this.mainTaskCompletionMaskVisible) {
            return;
        }

        this.mainTaskCompletionMaskVisible = true;
        this.emitUI(UIEventName.UIMain_setMask, true);
    }

    public hideMainTaskCompletionMask(): void {
        this.unschedule(this.releaseBuildCreateFxMaskCallback);
        this.buildCreateFxMaskReleaseScheduled = false;
        if (!this.mainTaskCompletionMaskVisible) {
            return;
        }

        this.mainTaskCompletionMaskVisible = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
    }

    public isBuyAreaGuideActive(targetArea?: number): boolean {
        if (!this.buyAreaGuide.isActive()) {
            return false;
        }

        if (typeof targetArea !== 'number') {
            return true;
        }

        return this.buyAreaGuide.getTargetArea() === targetArea;
    }

    public resetFingerAnimation(): void {
        this.fingerAnimTime = 0;
    }

    public showFinger(): void {
        if (this.buildModeActive) {
            this.pendingShowFinger = true;
            this.hideFinger();
            this.pendingShowFinger = true;
            return;
        }

        if (this.isMainGuideActive()) {
            this.pendingShowFinger = true;
            this.destroyGuideView();
            return;
        }

        this.pendingShowFinger = false;
        if (!this.fingerNode) {
            void this.ensureGuideView().then(view => {
                if (!view && this.hasActiveGuide() && this.isMainGuideActive()) {
                    this.pendingShowFinger = true;
                }
                if (!view || !this.hasActiveGuide() || !this.fingerNode) {
                    return;
                }

                if (!this.getActiveFingerWorldPosition()) {
                    this.waitForFingerTarget();
                    return;
                }

                this.fingerAnimTime = 0;
                this.fingerNode.active = true;
                UIUtil.playShouzhiScaleTween(this.fingerNode);
                this.showLightQuan();
                if (this.maskNode) {
                    this.maskNode.active = this.hasStrongGuide();
                }
                this.updateFingerPosition();
            });
            return;
        }

        if (!this.getActiveFingerWorldPosition()) {
            this.waitForFingerTarget();
            return;
        }

        this.fingerAnimTime = 0;
        this.fingerNode.active = true;
        UIUtil.playShouzhiScaleTween(this.fingerNode);
        this.showLightQuan();
        if (this.maskNode) {
            this.maskNode.active = this.hasStrongGuide();
        }
        this.updateFingerPosition();
    }

    public hideFinger(): void {
        this.pendingShowFinger = false;
        if (!this.fingerNode) {
            return;
        }

        this.fingerAnimTime = 0;
        UIUtil.stopShouzhiScaleTween(this.fingerNode);
        this.fingerNode.active = false;
        this.hideLightQuan();
        this.syncGuideMask();
    }

    private onBuildModeChanged(active: boolean): void {
        this.buildModeActive = active;
        if (active) {
            const shouldRestoreFinger = this.pendingShowFinger || !!this.fingerNode?.active;
            this.hideFinger();
            this.pendingShowFinger = shouldRestoreFinger && this.hasActiveGuide();
            return;
        }

        if (this.pendingShowFinger && this.hasActiveGuide()) {
            this.showFinger();
        }
    }

    private waitForFingerTarget(): void {
        this.pendingShowFinger = true;
        if (this.fingerNode) {
            UIUtil.stopShouzhiScaleTween(this.fingerNode);
            this.fingerNode.active = false;
        }
        this.hideLightQuan();
    }

    public hideGuideMask(): void {
        if (this.maskNode) {
            this.maskNode.active = false;
        }
        this.syncGuideTouchHandlers();
    }

    public showBuildControl(mapBuild: MapBuild): void {
        this.node.getComponent(MainBuildControl)?.showForBuild(mapBuild);
    }

    public hideBuildControl(): void {
        this.node.getComponent(MainBuildControl)?.hide();
    }

    public showBuildPanel(options: { hideBuildInfo?: boolean } = {}): void {
        this.emitUI(UIEventName.MainTaskGuide_ShowBuildPanel, options);
    }

    public resolveTarget(task: TBLineTask): LinearTaskBuildTarget | null {
        const buildID = (task.Building || []).find(id => id > 0) || 0;
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildID) as TBBuilding | null;
        if (!build) {
            console.error('[MainTaskGuide] missing linear build config', { taskID: task.id, buildID });
            return null;
        }

        const positions = this.parseGuidePosList(task.pos);
        let targetGrid: cc.Vec2 | null = null;
        if (positions.length > 0) {
            targetGrid = positions.find(pos => this.isValidGuideGrid(build, pos.x, pos.y)) || null;
        } else {
            targetGrid = this.findFirstAvailableGrid(build);
        }
        if (!targetGrid) {
            const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            const candidateFailures = positions
                .map(pos => ({
                    gridX: pos.x,
                    gridY: pos.y,
                    reason: this.getGuideGridFailureReason(build, pos.x, pos.y),
                }))
                .filter(candidate => !!candidate.reason);
            const cause =
                positions.length > 0
                    ? '任务配置的所有坐标都不可建造'
                    : task.pos
                      ? '任务坐标无法解析，自动搜索也没有找到可建造空格'
                      : '未配置任务坐标，自动搜索没有找到可建造空格';
            console.error('[MainTaskGuide] unable to resolve linear build grid', {
                taskID: task.id,
                buildID,
                cause,
                taskPos: task.pos,
                mapSize: {
                    width: ServiceLocator.get<IMapService>(ServiceName.Map).mapWidth,
                    height: ServiceLocator.get<IMapService>(ServiceName.Map).mapHeight,
                },
                maxUnlockedArea: mapModel ? mapModel.area : null,
                candidateFailures,
            });
            return null;
        }

        return { buildID, gridX: targetGrid.x, gridY: targetGrid.y };
    }

    public preparePlacement(target: LinearTaskBuildTarget, callbacks: LinearTaskBuildPrepareCallbacks): boolean {
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
            target.buildID,
        ) as TBBuilding | null;
        const mainTouch = this.node.getComponent(MainTouch);
        if (!build || !mainTouch) {
            return false;
        }

        this.showBuildPanel({ hideBuildInfo: true });
        this.setBuildInfoCloseVisible(false);
        this.hideFinger();
        mainTouch.focusGuideBuildAnimated({
            build,
            gridX: target.gridX,
            gridY: target.gridY,
            onComplete: () => {
                if (!this.linearTaskBuildWorkflow.isPreparingPlacement()) {
                    return;
                }

                mainTouch.runAfterBuildZoomCompleted(callbacks.onReady, true);
                mainTouch.startGuidePlacement({
                    build,
                    gridX: target.gridX,
                    gridY: target.gridY,
                    cancelable: false,
                });
            },
        });
        return true;
    }

    public cancelPlacement(): void {
        const mainTouch = this.node.getComponent(MainTouch);
        mainTouch?.cancelGuideCameraAnimation();
        mainTouch?.cancelGuidePlacement();
        this.setBuildInfoCloseVisible(true);
    }

    public showBuildCompletionMask(): void {
        this.showMainTaskCompletionMask();
    }

    public waitForBuildFx(gitemid: number, onComplete: () => void): void {
        if (gitemid <= 0) {
            onComplete();
            return;
        }

        this.enqueueMainTaskEvent({
            type: 'buy',
            match: data => {
                const fxData = data as { gitemid?: number } | null;
                return !!fxData && fxData.gitemid === gitemid;
            },
            onAnimationDone: onComplete,
            timeout: TaskMain.AnimationTimeout,
        });
    }

    private waitForNextGuide(isFirstBuildConfirm: boolean): void {
        const view = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        const guideCtrl = view && view.isValid ? view.getComponent(UIMainGuideUICtrl) : null;
        guideCtrl?.waitForNextGuide(isFirstBuildConfirm);
    }

    public closeBuildPanel(): void {
        this.emitUI(UIEventName.MainTaskGuide_CloseBuildPanel);
    }

    public setBuildInfoCloseVisible(visible: boolean): void {
        this.emitUI(UIEventName.MainTaskGuide_SetBuildInfoCloseVisible, visible);
    }

    public backToMain(): void {
        this.emitUI(UIEventName.MainTaskGuide_BackMain);
    }

    public showMainTaskCompleted(): void {
        this.closeBuildPanel();
        this.clearGuide();
        this.node.getComponent(MainTouch)?.cancelGuidePlacement();
        this.node.getComponent(MainBuildControl)?.hide();
        this.autoClaimMainTaskReward();
    }

    public refreshMainTaskInfo(): void {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        taskModel?.netMainTaskInfo();
    }

    private autoClaimMainTaskReward(): void {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (!taskModel || taskModel.curLineTask.task_id <= 0) {
            return;
        }

        this.node.getComponent(BuildTouch)?.prepareBuildProgressRewardTarget();
        const taskID = taskModel.curLineTask.task_id;
        const flyItems = this.getMainTaskRewardFlyItems(taskID);
        taskModel.netMainTaskReward(() => {
            if (flyItems.length > 0) {
                this.startMainTaskRewardPopSleep();
                this.emitUI(UIEventName.MainTaskGuide_RewardPresentationStarted);
                this.mainTaskRewardFlight.flyItems = flyItems;
                this.mainTaskRewardFlight.pendingPresentationFinish = true;
                this.mainTaskRewardFlight.flightStarted = false;
                this.mainTaskRewardFlight.openGiftAfterFlight = taskModel.hasPendingNewPlayerGiftRewards();
                this.mainTaskRewardFlight.callBack = UIEventName.MainTaskGuide_RewardPresentationFinished;
                this.tryStartMainTaskRewardFlight();
                return;
            }
            const hasPendingGift = taskModel.hasPendingNewPlayerGiftRewards();
            const buildTouch = this.node.getComponent(BuildTouch);
            if (buildTouch?.isTaskBuildProgressActive()) {
                this.mainTaskRewardFlight.pendingPresentationFinish = true;
                this.mainTaskRewardFlight.flightStarted = false;
                this.mainTaskRewardFlight.flyItems = [];
                this.mainTaskRewardFlight.openGiftAfterFlight = hasPendingGift;
                this.tryStartMainTaskRewardFlight();
                return;
            }
            this.emitUI(UIEventName.MainTaskGuide_RewardPresentationFinished);
            if (hasPendingGift) {
                this.emitUI(UIControllerName.UIController_UIGiftNewPlayer);
            }
        });
    }

    private onMainTaskRewardPresentationFinished(): void {
        if (!this.mainTaskRewardFlight.pendingPresentationFinish) {
            return;
        }
        this.mainTaskRewardFlight.pendingPresentationFinish = false;
        this.mainTaskRewardFlight.flightStarted = false;
        if (!this.mainTaskRewardPopSleepWaitingForBuildFinish) {
            this.endMainTaskRewardPopSleep();
        }
        if (!this.mainTaskRewardFlight.openGiftAfterFlight) {
            return;
        }
        this.mainTaskRewardFlight.openGiftAfterFlight = false;
        if (
            this.mainTaskRewardPopSleepWaitingForBuildFinish ||
            this.node.getComponent(BuildTouch)?.isTaskBuildProgressActive()
        ) {
            this.pendingBuildProgressGiftOpen = true;
            return;
        }
        if (!this.isDestroyed) {
            this.emitUI(UIControllerName.UIController_UIGiftNewPlayer);
        }
    }

    private onMainSceneLoaded(): void {
        this.mainTaskRewardFlight.mainSceneLoaded = true;
        this.tryStartMainTaskRewardFlight();
    }

    private onMainSceneTransitionClosed(): void {
        this.mainTaskRewardFlight.mainSceneTransitionClosed = true;
        this.tryStartMainTaskRewardFlight();
    }

    private tryStartMainTaskRewardFlight(): void {
        if (this.node.getComponent(BuildTouch)?.isWaitingForTaskBuildRestore()) {
            return;
        }
        const rewardFlight = this.mainTaskRewardFlight;
        if (!rewardFlight.mainSceneLoaded || !rewardFlight.mainSceneTransitionClosed || this.isDestroyed) {
            return;
        }

        if (rewardFlight.flyItems.length <= 0) {
            if (rewardFlight.pendingPresentationFinish && !rewardFlight.flightStarted) {
                rewardFlight.flightStarted = true;
                this.emitUI(UIEventName.MainTaskGuide_RewardPresentationFinished);
            }
            return;
        }

        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        if (!mainView || !mainView.isValid || !mainView.activeInHierarchy) {
            return;
        }

        const flyItems = rewardFlight.flyItems;
        const callBack = rewardFlight.callBack;
        rewardFlight.flyItems = [];
        rewardFlight.callBack = undefined;
        rewardFlight.flightStarted = true;
        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': { items: flyItems },
            'callBack': callBack,
        });
    }

    private onBuildProgressFinished(): void {
        this.buyAreaGuide.onBuildProgressFinished();
        if (this.mainTaskRewardPopSleepWaitingForBuildFinish) {
            this.endMainTaskRewardPopSleep();
        }
        if (!this.pendingBuildProgressGiftOpen || this.isDestroyed) {
            return;
        }

        this.pendingBuildProgressGiftOpen = false;
        this.emitUI(UIControllerName.UIController_UIGiftNewPlayer);
    }

    private onBuildProgressRestoreStarted(): void {
        this.buyAreaGuide.onBuildProgressRestoreStarted();
    }

    private onAreaUnlockNoticeGuideFinished(): void {
        this.buyAreaGuide.onGuide45Finished();
    }

    public startAreaUnlockPanPopupSleep(): void {
        UIManager.Instance.startPopSleep();
    }

    public endAreaUnlockPanPopupSleep(): void {
        UIManager.Instance.endPopSleep();
    }

    private startMainTaskRewardPopSleep(): void {
        this.unschedule(this.endMainTaskRewardPopSleepCallback);
        if (!this.mainTaskRewardPopSleep) {
            UIManager.Instance.startPopSleep();
            this.mainTaskRewardPopSleep = true;
        }
        this.mainTaskRewardPopSleepWaitingForBuildFinish =
            this.node.getComponent(BuildTouch)?.isTaskBuildProgressActive() || false;
        if (!this.mainTaskRewardPopSleepWaitingForBuildFinish) {
            this.scheduleOnce(this.endMainTaskRewardPopSleepCallback, 2.5);
        }
    }

    private endMainTaskRewardPopSleep(): void {
        if (!this.mainTaskRewardPopSleep) {
            this.mainTaskRewardPopSleepWaitingForBuildFinish = false;
            return;
        }

        this.unschedule(this.endMainTaskRewardPopSleepCallback);
        this.mainTaskRewardPopSleep = false;
        this.mainTaskRewardPopSleepWaitingForBuildFinish = false;
        UIManager.Instance.endPopSleep();
    }

    private getMainTaskRewardFlyItems(taskId: number): CommonRewardFlyItemData[] {
        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId);
        if (!task) {
            return [];
        }

        const rewards = task.chess_rewards.concat(task.exp_rewards).filter(item => item && item.num > 0);
        const visibleSize = cc.view.getVisibleSize();
        const spacing = 100;
        const startX = visibleSize.width * 0.5 - (rewards.length - 1) * spacing * 0.5;
        return rewards.map((item, index) => ({
            id: item.id,
            num: item.num,
            worldPos: cc.v2(startX + index * spacing, visibleSize.height * 0.5),
        }));
    }

    public enqueueMainTaskEvent(task: QueueTask): void {
        if (!this.eventQueue) {
            this.eventQueue = this.node.getComponent(MainTaskEventQueue) || this.node.addComponent(MainTaskEventQueue);
        }

        this.eventQueue.enqueue(task);
    }

    public notifyMainTaskEventDone(type: QueueTask['type'], data?: unknown): void {
        if (!this.eventQueue) {
            return;
        }

        this.eventQueue.notifyAnimationDone(type, data);
    }

    public updateFingerPosition(): void {
        if (!this.overlayNode || !this.fingerNode || !this.hasActiveGuide()) {
            return;
        }

        if (this.guideView) {
            this.refreshGuideViewZIndex();
        }
        this.syncGuideMask();

        const worldPosition = this.getActiveFingerWorldPosition();
        if (!worldPosition) {
            return;
        }

        const overlayPosition = this.overlayNode.convertToNodeSpaceAR(worldPosition);
        this.fingerNode.setPosition(
            cc.v2(overlayPosition.x + this.fingerTargetOffset.x, overlayPosition.y + this.fingerTargetOffset.y),
        );
        if (this.lightQuanNode && this.lightQuanNode.active) {
            this.lightQuanNode.setPosition(overlayPosition);
        }
    }

    public parseGuidePos(posText: string): cc.Vec2 | null {
        if (!posText) {
            return null;
        }

        const parts = posText.split(',');
        if (parts.length < 2) {
            return null;
        }

        const x = Number(parts[0].trim());
        const y = Number(parts[1].trim());
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return null;
        }

        return cc.v2(Math.round(x), Math.round(y));
    }

    public parseGuidePosList(posText: string): cc.Vec2[] {
        if (!posText) {
            return [];
        }

        return posText
            .split(';')
            .map(item => this.parseGuidePos(item.trim()))
            .filter(item => !!item) as cc.Vec2[];
    }

    public findFirstAvailableGrid(build: TBBuilding): cc.Vec2 | null {
        for (let y = 0; y < ServiceLocator.get<IMapService>(ServiceName.Map).mapHeight; y++) {
            for (let x = 0; x < ServiceLocator.get<IMapService>(ServiceName.Map).mapWidth; x++) {
                if (this.isValidGuideGrid(build, x, y)) {
                    return cc.v2(x, y);
                }
            }
        }

        return null;
    }

    public isValidGuideGrid(build: TBBuilding, gridX: number, gridY: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        if (!mapModel || area <= 0 || area === 99 || area > mapModel.area) {
            return false;
        }

        const previewBuild = new BuildData();
        previewBuild.id = build.id;
        previewBuild.x = gridX;
        previewBuild.y = gridY;
        previewBuild.area = area;
        return ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(previewBuild, 0).ok;
    }

    private getGuideGridFailureReason(build: TBBuilding, gridX: number, gridY: number): string | null {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        if (!mapModel) {
            return '地图数据未加载';
        }
        if (area <= 0) {
            return `网格没有区域配置（areaID=${area}）`;
        }
        if (area === 99) {
            return '网格属于不可建造的道路区域（areaID=99）';
        }
        if (area > mapModel.area) {
            return `网格所属区域尚未解锁（areaID=${area}, 当前最大区域=${mapModel.area}）`;
        }

        const previewBuild = new BuildData();
        previewBuild.id = build.id;
        previewBuild.x = gridX;
        previewBuild.y = gridY;
        previewBuild.area = area;

        const ret = ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(previewBuild, 0);
        if (ret.ok) {
            return null;
        }
        if (ret.reason === 'overlap' && ret.overlapBuild) {
            const overlapBuild = ret.overlapBuild;
            const overlapConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
                overlapBuild.id,
            ) as TBBuilding | null;
            const overlapWidth = overlapConfig && overlapConfig.lotx ? overlapConfig.lotx : 1;
            const overlapHeight = overlapConfig && overlapConfig.loty ? overlapConfig.loty : 1;
            const overlappingCells = ret.cells
                .filter(
                    cell =>
                        cell.x >= overlapBuild.x &&
                        cell.x < overlapBuild.x + overlapWidth &&
                        cell.y >= overlapBuild.y &&
                        cell.y < overlapBuild.y + overlapHeight,
                )
                .map(cell => `(${cell.x},${cell.y})`)
                .join('; ');
            return `目标占地=${build.lotx}x${build.loty}，与已有建筑冲突（buildingID=${overlapBuild.id}, 名称=${overlapConfig ? overlapConfig.name : 'unknown'}, 起点=(${overlapBuild.x},${overlapBuild.y}), 占地=${overlapWidth}x${overlapHeight}, 相交格=${overlappingCells}）`;
        }
        if (ret.reason === 'outOfMap') {
            return `建筑占地超出地图边界（地图=${ServiceLocator.get<IMapService>(ServiceName.Map).mapWidth}x${ServiceLocator.get<IMapService>(ServiceName.Map).mapHeight}）`;
        }
        if (ret.reason === 'noArea') {
            const blockedCells = ret.cells
                .map(cell => ({
                    x: cell.x,
                    y: cell.y,
                    areaID: ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(cell.x, cell.y),
                }))
                .filter(cell => cell.areaID <= 0 || cell.areaID === 99 || cell.areaID > mapModel.area);
            return `建筑占地包含不可建造网格（${blockedCells.map(cell => `(${cell.x},${cell.y}):area${cell.areaID}`).join('; ')}）`;
        }
        return `地图放置校验失败（reason=${ret.reason || 'unknown'}）`;
    }

    public isGridInUnlockedArea(gridX: number, gridY: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        return !!(mapModel && area > 0 && area <= mapModel.area);
    }

    public getGuideSelectWorldPosition(buildId: number): cc.Vec2 | null {
        const selectBuild = this.node.getComponent(SelectBuild);
        const slotNode = selectBuild ? selectBuild.getBuildSlotNodeById(buildId) : null;
        if (!slotNode) {
            return null;
        }

        const rect = slotNode.getBoundingBoxToWorld();
        return cc.v2(
            rect.x + rect.width * 0.5 + this.guideSelectFingerOffset.x,
            rect.y + rect.height * 0.5 + this.guideSelectFingerOffset.y,
        );
    }

    public getGuideWorldPosition(build: TBBuilding, gridX: number, gridY: number): cc.Vec2 | null {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer) {
            return null;
        }

        const centerX = gridX + (build.lotx - 1) * 0.5;
        const centerY = gridY + (build.loty - 1) * 0.5;
        const localPoint = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(centerX, centerY);
        return buildLayer.convertToWorldSpaceAR(localPoint);
    }

    public getGuideBuildUpButtonWorldPosition(gitemid: number): cc.Vec2 | null {
        if (gitemid <= 0) {
            return null;
        }

        const buildControl = this.node.getComponent(MainBuildControl);
        return buildControl ? buildControl.getButtonWorldPosition('up', gitemid) : null;
    }

    public getGuidePopupButtonWorldPosition(viewName: string, childPath: string): cc.Vec2 | null {
        const view = UIManager.Instance.GetUIView(viewName);
        if (!view) {
            return null;
        }

        const buttonNode = this.findChildByPath(view, childPath);
        if (!buttonNode || !buttonNode.activeInHierarchy) {
            return null;
        }

        const rect = buttonNode.getBoundingBoxToWorld();
        return cc.v2(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
    }

    public getGuideBuyBuildConfirmWorldPosition(build: TBBuilding, gridX: number, gridY: number): cc.Vec2 | null {
        const mainTouch = this.node.getComponent(MainTouch);
        return (
            (mainTouch ? mainTouch.getBuyBuildConfirmWorldPosition() : null) ||
            this.getGuideWorldPosition(build, gridX, gridY)
        );
    }

    private onMapAddBuilding(data: BuildData | null): void {
        this.linearTaskBuildWorkflow.onBuildAdded(data);
        this.buyBuildGuide.onMapAddBuilding(data);
        this.haveAreaGuide.onMapAddBuilding(data);
    }

    private onBuyBuildingFailed(): void {
        this.linearTaskBuildWorkflow.onBuildFailed();
        this.buyBuildGuide.onBuyBuildingFailed();
    }

    private onMapUpdateBuild(data: BuildData | null): void {
        this.upgradeBuildGuide.onMapUpdateBuild(data);
        this.haveAreaGuide.onMapUpdateBuild(data);
    }

    private onMapSelectBuild(build: TBBuilding | null): void {
        const hasGuide = this.buyBuildGuide.isActive() || this.haveAreaGuide.isActive();
        const handled = this.buyBuildGuide.onMapSelectBuild(build) || this.haveAreaGuide.onMapSelectBuild(build);
        this.cancelGuideIfUnhandled(hasGuide && !!build, handled);
    }

    private onMapSelectPlacedBuild(data: { gitemid: number } | null): void {
        const hasGuide = this.upgradeBuildGuide.isActive() || this.haveAreaGuide.isActive();
        const handled =
            this.upgradeBuildGuide.onMapSelectPlacedBuild(data) || this.haveAreaGuide.onMapSelectPlacedBuild(data);
        this.cancelGuideIfUnhandled(hasGuide && !!data, handled);
    }

    private onBuildClickUpgrade(data: { gitemid: number } | null): void {
        const hasGuide = this.upgradeBuildGuide.isActive() || this.haveAreaGuide.isActive();
        const handled =
            this.upgradeBuildGuide.onBuildClickUpgrade(data) || this.haveAreaGuide.onBuildClickUpgrade(data);
        this.cancelGuideIfUnhandled(hasGuide && !!data, handled);
    }

    private onAreaLockClick(data: { curArea: number; targetArea: number } | null): void {
        const hasGuide = this.buyAreaGuide.isActive();
        const handled = this.buyAreaGuide.onAreaLockClick(data);
        this.cancelGuideIfUnhandled(hasGuide && !!data, handled);
    }

    private onAreaLockBuyFailed(res: unknown): void {
        this.buyAreaGuide.onAreaLockBuyFailed(res);
    }

    private onGuideCancel(data?: { reason?: string }): void {
        if (data?.reason === 'emptyMapTap' && this.linearTaskBuildWorkflow.isWaitingBuildFx()) {
            return;
        }
        if (
            !this.linearTaskBuildWorkflow.isActive() &&
            !this.buyBuildGuide.isActive() &&
            !this.upgradeBuildGuide.isActive() &&
            !this.buyAreaGuide.isActive() &&
            !this.haveAreaGuide.isActive()
        ) {
            return;
        }

        this.clearGuide();
    }

    private cancelGuideIfUnhandled(hasGuide: boolean, handled: boolean): void {
        if (!hasGuide || handled) {
            return;
        }

        this.clearGuide();
    }

    private onMainRefreshUI(): void {
        this.buyAreaGuide.onMainRefreshUI();

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | null;
        const currentTask = taskModel?.curLineTask;
        const currentTaskId = currentTask?.task_id || 0;
        if (currentTaskId === this.lastObservedMainTaskId) {
            return;
        }

        this.lastObservedMainTaskId = currentTaskId;
        if (currentTaskId <= 0 || currentTask?.status !== 1) {
            return;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            currentTaskId,
        ) as TBLineTask | null;
        if (task?.cate === MainTaskType.BuyArea) {
            this.onMainTaskGuideStart(task);
        }
    }

    private onMainTaskCompleted(taskData?: LinkTaskData): void {
        if (this.linearTaskBuildWorkflow.onMainTaskCompleted(taskData)) {
            return;
        }

        if (this.buyBuildGuide.onMainTaskCompleted(taskData)) {
            return;
        }

        if (this.upgradeBuildGuide.onMainTaskCompleted(taskData)) {
            return;
        }

        this.showMainTaskCompleted();
    }

    private onBuildUpgradeFxFinished(data: { gitemid: number } | null): void {
        this.notifyMainTaskEventDone('upgrade', data);
        this.upgradeBuildGuide.onBuildUpgradeFxFinished(data);
    }

    private onBuildUpgradeFailed(data: { gitemid?: number } | null): void {
        this.upgradeBuildGuide.onBuildUpgradeFailed(data);
    }

    private onMainTaskRewardSuccess(data: { cate?: number } | null): void {
        if (!data || data.cate !== MainTaskType.UpgradeBuild) {
            return;
        }

        if (this.upgradeRewardMaskVisible) {
            return;
        }

        this.upgradeRewardMaskVisible = true;
        this.emitUI(UIEventName.UIMain_setMask, true);
        this.scheduleOnce(this.releaseUpgradeRewardMaskCallback, TaskMain.UpgradeRewardMaskReleaseDelay);
    }

    private releaseUpgradeRewardMask(): void {
        this.unschedule(this.releaseUpgradeRewardMaskCallback);
        if (!this.upgradeRewardMaskVisible) {
            return;
        }

        this.upgradeRewardMaskVisible = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
    }

    private onBuildCreateFxFinished(data: { gitemid: number } | null): void {
        this.scheduleBuildCreateFxMaskRelease();
        this.buyBuildGuide.onBuildCreateFxFinished(data);
        this.notifyMainTaskEventDone('buy', data);
    }

    private onLinearBuildConfirmClicked(guideID: number): void {
        if (this.newPlayerBuildBridge.onConfirmClicked(Number(guideID) || 0)) {
            this.linearTaskBuildWorkflow.onConfirmClicked();
        }
    }

    public onPlacementReady(taskID: number): boolean {
        const isReady = this.newPlayerBuildBridge.onPlacementReady(taskID);
        if (!isReady) {
            this.newPlayerBuildBridge.clear();
        }
        return isReady;
    }

    public onBuildFlowCompleted(taskID: number, taskCompleted: boolean): void {
        this.newPlayerBuildBridge.onBuildFlowCompleted(taskID, taskCompleted);
    }

    private scheduleBuildCreateFxMaskRelease(): void {
        this.unschedule(this.releaseBuildCreateFxMaskCallback);
        this.buildCreateFxMaskReleaseScheduled = true;
        this.scheduleOnce(this.releaseBuildCreateFxMaskCallback, TaskMain.BuildCreateFxMaskReleaseDelay);
    }

    private releaseBuildCreateFxMask(): void {
        this.buildCreateFxMaskReleaseScheduled = false;
        this.hideMainTaskCompletionMask();
    }

    private hasActiveGuide(): boolean {
        return (
            this.linearTaskBuildWorkflow.isActive() ||
            this.buyBuildGuide.isActive() ||
            this.upgradeBuildGuide.isActive() ||
            this.buyAreaGuide.isActive() ||
            this.haveAreaGuide.isActive()
        );
    }

    public isGuideActive(): boolean {
        return this.hasActiveGuide();
    }

    private syncUpgradeGuideTouchLock(): void {
        const mainTouch = this.node.getComponent(MainTouch);
        if (mainTouch) {
            mainTouch.setUpgradeGuideTouchLocked(this.upgradeBuildGuide.isActive() || this.haveAreaGuide.isActive());
        }
    }

    public isBuyBuildStrongGuideActive(): boolean {
        return this.buyBuildGuide.isStrongGuide();
    }

    public isUpgradeGuideActive(): boolean {
        return this.upgradeBuildGuide.isActive();
    }

    public resolveUpgradeTarget(task: TBLineTask): BuildData | null {
        return this.upgradeBuildGuide.resolveUpgradeTarget(task);
    }

    private hasStrongGuide(): boolean {
        return this.buyBuildGuide.isStrongGuide();
    }

    private getActiveFingerWorldPosition(): cc.Vec2 | null {
        return (
            this.buyBuildGuide.getFingerWorldPosition() ||
            this.upgradeBuildGuide.getFingerWorldPosition() ||
            this.haveAreaGuide.getFingerWorldPosition()
        );
    }

    private findChildByPath(root: cc.Node, path: string): cc.Node | null {
        let current: cc.Node | null = root;
        for (const name of path.split('/')) {
            current = current ? current.getChildByName(name) : null;
            if (!current) {
                return null;
            }
        }

        return current;
    }

    private checkGuidePopupTouch(location: cc.Vec2): GuidePopupTouchResult {
        if (UIManager.Instance.GetUIView(UIName.UICommon)) {
            if (this.isTouchOnPopupNode({ viewName: UIName.UICommon, childPath: 'bg/layout/skipBtn', location })) {
                UIManager.Instance.DestroyUIView(UIName.UICommon);
                this.clearGuide();
                return 'block';
            }

            return this.isTouchOnPopupNode({ viewName: UIName.UICommon, childPath: 'bg/layout/useBtn', location })
                ? 'allow'
                : 'block';
        }

        if (UIManager.Instance.GetUIView(UIName.UIBuildUpgrade)) {
            if (this.isTouchOnPopupNode({ viewName: UIName.UIBuildUpgrade, childPath: 'bg/btn_close', location })) {
                if (UIManager.Instance.GetUIView(UIName.UIBuildInfo)) {
                    UIManager.Instance.DestroyUIView(UIName.UIBuildInfo);
                }
                UIManager.Instance.DestroyUIView(UIName.UIBuildUpgrade);
                this.clearGuide();
                return 'block';
            }

            return this.isTouchOnPopupNode({
                viewName: UIName.UIBuildUpgrade,
                childPath: 'bg/useBtn',
                location,
                hitScale: 1.5,
            })
                ? 'allow'
                : 'block';
        }

        const buildInfoView = UIManager.Instance.GetUIView(UIName.UIBuildInfo);
        if (buildInfoView) {
            const panelRootPath = buildInfoView.getChildByName('bgPiece')?.active ? 'bgPiece' : 'bg';
            if (
                this.isTouchOnPopupNode({
                    viewName: UIName.UIBuildInfo,
                    childPath: `${panelRootPath}/btn_close`,
                    location,
                })
            ) {
                UIManager.Instance.DestroyUIView(UIName.UIBuildInfo);
                this.clearGuide();
                return 'block';
            }

            return this.isTouchOnPopupNode({
                viewName: UIName.UIBuildInfo,
                childPath: `${panelRootPath}/useBtn`,
                location,
            })
                ? 'allow'
                : 'block';
        }

        return 'none';
    }

    private isTouchOnPopupNode(data: GuidePopupNodeHitData): boolean {
        const { viewName, childPath, location, hitScale = 1 } = data;
        const view = UIManager.Instance.GetUIView(viewName);
        if (!view) {
            return false;
        }

        const node = this.findChildByPath(view, childPath);
        if (!node || !node.activeInHierarchy) {
            return false;
        }

        const rect = node.getBoundingBoxToWorld();
        if (hitScale <= 1) {
            return rect.contains(location);
        }

        const width = rect.width * hitScale;
        const height = rect.height * hitScale;
        const centerX = rect.x + rect.width * 0.5;
        const centerY = rect.y + rect.height * 0.5;
        return new cc.Rect(centerX - width * 0.5, centerY - height * 0.5, width, height).contains(location);
    }

    private async ensureGuideView(): Promise<cc.Node | null> {
        if (this.isMainGuideActive()) {
            this.destroyGuideView();
            return null;
        }

        if (this.guideView && this.guideView.isValid) {
            return this.guideView;
        }

        if (this.ensureGuideViewPromise) {
            return this.ensureGuideViewPromise;
        }

        this.ensureGuideViewPromise = this.loadGuideView();
        const view = await this.ensureGuideViewPromise;
        this.ensureGuideViewPromise = null;
        return view;
    }

    private async loadGuideView(): Promise<cc.Node | null> {
        if (this.isDestroyed || this.isMainGuideActive()) {
            return null;
        }

        let view = UIManager.Instance.GetUIView(UIName.UIGuideTask) || null;
        if (!view) {
            const mainAsset = this.node.getComponent(MainAsset) as MainAsset | null;
            const prefab = mainAsset ? await mainAsset.getPrefab(MainPrefabPath.UIGuideTask) : null;
            if (this.isDestroyed || this.isMainGuideActive()) {
                return null;
            }

            if (prefab) {
                view = UIManager.Instance.ShowUIPrefab(prefab, UIName.UIGuideTask, false) || null;
            }
        }

        if (this.isDestroyed || this.isMainGuideActive()) {
            this.destroyGuideView();
            return null;
        }

        if (!view) {
            return null;
        }

        this.refreshGuideViewZIndex(view);
        this.guideView = view;
        this.maskNode = this.findChildByPath(view, 'mask');
        this.overlayNode = this.findChildByPath(view, 'overlay');
        this.fingerNode = this.findChildByPath(view, 'overlay/shouzhi');
        this.lightQuanNode = this.findChildByPath(view, 'overlay/cxxb_tx_lightquan');
        this.configureGuideNodes();
        this.bindGuideClick();
        this.syncGuideMask();

        return view;
    }

    private isMainGuideActive(): boolean {
        if (!UIManager.Instance) {
            return false;
        }

        const view = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        return !!(view && view.isValid && view.activeInHierarchy);
    }

    public destroyGuideView(): void {
        UIUtil.stopShouzhiScaleTween(this.fingerNode);
        UIUtil.stopShouzhiLightQuanTween(this.lightQuanNode);
        this.guideView = null;
        this.maskNode = null;
        this.overlayNode = null;
        this.fingerNode = null;
        this.lightQuanNode = null;

        if (UIManager.Instance && UIManager.Instance.GetUIView(UIName.UIGuideTask)) {
            UIManager.Instance.DestroyUIView(UIName.UIGuideTask);
        }
    }

    private configureGuideNodes(): void {
        if (this.guideView) {
            const visibleSize = cc.view.getVisibleSize();
            this.guideView.setContentSize(visibleSize);
            this.refreshGuideViewZIndex();
        }

        if (this.maskNode) {
            const visibleSize = cc.view.getVisibleSize();
            this.maskNode.setContentSize(cc.size(visibleSize.width * 2, visibleSize.height * 2));
            this.maskNode.setPosition(cc.v2(0, 0));
            this.maskNode.zIndex = LayerZIndex.MainGuideMask;
        }

        if (this.overlayNode) {
            this.overlayNode.zIndex = LayerZIndex.MainGuideOverlay;
        }

        if (this.fingerNode) {
            this.fingerNode.active = false;
            this.fingerNode.zIndex = LayerZIndex.MainGuideFinger;
        }

        if (this.lightQuanNode) {
            this.lightQuanNode.active = false;
            this.lightQuanNode.zIndex = LayerZIndex.MainGuideOverlay;
        }
    }

    private showLightQuan(): void {
        if (!this.lightQuanNode) {
            return;
        }

        UIUtil.playShouzhiLightQuanTween(this.lightQuanNode);
    }

    private hideLightQuan(): void {
        UIUtil.stopShouzhiLightQuanTween(this.lightQuanNode);
    }

    private bindGuideClick(): void {
        this.syncGuideTouchHandlers();
    }

    private syncGuideTouchHandlers(): void {
        const isStrongGuide = this.hasStrongGuide();
        this.syncGuideTouchNode(this.maskNode, isStrongGuide);
        this.syncGuideTouchNode(this.fingerNode, isStrongGuide || this.upgradeBuildGuide.isActive());
    }

    private syncGuideTouchNode(node: cc.Node | null, shouldBind: boolean): void {
        if (!node) {
            return;
        }

        node.off(cc.Node.EventType.TOUCH_START, this.onGuideTouchBlock, this);
        node.off(cc.Node.EventType.TOUCH_MOVE, this.onGuideTouchBlock, this);
        node.off(cc.Node.EventType.TOUCH_CANCEL, this.onGuideTouchBlock, this);
        node.off(cc.Node.EventType.TOUCH_END, this.onGuideTouchEnd, this);
        if (!shouldBind) {
            return;
        }

        node.on(cc.Node.EventType.TOUCH_START, this.onGuideTouchBlock, this);
        node.on(cc.Node.EventType.TOUCH_MOVE, this.onGuideTouchBlock, this);
        node.on(cc.Node.EventType.TOUCH_CANCEL, this.onGuideTouchBlock, this);
        node.on(cc.Node.EventType.TOUCH_END, this.onGuideTouchEnd, this);
    }

    private syncGuideMask(): void {
        if (!this.maskNode) {
            return;
        }

        this.refreshGuideViewZIndex();
        this.maskNode.active = this.hasStrongGuide();
        this.maskNode.zIndex = LayerZIndex.MainGuideMask;
        if (this.overlayNode) {
            this.overlayNode.zIndex = LayerZIndex.MainGuideOverlay;
        }
        if (this.fingerNode) {
            this.fingerNode.zIndex = LayerZIndex.MainGuideFinger;
        }
        this.syncGuideTouchHandlers();
    }

    private onGuideTouchBlock(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
    }

    private onGuideTouchEnd(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }

        // 任务引导层独立于主界面，确认建造后也要拦住它转发的返回点击。
        if (this.node.getComponent(BuildTouch)?.isTaskBuildProgressActive()) return;
        this.idleTimer = 0;

        const location = event ? event.getLocation() : null;
        if (this.hasStrongGuide()) {
            if (location) {
                this.buyBuildGuide.onStrongGuideTouch(location);
            }
            return;
        }

        if (location) {
            const popupTouchResult = this.checkGuidePopupTouch(location);
            if (popupTouchResult === 'block') {
                return;
            }
        }

        if (!this.buyBuildGuide || !this.upgradeBuildGuide || !this.buyAreaGuide || !this.haveAreaGuide) {
            this.clearGuide();
            return;
        }

        if (!GuideTapGuard.tryBegin()) return;
        if (this.buyBuildGuide.onFingerClick()) {
            return;
        }

        if (this.upgradeBuildGuide.onGuideClick()) {
            return;
        }

        if (this.haveAreaGuide.onGuideClick()) {
            return;
        }
    }

    private refreshGuideViewZIndex(view: cc.Node | null = this.guideView): void {
        if (!view || !view.isValid) {
            return;
        }

        view.zIndex = LayerZIndex.GuideView;
        if (view.parent) {
            view.setSiblingIndex(view.parent.childrenCount - 1);
        }
    }
}
