import { guest, local } from '../../platform/local'
import { gameContext } from '@cocos/runtime/web'
import { quietLog } from "../../platform/log";
import { resources } from '../../platform/resources'
import { EventManager } from '../../FrameWork/manager/EventManager';
import HttpManager from '../../FrameWork/manager/HttpManager';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ArtPath,
    BundleName,
    ClientTypes,
    D2Path,
    D3Path,
    GameType,
    ModelName,
    NetRequestCode,
    NetType,
    SeverIPs,
    UIControllerName,
    UIEventName,
} from '../Constant';
import type SetData from '../DataModel/SetData';
import DataManager from '../Manager/DataManager';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import JsonManager from '../Manager/JsonManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import UIController from '../Manager/UIController';
import SDKAdapter from '../SDKAdapter';
import type {
    ErrorResponse,
    LoginRequest,
    LoginResponse,
    MapPlayRewardRequest,
    MapPlayRewardResponse,
    PlayResponse,
    PlayTestRequest,
    ReportRequest,
    ReportResponse,
    StageRequest,
    StageResponse,
    VipRequest,
    VipResponse,
} from '../types';
import { UILoginUICtrl } from './UILoginUICtrl';

export default class UIRootUICtrl extends UIComponent {
    sdkState = false;
    resState = false;
    isBack = false;
    preTime = 0;
    percentLabel!: cc.Node; // 百分比显示标签
    progressBar!: cc.Node; // 进度条
    loading!: cc.Node; // 加载提示标签

    ct = ClientTypes.App;
    onLoad() {
        super.onLoad();
        cc.game.setFrameRate(60);
        cc.macro.ENABLE_MULTI_TOUCH = false;

        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            //this.adaptUI();
        }
        this.loadComponent();
        this.loadSDK();

        this.percentLabel = this.getChildByUrl('node/percent/num');
        this.progressBar = this.getChildByUrl('node/New ProgressBar');
        this.progressBar.getComponent(cc.ProgressBar).progress = 0; // 初始化进度条

        this.AddButtonListener('node/leftTop/exitButton', this.onexitButtonClick, this);
        this.AddButtonListener('node/rightTop/exitButton', this.onexitButtonClick, this);
        this.getChildByUrl('RootCanvas/vconsole').active = false;

        this.addUIEventListener(UIEventName.UIRoot_getPlayerInfo, this.getPlayerInfo, this);
        this.addUIEventListener(UIEventName.UIRoot_doLogin, this.doLogin, this);

        const percentInfo = this.getChildByUrl('node/percent');

