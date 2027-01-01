import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import { ServiceName, AppLevel, NetRequestCode, GameType, ModelName, TipText } from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import {
    ClientEvent,
    type effectRequest,
    type EmptyRequest,
    type ErrorResponse,
    type httpItem,
    type LoginRequest,
    type LoginResponse,
} from '../Config/types';
import type GuideDataModel from './GuideDataModel';
import { IDataModel } from '../../FrameWork/IDataModel';
import type MapDataModel from './MapDataModel';
import type ShopDataModel from './ShopDataModel';
import type TaskDataModel from './TaskDataModel';
import { NetManager } from '../Net/NetManager';
import SDKAdapter from '../SDKAdapter';
import type { IMapService } from '../Service/MapService';
import type { Item } from '../Config/JsonTypes';
import type GameDataModel from './GameDataModel';

type FirstSubscribeResponse = {
    first_subscribed_at?: number | string;
    show?: Item[] | httpItem[];
    show_items?: Item[] | httpItem[];
};

type DayRefreshResponse = {
    ['ad']?: number;
    ['bubble_count']?: number;
    ['build_count']?: number;
};

export interface LoginFlowOptions {
    useRootFailureActions?: boolean;
}

export default class LoginDataModel extends IDataModel {
    private gameStarted = false;
    private newPlayerEntryPending = false;
    private bufaRequestPending = false;
    private bufaPending = 0;
    private socketReady = false;
    private loginAttemptId = 0;
    private pendingLogin: { response: LoginResponse; useRootFailureActions: boolean } | null = null;
    private subscribeSettingRefreshId = 0;
    private subscribeSyncAttemptId = 0;
    private lastReportedSubscribeStatus: 0 | 1 | null = null;
    private pendingSubscribeStatus: 0 | 1 | null = null;
    private desiredSubscribeStatus: 0 | 1 | null = null;
    private canReportSubscribeStatus = false;
    private dayRefreshRequestId = 0;
    private dayRefreshRequestPending = false;
    private dayRefreshRetryPending = false;
    private dayRefreshRetryAt = 0;
    public tagDirty = false;

