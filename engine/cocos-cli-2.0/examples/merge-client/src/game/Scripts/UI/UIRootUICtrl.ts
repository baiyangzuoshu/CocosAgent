import HttpManager from '../../FrameWork/manager/HttpManager';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BundleName,
    NetType,
    SeverIPs,
    ModelName,
    OpenID,
    SoundID,
    ServiceName,
    LayerZIndex,
    MusicID,
    ModelIds,
    Tips,
    MainTaskType,
} from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIEventName, UIControllerName } from '../Config/UIEventName';
import { initializeDataModels, initializeLoginDataModel } from '../DataModel/base/DataModelBootstrap';
import type LoginDataModel from '../DataModel/LoginDataModel';
import DataManager from '../Manager/DataManager';
import JsonService, { type IJsonService } from '../Service/JsonService';
import MapService, { type IMapService } from '../Service/MapService';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasService, { type ISpriteAtlasService } from '../Service/SpriteAtlasService';
import UIController from '../Manager/UIController';
import { NetManager } from '../Net/NetManager';
import SDKAdapter from '../SDKAdapter';
import { type LoginResponse } from '../Config/types';
import { UILoginUICtrl } from './UILoginUICtrl';
import UIMainUICtrl from './UIMainUICtrl';
import FPSRuntime from '../Manager/FPSRuntime';
import { readWeChatDevice } from '../Manager/DeviceProbe';
import { assessDevice } from '../Manager/DevicePerformance';
import { initializeModulePreloads } from '../Config/ModulePreloadConfig';
import ModulePreloadService from '../Manager/ModulePreloadService';
import MainAsset from '../Main/MainAsset';
import ResHelpService, { type IResHelpService } from '../Service/ResHelpService';
import RedPointManager from '../../FrameWork/manager/RedPointManager';
import type ShareDataModel from '../DataModel/ShareDataModel';
import type MapDataModel from '../DataModel/MapDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type { TBBuilding, TBLineTask } from '../Config/JsonTypes';
import { BuildData } from '../Config/types';
import BuildUpgradeWorkflow from '../Workflow/BuildUpgrade';
import ErrorMessage from '../ErrorMessage';
import { PlistConfig } from '../Config/PlistConfig';
import { cpConfig } from '../../cp.config';
import TimeService from '../Service/TimeService';

interface RootSDKCallbacks {
    onBackKey: () => void;
    onAuthFailed: () => void;
    onProfileReady: () => void;
    onExtraStrReceived: (data: string) => void;
}

interface RootAnimationInputLockData {
    owner: cc.Node;
    locked: boolean;
}

interface MainEntryProgressData {
    source: 'map' | 'tiles' | 'prefab';
    progress: number;
}

export default class UIRootUICtrl extends UIComponent {
    private static readonly MainEntryStallTimeoutMs = 30000;
    private static readonly MainEntryRevealTimeoutMs = 10000;
    isBack = false;
    preTime = 0;

    private rootSDK!: RootSDK;
    private rootUI!: RootUI;
    private rootRes!: RootRes;
    private preparingLogin: LoginResponse | null = null;
    private fpsRuntime!: FPSRuntime;
    private frameRateAppHidden = false;
    private shareRequestPending = false;
    private miniCloudWarmupPending = false;
    private awaitingMainEntryRequest = false;
    private gameEntryDuringMainLoading = false;
    private mainEntryLoadingPending = false;
    private mainEntryRevealElapsedMs = 0;
    private mainEntryRevealLastTick = 0;
    private mainEntryStallTimer: ReturnType<typeof setTimeout> | null = null;
    private timeService: TimeService | null = null;
    private resHelpService: IResHelpService | null = null;
    private mainEntryTransitionClosed = false;
    private mainEntryEndReceived = false;
    private mainMusicStarted = false;
    private mainEntryMapReady = false;
    private mainEntryTilesReady = false;
    private mainEntryPrefabsReady = false;
    private mainEntryPrefabProgressReceived = false;
    private mainEntryMapProgress = 0;
    private mainEntryTilesProgress = 0;
    private mainEntryPrefabProgress = 0;
    private exitPrepared = false;
    private lastSeasonCompleteSoundAt = -Infinity;
    private rootEntryTelemetry!: RootEntryTelemetry;
    private readonly animationInputLocks = new Set<cc.Node>();
    private readonly upgradeTaskTargetResolver = new BuildUpgradeWorkflow();

    onLoad() {
        super.onLoad();
        ErrorMessage.initialize();
        if (util.isAppPCGame()) {
            this.node.scale = 1.28;
        }
        ServiceLocator.reset();

        this.loadComponent();

        this.rootSDK = this.node.getComponent(RootSDK) || this.node.addComponent(RootSDK);
        this.rootSDK.beginGameEntry();
        this.node.zIndex = LayerZIndex.UIRoot;
        this.rootRes = this.node.getComponent(RootRes) || this.node.addComponent(RootRes);

        this.addUIEventListener(UIControllerName.UIController_enterMain, this.onMainEntryRequested, this);
        this.addUIEventListener(UIControllerName.UIController_uiGame, this.onGameEntryRequested, this);

        this.rootSDK.initialize({
            onBackKey: this.onKeyCodeBack,
            onAuthFailed: this.onSDKAuthFailed,
            onProfileReady: this.onSDKProfileReady,
            onExtraStrReceived: this.onSDKExtraStrReceived,
        });

        this.initFPSRuntime();
        void this.printDevicePerformance();

        this.rootUI = this.node.getComponent(RootUI) || this.node.addComponent(RootUI);
        this.rootEntryTelemetry = this.addComponent(RootEntryTelemetry);
        this.rootEntryTelemetry.initialize(
            () => this.getRootEntrySnapshot(),
            () => this.getRootEntryDiagnostics(),
        );

        this.AddButtonListener('node/bg/leftTop/exitButton', this.onexitButtonClick, this);
        this.AddButtonListener('node/bg/rightTop/exitButton', this.onexitButtonClick, this);

        if (!this.rootSDK.isWebGame()) this.addUIEventListener(UIEventName.UILogin_againLogin, this.retryLogin, this);
        this.addUIEventListener(UIEventName.UILogin_responseReady, this.prepareLoginEntry, this);
        this.addUIEventListener(UIEventName.UIRoot_retryLogin, this.retryLogin, this);
        this.addUIEventListener(UIEventName.UIRoot_returnToHost, this.returnToHost, this);
        this.addUIEventListener(UIEventName.UILogin_getLoginData, this.onLoginDataReceived, this);
        this.addUIEventListener(UIEventName.MainTaskInfo_Updated, this.preloadCurrentMainTaskTargetFrame, this);
        this.addUIEventListener(UIEventName.UIRoot_MainEntryProgress, this.onMainEntryProgress, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.onMainTransitionClosed, this);
        this.addUIEventListener(UIEventName.UIRoot_End, this.onRootEnd, this);
        this.addUIEventListener(UIEventName.UIRoot_setAnimationInputLock, this.onAnimationInputLock, this);
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.addUIEventListener(UIEventName.UISeasonTask_Completed, this.onSeasonTaskCompleted, this);
    }

    // Keep the loading cover interactive while blocking touches to the UI underneath it.
    private onRootTouchEndCapture(event: cc.Event.EventTouch & { simulate?: boolean }): void {
        if (this.isBack || this.frameRateAppHidden) return;
        if (this.hasAnimationInputLock() || this.isLoadingCoverBlockingTouch(event)) {
            event.stopPropagation();
        }
    }

    private onRootTouchCapture(event: cc.Event.EventTouch): void {
        if (this.isBack || this.frameRateAppHidden) return;
        if (this.hasAnimationInputLock() || this.isLoadingCoverBlockingTouch(event)) {
            event.stopPropagation();
        }
    }

