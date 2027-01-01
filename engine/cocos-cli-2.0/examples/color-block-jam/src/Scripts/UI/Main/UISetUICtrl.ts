import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    LLKVersion,
    GameState,
    ModelLevel,
    UIName,
    UIControllerName,
    GameType,
    SoundID,
    D3Path,
    D2Path,
    ModelName,
    NetRequestCode,
    SeverIPs,
    UIEventName,
} from '../../Constant';
import type SetData from '../../DataModel/SetData';
import DataManager from '../../Manager/DataManager';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import SDKAdapter from '../../SDKAdapter';
import type { WinRequest, WinResponse, ErrorResponse } from '../../types';

export default class UISetUICtrl extends UIPop {
    private soundState = false;
    private musicState = false;
    private shakeState = false;
    private helpState = false;
    private type = 0;
    private isDeletingRole = false;
    private isChangingRole = false;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UISet);
        cc.audioEngine.setMusicVolume(0.8);
        cc.audioEngine.setEffectsVolume(1);
        this.getChildByUrl('bg').active = true;
        this.getChildByUrl('bg2').active = false;
        const canUseTestRoleActions = HttpManager.address !== SeverIPs.official;
        this.getChildByUrl('bg/deleteBtn').active = canUseTestRoleActions;
        this.getChildByUrl('bg/switchBtn').active = canUseTestRoleActions;
        const version = this.getChildByUrl('bg/version').getComponent(cc.Label);
        if (canUseTestRoleActions) {
            version.fontSize = 24;
            version.node.x = 206;
        }
        version.string = LLKVersion;

        if (GameManager.getInstance().state !== GameState.Await) {
            GameManager.getInstance().state = GameState.Pause;
        }

        this.musicState = SoundManager.Instance.GetMusicMute();
        this.soundState = SoundManager.Instance.GetSoundMute();
        this.shakeState = SoundManager.Instance.GetShakeMute();
        this.helpState = PlayerManager.getInstance().help === 1;

        this._refreshStates();
        this._addEventListeners();
        this.addUIEventListener(UIEventName.UISet_deleteRole, this._deleteRole, this);

        this.AddButtonListener('bg/battleBtn', this._onBtnQuit, this);
        this.AddButtonListener('bg/mainBtn', this.clickMainBtn, this);
        this.AddButtonListener('bg2/mainBtn', this.mainBtn, this);
        this.AddButtonListener('bg2/battleBtn', this._onBtnQuit, this);
    }

    testState() {
        if (1 === this.type) {
            return this.initState();
        }

        if (!SDKAdapter.getInstance().isMiniGame() || SDKAdapter.getInstance().isMiniPCGame()) {
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            const skinNode = this.getChildByUrl('bg/skin');
            musicNode.setPosition(cc.v3(-120, 88));
            effectNode.setPosition(cc.v3(-120, -30));
            skinNode.setPosition(cc.v3(-120, -148));

            shakeNode.active = false;
        } else {
            // minigame
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            const skinNode = this.getChildByUrl('bg/skin');
            musicNode.setPosition(cc.v3(-120, 148));
            effectNode.setPosition(cc.v3(-120, 30));
            shakeNode.setPosition(cc.v3(-120, -88));
            skinNode.setPosition(cc.v3(-120, -203));
        }
    }

    initState() {
        this.getChildByUrl('bg/skin').active = false;
        if (!SDKAdapter.getInstance().isMiniGame() || SDKAdapter.getInstance().isMiniPCGame()) {
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            musicNode.setPosition(cc.v3(-120, 38));
            effectNode.setPosition(cc.v3(-120, -98));

            shakeNode.active = false;
        } else {
            // minigame
            const musicNode = this.getChildByUrl('bg/music');
            const effectNode = this.getChildByUrl('bg/effect');
            const shakeNode = this.getChildByUrl('bg/shake');
            musicNode.setPosition(cc.v3(-120, 88));
            effectNode.setPosition(cc.v3(-120, -30));
            shakeNode.setPosition(cc.v3(-120, -148));
        }
    }

    initData(t = 0) {
        this.getChildByUrl('bg/mainBtn').active = t === 1;
        this.getChildByUrl('bg/battleBtn').active = t === 1;
        this.getChildByUrl('bg/version').active = 0 === t;
        this.type = t;

        //this.initState();
        this.testState();

        const daily = PlayerManager.getInstance().getDailyshow();
        let index = 1;
        if (PlayerManager.getInstance().canGodModel()) {
            index = 5;
            if (daily && daily['start_stage'] > 0) {
                index = 6;
                if (
                    PlayerManager.getInstance().getLastWin() > 0 &&
                    PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
                ) {
                    index = 8;
                }
            } else if (
                PlayerManager.getInstance().getLastWin() > 0 &&
                PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
            ) {
                index = 7;
            }
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() <= 0) {
            index = 3;
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() > 0) {
            index = 4;
        } else if (
            PlayerManager.getInstance().getLastWin() > 0 &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
        ) {
            index = 2;
        }

        this.getChildByUrl(`bg2/${index}`).active = true;
        this.getChildByUrl('bg2/2/1').active = PlayerManager.getInstance().getLastWin() === 1;
        this.getChildByUrl('bg2/2/2').active = PlayerManager.getInstance().getLastWin() === 2;
        this.getChildByUrl('bg2/2/3').active = PlayerManager.getInstance().getLastWin() >= 3;

        this.getChildByUrl('bg2/4/43/1').active = PlayerManager.getInstance().getLastWin() === 1;
        this.getChildByUrl('bg2/4/43/2').active = PlayerManager.getInstance().getLastWin() === 2;
        this.getChildByUrl('bg2/4/43/3').active = PlayerManager.getInstance().getLastWin() >= 3;

        this.getChildByUrl('bg2/7/43/1').active = PlayerManager.getInstance().getLastWin() === 1;
        this.getChildByUrl('bg2/7/43/2').active = PlayerManager.getInstance().getLastWin() === 2;
        this.getChildByUrl('bg2/7/43/3').active = PlayerManager.getInstance().getLastWin() >= 3;

        this.getChildByUrl('bg2/8/43/1').active = PlayerManager.getInstance().getLastWin() === 1;
        this.getChildByUrl('bg2/8/43/2').active = PlayerManager.getInstance().getLastWin() === 2;
        this.getChildByUrl('bg2/8/43/3').active = PlayerManager.getInstance().getLastWin() >= 3;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    clickMainBtn() {
        if (GameManager.getInstance().state === GameState.Await) {
            this.exit();
            return;
        }
        this.getChildByUrl('bg').active = false;

        if (PlayerManager.getInstance().type === GameType.Stage) {
            this.closeSelf();
            this.emitUI(UIControllerName.UIController_UIStageBack);
            return;
        }

        this.getChildByUrl('bg2').active = true;
    }

    mainBtn() {
        if (GameManager.getInstance().state === GameState.Await) {
            this.exit();
            return;
        }

        this.getChildByUrl('bg2/mainBtn').getComponent(cc.Button).enabled = false;
        this.getChildByUrl('bg2/battleBtn').getComponent(cc.Button).enabled = false;
        //
        this.netFail();
    }

    netFail() {
        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 3;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();

        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        const params: WinRequest = {
            'win': 0,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            this._onWinSuccess.bind(this),
            this._onWinFailed.bind(this),
        );
    }

    exit() {
        this.getChildByUrl('bg2/mainBtn').getComponent(cc.Button).enabled = false;
        this.getChildByUrl('bg2/battleBtn').getComponent(cc.Button).enabled = false;

        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);

        this.emitUI(UIControllerName.UIController_uiMain);

        if (GameManager.getInstance().start_stage > 0 && GameManager.getInstance().state === GameState.Pause) {
            this.emitUI(UIControllerName.UIController_uiChallengeFailMain);
        }

        GameControl.Instance.reset();
    }

    _onWinSuccess(res: WinResponse) {
        util.Log(res);
        if (PlayerManager.getInstance().type !== GameType.Stage) {
            PlayerManager.getInstance().last_win = res['last_win'];
        }
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        GameManager.getInstance().godAdd = 0;
        //
        this.exit();
    }

    _onWinFailed(res: ErrorResponse) {
        console.error('WinFailed', res);
        this.getChildByUrl('bg2/mainBtn').getComponent(cc.Button).enabled = true;
        this.getChildByUrl('bg2/battleBtn').getComponent(cc.Button).enabled = true;
        this.exit();
    }

    private _refreshStates(): void {
        this._refreshMusicState();
        this._refreshSoundState();
        this._refreshShakeState();
        this._refreshSkinState();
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

    private _refreshSkinState(): void {
        this.getChildByUrl('bg/skin/on').active = this.helpState;
        this.getChildByUrl('bg/skin/off').active = !this.helpState;
    }

    private _addEventListeners(): void {
        this.AddButtonListener('bg/closeBtn', this._onBtnQuit, this);
        if (HttpManager.address !== SeverIPs.official) {
            this.AddButtonListener('bg/deleteBtn', this._onDeleteBtnClick, this);
            this.AddButtonListener('bg/switchBtn', this._onSwitchBtnClick, this);
        }
        this.AddButtonListener('bg/music/event', this._onToggleMusic, this);
        this.AddButtonListener('bg/effect/event', this._onToggleSound, this);
        this.AddButtonListener('bg/shake/event', this._onToggleShake, this);
        this.AddButtonListener('bg/skin/event', this._onToggleHelp, this);
    }

    private _onDeleteBtnClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiCommon, {
            type: 1,
            texts: ['确认删除账号？', '删除后账号数据将无法恢复', '确定要继续吗？'],
            fromData: 'deleteRole',
        });
    }

    private _onSwitchBtnClick(): void {
        if (this.isChangingRole) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.isChangingRole = true;
        const switchBtn = this.getChildByUrl('bg/switchBtn')?.getComponent(cc.Button);
        if (switchBtn) {
            switchBtn.interactable = false;
        }

        HttpManager.Instance.request<unknown, Record<string, never>>(
            {
                msgId: NetRequestCode.changeRole,
                param: {},
            },
            this._onSwitchRoleSuccess.bind(this),
            this._onSwitchRoleFailed.bind(this),
        );
    }

    private _onSwitchRoleSuccess(): void {
        this.isChangingRole = false;
        this.closeSelf();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '角色切换成功' });
    }

    private _onSwitchRoleFailed(response: ErrorResponse): void {
        this.isChangingRole = false;
        const switchBtn = this.getChildByUrl('bg/switchBtn')?.getComponent(cc.Button);
        if (switchBtn) {
            switchBtn.interactable = true;
        }

        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: response.code > 0 && response.msg ? response.msg : '网络异常，请检查网络！',
        });
    }

    private _deleteRole(): void {
        if (this.isDeletingRole) {
            return;
        }

        this.isDeletingRole = true;
        const deleteBtn = this.getChildByUrl('bg/deleteBtn')?.getComponent(cc.Button);
        if (deleteBtn) {
            deleteBtn.interactable = false;
        }

        HttpManager.Instance.request<unknown, Record<string, never>>(
            {
                msgId: NetRequestCode.deleteRole,
                param: {},
            },
            this._onDeleteRoleSuccess.bind(this),
            this._onDeleteRoleFailed.bind(this),
        );
    }

    private _onDeleteRoleSuccess(): void {
        this.isDeletingRole = false;
        HttpManager.token = '';
        this.closeSelf();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '账号删除成功' });
    }

    private _onDeleteRoleFailed(response: ErrorResponse): void {
        this.isDeletingRole = false;
        const deleteBtn = this.getChildByUrl('bg/deleteBtn')?.getComponent(cc.Button);
        if (deleteBtn) {
            deleteBtn.interactable = true;
        }

        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: response.code > 0 && response.msg ? response.msg : '网络异常，请检查网络！',
        });
    }

    private _onBtnQuit(): void {
        if (GameManager.getInstance().state === GameState.Pause) {
            GameManager.getInstance().state = GameState.Start;
        }
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeSelf();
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
        this._refreshSkinState();
        PlayerManager.getInstance().help = this.helpState ? 1 : 0;
        SpriteAtlasManager.getInstance().path = PlayerManager.getInstance().help === 1 ? D3Path : D2Path;
        const setData = DataManager.getInstance().getModel(ModelName.SetData) as SetData;
        setData.netHelp(PlayerManager.getInstance().help);

        SpriteAtlasManager.getInstance().loadDoorSpriteAtlas();
        SpriteAtlasManager.getInstance().loadFangkuaiSpriteAtlas();
        SpriteAtlasManager.getInstance().preloadStageRes(PlayerManager.getInstance().getMapID());
    }
}
