import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BagCooldownTime,
    DiamondSkipAD,
    GameState,
    NetRequestCode,
    PayIDs,
    SDKState,
    SoundID,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import UICardInfoUICtrl from './UICardInfoUICtrl';
import UICardPayUICtrl from './UICardPayUICtrl';

export default class UIParkTipUICtrl extends UIComponent {
    private awaitTime = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        GameManager.Instance.state = GameState.Pause;

        this.getChildByUrl('bg/useGrayBtn2/gray/New Node').getComponent(cc.Label).string = '使用';
        this.getChildByUrl('bg/useBtn2/icon/New Node').getComponent(cc.Label).string = '使用';

        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);
        this.AddDelayButtonListener('bg/useBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/useGrayBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/useBtn2', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/useGrayBtn2', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/skipBtn', this.onskipBtnClick, this);
        this.AddDelayButtonListener('bg/cardBtn', this.onCardBtnClick, this);

        this.AddDelayButtonListener('bg2/useBtn', this.onuse2BtnClick, this);
        this.AddDelayButtonListener('bg2/skipBtn', this.onskip2BtnClick, this);
        this.AddDelayButtonListener('bg2/closeBtn', this.onskip2BtnClick, this);

        this.addUIEventListener(UIEventName.UIBagTip_refreshUI, this.refreshUI, this);

        const path = 'bg/cardBtn/upgrade/icon';
        const dayNode = this.getChildByUrl(path);
        cc.tween(dayNode)
            .repeatForever(cc.tween().by(2.0, { angle: 180 }).by(2.0, { angle: 180 }))
            .start();

        const path2 = 'bg/cardBtn/normal/icon';
        const dayNode2 = this.getChildByUrl(path2);
        cc.tween(dayNode2)
            .repeatForever(cc.tween().by(3.0, { angle: 180 }).by(3.0, { angle: 180 }))
            .start();

        for (let i = 1; i < 5; i++) {
            const path = `bg/cardBtn/upgrade/arrow/arrow${i}`;
            const dayNode = this.getChildByUrl(path);
            cc.tween(dayNode)
                .repeatForever(
                    cc
                        .tween()
                        .by(1.0, { position: cc.v3(0, 10) })
                        .by(1.0, { position: cc.v3(0, -10) }),
                )
                .start();
        }

        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
            const payDiamond = PlayerManager.Instance.HLDDZ_user.diamondCount - GameManager.Instance.diamondCount;
            if (payDiamond > 0) {
                //this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 2 });
            }
        });

        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.Instance.canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });

        this.refreshUI();
    }

    protected adaptPC() {
        this.node.scale = 1.0;

        this.getChildByUrl('bg/useBtn/PC').active = true;
        this.getChildByUrl('bg/useBtn/icon').active = false;
        this.getChildByUrl('bg/useBtn2/PC').active = true;
        this.getChildByUrl('bg/useBtn2/icon').active = false;

        this.getChildByUrl('bg/useGrayBtn/gray/PC').active = true;
        this.getChildByUrl('bg/useGrayBtn/gray/ad').active = false;
        this.getChildByUrl('bg/useGrayBtn2/gray/PC').active = true;
        this.getChildByUrl('bg/useGrayBtn2/gray/ad').active = false;
    }

    isUseSpeical() {
        if (util.isAppPCGame()) {
            if (PlayerManager.Instance.vip.count > 0) {
                return true;
            }

            if (PlayerManager.Instance.pcEnergy > 0) {
                return true;
            }

            return false;
        }

        return true;
    }

    refreshUI() {
        this.getChildByUrl('bg2/tip2/num').getComponent(cc.Label).string =
            `${PlayerManager.Instance.HLDDZ_user.diamondCount}`;

        this.getChildByUrl('bg/cardBtn').active =
            PlayerManager.Instance.canShowCard() &&
            PlayerManager.Instance.canUpgradeCard() &&
            PlayerManager.Instance.vip.open !== 0;
        this.getChildByUrl('bg/useBtn/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('bg/useBtn2/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('bg/useBtn/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免${util.getPCTip()}:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('bg/useBtn2/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免${util.getPCTip()}:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('bg/cardBtn/normal').active = PlayerManager.Instance.vip.vip_level <= 0;
        this.getChildByUrl('bg/cardBtn/upgrade').active = PlayerManager.Instance.vip.vip_level > 0;

        let can = true;
        if (PlayerManager.Instance.canBuyDiamond === 0) {
            can = false;
            //test
            if ('27WSA6Y5FHH2QXY6DEY6THCQQE' === PlayerManager.Instance.HLDDZ_user.userid) {
                can = true;
            }
        }

        if (can) {
            if (GameManager.Instance.isCanAD() === 0 || !this.isUseSpeical()) {
                this.getChildByUrl('bg/useGrayBtn').active = true;
                this.getChildByUrl('bg/skipBtn').active = true;
                this.getChildByUrl('bg/useBtn').active = false;
            } else {
                this.getChildByUrl('bg/useGrayBtn').active = false;
                this.getChildByUrl('bg/useBtn').active = true;
                this.getChildByUrl('bg/skipBtn').active = true;
            }
        } else {
            if (GameManager.Instance.isCanAD() === 0) {
                this.getChildByUrl('bg/useGrayBtn2').active = true;
                this.getChildByUrl('bg/useBtn').active = false;
            } else {
                this.getChildByUrl('bg/useBtn2').active = true;
                this.getChildByUrl('bg/useBtn').active = false;
            }
        }
    }

    initData(_type: number) {
        this.refreshUI();
    }

    onskip2BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg2').active = false;
        this.getChildByUrl('bg/useBtn/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('bg/useBtn2/cardbg').active = GameManager.Instance.isCardAD() > 0;
        let can = true;
        if (PlayerManager.Instance.canBuyDiamond === 0) {
            can = false;
            //test
            if ('27WSA6Y5FHH2QXY6DEY6THCQQE' === PlayerManager.Instance.HLDDZ_user.userid) {
                can = true;
            }
        }
        this.getChildByUrl('bg/useBtn2').active = !can;
    }
    onuse2BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.awaitTime > 0) {
            return;
        }

        if (PlayerManager.Instance.HLDDZ_user.diamondCount < DiamondSkipAD) {
            if (PlayerManager.Instance.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy);
            return;
        }

        this.awaitTime = 20.0;
        this.getChildByUrl('bg2').active = false;
        GameManager.Instance.sdkState = SDKState.Diamond;
        LoginRequest.requestStart(
            {
                msgId: NetRequestCode.costdiamond,
                token: LoginRequest.token,
                param: { 'good_id': PayIDs['Bag'], 'type': 1 },
            },
            data => {
                const responseData = data as { [key: string]: unknown };
                const useDiamond = () => {
                    GameManager.Instance.viewableAdCb();
                    GameManager.Instance.report.diamond += DiamondSkipAD;

                    this.emitUI(UIEventName.UIGame_refreshCarPark);

                    this.awaitTime = 2.0;

                    UIManager.Instance.DestroyUIView(UIName.UIParkTip);
                };

                if (typeof responseData['left'] === 'number') {
                    PlayerManager.Instance.HLDDZ_user.diamondCount = responseData['left'];
                    GameManager.Instance.diamondCount = responseData['left'];
                    useDiamond();
                } else {
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;
                        useDiamond();
                    });
                }
            },
            _err => {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appDiamond2 });
                GameManager.Instance.viewableAdCb();
                this.awaitTime = 2.0;
            },
        );
    }

    onBtnClick() {
        GameManager.Instance.state = GameState.Start;
        GameManager.Instance.checkPass(true);

        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIParkTip);
    }

    async onCardBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.vip_level > 0) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardInfo);
            if (!view) return;
            view.addComponent(UICardInfoUICtrl);
        } else {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardPay);
            if (!view) return;
            view.addComponent(UICardPayUICtrl);
        }
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (GameManager.Instance.gameADCount >= GameManager.Instance.gameADMax) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
            return;
        }

        if (this.awaitTime > 0) {
            return;
        }

        if (PlayerManager.Instance.vip.count > 0) {
            this.awaitTime = 20.0;
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseVip, token: LoginRequest.token, param: {} },
                this._onVipSuccess.bind(this),
                this._onVipFailed.bind(this),
            );
            return;
        }
        //
        if (util.isAppPCGame()) {
            if (PlayerManager.Instance.pcEnergy > 0) {
                this.awaitTime = 20.0;
                LoginRequest.requestStart(
                    { msgId: NetRequestCode.UseEnergy, token: LoginRequest.token, param: {} },
                    this._onUseEnergySuccess.bind(this),
                    this._onUseEnergyFailed.bind(this),
                );
            } else {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: '能量已耗尽' });
            }

            return;
        }
        //
        if (0 === GameManager.Instance.isCanAD()) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
            return;
        }

        if (PlayerManager.Instance.vip.count > 0) {
            this.awaitTime = 10;
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseVip, token: LoginRequest.token, param: {} },
                this._onVipSuccess.bind(this),
                this._onVipFailed.bind(this),
            );
            return;
        }

        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;
        this.awaitTime = 10;

        GameManager.Instance.state = GameState.Pause;

        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            this.awaitTime = 1;
            SoundManager.Instance.ResumeMusic();
            if (1 === data) {
                this.emitUI(UIEventName.UIGame_refreshCarPark);
                GameManager.Instance.reportNew.trueAdCount++;
                UIManager.Instance.DestroyUIView(UIName.UIParkTip);

                GameManager.Instance.queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd2 });
                }
            }

            GameManager.Instance.viewableAdCb();
        });
    }

    _onUseEnergyFailed() {
        util.Log('_onUseEnergyFailed');
        GameManager.Instance.viewableAdCb();
    }

    _onUseEnergySuccess(res: unknown) {
        util.Log(res);

        const responseData: { energy: number; power_time: number } = res as { energy: number; power_time: number };
        PlayerManager.Instance.pcEnergy = responseData['energy'];
        PlayerManager.Instance.timeEnergy = responseData['power_time'];
        this.emitUI(UIControllerName.UIController_UICommonTip, { text: '能量-1' });

        GameManager.Instance.viewableAdCb();

        this.emitUI(UIEventName.UIGame_refreshCarPark);

        GameManager.Instance.bagAwaitTime = BagCooldownTime;

        this.awaitTime = 2.0;

        UIManager.Instance.DestroyUIView(UIName.UIEneryTip);
    }

    _onVipFailed() {
        util.Log('_onVipFailed');
        GameManager.Instance.viewableAdCb();
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);
        this.emitUI(UIControllerName.UIController_UICommonTip2, {
            text: `月卡免${util.getPCTip()}，今日剩余：${PlayerManager.Instance.vip.count}次`,
        });

        GameManager.Instance.viewableAdCb();

        this.emitUI(UIEventName.UIGame_refreshCarPark);
        GameManager.Instance.bagAwaitTime = BagCooldownTime;

        this.awaitTime = 2.0;

        UIManager.Instance.DestroyUIView(UIName.UIParkTip);
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg2').active = true;

        this.getChildByUrl('bg/useBtn2').active = false;
        this.getChildByUrl('bg/useBtn/cardbg').active = false;
        this.getChildByUrl('bg/useBtn2/cardbg').active = false;
    }

    update(dt: number) {
        super.update(dt);

        this.awaitTime -= dt;
    }
}
