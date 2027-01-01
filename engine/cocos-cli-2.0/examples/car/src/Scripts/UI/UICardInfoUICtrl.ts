import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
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

export default class UICardInfoUICtrl extends UIComponent {
    private curDay = 0;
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
        this.AddButtonListener('bg/card/card2/bg/comfirmBtn', this.upgradeMiddleEvent, this);
        this.AddButtonListener('bg/card/card3/bg/comfirmBtn', this.upgradeHighEvent, this);

        this.addUIEventListener(UIEventName.UICardInfo_refreshUI, this.refreshUI, this);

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

            this.getChildByUrl(`${path}/tip1/New Node`).getComponent(cc.Label).string = '免消耗每天前     次能量';
            this.getChildByUrl(`${path}/tip1/gray/New Node`).getComponent(cc.Label).string = '免消耗每天前     次能量';
        }
    }

    async refreshUI() {
        const diff = PlayerManager.Instance.vip.remain_time - HttpRequest.time;
        const day = Math.floor(diff / (3600 * 24));
        const hours = Math.floor((diff - 3600 * 24 * day) / 3600);
        const allData: Record<string, IConfigCar_Card> = (await ConfigCar_Card.getConfig()) as Record<
            string,
            IConfigCar_Card
        >;
        const level = PlayerManager.Instance.vip.vip_level;
        this.curDay = day;

        for (let i = 1; i < 4; i++) {
            const path = `bg/card/card${i}/bg`;
            this.getChildByUrl(`${path}/icon/gray`).active = false;
            this.getChildByUrl(`${path}/pc/gray`).active = false;
            this.getChildByUrl(`${path}/kk`).active = false;
            this.getChildByUrl(`${path}/mm`).active = false;
            this.getChildByUrl(`${path}/active`).active = false;
            this.getChildByUrl(`${path}/tip1/gray`).active = false;
            this.getChildByUrl(`${path}/tip2/gray`).active = false;
            this.getChildByUrl(`${path}/tip2/num`).active = true;
            this.getChildByUrl(`${path}/tip1/num`).active = true;
            this.getChildByUrl(`${path}/tip2/New Node`).active = true;
            this.getChildByUrl(`${path}/tip1/New Node`).active = true;

            if (this.getChildByUrl(`${path}/comfirmBtn`)) {
                this.getChildByUrl(`${path}/comfirmBtn`).active = false;
            }

            this.getChildByUrl(`${path}/tip2/num`).color = new cc.Color(248, 95, 19, 255);
            this.getChildByUrl(`${path}/tip1/num`).color = new cc.Color(248, 95, 19, 255);

            if (1 === i) {
                this.getChildByUrl(`${path}/tip2/New Node`).color = new cc.Color(53, 132, 40, 255);
                this.getChildByUrl(`${path}/tip1/New Node`).color = new cc.Color(53, 132, 40, 255);
            } else if (2 === i) {
                this.getChildByUrl(`${path}/tip2/New Node`).color = new cc.Color(40, 90, 132, 255);
                this.getChildByUrl(`${path}/tip1/New Node`).color = new cc.Color(40, 90, 132, 255);
            } else if (3 === i) {
                this.getChildByUrl(`${path}/tip2/New Node`).color = new cc.Color(132, 99, 40, 255);
                this.getChildByUrl(`${path}/tip1/New Node`).color = new cc.Color(132, 99, 40, 255);
            }

            if (level > i) {
                this.getChildByUrl(`${path}/mm`).active = true;
                this.getChildByUrl(`${path}/mm/1`).active = 1 === level;
                this.getChildByUrl(`${path}/mm/2`).active = 2 === level;
                this.getChildByUrl(`${path}/mm/3`).active = 3 === level;
                this.getChildByUrl(`${path}/icon/gray`).active = true;
                this.getChildByUrl(`${path}/pc/gray`).active = true;
                this.getChildByUrl(`${path}/tip1/gray`).active = true;
                this.getChildByUrl(`${path}/tip2/gray`).active = true;
                this.getChildByUrl(`${path}/tip2/num`).active = false;
                this.getChildByUrl(`${path}/tip1/num`).active = false;
                this.getChildByUrl(`${path}/tip2/New Node`).active = false;
                this.getChildByUrl(`${path}/tip1/New Node`).active = false;

                this.getChildByUrl(`${path}/tip2/num`).color = new cc.Color(174, 174, 174, 255);
                this.getChildByUrl(`${path}/tip1/num`).color = new cc.Color(174, 174, 174, 255);
                this.getChildByUrl(`${path}/tip2/New Node`).color = new cc.Color(174, 174, 174, 255);
                this.getChildByUrl(`${path}/tip1/New Node`).color = new cc.Color(174, 174, 174, 255);

                this.getChildByUrl(`${path}/tip2/New Node`).getComponent(cc.Label).string = '购买后持续      天';
                this.getChildByUrl(`${path}/tip2/num`).getComponent(cc.Label).string = '30';
            } else if (i > level) {
                const levelData = allData[level];
                const iData = allData[i];
                const diff = iData['price'] - levelData['price'];
                const price = (diff * 30) / 30;
                this.golds[i] = price;

                this.getChildByUrl(`${path}/comfirmBtn`).active = true;
                this.getChildByUrl(`${path}/comfirmBtn/num`).getComponent(cc.Label).string = `${price}`;

                this.getChildByUrl(`${path}/tip2/New Node`).getComponent(cc.Label).string = '升级后继承剩余天数';
                this.getChildByUrl(`${path}/tip2/num`).getComponent(cc.Label).string = '';
            } else if (i === level) {
                this.getChildByUrl(`${path}/active`).active = true;
                this.getChildByUrl(`${path}/kk`).active = true;

                this.getChildByUrl(`${path}/kk/day`).getComponent(cc.Label).string = `剩余：${day}天${hours}小时`;

                this.getChildByUrl(`${path}/tip2/New Node`).getComponent(cc.Label).string = '购买后持续      天';
                this.getChildByUrl(`${path}/tip2/num`).getComponent(cc.Label).string = '30';
            }
        }
    }

    _onVipRedFailed() {
        util.Log('_onBuyVipFailed');
    }

    _onVipRedSuccess(res: unknown) {
        util.Log(res);
    }

    _onBuyVipFailed() {
        util.Log('_onBuyVipFailed');
    }

    _onBuyVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);

        this.emitUI(UIEventName.UIBagTip_refreshUI);
        this.emitUI(UIEventName.UIRestart_refreshUI);
        this.refreshUI();
    }

    async queryCardBuy(t: number) {
        if (this.curDay < 3) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡有效期剩余不足3天，不可升级' });
            return;
        }

        if (PlayerManager.Instance.HLDDZ_user.diamondCount < this.golds[t]) {
            SDKAdapter.getInstance().HLDDZ_useDiamondNum(this.golds[t], async (data: number, shopid: number) => {
                if (1 === data) {
                    const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardBuy);
                    if (!view) return;
                    const ts = view.addComponent(UICardBuyUICtrl);
                    ts.initData(t, this.golds[t], shopid);
                } else {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: '钻石数据异常，请重新登录游戏' });
                }
            });

            return;
        }

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardBuy);
        if (!view) return;
        const ts = view.addComponent(UICardBuyUICtrl);
        ts.initData(t, this.golds[t], 0);
    }

    upgradeMiddleEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.open === 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡功能即将下线，目前不支持升级哦' });
            return;
        }
        this.queryCardBuy(2);
    }

    upgradeHighEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.open === 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '月卡功能即将下线，目前不支持升级哦' });
            return;
        }
        this.queryCardBuy(3);
    }

    closeBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UICardInfo);
    }
}