    private isLoadingCoverBlockingTouch(event: cc.Event.EventTouch): boolean {
        if (!this.rootUI?.isLoadingVisible()) return false;
        const rootCanvas = this.node.getChildByName('RootCanvas');
        let target = event.target instanceof cc.Node ? event.target : null;
        while (target && target !== this.node) {
            if (target === rootCanvas) return true;
            target = target.parent;
        }
        return false;
    }

    private hasAnimationInputLock(): boolean {
        this.animationInputLocks.forEach(owner => {
            if (!cc.isValid(owner, true)) {
                this.animationInputLocks.delete(owner);
            }
        });
        return this.animationInputLocks.size > 0;
    }

    private onAnimationInputLock(data?: RootAnimationInputLockData): void {
        if (this.isBack || !data?.owner) return;
        if (data.locked) {
            if (cc.isValid(data.owner, true)) this.animationInputLocks.add(data.owner);
            return;
        }
        this.animationInputLocks.delete(data.owner);
    }

    private onSeasonTaskCompleted(): void {
        // Root 是跨棋盘/地图的唯一表现 owner，避免两个活动入口同时播达成音。
        if (this.isBack || this.frameRateAppHidden || !cc.isValid(this.node, true) || !this.node.activeInHierarchy)
            return;
        const now = Date.now();
        if (now - this.lastSeasonCompleteSoundAt < 750) return;
        this.lastSeasonCompleteSoundAt = now;
        SoundManager.Instance.PlaySound(SoundID.residentApproveB);
    }

