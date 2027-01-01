import { GuideTriggerGeneratorUpgrade2ID, GuideTriggerGeneratorUpgradeIDs, ModelName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import type { GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import { type IMainTriggerGuideHost } from '../MainLineTask';
import GuideTapGuard from '../GuideTapGuard';

export default class TriggerGeneratorUpgrade {
    private readonly guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private submitting = false;
    private activeGuideTriggerID = 0;

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onRequestFinished, this);
        this.ui.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onUpgradeFxFinished, this);
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number): boolean {
        if (!GuideTriggerGeneratorUpgradeIDs.includes(guideTriggerID)) {
            return false;
        }
        if (guideTriggerCount !== 0) {
            return false;
        }

        this.submitting = false;
        this.activeGuideTriggerID = guideTriggerID;
        this.ui.showGeneratorUpgradeCutout();
        if (this.isEmptyOptionalGuide()) {
            const overlay = this.ui.getChildByUrl('overlay');
            if (overlay && cc.isValid(overlay)) {
                overlay.active = false;
            }
            this.bindDialogueTap();
        } else {
            this.ui.setGuideCharacterActive(true);
            this.hidePointer();
            this.bindDialogueTap();
        }
        this.ui.scheduleOnce(() => this.submitAfterUpgradeAnimation(), 0);
        return true;
    }

    private bindDialogueTap(): void {
        if (!this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0) || this.submitting) {
            return;
        }
        const mask = this.getTouchMask();
        if (!mask || !cc.isValid(mask)) {
            return;
        }
        mask.targetOff(this);
        mask.on(cc.Node.EventType.TOUCH_END, this.onDialogueTap, this, true);
    }

    private getTouchMask(): cc.Node | undefined {
        const mask = this.ui.getChildByUrl('maskB');
        return mask && cc.isValid(mask) ? mask : this.ui.node;
    }

    private onDialogueTap(event: cc.Event.EventTouch): void {
        if (!this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0)) {
            return;
        }
        event.stopPropagationImmediate();
        if (this.submitting) {
            return;
        }
        if (this.ui.isGeneratorUpgradeAnimationPlaying()) {
            return;
        }

        if (!GuideTapGuard.tryBegin()) return;
        this.submitGuideTrigger();
    }

    private submitAfterUpgradeAnimation(): void {
        if (!this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0)) {
            return;
        }
        this.submitGuideTrigger();
    }

    private onUpgradeFxFinished(data?: { gitemid?: number }): void {
        if (
            !this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0) ||
            !this.ui.isGeneratorUpgradeFxFinished(data?.gitemid)
        ) {
            return;
        }

        this.submitGuideTrigger();
    }

    private submitGuideTrigger(): void {
        if (
            !this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0) ||
            this.submitting ||
            this.ui.isGeneratorUpgradeAnimationPlaying()
        ) {
            return;
        }

        this.submitting = true;
        this.clearDialogueTap();
        if (!this.guideModel.netGuideTrigger(this.activeGuideTriggerID)) {
            this.submitting = false;
            this.bindDialogueTap();
        }
    }

    private onRequestFinished(result?: GuideTriggerRequestResult): void {
        if (
            !this.ui.isCurrentGuideTrigger(this.activeGuideTriggerID, 0) ||
            Number(result?.id) !== this.activeGuideTriggerID
        ) {
            return;
        }
        if (!result?.success) {
            this.submitting = false;
            this.bindDialogueTap();
            return;
        }

        this.submitting = false;
        this.clearDialogueTap();
        this.ui.showUpgradeTip(this.activeGuideTriggerID === GuideTriggerGeneratorUpgrade2ID);
    }

    private isEmptyOptionalGuide(): boolean {
        const stepData = this.guideModel.getGuideTriggerStepData(this.activeGuideTriggerID, 1);
        return stepData?.strong === 0 && !String(stepData.desc || '').trim();
    }

    private clearDialogueTap(): void {
        const mask = this.getTouchMask();
        if (mask && cc.isValid(mask)) {
            mask.targetOff(this);
        }
    }

    private hidePointer(): void {
        const hand = this.ui.getChildByUrl('overlay/shouzhi');
        const ring = this.ui.getChildByUrl('overlay/cxxb_tx_lightquan');
        if (hand && cc.isValid(hand)) {
            hand.active = false;
        }
        if (ring && cc.isValid(ring)) {
            ring.active = false;
        }
    }
}
