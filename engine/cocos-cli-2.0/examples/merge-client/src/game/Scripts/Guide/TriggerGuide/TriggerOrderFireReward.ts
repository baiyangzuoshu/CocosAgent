import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerOrderFireRewardID, ModelName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';

export interface OrderFireRewardGuidePresentation {
    getStep(): number;
    showMask(): cc.Node | undefined;
    centerOrder(node: cc.Node): void;
    cloneTarget(node: cc.Node, options?: { preserveWorldScale?: boolean }): cc.Node | undefined;
    playHand(node: cc.Node): void;
    hideHand(): void;
    closePopup(node?: cc.Node): void;
    close(): void;
}

type OrderFireRewardTarget = {
    orderNode: cc.Node;
    rewardFire: cc.Node;
    icon: cc.Node;
    orderGuid: number;
};

type OrderFireRewardGuideState = {
    presentation: OrderFireRewardGuidePresentation;
    step: number;
    clone: cc.Node;
    rewardClone?: cc.Node;
    cloneIcon?: cc.Node;
    target?: OrderFireRewardTarget;
    popup?: cc.Node;
    completionStage: 'idle' | 'opening' | 'retrying' | 'completed';
    popupOpenAttempts: number;
    popupRetryCallback?: () => void;
};

type OrderNodeWithGuid = cc.Node & {
    __orderGuid?: number;
};