    protected onEnable(): void {
        this.node.on(cc.Node.EventType.TOUCH_START, this.onRootTouchCapture, this, true);
        this.node.on(cc.Node.EventType.TOUCH_MOVE, this.onRootTouchCapture, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onRootTouchEndCapture, this, true);
        this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onRootTouchEndCapture, this, true);
        if (!this.frameRateAppHidden) {
            this.fpsRuntime?.resume();
        }
    }

    protected onDisable(): void {
        this.node.off(cc.Node.EventType.TOUCH_START, this.onRootTouchCapture, this, true);
        this.node.off(cc.Node.EventType.TOUCH_MOVE, this.onRootTouchCapture, this, true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onRootTouchEndCapture, this, true);
        this.node.off(cc.Node.EventType.TOUCH_CANCEL, this.onRootTouchEndCapture, this, true);
        this.fpsRuntime?.suspend();
    }

    private readonly onKeyCodeBack = (): void => {
        if (this.isBack) return;
        this.emitUI(UIEventName.OnKeyCodeBackTransfer);
    };

    private readonly onSDKAuthFailed = (): void => {
        if (this.isBack) return;
        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            title: '鉴权失败',
            text: '鉴权失败，请返回斗地主后重新进入游戏。',
            confirmText: '返回斗地主',
            confirmCallBack: UIEventName.UIRoot_returnToHost,
            showCancelButton: false,
        });
    };

    private readonly onSDKProfileReady = (): void => {
        if (this.isBack) return;
        void this.checkLogin();
    };

    private readonly onSDKExtraStrReceived = (data: string): void => {
        if (this.isBack) return;
        const shareModel = DataManager.getInstance().getModel<ShareDataModel>(ModelName.ShareData);
        if (!shareModel) {
            this.shareRequestPending = true;
            return;
        }
        PlayerManager.getInstance().extraStr = data;
        if (PlayerManager.getInstance().extraStr !== '') {
            if (
                ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
                    PlayerManager.getInstance().level,
                    ModelIds.Share,
                )
            ) {
                shareModel.netShareInfo(Number(PlayerManager.getInstance().extraStr));
            } else {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '未达到分享开启要求等级' });
            }
        }
    };

    private prepareSDKExit(): void {
        if (this.exitPrepared) return;
        this.exitPrepared = true;
        this.isBack = true;
        if (this.timeService) {
            this.timeService.dispose();
            ServiceLocator.unregister(ServiceName.Time, this.timeService);
            this.timeService = null;
        }
        this.mainEntryLoadingPending = false;
        this.clearMainEntryStallTimer();
        this.rootEntryTelemetry?.dispose();
        this.animationInputLocks.clear();
        this.rootSDK?.prepareSDKExit();
        this.rootRes?.cancelPendingLoads();
        this.preparingLogin = null;
        const dataManager = this.node.getComponent(DataManager);
        if (dataManager) {
            dataManager.clear();
            dataManager.resetModels(ModelName.ShopData);
        }
        ErrorMessage.dispose();
        this.unscheduleAllCallbacks();
        cc.game.off(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.off(cc.game.EVENT_SHOW, this.onShow, this);
        this.rootUI?.stopTipAnimation();
    }

    protected adaptPC() {
        const startSpace = this.getChildByUrl('node/bg/start space');
        if (startSpace) {
            startSpace.scale = 1.2;
        }
        this.getChildByUrl('node/bg/leftTop/exitButton').active = false;
    }

    loadComponent() {
        ServiceLocator.register(ServiceName.Json, new JsonService());
        ServiceLocator.register(ServiceName.Map, new MapService());
        this.node.addComponent(ResManager);
        const uiManager = this.node.addComponent(UIManager);
        uiManager.Init(this.getChildByUrl('RootCanvas/MiddlePanel'));
        uiManager.releaseUIViewCacheOnClose = util.isAppPCGame();
        this.node.addComponent(SoundManager);
        this.node.addComponent(UIController);
        ServiceLocator.register(ServiceName.RedPoint, new RedPointManager());
        this.node.addComponent(DataManager);
        const modulePreloadService = this.node.addComponent(ModulePreloadService);

        const spriteAtlasService = new SpriteAtlasService();
        ServiceLocator.register(ServiceName.SpriteAtlas, spriteAtlasService);

        initializeModulePreloads(modulePreloadService);
        const mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.resHelpService = new ResHelpService(this, mainAsset);
        ServiceLocator.register(ServiceName.ResHelp, this.resHelpService);
        //
        ServiceLocator.register(ServiceName.Player, PlayerManager.getInstance());
        this.timeService = new TimeService();
        ServiceLocator.register(ServiceName.Time, this.timeService);
        this.timeService.start();
    }

    private retryLogin(): void {
        if (this.isBack) return;
        const login = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
        if (login?.pendingResponse) {
            void this.prepareLoginEntry();
            return;
        }
        if (this.rootSDK.isWebGame()) {
            this.emitUI(UIEventName.UILogin_retryCurrentAccount);
            return;
        }
        this.doLogin();
    }

    private returnToHost(): void {
        if (this.isBack) return;
        this.rootSDK.backToHost();
    }

    onexitButtonClick() {
        if (this.isBack) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.rootSDK.backToHost();
    }

    start() {
        if (this.isBack) return;

        cc.game.on(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.on(cc.game.EVENT_SHOW, this.onShow, this);
        this.rootEntryTelemetry.authenticationStarted();
        void this.rootSDK.requestAuth();
    }

    update(_dt: number): void {
        this.resHelpService?.update();
        if (this.isBack) return;
        this.updateMainEntryRevealTimer();
        this.hideLoadingBgAfterUIViewLoaded();
        if (!this.mainMusicStarted && this.mainEntryEndReceived && this.rootUI.isProgressComplete()) {
            this.mainMusicStarted = true;
            this.rootSDK.playMainMusic();
        }
    }

    private getRootEntrySnapshot(): RootEntrySnapshot {
        return {
            loadingVisible: this.rootUI.isLoadingVisible(),
            startupProgress: this.rootUI.getStartupProgress(),
            miniCloudProgress: this.resHelpService?.getMiniCloudWarmupProgress() ?? 0,
            miniCloudPending: this.miniCloudWarmupPending,
            miniCloudReady: this.resHelpService?.isMiniCloudWarmupReady() ?? false,
            mainEntryPending: this.mainEntryLoadingPending,
            mapProgress: this.mainEntryMapProgress,
            tilesProgress: this.mainEntryTilesProgress,
            prefabProgress: this.mainEntryPrefabProgress,
            mapReady: this.mainEntryMapReady,
            tilesReady: this.mainEntryTilesReady,
            prefabsReady: this.mainEntryPrefabsReady,
            endReceived: this.mainEntryEndReceived,
            transitionClosed: this.mainEntryTransitionClosed,
        };
    }

    private getRootEntryDiagnostics(): Record<string, string | number | boolean> {
        try {
            const network = NetManager.getInstance();
            const data = DataManager.getInstance();
            const map = data.getModel<MapDataModel>(ModelName.MapData);
            const guide = data.getModel<GuideDataModel>(ModelName.GuideData);
            const buildInfo = map?.getEntryBuildInfoDiagnostics();
            return {
                'socket_status': network.isBusinessReady()
                    ? 'ready'
                    : network.isConnected()
                      ? 'connected'
                      : 'not_connected',
                'socket_reconnect_stage': network.getSocketReconnectStage(),
                'guide_step': String(guide?.getGuideValue() ?? ''),
                'build_info_status': buildInfo?.status ?? 'unknown',
                'build_info_elapsed_ms': buildInfo?.elapsedMs ?? 0,
                'build_info_error_code': buildInfo?.errorCode ?? '',
                ...(this.node.getComponent(UIController)?.getRootMainEntryDiagnostics() ?? {
                    'main_view_status': 'unavailable',
                }),
            };
        } catch {
            return { 'diagnostics_status': 'unavailable' };
        }
    }

    private onGameEntryRequested(): void {
        if (this.isBack) return;
        if (this.mainEntryLoadingPending) {
            this.gameEntryDuringMainLoading = true;
            return;
        }
        if (!this.awaitingMainEntryRequest) return;
        this.awaitingMainEntryRequest = false;
        this.rootUI.completeRootLoadingWithoutMainEntry();
    }

    private onMainEntryRequested(): void {
        if (this.isBack) {
            return;
        }
        this.finishNewPlayerEntry();
        this.preloadCurrentMainTaskTargetFrame();

        const loadingVisible = this.rootUI?.isLoadingVisible() || false;
        if (!loadingVisible) {
            return;
        }

        this.awaitingMainEntryRequest = false;
        this.gameEntryDuringMainLoading = false;
        this.mainEntryLoadingPending = true;
        this.resetMainEntryStallTimer();
        this.mainEntryTransitionClosed = false;
        this.mainEntryEndReceived = false;
        this.mainEntryMapReady = false;
        this.mainEntryTilesReady = false;
        this.mainEntryPrefabsReady = false;
        this.mainEntryPrefabProgressReceived = false;
        this.mainEntryMapProgress = 0;
        this.mainEntryTilesProgress = 0;
        this.mainEntryPrefabProgress = 0;
        this.node.getComponent(UIController)?.prepareRootLoadingMainEntry();
        this.rootUI.updateMainEntryProgress(0, 0, 0);
    }

    private onMainEntryProgress(data?: MainEntryProgressData): void {
        if (!data || typeof data.progress !== 'number' || !isFinite(data.progress)) return;
        const progress = Math.max(0, Math.min(1, data.progress));
        if (!this.mainEntryLoadingPending) return;

        const previousProgress = this.mainEntryMapProgress + this.mainEntryTilesProgress + this.mainEntryPrefabProgress;

        if (data.source === 'map') {
            this.mainEntryMapProgress = Math.max(this.mainEntryMapProgress, progress);
            this.mainEntryMapReady = this.mainEntryMapProgress >= 1;
        } else if (data.source === 'prefab') {
            this.mainEntryPrefabProgressReceived = true;
            this.mainEntryPrefabProgress = Math.max(this.mainEntryPrefabProgress, progress);
            this.mainEntryPrefabsReady = this.mainEntryPrefabProgress >= 1;
        } else if (data.source === 'tiles') {
            this.mainEntryTilesProgress = Math.max(this.mainEntryTilesProgress, progress);
            this.mainEntryTilesReady = this.mainEntryTilesProgress >= 1;
        } else {
            return;
        }
        if (this.mainEntryMapProgress + this.mainEntryTilesProgress + this.mainEntryPrefabProgress > previousProgress) {
            this.resetMainEntryStallTimer();
        }
        this.rootUI.updateMainEntryProgress(
            this.mainEntryMapProgress,
            this.mainEntryTilesProgress,
            this.mainEntryPrefabProgress,
        );
    }

    private async onMainTransitionClosed(readyBoard?: number): Promise<void> {
        if (!this.isBack && readyBoard === OpenID.Game && this.finishNewPlayerEntry()) {
            this.preloadCurrentMainTaskTargetFrame();
        }
        if (this.gameEntryDuringMainLoading && this.mainEntryLoadingPending && !this.isBack) {
            const gameView = UIManager.Instance?.GetUIView(UIName.UIGame);
            if (gameView && cc.isValid(gameView, true) && gameView.activeInHierarchy) {
                this.gameEntryDuringMainLoading = false;
                this.mainEntryLoadingPending = false;
                this.clearMainEntryStallTimer();
                this.rootUI.releaseProgressDisplayCap();
                this.rootUI.completeRootLoadingWithoutMainEntry();
                return;
            }
        }
        if (!this.mainEntryLoadingPending || this.mainEntryTransitionClosed) return;
        this.mainEntryTransitionClosed = true;
        this.resetMainEntryStallTimer();

        if (!this.mainEntryTilesReady) {
            try {
                await this.node.getComponent(UIController)?.waitForRootMainEntryViewportReady();
            } catch (error) {
                if (cc.isValid(this.node, true) && !this.isBack) {
                    ErrorMessage.reportMainEntryError(error, 'main_viewport');
                    cc.warn('[UIRootUICtrl] viewport tile readiness wait failed', error);
                }
            }
        }

        if (!cc.isValid(this.node, true) || this.isBack || !this.mainEntryLoadingPending) return;
        this.mainEntryMapReady = true;
        this.mainEntryMapProgress = 1;
        this.mainEntryTilesReady = true;
        this.mainEntryTilesProgress = 1;
        if (!this.mainEntryPrefabProgressReceived) {
            this.mainEntryPrefabProgress = 1;
            this.mainEntryPrefabsReady = true;
        }
        this.rootUI.updateMainEntryProgress(
            this.mainEntryMapProgress,
            this.mainEntryTilesProgress,
            this.mainEntryPrefabProgress,
        );
    }

    private onRootEnd(): void {
        if (!this.mainEntryLoadingPending || this.isBack) return;
        this.mainEntryEndReceived = true;
        this.resetMainEntryStallTimer();
        this.rootUI.releaseProgressDisplayCap();
    }

    private resetMainEntryStallTimer(): void {
        this.clearMainEntryStallTimer();
        this.mainEntryStallTimer = setTimeout(() => {
            this.mainEntryStallTimer = null;
            if (this.isBack || !this.mainEntryLoadingPending) return;
            if (this.frameRateAppHidden) {
                this.resetMainEntryStallTimer();
                return;
            }
            const diagnostics = this.getRootEntryDiagnostics();
            const entryStage = !this.mainEntryMapReady
                ? 'main_map'
                : !this.mainEntryTilesReady
                  ? 'main_tiles'
                  : !this.mainEntryPrefabsReady
                    ? 'main_prefab'
                    : 'waiting_events';
            let substage = entryStage;
            if (entryStage === 'main_map') substage = String(diagnostics['map_phase'] || 'unknown');
            else if (entryStage === 'main_tiles') substage = 'visible_tiles';
            else if (entryStage === 'waiting_events' && !this.mainEntryEndReceived) substage = 'root_end';
            else if (entryStage === 'waiting_events' && !this.mainEntryTransitionClosed) substage = 'transition_closed';
            ErrorMessage.reportMainEntryError(new Error('Main entry stalled for 30 seconds'), 'main_entry_stalled', {
                'entry_stage': entryStage,
                'substage': substage,
                'map_progress': this.mainEntryMapProgress,
                'tiles_progress': this.mainEntryTilesProgress,
                'prefab_progress': this.mainEntryPrefabProgress,
                'end_received': this.mainEntryEndReceived,
                'transition_closed': this.mainEntryTransitionClosed,
                'loading_visible': this.rootUI.isLoadingVisible(),
                ...diagnostics,
            });
        }, UIRootUICtrl.MainEntryStallTimeoutMs);
    }

    private clearMainEntryStallTimer(): void {
        if (this.mainEntryStallTimer !== null) clearTimeout(this.mainEntryStallTimer);
        this.mainEntryStallTimer = null;
    }

    private updateMainEntryRevealTimer(): void {
        if (!this.mainEntryRevealLastTick || this.frameRateAppHidden) return;
        const now = Date.now();
        this.mainEntryRevealElapsedMs += Math.max(0, now - this.mainEntryRevealLastTick);
        this.mainEntryRevealLastTick = now;
    }

    private hideLoadingBgAfterUIViewLoaded(): void {
        if (this.isBack || !UIManager.Instance || !UIManager.Instance.uiRoot) {
            return;
        }
        if (!this.rootUI.isLoadingVisible() && !this.mainEntryLoadingPending) return;

        if (this.awaitingMainEntryRequest || this.preparingLogin) return;

        const hasUIView = UIManager.Instance.uiRoot.children.some(child => child.isValid && child.activeInHierarchy);
        if (!hasUIView) {
            return;
        }

        if (this.mainEntryLoadingPending) {
            if (
                !this.mainEntryTransitionClosed ||
                !this.mainEntryEndReceived ||
                !this.mainEntryMapReady ||
                !this.mainEntryTilesReady ||
                !this.mainEntryPrefabsReady
            ) {
                const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
                if (
                    this.rootUI.isLoadingVisible() &&
                    this.mainEntryRevealElapsedMs >= UIRootUICtrl.MainEntryRevealTimeoutMs &&
                    !this.gameEntryDuringMainLoading &&
                    mainView &&
                    cc.isValid(mainView, true) &&
                    mainView.activeInHierarchy &&
                    mainView.getComponent(UIMainUICtrl)
                ) {
                    this.rootUI.setLoadingVisible(false);
                    this.mainEntryRevealLastTick = 0;
                }
                return;
            }
            this.mainEntryLoadingPending = false;
            this.mainEntryRevealLastTick = 0;
            this.clearMainEntryStallTimer();
            this.rootUI.completeMainEntryLoading();
        }

        if (hasUIView) {
            this.rootUI.setLoadingVisible(false);
        }
    }

    private async printDevicePerformance(): Promise<void> {
        let summary: string;
        try {
            const info = await readWeChatDevice();
            if (!info) return;
            const result = info.mobile ? assessDevice(info) : undefined;
            const fields: string[] = [];
            if (result) {
                const tier = result.tier === 'MIDDLE' ? 'mide' : result.tier.toLowerCase();
                const source = result.source === 'wechat' ? '微信机型档估算' : result.source;
                fields.push(`得分=${result.score.toFixed(2)} 档位=${tier} 依据=${source}`);
                if (result.limits.length) fields.push(`限档=${result.limits.join('+')}`);
            } else {
                fields.push(`得分=未评分 档位=未知 依据=${info.mobile ? '信息不足' : '非手机环境'}`);
            }
            let memory = '未知';
            if (info.memoryMB) memory = `${info.memoryMB} MB`;
            else if (result?.sampleMemoryMB) memory = `${result.sampleMemoryMB} MB（机型库参考）`;
            const mhz = (value?: number): string => (value ? `${value} MHz` : '未知');
            fields.push(
                `平台=微信小游戏(${info.platform ?? '未知'}) 系统=${info.system ?? cc.sys.os}`,
                `品牌=${info.brand ?? '未知'} 设备=${info.model ?? '未知'} 芯片=${result?.soc ?? info.cpu ?? '未知'}`,
                `微信CPU=${info.cpu ?? '未知'} GPU渲染器=${info.gpuRenderer ?? '未知'}`,
                `内存=${memory} 剩余外存=未知`,
                `微信性能等级=${info.benchmarkLevel ?? '未知'} 微信机型档位=${info.modelLevel ?? '未知'}`,
                `机型库参考：物理核数=${result?.cores ?? '未知'} CPU最大频率=${mhz(result?.cpuMHz)} GPU频率=${mhz(result?.gpuMHz)}`,
            );
            summary = fields.join(' ');
        } catch {
            summary = '微信设备信息读取或评分失败，跳过本次分级';
        }
        if (this.isBack || !cc.isValid(this.node, true)) return;
        console.log(`[DevicePerformance] ${summary}`);
    }

    private initFPSRuntime(): void {
        this.fpsRuntime = this.getComponent(FPSRuntime) || this.addComponent(FPSRuntime);
        this.fpsRuntime.initialize();
    }

    public setSmartAntiStutterEnabled(enabled: boolean): void {
        this.fpsRuntime?.setEnabled(enabled);
    }

    onHide() {
        if (this.isBack) return;
        this.updateMainEntryRevealTimer();
        this.preTime = Date.now();
        this.frameRateAppHidden = true;
        this.fpsRuntime?.suspend();
        NetManager.getInstance().onAppHide();
    }

    onShow() {
        if (this.isBack) return;
        this.frameRateAppHidden = false;
        if (this.mainEntryRevealLastTick) this.mainEntryRevealLastTick = Date.now();
        if (this.enabledInHierarchy) {
            this.fpsRuntime?.resume();
        }
        this.rootSDK.resumeMusic();
        NetManager.getInstance().onAppShow();
        const dataManager = DataManager.getInstance();
        if (dataManager.getModel(ModelName.GameData)) {
            dataManager.getModel<LoginDataModel>(ModelName.LoginData)?.refreshStaminaRestoredSubscribeSetting();
            this.rootSDK.requestExtraStr();
        } else {
            this.shareRequestPending = true;
        }
    }

    onDestroy() {
        ErrorMessage.dispose();
        this.prepareSDKExit();
        if (ServiceLocator.has(ServiceName.Json)) {
            const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
            jsonService.dispose();
            ServiceLocator.unregister(ServiceName.Json, jsonService);
        }
        if (ServiceLocator.has(ServiceName.Map)) {
            const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
            mapService.dispose();
            ServiceLocator.unregister(ServiceName.Map, mapService);
        }
        if (this.resHelpService) {
            this.resHelpService.dispose();
            ServiceLocator.unregister(ServiceName.ResHelp, this.resHelpService);
            this.resHelpService = null;
        }
        this.onDisable();
        cc.game.off(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.off(cc.game.EVENT_SHOW, this.onShow, this);
        super.onDestroy();
    }

    async checkLogin() {
        if (this.isBack) return;
        this.miniCloudWarmupPending = false;
        this.awaitingMainEntryRequest = false;

        if (this.rootSDK.isWebGame()) {
            this.getChildByUrl('node/bg/leftTop/exitButton').active = false;
            this.getChildByUrl('node/bg/rightTop/exitButton').active = false;

            const view = await UIManager.Instance.IE_ShowUIView(UIName.UILogin);
            if (this.isBack || !view || !cc.isValid(view, true)) {
                return;
            }
            view.addComponent(UILoginUICtrl);
        } else {
            this.doLogin();
        }
    }

    private async prepareLoginEntry(): Promise<void> {
        if (this.isBack) return;
        const dataManager = DataManager.getInstance();
        const login = dataManager.getModel<LoginDataModel>(ModelName.LoginData);
        const response = login?.pendingResponse;
        if (!response || this.preparingLogin === response) return;
        const isCurrent = (): boolean =>
            !this.isBack && cc.isValid(this.node, true) && login.pendingResponse === response;
        this.preparingLogin = response;
        this.rootUI.setLoadingVisible(true);
        this.rootEntryTelemetry.loginResourcesStarted();
        try {
            await this.rootRes.preloadLoginResources(this.rootUI);
            if (!isCurrent()) return;
            const lineTaskVersion = response['role']['line_task_version'] || 0;
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadLineTaskJson(lineTaskVersion);
        } catch {
            if (!isCurrent()) return;
            this.rootUI.setLoadingVisible(false);
            this.emitUI(UIControllerName.UIController_UICommonActionTip, {
                title: '资源加载失败',
                text: '请检查网络后重试。',
                confirmText: '重试加载',
                confirmCallBack: UIEventName.UIRoot_retryLogin,
                cancelText: '返回斗地主',
                cancelCallBack: UIEventName.UIRoot_returnToHost,
            });
            return;
        } finally {
            if (this.preparingLogin === response) this.preparingLogin = null;
        }
        if (!isCurrent()) return;
        initializeDataModels(dataManager);
        login.completeLogin();
    }

    private onLoginDataReceived(responseData: LoginResponse): void {
        if (this.isBack) return;
        if (this.shareRequestPending) {
            this.shareRequestPending = false;
            this.rootSDK.requestExtraStr();
        }
        this.mainEntryRevealElapsedMs = 0;
        this.mainEntryRevealLastTick = Date.now();
        this.preloadCurrentMainTaskTargetFrame();
        // The server returns new_role=0 only for the account-creation login.
        if (responseData?.['role']?.['new_role'] === 0) {
            this.mainEntryRevealLastTick = 0;
            this.rootUI.completeRootLoadingWithoutMainEntry();
            return;
        }

        const resHelpService = this.resHelpService;
        this.awaitingMainEntryRequest = true;
        this.rootUI.showMiniCloudLoading();
        this.rootUI.completeMiniCloudLoading();
        if (!resHelpService) {
            cc.error('[UIRootUICtrl] ResHelpService is unavailable; cloud warmup skipped');
            return;
        }

        this.miniCloudWarmupPending = true;
        void resHelpService.requestMiniCloudWarmup().then(
            () => {
                if (!cc.isValid(this.node, true) || this.isBack) return;
                this.miniCloudWarmupPending = false;
            },
            error => {
                if (cc.isValid(this.node, true) && !this.isBack) {
                    this.miniCloudWarmupPending = false;
                    cc.error('[UIRootUICtrl] mini-cloud background warmup failed', error);
                }
            },
        );
    }

    private finishNewPlayerEntry(): boolean {
        const login = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
        if (!login?.finishNewPlayerEntry()) return false;
        void this.resHelpService?.requestMiniCloudWarmup();
        return true;
    }

    private preloadCurrentMainTaskTargetFrame(): void {
        const data = DataManager.getInstance();
        if (this.isBack || data.getModel<LoginDataModel>(ModelName.LoginData)?.isNewPlayerEntryPending) {
            return;
        }

        const taskModel = data.getModel<TaskDataModel>(ModelName.TaskData);
        const currentTask = taskModel?.curLineTask;
        const currentTaskConfig = currentTask?.task_id
            ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
                  currentTask.task_id,
              ) as TBLineTask | null)
            : null;
        const taskConfig =
            currentTask?.status === 2
                ? currentTaskConfig?.next
                    ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
                          currentTaskConfig.next,
                      ) as TBLineTask | null)
                    : null
                : currentTaskConfig;
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const resourcePaths: Array<string | null> = [];

        if (taskConfig?.cate === MainTaskType.BuyBuild) {
            const buildID = (taskConfig.Building || []).find(id => id > 0) || 0;
            const building = buildID
                ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildID) as TBBuilding | null)
                : null;
            if (building) {
                resourcePaths.push(mapService.getBuildSpriteFramePathForBuilding(building, building.itemid));
                const firstLevelBuild = new BuildData();
                firstLevelBuild.id = building.id;
                firstLevelBuild.level = 1;
                resourcePaths.push(mapService.getBuildSpriteFramePath(firstLevelBuild));
            }
        } else if (taskConfig?.cate === MainTaskType.UpgradeBuild) {
            const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            if (mapModel) {
                const targetBuild = this.upgradeTaskTargetResolver.resolveTarget({
                    task: taskConfig,
                    builds: mapModel.builds,
                    positions: BuildUpgradeWorkflow.parseTaskPositions(taskConfig.pos),
                });
                if (targetBuild) {
                    resourcePaths.push(mapService.getBuildSpriteFramePath(targetBuild));
                    const upgradedBuild = mapService.cloneBuildData(targetBuild);
                    upgradedBuild.level = taskConfig.value || targetBuild.level + 1;
                    resourcePaths.push(mapService.getBuildSpriteFramePath(upgradedBuild));
                }
            }
        }

        void mapService.preloadTaskTargetSpriteFrames(resourcePaths);
    }

    doLogin() {
        if (this.isBack) return;
        this.emitUI(UIEventName.UILogin_requestStarted);
        const netType = PlayerManager.getInstance().netType;
        if (NetType.official === netType) {
            HttpManager.setAddress(SeverIPs.official);
        } else {
            HttpManager.setAddress(SeverIPs.Test);
        }

        const loginModel = initializeLoginDataModel(DataManager.getInstance());
        const name = PlayerManager.getInstance().HLDDZ_user.userid;
        loginModel.netLogin(name, {
            useRootFailureActions: true,
        });

        LoadRemoteManager.getInstance().loadImage(util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl));
    }
}

