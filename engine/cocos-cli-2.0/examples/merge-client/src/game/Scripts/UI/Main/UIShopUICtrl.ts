import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    BundleName,
    GiftType,
    ItemCate,
    Items,
    LayerZIndex,
    ModelName,
    ServiceName,
    ShopItemId,
    ShopType,
    SoundID,
    TipText,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import type LoginDataModel from '../../DataModel/LoginDataModel';
import type { TBGlobal } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import ErrorMessage from '../../ErrorMessage';
import NetConfig from '../../Config/NetConfig';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { HLDDZ_USER, ItemInfo, ShopBuyRequest, ShopItem } from '../../Config/types';
import { type CommonRewardFlyResourceFirstArrivedData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import type { GiftDataModel } from '../../DataModel/GiftDataModel';
import { ArtPath } from '../../Config/ArtPath';
import MathUtil from '../../../FrameWork/Utils/mathUtil';

const COOLDOWN = 0.5;

interface ShopPurchaseIconOrigin {
    worldPosition: cc.Vec2;
    spriteFrame: cc.SpriteFrame;
    width: number;
    height: number;
    scale: number;
}

export default class UIShopUICtrl extends UIComponent {
    needCount = 0;
    shopID = 0;
    btnAwaitTime = 0;
    private awaitBtnTime = 0;
    limitID = 10006010;
    isGift = false;
    private realHeight = 0;
    private powerLabel!: cc.Label;
    private goldLabel!: cc.Label;
    private gemLabel!: cc.Label;
    private diamondLabel!: cc.Label;
    private latestGemNum = 0;
    private readonly shopPurchaseIconOrigins = new Map<number, ShopPurchaseIconOrigin>();
    private limitGiftLeftOriginY = 0;
    shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
    TbGlobal = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
    private defaultTab: 'left' | 'right' = 'left';

    public initData(data?: { defaultTab?: string }): void {
        this.shopModel.refreshIfDirty();
        const giftModel = DataManager.getInstance().getModel(ModelName.GiftData) as GiftDataModel;
        giftModel.refreshIfDirty();
        DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData)?.refreshIfDirty();
        this.defaultTab = data?.defaultTab === 'right' ? 'right' : 'left';
        if (this.node && this.node.active) {
            this.selectShopTab(this.defaultTab, false);
        }
    }

    onLoad() {
        super.onLoad();

        this.adaptScale();
        this.applyPCRefreshLayout();

        this.limitGiftLeftOriginY = this.getChildByUrl('New ScrollView/view/content/left').y;

        const sdkAdapter = SDKAdapter.getInstance();
        const menuButtonRect = sdkAdapter.HLDDZ_getMenuButtonBoundingClientRect();
        if (menuButtonRect) {
            UIUtil.avoidMenuButtonOverlapByMovingTop({
                topNode: this.getChildByUrl('top'),
                targetNode: this.getChildByUrl('top/gen'),
                horizontalNodes: [
                    this.getChildByUrl('top/power'),
                    this.getChildByUrl('top/itemNumDown'),
                    this.getChildByUrl('top/gold'),
                    this.getChildByUrl('top/diamond'),
                    this.getChildByUrl('top/gen'),
                ],
                menuButtonRect,
                screenInfo: sdkAdapter.HLDDZ_getScreenInfo(),
                realHeight: this.realHeight,
            });
        }

        // Save original Y, then position the entire panel below the screen
        const origY = this.node.y;
        this.node.y = origY - cc.winSize.height;
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.AddButtonListener('top/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bottom/btn/left', this.switchLeftBtnEvent, this);
        this.AddButtonListener('bottom/btn/right', this.switchRightBtnEvent, this);
        this.AddButtonListener(
            'New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_icon_dh',
            this.refreshPieceBtnEvent,
            this,
        );
        this.AddButtonListener(
            'New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_btn_free',
            this.adRefreshPieceBtnEvent,
            this,
        );
        this.AddButtonListener(
            'New ScrollView/view/content/left/shop_pic_hdzt01/shop_btn_gre_L',
            this.limitGiftBtnEvent,
            this,
        );

        this.addUIEventListener(UIEventName.UIShopUI_buy, this.buyGo, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.diamondChange, this.refreshDiamondBalance, this);
        this.addUIEventListener(UIEventName.UIShopUI_goBuy, this.goBuy, this);
        this.addUIEventListener(UIEventName.UIShopUI_buySuccess, this.onShopBuySuccess, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuySuccess, this.onDiamondBuySuccess, this);
        this.addUIEventListener(UIEventName.coinChange, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIGame_setGem, this.onGemChanged, this);
        this.addUIEventListener(UIEventName.UICommonRewardFly_resourceFirstArrived, this.onResourceFirstArrived, this);

        this.initCommonTimeFx();

        // Slide in from bottom
        cc.tween(this.node)
            .to(0.3, { y: origY }, { easing: 'sineOut' })
            .call(() => this.emitUI(UIEventName.UIShop_Loaded))
            .start();

        this.refreshTimeTip();
        this.schedule(this.refreshTimeTip, 1);
    }

    refreshTimeTip() {
        const tip = this.getChildByUrl('New ScrollView/view/content/right/up/shop_pic_timebg/time');
        const tip2 = this.getChildByUrl('New ScrollView/view/content/right/bottom/shop_pic_timebg/time');
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const nowDate = new Date(now * 1000);
        const nextDay = new Date(nowDate);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);
        const diffSec = Math.max(0, Math.floor((nextDay.getTime() - nowDate.getTime()) / 1000));
        const remainText = MathUtil.formatCountdown(diffSec);
        tip.getComponent(cc.Label).string = remainText;
        tip2.getComponent(cc.Label).string = remainText;
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = [
            'New ScrollView/view/content/right/up/shop_pic_timebg/common_time',
            'New ScrollView/view/content/right/bottom/shop_pic_timebg/common_time',
            'New ScrollView/view/content/left/shop_pic_hdzt01/shop_pic_timebg011/common_time',
        ];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.8);
        }
    }

    private async addRareItemFx(itemNode: cc.Node): Promise<void> {
        const old = itemNode.getChildByName('FX_manjijbbs');
        if (old && cc.isValid(old)) return;

        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath['FX_manjijbbs'].path,
            cc.Prefab,
        )) as cc.Prefab | null;
        if (!prefab || !cc.isValid(itemNode)) return;
        const fxNode = cc.instantiate(prefab);
        fxNode.name = 'FX_manjijbbs';
        fxNode.parent = itemNode;
        fxNode.setPosition(cc.v2(0, 0));
        fxNode.zIndex = LayerZIndex.EffectFly;
    }

    adaptScale(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);

        const isShortPortrait = realSize.height < designHeight && realSize.height > realSize.width;

        if (isShortPortrait) {
            this.realHeight = util.clamp(realSize.height, 1334, 1334 * 2);
            const scale = realSize.height / designHeight;
            const edgeOffset = (designHeight - realSize.height) / 2;
            const top = this.getChildByUrl('top');
            const bottom = this.getChildByUrl('bottom');
            const scrollView = this.getChildByUrl('New ScrollView');
            const view = this.getChildByUrl('New ScrollView/view');
            const content = this.getChildByUrl('New ScrollView/view/content');
            top.y -= edgeOffset;
            bottom.y += edgeOffset;
            scrollView.y *= scale;
            const heightChange = scrollView.height * (scale - 1);
            scrollView.height += heightChange;
            view.height += heightChange;
            content.y += heightChange * (1 - view.anchorY);
        } else {
            this.getChildByUrl('New ScrollView/view/content/left').setScale(0.95);
            this.getChildByUrl('New ScrollView/view/content/right').setScale(0.95);
            this.getChildByUrl('New ScrollView/view/content/left').setPosition(cc.v2(0, -370));
            this.getChildByUrl('New ScrollView/view/content/right').setPosition(cc.v2(0, -430));
            let area = cc.v2(80, 80);
            if (SDKAdapter.getInstance().isMiniPCGame()) {
                area = cc.v2(20, 20);
            }
            const diffY = this.realHeight / 2 - designHeight / 2 - area.y;

            this.getChildByUrl('top').setPosition(0, diffY);
            this.getChildByUrl('bottom').setPosition(0, -diffY - 60);
        }
    }

    protected start(): void {
        const powerLabelNode = this.getChildByUrl('top/power/Bg/num');
        const goldLabelNode = this.getChildByUrl('top/gold/Bg/num');
        const gemLabelNode = this.getChildByUrl('top/gen/Bg/num');
        const diamondLabelNode = this.getChildByUrl('top/diamond/Bg/num');
        this.powerLabel = powerLabelNode?.getComponent(cc.Label) ?? undefined;
        this.goldLabel = goldLabelNode?.getComponent(cc.Label) ?? undefined;
        this.gemLabel = gemLabelNode?.getComponent(cc.Label) ?? undefined;
        this.diamondLabel = diamondLabelNode?.getComponent(cc.Label) ?? undefined;
        this.initResourceNumbers();
        this.selectShopTab(this.defaultTab, false);
        this.initUI();
        this.refreshUI();
    }

    private initResourceNumbers(): void {
        const playerManager = PlayerManager.getInstance();
        UIUtil.initRollingNumber(this.powerLabel, playerManager.getItemNum(Items.Power));
        UIUtil.initRollingNumber(this.goldLabel, playerManager.getItemNum(Items.Coin));
        this.latestGemNum = playerManager.getItemNum(Items.Gem);
        UIUtil.initRollingNumber(this.gemLabel, this.latestGemNum);
    }

    private onGemChanged(): void {
        const itemNum = PlayerManager.getInstance().getItemNum(Items.Gem);
        const isConsumed = itemNum < this.latestGemNum;

        // 获取奖励时由奖励飞行动画负责滚动；消耗紫水晶没有飞行动画，需要直接刷新。
        if (isConsumed) {
            UIUtil.initRollingNumber(this.gemLabel, itemNum);
        }

        this.latestGemNum = itemNum;
    }

    private onResourceFirstArrived(data: CommonRewardFlyResourceFirstArrivedData): void {
        if (!data || data.duration <= 0) {
            return;
        }

        const itemNum = PlayerManager.getInstance().getItemNum(data.itemId);
        switch (data.itemId) {
            case Items.Power:
                UIUtil.rollNumber(this.powerLabel, itemNum, { duration: data.duration });
                break;
            case Items.Coin:
                UIUtil.rollNumber(this.goldLabel, itemNum, { duration: data.duration });
                break;
            case Items.Gem:
                this.latestGemNum = itemNum;
                UIUtil.rollNumber(this.gemLabel, itemNum, { duration: data.duration });
                break;
        }
    }

    initUI() {
        for (let i = 1; i < 4; i++) {
            this.AddButtonListener(
                `New ScrollView/view/content/right/up/list/${i}/shop_btn_gre`,
                this.dayBuyBtnEvent,
                this,
            );
            this.AddButtonListener(
                `New ScrollView/view/content/right/up/list/${i}/shop_btn_tvfree`,
                this.dayBuyAdBtnEvent,
                this,
            );
            this.AddButtonListener(
                `New ScrollView/view/content/right/up/list/${i}/common_icon_gth_red`,
                this.dayInfoBtnEvent,
                this,
            );
        }

        for (let i = 1; i < 5; i++) {
            const infoNode = this.getChildByUrl(
                `New ScrollView/view/content/left/shop_pic_hdzt01/shop_pic_iconbg03/list/${i}/tip`,
            );
            if (!infoNode) {
                continue;
            }
            if (!infoNode.getComponent(cc.Button)) {
                const button = infoNode.addComponent(cc.Button);
                button.transition = cc.Button.Transition.NONE;
            }
            this.AddButtonListener(
                `New ScrollView/view/content/left/shop_pic_hdzt01/shop_pic_iconbg03/list/${i}/tip`,
                this.limitGiftInfoBtnEvent,
                this,
            );
        }

        for (let i = 1; i < 7; i++) {
            this.AddButtonListener(
                `New ScrollView/view/content/right/bottom/list/${i}/shop_btn_gre`,
                this.pieceBuyBtnEvent,
                this,
            );
            this.AddButtonListener(
                `New ScrollView/view/content/right/bottom/list/${i}/common_icon_gth_red`,
                this.pieceInfoBtnEvent,
                this,
            );
        }

        for (let i = 1; i < 7; i++) {
            this.AddButtonListener(
                `New ScrollView/view/content/left/bg/list/${i}/shop_btn_gre`,
                this.diamondBuyBtnEvent,
                this,
            );
        }
    }

    getShopDayData(): ShopItem[] {
        const datas = this.shopModel.getShopDatasByType(ShopType.DayBuy);
        const resetID = 20004;
        datas.sort((a, b) => {
            const aIsResetShop = a.shop_id === resetID;
            const bIsResetShop = b.shop_id === resetID;
            if (aIsResetShop !== bIsResetShop) {
                return aIsResetShop ? -1 : 1;
            }
            return a.shop_id - b.shop_id;
        });

        if (util.isAppPCGame()) {
            const adPowerBoxIndex = datas.findIndex(item => item.shop_id === ShopItemId.AdPowerBox);
            const pcPowerBox = this.shopModel.getShopDataById(ShopItemId.PcPowerBox);
            if (adPowerBoxIndex >= 0) {
                if (pcPowerBox) {
                    datas[adPowerBoxIndex] = pcPowerBox;
                } else {
                    datas.splice(adPowerBoxIndex, 1);
                }
            }
        }

        console.warn(datas);
        return datas;
    }

    dayBuyAdBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);

        const datas = this.getShopDayData();
        const item = datas[Number(btn.node.parent.name) - 1];
        if (!item) return;
        this.shopID = item.shop_id;
        this.needCount = 1;
        this.shopPurchaseIconOrigins.delete(item.shop_id);

        const adNum = PlayerManager.getInstance().ad;
        const canAd = DataManager.getInstance().canAd;
        if (adNum >= NetConfig.getInstance().adMax || canAd === 0) {
            this.emitUI(UIControllerName.UIController_UIPowerTip);
            return;
        }
        this.captureShopPurchaseIcon(item.shop_id, btn.node.parent.getChildByName('sp'));
        this.btnAwaitTime = 5;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SDKAdapter.getInstance().HLDDZ_ResumeMusic();
            this.btnAwaitTime = 0;
            ErrorMessage.reportRewardedVideoAdResult(data, 'UIShop.dayBuyAdBtnEvent');
            if (1 === data) {
                DataManager.getInstance().queryViewableAdCount();

                this.shopModel.netShopBuy({ id: this.shopID, num: this.needCount, is: false });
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

    goBuy() {
        const item = this.shopModel.getShopDataById(this.shopID);
        const showReward = !this.shopPurchaseIconOrigins.has(this.shopID);
        if (item?.type === ShopType.NormalPiece || item?.type === ShopType.SpecialPiece) {
            this.shopModel.buyShopItem(this.shopID, showReward);
            return;
        }
        this.shopModel.netShopBuy({ id: this.shopID, num: this.needCount, is: showReward });
    }

    private onShopBuySuccess(data?: ShopBuyRequest): void {
        SoundManager.Instance.PlaySound(SoundID.shopBuy);
        if (!data) {
            return;
        }

        const origin = this.shopPurchaseIconOrigins.get(data['id']);
        this.shopPurchaseIconOrigins.delete(data['id']);
        if (!origin) {
            return;
        }

        const flyNode = new cc.Node(`shop_reward_fly_${data['id']}`);
        const sprite = flyNode.addComponent(cc.Sprite);
        sprite.spriteFrame = origin.spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        flyNode.setContentSize(origin.width, origin.height);
        flyNode.scale = origin.scale;
        flyNode.parent = this.node;
        const startPosition = this.node.convertToNodeSpaceAR(origin.worldPosition);
        flyNode.setPosition(startPosition);
        flyNode.zIndex = LayerZIndex.EffectFly;

        cc.tween(flyNode)
            .to(
                0.85,
                {
                    y: startPosition.y + 140,
                    scaleX: origin.scale * 0.7,
                    scaleY: origin.scale * 0.7,
                    opacity: 0,
                },
                { easing: 'sineOut' },
            )
            .call(() => flyNode.destroy())
            .start();
    }

    private onDiamondBuySuccess(result?: { id: number; data: ShopBuyRequest }): void {
        SoundManager.Instance.PlaySound(SoundID.shopBuy);
        if (result?.id !== this.limitID) {
            return;
        }

        this.setLimitGiftLayout(false);
    }

    private setLimitGiftLayout(showGift: boolean): void {
        const leftPath = 'New ScrollView/view/content/left';
        this.getChildByUrl(`${leftPath}/shop_pic_hdzt01`).active = showGift;
        this.getChildByUrl(`${leftPath}/bg`).setPosition(0, showGift ? -460 : -120);
        this.getChildByUrl(leftPath).y = this.limitGiftLeftOriginY + (showGift ? 0 : 150);
    }

    private captureShopPurchaseIcon(shopID: number, iconNode: cc.Node | null): void {
        const sprite = iconNode?.getComponent(cc.Sprite);
        if (!iconNode || !sprite?.spriteFrame) {
            return;
        }

        this.shopPurchaseIconOrigins.set(shopID, {
            worldPosition: iconNode.convertToWorldSpaceAR(cc.v2(0, 0)),
            spriteFrame: sprite.spriteFrame,
            width: iconNode.width,
            height: iconNode.height,
            scale: iconNode.scale,
        });
    }

    dayBuyBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = this.getShopDayData();

        const item = datas[Number(btn.node.parent.name) - 1];
        if (!item) return;
        this.shopID = item.shop_id;
        this.needCount = 1;
        this.shopPurchaseIconOrigins.delete(item.shop_id);

        if (item.price.length <= 0) {
            this.captureShopPurchaseIcon(item.shop_id, btn.node.parent.getChildByName('sp'));
            this.goBuy();
            return;
        }

        if (!PlayerManager.getInstance().isEnoughItem(item.price[0].id, item.price[0].num)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足!' });
            return;
        }

        this.captureShopPurchaseIcon(item.shop_id, btn.node.parent.getChildByName('sp'));
        if (item.price[0].id === Items.Gem) {
            this.goBuy();
            return;
        }

        const items: ItemInfo[] = [
            { id: item.price[0].id, num: item.price[0].num, gitemid: 0, guid: 0 },
            { id: item.show_reward[0].id, num: item.show_reward[0].num, gitemid: 0, guid: 0 },
        ];
        this.emitUI(UIControllerName.UIController_uiCommon1, { cb: UIEventName.UIShopUI_goBuy, items });
    }

    dayInfoBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = this.getShopDayData();

        const item = datas[Number(btn.node.parent.name) - 1];
        if (!item) return;
        this.playItemInfo(item.show_reward[0].id);
    }

    pieceBuyBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        let datas = this.shopModel.getShopDatasByType(ShopType.NormalPiece);
        const datas2 = this.shopModel.getShopDatasByType(ShopType.SpecialPiece);
        datas = datas.concat(datas2);
        datas.sort((a, b) => {
            return a.shop_id - b.shop_id;
        });
        const item = datas[Number(btn.node.parent.name) - 1];
        if (!item) return;
        this.shopID = item.shop_id;
        this.needCount = 1;
        this.shopPurchaseIconOrigins.delete(item.shop_id);

        if (item.price.length <= 0) {
            this.captureShopPurchaseIcon(item.shop_id, btn.node.parent.getChildByName('sp'));
            this.goBuy();
            return;
        }

        if (!PlayerManager.getInstance().isEnoughItem(item.price[0].id, item.price[0].num)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足!' });
            return;
        }

        this.captureShopPurchaseIcon(item.shop_id, btn.node.parent.getChildByName('sp'));
        if (item.price[0].id === Items.Gem) {
            this.goBuy();
            return;
        }

        const items: ItemInfo[] = [
            { id: item.price[0].id, num: item.price[0].num, gitemid: 0, guid: 0 },
            { id: item.show_reward[0].id, num: item.show_reward[0].num, gitemid: 0, guid: 0 },
        ];
        this.emitUI(UIControllerName.UIController_uiCommon1, { cb: UIEventName.UIShopUI_goBuy, items });
    }

    pieceInfoBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        let datas = this.shopModel.getShopDatasByType(ShopType.NormalPiece);
        const datas2 = this.shopModel.getShopDatasByType(ShopType.SpecialPiece);
        datas = datas.concat(datas2);
        datas.sort((a, b) => {
            return a.shop_id - b.shop_id;
        });
        const item = datas[Number(btn.node.parent.name) - 1];
        if (!item) return;

        this.playItemInfo(item.show_reward[0].id);
    }

    diamondBuyBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = this.shopModel.getShopDatasByType(ShopType.DiamondBuy);
        datas.sort((a, b) => {
            return a.shop_id - b.shop_id;
        });
        const data = datas[Number(btn.node.parent.name) - 1];
        if (!data) return;
        this.shopID = data.shop_id;
        this.needCount = data.price[0].num;
        this.diamondBuy();
    }

    limitGiftBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const d = NetConfig.getInstance().getGiftByType(GiftType.LimitGift);
        if (!d) {
            return;
        }
        this.needCount = d?.['price'][0]['num'];
        this.shopID = d['id'];
        this.isGift = true;

        if (!SDKAdapter.getInstance().isWebDev()) {
            this.buyGo();
            return;
        }

        const name = d['name'];
        const data = {
            type: 2,
            gift_id: d['id'],
            shop_id: 0,
            texts: ['', `${this.needCount}`, name, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIShopUI_buy,
        };
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, data);
    }

    limitGiftInfoBtnEvent(btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const rewardIndex = Number(btn.node.parent.name) - 1;
        const gift = NetConfig.getInstance().getGiftByType(GiftType.LimitGift);
        const reward = gift?.['reward']?.[rewardIndex];
        if (!reward) {
            return;
        }

        this.playItemInfo(reward['id']);
    }

    private playItemInfo(id: number): void {
        if (!this.tryCooldown()) {
            return;
        }
        UIUtil.playItemInfo(id);
    }

    private tryCooldown(): boolean {
        if (this.awaitBtnTime > 0) {
            //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return false;
        }
        this.awaitBtnTime = COOLDOWN;
        return true;
    }

    refreshPieceBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.shopID = 30007;
        this.needCount = 1;
        const item = this.shopModel.getShopDataById(this.shopID);
        if (!item) return;

        if (!PlayerManager.getInstance().isEnoughItem(item.price[0].id, item.price[0].num)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足!' });
            return;
        }

        if (item.price[0].id === Items.Gem) {
            this.goBuy();
            return;
        }

        const str1 = '确定要消耗';
        const str2 = '刷新吗?';
        const items: ItemInfo[] = [{ id: item.price[0].id, num: item.price[0].num, gitemid: 0, guid: 0 }];
        this.emitUI(UIControllerName.UIController_uiCommon2, {
            cb: UIEventName.UIShopUI_goBuy,
            items,
            texts: [str1, str2],
        });
    }

    adRefreshPieceBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const adNum = PlayerManager.getInstance().ad;
        const canAd = DataManager.getInstance().canAd;
        if (adNum >= NetConfig.getInstance().adMax || canAd === 0) {
            this.emitUI(UIControllerName.UIController_UIPowerTip);
            return;
        }
        this.btnAwaitTime = 5;
        this.needCount = 1;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SDKAdapter.getInstance().HLDDZ_ResumeMusic();
            this.btnAwaitTime = 0;
            ErrorMessage.reportRewardedVideoAdResult(data, 'UIShop.adRefreshPieceBtnEvent');
            if (1 === data) {
                DataManager.getInstance().queryViewableAdCount();

                this.shopModel.netShopBuy({ id: 30008, num: this.needCount, is: false });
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

    refreshUI(): void {
        const isPC = this.applyPCRefreshLayout();
        if (!this.diamondLabel) {
            return;
        }
        this.refreshDiamondBalance();
        this.refreshDayBuy();
        this.refreshLimitGift();
        this.refreshDiamondBuy();
        this.refreshPieceBuy();

        const item = this.shopModel.getShopDataById(30007);
        if (!item) return;
        this.getChildByUrl('New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_icon_dh').active =
            item.count < item.max;

        const item2 = this.shopModel.getShopDataById(30008);
        if (!item2) return;
        const adRefreshButton = this.getChildByUrl(
            'New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_btn_free',
        );
        adRefreshButton.active = !isPC && item2['count'] < item2['max'];
        if (adRefreshButton.active) {
            this.refreshAdButtonState(adRefreshButton);
        }
    }

    private applyPCRefreshLayout(): boolean {
        if (!util.isAppPCGame()) {
            return false;
        }

        const refreshIcon = this.getChildByUrl('New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_icon_dh');
        const freeRefreshButton = this.getChildByUrl(
            'New ScrollView/view/content/right/bottom/shop_pic_timebg/shop_btn_free',
        );
        const timeNode = this.getChildByUrl('New ScrollView/view/content/right/bottom/shop_pic_timebg/time');
        const refreshRow = refreshIcon.parent;
        const leftEdge = timeNode.x + (1 - timeNode.anchorX) * timeNode.width;
        const rightEdge = (1 - refreshRow.anchorX) * refreshRow.width;

        freeRefreshButton.active = false;
        refreshIcon.x = (leftEdge + rightEdge) / 2;
        return true;
    }

    private refreshDiamondBalance(): void {
        if (!this.diamondLabel) {
            return;
        }
        this.diamondLabel.string = util.formatToWan(PlayerManager.getInstance().HLDDZ_user.diamondCount);
    }

    switchLeftBtnEvent(): void {
        this.selectShopTab('left', true);
    }

    switchRightBtnEvent(): void {
        this.selectShopTab('right', true);
    }

    private selectShopTab(tab: 'left' | 'right', playClickSound: boolean): void {
        if (playClickSound) {
            SoundManager.Instance.PlaySound(SoundID.point);
        }

        if (tab === 'right') {
            const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
            if (!shopModel || !shopModel.isShopUnlocked()) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '功能等级未开放' });
                return;
            }

            this.getChildByUrl('bottom/btn/left/shop_btn_tab_on').active = false;
            this.getChildByUrl('bottom/btn/left/shop_btn_tab_off').active = true;
            this.getChildByUrl('bottom/btn/right/shop_btn_tab_on').active = true;
            this.getChildByUrl('bottom/btn/right/shop_btn_tab_off').active = false;
            this.getChildByUrl('bottom/btn/left').zIndex = 0;
            this.getChildByUrl('bottom/btn/right').zIndex = 1;
            this.getChildByUrl('New ScrollView/view/content/left').active = false;
            this.getChildByUrl('New ScrollView/view/content/right').active = true;
        } else {
            this.getChildByUrl('bottom/btn/left/shop_btn_tab_on').active = true;
            this.getChildByUrl('bottom/btn/left/shop_btn_tab_off').active = false;
            this.getChildByUrl('bottom/btn/right/shop_btn_tab_on').active = false;
            this.getChildByUrl('bottom/btn/right/shop_btn_tab_off').active = true;
            this.getChildByUrl('New ScrollView/view/content/left').active = true;
            this.getChildByUrl('New ScrollView/view/content/right').active = false;
            this.getChildByUrl('bottom/btn/left').zIndex = 1;
            this.getChildByUrl('bottom/btn/right').zIndex = 0;
        }

        this.playBtnBounce(`bottom/btn/${tab}`);
    }

    private playBtnBounce(path: string): void {
        const icon = this.getChildByUrl(`${path}/icon`);
        if (!icon) return;
        cc.Tween.stopAllByTarget(icon);
        icon.scaleY = 1;
        cc.tween(icon)
            .to(0.08, { scaleY: 0.7 })
            .to(0.3, { scaleY: 1.15 }, { easing: 'backOut' })
            .to(0.12, { scaleY: 1 }, { easing: 'sineInOut' })
            .start();
    }

    refreshPieceBuy() {
        let datas = this.shopModel.getShopDatasByType(ShopType.NormalPiece);
        const datas2 = this.shopModel.getShopDatasByType(ShopType.SpecialPiece);
        datas = datas.concat(datas2);
        datas.sort((a, b) => {
            return a.shop_id - b.shop_id;
        });

        let index = 1;
        for (const d of datas) {
            const item = this.getChildByUrl(`New ScrollView/view/content/right/bottom/list/${index}`);
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${d.show_reward[0].id}`,
            );
            if (!sf) {
                item.active = false;
                continue;
            }

            item.active = true;
            item.getChildByName('shop_btn_gre').active = d.count < d.max;
            item.getChildByName('shop_btn_qh').active = d.count >= d.max;
            item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf;
            item
                .getChildByName('shop_btn_gre')
                .getChildByName('num')
                .getComponent(cc.Label).string = `${d.price[0].num}`;
            item.getChildByName('num').getComponent(cc.Label).string = `剩余：${d.max - d.count}`;
            item.getChildByName('num').active = d.max > d.count;
            item.getChildByName('shop_pic_syslbg').active = d.max > d.count;
            item.getChildByName('shop_tag_xy').active = d.type === 6;

            if (d.type === 6) this.addRareItemFx(item.getChildByName('sp'));

            index++;
        }
    }

    refreshDiamondBuy() {
        const datas = this.shopModel.getShopDatasByType(ShopType.DiamondBuy);
        datas.sort((a, b) => {
            return a.shop_id - b.shop_id;
        });

        let index = 1;
        for (const d of datas) {
            const item = this.getChildByUrl(`New ScrollView/view/content/left/bg/list/${index}`);
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${d.show_reward[0].id}`,
            );
            if (!sf) {
                item.active = false;
                continue;
            }

            item.active = true;
            item.getChildByName('shop_btn_gre').active = d.count < d.max;
            item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf;
            item
                .getChildByName('shop_btn_gre')
                .getChildByName('num')
                .getComponent(cc.Label).string = `${d.price[0].num}`;
            item
                .getChildByName('shop_pic_syslbg')
                .getChildByName('num')
                .getComponent(cc.Label).string = `x${d.show_reward[0].num}`;

            index++;
        }
    }

    refreshDayBuy() {
        const datas = this.getShopDayData();
        for (let index = 1; index <= 3; index++) {
            const item = this.getChildByUrl(`New ScrollView/view/content/right/up/list/${index}`);
            const d = datas[index - 1];
            if (!d || !d.show_reward[0]) {
                item.active = false;
                continue;
            }
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${d.show_reward[0].id}`,
            );
            if (!sf) {
                item.active = false;
                continue;
            }

            item.active = true;
            item.getChildByName('shop_btn_gre').active = d.count < d.max;
            item.getChildByName('shop_btn_qh').active = d.count >= d.max;
            const adButton = item.getChildByName('shop_btn_tvfree');
            adButton.active = 3 === d.cate && d.count < d.max;
            if (adButton.active) {
                this.refreshAdButtonState(adButton);
            }
            item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf;
            if (d.price.length > 0) {
                item
                    .getChildByName('shop_btn_gre')
                    .getChildByName('num')
                    .getComponent(cc.Label).string = `${d.price[0].num}`;
            }

            item.getChildByName('num').getComponent(cc.Label).string = `剩余：${d.max - d.count}`;
            item.getChildByName('num').active = d.max > d.count;
            item.getChildByName('shop_pic_syslbg').active = d.max > d.count;
            item.getChildByName('shop_btn_gre').getChildByName('21').active = 4 !== d.cate;
            item.getChildByName('shop_btn_gre').getChildByName('num').active = 4 !== d.cate;
            item.getChildByName('shop_btn_gre').getChildByName('tip').active = 4 === d.cate;
        }
    }

    private refreshAdButtonState(button: cc.Node): void {
        const canWatchAd =
            PlayerManager.getInstance().ad < NetConfig.getInstance().adMax && DataManager.getInstance().canAd > 0;
        button.getChildByName('normal').active = canWatchAd;
        button.getChildByName('gray').active = !canWatchAd;
    }

    refreshLimitGift() {
        this.unschedule(this.refreshLimitGift);

        const data = NetConfig.getInstance().getGiftByType(GiftType.LimitGift);
        const giftModel = DataManager.getInstance().getModel(ModelName.GiftData) as GiftDataModel;
        const giftData = data ? giftModel.getGiftDataById(data['id']) : null;
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const inCooldown = !!giftData && giftData.count >= giftData.max && giftData.refresh_time > now;
        const showGift = !!data && !inCooldown;

        this.setLimitGiftLayout(showGift);

        if (!data) {
            return;
        }

        const time = this.getChildByUrl('New ScrollView/view/content/left/shop_pic_hdzt01/shop_pic_timebg011/num');
        if (giftData) {
            time.getComponent(cc.Label).string = MathUtil.formatCountdown(giftData.refresh_time - now);
            this.getChildByUrl('New ScrollView/view/content/left/shop_pic_hdzt01/shop_btn_gre_L').active = !inCooldown;
            if (inCooldown) {
                this.scheduleOnce(this.refreshLimitGift, Math.max(0, giftData.refresh_time - now) + 0.01);
                return;
            }
        } else {
            this.getChildByUrl('New ScrollView/view/content/left/shop_pic_hdzt01/shop_btn_gre_L').active = true;
        }

        for (let index = 1; index <= 4; index++) {
            const item = this.getChildByUrl(
                `New ScrollView/view/content/left/shop_pic_hdzt01/shop_pic_iconbg03/list/${index}`,
            );
            const d = data['reward'][index - 1];
            item.active = !!d;
            if (!d) {
                continue;
            }

            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${d['id']}`,
            );
            if (!sf) {
                item.active = false;
                continue;
            }

            item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf;
            item.getChildByName('num').getComponent(cc.Label).string = `${d['num']}`;
            item.getChildByName('num').active = d['num'] > 1;

            const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(d['id']);
            const infoNode = item.getChildByName('tip');
            if (infoNode) {
                infoNode.active = !!itemData && itemData.cate !== ItemCate.Prop && itemData.cate !== ItemCate.Card;
            }
        }

        const num = this.getChildByUrl('New ScrollView/view/content/left/shop_pic_hdzt01/shop_btn_gre_L/num');
        num.getComponent(cc.Label).string = `${data['price'][0]['num']}`;
    }

    OnKeyCodeBackPop() {
        if (this.btnAwaitTime > 0) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeWithAnimation();
    }

    private closeWithAnimation(): void {
        const targetY = this.node.y - cc.winSize.height;
        cc.tween(this.node)
            .to(0.2, { y: targetY }, { easing: 'sineIn' })
            .call(() => {
                UIManager.Instance.DestroyUIView(UIName.UIShop);
            })
            .start();
    }

    protected onDestroy(): void {
        cc.Tween.stopAllByTarget(this.node);
        this.unschedule(this.refreshTimeTip);
        this.unschedule(this.refreshLimitGift);
        super.onDestroy();
    }

    update(dt: number): void {
        this.btnAwaitTime -= dt;
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }

    diamondBuy(): void {
        this.isGift = false;
        const user: HLDDZ_USER & { diamondCount?: number } = PlayerManager.getInstance().HLDDZ_user;
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            shop_id: this.shopID,
            texts: ['', `${this.needCount}`, '', `${user.diamondCount}`],
            callBack: UIEventName.UIShopUI_buy,
        });
    }

    buyGo() {
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needCount) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needCount);
            return;
        }

        this.shopModel.netDiamondBuy(this.isGift ? 2 : 1, this.shopID);
    }
}
