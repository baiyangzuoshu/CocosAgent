import { GuideTriggerSeasonID, GuideTriggerSeasonSpecialTaskID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName } from '../../Config/UIEventName';
import { type IMainTriggerGuideHost } from '../MainLineTask';
import GuideTapGuard from '../GuideTapGuard';

export default class TriggerSeason {
    constructor(private readonly ui: IMainTriggerGuideHost) {}

    public initGuide(guideTriggerID: number, guideTriggerCount: number): boolean {
        if (guideTriggerID === GuideTriggerSeasonID) {
            if (guideTriggerCount === 0) {
                this.refreshSeasonIntroGuide();
                return true;
            }

            if (guideTriggerCount === 1) {
                this.refreshSeasonVipGuide();
                return true;
            }
        }

        if (guideTriggerID === GuideTriggerSeasonSpecialTaskID && guideTriggerCount === 0) {
            this.refreshSeasonTaskGuide();
            return true;
        }

        return false;
    }

    private refreshSeasonIntroGuide(): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerSeasonID, 0)) {
            return;
        }

        this.ui.showMaskB();
        this.ui.setGuideCharacterActive(true);
        this.bindMaskClick(() => {
            if (this.ui.isCurrentGuideTrigger(GuideTriggerSeasonID, 0)) {
                this.ui.goToGuideTrigger(1);
            }
        });
    }

    private refreshSeasonVipGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerSeasonID, 1)) {
            return;
        }

        const target = this.ui.getActiveGuideConfigNode({
            uiName: UIName.UISeasonMain,
            paths: ['bg/txz_title_02/vip', 'bg/txz_title_02/svip'],
        });
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.hideGuideVisual();
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshSeasonVipGuide(retryCount + 1), 0.1);
            }
            return;
        }

        const fingerTarget = target.getChildByName('lock');
        if (!fingerTarget || !fingerTarget.activeInHierarchy) {
            this.hideGuideVisual();
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshSeasonVipGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.ui.showMaskBTarget(target);
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(fingerTarget));
        this.ui.bindTargetClick(
            target,
            () => {
                if (!this.ui.isCurrentGuideTrigger(GuideTriggerSeasonID, 1)) {
                    return;
                }

                this.ui.hideGuideVisual();
                this.ui.finishGuideTrigger();
                this.ui.emitUI(UIControllerName.UIController_UISeasonVip);
            },
            { replaceTargetClick: true },
        );
    }

    private refreshSeasonTaskGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerSeasonSpecialTaskID, 0)) {
            return;
        }

        const seasonView = this.ui.getGuideConfigNode({
            uiName: UIName.UISeasonMain,
            paths: ['bg/taskScrollView/view/content'],
        });
        const target = seasonView?.children.find((child: cc.Node) => child.name === 'task' && child.activeInHierarchy);
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.hideGuideVisual();
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshSeasonTaskGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.ui.showMaskBTarget(target);
        this.ui.setGuideCharacterActive(true);
        this.bindMaskClick(() => {
            if (this.ui.isCurrentGuideTrigger(GuideTriggerSeasonSpecialTaskID, 0)) {
                this.ui.finishGuideTrigger();
            }
        });
    }

    private hideGuideVisual(): void {
        this.ui.hideGuideMask('maskB');
        this.ui.setGuideTargetActive(false);
    }

    private bindMaskClick(handler: () => void): void {
        const mask = this.ui.getChildByUrl('maskB');
        if (!mask || !cc.isValid(mask)) {
            return;
        }

        mask.targetOff(this);
        mask.on(cc.Node.EventType.TOUCH_END, GuideTapGuard.wrap(handler), this, true);
    }
}