interface RootEntrySnapshot {
    loadingVisible: boolean;
    startupProgress: number;
    miniCloudProgress: number;
    miniCloudPending: boolean;
    miniCloudReady: boolean;
    mainEntryPending: boolean;
    mapProgress: number;
    tilesProgress: number;
    prefabProgress: number;
    mapReady: boolean;
    tilesReady: boolean;
    prefabsReady: boolean;
    endReceived: boolean;
    transitionClosed: boolean;
}

interface PrefabProgress {
    source: string;
    path?: string;
    total?: number;
}

/** Captures slow initial entry without owning or changing the loading flow. */
class RootEntryTelemetry extends cc.Component {
    private static readonly ThresholdMs = 20000;
    private readSnapshot: (() => RootEntrySnapshot) | null = null;
    private readDiagnostics: (() => Record<string, string | number | boolean>) | null = null;
    private lastTick = 0;
    private elapsedMs = 0;
    private stageStartedMs = 0;
    private lastProgressMs = 0;
    private stage = 'startup_resources';
    private lastSnapshot = '';
    private reported = false;
    private requestStallReported = false;
    private mainEntryEventReceived = false;
    private finished = false;
    private hidden = false;
    private loginStarted = false;
    private loginSucceeded = false;
    private newRole = false;
    private entryTarget: 'game' | 'main' | null = null;
    private prefabPath = '';
    private prefabTotal = 0;

