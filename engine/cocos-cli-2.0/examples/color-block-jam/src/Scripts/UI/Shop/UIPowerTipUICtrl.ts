import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    PowerDiamondID,
    UIEventName,
    NetRequestCode,
    Items,
    SoundID,
    UIControllerName,
    GameState,
    UIName,
    TipText,
    PowerDiamondIDNum,
    SDKState,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type {
    shopItemRequest,
    ErrorResponse,
    ShopBuyPowerRequest,
    ShopBuyResponse,
    ShopBuyRequest,
    ShopOrderRequest,
    ShopOrderResponse,
} from '../../types';

export default class UIPowerTipUICtrl extends UIPop {
    private player = PlayerManager.getInstance();

    private globalData = JsonManager.getInstance().getGlobalData(); //全局表
    private shop: Record<number, shopItemRequest> | undefined;

    private isClose = 0; //0:未关闭 1：关闭并显示。2关闭不显示

    private difftime!: number;
    private diffDays!: number;
    private powerTime!: number;
    private countDownLable!: cc.Label;
    private shopPower!: shopItemRequest | undefined;

    private shopPowerId = 10013; //金币购买体力

    private shopId = 0;
    private thisNode?: cc.Node;
    private fromData = '';
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIPowerTip);
        this.getChildByUrl('bg').on(cc.Node.EventType.TOUCH_START, this.onClickTipsFale, this);
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_START, this.onClickTipsFale, this);
        this.getChildByUrl('giftNode').on(cc.Node.EventType.TOUCH_START, this.onClickTipsFale, this);
    }

    protected adaptPC() {
        this.getChildByUrl('bg/leftBtn').active = false;
        this.getChildByUrl('bg/rightBtn').setPosition(cc.v2(0, -205));
        this.getChildByUrl('bg/rightBtn2').setPosition(cc.v2(0, -205));
        this.node.scale = 1.15;
    }

    initData(type: number, fromData: string) {
        this.shopId = PowerDiamondID[type];
        this.fromData = fromData;
        this.AddButtonListener('bg/leftBtn', this.onLookClick, this);
        this.AddButtonListener('bg/rightBtn', this.onBuyClick, this);
        this.AddButtonListener('bg/rightBtn2', this.onBuyClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/main/btnTips', this.clickPowerTipBtn, this); //TIP体力
        this.addUIEventListener(UIEventName.UIPowerTip_buyPower, this.skinCallBack, this);
        this.addUIEventListener(UIEventName.UIPowerTip__setPowerSuccess, this.setHTTPPower, this);
        this.addUIEventListener(UIEventName.UIShop_successBuy, this.successBuy, this);
        this.thisNode = this.getChildByUrl(`giftNode/${type}`);
        this.httpShop();
        this.setHTTPPower();
    }

    private httpShop() {
        const shopData = this.player.getShopData();
        if (shopData) {
            this._setShopShow(shopData);
        } else {
            HttpManager.Instance.request(
                { msgId: NetRequestCode.shopShow, param: {} },
                this._setShopShow.bind(this),
                this._setShopShowFailed.bind(this),
            );
        }
    }
    private _setShopShow(data: Record<number, shopItemRequest>) {
        this.getChildByUrl('bg/rightBtn/gold/num').getComponent(cc.Label).string =
            data[this.shopPowerId]['price'][0]['num'].toString();
        this.shop = data;
        this.player.setShopData(data);
        const myPower = PlayerManager.getInstance().getItemNum(Items.Power);
        const myPower2 = PlayerManager.getInstance().item;
        this.getChildByUrl('bg/rightBtn2/gold/num').getComponent(cc.Label).string =
            data[this.shopPowerId]['price'][0]['num'].toString();
        if (myPower + myPower2 >= 5) {
            this.getChildByUrl('bg/rightBtn').active = false;
            this.getChildByUrl('bg/rightBtn2').active = true;
        } else {
            this.getChildByUrl('bg/rightBtn').active = true;
            this.getChildByUrl('bg/rightBtn2').active = false;
        }
        if (this.thisNode) {
            this.thisNode.active = true;
            this.thisNode.getChildByName('title').getChildByName('New Label').getComponent(cc.Label).string =
                data[this.shopId]['name'];
            this.thisNode.getChildByName('Label').getComponent(cc.Label).string = data[this.shopId]['desc'];
            this.thisNode
                .getChildByName('rightBtn')
                .getChildByName('gold')
                .getChildByName('num')
                .getComponent(cc.Label).string = data[this.shopId]['price'][0]['num'].toString();
            this.thisNode.getChildByName('rightBtn').on('click', this.giftClickBuy, this);
        }
        const power2 = PlayerManager.getInstance().item;
        let text;
        if (power2) {
            text = `有${power2}点限时体力即将零点失效`;
        } else {
            text = `每半小时自动恢复一点体力`;
        }
        this.getChildByUrl('bg/main/btnTips/bg/text').getComponent(cc.Label).string = text;
    }

    clickPowerTipBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        this.getChildByUrl('bg/main/btnTips/bg').active = true;
    }

    onClickTipsFale() {
        this.getChildByUrl('bg/main/btnTips/bg').active = false;
    }

    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    //获取体力 //等接口 NetRequestCode.MapPlayReward
    setHTTPPower(data?: ShopBuyPowerRequest | string) {
        if (data === 'close') {
            this.isClose = 1;
        }
        if (data && typeof data !== 'string' && data['id'] && data['count']) {
            this.player.setShopDataIdCount(data['id'].toString(), data['count']);
        }
        util.Log(this.player.getShopData());
        HttpManager.Instance.request(
            { msgId: NetRequestCode.SetPower, param: {} },
            this._setPowerSuccess.bind(this),
            this._setPowerFailed.bind(this),
        );
    }

    /**
     * 设置体力倒计时和体力值
     * @param data //服务器返回参数
     */
    _setPowerSuccess(data: { power_time: number; items: { id: number; num: number }[] }) {
        PlayerManager.getInstance().setPowerTime(data['power_time']);
        this.emitUI(UIEventName.UIMain_setPower);

        if (this.isClose > 0) {
            if (this.isClose === 1) {
                this.emitUI(UIControllerName.UIController_uiShareReward, { 'add': 1, 'fromData': this.fromData });
            }

            if (this.fromData !== 'inGame' && GameManager.getInstance().state !== GameState.Win) {
                GameManager.getInstance().state = GameState.Start;
            }

            this.closeSelf();
            return;
        }
        const myPower = PlayerManager.getInstance().getItemNum(Items.Power);
        const myPower2 = PlayerManager.getInstance().item;
        this.getChildByUrl('bg/main/7/Label').getComponent(cc.Label).string = (5 - myPower - myPower2).toString();
        this.getChildByUrl('bg/main/tipT').getComponent(cc.Label).string =
            `金币补满 立即获得体力x${5 - myPower - myPower2}`;
        const on_hook_max = this.globalData[0]['on_hook_max']; //this.globalData[0].on_hook_max;
        const power = this.player.getItemNum(Items.Power) || 0;
        this.powerTime = this.player.getPowerTime() === 0 ? 0 : this.player.getPowerTime();
        this.countDownLable = this.getChildByUrl('bg/main/tip/bg/countDown').getComponent(cc.Label);
        if (power >= on_hook_max) {
            this.countDownLable.node.active = false;
        } else {
            const serverTime = this.player.getServerTime();
            this.difftime = this.player.getDiffTime();
            this.diffDays = this.powerTime - serverTime - 1;
            if (power >= on_hook_max) {
                this.countDownLable.node.active = false;
            } else {
                this.countDownLable.node.active = true;
                const serverTime = this.player.getServerTime();
                this.difftime = this.player.getDiffTime();
                this.diffDays = this.powerTime - serverTime - 1;
                if (0 === this.player.getPowerTime()) {
                    return;
                }

                if (typeof this.diffDays === 'number' && this.diffDays > 0) {
                    this.unschedule(this.countdownInterval);
                    this.countDownLable.string = util.timestampToDateTime(this.diffDays);
                    this.schedule(this.countdownInterval, 1);
                } else {
                    this.countDownLable.node.active = false;
                    this.scheduleOnce(() => {
                        this.setHTTPPower();
                    }, 1);
                }
            }
        }
    }
    private countdownInterval() {
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.diffDays = this.powerTime - currentTime;
            this.countDownLable.string = util.timestampToDateTime(this.diffDays);
        } else {
            this.unschedule(this.countdownInterval);
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }
    //设置体力失败
    _setPowerFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    onLookClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().getShopData()['10014']['count'];
        const adMax = PlayerManager.getInstance().getShopData()['10014']['max'];
        const adMax2 = this.globalData[0]['ad_max'];
        const adNum2 = PlayerManager.getInstance()['ad'];
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum >= adMax || adNum2 >= adMax2 || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiPowerBuy);
            return;
        }

        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            util.Log(data);
            SoundManager.Instance.ResumeMusic();
            //1:成功
            if (1 === data) {
                this.isClose = 1;
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                PlayerManager.getInstance().setAdAdd();
                HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
                    {
                        msgId: NetRequestCode.shopBuy,
                        param: { 'id': 10014, 'num': 1 },
                    },
                    this.setHTTPPower.bind(this),
                    this._setPowerFailed.bind(this),
                );
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
        //后续
    }
    onBuyClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const myPower = PlayerManager.getInstance().getItemNum(Items.Power);
        const myPower2 = PlayerManager.getInstance().item;
        if (myPower + myPower2 >= 5) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '当前体力已满~' });
            return;
        }
        this.shopPower = this.shop?.[this.shopPowerId];
        if (!this.shopPower) {
            util.Log('未找到体力商品配置');
            return;
        }
        let isBuy = true; //是否可以购买
        let myItemN;
        this.shopPower['price'].some(v => {
            myItemN = this.player.getItemNum(v.id);

            if (myItemN < v['num']) {
                isBuy = false; //测试为true 上线为false
                return true;
            }
        });
        if (isBuy) {
            const data = {
                shop_id: this.shopPowerId,
                type: 2,
                texts: ['', this.shopPower['price'][0]['num'], `体力x${5 - (myPower + myPower2)}`, myItemN],
                callBack: UIEventName.UIPowerTip_buyPower,
            };
            this.emitUI(UIControllerName.UIController_uiCommonSkin, data);
        } else {
            this.emitUI(UIControllerName.UIController_uiNotCoinTip);
        }
    }
    //购买礼包
    giftClickBuy() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const itemData = this.shop?.[this.shopId];
        if (!itemData) {
            util.Log('未找到商品配置');
            return;
        }
        let isBuy = true; //是否可以购买
        let myItemN;
        itemData['price'].some(v => {
            myItemN = this.player.HLDDZ_user.diamondCount;

            if (myItemN < v['num']) {
                isBuy = false; //测试为true 上线为false
                return true;
            }
        });
        if (isBuy) {
            const data = {
                shop_id: this.shopId,
                type: 2,
                texts: ['', itemData['price'][0]['num'], itemData['name'], myItemN],
                callBack: UIEventName.UIShop_successBuy,
            };
            this.emitUI(UIControllerName.UIController_uiCommonSkin, data);
        } else {
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, itemData['price'][0]['num']);
        }
    }

    private skinCallBack(data: number) {
        this.isClose = 2;
        HttpManager.Instance.request<ShopBuyRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': data, 'num': 1 } },
            this._onShopBuySuccess.bind(this),
            this._setPowerFailed.bind(this),
        );
    }
    private _onShopBuySuccess(data?: ShopBuyRequest) {
        util.Log('_onShopBuySuccess', data);
        if (data && data['id'] && data['count']) {
            this.player.setShopDataIdCount(data['id'].toString(), data['count']);
        }
        if (data && data['left']) {
            console.warn('diamondCount=', data['left']);
            this.player.HLDDZ_user.diamondCount = data['left'];
            GameManager.getInstance().diamondCount = this.player.HLDDZ_user.diamondCount;
        }
        this.setHTTPPower();
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        this.emitUI(UIControllerName.UIController_uiCommon, {
            type: 1,
            texts: ['', `购买成功`],
            fromData: this.fromData,
        });
        this.emitUI(UIEventName.UIMain_setMenu);
    }

    private successBuy(shop_id: number) {
        if (this.player.costDiamondType === 1) {
            this.isClose = 2;
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyRequest, { id: number; type: number }>(
                {
                    msgId: NetRequestCode.costdiamond,
                    param: { 'id': shop_id, 'type': 1 },
                },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[shop_id as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = this.player.HLDDZ_user.diamondCount;
                        this._onShopBuySuccess(data);
                    });
                },
                err => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this._setShopShowFailed(err);
                },
            );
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
                //const price: number = this.player.getShopData()[shop_id]["price"][0]["num"];
                SDKAdapter.getInstance().HLDDZ_payDiamond(shop_id, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    if (1 === data) {
                        util.Log('购买成功', shop_id);
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[shop_id as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        this.skinCallBack(shop_id);
                    } else if (data < 0) {
                        if (-1 === data || -100016 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                        } else {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                        }
                    }
                });
            },
            this._setShopShowFailed.bind(this),
        );
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.fromData === 'inGame') {
            this.emitUI(UIEventName.UIGame_exit);
        } else if (GameManager.getInstance().state !== GameState.Win) {
            GameManager.getInstance().state = GameState.Start;
        }

        this.removeUIEventListener(UIEventName.UIPowerTip_buyPower, this.skinCallBack, this);
        this.removeUIEventListener(UIEventName.UIPowerTip__setPowerSuccess, this.setHTTPPower, this);
        this.removeUIEventListener(UIEventName.UIShop_successBuy, this.successBuy, this);

        this.closeSelf();
    }
}
