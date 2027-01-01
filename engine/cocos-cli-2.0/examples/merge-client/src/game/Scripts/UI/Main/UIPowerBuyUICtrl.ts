import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import { util } from '../../../FrameWork/Utils/util';
import UIPop from '../../../FrameWork/ui/UIPop';
import { Items, ModelName, ServiceName, ShopItemId, SoundID, TipText } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import NetConfig from '../../Config/NetConfig';
import type SeasonDataModel from '../../DataModel/SeasonDataModel';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import type LoginDataModel from '../../DataModel/LoginDataModel';
import type { GiftRealDataModel } from '../../DataModel/GiftDataModel';
import * as Protocol from '../../ServerProxy/Protocol';
import type { TBGlobal } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import ErrorMessage from '../../ErrorMessage';
import type { ItemInfo, ShopItem } from '../../Config/types';
import { type CommonRewardFlyItemData, type ShopBuyRequest } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

interface PowerOfferQuote {
    eventName: string;
    shopId: number;
    priceId: number;
    price: number;
    power: number;
}

export default class UIPowerBuyUICtrl extends UIPop {
    private confirmationSequence = 0;
    private pendingQuote?: PowerOfferQuote;
    needCount = 0;
    needID = 0;
    rewardCount = 0;
    shopID = 0;
    btnAwaitTime = 0.5;
    adShopID = ShopItemId.AdPower;
    id = 0;
    TbGlobal = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
    onLoad() {
        super.onLoad();
        this.init(UIName.UIPowerBuy);
        DataManager.getInstance().getModel<ShopDataModel>(ModelName.ShopData)?.refreshIfDirty();
        DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData)?.refreshIfDirty();

        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/power/buyBtn', this.buyBtnEvent, this);
        this.AddButtonListener('bg/ad/adBtn', this.adBtnEvent, this);
        const pcBtnNode = this.getChildByUrl('bg/ad/pcBtn');
        if (pcBtnNode) {
            if (!pcBtnNode.getComponent(cc.Button)) {
                pcBtnNode.addComponent(cc.Button);
            }
            this.AddButtonListener('bg/ad/pcBtn', this.pcBtnEvent, this);
        }
        this.AddButtonListener('bg/tlgm_banner/buyBtn', this.svipBuyBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.UIPowerBuyUI_buySuccess, this.buySuccess, this);
        this.addUIEventListener(UIEventName.refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshUI, this);

