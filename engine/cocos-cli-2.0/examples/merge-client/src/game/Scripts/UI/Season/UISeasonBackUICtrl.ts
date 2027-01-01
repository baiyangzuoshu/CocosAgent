import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, SoundID, GiftType, TipText } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName, UIControllerName } from '../../Config/UIEventName';
import type { default as SeasonDataModel, SeasonSettlementKey } from '../../DataModel/SeasonDataModel';
import type { default as ShopDataModel, DiamondBuyTarget } from '../../DataModel/ShopDataModel';
import type { Item } from '../../Config/JsonTypes';
import type { GiftData, ShopBuyRequest } from '../../Config/types';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import NetConfig from '../../Config/NetConfig';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

export default class UISeasonBackUICtrl extends UIPop {
    dataModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private settlementKey: SeasonSettlementKey;
    private purchase?: { id: number; price: number; phase: 'confirming' | 'buying' | 'presenting' };

    protected onDestroy(): void {
        if (this.cloneItem && cc.isValid(this.cloneItem)) this.cloneItem.destroy();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();

        this.init(UIName.UISeasonBack);

        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        const itemTemplate = this.getChildByUrl('bg/1');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        itemTemplate.active = false;

        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.vipBuyBtnEvent, this);
        this.AddButtonListener('bg3/cancleBtn', this.cancleBtnEvent, this);
        this.AddButtonListener('bg3/confirmBtn', this.confirmBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.UISeasonBack_confirmVipBuy, this.buyGo, this);
        this.addUIEventListener(UIEventName.UIShopUI_buyCancel, this.onBuyCancel, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuyFailed, this.onDiamondBuyFailed, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuySuccess, this.onDiamondBuySuccess, this);

        this.initUI();
    }

    private getBaseVipGift(): GiftData | undefined {
        return NetConfig.getInstance().getGiftsByType(GiftType.Season).find(item => item['value'][0] === 1);
    }

    protected initUI(): void {
        this.settlementKey = this.dataModel.beginSeasonBack();
        const previewPoint = this.dataModel.getAutoClaimRewardValues(1)[0] ?? 0;

        const normalReward = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonRewardByType(1);
        normalReward.sort((a, b) => a.id - b.id);
        const rewards: Item[] = [];
        for (const tier of normalReward) {
            if (previewPoint >= this.dataModel.getSeasonRewardUnlockPoint(tier.id)) {
                rewards.push(...tier.rewards_vip);
            }
        }

        const content = this.myScrollView.content;
        const itemParent = content.getChildByName('items');

        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        for (const reward of rewards) {
            const item = cc.instantiate(this.cloneItem);
            item.active = true;
            item.parent = itemParent;
            const frame = atlas.getItemSpriteFrameByName(`${reward.id}`);
            if (frame) {
                item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = frame;
            }
            item.getChildByName('num').getComponent(cc.Label).string = `x${reward.num}`;
        }

        const layout = itemParent.getComponent(cc.Layout);
        layout.resizeMode = cc.Layout.ResizeMode.CONTAINER;
        layout.updateLayout();
        const view = content.parent;
        const rewardsHeight = rewards.length > 0 ? itemParent.height - itemParent.y : 0;
        content.height = Math.max(view.height, rewardsHeight);
        content.y = view.height * (1 - view.anchorY) - content.height * (1 - content.anchorY);

        const batchItems = itemParent.getComponent(BatchItems2x) || itemParent.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    OnKeyCodeBackPop(): void {
        if (this.isClosing || this.purchase) return;
        this.getChildByUrl('bg3').active = true;
    }

    confirmBtnEvent(): void {
        this.getChildByUrl('bg3').active = false;
    }

    cancleBtnEvent(): void {
        if (this.purchase || this.isClosing || !cc.isValid(this.node, true)) return;
        if (this.dataModel.getSettlementKey() === this.settlementKey && this.dataModel.getAutoClaimReward(1).length) {
            this.emitUI(UIControllerName.UIController_UISeasonReward);
        }
        this.closeSelf();
    }

    private getPurchaseSeasonId(): number {
        const [, vip, seasonId] = this.dataModel.getAutoClaimRewardValues(1);
        if (seasonId > 0 && seasonId === this.settlementKey && vip === 0) return seasonId;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.buyDiamond });
        return 0;
    }

    vipBuyBtnEvent(): void {
        if (this.isClosing || this.purchase || !this.getPurchaseSeasonId()) return;
        const gift = this.getBaseVipGift();
        const price = gift?.['price'][0]?.['num'];
        if (!gift || !price) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.purchase = { id: gift['id'], price, phase: 'confirming' };
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            gift_id: gift['id'],
            shop_id: 0,
            texts: ['', `${price}`, gift['name'], `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UISeasonBack_confirmVipBuy,
            failedCallback: UIEventName.UIShopUI_buyCancel,
        });
    }

    private onBuyCancel(payload: { id: number }): void {
        if (this.purchase?.phase === 'confirming' && payload?.id === this.purchase.id) this.purchase = undefined;
    }

    buyGo(id: number): void {
        const purchase = this.purchase;
        if (this.isClosing || !cc.isValid(this.node, true)) return;
        if (purchase?.phase !== 'confirming' || id !== purchase.id) return;
        const seasonId = this.getPurchaseSeasonId();
        if (!seasonId) {
            this.purchase = undefined;
            return;
        }
        const player = PlayerManager.getInstance();
        if (player.HLDDZ_user.diamondCount < purchase.price) {
            this.purchase = undefined;
            if (player.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, purchase.price);
            }
            return;
        }
        purchase.phase = 'buying';
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        shopModel.netDiamondBuy(2, id, { showReward: false, seasonId });
    }

    private matchesPurchase(target: DiamondBuyTarget): boolean {
        return (
            !this.isClosing &&
            cc.isValid(this.node, true) &&
            this.purchase?.phase === 'buying' &&
            target?.id === this.purchase.id &&
            target.seasonId === this.settlementKey
        );
    }

    private onDiamondBuyFailed(payload: DiamondBuyTarget): void {
        if (this.matchesPurchase(payload)) this.purchase = undefined;
    }

    private onDiamondBuySuccess(payload: DiamondBuyTarget & { data: ShopBuyRequest }): void {
        if (!this.purchase || !this.matchesPurchase(payload)) return;
        this.purchase.phase = 'presenting';
        this.dataModel.markSettlementVipPurchased(this.settlementKey);
        const rewards = payload.data['show'];
        if (!rewards?.length) {
            this.onRewardFlyEnd();
            return;
        }
        const callback = `${UIEventName.UIShopUI_rewardFlyEnd}:${this.node.uuid}`;
        this.addUIEventListener(callback, this.onRewardFlyEnd, this);
        this.emitUI(UIControllerName.UIController_UICommonReward, { rewards, title: '恭喜获得', callback });
    }

    private onRewardFlyEnd(): void {
        if (this.purchase?.phase !== 'presenting' || this.isClosing || !cc.isValid(this.node, true)) return;
        this.dataModel.settleOnSeasonBackClose(this.settlementKey);
        this.closeSelf();
    }
}
