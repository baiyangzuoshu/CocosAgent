import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    SoundID,
    Items,
    UIControllerName,
    NetRequestCode,
    UIName,
    UIEventName,
    SDKState,
    TipText,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { ShopBuyPowerRequest, ShopBuyResponse, ErrorResponse } from '../../types';

export default class UIGameBagBuyUICtrl extends UIPop {
    private shopID = 0;
    private curTime = 1;
    private curPrice = 0;
    private adID = 0;
    private TbGloba = JsonManager.getInstance().getGlobalData(); //全局表
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameBagBuy);
        this.AddButtonListener('bg/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/ad/buyBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/ad/adBtn', this.onADClick, this);
        this.AddButtonListener('bg/closeBtn', this.oncloseBtnClick, this);
        this.AddDelayButtonListener('bg/subBtn', this.onsubBtnClick, this);
        this.AddDelayButtonListener('bg/addBtn', this.onaddBtnClick, this);
    }
    protected adaptPC() {
        this.node.scale = 1.15;
    }

    onsubBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.curTime <= 1) return;
        this.curTime--;
        this.getChildByUrl('bg/62/num').getComponent(cc.Label).string = `${this.curTime}`;
        const count = this.curTime * this.curPrice;
        this.refreshUI();
        this.getChildByUrl('bg/gold/num').getComponent(cc.Label).string = `x${count.toString()}`;
        this.getChildByUrl('bg/ad/buyBtn/gold/num').getComponent(cc.Label).string = `x${this.curPrice.toString()}`;
    }

    onaddBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.curTime++;
        this.getChildByUrl('bg/62/num').getComponent(cc.Label).string = `${this.curTime}`;

        const count = this.curTime * this.curPrice;
        this.refreshUI();
        this.getChildByUrl('bg/gold/num').getComponent(cc.Label).string = `x${count.toString()}`;
        this.getChildByUrl('bg/ad/buyBtn/gold/num').getComponent(cc.Label).string = `x${this.curPrice.toString()}`;
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        if (curGold < this.curTime * this.curPrice) {
            this.emitUI(UIControllerName.UIController_uiShopLayer);
            return;
        }

        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': this.shopID, 'num': this.curTime } },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }

    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    initData(data: { itemType: number }) {
        if (Items.OutRocket === data.itemType) {
            this.shopID = 10020;
            this.adID = 10031;
            const shopData = PlayerManager.getInstance().getShopDataItem(this.shopID);
            if (!shopData) {
                util.Log('shopData is null');
                return;
            }
            this.curPrice = shopData['price'][0]['num'];
            this.getChildByUrl('bg/time').active = false;
            this.getChildByUrl('bg/rocket').active = true;
        } else if (Items.Clock === data.itemType) {
            this.shopID = 10019;
            this.adID = 10030;
            const shopData = PlayerManager.getInstance().getShopDataItem(this.shopID);
            if (!shopData) {
                util.Log('shopData is null');
                return;
            }
            this.curPrice = shopData['price'][0]['num'];

            this.getChildByUrl('bg/time').active = true;
            this.getChildByUrl('bg/rocket').active = false;
        }

        this.refreshUI();

        this.getChildByUrl('bg/gold/num').getComponent(cc.Label).string = `x${this.curPrice.toString()}`;
        this.getChildByUrl('bg/ad/buyBtn/gold/num').getComponent(cc.Label).string = `x${this.curPrice.toString()}`;
    }

    refreshUI() {
        let isShowAd = !SDKAdapter.getInstance().isAppGame();
        const adNum = PlayerManager.getInstance().ad;
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum > this.TbGloba[0]['ad_max'] || queryViewableAdCount === 0) {
            isShowAd = false;
        }
        if (this.curTime > 1) {
            isShowAd = false;
        }

        this.getChildByUrl('bg/ad').active = isShowAd;
        this.getChildByUrl('bg/useBtn').active = !isShowAd;
        this.getChildByUrl('bg/gold').active = !isShowAd;
    }

    private _setShopShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }
        this.emitUI(UIEventName.UIGameBagSelectUICtrl_refreshUI);
        this.emitUI(UIEventName.UIRestart_refreshUI);
        this.emitUI(UIEventName.UIMain_setMenu);

        this.closeSelf();
    }

    private onADClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum > this.TbGloba[0]['ad_max'] || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            console.warn('看完广告', data);
            if (1 === data) {
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;

                this.scheduleOnce(() => {
                    this.netAd();
                }, 0.5);
                DataManager.getInstance().queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
    }

    netAd() {
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': this.adID, 'num': 1 } },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }
}