        if (!util.isAppPCGame()) {
            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                DataManager.getInstance().canAd = data;
                this.refreshAdBtnState();
            });
        }
        UIUtil.addFXTongyongg(this.getChildByUrl('tlgm_banner/guang'), 0.5);
        this.refreshUI();
    }

    refreshUI() {
        const seasonModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
        const ret = seasonModel.buildGameEntryData();
        this.getChildByUrl('bg/tlgm_banner').active = ret.visible && seasonModel.getVip() < 2;
        this.refreshPowerOffer();
        this.refreshPCAdReplacement();
    }

    svipBuyBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UISeasonVip);
    }

    protected start(): void {
        this.refreshPowerOffer();
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        if (util.isAppPCGame()) {
            if (!shopModel.getShopDataById(ShopItemId.PcAdPower)) {
                shopModel.netShopInfo();
            }
            this.schedule(this.refreshPcShopCountdown, 1);
        }
        //
        this.scheduleOnce(() => {
            this.emitUI(UIEventName.UIPowerBuy_Loaded, this.node);
        }, 0.5);
    }

    private refreshPowerOffer(): void {
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        this.shopID = 0;
        this.needID = 0;
        this.needCount = 0;
        this.rewardCount = 0;
        for (let offset = 0; offset < 9; offset++) {
            const shopId = this.TbGlobal.energy_buy + offset;
            const shopData = shopModel.getShopDataById(shopId);
            if (!shopData) break;
            if (shopData.max > shopData.count) {
                if (!shopData.price[0] || shopData.show_reward[0]?.id !== Items.Power) break;
                this.shopID = shopId;
                this.needCount = shopData.price[0].num;
                this.needID = shopData.price[0].id;
                this.rewardCount = shopData.show_reward[0].num;
                break;
            }
        }

        this.refreshBuyBtnNum();
        this.getChildByUrl('bg/power/power/num').getComponent(cc.Label).string = `+${this.rewardCount}`;

        const shopData = shopModel.getShopDataById(this.adShopID);
        if (shopData && shopData.count < shopData.max && shopData.show_reward[0]) {
            this.getChildByUrl('bg/ad/power/num').getComponent(cc.Label).string = `+${shopData.show_reward[0].num}`;
        }
        this.refreshAdBtnState();
    }

    adBtnEvent() {
        if (this.btnAwaitTime > 0) return;

        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        const canAd = DataManager.getInstance().canAd;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(this.adShopID) as ShopItem;
        if (adNum >= NetConfig.getInstance().adMax || canAd === 0 || shopData.count >= shopData.max) {
            this.emitUI(UIControllerName.UIController_UIPowerTip);
            return;
        }
        this.btnAwaitTime = 5;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SDKAdapter.getInstance().HLDDZ_ResumeMusic();
            this.btnAwaitTime = 0;
            ErrorMessage.reportRewardedVideoAdResult(data, 'UIPowerBuy.adBtnEvent');
            if (1 === data) {
                DataManager.getInstance().queryViewableAdCount();

                const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
                shopModel.netShopBuy({ id: this.adShopID, num: 1, is: false });
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                } else {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请重新登录斗地主！' });
                }
            }
        });
    }

    pcBtnEvent() {
        if (this.btnAwaitTime > 0) return;

        SoundManager.Instance.PlaySound(SoundID.point);
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(ShopItemId.PcAdPower);
        const remainTime = shopData ? shopData.end_time - PlayerManager.getInstance().getCurrentServerTime() : 0;
        if (remainTime > 0) {
            const timeText = MathUtil.formatCountdown(remainTime).replace('时', '小时');
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `${timeText}后可以继续再次领取` });
            return;
        }

        const reward = shopData?.show_reward[0];
        if (!shopData || shopData.count >= shopData.max || !reward) {
            this.refreshPCAdReplacement();
            return;
        }

        this.btnAwaitTime = 5;
        shopModel.netShopBuy({ id: ShopItemId.PcAdPower, num: 1, is: false });
    }

    buySuccess(data?: ShopBuyRequest) {
        const spentDiamond = Number(data?.['diamondcount'] || 0) > 0;
        const boughtId = Number(data?.['id'] || 0);
        const shopModel = DataManager.getInstance().getModel<ShopDataModel>(ModelName.ShopData);
        const boughtItem = shopModel?.getShopDataById(boughtId);
        const spentGem = boughtItem?.price[0]?.id === Items.Gem;
        const boughtPCPower = boughtId === ShopItemId.PcAdPower;
        if (spentDiamond || spentGem || boughtPCPower) {
            SoundManager.Instance.PlaySound(SoundID.shopBuy);
        }
        const power = data?.['show']?.find(item => item['id'] === Items.Power)?.['num'];
        const offeredPower = boughtItem?.show_reward.find(item => item.id === Items.Power)?.num;
        this.playRewardFlyEffect(power ?? offeredPower ?? this.rewardCount);
    }

    private playRewardFlyEffect(rewardNum: number): void {
        if (!cc.isValid(this.node)) {
            this.closeSelf();
            return;
        }

        const flyItems: CommonRewardFlyItemData[] = [];
        const rewardId = Items.Power;

        if (rewardNum > 0) {
            const spNode = this.getChildByUrl('bg/power/sp');
            const worldPos = spNode
                ? spNode.convertToWorldSpaceAR(cc.v2(0, 0))
                : this.node.convertToWorldSpaceAR(cc.v2(0, 0));
            flyItems.push({ id: rewardId, num: rewardNum, worldPos });
        }

        this.closeSelf();

        if (flyItems.length > 0) {
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': { items: flyItems },
            });
        }
    }

    private goBuy(): void {
        const quote = this.pendingQuote;
        if (!quote) return;
        this.removeUIEventListener(quote.eventName, this.goBuy, this);
        this.pendingQuote = undefined;
        if (this.isClosing) return;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        this.refreshPowerOffer();
        if (!shopModel.hasCurrentShopInfo || quote.shopId !== this.shopID || quote.priceId !== this.needID ||
            quote.price !== this.needCount || quote.power !== this.rewardCount) {
            shopModel.refreshIfDirty();
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '体力商品信息有变，请重新确认' });
            return;
        }
        shopModel.buyShopItem(quote.shopId, false);
    }

    buyBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.shopID) {
            DataManager.getInstance().getModel<ShopDataModel>(ModelName.ShopData)?.refreshIfDirty();
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '暂无可购买的体力商品' });
            return;
        }
        if (!PlayerManager.getInstance().isEnoughItem(this.needID, this.needCount)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足!' });
            return;
        }

        const items: ItemInfo[] = [];
        items.push({ id: this.needID, num: this.needCount, gitemid: 0, guid: 0 });
        items.push({ id: Items.Power, num: this.rewardCount, gitemid: 0, guid: 0 });
        if (this.pendingQuote) {
            this.removeUIEventListener(this.pendingQuote.eventName, this.goBuy, this);
        }
        // 通用确认框仅回传事件名，用本次弹窗的事件匹配玩家看到的报价。
        const eventName = `${UIEventName.UIPowerBuyUI_goBuy}:${this.node.uuid}:${++this.confirmationSequence}`;
        this.pendingQuote = {
            eventName, shopId: this.shopID, priceId: this.needID, price: this.needCount, power: this.rewardCount,
        };
        this.addUIEventListener(eventName, this.goBuy, this);
        this.emitUI(UIControllerName.UIController_uiCommon1, { cb: eventName, items });
    }

    private refreshBuyBtnNum(): void {
        const label = this.getChildByUrl('bg/power/buyBtn/num')?.getComponent(cc.Label);
        if (label) {
            label.string = `${this.needCount}`;
        }
    }

    private refreshAdBtnState(): void {
        const normalNode = this.getChildByUrl('bg/ad/adBtn/normal');
        const grayNode = this.getChildByUrl('bg/ad/adBtn/gray');
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(this.adShopID) as ShopItem;
        const canAd = PlayerManager.getInstance().ad < NetConfig.getInstance().adMax;
        const canBuyAdPower = shopData ? shopData.count < shopData.max : false;
        const available = canAd && canBuyAdPower;
        normalNode.active = available;
        grayNode.active = !available;
    }

    private refreshPCAdReplacement(): void {
        const isPC = util.isAppPCGame();
        const adButton = this.getChildByUrl('bg/ad/adBtn');
        const pcButton = this.getChildByUrl('bg/ad/pcBtn');
        if (adButton) {
            adButton.active = !isPC;
        }
        if (!pcButton) {
            return;
        }

        pcButton.active = isPC;
        if (!isPC) {
            return;
        }

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(ShopItemId.PcAdPower);
        if (!shopData) {
            this.refreshPcShopCountdown();
            return;
        }

        const reward = shopData.show_reward[0];
        if (reward) {
            const powerLabel = this.getChildByUrl('bg/ad/power/num')?.getComponent(cc.Label);
            if (powerLabel) {
                powerLabel.string = `+${reward.num}`;
            }
        }

        this.refreshPcShopCountdown();
    }

    private refreshPcShopCountdown(): void {
        const pcButton = this.getChildByUrl('bg/ad/pcBtn');
        const normalNode = this.getChildByUrl('bg/ad/pcBtn/normal');
        const cooldownNode = this.getChildByUrl('bg/ad/pcBtn/gray');
        const timeLabel = this.getChildByUrl('bg/ad/pcBtn/gray/time')?.getComponent(cc.Label);
        if (!pcButton || !normalNode || !cooldownNode || !timeLabel) {
            return;
        }

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(ShopItemId.PcAdPower);
        const remainTime = shopData ? shopData.end_time - PlayerManager.getInstance().getCurrentServerTime() : 0;
        const inCooldown = remainTime > 0;
        normalNode.active = !inCooldown;
        cooldownNode.active = inCooldown;
        const button = pcButton.getComponent(cc.Button);
        if (button) {
            button.interactable = !!shopData && (inCooldown || shopData.count < shopData.max);
        }
        if (inCooldown) {
            timeLabel.string = MathUtil.formatCountdown(remainTime);
        }
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.btnAwaitTime > 0) return;

        const power = PlayerManager.getInstance().getItemNum(Items.Power);
        console.warn(
            'power < PlayerManager.getInstance().getPlayTime() ',
            power,
            PlayerManager.getInstance().getPlayTime(),
        );
        if (power < PlayerManager.getInstance().getPlayTime()) {
            //体力礼包出现时机为玩家体力不足（目前剩余体力数小于当前体力倍速），玩家点击体力数量，先弹出体力用紫水晶购买弹窗，如果玩家关闭弹窗，则拉起体力礼包。
            const giftModel = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
            giftModel.netGiftTrigger(Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED);
        }

        this.closeSelf();
    }

    update(dt: number) {
        this.btnAwaitTime -= dt;
    }
}