    public initialize(
        readSnapshot: () => RootEntrySnapshot,
        readDiagnostics?: () => Record<string, string | number | boolean>,
    ): void {
        if (this.readSnapshot) return;
        this.readSnapshot = readSnapshot;
        this.readDiagnostics = readDiagnostics ?? null;
        this.lastTick = Date.now();
        const events = EventManager.getInstance();
        events.on(UIEventName.UILogin_requestStarted, this.onLoginStarted, this);
        events.on(UIEventName.UILogin_getLoginData, this.onLoginData, this);
        events.on(UIEventName.UIRoot_MainEntryProgress, this.onMainEntryProgress, this);
        events.on(UIControllerName.UIController_uiGame, this.onGameEntryRequested, this);
        events.on(UIControllerName.UIController_enterMain, this.onMainEntryRequested, this);
        cc.game.on(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.on(cc.game.EVENT_SHOW, this.onShow, this);
    }

    public authenticationStarted(): void {
        this.setStage('authentication');
    }

    public loginResourcesStarted(): void {
        this.setStage('login_resources');
    }

    public dispose(): void {
        if (!this.readSnapshot) return;
        this.readSnapshot = null;
        this.readDiagnostics = null;
        const events = EventManager.getInstance();
        events.off(UIEventName.UILogin_requestStarted, this.onLoginStarted, this);
        events.off(UIEventName.UILogin_getLoginData, this.onLoginData, this);
        events.off(UIEventName.UIRoot_MainEntryProgress, this.onMainEntryProgress, this);
        events.off(UIControllerName.UIController_uiGame, this.onGameEntryRequested, this);
        events.off(UIControllerName.UIController_enterMain, this.onMainEntryRequested, this);
        cc.game.off(cc.game.EVENT_HIDE, this.onHide, this);
        cc.game.off(cc.game.EVENT_SHOW, this.onShow, this);
    }

    protected onDestroy(): void {
        this.dispose();
    }

    protected update(): void {
        this.sample();
    }

    private onLoginStarted(): void {
        this.sample();
        this.loginStarted = true;
        this.entryTarget = null;
        this.mainEntryEventReceived = false;
        this.requestStallReported = false;
        this.lastTick = Date.now();
        this.setStage('login');
    }

    private onLoginData(response: LoginResponse): void {
        this.loginSucceeded = true;
        this.newRole = response?.['role']?.['new_role'] === 0;
    }

    private onGameEntryRequested(): void {
        this.entryTarget = 'game';
    }

    private onMainEntryRequested(): void {
        this.entryTarget = 'main';
        this.mainEntryEventReceived = true;
    }

    private onMainEntryProgress(data?: PrefabProgress): void {
        if (data?.source !== 'prefab') return;
        if (data.path) this.prefabPath = data.path;
        if (data.total) this.prefabTotal = data.total;
    }

    private onHide(): void {
        this.sample();
        this.hidden = true;
    }

    private onShow(): void {
        this.hidden = false;
        this.lastTick = Date.now();
    }

    private setStage(stage: string): void {
        if (this.stage === stage) return;
        this.stage = stage;
        this.stageStartedMs = this.elapsedMs;
    }

    private sample(): void {
        try {
            this.sampleEntry();
        } catch {
            // Diagnostics must never interrupt login or lifecycle events.
            this.finished = true;
        }
    }

    private sampleEntry(): void {
        const now = Date.now();
        const delta = Math.max(0, now - this.lastTick);
        this.lastTick = now;
        if (!this.readSnapshot || this.finished || this.hidden) return;
        const loginView = UIManager.Instance?.GetUIView(UIName.UILogin);
        if (!this.loginStarted && loginView && cc.isValid(loginView, true) && loginView.activeInHierarchy) return;
        this.elapsedMs += delta;
        const snapshot = this.readSnapshot();
        if (this.loginSucceeded && !snapshot.loadingVisible) {
            const targetIsGame = this.entryTarget === 'game' || (!this.entryTarget && this.newRole);
            const target = UIManager.Instance?.GetUIView(targetIsGame ? UIName.UIGame : UIName.UIMain);
            if (target && cc.isValid(target, true) && target.activeInHierarchy) {
                this.finished = true;
                return;
            }
        }
        this.updateStage(snapshot);
        const requestDiagnostics = this.stage === 'main_request' ? this.getDiagnostics() : null;
        const progress = [
            this.stage,
            snapshot.startupProgress,
            snapshot.mapProgress,
            snapshot.tilesProgress,
            snapshot.prefabProgress,
            snapshot.endReceived,
            snapshot.transitionClosed,
            this.prefabPath,
            requestDiagnostics?.['socket_status'],
            requestDiagnostics?.['socket_reconnect_stage'],
            requestDiagnostics?.['build_info_status'],
            requestDiagnostics?.['entry_target'],
        ].join('|');
        if (progress !== this.lastSnapshot) {
            this.lastSnapshot = progress;
            this.lastProgressMs = this.elapsedMs;
        }
        if (
            this.stage === 'main_request' &&
            !this.requestStallReported &&
            this.elapsedMs - this.lastProgressMs >= 30000
        ) {
            this.requestStallReported = true;
            const diagnostics = this.getDiagnostics();
            ErrorMessage.reportMainEntryError(
                new Error('Main request stalled for 30 seconds'),
                'main_request_stalled',
                {
                    'entry_stage': 'main_request',
                    'substage': this.getSubstage(diagnostics, snapshot),
                    ...diagnostics,
                },
            );
        }
        if (this.reported || this.elapsedMs < RootEntryTelemetry.ThresholdMs) return;
        this.reported = true;
        this.report(snapshot);
    }

    private updateStage(snapshot: RootEntrySnapshot): void {
        if (!this.loginSucceeded) return;
        if (this.entryTarget === 'game') {
            this.setStage('game_open');
        } else if (!snapshot.mainEntryPending) {
            this.setStage(this.entryTarget === 'main' ? 'main_open' : this.newRole ? 'game_open' : 'main_request');
        } else if (!snapshot.mapReady) {
            this.setStage('main_map');
        } else if (!snapshot.tilesReady) {
            this.setStage('main_tiles');
        } else if (!snapshot.prefabsReady) {
            this.setStage('main_prefab');
        } else {
            this.setStage('waiting_events');
        }
    }

    private report(snapshot: RootEntrySnapshot): void {
        const sdkAdapter = SDKAdapter.getInstance();
        const platform = util.isAppPCGame() ? 3 : sdkAdapter.isApp() ? 2 : sdkAdapter.isMini() ? 1 : 0;
        if (platform <= 0) return;
        const diagnostics = this.getDiagnostics();
        ErrorMessage.reportRoot20({
            'platform': platform,
            'stage': this.stage,
            'substage': this.getSubstage(diagnostics, snapshot),
            'elapsed_ms': Math.round(this.elapsedMs),
            'stage_elapsed_ms': Math.round(this.elapsedMs - this.stageStartedMs),
            'last_progress_age_ms': Math.round(this.elapsedMs - this.lastProgressMs),
            'startup_progress': snapshot.startupProgress,
            'mini_cloud_progress': snapshot.miniCloudProgress,
            'mini_cloud_pending': snapshot.miniCloudPending,
            'mini_cloud_finished': snapshot.miniCloudReady,
            'map_progress': snapshot.mapProgress,
            'tiles_progress': snapshot.tilesProgress,
            'prefab_progress': snapshot.prefabProgress,
            'map_ready': snapshot.mapReady,
            'tiles_ready': snapshot.tilesReady,
            'prefabs_ready': snapshot.prefabsReady,
            'prefab_path': this.prefabPath,
            'prefab_total': this.prefabTotal,
            'prefab_completed': Math.round(snapshot.prefabProgress * this.prefabTotal),
            'os': String(cc.sys.os || ''),
            'browser': String(cc.sys.browserType || ''),
            'user_agent': typeof navigator === 'undefined' ? '' : navigator.userAgent.slice(0, 256),
            'root_end_received': snapshot.endReceived,
            'transition_closed': snapshot.transitionClosed,
            'main_entry_requested': snapshot.mainEntryPending,
            'login_started': this.loginStarted,
            'new_role': this.newRole,
            ...diagnostics,
        });
    }

    private getDiagnostics(): Record<string, string | number | boolean> {
        try {
            return {
                ...(this.readDiagnostics?.() ?? {}),
                'entry_target': this.entryTarget ?? 'unknown',
                'main_entry_event_received': this.mainEntryEventReceived,
            };
        } catch {
            return { 'diagnostics_status': 'unavailable' };
        }
    }

    private getSubstage(diagnostics: Record<string, string | number | boolean>, snapshot: RootEntrySnapshot): string {
        if (this.stage === 'main_request') {
            if (diagnostics['socket_status'] !== 'ready') return 'socket';
            const status = String(diagnostics['build_info_status'] || 'unknown');
            return `build_info_${status}`;
        }
        if (this.stage === 'main_map') return String(diagnostics['map_phase'] || 'unknown');
        if (this.stage === 'main_tiles') return 'visible_tiles';
        if (this.stage === 'waiting_events') {
            if (!snapshot.endReceived) return 'root_end';
            if (!snapshot.transitionClosed) return 'transition_closed';
        }
        return this.stage;
    }
}

class RootSDK extends cc.Component {
    private callbacks: RootSDKCallbacks | null = null;
    private exitStarted = false;
    private authAttemptId = 0;
    private authPending = false;

