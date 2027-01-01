import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerOrderItemDetailID, ModelName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { type GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import { getOrderContentEntryActive } from '../../Game/activityWork';
import DataManager from '../../Manager/DataManager';
import type { orderData } from '../../Config/types';

export interface OrderItemDetailGuidePresentation {
    root: cc.Node;
    showMask(): void;
    centerTarget(node: cc.Node): void;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    showClick(node: cc.Node): void;
    close(): void;
}

type OrderItemDetailTarget = {
    orderNode: cc.Node;
    iconNode: cc.Node;
    orderGuid: number;
};

type OrderItemDetailGuideState = {
    phase: 'showing' | 'openingPopup' | 'submitting';
    orderGuid: number;
    sourceIcon: cc.Node;
    presentation?: OrderItemDetailGuidePresentation;
    clone?: cc.Node;
    cloneIcon?: cc.Node;
};

type OrderRuntimeNode = cc.Node & {
    __orderGuid?: number;
    __orderAvatarReady?: Promise<void>;
    __orderAppearPending?: boolean;
    __orderAppearTimelinePlaying?: boolean;
    __orderCompleteAvatarAnimationPlaying?: boolean;
    __tipItemId?: number;
};

// Owned by UIGame so popup opening and the completion request can outlive UIGameGuide.
export default class TriggerOrderItemDetail extends UIComponent {
    private state?: OrderItemDetailGuideState;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_orderIconTipOpened, this.onPopupOpened, this);
        this.addUIEventListener(UIEventName.UIGame_orderIconTipOpenFailed, this.onPopupOpenFailed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onRequestFinished, this);
    }

    public isCompleting(): boolean {
        return !!this.state && this.state.phase !== 'showing';
    }

    public getTarget(orderId?: number): OrderItemDetailTarget | undefined {
        const orderData = orderId === undefined ? this.getConfiguredOrderData() : this.findOrderData(orderId);
        const orderGuid = Number(orderData?.['guid'] || 0);
        if (!orderGuid) {
            return undefined;
        }

        const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
        const orderNode = orderGroup?.children.find(
            node =>
                cc.isValid(node, true) && getOrderContentEntryActive(node) && this.getOrderNodeGuid(node) === orderGuid,
        );
        const spriteNode = orderNode?.getChildByName('Sprite');
        const iconGroup = spriteNode?.getChildByName('iconGroup');
        const iconNode = iconGroup?.getChildByName('icon1');
        if (
            !orderNode ||
            !iconGroup ||
            !iconNode ||
            !cc.isValid(iconNode, true) ||
            !iconNode.active ||
            !this.isTargetPresentationReady(orderNode, iconGroup, iconNode)
        ) {
            return undefined;
        }

        return { orderNode, iconNode, orderGuid };
    }

    public hasConfiguredOrderData(): boolean {
        return !!this.getConfiguredOrderData();
    }

    public hasOrderData(orderId: number): boolean {
        return !!this.findOrderData(orderId);
    }

    public show(presentation: OrderItemDetailGuidePresentation): boolean {
        if (this.isCompleting()) {
            presentation.close();
            return true;
        }
        this.clearPresentation();
        if (this.guideModel.getPendingOrderItemDetailGuide() !== GuideTriggerOrderItemDetailID) {
            presentation.close();
            return true;
        }

        const initialTarget = this.getTarget();
        if (!initialTarget) {
            this.emitUI(UIEventName.UIGame_refreshOrder);
            return false;
        }
        presentation.showMask();
        presentation.centerTarget(initialTarget.orderNode);

        const target = this.getTarget();
        if (!target || target.orderGuid !== initialTarget.orderGuid) {
            return false;
        }
        const clone = presentation.cloneTarget(target.orderNode);
        const cloneIcon = clone?.getChildByName('Sprite')?.getChildByName('iconGroup')?.getChildByName('icon1');
        if (!clone || !cloneIcon || !cc.isValid(cloneIcon, true) || !cloneIcon.active) {
            clone?.destroy();
            return false;
        }

        const button = cloneIcon.getComponent(cc.Button) || cloneIcon.addComponent(cc.Button);
        cloneIcon.off('click');
        button.clickEvents = [];
        button.enabled = true;
        button.interactable = true;
        cloneIcon.targetOff(this);
        cloneIcon.on('click', this.onCloneIconClick, this);
        this.state = {
            phase: 'showing',
            orderGuid: target.orderGuid,
            sourceIcon: target.iconNode,
            presentation,
            clone,
            cloneIcon,
        };
        presentation.showClick(cloneIcon);
        return true;
    }

    public clearPresentation(root?: cc.Node): void {
        const state = this.state;
        const presentation = state?.presentation;
        if (!state || (root && presentation?.root !== root)) {
            return;
        }
        state.cloneIcon?.targetOff(this);
        if (state.clone && cc.isValid(state.clone)) {
            state.clone.destroy();
        }
        state.clone = undefined;
        state.cloneIcon = undefined;
        state.presentation = undefined;
        if (state.phase === 'showing') {
            this.state = undefined;
        }
    }

    private findOrderData(configuredOrderId: number): orderData | undefined {
        const orders = this.gameModel.orderData || [];
        return (
            orders.find(order => Number(order['id'] || 0) === configuredOrderId) ||
            orders.find(order => Number(order['guid'] || 0) === configuredOrderId)
        );
    }

    private getConfiguredOrderData(): orderData | undefined {
        const configuredOrderId = Number(
            this.guideModel.getGuideTriggerStepData(GuideTriggerOrderItemDetailID, 1)?.value || 0,
        );
        return configuredOrderId ? this.findOrderData(configuredOrderId) : undefined;
    }

    private isTargetPresentationReady(orderNode: cc.Node, iconGroup: cc.Node, iconNode: cc.Node): boolean {
        const runtimeOrderNode = orderNode as OrderRuntimeNode;
        const avatarNode = orderNode.getChildByName('Sprite')?.children?.[0] as OrderRuntimeNode | undefined;
        const iconSprite = iconNode.getComponent(cc.Sprite);
        return (
            !runtimeOrderNode.__orderAvatarReady &&
            avatarNode?.__orderAppearPending !== true &&
            avatarNode?.__orderAppearTimelinePlaying !== true &&
            avatarNode?.__orderCompleteAvatarAnimationPlaying !== true &&
            Math.abs(iconGroup.scaleX - 1) <= 0.001 &&
            Math.abs(iconGroup.scaleY - 1) <= 0.001 &&
            Number((iconNode as OrderRuntimeNode).__tipItemId || 0) > 0 &&
            !!iconSprite?.spriteFrame
        );
    }

    private getOrderNodeGuid(orderNode: cc.Node): number {
        const orderGuid = (orderNode as OrderRuntimeNode).__orderGuid;
        if (typeof orderGuid === 'number') {
            return orderGuid;
        }
        const parsedGuid = parseInt(orderNode.name.split('-')[0], 10);
        return isNaN(parsedGuid) ? 0 : parsedGuid;
    }

    private onCloneIconClick(): void {
        const state = this.state;
        if (!state || state.phase !== 'showing') {
            return;
        }

        const target = this.getTarget();
        if (!target || target.orderGuid !== state.orderGuid) {
            state.presentation?.close();
            this.state = undefined;
            return;
        }

        state.phase = 'openingPopup';
        state.sourceIcon = target.iconNode;
        const cloneButton = state.cloneIcon?.getComponent(cc.Button);
        if (cloneButton) {
            cloneButton.interactable = false;
        }
        state.cloneIcon?.targetOff(this);
        target.iconNode.emit('click', target.iconNode.getComponent(cc.Button));
        state.presentation?.close();
    }

    private onPopupOpened(data?: { orderGuid?: number; sourceNode?: cc.Node }): void {
        const state = this.state;
        if (
            !state ||
            state.phase !== 'openingPopup' ||
            Number(data?.orderGuid || 0) !== state.orderGuid ||
            data?.sourceNode !== state.sourceIcon
        ) {
            return;
        }

        state.phase = 'submitting';
        this.clearPresentation();
        if (
            !this.guideModel.netGuideTrigger(
                GuideTriggerOrderItemDetailID,
                this.guideModel.buildGuideAction(GuideTriggerOrderItemDetailID),
            )
        ) {
            this.state = undefined;
        }
    }

    private onPopupOpenFailed(data?: { orderGuid?: number; sourceNode?: cc.Node }): void {
        const state = this.state;
        if (
            !state ||
            state.phase !== 'openingPopup' ||
            Number(data?.orderGuid || 0) !== state.orderGuid ||
            data?.sourceNode !== state.sourceIcon
        ) {
            return;
        }
        this.clearPresentation();
        this.state = undefined;
    }

    private onRequestFinished(result?: GuideTriggerRequestResult): void {
        const state = this.state;
        if (!state || state.phase !== 'submitting' || Number(result?.id || 0) !== GuideTriggerOrderItemDetailID) {
            return;
        }
        this.clearPresentation();
        this.state = undefined;
    }

    protected onDestroy(): void {
        this.clearPresentation();
        this.state = undefined;
        super.onDestroy();
    }
}
