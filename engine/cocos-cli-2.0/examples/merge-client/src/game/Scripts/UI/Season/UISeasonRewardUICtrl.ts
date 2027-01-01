import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import PageView from '../../../FrameWork/ui/PageView';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type { default as SeasonDataModel, SeasonSettlementKey } from '../../DataModel/SeasonDataModel';
import type { Item } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { UIEventName } from '../../Config/UIEventName';

export default class UISeasonRewardUICtrl extends UIPop {
    dataModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
    private itemPrefab!: cc.Node;
    private pageView!: PageView;
    private myScrollView!: cc.ScrollView;
    private itemParent!: cc.Node;
    private layout?: cc.Layout;
    private itemArr: Item[] = [];
    private settlementKey: SeasonSettlementKey;
    private claiming = false;

    protected onDestroy(): void {
        if (this.itemPrefab && cc.isValid(this.itemPrefab)) this.itemPrefab.destroy();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.init(UIName.UISeasonReward);
        this.AddButtonListener('bg/useBtn', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const scrollViewNode = this.getChildByUrl('bg/New ScrollView');
        this.myScrollView = scrollViewNode.getComponent(cc.ScrollView);
        this.itemParent = this.getChildByUrl('bg/New ScrollView/view/content/items');
        const itemTemplate = this.getChildByUrl('bg/1');
        itemTemplate.active = false;
        this.itemPrefab = cc.instantiate(itemTemplate);
        this.itemPrefab.active = true;

        this.layout = this.itemParent.getComponent(cc.Layout);
        if (this.layout) {
            this.layout.cellSize = this.itemPrefab.getContentSize();
        }

        this.pageView = scrollViewNode.addComponent(PageView);
        this.pageView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.itemPrefab,
                itemParent: this.itemParent,
                itemHeight: this.itemPrefab.height,
                spacingY: this.layout ? this.layout.spacingY : 0,
                diffY: 0,
            },
            [],
            {
                bindCallback: this.bindRewardItem.bind(this),
            },
        );

        this.addUIEventListener(UIEventName.UISeasonReward_Settled, this.onSettled, this);
    }

    public initData(key: SeasonSettlementKey): void {
        this.settlementKey = key;
        this.itemArr = this.dataModel.getAutoClaimReward(1);
        if (!this.itemArr.length || key !== this.dataModel.getSettlementKey()) {
            this.closeSelf();
            return;
        }
        this.pageView.refreshItems(this.itemArr);

        const rowCount = Math.ceil(this.itemArr.length / 3);
        const spacingY = this.layout ? this.layout.spacingY : 0;
        const paddingTop = this.layout ? this.layout.paddingTop : 0;
        const paddingBottom = this.layout ? this.layout.paddingBottom : 0;
        const contentHeight =
            rowCount > 0
                ? rowCount * this.itemPrefab.height + Math.max(0, rowCount - 1) * spacingY + paddingTop + paddingBottom
                : 0;
        this.itemParent.height = Math.max(this.myScrollView.node.height, contentHeight);
        this.myScrollView.content.height = Math.max(this.myScrollView.node.height, contentHeight);
    }

    private bindRewardItem(node: cc.Node, data: unknown): void {
        const item = data as Item;
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${item.id}`,
        );
        if (spriteFrame) {
            node.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = spriteFrame;
        }
        node.getChildByName('num').getComponent(cc.Label).string = `x${item.num}`;
    }

    OnKeyCodeBackPop(): void {
        if (this.isClosing || this.claiming) return;
        if (this.settlementKey !== this.dataModel.getSettlementKey() || !this.dataModel.getAutoClaimReward(1).length) {
            this.closeSelf();
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.claiming = true;
        this.dataModel.netSeasonpasssettlement();
    }

    private onSettled(result: { key: SeasonSettlementKey; success: boolean }): void {
        if (!this.claiming || result.key !== this.settlementKey) return;
        this.claiming = false;
        if (result.success || this.settlementKey !== this.dataModel.getSettlementKey()) this.closeSelf();
    }
}
