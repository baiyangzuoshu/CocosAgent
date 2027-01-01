import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    GameState,
    NetRequestCode,
    SDKState,
    ShareType,
    SoundID,
    StageType,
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

export default class UIADShareTipCtrl extends UIComponent {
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
        this.getChildByUrl('bg/useBtn2/normal/New Node').getComponent(cc.Label).string = '使用';

        const sdkAdapter = SDKAdapter.getInstance();
        const shareLabel = this.getChildByUrl('bg/skipBtn/Background/New Node').getComponent(cc.Label);
        shareLabel.string = sdkAdapter.isWeChatLogin() ? '微信分享解锁'
            : sdkAdapter.isQQLogin() ? 'QQ分享解锁' : '分享解锁';
        shareLabel.fontSize = 26;
        shareLabel.node.x = 34;

        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);
        this.AddDelayButtonListener('bg/useBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/skipBtn', this.onskipBtnClick, this);

        this.AddDelayButtonListener('bg/useGrayBtn', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/useBtn2', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/useGrayBtn2', this.onuseBtnClick, this);
        this.AddDelayButtonListener('bg/cardSkipBtn', this.onCardSkipBtnClick, this);
        this.AddDelayButtonListener('bg/cardBtn', this.onCardBtnClick, this);

        this.addUIEventListener(UIEventName.UIBagTip_refreshUI, this.refreshUI, this);

        if (GameManager.Instance.isCanAD() === 0) {
            this.getChildByUrl('bg/useGrayBtn').active = true;
            this.getChildByUrl('bg/skipBtn').active = true;
        } else {
            this.getChildByUrl('bg/useBtn').active = true;
            this.getChildByUrl('bg/skipBtn').active = true;
        }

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

        sdkAdapter.HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.Instance.canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });

        this.refreshUI();

        //LoginRequest.requestStart({ msgId: NetRequestCode.UseEnergy, token: LoginRequest.token, param: {} }, this._onUseEnergySuccess.bind(this), this._onUseEnergyFailed.bind(this));
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }
    _onUseEnergyFailed() {
        util.Log('_onUseEnergyFailed');
    }

    _onUseEnergySuccess(res: unknown) {
        util.Log(res);

        const responseData: { energy: number; power_time: number } = res as { energy: number; power_time: number };
        PlayerManager.Instance.pcEnergy = responseData['energy'];
        PlayerManager.Instance.timeEnergy = responseData['power_time'];
    }

    refreshUI() {
        this.getChildByUrl('bg/cardBtn').active =
            PlayerManager.Instance.canShowCard() &&
            PlayerManager.Instance.canUpgradeCard() &&
            PlayerManager.Instance.vip.open !== 0;
        this.getChildByUrl('bg/useBtn/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('bg/useBtn2/cardbg').active = GameManager.Instance.isCardAD() > 0;
        this.getChildByUrl('bg/useBtn/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免能量:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('bg/useBtn2/cardbg/cardSkip').getComponent(cc.Label).string =
            `月卡免能量:${PlayerManager.Instance.vip.count}次`;
        this.getChildByUrl('bg/cardBtn/normal').active = PlayerManager.Instance.vip.vip_level <= 0;
        this.getChildByUrl('bg/cardBtn/upgrade').active = PlayerManager.Instance.vip.vip_level > 0;
    }

    onBtnClick() {
        GameManager.Instance.state = GameState.Start;
        GameManager.Instance.checkPass(true);

        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIADShareTip);
    }

    async onCardBtnClick() {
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

    onCardSkipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.count > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseVip, token: LoginRequest.token, param: {} },
                this._onVipSuccess.bind(this),
                this._onVipFailed.bind(this),
            );
        }
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        //
        if (0 === GameManager.Instance.isCanAD()) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
            return;
        }
        //
        if (PlayerManager.Instance.vip.count > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseVip, token: LoginRequest.token, param: {} },
                this._onVipSuccess.bind(this),
                this._onVipFailed.bind(this),
            );
            return;
        }
        //
        if (!this.isUse() || this.awaitTime > 0) {
            return;
        }

        GameManager.Instance.sdkState = SDKState.Ad;
        GameManager.Instance.report.adOpen++;

        GameManager.Instance.state = GameState.Pause;
        this.awaitTime = 2.0;

        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            if (1 === data) {
                GameManager.Instance.report.adCount++;
                GameManager.Instance.reportNew.trueAdCount++;
                this.emitUI(UIEventName.UIGame_refreshCarPark);
                UIManager.Instance.DestroyUIView(UIName.UIADShareTip);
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

    _onVipFailed() {
        util.Log('_onVipFailed');
        GameManager.Instance.viewableAdCb();
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);
        this.emitUI(UIControllerName.UIController_UICommonTip2, {
            text: `月卡免能量，今日剩余：${PlayerManager.Instance.vip.count}次`,
        });

        GameManager.Instance.viewableAdCb();

        this.emitUI(UIEventName.UIGame_refreshCarPark);

        this.awaitTime = 2.0;

        UIManager.Instance.DestroyUIView(UIName.UIADShareTip);
    }

    isUse() {
        return true;
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.Instance.sdkState = SDKState.Share;
        GameManager.Instance.report.shareOpen++;
        let index = Math.ceil(Math.random() * 2);
        let id = ShareType.Unlock;
        index = util.clamp(index, 1, 2);
        if (2 === index) {
            id = ShareType.Unlock2;
        }

        if (GameManager.Instance.type === StageType.Day) {
            id = ShareType.UnlockDay;
        }

        SDKAdapter.getInstance().HLDDZ_shareMessage(id, true, (data: number) => {
            if (1 === data) {
                //
                SDKAdapter.getInstance().HLDDZ_onEnterFromShareLink(() => {
                    GameManager.Instance.sdkState = SDKState.None;
                    SoundManager.Instance.ResumeMusic();
                    this.emitUI(UIEventName.UIGame_refreshShareCar);

                    UIManager.Instance.DestroyUIView(UIName.UIADShareTip);
                });
                //
                GameManager.Instance.sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                SDKAdapter.getInstance().HLDDZ_showShareRewardsGuide();
            } else if (0 === data) {
                GameManager.Instance.sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                this.emitUI(UIControllerName.UIController_UIShareTip);
            }

            GameManager.Instance.viewableAdCb();
        });
    }

    update(dt: number) {
        super.update(dt);

        this.awaitTime -= dt;
    }
}
