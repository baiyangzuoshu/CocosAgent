import { quietLog } from "../../platform/log";
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { ItemType, SoundID, UIName } from '../Constant';

interface RewardItem {
    id: number;
    num: number;
}

export default class UIRewardCommonUICtrl extends UIComponent {
    private readonly rewardItemIDs = [ItemType.Gold, ItemType.Refresh, ItemType.Clean, ItemType.Sort];
    private rewardContent: cc.Node | null = null;
    private rewardItemTemplate: cc.Node | null = null;
    private useCanonicalItemNodes = false;

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);

        const scrollViewNode = this.getChildByUrl('bg/New ScrollView');
        const scrollView = scrollViewNode && scrollViewNode.getComponent(cc.ScrollView);
        this.rewardContent = scrollView ? scrollView.content : null;
        this.rewardItemTemplate = this.getChildByUrl('bg/item');
        if (this.rewardItemTemplate) {
            this.rewardItemTemplate.active = false;
            this.useCanonicalItemNodes = !!this.rewardItemTemplate.getChildByName(`${ItemType.Sort}`);
        }

        if (!this.rewardContent || !this.rewardItemTemplate) {
            console.error('UIRewardCommon reward list nodes are missing');
        }
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }

    initData(rewards: RewardItem[]) {
        if (!this.rewardContent || !this.rewardItemTemplate) return;
        quietLog(rewards);
        const visibleRewards = rewards.filter(
            reward => this.rewardItemIDs.indexOf(Number(reward['id'])) !== -1 && reward['num'] > 0,
        );

        this.rewardContent.removeAllChildren();

        const selectedNode = this.rewardItemTemplate.getChildByName('selected');
        const itemWidth = selectedNode ? selectedNode.width : 133;
        const itemHeight = selectedNode ? selectedNode.height : 133;
        const itemSpacing = 20;
        const totalWidth = visibleRewards.length * itemWidth + Math.max(0, visibleRewards.length - 1) * itemSpacing;
        const scrollViewNode = this.getChildByUrl('bg/New ScrollView');
        const viewWidth = scrollViewNode ? scrollViewNode.width : totalWidth;
        const viewHeight = scrollViewNode ? scrollViewNode.height : itemHeight;
        this.rewardContent.width = Math.max(viewWidth, totalWidth);
        this.rewardContent.height = Math.max(viewHeight, itemHeight);

        const startX = -totalWidth / 2 + itemWidth / 2;
        const itemY = -this.rewardContent.height / 2;
        for (let i = 0; i < visibleRewards.length; i++) {
            const itemNode = cc.instantiate(this.rewardItemTemplate);
            itemNode.active = true;
            itemNode.parent = this.rewardContent;
            itemNode.setPosition(startX + i * (itemWidth + itemSpacing), itemY);
            this.bindRewardItem(itemNode, visibleRewards[i]);
        }
    }

    private bindRewardItem(itemNode: cc.Node, reward: RewardItem) {
        quietLog(reward);
        const rewardID = Number(reward['id']);
        const rewardNode = this.getRewardNode(itemNode, rewardID);
        if (!rewardNode) return;

        for (const itemID of this.rewardItemIDs) {
            const itemNodeID = this.getRewardNodeID(itemID);
            const node = itemNode.getChildByName(itemNodeID);
            if (node) node.active = itemID === rewardID;
        }

        rewardNode.active = true;
        const numNode = itemNode.getChildByName('num') || rewardNode.getChildByName('num');
        const label = numNode && numNode.getComponent(cc.Label);
        if (label) {
            label.string = `${reward['num']}`;
        }
    }

    private getRewardNode(itemNode: cc.Node, rewardID: number): cc.Node | null {
        return itemNode.getChildByName(this.getRewardNodeID(rewardID));
    }

    private getRewardNodeID(rewardID: number): string {
        if (this.useCanonicalItemNodes) return `${rewardID}`;

        switch (rewardID) {
            case ItemType.Gold:
                return '10001';
            case ItemType.Refresh:
                return '10002';
            case ItemType.Clean:
                return '10003';
            case ItemType.Sort:
                return '10004';
            default:
                return `${rewardID}`;
        }
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIRewardCommon);
    }

    // update (dt) {}
}
