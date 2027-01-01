import { UIManager } from '../../FrameWork/manager/UIManager';
import { ServiceName, ModelName, MainTaskType, MapScaleConfig, TaskMain } from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type { TBBuilding, TBLineTask } from '../Config/JsonTypes';
import type MainTaskGuide from '../Main/MainTaskGuide';
import MainTouch from '../Main/MainTouch';
import MapBuild from '../Main/MapBuild';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import UIBuildUpgradeUICtrl from '../UI/Main/UIBuildUpgradeUICtrl';
import type { BuildUpgradePendingNext, BuildUpgradeWorkflowState } from '../Workflow/BuildUpgrade';
import BuildUpgradeWorkflow from '../Workflow/BuildUpgrade';
import type { BuildData, LinkTaskData } from '../Config/types';

interface StartUpgradeStepOptions {
    task: TBLineTask;
    targetBuildData: BuildData;
    directUpgrade?: boolean;
    autoUpgrade?: boolean;
    focusBuild?: boolean;
    originalMapScale?: number | null;
}

export default class MainTaskUpgradeBuild {
    private readonly workflow = new BuildUpgradeWorkflow();

    private get state(): Readonly<BuildUpgradeWorkflowState> | null {
        return this.workflow.getState();
    }

    public constructor(private readonly host: MainTaskGuide) {}

    public isActive(): boolean {
        return !!this.state;
    }

    public clear(): void {
        this.cancelAndRestoreGuideCamera();
        this.clearPendingNextUpgrade();
        this.clearSelectedBuild();
        this.host.hideBuildControl();
        this.host.node.getComponent(MainTouch)?.setUpgradeGuideInputLocked(false);
        this.workflow.clear();
    }

    public onGuideClick(): boolean {
        if (!this.state) {
            return false;
        }

        switch (this.state.phase) {
            case 'upgradeSelectBuild':
                return this.guideSelectBuild();
            case 'upgradeClickUp':
                return this.guideClickUp();
            case 'upgradeConfirmUse':
                return this.guideConfirmUpgrade();
            default:
                return true;
        }
    }

    public start(task: TBLineTask): boolean {
        const targetBuildData = this.resolveUpgradeTarget(task);
        if (!targetBuildData) {
            this.host.clearGuide();
            return false;
        }

        const originalMapScale = this.state ? this.state.originalMapScale : null;
        this.host.clearGuide();
        return this.startStep({ task, targetBuildData, originalMapScale });
    }

    public startDirectUpgrade(task: TBLineTask): boolean {
        const targetBuildData = this.resolveUpgradeTarget(task);
        if (!targetBuildData) {
            const options = this.getUpgradeTargetOptions(task);
            console.warn('[MainTaskUpgradeBuild] direct upgrade target unavailable', {
                taskID: task.id,
                targetLevel: task.value,
                buildIDs: task.Building,
                positions: task.pos,
                locallyComplete: options ? this.workflow.isTaskLocallyComplete(options) : false,
                buildCount: options ? options.builds.length : 0,
                clientBuilds: options
                    ? options.builds.map(buildData => ({
                          id: buildData.id,
                          level: buildData.level,
                          x: buildData.x,
                          y: buildData.y,
                          gitemid: buildData.gitemid,
                      }))
                    : [],
            });
            this.host.clearGuide();
            return false;
        }

        const originalMapScale = this.state ? this.state.originalMapScale : null;
        this.host.clearGuide();
        return this.startStep({ task, targetBuildData, autoUpgrade: true, originalMapScale });
    }

    private startStep(options: StartUpgradeStepOptions): boolean {
        const {
            task,
            targetBuildData,
            directUpgrade = false,
            autoUpgrade = false,
            focusBuild = true,
            originalMapScale = null,
        } = options;
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
            targetBuildData.id,
        ) as TBBuilding | null;
        const mainTouch = this.host.node.getComponent(MainTouch);
        if (!build || !mainTouch) {
            this.host.clearGuide();
            return false;
        }

