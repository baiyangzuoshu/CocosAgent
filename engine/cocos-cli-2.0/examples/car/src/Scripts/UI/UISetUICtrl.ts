import { quietLog } from "../../platform/log";
import { MD5 } from '../../FrameWork/Lib/MD5';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { GameState, NetRequestCode, SoundID, StageType, UIControllerName, UIEventName, UIName } from '../Constant';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';

export default class UISetUICtrl extends UIComponent {
    private soundState = false;
    private musicState = false;
    private shakeState = false;
    private helpState = false;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        cc.audioEngine.setMusicVolume(1);
        cc.audioEngine.setEffectsVolume(1);

        this.musicState = SoundManager.Instance.GetMusicMute();
        this.soundState = SoundManager.Instance.GetSoundMute();
        this.shakeState = SoundManager.Instance.GetShakeMute();
        this.helpState = PlayerManager.Instance.help;

        if (!SDKAdapter.getInstance().isMiniGame() || SDKAdapter.getInstance().isMiniPCGame()) {
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            const helpNode = this.getChildByUrl('bg/help');
            musicNode.setPosition(cc.v3(-63, 78));
            effectNode.setPosition(cc.v3(-63, -10));
            helpNode.setPosition(cc.v3(-63, -95));

            shakeNode.active = false;
        } else {
            // minigame
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            const helpNode = this.getChildByUrl('bg/help');
            musicNode.setPosition(cc.v3(-63, 78));
            effectNode.setPosition(cc.v3(-63, 0));
            shakeNode.setPosition(cc.v3(-63, -65));
            helpNode.setPosition(cc.v3(-63, -125));
        }

        this._refreshStates();
        this._addEventListeners();

        this.AddButtonListener('bg/mainBtn', this.clickMainBtn, this);
        this.AddButtonListener('bg/battleBtn', this._onBtnQuit, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    showGameSet() {
        this.getChildByUrl('bg/mainBtn').active = true;
        this.getChildByUrl('bg/battleBtn').active = true;
    }

    clickMainBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        let mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            mapID = GameManager.Instance.dayStageID;
        }
        //
        GameManager.Instance.report.mapID = mapID;
        GameManager.Instance.report.pass = 0;
        GameManager.Instance.report.gkCount = 1;
        GameManager.Instance.reportNew.pass = 1;
        GameManager.Instance.report.time = Math.floor(GameManager.Instance.time);
        const park = GameManager.Instance.report.restartPark + GameManager.Instance.report.lockPard;
        if (park >= 3) {
            GameManager.Instance.report.abnormal_status_type = 3; //玩家卡关时主动退出关卡
            GameManager.Instance.reportNew.abnormal_status_type = 4;
        } else {
            GameManager.Instance.report.abnormal_status_type = 4; //玩家正常情况主动退出关卡
            GameManager.Instance.reportNew.abnormal_status_type = 5;
        }
        GameManager.Instance.gameResultReport();
        //
        const val = `${GameManager.Instance.gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        if (GameManager.Instance.type === StageType.Day) {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.SignResult,
                    token: LoginRequest.token,
                    param: { token, 'win': 0, 'ad': GameManager.Instance.reportADCount },
                },
                this._onDayPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        } else {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.Result,
                    token: LoginRequest.token,
                    param: { token, 'win': 0, 'ad': GameManager.Instance.reportADCount },
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        }
        //
        GameControl.Instance.reset();
        UIManager.Instance.removeAllUI();

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    _onDayPlaySuccess(res: unknown) {
        util.Log(res);
    }

    _onPlaySuccess(res: unknown) {
        util.Log(res);
    }

    _onPlayFailed(res: unknown) {
        util.Log(res);
    }

    private _refreshStates(): void {
        this._refreshMusicState();
        this._refreshSoundState();
        this._refreshShakeState();
        this._refreshHelpState();
    }

    private _refreshMusicState(): void {
        this.getChildByUrl('bg/music/on').active = this.musicState;
        this.getChildByUrl('bg/music/off').active = !this.musicState;
    }

    private _refreshSoundState(): void {
        this.getChildByUrl('bg/effect/on').active = this.soundState;
        this.getChildByUrl('bg/effect/off').active = !this.soundState;
    }

    private _refreshShakeState(): void {
        this.getChildByUrl('bg/shake/on').active = this.shakeState;
        this.getChildByUrl('bg/shake/off').active = !this.shakeState;
    }

    private _refreshHelpState(): void {
        this.getChildByUrl('bg/help/on').active = this.helpState;
        this.getChildByUrl('bg/help/off').active = !this.helpState;
    }

    private _addEventListeners(): void {
        this.AddButtonListener('bg/closeBtn', this._onBtnQuit, this);
        this.AddButtonListener('bg/music/event', this._onToggleMusic, this);
        this.AddButtonListener('bg/effect/event', this._onToggleSound, this);
        this.AddButtonListener('bg/shake/event', this._onToggleShake, this);
        this.AddButtonListener('bg/help/event', this._onToggleHelp, this);
    }

    private _onBtnQuit(): void {
        GameManager.Instance.state = GameState.Start;
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UISet);
    }

    private _onToggleMusic(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.musicState = !this.musicState;

        this._refreshMusicState();

        SoundManager.Instance.SetMusicMute(this.musicState);
    }

    private _onToggleSound(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.soundState = !this.soundState;

        this._refreshSoundState();

        SoundManager.Instance.SetSoundMute(this.soundState);
    }

    private _onToggleShake(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.shakeState = !this.shakeState;

        this._refreshShakeState();

        SoundManager.Instance.SetShakeMute(this.shakeState);
    }

    private _onToggleHelp(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.helpState = !this.helpState;

        this._refreshHelpState();

        PlayerManager.Instance.help = this.helpState;

        LoginRequest.requestStart(
            { msgId: NetRequestCode.SetHelp, token: LoginRequest.token, param: { 'id': this.helpState ? 1 : 0 } },
            this._onHelpSuccess.bind(this),
            this._onHelpFailed.bind(this),
        );

        this.emitUI(UIEventName.UIGame_refreshAllCarColor);
    }

    _onHelpSuccess() {
        quietLog('_onHelpSuccess');
    }

    _onHelpFailed() {
        quietLog('_onHelpFailed');
    }
}
