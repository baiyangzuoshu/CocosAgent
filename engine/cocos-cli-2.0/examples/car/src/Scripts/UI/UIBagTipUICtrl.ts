import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BagCooldownTime,
    DiamondSkipAD,
    GameMagic,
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
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import UICardInfoUICtrl from './UICardInfoUICtrl';
import UICardPayUICtrl from './UICardPayUICtrl';

export default class UIBagTipUICtrl extends UIComponent {
    private type = 0;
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
                this.getChildByUrl('bg/useBtn').active = true;
                this.getChildByUrl('bg/skipBtn').active = true;
                this.getChildByUrl('bg/useGrayBtn').active = false;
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

    initData(t: number) {
        this.type = t;

        switch (this.type) {
            case GameMagic.refresh:
                this.getChildByUrl('bg/tip/num').getComponent(cc.Label).string =
                    `${GameManager.Instance.curRefreshNum - (GameManager.Instance.maxRefreshNum - 3)}/3`;
                break;
            case GameMagic.clean: {
                this.getChildByUrl('bg/tip/num').getComponent(cc.Label).string =
                    `${GameManager.Instance.curCleanNum - (GameManager.Instance.maxCleanNum - 3)}/3`;

                break;
            }
            case GameMagic.sort: {
                this.getChildByUrl('bg/tip/num').getComponent(cc.Label).string =
                    `${GameManager.Instance.curSortNum - (GameManager.Instance.maxSortNum - 3)}/3`;

                break;
            }
            default:
                break;
        }

        this.getChildByUrl('bg/1').active = t === 1;
        this.getChildByUrl('bg/2').active = t === 2;
        this.getChildByUrl('bg/3').active = t === 3;

        this.getChildByUrl('bg2/get/1').active = t === 1;
        this.getChildByUrl('bg2/get/2').active = t === 2;
        this.getChildByUrl('bg2/get/3').active = t === 3;

        this.getChildByUrl('bg2/tip2/num').getComponent(cc.Label).string =
            `${PlayerManager.Instance.HLDDZ_user.diamondCount}`;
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
        if (!this.isUse() || this.awaitTime > 0) {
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
                const useItem = () => {
                    GameManager.Instance.viewableAdCb();
                    GameManager.Instance.report.diamond += DiamondSkipAD;

                    switch (this.type) {
                        case GameMagic.refresh:
                            UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                            GameManager.Instance.report.refresh++;
                            GameManager.Instance.report.itemCont++;
                            GameManager.Instance.curRefreshNum++;
                            MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);

                            this.emitUI(UIEventName.UIGame_refreshBagUI);
                            this.emitUI(UIEventName.UIGame_refreshAction);
                            break;
                        case GameMagic.clean: {
                            UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                            GameManager.Instance.report.clean++;
                            GameManager.Instance.report.itemCont++;
                            GameManager.Instance.curCleanNum++;

                            GameManager.Instance.useCleanProp();

                            this.emitUI(UIEventName.UIGame_refreshBagUI);
                            break;
                        }
                        case GameMagic.sort: {
                            UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                            GameManager.Instance.report.sort++;
                            GameManager.Instance.report.itemCont++;
                            GameManager.Instance.curSortNum++;

                            MapManager.Instance.restartSortPass();

                            this.emitUI(UIEventName.UIGame_refreshBagUI);
                            break;
                        }
                        default:
                            break;
                    }

                    this.awaitTime = 2.0;
                };

                if (typeof responseData['left'] === 'number') {
                    PlayerManager.Instance.HLDDZ_user.diamondCount = responseData['left'];
                    GameManager.Instance.diamondCount = responseData['left'];
                    useItem();
                } else {
                    SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => {
                        GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;
                        useItem();
                    });
                }
            },
            err => {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appDiamond2 });
                GameManager.Instance.viewableAdCb();
                this.awaitTime = 2.0;
                console.error('err:', err);
            },
        );
    }

    onBtnClick() {
        GameManager.Instance.state = GameState.Start;
        GameManager.Instance.checkPass(true);

        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIBagTip);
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
        if (GameManager.Instance.gameADCount >= GameManager.Instance.gameADMax) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
            return;
        }

        if (!this.isUse() || this.awaitTime > 0) {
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

        SoundManager.Instance.PlaySound(SoundID.point);

        switch (this.type) {
            case GameMagic.refresh:
                this.handleRefresh();
                break;
            case GameMagic.clean: {
                this.handleClean();
                break;
            }
            case GameMagic.sort: {
                this.handleSort();
                break;
            }
            default:
                break;
        }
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

        GameManager.Instance.report.adCount++;
        GameManager.Instance.gameADCount++;
        GameManager.Instance.reportADCount++;
        GameManager.Instance.bagAwaitTime = BagCooldownTime;
        switch (this.type) {
            case GameMagic.refresh:
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.refresh++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curRefreshNum++;
                MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_refreshAction);
                break;
            case GameMagic.clean: {
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.clean++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curCleanNum++;

                GameManager.Instance.useCleanProp();

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                break;
            }
            case GameMagic.sort: {
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.sort++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curSortNum++;

                MapManager.Instance.restartSortPass();

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                break;
            }
            default:
                break;
        }

        this.awaitTime = 2.0;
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

        GameManager.Instance.report.adCount++;
        GameManager.Instance.gameADCount++;
        GameManager.Instance.reportADCount++;
        GameManager.Instance.bagAwaitTime = BagCooldownTime;
        switch (this.type) {
            case GameMagic.refresh:
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.refresh++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curRefreshNum++;
                MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_refreshAction);
                break;
            case GameMagic.clean: {
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.clean++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curCleanNum++;

                GameManager.Instance.useCleanProp();

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                break;
            }
            case GameMagic.sort: {
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

                GameManager.Instance.report.sort++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.curSortNum++;

                MapManager.Instance.restartSortPass();

                this.emitUI(UIEventName.UIGame_refreshBagUI);
                break;
            }
            default:
                break;
        }

        this.awaitTime = 2.0;
    }

    isUse() {
        switch (this.type) {
            case GameMagic.refresh:
                if (GameManager.Instance.maxRefreshNum <= GameManager.Instance.curRefreshNum) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
                    return false;
                }
                break;
            case GameMagic.clean: {
                if (GameManager.Instance.maxCleanNum <= GameManager.Instance.curCleanNum) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
                    return false;
                }
                break;
            }
            case GameMagic.sort: {
                if (GameManager.Instance.maxSortNum <= GameManager.Instance.curSortNum) {
                    this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
                    return false;
                }
                break;
            }
            default:
                break;
        }

        return true;
    }

    handleSort() {
        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            util.Log(data);
            SoundManager.Instance.ResumeMusic();
            if (1 === data) {
                GameManager.Instance.reportNew.trueAdCount++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.report.sort++;
                GameManager.Instance.report.adCount++;
                GameManager.Instance.reportADCount++;
                GameManager.Instance.gameADCount++;
                GameManager.Instance.curSortNum++;
                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_playLiveAction);
                MapManager.Instance.restartSortPass();
                GameManager.Instance.bagAwaitTime = BagCooldownTime;
                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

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

    handleClean() {
        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            if (1 === data) {
                GameManager.Instance.reportNew.trueAdCount++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.report.clean++;
                GameManager.Instance.report.adCount++;
                GameManager.Instance.reportADCount++;
                GameManager.Instance.gameADCount++;
                GameManager.Instance.curCleanNum++;
                GameManager.Instance.useCleanProp();
                GameManager.Instance.bagAwaitTime = BagCooldownTime;
                this.emitUI(UIEventName.UIGame_refreshBagUI);

                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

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

    handleRefresh() {
        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            if (1 === data) {
                GameManager.Instance.reportNew.trueAdCount++;
                GameManager.Instance.report.itemCont++;
                GameManager.Instance.report.refresh++;
                GameManager.Instance.report.adCount++;
                GameManager.Instance.reportADCount++;
                GameManager.Instance.gameADCount++;
                GameManager.Instance.curRefreshNum++;
                MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);
                GameManager.Instance.bagAwaitTime = BagCooldownTime;
                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_refreshAction);

                UIManager.Instance.DestroyUIView(UIName.UIBagTip);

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
