import { quietLog } from "../../../platform/log";
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    UIEventName,
    NetRequestCode,
    BundleName,
    UIControllerName,
    TipText,
    Items,
    SoundID,
    UIName,
    PowerDiamondIDNum,
    SDKState,
    ModelName,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import type ShopData from '../../DataModel/ShopData';
import SDKAdapter from '../../SDKAdapter';
import type {
    shopItemRequest,
    itemsData,
    ShopBuyPowerRequest,
    ShopBuyResponse,
    uiCommonSkin,
    ErrorResponse,
    ShopOrderRequest,
    ShopOrderResponse,
} from '../../types';
import UIClickItemTipsUIctrl from '../Map/UIClickItemTipsUIctrl';

export default class UIShopPrefabUICtrl extends UIComponent {
    private player = PlayerManager.getInstance();
    private awaitTime = 0;
    netTime = 9999;
    private CoinPrefab!: cc.Node; //金币预制体
    private CoinItemsGroup!: cc.Node; //金币组
    private AdPrefab!: cc.Node; //广告预制体
    private AdItemsGroup!: cc.Node; //广告组
    private GiftPrefab!: cc.Node; //礼包预制体
    private GiftItemsGroup!: cc.Node; //礼包组
    private shopData: Record<number, shopItemRequest[]> = {};
    private shopAtlas!: cc.SpriteAtlas; //items图集
    private shopAtlasCoin!: cc.SpriteAtlas; //金币图集
    private GiftIconPrefab!: cc.Node; //礼包icon预制体
    // private GiftIconItemsGroup!: cc.Node; //礼包icon组

    private TbItems = JsonManager.getInstance().getItemsData(); //道具表
    private TbGloba = JsonManager.getInstance().getGlobalData(); //全局表
    private TbShop = JsonManager.getInstance().getShopData(); //全局表
    private thisNode!: cc.Node;
    private shopId = '';
    private isStageShop = false;
    private readonly casualGiftIconSpacing = 30;
    private adCoolTimeItems: Array<{ coolTime: cc.Node; button: cc.Node; buttonOff: cc.Node }> = [];
    private adCoolTimeBaseScales = new Map<cc.Node, number>();
    onLoad() {
        super.onLoad();

        // 商城会同时实例化普通/休闲两份内容。休闲内容可能在节点激活时才触发
        // onLoad，此时需要根据所在 ScrollView 恢复模式，避免覆盖外部预设的模式。
        const scrollViewNode = this.node.parent?.parent;
        if (scrollViewNode) {
            this.isStageShop = scrollViewNode.name === 'stageScrollView';
        }

        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.refreshShopModeNodes();
        util.Log('TbItems', this.TbItems);
        this.node.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
        this.getChildByUrl('bg/Ad').active = false;
    }

    async start() {
        this.addUIEventListener(UIEventName.UIShop_successBuy, this.successBuy, this);

        //初始设置体力
        this.CoinPrefab = this.getChildByUrl('bg/Coin/itemsGroup/item');
        this.CoinItemsGroup = this.getChildByUrl('bg/Coin/itemsGroup');
        this.AdPrefab = this.getChildByUrl('bg/Ad/itemsGroup/item');
        this.AdItemsGroup = this.getChildByUrl('bg/Ad/itemsGroup');
        this.GiftPrefab = this.getChildByUrl('bg/Gift/itemsGroup/item');
        this.GiftItemsGroup = this.getChildByUrl('bg/Gift/itemsGroup');
        this.GiftIconPrefab = this.getChildByUrl('bg/Gift/itemsGroup/item/iconItem/item');
        this.httpShop();
        this.adaptMain();
        this.schedule(this.refreshAdCoolTime, 1);
    }
    adaptMain(): void {
        util.Log(this.node.parent.parent.parent.name);
        const parentName = this.node.parent?.parent?.parent?.name;
        if (parentName === 'UIShopLayer') {
            this.getChildByUrl('bg').getComponent(cc.Layout).paddingBottom = 0;
        } else {
            this.getChildByUrl('bg').getComponent(cc.Layout).paddingBottom = 60;
        }
        const diffY = PlayerManager.getInstance().getDiffY();
        if (diffY > 0) {
            this.getChildByUrl('bg').getComponent(cc.Layout).paddingBottom = 130;
        }
    }

