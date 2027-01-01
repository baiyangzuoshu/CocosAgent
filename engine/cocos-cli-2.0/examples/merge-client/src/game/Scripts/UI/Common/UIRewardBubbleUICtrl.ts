import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import type { Item } from '../../Config/JsonTypes';
import { ServiceName } from '../../Config/Constant';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

export default class UIRewardBubbleUICtrl extends UIComponent {
    public preferredItemAtlas?: string;
    private rewardNode!: cc.Node;

    onLoad() {
        super.onLoad();

        this.rewardNode = this.getChildByUrl('rewardNode');
        this.rewardNode.active = false;
        this.rewardNode.scale = 1;
    }

    public showRewards(isShow: boolean, rewards?: Item[], worldPos?: cc.Vec2): void {
        if (!this.rewardNode) {
            return;
        }

        if (!isShow) {
            this.rewardNode.active = false;
            return;
        }

        if (!rewards || rewards.length === 0) {
            return;
        }

        this.rewardNode.active = true;
        this.rewardNode.scale = 1;

        if (worldPos) {
            const localPos = this.rewardNode.parent.convertToNodeSpaceAR(worldPos);
            this.rewardNode.position = cc.v3(localPos.x, localPos.y, 0);
        }

        // 确保contentNode左右移动不超过左右视图
        const contentNode = this.rewardNode.getChildByName('contentNode');
        if (!contentNode) {
            return;
        }

        const rewardNode = contentNode.getChildByName('rewards');
        if (!rewardNode) {
            return;
        }

        for (let i = 0; i < rewardNode.children.length; i++) {
            const itemNode = rewardNode.children[i];
            if (!itemNode) {
                continue;
            }

            itemNode.active = false;

            const item = rewards[i];
            if (!item) {
                continue;
            }

            itemNode.active = true;
            itemNode.scale = 1;
            // 更新图标
            const icon = itemNode.getChildByName('icon').getComponent(cc.Sprite);
            if (icon) {
                const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
                const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(item.id);
                const preferred =
                    this.preferredItemAtlas && atlas.getSpriteFrame(String(item.id), this.preferredItemAtlas);
                const frame = preferred || (itemData && atlas.getSpriteFrame(String(itemData.res), itemData.document));
                if (frame) icon.spriteFrame = frame;
            }
            // 更新数量
            const numLabel = itemNode.getChildByName('num').getComponent(cc.Label) as cc.Label;
            if (numLabel) {
                numLabel.string = item.num > 1 ? item.num.toString() : '';
            }
        }

        const layout = rewardNode.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }

        // 根据奖励更新背景大小
        contentNode.width = rewardNode.width + 16;

        let localPosX = 0;

        // 确保不会超出屏幕
        const bl = this.rewardNode.convertToNodeSpaceAR(cc.visibleRect.bottomLeft);
        const br = this.rewardNode.convertToNodeSpaceAR(cc.visibleRect.bottomRight);
        const minX = bl.x + contentNode.width * 0.5;
        const maxX = br.x - contentNode.width * 0.5;
        if (localPosX < minX) {
            localPosX = minX;
        } else if (localPosX > maxX) {
            localPosX = maxX;
        }

        contentNode.x = localPosX;
    }
}
