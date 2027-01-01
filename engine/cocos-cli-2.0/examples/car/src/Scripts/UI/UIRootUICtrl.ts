import { guest, local } from '../../platform/local'
import { gameContext } from '@cocos/runtime/web'
import { resources } from '../../platform/resources'
import { EventManager } from '../../FrameWork/manager/EventManager';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { __HLDDZ_MINA__ } from "../../sdk/hlddz-sdk";
import { BundleName, NetRequestCode, SeverIPs, UIControllerName, UIEventName } from '../Constant';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import UIController from '../Manager/UIController';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import { type NetPlay, type TRole } from '../types';
import { UILoginUICtrl } from './UILoginUICtrl';

export default class UIRootUICtrl extends UIComponent {
    sdkState = false;
    resState = false;
    isBack = false;
    preTime = 0;
    percentLabel!: cc.Node; // 百分比显示标签
    progressBar!: cc.Node; // 进度条
    FX_ui_che!: cc.Node;

    onLoad() {
        if (__HLDDZ_MINA__) {
            (globalThis as { Command_ReportScene?: (arg: number) => void })['Command_ReportScene']?.(1022); //进入游戏场景上报
        }
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            //this.adaptUI();
        }
        this.loadComponent();
        this.loadSDK();

        this.percentLabel = this.getChildByUrl('percent/num');
        this.progressBar = this.getChildByUrl('New ProgressBar');
        this.FX_ui_che = this.getChildByUrl('FX_ui_che');

        this.progressBar.getComponent(cc.ProgressBar).progress = 0; // 初始化进度条

        this.FX_ui_che.setPosition(cc.v3(-431 + this.progressBar.getComponent(cc.ProgressBar).progress * 862, -265));

        this.AddButtonListener('leftTop/exitButton', this.onexitButtonClick, this);
        this.AddButtonListener('rightTop/exitButton', this.onexitButtonClick, this);