    onTouchStart() {
        this.emitUI(UIEventName.closeItemsTips);
    }

    private httpShop(forceRequest = false, onSuccess?: (data: Record<number, shopItemRequest>) => void) {
        const shopData = this.player.getShopData();
        if (!forceRequest && shopData) {
            void this._setShopShow(shopData).then(() => onSuccess?.(shopData));
            return;
        }
        HttpManager.Instance.request(
            { msgId: NetRequestCode.shopShow, param: {} },
            (data: Record<number, shopItemRequest>) => {
                void this._setShopShow(data, !onSuccess).then(() => onSuccess?.(data));
            },
            this._setShopShowFailed.bind(this),
        );
    }

    private async _setShopShow(data: Record<number, shopItemRequest>, sync = true) {
        this.shopAtlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            this.isStageShop ? 'pList/shopitem' : 'pList/tubiao',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopAtlasCoin = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'pList/jinbi',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (sync) {
            this.syncShopData(data);
        }
    }

    public syncShopData(data: Record<number, shopItemRequest>) {
        this.player.setShopData(data);
        this.shopData = {} as Record<number, shopItemRequest[]>;
        const coinItemsGroup = this.getChildByUrl('bg/Coin/itemsGroup');
        // 未激活的商店实例可能还没有执行 onLoad，等 start 初始化后再同步界面。
        if (coinItemsGroup) {
            coinItemsGroup.removeAllChildren();
        }
        for (const key in data) {
            // 获取当前项目的 cate 值作为键
            const cate = data[key]['cate'];

            // 如果结果对象中还没有这个键，则初始化一个空数组
            if (!this.shopData[cate]) {
                this.shopData[cate] = [] as shopItemRequest[];
            }

            // 将当前项目推入对应的数组
            this.shopData[cate].push(data[key]);
        }
        util.Log(this.shopData);

        if (this.shopAtlas && this.shopAtlasCoin) {
            this.refreshShopNodes();
        }
    }

    public setShopMode(isStageShop: boolean) {
        this.isStageShop = isStageShop;
        const coinTitle = this.getChildByUrl('bg/Coin/10');
        if (coinTitle) {
            this.refreshShopModeNodes();
        }
        if (!this.shopAtlas || !this.shopAtlasCoin) return;
        this.refreshShopNodes();
    }

    private refreshShopModeNodes() {
        const coinTitle = this.getChildByUrl('bg/Coin/10');
        if (!coinTitle) return;

        coinTitle.getChildByName('game').active = !this.isStageShop;
        coinTitle.getChildByName('stage').active = this.isStageShop;
    }

    private refreshShopNodes() {
        const coinCate = this.isStageShop ? 5 : 1;
        const adCate = this.isStageShop ? 7 : 2;
        const giftCate = this.isStageShop ? 6 : 3;

        this.getChildByUrl('bg/Coin').active = true;
        this.getChildByUrl('bg/Ad').active = !util.isAppPCGame();
        this.getChildByUrl('bg/Gift').active = true;
        this.setNodeCoin(this.shopData[coinCate]);
        this.setNodeAdPower(this.shopData[adCate]);
        this.setNodeGift(this.shopData[giftCate]);
    }