        cc.tween(percentInfo)
            .delay(1.5)
            .call(() => {
                this.randInfo();
            })
            .delay(1.5)
            .call(() => {
                this.randInfo();
            })
            .delay(1.5)
            .call(() => {
                this.randInfo();
            })
            .start();
    }

    randInfo() {
        if (this.isBack) return;

        const percentInfo = this.getChildByUrl('node/percent');

        const infos = [
            '【冻结道具】使用后可暂停时间10秒',
            '【火箭道具】使用后可指定清除1格方块',
            '【锤子道具】使用后可指定清除1个方块或1层障碍物',
            '【吸尘器道具】使用后可指定清除1个颜色的所有方块',
            '记得每日前往商城免费领金币~',
            '每日分享可免费获得体力哦~',
            '滑动方块至对应颜色出口即可消除',
        ];

        const rand = Math.floor(Math.random() * infos.length);
        percentInfo.getComponent(cc.Label).string = infos[rand];
        const posX = percentInfo.position.x;
        const posY = percentInfo.position.y;
        percentInfo.getComponent(cc.Label).string = infos[rand];
        percentInfo.setPosition(cc.v3(posX, posY, 0));
        percentInfo.opacity = 255;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    loadComponent() {
        this.node.addComponent(ResManager);
        this.node.addComponent(UIManager).Init(this.getChildByUrl('RootCanvas/MiddlePanel'));
        this.node.addComponent(MapManager);
        this.node.addComponent(GameControl);
        this.node.addComponent(SoundManager);
        this.node.addComponent(UIController);
        this.node.addComponent(SpriteAtlasManager);
        this.node.addComponent(DataManager);
    }

    loadSDK() {
        this.sdkState = false;
        const sdkAdapter = SDKAdapter.getInstance();

        quietLog('__HLDDZ_APP__=', sdkAdapter.isApp());
        quietLog('__HLDDZ_CP_DEV__=', sdkAdapter.isWebGame());
        quietLog('__MINIGAME_STD_MINA__=', sdkAdapter.isMiniGame());
        quietLog('__HLDDZ_MINA__=', sdkAdapter.isMiniGame());
        if (sdkAdapter.isMiniGame()) {
            this.ct = ClientTypes.WX;
        }
    }

    getPlayerInfo() {
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (data: number) => {
            quietLog('HLDDZ_getPlayerProfile state=', data);
            GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;

            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                GameManager.getInstance().canAd = data;
                quietLog('HLDDZ_queryViewableAdCount data=', data);
            });

            this.sdkState = true;
            if (this.sdkState && this.resState) {
                this.checkLogin().catch(error => this.startFailed(error));
            }
        });
    }

    onexitButtonClick() {
        this.isBack = true;
        EventManager.getInstance().clear();

        SoundManager.Instance.StopMainMusic();
        SDKAdapter.getInstance().HLDDZ_backTo();
    }

    async loadingOn() {
        this.loading = this.getChildByUrl('node/loading');
        const cube = this.getChildByUrl('node/loading/cube');
        cube.active = false;

        const FX_lodjimu = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_lodjimu,
            cc.Prefab,
        )) as cc.Prefab;
        const node2 = cc.instantiate(FX_lodjimu);
        node2.parent = this.getChildByUrl('node/16');
        node2.setPosition(cc.v3(0, 0, 0));
        node2.getComponent(cc.Animation).play('lodjimu');

        const FX_loding = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_loding,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_loding);
        node3.parent = this.loading;
        node3.scale = 0.8;
        node3.setPosition(cc.v3(0, 40, 0));
        node3.getComponent(cc.Animation).play('loding');
    }

    async start() {
        cc.game.on(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.on(cc.game.EVENT_SHOW, this.onShow, this);
        try {
            await this.loadingOn();
            await resources.preload((done, total) => {
                if (!this.isBack) this.updateProgress(done, total || 1);
            });
            if (this.isBack) return;
            this.resState = true;
            SDKAdapter.getInstance().HLDDZ_requestAuth((state: number) => {
                if (state === 0) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '登录失败' });
                    return;
                }
                this.getPlayerInfo();
            });
        } catch (error) { this.startFailed(error); }
    }

    private startFailed(error: unknown) {
        if (gameContext?.signal.aborted) return
        const status = document.getElementById('status');
        status.dataset.error = 'true';
        status.hidden = false;
        status.textContent = '游戏资源加载失败，请刷新后重试';
        console.error(error);
    }

    update(dt: number): void {
        GameManager.getInstance().update(dt);
    }

    onHide() {
        this.preTime = Date.now();
    }

    onShow() {
        SoundManager.Instance.ResumeMusic();
        console.warn('onShow');
        SDKAdapter.getInstance().HLDDZ_getExtraStr((data: string) => {
            console.warn('HLDDZ_getExtraStr data=', data);
            PlayerManager.getInstance().extraStr = data;
            if (
                PlayerManager.getInstance().extraStr !== '' &&
                PlayerManager.getInstance().extraStr !== `${PlayerManager.getInstance().role_id}`
            ) {
                HttpManager.Instance.request<MapPlayRewardResponse, MapPlayRewardRequest>(
                    {
                        msgId: NetRequestCode.MapPlayReward,
                        param: { 'role_id': Number(PlayerManager.getInstance().extraStr), 'id': 0 },
                    },
                    this._onMapPlayRewardSuccess.bind(this),
                    this._onMapPlayRewardFailed.bind(this),
                );
            }
        });
    }

    _onMapPlayRewardSuccess(res: MapPlayRewardResponse) {
        util.Log('MapPlayRewardSuccess', res);
        PlayerManager.getInstance().extraStr = '';
        let add = res['item'];
        if (res['items']) {
            for (const v of res['items']) {
                if (v['id'] === 10010) {
                    add = 4;
                }
            }
        }

        this.emitUI(UIControllerName.UIController_uiShareReward, { 'add': add });
    }
    _onMapPlayRewardFailed(res: ErrorResponse) {
        util.Log('MapPlayRewardFailed', res);
    }

    onDestroy() {
        this.isBack = true;
        cc.game.off(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.off(cc.game.EVENT_SHOW, this.onShow, this);
    }

    async checkLogin() {
        await JsonManager.getInstance().loadAllJson();

        await ResManager.getInstance().IE_GetAsset(BundleName.BundleMain, 'GUI/UIMain', cc.Prefab);
        if (SDKAdapter.getInstance().isWebGame()) {
            this.getChildByUrl('node/leftTop/exitButton').active = false;
            this.getChildByUrl('node/rightTop/exitButton').active = false;

            if (guest) {
                const profile = await local('login', {})
                if (gameContext!.signal.aborted) return
                await this._onLoginSuccess(profile)
            } else {
                const view = await UIManager.Instance.IE_ShowUIView('GUI/UILogin');
                if (!view) return;
                view.addComponent(UILoginUICtrl);
                this.getChildByUrl('node').active = false;
            }
        } else {
            this.doLogin();
        }
    }

    doLogin() {
        // 生成签名并请求登录

        if (NetType.official === PlayerManager.getInstance().netType) {
            HttpManager.setAddress(SeverIPs.Test);
            util.Log('外网：', SeverIPs.official);
        } else {
            HttpManager.setAddress(SeverIPs.Test);
            util.Log('内网', SeverIPs.Test);
        }

        const name = PlayerManager.getInstance().HLDDZ_user.userid;
        const music = SoundManager.Instance.GetMusicMute() ? 1 : 2;
        const sound = SoundManager.Instance.GetSoundMute() ? 1 : 2;
        const shake = SoundManager.Instance.GetShakeMute() ? 1 : 2;
        const report = `1-${music};2-${sound};3-${shake}`;
        let mode_type = GameType.Battle;
        if (PlayerManager.getInstance().expStrategies.includes(7261067)) {
            mode_type = GameType.Stage;
        }

        const params: LoginRequest = {
            'session': PlayerManager.getInstance().HLDDZ_user.sessionKey,
            'name': PlayerManager.getInstance().HLDDZ_user.nickName,
            'openid': name,
            'avatar': PlayerManager.getInstance().HLDDZ_user.avatarUrl,
            'report': report,
            'mode_type': mode_type,
            'ab_test': PlayerManager.getInstance().expStrategies.join(','),
        };
        LoadRemoteManager.getInstance().loadImage(util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl));
        HttpManager.Instance.request<LoginResponse, LoginRequest>(
            {
                msgId: NetRequestCode.Login,
                param: params,
            },
            this._onLoginSuccess.bind(this),
            this._onLoginFailed.bind(this),
        );
    }
    /**
     * 登录失败后的处理逻辑
     */
    private _onLoginFailed(msg: ErrorResponse): void {
        console.error('Login failed', msg);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '登录失败' });
    }
    /**
     * 登录成功后的处理逻辑
     */
    private _onLoginSuccess(responseData: LoginResponse): void {
        HttpManager.token = responseData['token'];
        PlayerManager.getInstance().setRoleData(responseData);
        SpriteAtlasManager.getInstance().path = PlayerManager.getInstance().help === 1 ? D3Path : D2Path;
        SpriteAtlasManager.getInstance().loadDoorSpriteAtlas();
        SpriteAtlasManager.getInstance().loadFangkuaiSpriteAtlas();
        /*
            【ABtest】分组
            登陆鉴权后，接口会下发玩家的 【华容道强弹广告实验】分组信息。
            （1）如果玩家属于A组【无强弹广告，分组ID=7258531】且当前关卡=1（即新玩家），则该玩家没有强弹广告。
            （2）如果玩家属于B组【有强弹广告，分组ID=7258532】且当前关卡=1（即新玩家），则该玩家会有强弹广告。
            （3）如果玩家当前关卡>1（即老玩家），则无论是哪个分组，该玩家都没有强弹广告。
            （4）如果分组ID为空，或者没拿到分组ID，则 该玩家没有强弹广告。

        注意：这里是否有强弹广告，是作为一种配置特性/玩家独立的状态存储。AB结束后，要允许把所有玩家改成 没有强弹广告，或者把所有玩家改成有强弹广告，具体等实验结束后再定。
            */
        let level = 1;
        if (PlayerManager.getInstance().expStrategies.includes(7258532)) {
            level = 2;
        }

        HttpManager.Instance.request<VipResponse, VipRequest>(
            {
                msgId: NetRequestCode.Vip,
                param: { 'level': level, 'platid': this.ct },
            },
            this._onVipSuccess.bind(this),
            this._onVipFailed.bind(this),
        );
    }

    _onVipSuccess(res: VipResponse) {
        util.Log('_onVipSuccess', res);
        PlayerManager.getInstance().vipLevel = res['level'];
        //
        HttpManager.Instance.request<StageResponse, StageRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'pl': 1 },
            },
            this._onStageSuccess.bind(this),
            this._onStageFailed.bind(this),
        );
    }

    _onVipFailed(res: ErrorResponse) {
        util.Log('_onVipFailed', res);
        HttpManager.Instance.request<StageResponse, StageRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'pl': 1 },
            },
            this._onStageSuccess.bind(this),
            this._onStageFailed.bind(this),
        );
    }

    async _onStageSuccess(res: StageResponse) {
        util.Log('StageSuccess', res);
        SpriteAtlasManager.getInstance().loadStageList(res['stage_list']);
        if (this.ct === ClientTypes.WX) {
            GameManager.getInstance().maxMapID = res['wx_stage_max'];
        } else {
            GameManager.getInstance().maxMapID = res['max_stage'];
        }
        //

        if (SoundManager.Instance.GetMusicMute()) {
            SDKAdapter.getInstance().HLDDZ_PlayMusic('Music/main1', true);
        }
        //

        const player = PlayerManager.getInstance();
        if (player.getMapID() === 1 && !player.canSwitchGameType(player.unlock_other_mode_stage)) {
            /*
            对于玩家默认用哪套美术素材（： 登陆鉴权后，接口会下发玩家的 【华容道美术升级实验】分组信息。
            （1）如果玩家属于A组【2D素材，分组ID=7258533】且当前关卡=1（即新玩家），则该玩家默认使用2D素材。
            （2）如果玩家属于B组【3D素材，分组ID=7258534】且当前关卡=1（即新玩家），则该玩家默认使用3D素材。
            （3）如果玩家当前关卡>1（即老玩家），则无论是哪个分组，该玩家都默认用2D素材。
            （4）如果分组ID为空，或者没拿到分组ID，则 该玩家默认用2D素材
            注意：这里默认的定义是，更新后首次进入游戏默认用哪个。这之后用哪套，均以玩家的手动修改结果为准。
        双端均生效
            */
            if (PlayerManager.getInstance().expStrategies.includes(7258534)) {
                PlayerManager.getInstance().help = 1;
                SpriteAtlasManager.getInstance().path = PlayerManager.getInstance().help === 1 ? D3Path : D2Path;
                await SpriteAtlasManager.getInstance().loadDoorSpriteAtlas();
                await SpriteAtlasManager.getInstance().loadFangkuaiSpriteAtlas();
                const setData = DataManager.getInstance().getModel(ModelName.SetData) as SetData;
                setData.netHelp(PlayerManager.getInstance().help);
            }

            await SpriteAtlasManager.getInstance().preloadFirstRes();
            await SpriteAtlasManager.getInstance().preloadStageRes(PlayerManager.getInstance().getMapID());

            const params: PlayTestRequest = {
                'id': PlayerManager.getInstance().getMapID(),
            };
            if (SeverIPs.official === HttpManager.address) {
                HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                    {
                        msgId: PlayerManager.getInstance().getPlayRequestCode(true),
                        param: params,
                    },
                    this._onPlaySuccess.bind(this),
                    this._onPlayFailed.bind(this),
                );
            } else {
                HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                    {
                        msgId: PlayerManager.getInstance().getPlayRequestCode(false),
                        param: params,
                    },
                    this._onPlaySuccess.bind(this),
                    this._onPlayFailed.bind(this),
                );
            }
        } else {
            this.emitUI(UIControllerName.UIController_uiMain);
        }

        //
        const params: ReportRequest = {
            'data': '2',
            'type': 1,
        };

        HttpManager.Instance.request<ReportResponse, ReportRequest>(
            {
                msgId: NetRequestCode.Report,
                param: params,
            },
            (responseData: ReportResponse) => {
                util.Log('s', responseData);
            },
            () => {
                util.Log('s');
            },
        );
    }

    _onStageFailed(res: ErrorResponse) {
        console.error('StageFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    async _onPlaySuccess(responseData: PlayResponse) {
        util.Log(responseData);

        GameManager.getInstance().setDataMap(responseData);

        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        console.error('PlayFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }
    updateProgress(cur: number, total: number): void {
        this.progressBar.getComponent(cc.ProgressBar).progress = cur / total; // 更新进度条进度
        this.percentLabel.getComponent(cc.Label).string = `${Math.floor((cur / total) * 100)}%`; // 更新百分比显示

        this.loading.setPosition(cc.v3(-300 + Math.floor((cur / total) * 600), -463, 0));
    }
}