        this.clearSelectedBuild();
        const state: BuildUpgradeWorkflowState = {
            task,
            build,
            targetLevel: task.value || targetBuildData.level + 1,
            gitemid: targetBuildData.gitemid,
            startLevel: targetBuildData.level,
            gridX: targetBuildData.x,
            gridY: targetBuildData.y,
            phase: autoUpgrade ? 'upgradeWaitResult' : directUpgrade ? 'upgradeConfirmUse' : 'upgradeSelectBuild',
            upgradeViewInited: false,
            originalMapScale,
            completion: {
                pendingMainTaskCompleted: false,
                upgradeFxFinishedBeforeTaskCompleted: false,
                pendingNextUpgrade: null,
            },
        };
        this.workflow.start(state);
        this.host.showMainTaskCompletionMask();
        mainTouch.setUpgradeGuideInputLocked(true);
        this.host.hideFinger();
        const onFocusComplete = (): void => {
            if (this.state !== state) {
                return;
            }

            if (autoUpgrade) {
                this.startUpgradeRequest();
                return;
            }

            if (directUpgrade) {
                this.host.hideMainTaskCompletionMask();
                this.openUpgradeViewDirectly();
                return;
            }

            this.host.hideMainTaskCompletionMask();
            this.host.resetFingerAnimation();
            this.host.showFinger();
            this.host.updateFingerPosition();
        };
        if (focusBuild) {
            const capturedScale = mainTouch.zoomForGuideBuild({
                build,
                gridX: targetBuildData.x,
                gridY: targetBuildData.y,
                onComplete: onFocusComplete,
            });
            if (state.originalMapScale === null) {
                this.workflow.update({ originalMapScale: capturedScale });
            }
        } else {
            onFocusComplete();
        }