    private setNodeAdPower(data: shopItemRequest[]) {
        this.AdItemsGroup.removeAllChildren();
        this.adCoolTimeItems = [];
        this.adCoolTimeBaseScales.clear();
        let num = 0;
        if (data) {
            data.sort((a, b) => a['order'] - b['order']);
            data.forEach(element => {
                if (element['count'] < element['max']) {
                    num++;
                    const newNode = cc.instantiate(this.AdPrefab);
                    newNode.name = element['name'];
                    newNode.active = true;
                    newNode.getChildByName('descLabel').getComponent(cc.Label).string = element['desc'];
                    newNode
                        .getChildByName('dayValue')
                        .getComponent(cc.Label).string = `${element['count']}/${element['max']}`;
                    newNode.getChildByName('Button').on('click', this.coinClickAdPower, this);
                    newNode.getChildByName('ButtonOff').on('click', this.coinClickAdPower, this);
                    const gameReward = newNode.getChildByName('game');
                    const stageReward = newNode.getChildByName('stage');
                    gameReward.active = !this.isStageShop;
                    stageReward.active = this.isStageShop;
                    const rewardNode = this.isStageShop ? stageReward : gameReward;
                    rewardNode.name = this.isStageShop ? Items.Cake.toString() : Items.Coin.toString();
                    rewardNode.on('click', this.clickItemTips, this);
                    const button = newNode.getChildByName('Button');
                    const buttonOff = newNode.getChildByName('ButtonOff');
                    const coolTimeNode = newNode.getChildByName('coolTime');
                    if (coolTimeNode) {
                        this.adCoolTimeItems.push({ coolTime: coolTimeNode, button, buttonOff });
                        this.adCoolTimeBaseScales.set(coolTimeNode, coolTimeNode.scale);
                        coolTimeNode.off(cc.Node.EventType.TOUCH_START, this.onCoolTimeTouchStart, this);
                        coolTimeNode.off(cc.Node.EventType.TOUCH_END, this.onCoolTimeTouchEnd, this);
                        coolTimeNode.off(cc.Node.EventType.TOUCH_CANCEL, this.onCoolTimeTouchEnd, this);
                        coolTimeNode.on(cc.Node.EventType.TOUCH_START, this.onCoolTimeTouchStart, this);
                        coolTimeNode.on(cc.Node.EventType.TOUCH_END, this.onCoolTimeTouchEnd, this);
                        coolTimeNode.on(cc.Node.EventType.TOUCH_CANCEL, this.onCoolTimeTouchEnd, this);
                    }
                    const adNum = PlayerManager.getInstance().ad;
                    //置灰
                    if (adNum > this.TbGloba[0]['ad_max']) {
                        newNode.getChildByName('Button').active = false;
                        newNode.getChildByName('ButtonOff').active = true;
                        newNode.getChildByName('Button').getChildByName('12').active = false;
                    }
                    this.schedule(this.animSc, 2);
                    this.thisNode = newNode.getChildByName('Button').getChildByName('12');
                    newNode.getChildByName('ButtonOff').name =
                        `${element['shop_id']}-${JSON.stringify(element['price'])}-${JSON.stringify(element['show_reward'])}`;
                    newNode.getChildByName('Button').name =
                        `${element['shop_id']}-${JSON.stringify(element['price'])}-${JSON.stringify(element['show_reward'])}`;
                    this.AdItemsGroup.addChild(newNode);
                }
            });
        }
        this.refreshAdCoolTime();
        if (num === 0) {
            this.getChildByUrl('bg/Ad').active = false;
        }
    }

