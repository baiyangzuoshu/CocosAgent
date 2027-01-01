import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    ModelEvent,
    UIControllerName,
    UIEventName,
    UIName,
    SoundID,
    SDKState,
    TipText,
    ModelName,
    NetRequestCode,
} from '../../Constant';
import type ChallengeData from '../../DataModel/ChallengeData';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { ErrorResponse, dailyshowResponse, ItemUseResponse } from '../../types';

export default class UIChallengeFailUICtrl extends UIPop {
    private player = PlayerManager.getInstance();
    private difftime!: number;
    private diffDays!: number;
    private countDownChallangeLabel!: cc.Label; //挑战赛
    private challangeTime!: number; //挑战赛时间
    private TbGloba = JsonManager.getInstance().getGlobalData(); //全局表
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeFail);

        this.addUIEventListener(ModelEvent.ChallengeAdFail, this.ChallengeAdFail, this);
        this.addUIEventListener(ModelEvent.ChallengeAdSuccess, this.ChallengeAdSuccess, this);

        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/adBtn', this.onADClick, this);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
        this.getChildByUrl('bg/adBtn').active = false;
    }

    ChallengeAdFail(error: ErrorResponse) {
        util.Log('ChallengeAdFail', error);
    }

    ChallengeAdSuccess() {
        this.emitUI(UIControllerName.UIController_uiChallengeReg);
        this.emitUI(UIEventName.UIMain_setChallenge);

        this.closeSelf();
    }

    start() {
        this.challengeShow();
    }

    challengeShow() {
        this.challangeTime = this.player.getDailyshow()['reset_time'];
        this.countDownChallangeLabel = this.getChildByUrl('bg/main/bg/countDown').getComponent(cc.Label);
        const serverTime = PlayerManager.getInstance().getServerTime();
        this.difftime = PlayerManager.getInstance().getDiffTime();
        this.diffDays = this.challangeTime - serverTime - 1;
        util.Log('挑战赛倒计时', this.diffDays);
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            this.unschedule(this.countdownChallenge);
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.diffDays);
            this.schedule(this.countdownChallenge, 1);
            this.getChildByUrl('bg/adBtn').active = !util.isAppPCGame();
        } else {
            this.countDownChallangeLabel.string = '00:00:00';
            this.getChildByUrl('bg/adBtn').active = false;
        }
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
        const dataModel = DataManager.getInstance().getModel(ModelName.ChallengeData) as ChallengeData;
        dataModel.netResetTime();
    }

    private countdownChallenge() {
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.diffDays = this.challangeTime - currentTime;
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.diffDays);
        } else {
            this.unschedule(this.countdownChallenge);
            this.countDownChallangeLabel.string = '00:00:00';
        }
    }

    //报名
    setHTTPPlay() {
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.dailyshow,
                param: { 'id': 0 },
            },
            this._ondailyshowSuccess.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
    }

    /**
     * 报名成功
     * @param data //服务器返回参数
     */
    _ondailyshowSuccess(data: dailyshowResponse) {
        this.player.setDailyshow(data);
        this.emitUI(UIControllerName.UIController_uiChallengeLoading);
        this.onCloseClick();
    }

    //报名失败
    _onMapPlayRewardFailed(res: ErrorResponse) {
        util.Log('_setPlayFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