export default class TriggerOrderFireReward extends UIComponent {
    private static readonly PopupOpenMaxAttempts = 3;
    private static readonly PopupOpenRetryInterval = 1;
    private state?: OrderFireRewardGuideState;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIFireChooseTip_Loaded, this.onPopupLoaded, this);
        this.addUIEventListener(UIEventName.UIFireChooseTip_OpenFailed, this.onPopupOpenFailed, this);
        this.addUIEventListener(UIEventName.UIFireChooseTip_Closed, this.onPopupClosed, this);
    }

    public showStep(presentation: OrderFireRewardGuidePresentation): boolean {
        this.clearStep();
        const step = presentation.getStep();
        if (step === 0 && !this.guideModel.hasGuideTrigger(GuideTriggerOrderFireRewardID)) {
            presentation.close();
            return true;
        }
        const mask = presentation.showMask();
        if (!mask || !cc.isValid(mask)) {
            return false;
        }

        if (step === 0) {
            const initialTarget = this.getFirstOrderFireRewardTarget();
            if (!initialTarget) {
                this.emitUI(UIEventName.UIGame_refreshOrder);
                return false;
            }
            presentation.centerOrder(initialTarget.orderNode);
            const target = this.getFirstOrderFireRewardTarget();
            if (!target || target.orderGuid !== initialTarget.orderGuid) {
                return false;
            }
            const clone = presentation.cloneTarget(target.rewardFire);
            if (!clone || !cc.isValid(clone)) {
                clone?.destroy();
                return false;
            }
            const cloneIcon = clone.getChildByName(target.icon.name);
            if (!cloneIcon || !cc.isValid(cloneIcon) || !cloneIcon.active) {
                clone.destroy();
                return false;
            }
            this.state = {
                presentation,
                step,
                clone,
                cloneIcon,
                target,
                completionStage: 'idle',
                popupOpenAttempts: 0,
            };
            const button = cloneIcon.getComponent(cc.Button) || cloneIcon.addComponent(cc.Button);
            button.transition = cc.Button.Transition.NONE;
            button.clickEvents = [];
            button.enabled = true;
            button.interactable = true;
            cloneIcon.off('click');
            cloneIcon.on('click', this.onRewardClick, this);
            presentation.playHand(cloneIcon);
            if (this.guideModel.hasGuideTrigger(GuideTriggerOrderFireRewardID)) {
                this.guideModel.disableGuideTriggerForCurrentSession(GuideTriggerOrderFireRewardID);
                this.guideModel.netGuideTrigger(GuideTriggerOrderFireRewardID);
            }
            return true;
        }

        const popup = UIManager.Instance.GetUIView(UIName.UIFireChooseTip);
        const popupBg = popup?.getChildByName('bg');
        if (
            step !== 1 ||
            !popup ||
            !cc.isValid(popup) ||
            !popup.activeInHierarchy ||
            !popupBg ||
            !cc.isValid(popupBg)
        ) {
            if (step !== 1) {
                presentation.close();
                return true;
            }
            return false;
        }
        const target = this.getFirstOrderFireRewardTarget();
        if (!target) {
            return false;
        }
        const rewardClone = presentation.cloneTarget(target.rewardFire, { preserveWorldScale: true });
        if (!rewardClone || !cc.isValid(rewardClone)) {
            rewardClone?.destroy();
            return false;
        }
        const clone = presentation.cloneTarget(popupBg);
        if (!clone || !cc.isValid(clone)) {
            clone?.destroy();
            rewardClone.destroy();
            return false;
        }
        this.state = { presentation, step, clone, rewardClone, popup, completionStage: 'idle', popupOpenAttempts: 0 };
        presentation.hideHand();
        this.node.on(cc.Node.EventType.TOUCH_END, this.onPopupTouchEnd, this, true);
        return true;
    }

    public clearStep(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onPopupTouchEnd, this, true);
        const state = this.state;
        this.state = undefined;
        if (!state) {
            return;
        }
        if (state.popupRetryCallback) {
            this.unschedule(state.popupRetryCallback);
            state.popupRetryCallback = undefined;
        }
        state.presentation.hideHand();
        state.cloneIcon?.targetOff(this);
        if (cc.isValid(state.clone)) {
            state.clone.destroy();
        }
        if (state.rewardClone && cc.isValid(state.rewardClone)) {
            state.rewardClone.destroy();
        }
    }

    protected onDestroy(): void {
        this.clearStep();
        super.onDestroy();
    }

    private getFirstOrderFireRewardTarget(): OrderFireRewardTarget | undefined {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = gameNode
            ?.getChildByName('orderScroll')
            ?.getChildByName('view')
            ?.getChildByName('content')
            ?.getChildByName('orderGroup');
        const orderNode = orderGroup?.children.find(
            node => cc.isValid(node) && Number((node as OrderNodeWithGuid).__orderGuid || 0) > 0,
        );
        const rewardFire = orderNode?.getChildByName('rewardNode')?.getChildByName('rewardFire');
        const icon = rewardFire?.children.find(
            node =>
                cc.isValid(node) &&
                node.active &&
                /^icon[1-3]$/.test(node.name) &&
                !!node.getComponent(cc.Sprite)?.spriteFrame,
        );
        if (!orderNode || !rewardFire || !rewardFire.active || !icon) {
            return undefined;
        }
        return { orderNode, rewardFire, icon, orderGuid: Number((orderNode as OrderNodeWithGuid).__orderGuid || 0) };
    }

    private onRewardClick(): void {
        const state = this.state;
        const target = state?.target;
        if (!state || state.step !== 0 || state.completionStage !== 'idle' || !target || !cc.isValid(target.icon)) {
            return;
        }
        state.completionStage = 'opening';
        const button = state.cloneIcon?.getComponent(cc.Button);
        if (button) {
            button.interactable = false;
        }
        state.presentation.hideHand();
        this.requestPopupOpen(state);
    }

    private requestPopupOpen(state: OrderFireRewardGuideState): void {
        const target = state.target;
        if (this.state !== state || state.step !== 0 || state.completionStage !== 'opening' || !target) {
            return;
        }
        if (!cc.isValid(target.icon)) {
            this.finishAfterPopupOpenFailure(state);
            return;
        }
        state.popupOpenAttempts++;
        target.icon.emit('click', target.icon.getComponent(cc.Button));
    }

    private onPopupLoaded(data?: { node?: cc.Node; sourceNode?: cc.Node; orderGuid?: number }): void {
        const state = this.state;
        const target = state?.target;
        if (
            !state ||
            state.step !== 0 ||
            state.completionStage !== 'opening' ||
            !target ||
            Number(data?.orderGuid || 0) !== target.orderGuid ||
            data?.sourceNode !== target.icon ||
            !data?.node ||
            !cc.isValid(data.node)
        ) {
            return;
        }
        state.popup = data.node;
        this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerOrderFireRewardID, expectedStep: 0 });
    }

    private onPopupOpenFailed(data?: { sourceNode?: cc.Node; orderGuid?: number }): void {
        const state = this.state;
        const target = state?.target;
        if (
            !state ||
            state.step !== 0 ||
            state.completionStage !== 'opening' ||
            !target ||
            Number(data?.orderGuid || 0) !== target.orderGuid ||
            data?.sourceNode !== target.icon
        ) {
            return;
        }

        state.completionStage = 'retrying';
        const popup = UIManager.Instance.GetUIView(UIName.UIFireChooseTip);
        if (popup && cc.isValid(popup)) {
            UIManager.Instance.DestroyUIView(UIName.UIFireChooseTip);
        }
        if (state.popupOpenAttempts >= TriggerOrderFireReward.PopupOpenMaxAttempts) {
            this.finishAfterPopupOpenFailure(state);
            return;
        }

        const callback = () => {
            if (this.state !== state || state.popupRetryCallback !== callback) {
                return;
            }
            state.popupRetryCallback = undefined;
            state.completionStage = 'opening';
            this.requestPopupOpen(state);
        };
        state.popupRetryCallback = callback;
        this.scheduleOnce(callback, TriggerOrderFireReward.PopupOpenRetryInterval);
    }

    private finishAfterPopupOpenFailure(state: OrderFireRewardGuideState): void {
        if (this.state !== state) {
            return;
        }
        state.completionStage = 'completed';
        state.presentation.close();
    }

    private onPopupTouchEnd(event: cc.Event.EventTouch): void {
        const state = this.state;
        if (!state || state.step !== 1 || state.completionStage !== 'idle') {
            return;
        }
        event.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) return;
        state.completionStage = 'completed';
        state.presentation.closePopup(state.popup);
        state.presentation.close();
    }

    private onPopupClosed(data?: { node?: cc.Node }): void {
        const state = this.state;
        if (!state || state.completionStage === 'completed') {
            return;
        }
        if ((state.popup && data?.node === state.popup) || (state.step === 0 && state.completionStage === 'opening')) {
            state.presentation.close();
        }
    }
}
