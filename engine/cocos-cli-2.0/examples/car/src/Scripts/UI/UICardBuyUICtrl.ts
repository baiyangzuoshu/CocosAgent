import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, PayIDs, SoundID, TipText, UIControllerName, UIEventName, UIName } from '../Constant';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import UICardDiamondUICtrl from './UICardDiamondUICtrl';

export default class UICardBuyUICtrl extends UIComponent {
    private type = 1;
    private diamond = 300;
    private cate = 1;
    private shopID = 0;
    private vtoken = '';
    private awaitTime = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/closeBtn', this.closeBtnEvent, this);
        this.AddButtonListener('bg/useBtn', this.onuse2BtnClick, this);
        this.AddButtonListener('bg/skipBtn', this.closeBtnEvent, this);

        this.addUIEventListener(UIEventName.UICardBuy_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.Card_fail, this.buyCard, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    refreshUI() {
        this.initData(this.type, this.diamond, this.shopID);
    }

    initData(t: number, price: number, shopid: number) {
        this.type = t;
        this.shopID = shopid;

        const consumeDiamondLab = this.getChildByUrl('bg/tip1/num').getComponent(cc.Label);
        consumeDiamondLab.string = `${price}`;
        this.diamond = price;

        this.getChildByUrl(`bg/get/${t}`).active = true;

        const curDiamondLab = this.getChildByUrl('bg/tip2/num').getComponent(cc.Label);
        curDiamondLab.string = `${PlayerManager.Instance.HLDDZ_user.diamondCount}`;

        if (PlayerManager.Instance.vip.vip_level > 0) {
            this.getChildByUrl('bg/get').getComponent(cc.Label).string = '升级';
            this.cate = 2;
        } else {
            this.getChildByUrl('bg/get').getComponent(cc.Label).string = '获得';
            this.cate = 1;
        }
    }

    async onuse2BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (PlayerManager.Instance.HLDDZ_user.diamondCount < this.diamond) {
            if (PlayerManager.Instance.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }

            const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardDiamond);
            if (!view) return;
            const ts = view.addComponent(UICardDiamondUICtrl);
            ts.initData(this.diamond, this.shopID);

            return;
        }

        const cate = this.cate; //1购买 2升级
        const level = this.type; //1初级 2中级 3高级
        this.awaitTime = 10;
        LoginRequest.requestStart(
            { msgId: NetRequestCode.VipToken, token: LoginRequest.token, param: { cate, level } },
            this._onVipTokenSuccess.bind(this),
            this._onVipTokenFailed.bind(this),
        );
    }

    buyCard() {
        LoginRequest.requestStart(
            { msgId: NetRequestCode.BuyVip, token: LoginRequest.token, param: { 'token': this.vtoken } },
            this._onVipSuccess.bind(this),
            this._onVipFailed.bind(this),
        );
    }

    _onVipFailed() {
        util.Log('_onVipFailed');

        this.emitUI(UIControllerName.UIController_UITip, { type: 6 });
    }

    _onVipTokenFailed() {
        util.Log('_onVipTokenFailed');
    }

    async _onVipTokenSuccess(res: unknown) {
        util.Log(res);
        const responseData: { token: string } = res as { token: string };
        this.vtoken = responseData['token'];

        let id = PayIDs['Card1'];
        if (2 === this.cate) {
            if (300 === this.diamond) {
                if (PlayerManager.Instance.vip.vip_level === 1) {
                    id = PayIDs['Card4'];
                } else {
                    id = PayIDs['Card5'];
                }
            } else if (600 === this.diamond) {
                id = PayIDs['Card6'];
            }
        } else {
            if (1 === this.type) {
                id = PayIDs['Card1'];
            } else if (2 === this.type) {
                id = PayIDs['Card2'];
            } else if (3 === this.type) {
                id = PayIDs['Card3'];
            }
        }

        this.awaitTime = 60;
        LoginRequest.requestStart(
            { msgId: NetRequestCode.costdiamond, token: LoginRequest.token, param: { 'good_id': id, 'type': 1 } },
            data => {
                const responseData = data as { [key: string]: unknown };
                if (typeof responseData['left'] === 'number') {
                    PlayerManager.Instance.HLDDZ_user.diamondCount = responseData['left'];
                    GameManager.Instance.diamondCount = responseData['left'];
                    this.buyCard();
                } else {
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;
                        this.buyCard();
                    });
                }
            },
            _err => {
                this.awaitTime = 2.0;
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appDiamond2 });
            },
        );
    }

    async _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);

        UIManager.Instance.DestroyUIView(UIName.UICardBuy);
        UIManager.Instance.DestroyUIView(UIName.UICardPay);

        if (1 === this.cate) {
            this.emitUI(UIControllerName.UIController_UICardInfo);
        } else {
            this.emitUI(UIEventName.UICardInfo_refreshUI);
            this.emitUI(UIControllerName.UIController_UICommonTip2, { text: '升级成功' });
        }

        this.emitUI(UIEventName.UIBagTip_refreshUI);
        this.emitUI(UIEventName.UIRestart_refreshUI);
    }

    closeBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UICardBuy);
    }

    update(dt: number): void {
        this.awaitTime -= dt;
    }
}
