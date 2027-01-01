import { ModelName, GuideTriggerDaySignExtraID, GuideTriggerDaySignID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { GuideNodesConfig, type IMainTriggerGuideHost } from '../MainLineTask';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import type SignDataModel from '../../DataModel/SignDataModel';
import DataManager from '../../Manager/DataManager';

export default class TriggerSign {
    private readonly signModel = DataManager.getInstance().getModel(ModelName.SignData) as SignDataModel;
    private signDialogueMoved = false;
    private daySignRewardSuccessPending = false;

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.UIDaySign_Loaded, this.onDaySignLoaded, this);
        this.ui.addUIEventListener(UIEventName.UIDaySign_Closed, this.onDaySignClosed, this);
        this.ui.addUIEventListener(UIEventName.UIDaySignUICtrl_rewardSuccess, this.onDaySignRewardSuccess, this);
        this.ui.addUIEventListener(
            UIEventName.UIDaySignUICtrl_dailyRewardFlyEnd,
            this.onDaySignDailyRewardFlyEnd,
            this,
        );
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number) {
        if (guideTriggerID !== GuideTriggerDaySignID && guideTriggerID !== GuideTriggerDaySignExtraID) {
            return false;
        }

        if (guideTriggerCount === 0) {
            this.refreshMainSignGuide();
            return true;
        }

        if (guideTriggerID === GuideTriggerDaySignExtraID && guideTriggerCount === 1) {
            this.refreshDaySignGuide();
            return true;
        }

        return false;
    }

    private refreshMainSignGuide(retryCount = 0): void {
        if (!this.isCurrentMainSignGuide()) {
            return;
        }

        if (this.isDaySignOpen()) {
            if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0)) {
                this.refreshCurrentDaySignGuide();
            } else {
                this.showExtraSignIntroGuide();
            }
            return;
        }

        if (this.ui.hasOtherUIViewAboveMain()) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            this.ui.scheduleOnce(() => this.refreshMainSignGuide(retryCount), 0.1);
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['MainSign']);
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshMainSignGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showTarget(target);
    }

    private refreshDaySignGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1)) {
            return;
        }

        const signView = UIManager.Instance.GetUIView(UIName.UIDaySign);
        if (!signView || !signView.activeInHierarchy) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshDaySignGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showFullScreenGuide();
    }

    private onDaySignLoaded(): void {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0)) {
            this.refreshCurrentDaySignGuide();
            return;
        }

        if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 0)) {
            this.ui.goToGuideTrigger(1);
        }
    }

    private showExtraSignIntroGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 0)) {
            return;
        }

        const signView = UIManager.Instance.GetUIView(UIName.UIDaySign);
        const area = signView && this.getSignTaskArea(signView);
        if (!signView || !signView.activeInHierarchy || !area) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.showExtraSignIntroGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.moveSignDialogueDown();
        const touchMask = this.showSignTaskMask(
            cc.v2(area.pos.x - 50, area.pos.y - 20),
            cc.size(area.size.width * 0.9, area.size.height * 0.9),
        );
        this.ui.setGuideTargetActive(true);
        this.hideSignGuidePointer();
        const goToNextGuide = () => {
            if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 0)) {
                this.ui.goToGuideTrigger(1);
            }
        };
        this.bindGuideNodeTouch(touchMask || this.ui.node, goToNextGuide);
    }

    private getSignTaskArea(signView: cc.Node): { pos: cc.Vec2; size: cc.Size } | undefined {
        const nodes = [cc.find('bg/mrqd', signView), cc.find('bg/task', signView)].filter(
            (node): node is cc.Node => !!node && node.activeInHierarchy,
        );
        if (nodes.length <= 0) {
            return undefined;
        }

        let minX = Number.POSITIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        const bounds = { minX, minY, maxX, maxY };
        for (const node of nodes) {
            this.extendSignTaskAreaBounds(node, bounds);
        }

        minX = bounds.minX;
        minY = bounds.minY;
        maxX = bounds.maxX;
        maxY = bounds.maxY;

        const leftBottom = this.ui.node.convertToNodeSpaceAR(cc.v2(minX, minY));
        const rightTop = this.ui.node.convertToNodeSpaceAR(cc.v2(maxX, maxY));
        return {
            pos: cc.v2((leftBottom.x + rightTop.x) * 0.5, (leftBottom.y + rightTop.y) * 0.5),
            size: cc.size(Math.abs(rightTop.x - leftBottom.x), Math.abs(rightTop.y - leftBottom.y)),
        };
    }

    private extendSignTaskAreaBounds(
        node: cc.Node,
        bounds: { minX: number; minY: number; maxX: number; maxY: number },
    ): void {
        if (!node || !node.activeInHierarchy) {
            return;
        }

        const rect = node.getBoundingBoxToWorld();
        bounds.minX = Math.min(bounds.minX, rect.x);
        bounds.minY = Math.min(bounds.minY, rect.y);
        bounds.maxX = Math.max(bounds.maxX, rect.x + rect.width);
        bounds.maxY = Math.max(bounds.maxY, rect.y + rect.height);
        for (const child of node.children) {
            this.extendSignTaskAreaBounds(child, bounds);
        }
    }

    private onDaySignRewardSuccess(): void {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0)) {
            this.daySignRewardSuccessPending = true;
            this.clearDaySignGuideVisual();
            return;
        }

        if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1)) {
            this.ui.finishGuideTrigger();
        }
    }

    private onDaySignClosed(): void {
        const isSignGuide =
            this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 0) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1);
        if (isSignGuide) {
            this.ui.closeGuideTriggerVisual();
        }
    }

    private clearDaySignGuideVisual(): void {
        this.ui.hideGuideVisual();
    }

    private onDaySignDailyRewardFlyEnd(): void {
        if (!this.daySignRewardSuccessPending || !this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0)) {
            return;
        }

        this.daySignRewardSuccessPending = false;
        this.ui.finishGuideTrigger();
    }

    private refreshCurrentDaySignGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0)) {
            return;
        }

        if (this.signModel.getDailyTag() === 1) {
            this.ui.finishGuideTrigger();
            return;
        }

        const target = this.getCurrentDaySignNode();
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshCurrentDaySignGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showTarget(target);
    }

    private getCurrentDaySignNode(): cc.Node | undefined {
        const signView = UIManager.Instance.GetUIView(UIName.UIDaySign);
        if (!signView) {
            return undefined;
        }

        const tomorrow = Number(this.signModel.getRoundCount() || 0) + 1;
        return cc.find(`bg/items/${tomorrow}`, signView);
    }

    private isCurrentMainSignGuide(): boolean {
        return (
            this.ui.isCurrentGuideTrigger(GuideTriggerDaySignID, 0) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 0)
        );
    }

    private isDaySignOpen(): boolean {
        const signView = UIManager.Instance.GetUIView(UIName.UIDaySign);
        return !!signView && signView.activeInHierarchy;
    }

    private showTarget(target: cc.Node): void {
        this.moveSignDialogueDown();
        this.ui.showMaskBTarget(target);
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(target));
        if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1)) {
            this.hideSignGuidePointer();
            this.ui.bindTargetClick(target, () => {
                if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1)) {
                    this.ui.finishGuideTrigger();
                }
            });
        }
    }

    private showFullScreenGuide(): void {
        this.moveSignDialogueDown();
        this.ui.showMaskB(true);
        this.ui.setGuideTargetActive(true);
        this.hideSignGuidePointer();
        const maskB = this.ui.getChildByUrl('maskB');
        const finishGuide = () => {
            if (this.ui.isCurrentGuideTrigger(GuideTriggerDaySignExtraID, 1)) {
                this.ui.finishGuideTrigger();
            }
        };
        this.bindGuideNodeTouch(maskB, finishGuide);
    }

    private showSignTaskMask(pos: cc.Vec2, size: cc.Size): cc.Node | undefined {
        this.ui.hideGuideMask('maskB');
        this.ui.hideGuideMask('maskType');
        this.ui.hideGuideMask('maskNull');

        const maskType = this.ui.getChildByUrl('maskType');
        if (!maskType || !cc.isValid(maskType)) {
            return undefined;
        }

        maskType.active = true;
        maskType.width = size.width;
        maskType.height = size.height;
        maskType.setPosition(pos.x, pos.y);

        const innerMask = this.ui.getChildByUrl('maskType/maskB') || this.ui.getChildByUrl('maskType/mask');
        const blockInput = innerMask && innerMask.getComponent(cc.BlockInputEvents);
        if (blockInput) {
            blockInput.enabled = false;
        }

        const touchMask = this.ui.getChildByUrl('maskB');
        if (touchMask && cc.isValid(touchMask)) {
            touchMask.opacity = 0;
            touchMask.active = true;
            return touchMask;
        }
        return undefined;
    }

    private bindGuideNodeTouch(node: cc.Node | undefined, handler: () => void): void {
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.targetOff(this);
        node.on(cc.Node.EventType.TOUCH_END, GuideTapGuard.wrap(handler), this, true);
    }

    private hideSignGuidePointer(): void {
        const finger = this.ui.getChildByUrl('overlay/shouzhi');
        if (finger && cc.isValid(finger)) {
            finger.active = false;
        }
        const lightQuan = this.ui.getChildByUrl('overlay/cxxb_tx_lightquan');
        if (lightQuan && cc.isValid(lightQuan)) {
            lightQuan.active = false;
        }
    }

    private moveSignDialogueDown(): void {
        if (this.signDialogueMoved) {
            return;
        }

        const textBg = this.ui.getChildByUrl('overlay/textBg');
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        let moved = false;
        if (textBg && cc.isValid(textBg)) {
            textBg.y -= 550;
            moved = true;
        }
        if (icon && cc.isValid(icon)) {
            icon.y -= 550;
            moved = true;
        }
        this.signDialogueMoved = moved;
    }
}
