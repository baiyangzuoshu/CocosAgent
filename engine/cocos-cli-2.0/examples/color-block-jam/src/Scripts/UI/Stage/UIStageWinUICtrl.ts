import { gameStorage } from '@cocos/runtime/web'
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    AccountType,
    Items,
    ModeSwitchRuleShownKey,
    ModelEvent,
    ModelName,
    SDKState,
    ShareType,
    SoundID,
    UIControllerName,
    UIEventName,
    UIName,
} from '../../Constant';
import type CasualData from '../../DataModel/CasualData';
import DataManager from '../../Manager/DataManager';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { ErrorResponse, ShareResponse, WinResponse } from '../../types';

export default class UIStageWinUICtrl extends UIPop {
    private awaitBtnTime = 0;
    private resultReady = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.init(UIName.UIStageWin);
        const accountType = PlayerManager.getInstance().HLDDZ_user.accountType;
        this.getChildByUrl('bg/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('bg/shareBtn/wx').active = accountType === AccountType.WeChat;
        this.getChildByUrl('bg').active = false;

        this.AddButtonListener('bg/mainBtn', this.onMainBtnClick, this);
        this.AddButtonListener('bg/battleBtn', this.onBattleBtnClick, this);
        this.AddButtonListener('bg/shareBtn', this.onShareBtnClick, this);

        this.addUIEventListener(ModelEvent.CasualResultSuccess, this.onResultSuccess, this);
        this.addUIEventListener(ModelEvent.CasualResultFail, this.onResultFailed, this);
        this.addUIEventListener(ModelEvent.CasualPlaySuccess, this.onPlaySuccess, this);
        this.addUIEventListener(ModelEvent.CasualPlayFail, this.onPlayFailed, this);
        this.addUIEventListener(ModelEvent.CasualShareSuccess, this.onShareSuccess, this);
        this.addUIEventListener(ModelEvent.CasualShareFail, this.onShareFailed, this);

        const casualData = DataManager.getInstance().getModel(ModelName.CasualData) as CasualData;
        casualData.netResult();
    }

    update(dt: number) {
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }

    private onResultSuccess(res: WinResponse) {
        if (res['cheat'] === 1) {
            GameManager.getInstance().isWin = false;
            this.getChildByUrl('bg').active = false;
            this.emitUI(UIControllerName.UIController_uiCommon, {
                type: 1,
                texts: [],
                fromData: 'dataCheat',
            });
            return;
        }

        this.resultReady = true;
        this.getChildByUrl('bg').active = true;
        SoundManager.Instance.PlaySound(SoundID.win);
        const second = Math.floor(res['pass_time'] / 60);
        const s = res['pass_time'] % 60;
        if (second > 0) {
            this.getChildByUrl('bg/time').getComponent(cc.Label).string = `通关用时${second}分${s}秒`;
        } else {
            this.getChildByUrl('bg/time').getComponent(cc.Label).string = `通关用时${s}秒`;
        }

        this.getChildByUrl('bg/percent').getComponent(cc.Label).string = `${res['percent']}%`;
    }

    private onResultFailed(response: ErrorResponse) {
        this.getChildByUrl('bg').active = true;
        SoundManager.Instance.PlaySound(SoundID.win);
        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: response['code'] > 70000 ? response['msg'] : '网络异常，请检查网络！',
        });
    }

    private shouldShowBattleGuide(): boolean {
        const player = PlayerManager.getInstance();
        return (
            player.isModeGuideEnabledFor(1) &&
            player.getCurrentPassStage() >= player.unlock_other_mode_stage &&
            gameStorage().getItem(`${ModeSwitchRuleShownKey}_${player.role_id}`) !== '1'
        );
    }

    private returnToMainWithBattleGuide() {
        GameControl.Instance.reset();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        this.closeSelf();
        this.emitUI(UIControllerName.UIController_uiMain, { showModeGuide: true });
    }

    private onMainBtnClick() {
        if (this.awaitBtnTime > 0) return;
        this.awaitBtnTime = 2;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.shouldShowBattleGuide()) {
            this.returnToMainWithBattleGuide();
            return;
        }

        GameControl.Instance.reset();
        UIManager.Instance.DestroyUIView(UIName.UIGame);

        this.closeSelf(UIControllerName.UIController_uiMain);
    }

    private onBattleBtnClick() {
        if (!this.resultReady || this.awaitBtnTime > 0) return;
        this.awaitBtnTime = 2;
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.shouldShowBattleGuide()) {
            this.returnToMainWithBattleGuide();
            return;
        }
        const player = PlayerManager.getInstance();
        if (!player.hasCasualCake()) {
            this.awaitBtnTime = 0;
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '蛋糕不足!' });
            this.emitUI(UIControllerName.UIController_UICake);
            return;
        }

        const casualData = DataManager.getInstance().getModel(ModelName.CasualData) as CasualData;
        casualData.netPlay();
    }

    private onPlaySuccess() {
        this.closeSelf();
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    private onPlayFailed(response: ErrorResponse) {
        this.awaitBtnTime = 0;
        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: response['code'] > 70000 ? response['msg'] : '进入关卡失败，请重新尝试！',
        });
    }

    private onShareBtnClick() {
        if (!this.resultReady || this.awaitBtnTime > 0) return;
        this.awaitBtnTime = 2;
        SoundManager.Instance.PlaySound(SoundID.point);
        GameManager.getInstance().sdkState = SDKState.Share;
        GameManager.getInstance().report.shareOpen++;

        const mapID = PlayerManager.getInstance().getMapID();
        const realShare = false; //SDKAdapter.getInstance().isMiniGame();
        SDKAdapter.getInstance().HLDDZ_shareMessage2({
            id: ShareType.Win,
            realShare,
            extraStr: `${mapID - 1}`,
            shareParams: `${mapID - 1}`,
            cb: (data: number) => {
                GameManager.getInstance().sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                util.Log(data);
                if (data === 0) {
                    util.Log(data);
                } else {
                    util.Log(data);
                }
            },
        });
    }

    private onShareSuccess(response: ShareResponse) {
        const rewards = response['show']?.length ? response['show'] : response['items'];
        const cake = rewards?.find(item => item['id'] === Items.Cake);
        if (!cake) {
            this.onShareFailed({ msgId: '', msg: '分享奖励数据异常', code: 0 });
            return;
        }
        this.emitUI(UIControllerName.UIController_UICakeReward, { add: cake.num });
        this.emitUI(UIEventName.UIMain_refreshShareBtn);
        this.closeSelf();
    }

    private onShareFailed(response: ErrorResponse) {
        this.awaitBtnTime = 0;
        console.error('CasualShareFailed', response);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '分享失败，请重新分享' });
    }
}
