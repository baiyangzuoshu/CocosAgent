import { UIManager } from '../../../FrameWork/manager/UIManager';
import { ServiceName, GuideTriggerLongOrderID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { type GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import type MapDataModel from '../../DataModel/MapDataModel';
import { type IMainTriggerGuideHost } from '../MainLineTask';
import MapBuild from '../../Main/MapBuild';
import MapCloud from '../../Main/MapCloud';
import MainTouch from '../../Main/MainTouch';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { BuildTaskGotoGameEventData } from '../../Config/types';

export default class TriggerLongOrderMain {
    private static readonly TargetReadyRetryIntervalSeconds = 1;
    private static readonly TargetReadyRetryLimit = 3;

    private readonly mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
    private readonly guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private completionSubmitting = false;
    private firstStepCompletionStarted = false;
    private waitingForBuildTaskStart = false;
    private entranceFocusStarted = false;
    private entranceDialogueMoved = false;
    private taskTipDialogueMoved = false;
    private mainMaskActive = false;
    private readonly finishAfterFirstStepDraw = () => this.completeAfterFirstStepShown();

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.UIBuildTaskTip_gotoGame, this.onBuildTaskTipGotoGame, this);
        this.ui.addUIEventListener(UIEventName.UIBuildTaskTip_Closed, this.onBuildTaskTipClosed, this);
        this.ui.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerFinished, this);
    }

    public isSupportGuideID(guideTriggerID: number): boolean {
        return guideTriggerID === GuideTriggerLongOrderID;
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number): boolean {
        if (guideTriggerID !== GuideTriggerLongOrderID) {
            return false;
        }

        if (guideTriggerCount === 0) {
            this.acquireMainMask();
            this.completionSubmitting = false;
            this.firstStepCompletionStarted = false;
            this.waitingForBuildTaskStart = false;
            this.entranceFocusStarted = false;
            this.restoreTaskTipDialogue();
            this.restoreEntranceDialogue();
            this.refreshEntranceGuide();
            return true;
        }
        if (guideTriggerCount === 1) {
            this.acquireMainMask();
            this.restoreEntranceDialogue();
            this.moveTaskTipDialogueUp();
            this.refreshBuildTaskTipGuide();
            return true;
        }

        return false;
    }

    private refreshEntranceGuide(retryCount: number = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 0)) {
            return;
        }

        const buildTask = this.getLongOrderBuildTaskNode();
        const orderEntrance = buildTask?.getChildByName('lock');
        const mainTouch = this.getMainTouch();
        const mapWorld = this.getMainMapWorld();
        const buildTaskActive = !!buildTask && buildTask.activeInHierarchy;
        const orderEntranceActive = !!orderEntrance && orderEntrance.activeInHierarchy;
        const targetReady =
            !!buildTask && !!orderEntrance && buildTaskActive && orderEntranceActive && !!mainTouch && !!mapWorld;
        if (!targetReady) {
            this.hideGuide();
            if (retryCount < TriggerLongOrderMain.TargetReadyRetryLimit) {
                this.ui.scheduleOnce(
                    () => this.refreshEntranceGuide(retryCount + 1),
                    TriggerLongOrderMain.TargetReadyRetryIntervalSeconds,
                );
            } else {
                const completionQueued = this.submitGuideCompletion();
                cc.warn(
                    `[TriggerLongOrderMain] 订单入口未就绪，已重试 ${retryCount} 次，` +
                        `提交完成=${completionQueued}，关闭引导并释放主界面遮罩：` +
                        `orderID=${this.getActiveLongOrderID()},buildTask=${!!buildTask}/${buildTaskActive},` +
                        `lock=${!!orderEntrance}/${orderEntranceActive},mainTouch=${!!mainTouch},mapWorld=${!!mapWorld},` +
                        `mapInputReady=${mainTouch?.isMapInputReady() ?? false}`,
                );
                this.exitGuide();
            }
            return;
        }

        if (this.entranceFocusStarted) {
            return;
        }

        this.entranceFocusStarted = true;
        this.hideGuide();
        mainTouch.focusGuideLayerPoint(mapWorld, buildTask.getPosition());
        this.moveEntranceDialogueDown();
        this.ui.showMaskTypeTarget({
            target: buildTask,
            targetPos: this.ui.getTargetCenterPos(buildTask),
            maskSize: cc.size(400, 500),
            clickTarget: orderEntrance,
            onClick: () => {
                if (this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 0)) {
                    this.ui.goToGuideTrigger(1);
                }
            },
            onOutsideClick: () => this.exitGuide(),
        });
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(orderEntrance));
        cc.director.once(cc.Director.EVENT_AFTER_DRAW, this.finishAfterFirstStepDraw, this);
    }

    private refreshBuildTaskTipGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 1)) {
            return;
        }

        const tipView = UIManager.Instance.GetUIView(UIName.UIBuildTaskTip);
        const useButton = tipView ? this.ui.getNodeByPath(tipView, 'bg/useBtn') : undefined;
        const popupScaleReady = !!tipView && Math.abs(tipView.scaleX - 1) < 0.01 && Math.abs(tipView.scaleY - 1) < 0.01;
        if (!tipView || !tipView.activeInHierarchy || !useButton || !useButton.activeInHierarchy || !popupScaleReady) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 120) {
                this.ui.scheduleOnce(() => this.refreshBuildTaskTipGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.ui.showMaskBTarget(useButton, {
            wholeTargetClickable: true,
            onOutsideClick: () => this.exitGuide(),
        });
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(useButton));
    }

    private completeAfterFirstStepShown(): void {
        const guideView = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        if (!guideView || !guideView.activeInHierarchy || !this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 0)) {
            return;
        }

        if (this.firstStepCompletionStarted) {
            return;
        }

        this.firstStepCompletionStarted = true;
        this.submitGuideCompletion();
    }

    private submitGuideCompletion(): boolean {
        const action = this.guideModel.buildGuideAction(GuideTriggerLongOrderID);
        this.guideModel.disableGuideTriggerForCurrentSession(GuideTriggerLongOrderID);
        this.completionSubmitting = this.guideModel.netGuideTrigger(GuideTriggerLongOrderID, action);
        return this.completionSubmitting;
    }

    private onBuildTaskTipGotoGame(data?: BuildTaskGotoGameEventData): void {
        if (data?.guideCompletionFinished || !this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 1)) {
            return;
        }

        if (!this.completionSubmitting) {
            return;
        }

        if (data) {
            data.waitForGuideCompletion = true;
        }
        this.waitingForBuildTaskStart = true;
    }

    private onBuildTaskTipClosed(): void {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerLongOrderID, 1)) {
            this.releaseMainMask();
            this.ui.closeGuideTriggerVisual();
        }
    }

    private onGuideTriggerFinished(result?: GuideTriggerRequestResult): void {
        if (!this.completionSubmitting || Number(result?.id) !== GuideTriggerLongOrderID) {
            return;
        }

        this.completionSubmitting = false;
        if (result?.success) {
            if (this.waitingForBuildTaskStart) {
                this.finishGuideAndContinueToGame();
            }
            return;
        }

        this.guideModel.disableGuideTriggerForCurrentSession(GuideTriggerLongOrderID);
        if (this.waitingForBuildTaskStart) {
            this.finishGuideAndContinueToGame();
            return;
        }

        this.exitGuide();
    }

    private finishGuideAndContinueToGame(): void {
        this.releaseMainMask();
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
        this.ui.emitUI(UIEventName.UIBuildTaskTip_gotoGame, { guideCompletionFinished: true });
    }

    private exitGuide(): void {
        this.completionSubmitting = false;
        this.releaseMainMask();
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
        this.ui.emitUI(UIEventName.GuideClose);
    }

    public clear(): void {
        this.releaseMainMask();
    }

    private getLongOrderBuildTaskNode(): cc.Node | undefined {
        const orderID = this.getActiveLongOrderID();
        if (orderID <= 0) {
            return undefined;
        }
        const mapWorld = this.getMainMapWorld();
        return MapBuild.findNodeByUid(mapWorld, -orderID);
    }

    private getMainMapWorld(): cc.Node | null {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        const mapCloud = mainView?.getComponent(MapCloud);
        return mapCloud?.getMapWorld() || null;
    }

    private getMainTouch(): MainTouch | null {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        return mainView?.getComponent(MainTouch) || null;
    }

    private getActiveLongOrderID(): number {
        if (this.mapModel.buildOrderState !== 1) {
            return 0;
        }
        if (this.mapModel.buildOrder > 0) {
            return this.mapModel.buildOrder;
        }

        return Number(ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.long_order || 0);
    }

    private hideGuide(): void {
        this.ui.hideGuideMask('maskB');
        this.ui.hideGuideMask('maskType');
        this.ui.setGuideTargetActive(false);
    }

    private acquireMainMask(): void {
        if (this.mainMaskActive) return;
        this.mainMaskActive = true;
        this.ui.emitUI(UIEventName.UIMain_setMask, true);
    }

    private releaseMainMask(): void {
        if (!this.mainMaskActive) return;
        this.mainMaskActive = false;
        this.ui.emitUI(UIEventName.UIMain_setMask, false);
    }

    private moveEntranceDialogueDown(): void {
        if (this.entranceDialogueMoved) {
            return;
        }

        const textBg = this.ui.getChildByUrl('overlay/textBg');
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        if (textBg) {
            textBg.y -= 200;
        }
        if (icon) {
            icon.y -= 200;
        }
        this.entranceDialogueMoved = true;
    }

    private restoreEntranceDialogue(): void {
        if (!this.entranceDialogueMoved) {
            return;
        }

        const textBg = this.ui.getChildByUrl('overlay/textBg');
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        if (textBg) {
            textBg.y += 200;
        }
        if (icon) {
            icon.y += 200;
        }
        this.entranceDialogueMoved = false;
    }

    private moveTaskTipDialogueUp(): void {
        if (this.taskTipDialogueMoved) {
            return;
        }

        const textBg = this.ui.getChildByUrl('overlay/textBg');
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        if (textBg) {
            textBg.y += 500;
        }
        if (icon) {
            icon.y += 500;
        }
        this.taskTipDialogueMoved = true;
    }

    private restoreTaskTipDialogue(): void {
        if (!this.taskTipDialogueMoved) {
            return;
        }

        const textBg = this.ui.getChildByUrl('overlay/textBg');
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        if (textBg) {
            textBg.y -= 500;
        }
        if (icon) {
            icon.y -= 500;
        }
        this.taskTipDialogueMoved = false;
    }
}
