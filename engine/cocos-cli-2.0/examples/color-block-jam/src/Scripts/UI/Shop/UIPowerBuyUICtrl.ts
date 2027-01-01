import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    UIEventName,
    UIControllerName,
    NetRequestCode,
    PowerDiamondIDNum,
    SDKState,
    TipText,
    SoundID,
    UIName,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type {
    itemsData,
    ShopBuyPowerRequest,
    ShopOrderRequest,
    ShopOrderResponse,
    ShopBuyResponse,
    ErrorResponse,
} from '../../types';

export default class UIPowerBuyUICtrl extends UIPop {
    private shopId = 10005009;
    private player = PlayerManager.getInstance();
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIpowerBuy);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.AddButtonListener('bg/cancleBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/useBtn', this.onBuyClick, this);
        this.addUIEventListener(UIEventName.UIShop_successBuy2, this.successBuy, this);
    }

    /**
     * 点击购买金币
     * @param node customEventData
     * shop_id-price-show_reward
     */
    private onBuyClick() {
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
            const shop_id = this.shopId;
            const name = this.player.getShopData()[shop_id]['name'];
            const price = this.player.getShopData()[shop_id]['price'];
            const show_reward = this.player.getShopData()[shop_id]['show_reward'];
            let isBuy = true; //是否可以购买
            util.Log(shop_id, price, show_reward);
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
                    callBack: UIEventName.UIShop_successBuy2,
                };
                this.emitUI(UIControllerName.UIController_uiCommonSkin, data);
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

    private successBuy(shop_id: number) {
        if (this.player.costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                {
                    msgId: NetRequestCode.costdiamond,
                    param: { 'id': shop_id, 'type': 1 },
                },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    GameManager.getInstance().report.diamond +=
                        PowerDiamondIDNum[shop_id as keyof typeof PowerDiamondIDNum];
                    this._onShopBuySuccess(data);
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
                        util.Log(this.player.HLDDZ_user.diamondCount);
                        this.shopHttpBuy(shop_id.toString(), 1);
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

    private shopHttpBuy(shop_id: string, num: number) {
        this.shopId = Number(shop_id);
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            {
                msgId: NetRequestCode.shopBuy,
                param: { 'id': Number(shop_id), 'num': num },
            },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        if (data['id'] && data['count']) {
            this.player.setShopDataIdCount(data['id'].toString(), data['count']);
        }
        if (data['left']) {
            console.warn('diamondCount=', data['left']);
            this.player.HLDDZ_user.diamondCount = data['left'];
            GameManager.getInstance().diamondCount = this.player.HLDDZ_user.diamondCount;
        }
        this.emitUI(UIEventName.UIPowerTip__setPowerSuccess, 'close');
        this.onCloseClick();
    }

    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    uiCommonSkin() {
        throw new Error('Method not implemented.');
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
        this.removeUIEventListener(UIEventName.UIShop_successBuy2, this.successBuy, this);
    }
}
