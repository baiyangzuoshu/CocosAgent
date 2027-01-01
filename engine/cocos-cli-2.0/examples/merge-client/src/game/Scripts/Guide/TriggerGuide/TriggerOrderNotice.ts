import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import GuideTapGuard from '../GuideTapGuard';
import { GuideTriggerOrderNoticeID, ModelName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type { GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import type { orderData } from '../../Config/types';

export interface OrderNoticePresentation {
    root: cc.Node;
    showMask(): void;
    isEntryActive(node: cc.Node): boolean;
    isChildActive(node: cc.Node): boolean;
    centerTarget(node: cc.Node): void;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    close(): void;
}

type OrderNoticeState = {
    presentation?: OrderNoticePresentation;
    clone?: cc.Node;
    reportPending: boolean;
};

type OrderNoticeRuntimeNode = cc.Node & {
    __orderGuid?: number;
    __orderAvatarReady?: Promise<void>;
    __orderAppearPending?: boolean;
    __orderAppearTimelinePlaying?: boolean;
    __orderCompleteAvatarAnimationPlaying?: boolean;
};

// The board owns the request so closing the guide never cancels its result handling.
export default class TriggerOrderNotice extends UIComponent {
    private state?: OrderNoticeState;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onRequestFinished, this);
    }

    public hasConfiguredOrderData(): boolean {
        return !!this.getConfiguredOrderData();
    }

    private getConfiguredOrderData(): orderData | undefined {
        const orderGuid = Number(this.guideModel.getGuideTriggerStepData(GuideTriggerOrderNoticeID, 1)?.value || 0);
        return orderGuid > 0
            ? this.gameModel.orderData?.find(order => Number(order['guid'] || 0) === orderGuid)
            : undefined;
    }

    private getTarget(presentation: OrderNoticePresentation): cc.Node | undefined {
        const orderGuid = Number(this.getConfiguredOrderData()?.['guid'] || 0);
        if (!orderGuid) {
            return undefined;
        }
        const group = this.getChildByUrl('orderScroll/view/content/orderGroup');
        const order = group?.children.find(
            node =>
                cc.isValid(node, true) &&
                presentation.isEntryActive(node) &&
                Number((node as OrderNoticeRuntimeNode).__orderGuid || 0) === orderGuid,
        ) as OrderNoticeRuntimeNode | undefined;
        const sprite = order?.getChildByName('Sprite');
        const avatar = sprite?.children[0] as OrderNoticeRuntimeNode | undefined;
        const appearState = avatar?.children[0]?.getComponent(cc.Animation)?.getAnimationState('chuxian');
        const table = sprite?.getChildByName('table');
        const icons = sprite?.getChildByName('iconGroup');
        if (
            !order ||
            !table ||
            !icons ||
            order.__orderAvatarReady ||
            !avatar ||
            !avatar.children.length ||
            avatar.__orderAppearPending ||
            avatar.__orderAppearTimelinePlaying ||
            avatar.__orderCompleteAvatarAnimationPlaying ||
            appearState?.isPlaying ||
            ![table, icons].every(
                node =>
                    node &&
                    cc.isValid(node, true) &&
                    presentation.isChildActive(node) &&
                    Math.abs(node.scaleX - 1) <= 0.001 &&
                    Math.abs(node.scaleY - 1) <= 0.001,
            )
        ) {
            return undefined;
        }
        const visibleIcons = icons.children.filter(node => presentation.isChildActive(node));
        if (!visibleIcons.length || visibleIcons.some(node => !node.getComponent(cc.Sprite)?.spriteFrame)) {
            return undefined;
        }
        return order;
    }

    public show(presentation: OrderNoticePresentation): boolean {
        if (this.state?.presentation?.root === presentation.root) {
            return true;
        }
        if (this.state?.reportPending || !this.guideModel.hasGuideTrigger(GuideTriggerOrderNoticeID)) {
            presentation.close();
            return true;
        }
        const gameCtrl = this.node
            .getComponents(cc.Component)
            .find(
                component =>
                    typeof (component as { isOrderCompletionPresentationActive?: unknown })
                        .isOrderCompletionPresentationActive === 'function',
            ) as unknown as { isOrderCompletionPresentationActive(): boolean } | undefined;
        if (gameCtrl?.isOrderCompletionPresentationActive()) {
            return false;
        }
        const initialTarget = this.getTarget(presentation);
        if (!initialTarget) {
            return false;
        }
        presentation.showMask();
        presentation.centerTarget(initialTarget);
        const target = this.getTarget(presentation);
        if (!target || target !== initialTarget || !target.activeInHierarchy) {
            return false;
        }
        const clone = presentation.cloneTarget(target);
        if (!clone || !cc.isValid(clone, true)) {
            clone?.destroy();
            return false;
        }
        this.state = { presentation, clone, reportPending: true };
        presentation.root.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        this.guideModel.netGuideTrigger(GuideTriggerOrderNoticeID);
        return true;
    }

    public clearPresentation(root?: cc.Node): void {
        const state = this.state;
        if (!state || (root && state.presentation?.root !== root)) {
            return;
        }
        const presentation = state.presentation;
        if (presentation && cc.isValid(presentation.root)) {
            presentation.root.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        }
        if (state.clone && cc.isValid(state.clone)) {
            state.clone.destroy();
        }
        state.clone = undefined;
        state.presentation = undefined;
        if (!state.reportPending) {
            this.state = undefined;
        }
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        const presentation = this.state?.presentation;
        if (!presentation) {
            return;
        }
        event.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) return;
        this.clearPresentation(presentation.root);
        presentation.close();
    }

    private onRequestFinished(result?: GuideTriggerRequestResult): void {
        if (Number(result?.id || 0) !== GuideTriggerOrderNoticeID || !this.state) {
            return;
        }
        this.state.reportPending = false;
        if (!this.state.presentation) {
            this.state = undefined;
        }
    }

    protected onDestroy(): void {
        this.clearPresentation();
        this.state = undefined;
        super.onDestroy();
    }
}