        this.addUIEventListener(UIEventName.UIRoot_getPlayerInfo, this.getPlayerInfo, this);
        this.addUIEventListener(UIEventName.UIRoot_doLogin, this.doLogin, this);
    }

    protected adaptPC() {
        this.getChildByUrl('start space').scale = 1.2;
        this.getChildByUrl('leftTop/exitButton').active = false;
    }

    loadComponent() {
        this.node.addComponent(ResManager);
        this.node.addComponent(UIManager).Init(this.getChildByUrl('RootCanvas/MiddlePanel'));
        this.node.addComponent(GameManager);
        this.node.addComponent(MapManager);
        this.node.addComponent(PlayerManager);
        this.node.addComponent(GameControl);
        this.node.addComponent(EventManager);
        this.node.addComponent(SoundManager);
        this.node.addComponent(SpriteAtlasManager);
        this.node.addComponent(UIController);
    }

    loadSDK() {
        this.sdkState = false;
    }

    getPlayerInfo() {
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (data: number) => {
            util.Log('HLDDZ_getPlayerProfile state=', data);
            GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;

            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                GameManager.Instance.canAd = data;
                util.Log('HLDDZ_queryViewableAdCount data=', data);
            });

            this.sdkState = true;
            if (this.sdkState && this.resState) {
                this.checkLogin();
            }
        });
    }

    onexitButtonClick() {
        this.isBack = true;
        EventManager.Instance.clear();

        SoundManager.Instance.StopMusic();
        SDKAdapter.getInstance().HLDDZ_backTo();
    }


    async start() {
        this.resState = false;
        cc.game.on(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.on(cc.game.EVENT_SHOW, this.onShow, this);
        try {
            await resources.preload((cur, total) => this.updateProgress(cur, total || 1));
            if (this.isBack) return;
            await MapManager.Instance.loadshopCarPrefab();
            await ResManager.Instance.IE_GetAsset(BundleName, 'GUI/UIGame', cc.Prefab);
            if (this.isBack) return;
            this.resState = true;
            SDKAdapter.getInstance().HLDDZ_requestAuth((data: number) => {
                if (data === 0) {
                    this.emitUI(UIControllerName.UIController_UITip, { type: 1 });
                    return;
                }
                this.getPlayerInfo();
            });
        } catch (error) {
            if (gameContext?.signal.aborted) return
            const status = document.getElementById('status');
            status.dataset.error = 'true';
            status.hidden = false;
            status.textContent = '游戏资源加载失败，请刷新后重试';
            console.error(error);
        }
    }

    onHide() {
        this.preTime = Date.now();
    }

    onShow() {
        SoundManager.Instance.ResumeMusic();
    }

    onDestroy() {
        this.isBack = true;
        cc.game.off(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.off(cc.game.EVENT_SHOW, this.onShow, this);
    }

    async checkLogin() {
        if (SDKAdapter.getInstance().isWebGame()) {
            this.getChildByUrl('leftTop/exitButton').active = false;
            this.getChildByUrl('rightTop/exitButton').active = false;

            if (guest) {
                const profile = await local('login', {})
                if (gameContext!.signal.aborted) return
                await this._onLoginSuccess(profile)
            } else {
                const view = await UIManager.Instance.IE_ShowUIView('UILogin');
                if (!view) return;
                view.addComponent(UILoginUICtrl);
            }
        } else {
            this.doLogin();
        }

        this.percentLabel.active = false;
        this.progressBar.active = false;
        this.FX_ui_che.active = false;
    }

    doLogin() {
        // 生成签名并请求登录
        const token = 'token';
        LoginRequest.setAddress(SeverIPs.Test);

        const name = `${PlayerManager.Instance.HLDDZ_user.userid}_0_0`;

        const params = {
            'userid': PlayerManager.Instance.HLDDZ_user.userid,
            'sessionkey': PlayerManager.Instance.HLDDZ_user.sessionKey,
            'name': PlayerManager.Instance.HLDDZ_user.nickName,
            'openid': name,
            'avatar': PlayerManager.Instance.HLDDZ_user.avatarUrl,
        };
        LoadRemoteManager.getInstance().loadImage(util.processUrl(PlayerManager.Instance.HLDDZ_user.avatarUrl));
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
        //
        if (SoundManager.Instance.GetMusicMute()) {
            SDKAdapter.getInstance().HLDDZ_PlayMusic('Music/game', true);
        }
        //
        if (1 === PlayerManager.Instance.getMapID()) {
            this.getChildByUrl('leftTop/exitButton').active = false;
            this.getChildByUrl('rightTop/exitButton').active = false;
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
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Report, token: LoginRequest.token, param: { 'data': '3', 'type': 1 } },
            () => {
                util.Log('s');
            },
            () => {
                util.Log('s');
            },
        );
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Report, token: LoginRequest.token, param: { 'data': '4', 'type': 1 } },
            () => {
                util.Log('s');
            },
            () => {
                util.Log('s');
            },
        );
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
        }

        this.emitUI(UIControllerName.UIController_uiMain);

        this.getChildByUrl('leftTop/exitButton').active = false;
        this.getChildByUrl('rightTop/exitButton').active = false;
    }

    _onStageFailed(err: unknown) {
        util.Log(err);
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Stage, token: LoginRequest.token, param: {} },
            this._onStageSuccess.bind(this),
            this._onStageFailed.bind(this),
        );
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
        }
        GameManager.Instance.gameMD5Time = responseData['end_time'];
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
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
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                    PlayerManager.Instance.setMapID(k['stage_id']);
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
        }
        GameManager.Instance.gameMD5Time = responseData['end_time'];
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onGameFailed(err: unknown) {
        util.Log(err);
        LoginRequest.requestStart(
            {
                msgId: NetRequestCode.Game,
                token: LoginRequest.token,
                param: { 'id': PlayerManager.Instance.getMapID() },
            },
            this._onGameSuccess.bind(this),
            this._onGameFailed.bind(this),
        );
    }

    /**
     * 登录失败后的处理逻辑
     */
    private _onLoginFailed(): void {
        util.Log('Login failed');
        this.emitUI(UIControllerName.UIController_UITip, { type: 4 });
    }

    updateProgress(cur: number, total: number): void {
        this.progressBar.getComponent(cc.ProgressBar).progress = cur / total; // 更新进度条进度
        this.percentLabel.getComponent(cc.Label).string = `${Math.floor((cur / total) * 100)}%`; // 更新百分比显示

        this.FX_ui_che.setPosition(cc.v3(-431 + this.progressBar.getComponent(cc.ProgressBar).progress * 862, -265));
    }
}
