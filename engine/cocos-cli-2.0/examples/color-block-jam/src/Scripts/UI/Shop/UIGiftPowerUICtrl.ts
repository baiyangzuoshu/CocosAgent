import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    PowerDiamondID,
    SoundID,
    UIName,
    UIControllerName,
    SDKState,
    NetRequestCode,
    PowerDiamondIDNum,
    TipText,
    GuideType,
    UIEventName,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import SDKAdapter from '../../SDKAdapter';
import type {
    ShopBuyPowerRequest,
    ShopOrderRequest,
    ShopOrderResponse,
    ShopBuyResponse,
    ErrorResponse,
    ShopItem,
    chaGuild,
} from '../../types';

export default class UIGiftPowerUICtrl extends UIPop {
    private type = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGiftPower);
        this.AddButtonListener('bg1/useBtn', this.onuse1BtnClick, this);
        this.AddButtonListener('bg2/bg1/useBtn', this.onuse2BtnClick, this);
        this.AddButtonListener('bg2/bg2/useBtn', this.onuse2BtnClick, this);
        this.AddButtonListener('bg2/bg3/useBtn', this.onuse2BtnClick, this);
        this.AddButtonListener('bg2/bg4/useBtn', this.onuse2BtnClick, this);

        this.AddButtonListener('bg1/closeBtn', this.onskipBtnClick, this);
        this.AddButtonListener('bg2/bg1/closeBtn', this.onskipBtnClick, this);
        this.AddButtonListener('bg2/bg2/closeBtn', this.onskipBtnClick, this);
        this.AddButtonListener('bg2/bg3/closeBtn', this.onskipBtnClick, this);
        this.AddButtonListener('bg2/bg4/closeBtn', this.onskipBtnClick, this);
    }

    initData(type: number) {
        this.type = type;
        this.getChildByUrl('bg1').active = type === 0 || type === 1 || type === -1;
        this.getChildByUrl('bg2').active = type > 1;
        this.getChildByUrl('bg1/tip1').active = type === 0;
        this.getChildByUrl('bg1/tip2').active = type === 1 || type === -1;
        this.getChildByUrl('bg2/bg1').active = type === 2;
        this.getChildByUrl('bg2/bg2').active = type === 3;
        this.getChildByUrl('bg2/bg3').active = type === 4;
        this.getChildByUrl('bg2/bg4').active = type === 5;

        if (type >= 2) {
            const shopID = PowerDiamondID[this.type - 2];
            const shopItem2 = PlayerManager.getInstance().getShopDataItem(shopID);
            if (!shopItem2) {
                util.Log('shopItem2 not found:', shopID);
                return;
            }
            util.Log(shopItem2);
            const tip = this.getChildByUrl(`bg2/bg${type - 1}/tip/tip1`);
            tip.getComponent(cc.Label).string = shopItem2['name'];
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    onuse2BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const shopID = PowerDiamondID[this.type - 2];
        const shopItem2 = PlayerManager.getInstance().getShopDataItem(shopID);
        const diamondCount2 = shopItem2?.['price'][0]['num'] || 0;
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < diamondCount2) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, diamondCount2);
            return;
        }

        GameManager.getInstance().sdkState = SDKState.Diamond;
        if (PlayerManager.getInstance().costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                { msgId: NetRequestCode.costdiamond, param: { 'id': shopID, 'type': 1 } },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[shopID as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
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
            { msgId: NetRequestCode.ordertoken, param: { 'id': shopID, 'cate': 1 } },
            ShopOrderData => {
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                SDKAdapter.getInstance().HLDDZ_payDiamond(shopID, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    if (1 === data) {
                        util.Log('购买成功', shopID);
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[shopID as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;

                        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
                            { msgId: NetRequestCode.shopBuy, param: { 'id': shopID, 'num': 1 } },
                            this._onShopBuySuccess.bind(this),
                            this._setShopShowFailed.bind(this),
                        );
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

    onuse1BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const shopID = this.type === 0 ? 10026 : this.type === 1 ? 10027 : 10028;
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': shopID, 'num': 1 } },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }

    private _setShopShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
        if (this.type >= 2) {
            this.closeSelf();
            return;
        }
        const id = this.type === 0 ? GuideType.FirstPower : GuideType.FirstDayPower;
        PlayerManager.getInstance().guideIDs.set(id, 1);
        this.closeSelf();
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }

        if (data['guide6']) {
            PlayerManager.getInstance().guideIDs.set(GuideType.FirstPower, data['guide6']);
        }
        if (data['guide7']) {
            PlayerManager.getInstance().guideIDs.set(GuideType.FirstDayPower, data['guide7']);
        }

        if (this.type >= 2) {
            this.closeSelf();
            return;
        }
        const id = this.type === 0 ? GuideType.FirstPower : GuideType.FirstDayPower;
        PlayerManager.getInstance().guideIDs.set(id, 1);
        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': id, 'value': 1 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    _onChaGuildSuccess(res: ShopItem) {
        util.Log('_onChaGuildSuccess', res);
        this.emitUI(UIEventName.UIMain_setPower);
        this.emitUI(UIEventName.UIMain_setMenu);
        this.closeSelf();
    }

    //失败
    _setPlayFailed(response: ErrorResponse) {
        util.Log('_setPlayFailed', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
        const id = this.type === 0 ? GuideType.FirstPower : GuideType.FirstDayPower;
        PlayerManager.getInstance().guideIDs.set(id, 1);
        this.closeSelf();
    }
}
