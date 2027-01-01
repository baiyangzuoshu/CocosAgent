import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import TableView from '../../../FrameWork/ui/TableView';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';
import type GameMistDataModel from '../../DataModel/GameMistDataModel';
import type { TBFogReward } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { getMistRewardFrame } from '../Mist2/Mist2Assets';
import { UIEventName } from '../../Config/UIEventName';

export default class UIMistScoreUICtrl extends UIPop {
    gameMistModel: GameMistDataModel = DataManager.getInstance().getModel(ModelName.GameMistData) as GameMistDataModel;
    private cloneItem!: cc.Node;
    private activityId!: number;
    private myScrollView!: cc.ScrollView;
    private milestoneContainer!: cc.Node;
    private milestoneTemplate!: cc.Node;
    private itemContainer!: cc.Node;
    private milestoneNodes: cc.Node[] = [];
    private itemArr: TBFogReward[] = [];
    protected onDestroy(): void {
        if (this.cloneItem && cc.isValid(this.cloneItem)) this.cloneItem.destroy();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.init(getMistPopupUIName(UIName.UIMistScore, this.node));
        this.activityId = getMistDataModel(this.node).activityId;
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        this.milestoneContainer = this.getChildByUrl('bg/New ScrollView/view/content/percent/kk');
        this.milestoneTemplate = this.milestoneContainer.getChildByName('1');
        this.itemContainer = this.getChildByUrl('bg/New ScrollView/view/content/items');
        const itemTemplate = this.getChildByUrl('bg/item');
        this.cloneItem = cc.instantiate(itemTemplate);
        const rewardItem = this.cloneItem.getChildByName('reward');
        const rewardLayout = rewardItem.getComponent(cc.Layout);
        if (rewardLayout) rewardItem.removeComponent(rewardLayout);
        this.cloneItem.active = true; // 隐藏模板
        itemTemplate.active = false;
        this.itemContainer.removeAllChildren();
    }

    protected start(): void {
        const datas = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogReward();
        datas.forEach(item => {
            this.itemArr.push(item);
        });
        this.itemArr.sort((a, b) => {
            return a.id - b.id;
        });
        this.myScrollView.vertical = this.itemArr.length > 5;
        const itemHeight = 150;
        const progressTrack = this.getChildByUrl('bg/New ScrollView/view/content/percent');
        const progressFill = progressTrack.getChildByName('bg');
        const progressHeight = Math.max(0, this.itemArr.length - 1) * itemHeight;
        progressTrack.height = progressHeight;
        progressFill.height = progressHeight;
        progressTrack.y = (-this.itemArr.length * itemHeight) / 2;
        this.updateMilestoneMarkers(itemHeight);
        this.itemContainer.removeAllChildren();
        const contentChildren = this.myScrollView.content.children.slice();
        // 初始化 TableView
        const tableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);
        let completedCount = 0;
        for (const item of this.itemArr) {
            if (!this.gameMistModel.reward.includes(item.id)) break;
            completedCount++;
        }
        const progress =
            this.itemArr.length > 1 ? (completedCount - 1) / (this.itemArr.length - 1) : completedCount > 0 ? 1 : 0;
        progressFill.getComponent(cc.Sprite).fillRange = Math.max(0, Math.min(1, progress));
        // 注入依赖
        tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight,
                spacingY: 0,
                diffY: 0,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );

        this.myScrollView.content.children.slice().forEach(node => {
            if (contentChildren.indexOf(node) === -1) {
                // The prefab places `items` at the content origin, so TableView coordinates remain valid.
                node.parent = this.itemContainer;
            }
        });

        const batchItems =
            this.myScrollView.content.getComponent(BatchItems2x) ||
            this.myScrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    private updateMilestoneMarkers(itemHeight: number): void {
        this.milestoneNodes.forEach(node => {
            if (node !== this.milestoneTemplate && cc.isValid(node)) {
                node.removeFromParent();
                node.destroy();
            }
        });
        this.milestoneNodes = [this.milestoneTemplate];
        this.milestoneTemplate.active = this.itemArr.length > 0;

        for (let i = 1; i < this.itemArr.length; i++) {
            const marker = cc.instantiate(this.milestoneTemplate);
            marker.name = `${this.itemArr[i].id}`;
            marker.parent = this.milestoneContainer;
            this.milestoneNodes.push(marker);
        }

        const layout = this.milestoneContainer.getComponent(cc.Layout);
        if (layout) {
            layout.spacingY = Math.max(0, itemHeight - this.milestoneTemplate.height);
        }
        this.itemArr.forEach((data, index) => {
            const marker = this.milestoneNodes[index];
            marker.getChildByName('stgh_jfjj_02').active = this.gameMistModel.reward.includes(data.id);
            marker.getChildByName('num').getComponent(cc.Label).string = `${data.id}`;
        });
        layout?.updateLayout();
        if (this.itemArr.length > 0) {
            // Align the first marker with the first row in content coordinates.
            this.milestoneContainer.y = -itemHeight / 2 - this.milestoneContainer.parent.y - this.milestoneTemplate.y;
        }
    }

    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const d = res as TBFogReward;
        const rewardNode = node.getChildByName('reward');
        const rewardItems = [1, 2, 3].map(index => rewardNode.getChildByName(`${index}`));
        const rewardCount = Math.min(d.reward.length, rewardItems.length);
        const slotSpacing = rewardItems[1].x - rewardItems[0].x;
        const firstRewardX = rewardCount > 0 ? (-slotSpacing * (rewardCount - 1)) / 2 : 0;
        for (let i = 0; i < rewardItems.length; i++) {
            const rewardItem = rewardItems[i];
            const rewardData = d.reward[i];
            rewardItem.active = !!rewardData;
            if (!rewardData) {
                continue;
            }

            rewardItem.x = firstRewardX + slotSpacing * i;
            rewardItem.getChildByName('num').active = rewardData.num > 1;
            rewardItem.getChildByName('num').getComponent(cc.Label).string = `${rewardData.num}`;
            const spriteFrame = getMistRewardFrame(this.activityId, rewardData.id);
            if (spriteFrame) {
                rewardItem.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }
        }

        const isComplete = this.gameMistModel.reward.includes(d.id);
        node.getChildByName('complete').active = isComplete;
        node.getChildByName('lock').active = !isComplete;
    }
    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(_itemId: number, _node: cc.Node) {}

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
