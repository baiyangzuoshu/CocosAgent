import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import UIUtil from '../Util/UIUtil';
import UITapDismiss from '../Util/UITapDismiss';

export interface UICardTipData {
    cardPackId: number;
    node: cc.Node;
    orderGuid: number;
}

/** 订单卡包说明：展示卡包数量与保底星级，并让箭头对齐订单奖励。 */
export default class UICardTipUICtrl extends UIComponent {
    private readonly arrowOffsetX = 0;
    private readonly arrowOffsetY = -30;
    private readonly arrowMoveRangeX = 160;
    private orderGuid = 0;
    private isClosing = false;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_orderAvatarExitFinished, this.onOrderAvatarExitFinished, this);
    }

    public initData(data: UICardTipData) {
        this.orderGuid = Number(data.orderGuid || 0);
        const cardRule = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(
            Number(data.cardPackId || 0),
        );
        if (!cardRule) {
            this.close();
            return;
        }

        UITapDismiss.bind(this.node, () => this.handleClose(), true);
        const numNode = this.getChildByUrl('bg/lay/num') || this.getChildByUrl('bg/lay/textNum');
        if (numNode && cc.isValid(numNode)) {
            UIUtil.setLabelString(numNode, `x${cardRule.count}`);
        }

        const starCount = Math.max(0, Number(cardRule.fix_reward[0]?.id || 0));
        const starNode = this.getChildByUrl('bg/layStar');
        starNode?.children.forEach((child, index) => {
            child.active = index < starCount;
        });

        this.updatePosition(data.node);
        UIUtil.showBubble(this.getChildByUrl('bg'));
    }

    private updatePosition(sourceNode?: cc.Node) {
        const mainNode = this.getChildByUrl('bg');
        const arrowNode = this.getChildByUrl('bg/sImg');
        if (!mainNode || !arrowNode || !sourceNode || !cc.isValid(sourceNode)) {
            return;
        }

        const clickLocalPos = this.getNodePositionInTargetParent(sourceNode, this.node);
        const containerWidth = this.node.parent?.width || this.node.width || cc.view.getVisibleSize().width;
        const containerHeight = this.node.parent?.height || this.node.height || cc.view.getVisibleSize().height;
        const maxCenterX = Math.max(0, (containerWidth - mainNode.width) * 0.5);
        const maxCenterY = Math.max(0, (containerHeight - mainNode.height) * 0.5);
        const targetMainX = this.clamp(clickLocalPos.x, -maxCenterX, maxCenterX);
        const targetMainY = this.clamp(clickLocalPos.y - arrowNode.y + this.arrowOffsetY, -maxCenterY, maxCenterY);

        mainNode.x = targetMainX;
        mainNode.y = targetMainY;
        arrowNode.x = this.clamp(
            clickLocalPos.x - targetMainX + this.arrowOffsetX,
            -this.arrowMoveRangeX,
            this.arrowMoveRangeX,
        );
    }

    private getNodePositionInTargetParent(node: cc.Node, targetParent: cc.Node) {
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return targetParent.convertToNodeSpaceAR(worldPos);
    }

    private clamp(value: number, min: number, max: number) {
        return Math.max(min, Math.min(max, value));
    }

    private onOrderAvatarExitFinished(data?: { orderGuid?: number }) {
        if (!this.orderGuid || Number(data?.orderGuid || 0) !== this.orderGuid) {
            return;
        }
        this.close();
    }

    private handleClose() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.close();
    }

    private close() {
        if (this.isClosing) {
            return;
        }
        this.isClosing = true;
        UIUtil.hideBubble(this.node, () => {
            UIManager.Instance.DestroyUIView(UIName.UICardTip);
        });
    }
}
