import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type GameDataModel from '../../DataModel/GameDataModel';
import { type GameRuntimeDataModel } from '../../Game/PieceCreate';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIUtil from '../Util/UIUtil';
import UITapDismiss from '../Util/UITapDismiss';

/** 订单物品来源提示：在点击位置附近展示对应订单图片，并让箭头对齐来源节点。 */
export default class UIFireChooseTipUICtrl extends UIComponent {
    gameModel: GameRuntimeDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    /** 箭头相对点击节点的水平偏移，用来贴合美术资源中心点。 */
    private readonly arrowOffsetX = 0;
    private readonly arrowOffsetY = -30;
    private readonly arrowMoveRangeX = 160;
    private orderGuid = 0;
    private isClosing = false;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_orderAvatarExitFinished, this.onOrderAvatarExitFinished, this);
    }

    /** 初始化提示图片、点击关闭事件，并根据来源节点调整主图和箭头位置。 */
    initData(data: { arr: number[]; node: cc.Node; orderGuid: number }) {
        this.orderGuid = Number(data.orderGuid || 0);
        UITapDismiss.bind(this.node, () => this.handleClose(), true);
        const mainNode = this.getChildByUrl('bg');
        const arrowNode = this.getChildByUrl('bg/sImg');
        data.arr.forEach((v: number, i: number) => {
            const document = this.TbItem.get(v)?.document;
            const atlas = this.getItemAtlas(document);
            if (atlas) {
                this.getChildByUrl(`bg/Node/icon${i + 1}/icon`).getComponent(cc.Sprite).spriteFrame =
                    atlas.getSpriteFrame(`${v}`);
            }
        });
        if (mainNode && arrowNode && data?.node && cc.isValid(data.node)) {
            const clickLocalPos = this.getNodePositionInTargetParent(data.node, this.node);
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
        const tag = this.gameModel.heatfireTag || 1;
        const name = ['便民外卖助力', '金牌外卖助力', '甄选外卖助力'];
        this.getChildByUrl('bg/title').getComponent(cc.Label).string = name[tag - 1];
        UIUtil.showBubble(mainNode, () => {
            if (this.isClosing || !cc.isValid(this.node) || !mainNode || !cc.isValid(mainNode)) {
                return;
            }
            this.emitUI(UIEventName.UIFireChooseTip_Loaded, {
                node: this.node,
                sourceNode: data.node,
                orderGuid: this.orderGuid,
            });
        });
    }

    protected onDestroy(): void {
        this.emitUI(UIEventName.UIFireChooseTip_Closed, { node: this.node, orderGuid: this.orderGuid });
        super.onDestroy();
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
    /** 根据道具配置里的 document 字段获取对应图集，缺省使用 synitem1。 */
    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    private onOrderAvatarExitFinished(data?: { orderGuid?: number }) {
        if (!this.orderGuid || Number(data?.orderGuid || 0) !== this.orderGuid) {
            return;
        }
        this.closeWithAnimation();
    }

    public closeWithAnimation() {
        if (this.isClosing) {
            return;
        }
        this.isClosing = true;
        UIUtil.hideBubble(this.node, () => {
            UIManager.Instance.DestroyUIView(UIName.UIFireChooseTip);
        });
    }

    /** 点击背景关闭订单提示。 */
    private handleClose() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeWithAnimation();
    }
}