    private onCoolTimeTouchStart(event: cc.Event.EventTouch): void {
        const node = event.currentTarget as cc.Node;
        if (!node) return;
        const baseScale = this.adCoolTimeBaseScales.get(node) ?? node.scale;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.1, { scale: baseScale * 1.2 })
            .start();
    }

    private onCoolTimeTouchEnd(event: cc.Event.EventTouch): void {
        const node = event.currentTarget as cc.Node;
        if (!node) return;
        const adLimitReached = this.player.ad > this.TbGloba[0]['ad_max'];
        const remain = this.player.adCoolTime - this.getServerTime();
        if (!adLimitReached && remain > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text: `需要等待${Math.floor(remain / 60)}分${Math.ceil(remain % 60)}秒后才能继续看广告哦`,
            });
        }
        const baseScale = this.adCoolTimeBaseScales.get(node) ?? node.scale;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node).to(0.1, { scale: baseScale }).start();
    }

    animSc() {
        cc.tween(this.thisNode).to(0.1, { scaleY: 0.4 }).to(0.1, { scaleY: 1.4 }).to(0.2, { scaleY: 1 }).start();
    }
    /**
     * 看广告体力
     * @param node customEventData
     * shop_id-price-show_reward
     */
    private coinClickAdPower(node: { node: cc.Node }) {
        const shop_id = node.node.name.split('-')[0];
        const adNum = PlayerManager.getInstance().ad;
        if (adNum > this.TbGloba[0]['ad_max']) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        const coolTime = this.player.adCoolTime - this.getServerTime();
        if (coolTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text: `需要等待${Math.floor(coolTime / 60)}分${Math.ceil(coolTime % 60)}秒后才能继续看广告哦`,
            });
            return;
        }
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            util.Log(data);
            SoundManager.Instance.ResumeMusic();
            //1:成功
            if (1 === data) {
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                PlayerManager.getInstance().setAdAdd();

                (DataManager.getInstance().getModel(ModelName.ShopData) as ShopData).requestAdCooldown();
                this.shopHttpBuy(shop_id, 1);
                //需要增加发布事件
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
    }

    private getServerTime(): number {
        return this.player.getCurrentServerTime();
    }

    private refreshAdCoolTime() {
        const remain = this.player.adCoolTime - this.getServerTime();
        const adLimitReached = this.player.ad > this.TbGloba[0]['ad_max'];
        this.adCoolTimeItems.forEach(({ coolTime, button, buttonOff }) => {
            const showCoolTime = remain > 0 && !adLimitReached;
            coolTime.active = showCoolTime;
            button.active = !showCoolTime && !adLimitReached;
            buttonOff.active = !showCoolTime && adLimitReached;
            if (showCoolTime) {
                coolTime.getChildByName('num').getComponent(cc.Label).string = `${Math.floor(remain / 60)}:${Math.ceil(
                    remain % 60,
                )
                    .toString()
                    .padStart(2, '0')}`;
            }
        });
    }

    private setNodeCoin(data: shopItemRequest[]) {
        this.CoinItemsGroup.removeAllChildren();
        if (data) {
            data.sort((a, b) => a['order'] - b['order']);
            data.forEach(async element => {
                const newNode = cc.instantiate(this.CoinPrefab);
                newNode.name = element['name'];
                newNode.active = true;
                newNode.getChildByName('name').getChildByName('Label').getComponent(cc.Label).string = element['name'];
                if (element['desc']) {
                    newNode.getChildByName('desc').getChildByName('Label').getComponent(cc.Label).string =
                        element['desc'];
                } else {
                    newNode.getChildByName('desc').active = false;
                }
                const prefab1 = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    'Art/prefab/FX_jinbi1',
                    cc.Prefab,
                )) as cc.Prefab;
                if (!prefab1) return;
                const view1 = cc.instantiate(prefab1);
                const shopCfg = this.TbShop.find(v => v['id'] === element['shop_id']);
                if (!shopCfg) {
                    console.error(`Shop config not found for shop_id=${element['shop_id']}`);
                    return;
                }
                view1.getChildByName('jinbi01').getComponent(cc.Sprite).spriteFrame = this.shopAtlasCoin.getSpriteFrame(
                    `${shopCfg['packageImg']}`,
                );
                view1.getChildByName('saoguang copy').getComponent(cc.Mask).spriteFrame =
                    this.shopAtlasCoin.getSpriteFrame(`${shopCfg['packageImg']}`);
                view1.parent = newNode.getChildByName('Icon');

                if (this.isStageShop) {
                    const text: string = element['name'];
                    newNode.getChildByName('Label').getComponent(cc.Label).string = text;
                } else {
                    const text: string =
                        element['show_reward'][0]['num'] > 10000
                            ? `${element['show_reward'][0]['num'] / 10000}万金币`
                            : `${element['show_reward'][0]['num']}金币`;
                    newNode.getChildByName('Label').getComponent(cc.Label).string = text;
                }
                newNode.getChildByName('Button').getChildByName('Label').getComponent(cc.Label).string =
                    element['price'][0]['num'].toString();

                newNode.on('click', this.coinClickBuy, this);
                newNode.name = `${element['shop_id']}-${JSON.stringify(element['price'])}-${JSON.stringify(element['show_reward'])}`;
                const prefab = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    'Art/prefab/FX_ui_saoguang1',
                    cc.Prefab,
                )) as cc.Prefab;
                if (!prefab) return;
                const view = cc.instantiate(prefab);

                view.parent = newNode;
                this.CoinItemsGroup.addChild(newNode);
            });
        }
    }

    private setNodeGift(data: shopItemRequest[]) {
        this.GiftItemsGroup.removeAllChildren();
        if (data) {
            data.sort((a, b) => a['order'] - b['order']);
            data.forEach(async element => {
                const newNode = cc.instantiate(this.GiftPrefab);
                const iconItem = newNode.getChildByName('iconItem');
                iconItem.removeAllChildren();
                if (this.isStageShop) {
                    const iconLayout = iconItem.getComponent(cc.Layout);
                    if (iconLayout) {
                        iconLayout.spacingX = this.casualGiftIconSpacing;
                    }
                    const leftRewardSlot = newNode.getChildByName('Icon');
                    leftRewardSlot.y -= 30;
                }
                element['show_reward'].sort((a, b) => b['id'] - a['id']);
                element['show_reward'].forEach((v: itemsData, i: number) => {
                    if (v['id'] !== Items.Coin) {
                        const iconNode = cc.instantiate(this.GiftIconPrefab);
                        iconNode.active = true;
                        const item = this.TbItems.find(vv => vv['id'] === v['id']);
                        if (!item) {
                            console.error('Shop show_reward item config not found', {
                                shopId: element['shop_id'],
                                shopName: element['name'],
                                rewardId: v['id'],
                                rewardNum: v['num'],
                            });
                        } else if (!item['res']) {
                            console.error('Shop show_reward image resource is empty', {
                                shopId: element['shop_id'],
                                shopName: element['name'],
                                rewardId: v['id'],
                                rewardNum: v['num'],
                                item,
                            });
                        } else {
                            const spriteFrame = this.shopAtlas.getSpriteFrame(item['res']);
                            if (!spriteFrame) {
                                console.error('Shop show_reward spriteFrame not found', {
                                    shopId: element['shop_id'],
                                    shopName: element['name'],
                                    rewardId: v['id'],
                                    rewardNum: v['num'],
                                    resource: item['res'],
                                });
                            }
                            iconNode.getChildByName('Icon').getComponent(cc.Sprite).spriteFrame = spriteFrame;
                            iconNode.getChildByName('Icon').on('click', this.clickItemTips, this);
                            iconNode.getChildByName('Icon').on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this);
                            iconNode.zIndex = element['show_reward'].length - i;
                            iconNode.getChildByName('Icon').name = item['res'];
                            iconNode.getChildByName('bg').getChildByName('Label').getComponent(cc.Label).string =
                                v['id'] === Items.PowerM || v['id'] === Items.PowerH
                                    ? `${v['num']}${item['desc']}`
                                    : `x${v['num']}${item['desc']}`;
                        }
                        const rewardParent =
                            this.isStageShop && v['id'] === Items.CakeH ? newNode.getChildByName('Icon') : iconItem;
                        rewardParent.addChild(iconNode);
                    }
                });
                if (this.isStageShop) {
                    iconItem.getComponent(cc.Layout)?.updateLayout();
                }
                newNode.name = element['name'];
                newNode.active = true;
                newNode.getChildByName('name').getComponent(cc.Label).string = element['name'];
                if (this.isStageShop) {
                    // 休闲礼包没有金币奖励，不读取金币数据，也不显示金币区域。
                    const leftRewardSlot = newNode.getChildByName('Icon');
                    leftRewardSlot.active = true;
                    leftRewardSlot.getComponent(cc.Sprite).enabled = false;
                    leftRewardSlot.getComponent(cc.Button).enabled = false;
                    newNode.getChildByName('goldName').active = false;
                } else {
                    const coinReward = element['show_reward'].find(v => v['id'] === Items.Coin);
                    const prefab2 = (await ResManager.Instance.IE_GetAsset(
                        BundleName.BundleMain,
                        'Art/prefab/FX_tongyong_gang',
                        cc.Prefab,
                    )) as cc.Prefab;
                    if (!prefab2) return;
                    const view2 = cc.instantiate(prefab2);
                    view2.scale = 0.5;
                    view2.parent = newNode.getChildByName('Icon');
                    const prefab1 = (await ResManager.Instance.IE_GetAsset(
                        BundleName.BundleMain,
                        'Art/prefab/FX_jinbi1',
                        cc.Prefab,
                    )) as cc.Prefab;
                    if (!prefab1) return;
                    const view1 = cc.instantiate(prefab1);
                    const shopCfg = this.TbShop.find(v => v['id'] === element['shop_id']);
                    if (!shopCfg) {
                        console.error(`Shop config not found for shop_id=${element['shop_id']}`);
                        return;
                    }
                    view1.getChildByName('jinbi01').getComponent(cc.Sprite).spriteFrame =
                        this.shopAtlasCoin.getSpriteFrame(`${shopCfg['packageImg']}`);
                    view1.getChildByName('saoguang copy').getComponent(cc.Mask).spriteFrame =
                        this.shopAtlasCoin.getSpriteFrame(`${shopCfg['packageImg']}`);
                    view1.parent = newNode.getChildByName('Icon');
                    newNode.getChildByName('Icon').on('click', this.clickItemTips, this);
                    newNode.getChildByName('Icon').name = '10007';
                    newNode.getChildByName('goldName').getComponent(cc.Label).string = coinReward
                        ? `x${coinReward['num'].toString()}`
                        : '0';
                }
                newNode.getChildByName('Label').getComponent(cc.Label).string = element['desc'];
                if (element['count'] >= element['max']) {
                    newNode
                        .getChildByName('ButtonOff')
                        .getChildByName('Label')
                        .getComponent(cc.Label).string = `x${element['price'][0]['num'].toString()}`;
                    newNode.getChildByName('ButtonOff').on('click', this.coinClickBuy, this);
                    newNode.getChildByName('Button').active = false;
                    newNode.getChildByName('ButtonOff').active = true;
                    newNode.getChildByName('ButtonOff').name =
                        `${element['shop_id']}-${JSON.stringify(element['price'])}-${JSON.stringify(element['show_reward'])}`;
                } else {
                    newNode.getChildByName('Button').active = true;
                    newNode.getChildByName('ButtonOff').active = false;
                    newNode.getChildByName('Button').on('click', this.coinClickBuy, this);
                    newNode
                        .getChildByName('Button')
                        .getChildByName('Label')
                        .getComponent(cc.Label).string = `x${element['price'][0]['num'].toString()}`;
                    newNode.getChildByName('Button').name =
                        `${element['shop_id']}-${JSON.stringify(element['price'])}-${JSON.stringify(element['show_reward'])}`;
                    const prefab = (await ResManager.Instance.IE_GetAsset(
                        BundleName.BundleMain,
                        'Art/prefab/FX_ui_saoguang1',
                        cc.Prefab,
                    )) as cc.Prefab;
                    if (!prefab) return;
                    const view = cc.instantiate(prefab);
                    view.setPosition(230.453, -96.899, 0);
                    view.parent = newNode;
                }

                this.GiftItemsGroup.addChild(newNode);
            });
            this.scheduleOnce(() => {
                this.getChildByUrl('bg').active = true;
            }, 0);
        }
    }

    private async clickItemTips(node: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        let view = UIManager.Instance.isUiMapHas(UIName.UIclickItemTips);
        if (view) {
            view.getComponent(UIClickItemTipsUIctrl).initData(node.node);
        } else {
            view = await UIManager.Instance.IE_ShowUIView(UIName.UIclickItemTips);
            if (!view) return;
            view.addComponent(UIClickItemTipsUIctrl).initData(node.node);
        }
    }

    /**
     * 点击购买金币
     * @param node customEventData
     * shop_id-price-show_reward
     */
    private coinClickBuy(node: { node: cc.Node }) {
        if (this.awaitTime > 0) {
            return;
        }
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
            util.Log(node);
            const shop_id = Number(node.node.name.split('-')[0]);
            const name = this.player.getShopData()[shop_id]['name'];
            const price = JSON.parse(node.node.name.split('-')[1]);
            const show_reward = JSON.parse(node.node.name.split('-')[2]);
            let isBuy = true; //是否可以购买
            util.Log(shop_id, price, show_reward);
            if (this.player.getShopData()[shop_id]['count'] >= this.player.getShopData()[shop_id]['max']) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '每日限购一次，请明天再来' });
                return;
            }

            price.some((v: itemsData) => {
                const myItemN = this.player.HLDDZ_user.diamondCount;
                if (myItemN < v['num']) {
                    isBuy = false; //测试为true 上线为false
                    return true;
                }
            });
            if (isBuy) {
                const data = {
                    type: 2,
                    shop_id,
                    texts: ['', price[0]['num'], name, this.player.HLDDZ_user.diamondCount],
                    callBack: UIEventName.UIShop_successBuy,
                };
                this.uiCommonSkin(data);
            } else {
                if (PlayerManager.getInstance().canBuyDiamond === 0) {
                    //不可充值
                    this.emitUI(UIControllerName.UIController_UIDiamondTip);
                } else {
                    this.emitUI(UIControllerName.UIController_UIDiamondBuy, price[0]['num']);
                }
            }
        });
    }

    private shopHttpBuy(shop_id: string, num: number) {
        this.shopId = shop_id;
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            {
                msgId: NetRequestCode.shopBuy,
                param: { 'id': Number(shop_id), 'num': num },
            },
            this._onShopBuySuccess.bind(this),
            this._setShopBuyFailed.bind(this),
        );
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        console.warn('_onShopBuySuccess', data);
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);

        if (data['id'] && data['count']) {
            this.player.setShopDataIdCount(data['id'].toString(), data['count']);
            if (data['id'] === 10009 && data['count'] >= 3) {
                this.emitUI(UIEventName.removeShopHot);
            }
        }
        if (data['left']) {
            console.warn('diamondCount=', data['left']);
            this.player.HLDDZ_user.diamondCount = data['left'];
            GameManager.getInstance().diamondCount = this.player.HLDDZ_user.diamondCount;
        } else {
            SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (data: number) => {
                quietLog('HLDDZ_getPlayerProfile state=', data);
                GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
            });
        }
        this.httpShop(true, data => this.emitUI(UIEventName.UIShop_setMenu, data));
        const name: string = this.player.getShopData()[Number(this.shopId)]['name'];
        const price: number = this.player.getShopData()[Number(this.shopId)]['show_reward'][0]['num'];
        if (this.shopId === '10009') {
            this.emitUI(UIControllerName.UIController_UIShopRewardGold, `${price}`);
        } else {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 1, texts: ['', `恭喜获得${name}`] });
        }

        this.emitUI(UIEventName.UIShop_setMenu);
        this.emitUI(UIEventName.UIMain_setMenu);
        this.emitUI(UIEventName.UIShopLayer_setMenu);
        this.emitUI(UIEventName.RefreshGold);
    }

    private uiCommonSkin(data: uiCommonSkin) {
        this.emitUI(UIControllerName.UIController_uiCommonSkin, data);
    }

    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        UIManager.Instance.DestroyUIView(UIName.UIShopPrefab);
        UIManager.Instance.DestroyUIView(UIName.UIShopLayer);
        UIManager.Instance.DestroyUIView(UIName.UIShop);
    }

    private _setShopBuyFailed(response: ErrorResponse) {
        util.Log('_setPowerFailed', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    private successBuy(shop_id: number) {
        // 两个模式各自有一份商店节点，只有当前显示的节点处理购买回调。
        if (!this.node.activeInHierarchy) return;

        if (this.player.costDiamondType === 1) {
            this.shopId = shop_id.toString();
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                {
                    msgId: NetRequestCode.costdiamond,
                    param: { 'id': shop_id, 'type': 1 },
                },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this._onShopBuySuccess(data);
                    GameManager.getInstance().report.diamond +=
                        PowerDiamondIDNum[shop_id as keyof typeof PowerDiamondIDNum];
                },
                err => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this._setShopBuyFailed(err);
                },
            );
            this.awaitTime = 2.0;
            return;
        }
        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            {
                msgId: NetRequestCode.ordertoken,
                param: { 'id': Number(shop_id), 'cate': 1 },
            },
            ShopOrderData => {
                util.Log(this.player.HLDDZ_user.diamondCount);
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                this.netTime = 4;
                //const price: number = this.player.getShopData()[shop_id]["price"][0]["num"];
                SDKAdapter.getInstance().HLDDZ_payDiamond(shop_id, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    this.netTime = 9999;
                    if (1 === data) {
                        util.Log('购买成功', shop_id);
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[shop_id as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        util.Log(this.player.HLDDZ_user.diamondCount);
                        this.shopHttpBuy(shop_id.toString(), 1);
                        this.emitUI(UIEventName.UIMain_setMenu);
                        this.awaitTime = 2.0;
                    } else if (data < 0) {
                        if (-1 === data || -100016 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                        } else {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                        }
                    }
                    this.awaitTime = 2.0;
                });
            },
            this._setShopBuyFailed.bind(this),
        );
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIShopPrefab);
        UIManager.Instance.DestroyUIView(UIName.UIShopLayer);
        UIManager.Instance.DestroyUIView(UIName.UIShop);
        this.removeUIEventListener(UIEventName.UIShop_successBuy, this.successBuy, this);
    }

    update(dt: number) {
        super.update(dt);

        this.awaitTime -= dt;
        this.netTime -= dt;
        if (this.netTime < 0) {
            this.netTime = 9999;
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }
}
