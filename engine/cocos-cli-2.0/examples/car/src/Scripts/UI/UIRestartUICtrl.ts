import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    DiamondSkipAD,
    GameState,
    NetRequestCode,
    ParkState,
    PayIDs,
    SDKState,
    SoundID,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import UICardInfoUICtrl from './UICardInfoUICtrl';
import UICardPayUICtrl from './UICardPayUICtrl';

export default class UIRestartUICtrl extends UIComponent {
    private btnAwaitTime = 0;
    private awaitInvertal = 0.3;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.initUI();

        this.AddDelayButtonListener('skipBtn', this.onskipBtnClick, this);
        this.AddDelayButtonListener('useBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('useGrayBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('useBtn2', this.onuseBtnClick, this);
        this.AddDelayButtonListener('useGrayBtn2', this.onuseBtnClick, this);
        this.AddButtonListener('mainBtn', this.onmainBtnClick, this);

        this.AddDelayButtonListener('bg2/useBtn', this.onuse2BtnClick, this);
        this.AddDelayButtonListener('bg2/skipBtn', this.onskip2BtnClick, this);
        this.AddButtonListener('bg2/closeBtn', this.onskip2BtnClick, this);
        this.AddButtonListener('cardBtn', this.onCardBtnClick, this);

        this.addUIEventListener(UIEventName.UIRestart_refreshUI, this.refreshUI, this);

        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
        });
        //
        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.Instance.canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });

        const path = 'cardBtn/upgrade/icon';
        const dayNode = this.getChildByUrl(path);
        cc.tween(dayNode)
            .repeatForever(cc.tween().by(2.0, { angle: 180 }).by(2.0, { angle: 180 }))
            .start();

        const path2 = 'cardBtn/normal/icon';
        const dayNode2 = this.getChildByUrl(path2);
        cc.tween(dayNode2)
            .repeatForever(cc.tween().by(3.0, { angle: 180 }).by(3.0, { angle: 180 }))
            .start();

        for (let i = 1; i < 5; i++) {
            const path = `cardBtn/upgrade/arrow/arrow${i}`;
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

        this.refreshUI();

        //LoginRequest.requestStart({ msgId: NetRequestCode.UseEnergy, token: LoginRequest.token, param: {} }, this._onUseEnergySuccess.bind(this), this._onUseEnergyFailed.bind(this));
    }

    protected adaptPC() {
        this.node.scale = 1.0;

        this.getChildByUrl('useBtn/PC').active = true;
        this.getChildByUrl('useBtn/icon').active = false;
        this.getChildByUrl('useBtn2/PC').active = true;
        this.getChildByUrl('useBtn2/icon').active = false;

        this.getChildByUrl('useGrayBtn2/gray/PC').active = true;
        this.getChildByUrl('useGrayBtn2/gray/ad').active = false;

        this.getChildByUrl('useGrayBtn/gray/PC').active = true;
        this.getChildByUrl('useGrayBtn/gray/ad').active = false;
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

        this.getChildByUrl('cardBtn').active =
            PlayerManager.Instance.canShowCard() &&
            PlayerManager.Instance.canUpgradeCard() &&
            PlayerManager.Instance.vip.open !== 0;
        this.getChildByUrl('useBtn/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('useBtn2/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('useBtn/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免${util.getPCTip()}:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('useBtn2/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免${util.getPCTip()}:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('cardBtn/normal').active = PlayerManager.Instance.vip.vip_level <= 0;
        this.getChildByUrl('cardBtn/upgrade').active = PlayerManager.Instance.vip.vip_level > 0;

        let can = true;
        if (PlayerManager.Instance.canBuyDiamond === 0) {
            can = false;
        }

        if (can) {
            if (GameManager.Instance.isCanAD() === 0 || !this.isUseSpeical()) {
                this.getChildByUrl('useGrayBtn').active = true;
                this.getChildByUrl('skipBtn').active = true;
            } else {
                this.getChildByUrl('useBtn').active = true;
                this.getChildByUrl('skipBtn').active = true;
            }
        } else {
            if (GameManager.Instance.isCanAD() === 0) {
                this.getChildByUrl('useGrayBtn2').active = true;
                this.getChildByUrl('useBtn').active = false;
            } else {
                this.getChildByUrl('useBtn2').active = true;
                this.getChildByUrl('useBtn').active = false;
            }
        }
    }

    _onUseEnergyFailed() {
        util.Log('_onUseEnergyFailed');
        this.btnAwaitTime = 2.0;
    }

    _onUseEnergySuccess(res: unknown) {
        util.Log(res);

        const responseData: { energy: number; power_time: number } = res as { energy: number; power_time: number };
        PlayerManager.Instance.pcEnergy = responseData['energy'];
        PlayerManager.Instance.timeEnergy = responseData['power_time'];
        this.emitUI(UIControllerName.UIController_UICommonTip, { text: '能量-1' });

        this.btnAwaitTime = 2.0;
        GameManager.Instance.report.adCount++;
        GameManager.Instance.gameADCount++;
        GameManager.Instance.reportADCount++;
        this.doLive();
    }

    _onVipFailed() {
        util.Log('_onVipFailed');
        this.btnAwaitTime = 2.0;
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);
        this.emitUI(UIControllerName.UIController_UICommonTip2, {
            text: `月卡免${util.getPCTip()}，今日剩余：${PlayerManager.Instance.vip.count}次`,
        });

        this.btnAwaitTime = 2.0;
        GameManager.Instance.report.adCount++;
        GameManager.Instance.gameADCount++;
        GameManager.Instance.reportADCount++;
        this.doLive();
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

    onskip2BtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg2').active = false;
        this.getChildByUrl('useBtn/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('useBtn2/cardbg').active = GameManager.Instance.isCardAD() > 0;

        let can = true;
        if (PlayerManager.Instance.canBuyDiamond === 0) {
            can = false;
        }
        this.getChildByUrl('useBtn2').active = !can;
    }

    onuse2BtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (PlayerManager.Instance.HLDDZ_user.diamondCount < DiamondSkipAD) {
            if (PlayerManager.Instance.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }

            this.emitUI(UIControllerName.UIController_UIDiamondBuy);

            return;
        }

        this.getChildByUrl('bg2').active = false;
        this.btnAwaitTime = 20.0;
        GameManager.Instance.sdkState = SDKState.Diamond;
        LoginRequest.requestStart(
            {
                msgId: NetRequestCode.costdiamond,
                token: LoginRequest.token,
                param: { 'good_id': PayIDs['Bag'], 'type': 1 },
            },
            data => {
                const responseData = data as { [key: string]: unknown };
                const doLive = () => {
                    GameManager.Instance.sdkState = SDKState.None;
                    GameManager.Instance.report.diamond += DiamondSkipAD;
                    this.doLive();
                };

                if (typeof responseData['left'] === 'number') {
                    PlayerManager.Instance.HLDDZ_user.diamondCount = responseData['left'];
                    GameManager.Instance.diamondCount = responseData['left'];
                    doLive();
                } else {
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;
                        doLive();
                    });
                }
            },
            _err => {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appDiamond2 });
                GameManager.Instance.sdkState = SDKState.None;
                GameManager.Instance.state = GameState.Start;
                this.btnAwaitTime = 2.0;
            },
        );
    }

    initUI() {
        const parks = MapManager.Instance.getParksByState(ParkState.Lock);
        const carPark = this.getChildByUrl('carPark');
        const carPark2 = this.getChildByUrl('carPark2');
        if (parks.length > 1) {
            carPark.active = true;
            carPark2.active = false;
        } else if (parks.length === 1) {
            carPark.active = parks[0].name !== 'park5';
            carPark2.active = parks[0].name === 'park5';
        } else {
            carPark.active = false;
            carPark2.active = true;
        }
    }

    onskipBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);
        const parks = MapManager.Instance.getParksByState(ParkState.Lock);
        const carPark = this.getChildByUrl('bg2/carPark');
        const carPark2 = this.getChildByUrl('bg2/carPark2');
        if (parks.length > 1) {
            carPark.active = true;
            carPark2.active = false;
        } else if (parks.length === 1) {
            carPark.active = parks[0].name !== 'park5';
            carPark2.active = parks[0].name === 'park5';
        } else {
            carPark.active = false;
            carPark2.active = true;
        }
        this.getChildByUrl('bg2/tip2/num').getComponent(cc.Label).string =
            `${PlayerManager.Instance.HLDDZ_user.diamondCount}`;
        this.getChildByUrl('bg2').active = true;

        this.getChildByUrl('useBtn2').active = false;
        this.getChildByUrl('useBtn/cardbg').active = false;
        this.getChildByUrl('useBtn2/cardbg').active = false;
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        if (GameManager.Instance.gameADCount >= GameManager.Instance.gameADMax) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
            return;
        }
        //
        if (PlayerManager.Instance.vip.count > 0) {
            this.btnAwaitTime = 2.0;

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
                this.btnAwaitTime = 20.0;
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

        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;
        this.btnAwaitTime = 20;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.Instance.sdkState = SDKState.None;
            if (1 === data) {
                GameManager.Instance.reportNew.trueAdCount++;
                GameManager.Instance.report.adCount++;
                GameManager.Instance.gameADCount++;
                GameManager.Instance.reportADCount++;
                this.doLive();

                GameManager.Instance.queryViewableAdCount();
            } else if (data < 0) {
                GameManager.Instance.state = GameState.Start;
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd2 });
                }
            }

            this.btnAwaitTime = 2.0;
        });
    }

    doLive() {
        const ret = MapManager.Instance.unlockPark();
        if (ret) {
            GameManager.Instance.report.restartPark++;
        } else {
            GameManager.Instance.report.restart++;
        }

        this.node.active = false;

        cc.tween(this.node)
            .delay(0.6)
            .call(() => {
                UIManager.Instance.DestroyUIView(UIName.UIRestart);
                this.emitUI(UIEventName.UIGame_restartGame);
            })
            .start();
    }

    async onmainBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIRestart);

        this.emitUI(UIEventName.UIGame_showFail);
    }

    update(dt: number) {
        super.update(dt);
        this.btnAwaitTime -= dt;
    }
}
