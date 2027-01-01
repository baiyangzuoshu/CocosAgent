import { quietLog } from "../../platform/log";
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SeverIPs, SoundID, UIControllerName, UIName } from '../Constant';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import { type NetPlay, type TRole } from '../types';

export class UILoginUICtrl extends UIComponent {
    private btnLogin!: cc.Button;
    private editbox_address!: cc.EditBox;
    private editbox_userName!: cc.EditBox;


    onLoad(): void {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        // 初始化按钮和输入框的引用
        this.btnLogin = this.getChildByUrl('loginBtn').getComponent(cc.Button);
        this.editbox_address = this.getChildByUrl('address/New EditBox').getComponent(cc.EditBox);
        this.editbox_userName = this.getChildByUrl('user/New EditBox').getComponent(cc.EditBox);
        //

        this.editbox_address.string = SeverIPs.Test;
        this.editbox_address.enabled = false;
        this.AddButtonListener('loginBtn', this.clickLogin, this);
        for (let i = 1; i <= 3; i++) {
            const toggle = this.getChildByUrl('New ToggleContainer/toggle' + i);
            toggle.active = i === 2;
            if (toggle.active) toggle.getComponent(cc.Toggle).isChecked = true;
        }
    }

    protected adaptPC() {
        this.getChildByUrl('bg').scale = 1.5;
        this.node.scale = 1.0;
    }

    public clickLogin(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.btnLogin && !this.btnLogin.interactable) return;

        this._enableBtnLogin(false);
        this._startLogin();
    }

    /**
     * 启用或禁用登录按钮
     * @param enable - 是否启用
     */
    private _enableBtnLogin(enable: boolean): void {
        if (this.btnLogin) {
            this.btnLogin.interactable = enable;
        }
    }

    /**
     * 开始登录流程
     */
    private _startLogin(): void {
        if (!this.editbox_address || !this.editbox_userName) {
            return;
        }

        const address = SeverIPs.Test;
        const name = this.editbox_userName.string.trim();
        if (!address) {
            util.Log('Address is empty');
            this._enableBtnLogin(true);
            return;
        }

        if (!name) {
            util.Log('Name is empty');
            this._enableBtnLogin(true);
            return;
        }
        // 验证用户名格式（假设格式为：XXX_X_X）
        const splitList = name.split('_');
        if (splitList.length < 3) {
            util.Log('Invalid username format');
            this._enableBtnLogin(true);
            return;
        }
        // 生成签名并请求登录
        const token = 'token';
        LoginRequest.setAddress(address);

        const params = {
            'userid': name,
            'sessionkey': PlayerManager.Instance.HLDDZ_user.sessionKey,
            'name': PlayerManager.Instance.HLDDZ_user.nickName,
            'openid': name,
            'avatar': '',
        };

        LoginRequest.requestStart(
            { msgId: NetRequestCode.Login, token, param: params },
            this._onLoginSuccess.bind(this),
            this._onLoginFailed.bind(this),
        );
    }

    /**
     * 登录成功后的处理逻辑
     */
    private async _onLoginSuccess(res: unknown): Promise<void> {
        const responseData: { token: string; role: TRole; items: [] } = res as {
            token: string;
            role: TRole;
            items: [];
        };
        util.Log(responseData);
        LoginRequest.token = responseData['token'];
        PlayerManager.Instance.setMapID(responseData['role']['stage']);
        for (const item of responseData['items']) {
            const v: { id: number; num: number } = item;
            if (v['id'] === 10001) {
                PlayerManager.Instance.curGold = v['num'];
            }
            PlayerManager.Instance.setItem(v['id'], v['num']);
        }

        PlayerManager.Instance.share_game = responseData['role']['share_game'];
        PlayerManager.Instance.share_sign = responseData['role']['share_sign'];
        PlayerManager.Instance.sign_item = responseData['role']['sign_item'];
        PlayerManager.Instance.magic[responseData['role']['game_item']] = 1;
        PlayerManager.Instance.rewardTag = responseData['role']['bufa'] || 0;
        if (PlayerManager.Instance.sign_item > 0) {
            if (PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] > 0) {
                PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] = 2;
            } else {
                PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] = 1;
            }
        }

        if (responseData['role']['sign_item'] >= 0) {
            PlayerManager.Instance.sign_model = 1;
        }

        PlayerManager.Instance.showPicture = responseData['role']['picture'] || 50010;
        PlayerManager.Instance.max_stage = responseData['role']['max_stage']; //通关ID
        PlayerManager.Instance.help = responseData['role']['on_off'] === 1;
        util.Log(PlayerManager.Instance.curGold, PlayerManager.Instance.magic);

        if (1 === PlayerManager.Instance.getMapID()) {
            await MapManager.Instance.loadCarPrefab();
            await SpriteAtlasManager.Instance.loadCarPrefab();
            if (SeverIPs.official === HttpRequest.address) {
                LoginRequest.requestStart(
                    {
                        msgId: NetRequestCode.Game,
                        token: LoginRequest.token,
                        param: { 'id': PlayerManager.Instance.getMapID() },
                    },
                    this._onGameSuccess.bind(this),
                    this._onGameFailed.bind(this),
                );
            } else {
                LoginRequest.requestStart(
                    {
                        msgId: NetRequestCode.Play,
                        token: LoginRequest.token,
                        param: { 'id': PlayerManager.Instance.getMapID() },
                    },
                    this._onPlaySuccess.bind(this),
                    this._onPlayFailed.bind(this),
                );
            }
        } else {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.Stage, token: LoginRequest.token, param: {} },
                this._onStageSuccess.bind(this),
                this._onStageFailed.bind(this),
            );
        }

        UIManager.Instance.DestroyUIView(UIName.UILogin);

        //
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Report, token: LoginRequest.token, param: { 'data': '2', 'type': 1 } },
            () => {
                util.Log('s');
            },
            () => {
                util.Log('s');
            },
        );
        //
        if (SoundManager.Instance.GetMusicMute()) {
            SDKAdapter.getInstance().HLDDZ_PlayMusic('Music/game', true);
        }
    }

    _onStageSuccess(res: unknown) {
        const responseData: { map: { stage_id: number; map: string }[]; max_stage: number } = res as {
            map: { stage_id: number; map: string }[];
            max_stage: number;
        };
        util.Log('_onStageSuccess', responseData['map']);

        for (const k of responseData['map']) {
            if (k['map'] !== '[]' && k['map'] !== '') {
                GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('maxMapID id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    _onStageFailed(err: unknown) {
        util.Log(err);
    }

    async _onGameSuccess(res: unknown) {
        const responseData: {
            map: NetPlay[];
            stage: number;
            max_stage: number;
            current_stage: number;
            end_time: number;
        } = res as { map: NetPlay[]; stage: number; max_stage: number; current_stage: number; end_time: number };

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                    PlayerManager.Instance.setMapID(k['stage_id']);
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];

        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onGameFailed(err: unknown) {
        util.Log(err);
    }

    async _onPlaySuccess(res: unknown) {
        const responseData: {
            map: NetPlay[];
            stage: number;
            max_stage: number;
            current_stage: number;
            end_time: number;
        } = res as { map: NetPlay[]; stage: number; max_stage: number; current_stage: number; end_time: number };

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];

        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }

    /**
     * 登录失败后的处理逻辑
     */
    private _onLoginFailed(): void {
        util.Log('Login failed');
        this._enableBtnLogin(true);
    }
}