    beginGameEntry(): void {
        this.exitStarted = false;
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        if (mapService.isExitStarted()) {
            mapService.dispose();
            ServiceLocator.register(ServiceName.Map, new MapService());
        }
        if (
            !ServiceLocator.has(ServiceName.Json) ||
            ServiceLocator.get<IJsonService>(ServiceName.Json).isExitStarted()
        ) {
            ServiceLocator.register(ServiceName.Json, new JsonService());
        }
        SDKAdapter.getInstance().beginGameEntry();
    }

    initialize(callbacks: RootSDKCallbacks): void {
        this.callbacks = callbacks;
        SDKAdapter.getInstance().HLDDZ_onKeyCodeBack(this.onKeyCodeBack);
    }

    async requestAuth(): Promise<void> {
        if (this.exitStarted || this.authPending) return;

        this.authPending = true;
        const authAttemptId = ++this.authAttemptId;
        SDKAdapter.getInstance().HLDDZ_requestAuth((data: number) => {
            if (!this.isAuthAttemptCurrent(authAttemptId) || !this.authPending) return;

            this.authPending = false;
            if (data === 0) {
                this.callbacks?.onAuthFailed();
                return;
            }

            this.getPlayerProfile(authAttemptId);
        });

        const frameRate = await SDKAdapter.getInstance().HLDDZ_getCPGameFPSById(cpConfig.cpId);
        cc.game.setFrameRate(frameRate);
        if (util.isAppPCGame()) {
            cc.game.setFrameRate(50);
        }
    }

