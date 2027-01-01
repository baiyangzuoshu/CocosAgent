import { gameStorage } from '@cocos/runtime/web'
import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ClientTypes,
    D2Path,
    D3Path,
    GameType,
    ModelName,
    NetRequestCode,
    SeverIPs,
    SoundID,
    UIControllerName,
    UIName,
} from '../Constant';
import type SetData from '../DataModel/SetData';
import DataManager from '../Manager/DataManager';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import SDKAdapter from '../SDKAdapter';
import type {
    ErrorResponse,
    LoginRequest,
    LoginResponse,
    PlayResponse,
    PlayTestRequest,
    ReportRequest,
    ReportResponse,
    StageRequest,
    StageResponse,
    VipRequest,
    VipResponse,
} from '../types';

export class UILoginUICtrl extends UIComponent {
    private btnLogin!: cc.Button;
    private editbox_address!: cc.EditBox;
    private editbox_userName!: cc.EditBox;
    ct = ClientTypes.App;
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
        this.editbox_userName.string = gameStorage().getItem('editbox_userName') || this.editbox_userName.string;
        //
        this.editbox_address.string = SeverIPs.Test;
        this.editbox_address.enabled = false;
        this.AddButtonListener('loginBtn', this.clickLogin, this);
        for (let i = 1; i <= 3; i++) {
            const option = this.getChildByUrl('New ToggleContainer/toggle' + i);
            option.active = i === 2;
            if (option.active) option.getComponent(cc.Toggle).isChecked = true;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }


    /**
     * 处理登录按钮点击事件
     */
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
        gameStorage().setItem('editbox_userName', name);
        this.netLogin(address, name);
    }

    netLogin(address: string, name: string) {
        // 生成签名并请求登录

        HttpManager.setAddress(address);
        const music = SoundManager.Instance.GetMusicMute() ? 1 : 2;
        const sound = SoundManager.Instance.GetSoundMute() ? 1 : 2;
        const shake = SoundManager.Instance.GetShakeMute() ? 1 : 2;
        const report = `1-${music};2-${sound};3-${shake}`;
        PlayerManager.getInstance().HLDDZ_user.nickName = name;

        //PlayerManager.getInstance().expStrategies=[7261067]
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
     * 登录成功后的处理逻辑
     */
    private async _onLoginSuccess(responseData: LoginResponse): Promise<void> {
        util.Log(responseData);
        HttpManager.token = responseData['token'];
        PlayerManager.getInstance().setRoleData(responseData);
        SpriteAtlasManager.getInstance().path = PlayerManager.getInstance().help === 1 ? D3Path : D2Path;
        SpriteAtlasManager.getInstance().loadDoorSpriteAtlas();
        SpriteAtlasManager.getInstance().loadFangkuaiSpriteAtlas();

        PlayerManager.getInstance().costDiamondType = 0;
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
        if (SoundManager.Instance.GetMusicMute()) {
            SDKAdapter.getInstance().HLDDZ_PlayMusic('Music/main1', true);
        }
        PlayerManager.getInstance().extraStr = '';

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
            UIManager.Instance.DestroyUIView(UIName.UILogin);
        }

        const params: ReportRequest = {
            'data': '7',
            'type': 5,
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
        //
    }

    _onStageFailed(res: ErrorResponse) {
        this._enableBtnLogin(true);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '关卡列表加载失败，请重新登录' });
    }

    _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        UIManager.Instance.DestroyUIView(UIName.UILogin);

        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        this._enableBtnLogin(true);
        util.Log(err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '进入关卡失败，请重新尝试！' });
    }

    /**
     * 登录失败后的处理逻辑
     */
    private _onLoginFailed(err: unknown): void {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '测试服登录失败，请重试' });
        this._enableBtnLogin(true);
    }
}