    constructor() {
        super();

        this.addUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);
        this.addUIEventListener(ClientEvent.BinSocketClose, this.onSocketClose, this);
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
    }

    public clear(): void {
        this.dayRefreshRequestId++;
        this.dayRefreshRequestPending = false;
        this.dayRefreshRetryPending = false;
        this.tagDirty = false;
        super.clear();
        this.removeUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);
        this.removeUIEventListener(ClientEvent.BinSocketClose, this.onSocketClose, this);
        this.gameStarted = false;
        this.newPlayerEntryPending = false;
        this.loginAttemptId++;
        this.pendingLogin = null;
        this.bufaRequestPending = false;
        this.bufaPending = 0;
        this.resetSubscribeSync();
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
        this.dayRefreshRetryAt = 0;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty || Date.now() < this.dayRefreshRetryAt) return;
        if (this.dayRefreshRequestPending) {
            this.dayRefreshRetryPending = true;
            return;
        }
        if (!DataManager.getInstance().getModel(ModelName.GameData)) return;
        this.tagDirty = false;
        this.onDailyRefreshRequest();
    }

    private onDailyRefreshRequest(): void {
        this.dayRefreshRequestPending = true;
        const requestId = ++this.dayRefreshRequestId;
        try {
            HttpManager.Instance.request<DayRefreshResponse, EmptyRequest>(
                {
                    msgId: NetRequestCode.DayRefresh,
                    param: {},
                },
                response => this.onDailyRefreshSuccess(requestId, response),
                error => this.onDailyRefreshFailed(requestId, error),
            );
        } catch (error) {
            this.deferDailyRefreshRetry();
            this.finishDailyRefreshRequest();
            console.error('[LoginDataModel] 每日广告次数请求启动失败：', error);
        }
    }

    private onDailyRefreshSuccess(requestId: number, response: DayRefreshResponse): void {
        if (requestId !== this.dayRefreshRequestId) return;
        if (this.tagDirty) {
            this.finishDailyRefreshRequest();
            return;
        }

        const ad = response?.['ad'];
        if (typeof ad === 'number' && Number.isFinite(ad) && ad >= 0) {
            PlayerManager.getInstance().ad = ad;
        } else {
            console.error('[LoginDataModel] /role/dayrefresh 返回了无效的广告次数：', response);
        }

        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        const bubbleCount = response?.['bubble_count'];
        if (typeof bubbleCount === 'number' && Number.isFinite(bubbleCount) && bubbleCount >= 0) {
            gameModel.setBubbleCount(bubbleCount);
        } else {
            console.error('[LoginDataModel] /role/dayrefresh 返回了无效的气泡广告次数：', response);
        }
        const buildCount = response?.['build_count'];
        if (typeof buildCount === 'number' && Number.isFinite(buildCount) && buildCount >= 0) {
            gameModel.setBuildCount(buildCount);
        } else {
            console.error('[LoginDataModel] /role/dayrefresh 返回了无效的生成器广告次数：', response);
        }

        const validResponse = typeof ad === 'number' && Number.isFinite(ad) && ad >= 0 &&
            typeof bubbleCount === 'number' && Number.isFinite(bubbleCount) && bubbleCount >= 0 &&
            typeof buildCount === 'number' && Number.isFinite(buildCount) && buildCount >= 0;

        if (!validResponse) this.deferDailyRefreshRetry();
        this.finishDailyRefreshRequest();
        this.emitUI(UIEventName.UIMain_refreshUI);
        const [selectedX, selectedY] = gameModel.getCurrGamePos();
        const selectedItem = gameModel.board[selectedY]?.[selectedX];
        if (selectedItem?.item) {
            this.emitUI(UIEventName.UIGame_setBottomDetail, { itemId: selectedItem.item, guid: selectedItem.guid });
        }
    }

    private onDailyRefreshFailed(requestId: number, error: ErrorResponse): void {
        if (requestId !== this.dayRefreshRequestId) return;

        // 跨日时旧请求仍可能在途；旧请求失败不应推迟新一天的首次查询。
        if (!this.tagDirty) this.deferDailyRefreshRetry();
        console.error('[LoginDataModel] 每日广告次数同步失败：', error);
        this.finishDailyRefreshRequest();
    }

    private deferDailyRefreshRetry(): void {
        this.tagDirty = true;
        this.dayRefreshRetryAt = Date.now() + 10_000;
    }

    private finishDailyRefreshRequest(): void {
        this.dayRefreshRequestPending = false;
        if (this.dayRefreshRetryPending) {
            this.dayRefreshRetryPending = false;
            this.refreshIfDirty();
        }
    }

    private onSocketReady(): void {
        if (!DataManager.getInstance().getModel(ModelName.GameData)) return;
        this.socketReady = true;
        if (!this.gameStarted) {
            this.startGame();
        } else {
            const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
            gameModel.netHeartbeat('reconnect');
        }
        this.tryReportFirstSubscribeStatus();
    }

    private onSocketClose(): void {
        this.socketReady = false;
    }

    startGame() {
        this.gameStarted = true;

        UIManager.Instance.DestroyUIView(UIName.UILogin);
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(
            parseInt(guideModel.getGuideValue(), 10),
        );
        const shouldCheckNewRole = Number(guideData?.jump || 0) === 1;
        if (shouldCheckNewRole) {
            const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
            if (!taskModel.hasLoginTaskSnapshot()) {
                taskModel.netMainTaskInfo();
            }
            this.emitUI(UIControllerName.UIController_uiGame, {
                gameType: GameType.Normal,
                autoPlayOpenAnimation: false,
                newPlayerEntry: this.newPlayerEntryPending,
            });
            const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            mapData.netbuildInfo(false);
            const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
            shopModel.netShopInfo();
        } else {
            const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            mapData.netbuildInfo(true);
        }
    }

    netLogin(name: string, options: LoginFlowOptions = {}) {
        const useRootFailureActions = options.useRootFailureActions === true;
        const loginAttemptId = ++this.loginAttemptId;
        this.newPlayerEntryPending = false;
        this.pendingLogin = null;
        this.dayRefreshRequestId++;
        this.dayRefreshRequestPending = false;
        this.dayRefreshRetryPending = false;
        this.tagDirty = false;
        this.bufaRequestPending = false;
        this.bufaPending = 0;
        this.resetSubscribeSync();
        const music = SoundManager.Instance.GetMusicMute() ? 1 : 2;
        const sound = SoundManager.Instance.GetSoundMute() ? 1 : 2;
        const shake = SoundManager.Instance.GetShakeMute() ? 1 : 2;
        const report = `1-${music};2-${sound};3-${shake}`;
        const user = PlayerManager.getInstance().HLDDZ_user;
        const sdkAdapter = SDKAdapter.getInstance();
        const platform = util.isAppPCGame() ? 3 : sdkAdapter.isApp() ? 2 : sdkAdapter.isMini() ? 1 : 0;
        console.warn('platform=', platform);
        const params: LoginRequest = {
            'session': user.sessionKey,
            'name': user.nickName,
            'openid': name,
            'avatar': user.avatarUrl,
            'report': report,
            'ab_test': PlayerManager.getInstance().expStrategies.join(','),
            'platform': platform,
        };

        HttpManager.Instance.request<LoginResponse, LoginRequest>(
            {
                msgId: NetRequestCode.Login,
                param: params,
            },
            this._onLoginSuccess.bind(this, loginAttemptId, useRootFailureActions),
            this._onLoginFailed.bind(this, loginAttemptId, useRootFailureActions),
        );
    }

    public netSetEffectMode(mode: number): Promise<void> {
        if (mode !== AppLevel.High && mode !== AppLevel.Middle && mode !== AppLevel.Low) {
            return Promise.reject(new Error('effect mode id error'));
        }

        return new Promise((resolve, reject) => {
            HttpManager.Instance.request<unknown, effectRequest>(
                {
                    msgId: NetRequestCode.role_effectmode,
                    param: { 'id': mode },
                },
                () => {
                    PlayerManager.getInstance().settexiao(mode);
                    resolve();
                },
                error => {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, {
                        text: error['msg'],
                        error,
                    });
                    reject(error);
                },
            );
        });
    }

    private _onLoginSuccess(
        loginAttemptId: number,
        useRootFailureActions: boolean,
        responseData: LoginResponse,
    ): void {
        if (loginAttemptId !== this.loginAttemptId) {
            return;
        }
        const role = responseData['role'];
        const guideTrigger = role?.['guide_trigger'];
        console.warn('[Login] 登录引导数据', {
            'new_role': role?.['new_role'],
            'level': role?.['level'],
            'guide': role?.['guide'],
            'guide_trigger': Array.isArray(guideTrigger) ? guideTrigger.slice() : guideTrigger,
            'guide_action': role?.['guide_action'],
        });
        PlayerManager.getInstance().syncLoginResponseTime(responseData);
        this.pendingLogin = { response: responseData, useRootFailureActions };
        this.emitUI(UIEventName.UILogin_responseReady);
    }

    public get pendingResponse(): LoginResponse | null {
        return this.pendingLogin?.response ?? null;
    }

    public completeLogin(): void {
        if (!this.pendingLogin) return;
        const { response: responseData, useRootFailureActions } = this.pendingLogin;
        this.pendingLogin = null;
        this.newPlayerEntryPending = responseData['role']['new_role'] === 0;

        HttpManager.token = responseData['token'];
        this.bufaPending = Number(responseData['role']?.['bufa'] || 0);

        const playerManager = PlayerManager.getInstance();
        playerManager.setData(responseData, NetRequestCode.Login);
        if (playerManager.role_id !== responseData['role_id']) {
            DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData)?.resetFactorySession();
        }
        playerManager.setRoleData(responseData);

        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        gameModel.resetStaminaRestoredSubscribeSession();

        this.refreshStaminaRestoredSubscribeSetting(false);

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const hasLoginTaskSnapshot = taskModel.setLoginTaskInfo(responseData['line']);

        if (hasLoginTaskSnapshot && !this.newPlayerEntryPending) {
            this.preloadLoginMainTaskTiles(taskModel.getCurrentLineTaskId());
        }

        this.gameStarted = false;

        if (responseData['servers'] && responseData['servers'].length > 0) {
            NetManager.getInstance().connectLoginSocketServers(
                responseData['servers'],
                HttpManager.token,
                useRootFailureActions,
            );
        } else {
            this.showLoginFailurePrompt('服务器为空，请重试或返回斗地主。', useRootFailureActions);
        }

        this.emitUI(UIEventName.UILogin_getLoginData, responseData);

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        guideModel.setGuideValue(responseData['role']['guide']);
    }

    public refreshStaminaRestoredSubscribeSetting(shouldReportAcceptedStatus = true): void {
        const loginAttemptId = this.loginAttemptId;
        const refreshId = ++this.subscribeSettingRefreshId;
        SDKAdapter.getInstance().HLDDZ_getStaminaRestoredSubscribeSetting(settings => {
            if (loginAttemptId !== this.loginAttemptId || refreshId !== this.subscribeSettingRefreshId) {
                return;
            }

            const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel | undefined;
            gameModel?.setStaminaRestoredSubscribeSetting(settings);
            const subscribe = this.getSubscribeStatusFromSettings(settings);
            if (shouldReportAcceptedStatus && subscribe === 1) {
                this.syncFirstSubscribeStatus(1);
            }
        });
    }

    public syncFirstSubscribeStatus(subscribe: 0 | 1): void {
        if (PlayerManager.getInstance().role_id <= 0 || !HttpManager.token) {
            return;
        }

        this.desiredSubscribeStatus = subscribe;
        this.tryReportFirstSubscribeStatus();
    }

    public enableFirstSubscribeStatusReporting(): void {
        this.canReportSubscribeStatus = true;
        this.tryReportFirstSubscribeStatus();
    }

    public claimBufaRewards(): void {
        if (!(this.bufaPending > 0) || this.bufaRequestPending) return;
        this.bufaRequestPending = true;
        const loginAttemptId = this.loginAttemptId;
        HttpManager.Instance.request<{ bufa: number; show?: Item[] | null }, {}>(
            { msgId: NetRequestCode.Bufa, param: {} },
            response => {
                if (loginAttemptId !== this.loginAttemptId) return;
                this.bufaRequestPending = false;
                this.bufaPending = Number(response?.['bufa'] || 0);
                const rewards = response?.['show'];
                if (rewards?.length) {
                    this.emitUI(UIControllerName.UIController_UICommonReward, { rewards });
                }
            },
            error => {
                if (loginAttemptId !== this.loginAttemptId) return;
                this.bufaRequestPending = false;
                console.error('[LoginDataModel] 补发奖励领取失败：', error);
            },
        );
    }

    private getSubscribeStatusFromSettings(settings: {
        mainSwitch: boolean | null;
        templateStatus: string;
    }): 0 | 1 | null {
        if (
            settings.mainSwitch === false ||
            settings.templateStatus === 'reject' ||
            settings.templateStatus === 'ban' ||
            settings.templateStatus === 'filter'
        ) {
            return 0;
        }
        return settings.templateStatus === 'accept' ? 1 : null;
    }

    private tryReportFirstSubscribeStatus(): void {
        const hasUnclaimedFirstReward =
            this.desiredSubscribeStatus === 1 && PlayerManager.getInstance().first_subscribed_at <= 0;
        if (
            !this.canReportSubscribeStatus ||
            !this.socketReady ||
            this.pendingSubscribeStatus !== null ||
            this.desiredSubscribeStatus === null ||
            (this.desiredSubscribeStatus === this.lastReportedSubscribeStatus && !hasUnclaimedFirstReward)
        ) {
            return;
        }

        const subscribe = this.desiredSubscribeStatus;
        const syncAttemptId = this.subscribeSyncAttemptId;
        this.pendingSubscribeStatus = subscribe;
        HttpManager.Instance.request<FirstSubscribeResponse, { subscribe: 0 | 1 }>(
            {
                msgId: NetRequestCode.FirstSubscribe,
                param: { subscribe },
            },
            response => {
                if (syncAttemptId !== this.subscribeSyncAttemptId || this.pendingSubscribeStatus !== subscribe) {
                    return;
                }
                this.pendingSubscribeStatus = null;
                this.lastReportedSubscribeStatus = subscribe;
                const firstSubscribedAt = Number(response?.['first_subscribed_at']);
                if (Number.isFinite(firstSubscribedAt) && firstSubscribedAt > 0) {
                    PlayerManager.getInstance().first_subscribed_at = firstSubscribedAt;
                    this.emitUI(UIEventName.LoginData_firstSubscribeRewardClaimed);
                }
                const responseShow = response?.['show'];
                const rewards = responseShow?.length ? responseShow : response?.['show_items'];
                if (rewards?.length) {
                    this.emitUI(UIControllerName.UIController_UICommonReward, { rewards });
                }
                if (this.desiredSubscribeStatus !== subscribe) {
                    this.tryReportFirstSubscribeStatus();
                }
            },
            error => {
                if (syncAttemptId !== this.subscribeSyncAttemptId || this.pendingSubscribeStatus !== subscribe) {
                    return;
                }
                this.pendingSubscribeStatus = null;
                console.error('[LoginDataModel] 体力恢复订阅状态上报失败：', error);
                if (this.desiredSubscribeStatus !== subscribe) {
                    this.tryReportFirstSubscribeStatus();
                }
            },
        );
    }

    private resetSubscribeSync(): void {
        this.subscribeSettingRefreshId++;
        this.subscribeSyncAttemptId++;
        this.socketReady = false;
        this.lastReportedSubscribeStatus = null;
        this.pendingSubscribeStatus = null;
        this.desiredSubscribeStatus = null;
        this.canReportSubscribeStatus = false;
    }

    public get isNewPlayerEntryPending(): boolean {
        return this.newPlayerEntryPending;
    }

    public finishNewPlayerEntry(): boolean {
        if (!this.newPlayerEntryPending) return false;
        this.newPlayerEntryPending = false;
        const task = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const attempt = this.loginAttemptId;
        void task.waitForMainTaskInfo().then(ready => {
            if (ready && this.loginAttemptId === attempt) this.preloadLoginMainTaskTiles(task.getCurrentLineTaskId());
        });
        return true;
    }

    private preloadLoginMainTaskTiles(taskId: number): void {
        if (taskId <= 0) {
            return;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId);
        const points = this.parseTaskGridPoints(task?.pos || '');
        if (points.length <= 0) {
            return;
        }

        void ServiceLocator.get<IMapService>(ServiceName.Map)
            .preloadMainMapTilesForGridPoints(points)
            .catch(error => console.error('[Login] target tile preload failed', { taskId, error }));
    }

    private parseTaskGridPoints(posText: string): Array<{ x: number; y: number }> {
        if (!posText) {
            return [];
        }

        return posText
            .split(';')
            .map(item => item.split(','))
            .filter(parts => parts.length >= 2 && parts[0].trim() !== '' && parts[1].trim() !== '')
            .map(parts => ({ x: Number(parts[0]), y: Number(parts[1]) }))
            .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y));
    }

    private _onLoginFailed(loginAttemptId: number, useRootFailureActions: boolean, err: unknown): void {
        if (loginAttemptId !== this.loginAttemptId) {
            return;
        }
        console.error('Login failed', err);
        const errorMessage = this.getLoginErrorMessage(err);
        this.showLoginFailurePrompt(errorMessage, useRootFailureActions);
    }

    private showLoginFailurePrompt(text: string, useRootFailureActions: boolean): void {
        if (useRootFailureActions) {
            this.emitUI(UIControllerName.UIController_UICommonActionTip, {
                title: '提示',
                text: TipText.networkReconnect,
                confirmText: '重试',
                confirmCallBack: UIEventName.UIRoot_retryLogin,
                cancelText: '返回斗地主',
                cancelCallBack: UIEventName.UIRoot_returnToHost,
            });
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommon, {
            cb: UIEventName.UILogin_againLogin,
            texts: [text],
        });
    }

    private getLoginErrorMessage(error: unknown): string {
        const message = this.findLoginErrorMessage(error);
        if (message) {
            return message;
        }
        if (error instanceof Error && error.message) {
            return error.message;
        }
        if (error && typeof error === 'object') {
            try {
                const serialized = JSON.stringify(error);
                if (serialized && serialized !== '{}') {
                    return serialized;
                }
            } catch {
                return '登录失败：错误信息无法序列化';
            }
        }
        return error === undefined || error === null ? '登录失败：未返回错误信息' : String(error);
    }

    private findLoginErrorMessage(value: unknown): string | undefined {
        if (typeof value === 'string') {
            if (!value) {
                return undefined;
            }
            try {
                const parsed = JSON.parse(value) as unknown;
                if (parsed !== value) {
                    return this.findLoginErrorMessage(parsed);
                }
            } catch {
                return value;
            }
            return value;
        }
        if (!value || typeof value !== 'object') {
            return undefined;
        }

        const response = value as {
            ['msg']?: unknown;
            ['message']?: unknown;
            ['error']?: unknown;
            ['data']?: unknown;
        };
        for (const key of ['msg', 'message', 'error', 'data'] as const) {
            const message = this.findLoginErrorMessage(response[key]);
            if (message) {
                return message;
            }
        }
        return undefined;
    }
}