        return true;
    }

    private startUpgradeRequest(): void {
        if (!this.state) {
            return;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            this.host.clearGuide();
            return;
        }

        this.host.node.getComponent(MainTouch)?.setUpgradeGuideInputLocked(true);
        mapModel.netBuildUpgrade(this.state.gitemid, this.state.task.id);
    }

    public onMapUpdateBuild(data: BuildData | null): void {
        if (!data || !this.state) {
            return;
        }

        if (data.gitemid === this.state.gitemid && data.level > this.state.startLevel) {
            this.host.node.getComponent(MainTouch)?.setUpgradeGuideInputLocked(true);
            const task = this.state.task;
            this.host.showMainTaskCompletionMask();

            if (this.isTaskLocallyComplete(task)) {
                this.waitForUpgradeFxBeforeMainTaskCompleted(data.gitemid);
                return;
            }

            const nextTarget = this.resolveUpgradeTarget(task);
            if (!nextTarget) {
                this.host.clearGuide();
                return;
            }

            this.waitForUpgradeFxBeforeNextStep(task, nextTarget, data.gitemid);
        }
    }

    public onMainTaskCompleted(taskData?: LinkTaskData): boolean {
        if (!this.shouldDelayMainTaskCompleted(taskData)) {
            return false;
        }

        if (this.state && this.state.completion.upgradeFxFinishedBeforeTaskCompleted) {
            this.workflow.updateCompletion({ upgradeFxFinishedBeforeTaskCompleted: false });
            this.host.showMainTaskCompleted();
            return true;
        }

        this.delayMainTaskCompleted();
        return true;
    }

    public onBuildUpgradeFxFinished(_data: { gitemid: number } | null): void {}

    public onBuildUpgradeFailed(data: { gitemid?: number } | null): void {
        if (!data || !this.state || this.state.phase !== 'upgradeWaitResult' || data.gitemid !== this.state.gitemid) {
            return;
        }

        this.host.clearGuide();
    }

    private clearSelectedBuild(): void {
        if (!this.state) {
            return;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            this.state.gitemid,
        );
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (mapBuild) {
            mapBuild.setSelected(false);
        }
    }

    private waitForUpgradeFxBeforeNextStep(task: TBLineTask, nextTarget: BuildData, previousGitemid: number): void {
        this.clearPendingNextUpgrade();
        this.clearSelectedBuild();
        this.host.hideBuildControl();
        this.host.hideFinger();
        this.workflow.updateCompletion({
            pendingNextUpgrade: {
                task,
                targetBuildData: ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(nextTarget),
                previousGitemid,
                originalMapScale: this.state ? this.state.originalMapScale : null,
            },
        });
        this.host.enqueueMainTaskEvent({
            type: 'upgrade',
            match: (data?: unknown) => {
                const fxData = data as { gitemid?: number } | null;
                return !!fxData && fxData.gitemid === previousGitemid;
            },
            onAnimationDone: () => {
                this.openPendingNextUpgrade(null);
            },
            timeout: TaskMain.AnimationTimeout,
        });
    }

    private waitForUpgradeFxBeforeMainTaskCompleted(gitemid: number): void {
        this.clearPendingNextUpgrade();
        this.clearSelectedBuild();
        this.host.hideBuildControl();
        this.host.hideFinger();
        this.host.enqueueMainTaskEvent({
            type: 'upgrade',
            match: (data?: unknown) => {
                const fxData = data as { gitemid?: number } | null;
                return !!fxData && fxData.gitemid === gitemid;
            },
            onAnimationDone: () => {
                this.restoreGuideCamera(() => {
                    this.host.hideMainTaskCompletionMask();
                    this.workflow.updateCompletion({ upgradeFxFinishedBeforeTaskCompleted: true });
                    this.openPendingMainTaskCompleted();
                });
            },
            timeout: TaskMain.AnimationTimeout,
        });
    }

    private openPendingNextUpgrade(data: { gitemid: number } | null): void {
        const pendingNextUpgrade = this.state ? this.state.completion.pendingNextUpgrade : null;
        if (!pendingNextUpgrade) {
            return;
        }

        if (data && data.gitemid > 0 && data.gitemid !== pendingNextUpgrade.previousGitemid) {
            return;
        }

        const pending: BuildUpgradePendingNext = pendingNextUpgrade;
        this.clearPendingNextUpgrade();
        this.startStep({
            task: pending.task,
            targetBuildData: pending.targetBuildData,
            directUpgrade: true,
            focusBuild: pending.targetBuildData.gitemid === pending.previousGitemid,
            originalMapScale: pending.originalMapScale,
        });
    }

    private clearPendingNextUpgrade(): void {
        this.workflow.updateCompletion({ pendingNextUpgrade: null });
    }

    private cancelAndRestoreGuideCamera(): void {
        if (!this.state) {
            return;
        }

        const mainTouch = this.host.node.getComponent(MainTouch);
        if (mainTouch) {
            mainTouch.cancelGuideCameraAnimation();
        }

        const originalMapScale = this.state.originalMapScale;
        this.workflow.update({ originalMapScale: null });
        if (mainTouch && originalMapScale !== null) {
            mainTouch.restoreBuildScale(originalMapScale, undefined, MapScaleConfig.MainTaskFocusDuration);
        }
    }

    private restoreGuideCamera(onComplete: () => void): void {
        if (!this.state || this.state.originalMapScale === null) {
            onComplete();
            return;
        }

        const state = this.state;
        const originalMapScale = state.originalMapScale;
        const mainTouch = this.host.node.getComponent(MainTouch);
        if (!mainTouch) {
            this.workflow.update({ originalMapScale: null });
            onComplete();
            return;
        }

        if (originalMapScale === null || originalMapScale === undefined) {
            onComplete();
            return;
        }

        mainTouch.restoreBuildScale(
            originalMapScale,
            () => {
                if (this.state !== state) {
                    return;
                }

                this.workflow.update({ originalMapScale: null });
                onComplete();
            },
            MapScaleConfig.MainTaskFocusDuration,
        );
    }

    private openUpgradeViewDirectly(): void {
        if (!this.state) {
            return;
        }

        this.host.hideBuildControl();
        this.host.emitUI(UIControllerName.UIController_UIBuildUpgrade, { gitemid: this.state.gitemid });
        this.tryInitUpgradeViewData();
        this.host.resetFingerAnimation();
        this.host.showFinger();
        this.host.updateFingerPosition();
    }

    private shouldDelayMainTaskCompleted(taskData?: LinkTaskData): boolean {
        if (!this.state && !this.hasPendingMainTaskCompleted() && !this.hasUpgradeFxFinishedBeforeTaskCompleted()) {
            return false;
        }

        const taskId = taskData && taskData.task_id ? taskData.task_id : 0;
        if (taskId <= 0) {
            return false;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId);
        return !!task && task.cate === MainTaskType.UpgradeBuild;
    }

    private delayMainTaskCompleted(): void {
        this.workflow.updateCompletion({ pendingMainTaskCompleted: true });
    }

    private openPendingMainTaskCompleted(): void {
        if (!this.hasPendingMainTaskCompleted()) {
            return;
        }

        this.workflow.updateCompletion({ pendingMainTaskCompleted: false });
        this.host.showMainTaskCompleted();
    }

    private hasPendingMainTaskCompleted(): boolean {
        return !!this.state && this.state.completion.pendingMainTaskCompleted;
    }

    private hasUpgradeFxFinishedBeforeTaskCompleted(): boolean {
        return !!this.state && this.state.completion.upgradeFxFinishedBeforeTaskCompleted;
    }

    private isTaskLocallyComplete(task: TBLineTask): boolean {
        const options = this.getUpgradeTargetOptions(task);
        return !!options && this.workflow.isTaskLocallyComplete(options);
    }

    public onMapSelectPlacedBuild(data: { gitemid: number } | null): boolean {
        if (!data || !this.state) {
            return false;
        }

        if (data.gitemid !== this.state.gitemid) {
            return false;
        }

        if (this.state.phase === 'upgradeSelectBuild') {
            this.workflow.transition(['upgradeSelectBuild', 'upgradeClickUp'], 'upgradeClickUp');
            this.host.resetFingerAnimation();
            this.host.updateFingerPosition();

            return true;
        }

        if (this.state.phase === 'upgradeClickUp') {
            this.host.resetFingerAnimation();
            this.host.showFinger();
            this.host.updateFingerPosition();
            return true;
        }

        return false;
    }

    public onBuildClickUpgrade(data: { gitemid: number } | null): boolean {
        if (
            !data ||
            !this.state ||
            (this.state.phase !== 'upgradeSelectBuild' && this.state.phase !== 'upgradeClickUp')
        ) {
            return false;
        }

        if (data.gitemid !== this.state.gitemid) {
            return false;
        }

        if (!this.workflow.transition(['upgradeSelectBuild', 'upgradeClickUp'], 'upgradeConfirmUse')) {
            return false;
        }
        this.workflow.update({ upgradeViewInited: false });
        this.tryInitUpgradeViewData();
        this.host.resetFingerAnimation();
        this.host.showFinger();
        this.host.updateFingerPosition();
        return true;
    }

    public getFingerWorldPosition(): cc.Vec2 | null {
        if (!this.state) {
            return null;
        }

        if (this.state.phase === 'upgradeSelectBuild') {
            return this.host.getGuideWorldPosition(this.state.build, this.state.gridX, this.state.gridY);
        }

        if (this.state.phase === 'upgradeClickUp') {
            return this.host.getGuideBuildUpButtonWorldPosition(this.state.gitemid);
        }

        if (this.state.phase === 'upgradeConfirmUse') {
            const pos = this.host.getGuidePopupButtonWorldPosition(UIName.UIBuildUpgrade, 'bg/useBtn');
            if (pos) {
                // 抵消全局 fingerTargetOffset(50, -50)，使手指居中
                pos.y += 30;
            }
            return pos;
        }

        return null;
    }

    public resolveUpgradeTarget(task: TBLineTask): BuildData | null {
        const options = this.getUpgradeTargetOptions(task);
        return options ? this.workflow.resolveTarget(options) : null;
    }

    private getUpgradeTargetOptions(
        task: TBLineTask,
    ): { task: TBLineTask; builds: BuildData[]; positions: cc.Vec2[] } | null {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            return null;
        }

        return { task, builds: mapModel.builds, positions: BuildUpgradeWorkflow.parseTaskPositions(task.pos) };
    }

    private guideSelectBuild(): boolean {
        if (!this.state) {
            return false;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            this.state.gitemid,
        );
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild) {
            return false;
        }

        mapBuild.setSelected(true);
        this.host.showBuildControl(mapBuild);
        this.workflow.transition('upgradeSelectBuild', 'upgradeClickUp');
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();
        return true;
    }

    private guideClickUp(): boolean {
        if (!this.state) {
            return false;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            this.state.gitemid,
        );
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild) {
            return false;
        }

        mapBuild.upgradeBuildEvent();
        this.host.hideBuildControl();
        if (!this.workflow.transition(['upgradeClickUp', 'upgradeConfirmUse'], 'upgradeConfirmUse')) {
            return false;
        }
        this.workflow.update({ upgradeViewInited: false });
        this.tryInitUpgradeViewData();
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();
        return true;
    }

    private guideConfirmUpgrade(): boolean {
        if (!this.state) {
            return false;
        }

        if (!this.initUpgradeViewData()) {
            return false;
        }
        const buildUpgradeView = UIManager.Instance.GetUIView(UIName.UIBuildUpgrade);
        const buildUpgradeCtrl = buildUpgradeView ? buildUpgradeView.getComponent(UIBuildUpgradeUICtrl) : null;
        if (!buildUpgradeCtrl || !buildUpgradeCtrl.useBtnEvent()) {
            return false;
        }

        this.host.node.getComponent(MainTouch)?.setUpgradeGuideInputLocked(true);
        if (!this.workflow.transition('upgradeConfirmUse', 'upgradeWaitResult')) {
            return false;
        }
        this.host.showMainTaskCompletionMask();
        this.host.hideFinger();
        return true;
    }

    private tryInitUpgradeViewData(retryCount = 20): void {
        if (!this.state || this.state.phase !== 'upgradeConfirmUse' || this.state.upgradeViewInited) {
            return;
        }

        if (this.initUpgradeViewData()) {
            this.host.updateFingerPosition();
            return;
        }

        if (retryCount <= 0) {
            return;
        }

        this.host.scheduleOnce(() => {
            this.tryInitUpgradeViewData(retryCount - 1);
        }, 0.05);
    }

    private initUpgradeViewData(): boolean {
        if (!this.state || this.state.phase !== 'upgradeConfirmUse') {
            return false;
        }

        const buildUpgradeView = UIManager.Instance.GetUIView(UIName.UIBuildUpgrade);
        const buildUpgradeCtrl = buildUpgradeView ? buildUpgradeView.getComponent(UIBuildUpgradeUICtrl) : null;
        if (!buildUpgradeCtrl) {
            return false;
        }
        buildUpgradeCtrl.initData({ gitemid: this.state.gitemid });
        this.workflow.update({ upgradeViewInited: true });
        return true;
    }
}
