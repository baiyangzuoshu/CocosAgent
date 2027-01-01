import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UITapDismiss from '../Util/UITapDismiss';

/** 订单物品来源提示：在点击位置附近展示对应订单图片，并让箭头对齐来源节点。 */
export default class UIOrderTipsUICtrl extends UIComponent {
    /** 箭头相对点击节点的水平偏移，用来贴合美术资源中心点。 */
    private readonly arrowOffsetX = -30;
    private readonly arrowOffsetY = 0;
    private readonly arrowMaxX = 210;
    private orderGuid = 0;
    private isClosing = false;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_orderAvatarExitFinished, this.onOrderAvatarExitFinished, this);
    }

    /** 初始化提示图片、点击关闭事件，并根据来源节点调整主图和箭头位置。 */
    initData(data: { name: string; node: cc.Node; orderGuid: number }) {
        this.orderGuid = Number(data.orderGuid || 0);
        UITapDismiss.bind(this.node, () => this.handleClose(), true);
        const mainNode = this.getChildByUrl('main');
        this.getChildByUrl('main/1').getComponent(cc.Sprite).spriteFrame = ServiceLocator.get<ISpriteAtlasService>(
            ServiceName.SpriteAtlas,
        ).loadOrder.getSpriteFrame(`${data.name}_1`);
        const arrowNode = this.getChildByUrl('main/sImg');
        if (!mainNode || !arrowNode || !data?.node || !cc.isValid(data.node)) {
            return;
        }

        const clickLocalPos = this.getNodePositionInTargetParent(data.node, this.node);
        const containerWidth = this.node.parent?.width || this.node.width || cc.view.getVisibleSize().width;
        const containerHeight = this.node.parent?.height || this.node.height || cc.view.getVisibleSize().height;
        const mainHalfWidth = mainNode.width * 0.5;
        const maxCenterX = Math.max(0, (containerWidth - mainNode.width) * 0.5);
        const maxCenterY = Math.max(0, (containerHeight - mainNode.height) * 0.5);

        const targetMainX = this.clamp(clickLocalPos.x, -maxCenterX, maxCenterX);
        const targetMainY = this.clamp(clickLocalPos.y - arrowNode.y + this.arrowOffsetY, -maxCenterY, maxCenterY);
        mainNode.x = targetMainX;
        mainNode.y = targetMainY;

        const arrowLimitX = Math.min(mainHalfWidth, this.arrowMaxX);
        arrowNode.x = this.clamp(clickLocalPos.x - targetMainX + this.arrowOffsetX, -arrowLimitX, arrowLimitX);
    }

    /** 将来源节点坐标转换到当前提示层坐标系。 */
    private getNodePositionInTargetParent(node: cc.Node, targetParent: cc.Node) {
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return targetParent.convertToNodeSpaceAR(worldPos);
    }

    /** 限制坐标范围，避免提示主体或箭头超出容器边界。 */
    private clamp(value: number, min: number, max: number) {
        return Math.max(min, Math.min(max, value));
    }

    private onOrderAvatarExitFinished(data?: { orderGuid?: number }) {
        if (!this.orderGuid || Number(data?.orderGuid || 0) !== this.orderGuid) {
            return;
        }
        this.close();
    }

    private close() {
        if (this.isClosing) {
            return;
        }
        this.isClosing = true;
        this.node.active = false;
        UIManager.Instance.DestroyUIView(UIName.UIOrderTips);
    }

    /** 点击背景关闭订单提示。 */
    private handleClose() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.close();
    }
}