    isWebGame(): boolean {
        return SDKAdapter.getInstance().isWebGame();
    }

    backToHost(): void {
        if (this.exitStarted) return;
        SDKAdapter.getInstance().HLDDZ_backTo();
    }

    playMainMusic(): void {
        if (this.exitStarted) return;
        SDKAdapter.getInstance().HLDDZ_PlayMusic(MusicID['main']);
    }

    resumeMusic(): void {
        if (this.exitStarted) return;
        SDKAdapter.getInstance().HLDDZ_ResumeMusic();
    }

    requestExtraStr(): void {
        if (this.exitStarted) return;
        SDKAdapter.getInstance().HLDDZ_getExtraStr(this.onExtraStrReceived);
    }

    prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.authAttemptId++;
        this.authPending = false;
        SDKAdapter.getInstance().HLDDZ_onKeyCodeBack(null);
        this.callbacks = null;
    }

    onDestroy(): void {
        this.prepareSDKExit();
    }

    private readonly onKeyCodeBack = (): void => {
        if (this.exitStarted) return;
        this.callbacks?.onBackKey();
    };

    private readonly onExtraStrReceived = (data: string): void => {
        if (this.exitStarted) return;
        this.callbacks?.onExtraStrReceived(data);
    };

    private async getPlayerProfile(authAttemptId: number): Promise<void> {
        try {
            SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (_data: number) => {
                if (!this.isAuthAttemptCurrent(authAttemptId)) return;

                const dataManager = DataManager.getInstance();
                dataManager.diamondBeforePayment = PlayerManager.getInstance().HLDDZ_user.diamondCount;

                SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                    if (!this.isAuthAttemptCurrent(authAttemptId)) return;
                    console.warn('HLDDZ_getPlayerProfile HLDDZ_queryViewableAdCount ', data);
                    dataManager.canAd = data;
                });

                this.callbacks?.onProfileReady();
            });
        } catch (err) {
            console.error('getPlayerProfile', err);
        }
    }

    private isAuthAttemptCurrent(authAttemptId: number): boolean {
        return !this.exitStarted && authAttemptId === this.authAttemptId;
    }
}

class RootUI extends cc.Component {
    private static readonly StartupProgressWeight = 0.6;
    private static readonly MiniCloudProgressWeight = 0.2;
    private static readonly MainEntryProgressWeight = 0.2;
    private static readonly MainEntryMapProgressWeight = 0.4;
    private static readonly MainEntryTilesProgressWeight = 0.2;
    private static readonly MainEntryPrefabProgressWeight = 0.4;
    // 根进度覆盖启动资源、小云预热和首屏主界面资源；首屏资源完成前将进度限制在 100% 以下。
    private static readonly EntryApproximateSizeMB = 11;
    private static readonly MainPreloadDisplayMinSizeHundredths = 1090;
    private static readonly MainPreloadDisplayMaxSizeHundredths = 1098;
    private loadingBackground!: cc.Node;
    private loadingContainer: cc.Node | null = null;
    private rootCanvas: cc.Node | null = null;
    private loadingContainerOriginalSiblingIndex = -1;
    private percentLabel!: cc.Node;
    private tipLabel!: cc.Node;
    private progressBar!: cc.Node;
    private displayProgressLimitRatio = 1;
    private tipAnimationStopped = false;
    private startupProgress = 0;
    private miniCloudProgress = 0;
    private mainEntryProgress = 0;

    onLoad(): void {
        this.loadingBackground = cc.find('node/bg', this.node);
        this.loadingContainer = this.loadingBackground.parent;
        this.rootCanvas = this.node.getChildByName('RootCanvas');
        this.loadingContainerOriginalSiblingIndex = this.loadingContainer?.getSiblingIndex() ?? -1;
        this.percentLabel = cc.find('node/bg/bottom/percent', this.node);
        this.tipLabel = cc.find('node/bg/bottom/tip', this.node);
        this.progressBar = cc.find('node/bg/bottom/bar', this.node);
        const displaySizeHundredths =
            RootUI.MainPreloadDisplayMinSizeHundredths +
            Math.floor(
                Math.random() *
                    (RootUI.MainPreloadDisplayMaxSizeHundredths - RootUI.MainPreloadDisplayMinSizeHundredths + 1),
            );
        this.displayProgressLimitRatio = displaySizeHundredths / 100 / RootUI.EntryApproximateSizeMB;
        this.adaptRoot();
        this.updateProgressRatio(0);
        this.startTipAnimation();
        this.syncLoadingLayerOrder(this.loadingBackground.active);
    }

    public getStartupProgress(): number {
        return this.startupProgress;
    }

    public updateStartupProgress(cur: number, total: number): void {
        this.startupProgress = total > 0 ? cur / total : 0;
        this.updateOverallProgress();
    }

