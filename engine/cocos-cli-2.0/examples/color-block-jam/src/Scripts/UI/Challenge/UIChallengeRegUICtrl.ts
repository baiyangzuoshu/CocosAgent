import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { NetRequestCode, UIEventName, UIControllerName, SoundID, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import type { dailyshowResponse, ItemUseResponse, ErrorResponse } from '../../types';

export default class UIChallengeRegUICtrl extends UIPop {
    private player = PlayerManager.getInstance();
    private difftime!: number;
    private diffDays!: number;
    private countDownChallangeLabel!: cc.Label; //挑战赛
    private challangeTime!: number; //挑战赛时间
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeReg);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.AddButtonListener('bg/startBtn', this.onStartClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.challengeShow();
    }

    challengeShow() {
        const tomorrowZeroTimestamp = new Date(new Date().setDate(new Date().getDate() + 1)).setHours(0, 0, 0, 0);
        this.challangeTime = tomorrowZeroTimestamp / 1000;
        this.countDownChallangeLabel = this.getChildByUrl('bg/main/bg/countDown').getComponent(cc.Label);

        const serverTime = PlayerManager.getInstance().getServerTime();
        this.difftime = PlayerManager.getInstance().getDiffTime();
        this.diffDays = this.challangeTime - serverTime - 1;
        util.Log('挑战赛倒计时', this.diffDays);
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            this.unschedule(this.countdownChallenge);
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.diffDays);
            this.schedule(this.countdownChallenge, 1);
        } else {
            this.scheduleOnce(() => {
                this.HTTPcountDownChallenge();
            }, 1);
        }
    }

    private countdownChallenge() {
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.diffDays = this.challangeTime - currentTime;
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.diffDays);
        } else {
            this.unschedule(this.countdownChallenge);
            this.HTTPcountDownChallenge();
        }
    }

    HTTPcountDownChallenge() {
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            { msgId: NetRequestCode.dailyshow, param: { 'id': 0 } },
            this.successCountdownChallenge.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
    }

    successCountdownChallenge(data: dailyshowResponse) {
        PlayerManager.getInstance().setReset_time(data['reset_time']);
        this.challengeShow();
        this.emitUI(UIEventName.UIMain_setChallenge);
    }

    _onMapPlayRewardFailed(res: ErrorResponse) {
        util.Log('MapPlayRewardFailed', res);
    }

    //报名
    setHTTPPlay() {
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            { msgId: NetRequestCode.dailyplay, param: { 'id': 0 } },
            this._setPlaySuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    /**
     * 报名成功
     * @param data //服务器返回参数
     */
    _setPlaySuccess(data: dailyshowResponse) {
        this.player.setDailyshow(data);
        if (PlayerManager.getInstance().chaGuide === 1) {
            this.emitUI(UIControllerName.UIController_uiChallageRule, 'First');
        } else {
            this.emitUI(UIControllerName.UIController_uiChallengeLoading);
        }

        this.onCloseClick();
    }

    //报名失败
    _setPlayFailed(res: ErrorResponse) {
        util.Log('_setPlayFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    onStartClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setHTTPPlay();
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
