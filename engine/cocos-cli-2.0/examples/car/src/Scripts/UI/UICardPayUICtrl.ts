import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SoundID, UIControllerName, UIEventName, UIName } from '../Constant';
import { ConfigCar_Card, type IConfigCar_Card } from '../etc/config/ConfigCar_Card';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import UICardBuyUICtrl from './UICardBuyUICtrl';
import UICardInfoUICtrl from './UICardInfoUICtrl';

export default class UICardPayUICtrl extends UIComponent {
    private golds = [0, 300, 600, 900];
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/closeBtn', this.closeBtnEvent, this);
        this.AddButtonListener('bg/card/card1/bg/comfirmBtn', this.card1BtnEvent, this);
        this.AddButtonListener('bg/card/card2/bg/comfirmBtn', this.card2BtnEvent, this);
        this.AddButtonListener('bg/card/card3/bg/comfirmBtn', this.card3BtnEvent, this);

        this.addUIEventListener(UIEventName.UICardPay_refreshUI, this.refreshUI, this);

        PlayerManager.Instance.vip.red = 1;
        LoginRequest.requestStart(
            { msgId: NetRequestCode.VipRed, token: LoginRequest.token, param: {} },
            this._onVipRedSuccess.bind(this),
            this._onVipRedFailed.bind(this),
        );

        this.refreshUI();
    }

    protected adaptPC() {
        this.node.scale = 1.0;

        for (let i = 1; i < 4; i++) {
            const path = `bg/card/card${i}/bg`;
            this.getChildByUrl(`${path}/icon`).active = false;
            this.getChildByUrl(`${path}/pc`).active = true;

            this.getChildByUrl(`${path}/tip1/New Node`).getComponent(cc.Label).string = '限菜王每天前     次能量';
        }
    }

    _onVipRedFailed() {
        util.Log('_onBuyVipFailed');
    }

    _onVipRedSuccess(res: unknown) {
        util.Log(res);
    }

    async refreshUI() {
        const allData: Record<string, IConfigCar_Card> = (await ConfigCar_Card.getConfig()) as Record<
            string,
            IConfigCar_Card
        >;

        for (let i = 1; i < 4; i++) {
            const path = `bg/card/card${i}/bg`;
            this.getChildByUrl(`${path}/comfirmBtn/Label`).getComponent(cc.Label).string = `${allData[i]['price']}`;
            this.getChildByUrl(`${path}/tip2/num`).getComponent(cc.Label).string = `${allData[i]['day']}`;
            this.getChildByUrl(`${path}/tip1/num`).getComponent(cc.Label).string = `${allData[i]['time']}`;

            this.golds[i] = allData[i]['price'];
        }
    }

    async queryCardBuy(t: number) {
        const card = (await ConfigCar_Card.getConfigByID(`${t}`)) as IConfigCar_Card;
        if (PlayerManager.Instance.HLDDZ_user.diamondCount < card['price']) {
            SDKAdapter.getInstance().HLDDZ_useDiamondNum(card['price'], async (data: number, shopid: number) => {
                if (1 === data) {
                    const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardBuy);
                    if (!view) return;
                    const ts = view.addComponent(UICardBuyUICtrl);
                    ts.initData(t, card['price'], shopid);
                } else {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: '钻石数据异常，请重新登录游戏' });
                }
            });
            return;
        }

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardBuy);
        if (!view) return;
        const ts = view.addComponent(UICardBuyUICtrl);
        ts.initData(t, card['price'], 0);
    }

    async card1BtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.open === 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡功能即将下线，目前不支持购买哦' });
            return;
        }
        await this.queryCardBuy(1);
    }
    async card2BtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.open === 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡功能即将下线，目前不支持购买哦' });
            return;
        }
        await this.queryCardBuy(2);
    }
    async card3BtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.open === 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡功能即将下线，目前不支持购买哦' });
            return;
        }
        await this.queryCardBuy(3);
    }

    buyCard(opcaity: number) {
        const cate = 1; //1购买 2升级
        const level = opcaity; //1初级 2中级 3高级
        LoginRequest.requestStart(
            { msgId: NetRequestCode.BuyVip, token: LoginRequest.token, param: { cate, level } },
            this._onVipSuccess.bind(this),
            this._onVipFailed.bind(this),
        );
    }

    _onVipFailed() {
        util.Log('_onVipFailed');
    }

    async _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardInfo);
        if (!view) return;

        view.addComponent(UICardInfoUICtrl);

        this.emitUI(UIEventName.UIBagTip_refreshUI);
        this.emitUI(UIEventName.UIRestart_refreshUI);

        UIManager.Instance.DestroyUIView(UIName.UICardPay);
    }

    closeBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UICardPay);
    }
}