    public showMiniCloudLoading(): void {
        this.setLoadingVisible(true);
        this.miniCloudProgress = 0;
        this.updateOverallProgress();
    }

    public updateMiniCloudProgress(progress: number): void {
        const normalizedProgress = Math.max(this.miniCloudProgress, Math.max(0, Math.min(1, progress)));
        if (this.miniCloudProgress === normalizedProgress) return;
        this.miniCloudProgress = normalizedProgress;
        this.updateOverallProgress();
    }

    public completeMiniCloudLoading(): void {
        this.miniCloudProgress = 1;
        this.updateOverallProgress();
    }

    public updateMainEntryProgress(mapProgress: number, tilesProgress: number, prefabProgress: number): void {
        const normalizedMapProgress = Math.max(0, Math.min(1, mapProgress));
        const normalizedTilesProgress = Math.max(0, Math.min(1, tilesProgress));
        const normalizedPrefabProgress = Math.max(0, Math.min(1, prefabProgress));
        this.mainEntryProgress =
            normalizedMapProgress * RootUI.MainEntryMapProgressWeight +
            normalizedTilesProgress * RootUI.MainEntryTilesProgressWeight +
            normalizedPrefabProgress * RootUI.MainEntryPrefabProgressWeight;
        this.updateOverallProgress();
    }

    public completeMainEntryLoading(): void {
        this.mainEntryProgress = 1;
        this.updateOverallProgress();
    }

    public releaseProgressDisplayCap(): void {
        this.displayProgressLimitRatio = 1;
        this.updateOverallProgress();
    }

    public completeRootLoadingWithoutMainEntry(): void {
        this.miniCloudProgress = 1;
        this.mainEntryProgress = 1;
        this.updateOverallProgress();
    }

    public isLoadingVisible(): boolean {
        return this.loadingBackground.active;
    }

    public isProgressComplete(): boolean {
        return (
            this.startupProgress >= 1 &&
            this.miniCloudProgress >= 1 &&
            this.mainEntryProgress >= 1 &&
            this.displayProgressLimitRatio >= 1
        );
    }

    public setLoadingVisible(visible: boolean): void {
        if (visible) this.syncLoadingLayerOrder(true);
        this.loadingBackground.active = visible;
        if (!visible) this.syncLoadingLayerOrder(false);
    }

    private syncLoadingLayerOrder(visible: boolean): void {
        const loadingContainer = this.loadingContainer;
        const rootCanvas = this.rootCanvas;
        if (
            !loadingContainer ||
            !rootCanvas ||
            !cc.isValid(loadingContainer, true) ||
            !cc.isValid(rootCanvas, true) ||
            loadingContainer.parent !== this.node ||
            rootCanvas.parent !== this.node
        ) {
            return;
        }

        // UIMain is under RootCanvas; raise the sibling branch containing node/bg while the cover is visible.
        const targetSiblingIndex = visible ? this.node.childrenCount - 1 : this.loadingContainerOriginalSiblingIndex;
        if (targetSiblingIndex < 0 || loadingContainer.getSiblingIndex() === targetSiblingIndex) return;
        loadingContainer.setSiblingIndex(targetSiblingIndex);
    }

    public stopTipAnimation(): void {
        this.tipAnimationStopped = true;
        if (this.tipLabel && cc.isValid(this.tipLabel, true)) cc.Tween.stopAllByTarget(this.tipLabel);
    }

    onDestroy(): void {
        this.stopTipAnimation();
        if (ServiceLocator.has(ServiceName.SpriteAtlas)) {
            const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
            spriteAtlasService.dispose();
            ServiceLocator.unregister(ServiceName.SpriteAtlas, spriteAtlasService);
        }
    }

    private startTipAnimation(): void {
        cc.tween(this.tipLabel)
            .delay(0.5)
            .call(() => this.updateRandomTip())
            .delay(1.5)
            .call(() => this.updateRandomTip())
            .delay(1.5)
            .call(() => this.updateRandomTip())
            .start();
    }

    private updateRandomTip(): void {
        if (this.tipAnimationStopped || !cc.isValid(this.tipLabel, true)) return;
        const tipIndex = Math.floor(Math.random() * Tips.length);
        this.tipLabel.getComponent(cc.Label).string = Tips[tipIndex];
        this.tipLabel.opacity = 255;
    }

    private updateProgressRatio(progress: number): void {
        const displayProgress = this.getDisplayProgressRatio(progress);
        this.progressBar.getComponent(cc.Sprite).fillRange = displayProgress;
        this.percentLabel.getComponent(cc.Label).string = `${Math.floor(displayProgress * 100)}%`;
        this.percentLabel.setPosition(cc.v3(-320 + Math.floor(displayProgress * 636), this.percentLabel.y, 0));
        this.tipLabel.setPosition(cc.v3(0, this.percentLabel.y + 100, 0));
    }

    private updateOverallProgress(): void {
        const progress =
            this.startupProgress * RootUI.StartupProgressWeight +
            this.miniCloudProgress * RootUI.MiniCloudProgressWeight +
            this.mainEntryProgress * RootUI.MainEntryProgressWeight;
        this.updateProgressRatio(progress);
    }

    private getDisplayProgressRatio(progress: number): number {
        const normalizedProgress = Math.max(0, Math.min(1, progress));
        return Math.min(normalizedProgress, this.displayProgressLimitRatio);
    }

    private adaptRoot(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);

        let realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);
        let realWidth = designWidth;
        const isShortPortrait = realSize.height < designHeight && realSize.height > realSize.width;
        if (isShortPortrait) {
            realHeight = util.clamp(realSize.height, 1334, 1334 * 2);
        }

        const isWideScreen = realSize.height < realSize.width;
        if (isWideScreen) {
            realWidth = realHeight * (frameSize.width / frameSize.height);
        }

        const area = cc.v2(60, 60);
        const diffY = realHeight / 2 - designHeight / 2 - area.y;
        const diffX = (realWidth - designWidth) / 2;
        cc.find('node/bg/leftTop', this.node).setPosition(-diffX, diffY);
        cc.find('node/bg/rightTop', this.node).setPosition(diffX, diffY);
        cc.find('node/bg/bottom', this.node).setPosition(0, -diffY);
    }
}

class RootRes extends cc.Component {
    private loginResources: Promise<void> | null = null;
    private cancelled = false;

    public preloadLoginResources(ui: RootUI): Promise<void> {
        if (!this.loginResources) {
            this.loginResources = this.loadLoginResources(ui).catch(error => {
                this.loginResources = null;
                throw error;
            });
        }
        return this.loginResources;
    }

    private async loadLoginResources(ui: RootUI): Promise<void> {
        const controller = this.node.getComponent(UIController);
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const stages = [
            () => Promise.all([
                controller.prepareCommonLoading(),
                controller.prepareNetLoading(),
                controller.prepareReconnectPrompt(),
                ResManager.Instance.IE_GetAssetsInBundleDir(BundleName.BundleMain, 'Table/json', cc.JsonAsset),
            ]),
            () => json.loadAllJson(),
            () => atlas.loadItems1SpriteAtlas(),
            () => atlas.loadItems2SpriteAtlas(),
            () => atlas.loadItems3SpriteAtlas(),
            () => atlas.loadItems5SpriteAtlas(),
            () => atlas.loadSpriteAtlasByDocument(PlistConfig.activityIcons.name),
        ];
        for (let index = 0; index < stages.length; index++) {
            if (this.cancelled || !cc.isValid(this, true)) return;
            await stages[index]();
            if (this.cancelled || !cc.isValid(this, true)) return;
            ui.updateStartupProgress(index + 1, stages.length);
        }
    }

    public cancelPendingLoads(): void {
        this.cancelled = true;
    }

    onDestroy(): void {
        this.cancelPendingLoads();
    }
}
