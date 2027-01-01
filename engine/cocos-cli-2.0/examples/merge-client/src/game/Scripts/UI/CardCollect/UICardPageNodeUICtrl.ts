import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import { type TableViewItem } from '../../Config/types';
import UICommonItemUICtrl, { UICommonItemStyle } from '../Common/UICommonItemUICtrl';
import UICardGroupCellUICtrl, { UICardGroupCellStyle } from './UICardGroupCellUICtrl';
import UICardItemNodeUICtrl, { CardNewLayout } from './UICardItemNodeUICtrl';
import UIUtil from '../Util/UIUtil';

export default class UICardPageNodeUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;

    private progressNode!: cc.Node;
    private progressBar!: cc.Sprite;
    private progressLabelNode!: cc.Node;

    private groupId!: number;

    private notCompileNode!: cc.Node;
    private compileNode!: cc.Node;
    private rewardsNode!: cc.Node;

    private groupNode!: cc.Node;

    private readonly rowCount = 3;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;

    private touchCardNode!: cc.Node;

    private cardScale = 0.51;

    private cardNewMap: Map<number, boolean> = new Map();
    private cardNodes: UICardItemNodeUICtrl[] = [];
    private cardButtonUrls: Map<cc.Node, string> = new Map();

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();

        this.mainAsset = this.node.addComponent(MainAsset);

        this.progressNode = this.getChildByUrl('root/progressNode');
        this.progressBar = this.getChildByUrl('root/progressNode/progressBar').getComponent(cc.Sprite);
        this.progressLabelNode = this.getChildByUrl('root/progressNode/progressLabel');

        this.notCompileNode = this.getChildByUrl('root/rewardRootNode/notCompileNode');
        this.compileNode = this.getChildByUrl('root/rewardRootNode/compileNode');
        this.rewardsNode = this.getChildByUrl('root/rewardRootNode/notCompileNode/rewardsNode');
        const rewardsBatchItems =
            this.rewardsNode.getComponent(BatchItems2x) || this.rewardsNode.addComponent(BatchItems2x);
        rewardsBatchItems.itemDepth = 1;
        rewardsBatchItems.viewportCulling = false;

        this.groupNode = this.getChildByUrl('root/groupNode');

        this.addUIEventListener(UIEventName.UICardCollect_closeLookCard, this.onCloseLookCard, this);
    }

    private onCloseLookCard(data: { cardId: number }): void {
        if (this.touchCardNode && this.touchCardNode.name === data.cardId.toString()) {
            UIUtil.setNodeOpacity(this.touchCardNode, 255);
            const ctrl = this.touchCardNode.getComponent(UICardItemNodeUICtrl);
            if (ctrl) {
                ctrl.playNumPopAnimation(0.04);
            }
        }
    }

    public async initData(data: { groupId: number }) {
        this.groupId = data.groupId;
        await Promise.all([this.initItemTemplate(), this.initGroupCell(), this.updateState()]);

        if (!this.node || !cc.isValid(this.node)) {
            return;
        }
        this.updateCells();
    }

    public checkPlayNewAnimation(): void {
        for (const ctrl of this.cardNodes) {
            ctrl.checkPlayNewAnimation();
        }
    }

    public refreshCardIcons(): void {
        for (const ctrl of this.cardNodes) {
            ctrl.refreshCardIcon();
        }
    }

    private onClickCard(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        const cardId = parseInt(target.name, 10);
        if (isNaN(cardId)) return;

        this.touchCardNode = target;
        UIUtil.setNodeOpacity(target, 0);

        const num = this.model.getCardCount(cardId);
        const isNew = this.cardNewMap.get(cardId) || false;
        const worldPos = target.convertToWorldSpaceAR(cc.v2(0, 0));
        this.emitUI(UIControllerName.UIController_UICardCollectLookCard, {
            cardId,
            num: num > 0 ? 1 : 0,
            worldPos,
            scale: this.cardScale,
            isNew,
        });

        if (isNew) {
            this.cardNewMap.set(cardId, false);
            this.refreshCardNode(target, cardId);
        }
    }

    private async initItemTemplate() {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        this.itemTemplate = this.itemTemplate || scrollView.content.getChildByName('item');
        if (!this.itemTemplate) {
            return;
        }

        this.itemTemplate.active = false;
        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICardItemNode);
        if (!itemPrefab || !this.node || !cc.isValid(this.node) || !cc.isValid(this.itemTemplate)) {
            return;
        }

        for (let i = 0; i < this.rowCount; i++) {
            const item = cc.instantiate(itemPrefab);
            if (item) {
                item.active = true;
                item.scale = this.cardScale;
                item.parent = this.itemTemplate;
            }
        }
    }

    private async initGroupCell() {
        if (!this.groupNode) {
            return;
        }

        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICardGroupCell);
        if (!itemPrefab || !this.node || !cc.isValid(this.node) || !cc.isValid(this.groupNode)) {
            return;
        }

        const node = cc.instantiate(itemPrefab);
        if (node) {
            node.parent = this.groupNode;
            node.scale = 0.57;
            const ctrl = node.addComponent(UICardGroupCellUICtrl);
            if (ctrl) {
                ctrl.initData({ id: this.groupId, style: UICardGroupCellStyle.Detail });
            }
        }
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private splitRows(data: number[]): number[][] {
        const rows: number[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private bindCardRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as number[]) : [];
        cell.active = true;

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.children[i];
            if (!slot) continue;

            const cardId = row[i];
            slot.active = cardId !== undefined;
            if (!slot.active) continue;

            slot.name = cardId.toString();
            this.bindCardButton(slot, `root/ScrollView/view/content/${cell.name}/${slot.name}`);

            const ctrl = slot.getComponent(UICardItemNodeUICtrl) || slot.addComponent(UICardItemNodeUICtrl);
            if (ctrl) {
                if (!this.cardNewMap.has(cardId)) {
                    const isNew = this.model.isCardNew(cardId);
                    this.cardNewMap.set(cardId, isNew);
                }
                this.refreshCardNode(slot, cardId);
                if (this.cardNodes.indexOf(ctrl) < 0) {
                    this.cardNodes.push(ctrl);
                }
            }
        }
    }

    private bindCardButton(slot: cc.Node, buttonUrl: string): void {
        const previousUrl = this.cardButtonUrls.get(slot);
        if (previousUrl !== undefined && this.view[previousUrl] === slot) {
            delete this.view[previousUrl];
        }
        this.view[buttonUrl] = slot;
        this.cardButtonUrls.set(slot, buttonUrl);
        if (previousUrl !== undefined) return;

        this.AddButtonListener(buttonUrl, this.onClickCard, this);
        if (util.isAppPCGame()) {
            const { scaleX, scaleY } = slot;
            const normalColor = slot.color.clone();
            // 保留卡牌原有尺寸和颜色，覆盖公共按钮的 PC 默认反馈。
            slot.on(cc.Node.EventType.MOUSE_ENTER, () => slot.setScale(scaleX, scaleY), this);
            slot.on(
                cc.Node.EventType.MOUSE_DOWN,
                () => {
                    slot.color = normalColor;
                },
                this,
            );
            slot.on(
                cc.Node.EventType.MOUSE_LEAVE,
                () => {
                    slot.setScale(scaleX, scaleY);
                    slot.color = normalColor;
                },
                this,
            );
        }
    }

    private clearCardButtons(): void {
        this.cardButtonUrls.forEach((buttonUrl, slot) => {
            if (this.view[buttonUrl] === slot) {
                delete this.view[buttonUrl];
            }
            if (cc.isValid(slot)) {
                slot.targetOff(this);
            }
        });
        this.cardButtonUrls.clear();
    }

    public refreshCardNewStateFromModel(): void {
        this.cardNewMap.clear();
        this.refreshVisibleCardNodes();
    }

    private refreshVisibleCardNodes(): void {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        for (const cell of scrollView.content.children) {
            if (!cell || cell === this.itemTemplate || !cell.active) {
                continue;
            }

            for (const slot of cell.children) {
                if (!slot || !slot.active) {
                    continue;
                }

                const cardId = parseInt(slot.name, 10);
                if (isNaN(cardId)) {
                    continue;
                }

                if (!this.cardNewMap.has(cardId)) {
                    this.cardNewMap.set(cardId, this.model.isCardNew(cardId));
                }
                this.refreshCardNode(slot, cardId);
            }
        }
    }

    private refreshCardNode(cardNode: cc.Node, cardId: number): void {
        if (!cardNode || !cc.isValid(cardNode)) {
            return;
        }

        const ctrl = cardNode.getComponent(UICardItemNodeUICtrl);
        if (!ctrl) {
            return;
        }

        const num = this.model.getCardCount(cardId);
        const isNew = this.cardNewMap.get(cardId) || false;
        ctrl.initData({ id: cardId, num, isNew, newLayout: CardNewLayout.Pos3 });
    }

    private updateCells() {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        scrollView.enabled = false;

        this.itemTemplate = this.itemTemplate || scrollView.content.getChildByName('item');
        if (!this.itemTemplate) {
            return;
        }

        this.itemTemplate.active = false;
        this.clearCardButtons();
        this.clearContentItems(scrollView.content, this.itemTemplate);
        this.cardNodes = [];

        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: 20,
            diffY: 0,
        };

        const cardIds = this.model.getGroupCardIds(this.groupId);
        const rows = this.splitRows(cardIds);
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindCardRow.bind(this),
            clickCallback: () => {},
        });

        const batchItems =
            scrollView.content.getComponent(BatchItems2x) || scrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = true;
        batchItems.cullingPadding = 40;
        batchItems.refresh();

        const layout = scrollNode.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }

        // 如果content高度超过可视区域滚动到顶部
        if (scrollView.content.getContentSize().height > scrollNode.getContentSize().height) {
            this.scheduleOnce(() => scrollView.scrollToTop(0), 0);
        }
    }

    private updateProgress(): void {
        const groupId = this.groupId;
        const cur = this.model.getGroupCollectedTypeCount(groupId);
        const max = this.model.getGroupCardCount(groupId);
        const per = Math.max(Math.min(cur / max, 1), 0);
        this.progressBar.fillRange = per;

        UIUtil.setLabelString(this.progressLabelNode, `${cur}/${max}`);
    }

    private async updateState() {
        const isCompleted = this.model.isGroupCompleted(this.groupId);
        this.notCompileNode.active = !isCompleted;
        this.compileNode.active = isCompleted;

        this.progressNode.active = !isCompleted;

        if (!isCompleted) {
            await this.updateRewards();
            if (!this.node || !cc.isValid(this.node)) {
                return;
            }
            this.updateProgress();
        }
    }

    private async updateRewards() {
        this.rewardsNode.removeAllChildren();
        const prefab = await this.mainAsset.getPrefab(UIName.UICommonItem);
        if (!prefab || !this.node || !cc.isValid(this.node) || !cc.isValid(this.rewardsNode)) {
            return;
        }

        const rewards = this.model.getGroupReward(this.groupId);
        for (const reward of rewards) {
            const item = cc.instantiate(prefab);
            if (item) {
                item.parent = this.rewardsNode;
                const ctrl = item.addComponent(UICommonItemUICtrl);
                if (ctrl) {
                    ctrl.initData({ id: reward.id, num: reward.num, style: UICommonItemStyle.SmallBlue });
                }
            }
        }

        this.rewardsNode.getComponent(BatchItems2x)?.refresh();
    }

    protected onDestroy(): void {
        this.clearCardButtons();
        super.onDestroy();
    }
}
