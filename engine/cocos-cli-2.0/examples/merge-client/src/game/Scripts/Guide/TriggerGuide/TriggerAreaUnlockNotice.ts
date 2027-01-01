import { ServiceName, GuideTriggerAreaUnlockNoticeID, MainTaskType } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { IMainTriggerGuideHost } from '../MainLineTask';
import GuideTapGuard from '../GuideTapGuard';

export default class TriggerAreaUnlockNotice {
    private static readonly TargetRetryLimit = 120;
    private canComplete = false;
    private guideShownFrame = -1;
    private retryGeneration = 0;
    private focusPrepared = false;
    private popupSleepActive = false;
    private targetAreaID = 0;
    private targetNode: cc.Node | null = null;
    private maskNode: cc.Node | null = null;
    private readonly onMaskTouchEnd = (event: cc.Event.EventTouch): void => {
        if (!this.canComplete || !this.ui.isCurrentGuideTrigger(GuideTriggerAreaUnlockNoticeID, 0)) {
            return;
        }

        if (cc.director.getTotalFrames() <= this.guideShownFrame) {
            return;
        }

        event.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) return;
        const targetArea = this.getClickedTargetArea(event);
        this.clear();
        if (targetArea > 0) {
            this.ui.emitUI(UIEventName.MainTaskGuide_AreaLoadingClicked, { targetArea });
        }
        this.ui.finishGuideTrigger();
    };

    constructor(private readonly ui: IMainTriggerGuideHost) {}

    public initGuide(guideTriggerID: number, guideTriggerCount: number): boolean {
        if (guideTriggerID !== GuideTriggerAreaUnlockNoticeID) {
            return false;
        }
        if (guideTriggerCount !== 0) {
            return false;
        }

        this.clear();
        this.popupSleepActive = true;
        this.ui.setAreaUnlockNoticePopupSleep(true);
        this.refreshGuide();
        return true;
    }

    public clear(): void {
        const mask = this.maskNode;
        this.maskNode = null;
        this.canComplete = false;
        this.guideShownFrame = -1;
        this.focusPrepared = false;
        this.targetAreaID = 0;
        this.targetNode = null;
        this.retryGeneration += 1;
        if (mask && cc.isValid(mask)) {
            mask.targetOff(this);
        }
        if (this.popupSleepActive) {
            this.popupSleepActive = false;
            this.ui.setAreaUnlockNoticePopupSleep(false);
        }
    }

    private refreshGuide(retryCount = 0, generation = this.retryGeneration): void {
        if (generation !== this.retryGeneration) {
            return;
        }
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerAreaUnlockNoticeID, 0)) {
            return;
        }

        if (!this.focusPrepared && this.ui.isAreaUnlockCameraAnimating()) {
            this.retryTargetLookup(retryCount);
            return;
        }

        if (!this.focusPrepared) {
            this.ui.showMaskB();
            this.ui.prepareAreaUnlockNoticeFocus();
            this.focusPrepared = true;
        }

        const taskID = Number(
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(GuideTriggerAreaUnlockNoticeID)
                ?.guidetrigger?.[0]?.value || 0,
        );
        const targetTask =
            taskID > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskID) : undefined;
        const targetAreaID = Number(targetTask?.value || 0);
        if (!targetTask || targetTask.cate !== MainTaskType.BuyArea || targetAreaID <= 0) {
            this.ui.closeGuideTriggerVisual();
            return;
        }

        this.targetAreaID = targetAreaID;
        const target = this.ui.getAreaUnlockTargetNode(targetAreaID);
        if (
            !target ||
            !this.ui.focusAreaUnlockTarget(
                target,
                () => this.onTargetFocused(target, retryCount, generation),
                () => this.onCameraFocusCanceled(generation),
            )
        ) {
            this.retryTargetLookup(retryCount);
        }
    }

    private retryTargetLookup(retryCount: number): void {
        if (retryCount >= TriggerAreaUnlockNotice.TargetRetryLimit) {
            this.ui.closeGuideTriggerVisual();
            return;
        }

        const generation = this.retryGeneration;
        this.ui.scheduleOnce(() => this.refreshGuide(retryCount + 1, generation), 0.1);
    }

    private onTargetFocused(target: cc.Node, retryCount: number, generation: number): void {
        if (generation !== this.retryGeneration) {
            return;
        }
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerAreaUnlockNoticeID, 0)) {
            return;
        }
        if (!cc.isValid(target, true)) {
            this.retryTargetLookup(retryCount);
            return;
        }

        if (!this.ui.showAreaUnlockNoticeCutout(target)) {
            this.ui.closeGuideTriggerVisual();
            return;
        }

        const mask = this.ui.getChildByUrl('maskB');
        if (!mask || !cc.isValid(mask)) {
            this.ui.closeGuideTriggerVisual();
            return;
        }

        this.maskNode = mask;
        this.targetNode = target;
        this.guideShownFrame = cc.director.getTotalFrames();
        this.canComplete = true;
        mask.targetOff(this);
        mask.on(cc.Node.EventType.TOUCH_END, this.onMaskTouchEnd, this, true);
    }

    private getClickedTargetArea(event: cc.Event.EventTouch): number {
        const target = this.targetNode;
        if (!target || !cc.isValid(target, true) || this.targetAreaID <= 0) {
            return 0;
        }

        const rect = target.getBoundingBoxToWorld();
        const point = event.getLocation();
        const isInsideTarget =
            point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
        return isInsideTarget ? this.targetAreaID : 0;
    }

    private onCameraFocusCanceled(generation: number): void {
        if (generation !== this.retryGeneration) {
            return;
        }
        this.clear();
        if (this.ui.isCurrentGuideTrigger(GuideTriggerAreaUnlockNoticeID, 0)) {
            this.ui.closeGuideTriggerVisual();
        }
    }
}
