import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import HTableView from '../../../FrameWork/ui/HTableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, SoundID, UIName } from '../../Constant';

type RewardItem = { id: number; num: number };
type RewardData = { type: number; arr: RewardItem[] };

export default class UIRewardCommonUICtrl extends UIComponent {
    private itemTemplate!: cc.Node;
    private itemPrototype!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private rewardAtlas!: cc.SpriteAtlas;
    private rewardAtlasPromise?: Promise<void>;
    private tableView?: HTableView;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }

        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);

        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        this.itemTemplate = this.getChildByUrl('bg/item');
        this.itemPrototype = cc.instantiate(this.itemTemplate);
        this.itemPrototype.active = true;

        // bg/item 只作为通用奖励项模板，实际展示项由 initData 按奖励数量创建。
        this.itemTemplate.removeAllChildren();
        this.itemTemplate.active = false;
        this.myScrollView.node.active = false;
        void this.loadRewardAtlas();
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    async initData(data: RewardData) {
        await this.loadRewardAtlas();

        const items = (data['arr'] || []).filter(item => item && Number(item['id']) > 0);
        this.getChildByUrl('bg/itemtip').active = items.length > 0;

        if (items.length === 0) {
            this.itemTemplate.active = false;
            this.myScrollView.node.active = false;
        } else if (items.length <= 3) {
            this.less3(items);
        } else {
            this.more3(items);
        }
    }

    private async loadRewardAtlas() {
        if (this.rewardAtlas) return;
        if (!this.rewardAtlasPromise) {
            this.rewardAtlasPromise = (async () => {
                this.rewardAtlas = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    'pList/tubiao',
                    cc.SpriteAtlas,
                )) as cc.SpriteAtlas;
            })();
        }
        await this.rewardAtlasPromise;
    }

    private more3(items: RewardItem[]) {
        this.itemTemplate.active = false;
        this.myScrollView.node.active = true;
        this.myScrollView.content.removeAllChildren();

        this.tableView =
            this.myScrollView.node.getComponent(HTableView) || this.myScrollView.node.addComponent(HTableView);
        this.tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.itemPrototype,
                itemHeight: 150,
                spacingY: 0,
                spacingX: 30,
                diffY: 0,
            },
            items,
            {
                bindCallback: this.bindItem.bind(this),
                clickCallback: this.onTableViewItemClick.bind(this),
            },
        );
    }

    private bindItem(node: cc.Node, data: unknown) {
        const item = data as RewardItem;
        const sprite = node.getChildByName('sp')?.getComponent(cc.Sprite);
        const label = node.getChildByName('num')?.getComponent(cc.Label);
        const spriteFrame = this.rewardAtlas?.getSpriteFrame(`${item['id']}`);

        if (sprite && spriteFrame) {
            sprite.spriteFrame = spriteFrame;
        }
        if (label) {
            label.string = `${item['num']}`;
        }
    }

    private onTableViewItemClick(itemId: number, node: cc.Node) {
        util.Log(itemId, node);
    }

    private less3(items: RewardItem[]) {
        this.myScrollView.node.active = false;
        this.itemTemplate.active = true;
        this.itemTemplate.removeAllChildren();

        const itemWidth = 150;
        const spacing = 30;
        const totalWidth = items.length * itemWidth + (items.length - 1) * spacing;
        this.itemTemplate.setContentSize(cc.size(totalWidth, 150));

        items.forEach((item, index) => {
            const node = cc.instantiate(this.itemPrototype);
            node.parent = this.itemTemplate;
            node.setPosition(-totalWidth / 2 + itemWidth / 2 + index * (itemWidth + spacing), 0);
            this.bindItem(node, item);
        });
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIRewardCommon);
    }
}
