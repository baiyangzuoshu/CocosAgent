import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import NetConfig from '../Config/NetConfig';
import { profileRuntime } from '../UI/Util/RuntimeProfiler';
import ErrorMessage from '../ErrorMessage';
import LegacyApiAdapter from '../DataModel/Api/LegacyApiAdapter';
import {
    ServiceName,
    ChessType,
    GuideActivityOrderActions,
    GuideTriggerBubbleID,
    GuideTriggerCartBagID,
    GuideTriggerCartMergeID,
    GuideTriggerDailyTaskID,
    GuideTriggerDailyTaskReadyTimeout,
    GuideTriggerGeneratorDetailID,
    GuideTriggerGeneratorUpgradeID,
    GuideTriggerGeneratorUpgradeIDs,
    GuideTriggerFoodGeneratorID,
    GuideTriggerFoodMergeID,
    GuideTriggerGiftGeneratorID,
    GuideTriggerAnimalCoinMergeID,
    GuideTriggerGiftBagID,
    GuideTriggerGiftOpenID,
    GuideTriggerGiftSpeedID,
    GuideTriggerOrderFireRewardID,
    GuideTriggerOrderItemDetailID,
    GuideTriggerOrderNoticeID,
    GuideTriggerMaxEnergyID,
    GuideTriggerPowerBuyID,
    GuideTriggerWarehouseID,
    GuideTriggerFactoryID,
    GuideTriggerIceID,
    GuideTriggerSlothOrderAvatarIDs,
    GuideTriggerSlothOrderID,
    GuideTriggerSlothOrderActivityID,
    GuideTriggerSpeedBoost4ID,
    GuideTriggerSpeedDetailID,
    HapticStyle,
    ItemCate,
    Items,
    LayerZIndex,
    MergeHintDelay,
    ModelName,
    NetRequestCode,
    OpenID,
    PieceActionType,
    PieceHigh,
    PieceWidth,
    RedPointName,
    SoundID,
    Tasks,
    TipText,
    UIEventNameM,
    UIGameGuideTable,
    itemH,
    itemW,
    LevelLock,
    isRedChestItemId,
    isGreenChestItemId,
} from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import type { TBItem, TBBoard } from '../Config/JsonTypes';
import type {
    activityItemData,
    BoardBuildTransition,
    BubbleBreathNode,
    buildAutoRequest,
    BuildGeneratorRequest,
    buildRequest,
    buyRequest,
    DriftBoardScoreSource,
    enterResponse,
    ErrorResponse,
    FactoryCollectRequest,
    FactoryMergeResult,
    GeneratorUpgradePopupData,
    GeneratorPowerState,
    gowarehouseRequest,
    itemsData,
    mapData,
    PendingBuildRequest,
    PendingSandRequest,
    PieceJson,
    PieceJsonPos,
    Pos,
    QuickSellRequest,
    sellRequest,
    speedResponse,
    successResponse,
    taskResponse,
    tearRequest,
} from '../Config/types';
import PieceCreate from './PieceCreate';
import TouchMove from './TouchMove';
import DataManager from '../Manager/DataManager';
import TriggerActivityOrder from '../Guide/TriggerGuide/TriggerActivityOrder';
import { GuideIDs } from '../Guide/MainLineTask';
import TriggerOrderItemDetail from '../Guide/TriggerGuide/TriggerOrderItemDetail';
import TriggerOrderNotice from '../Guide/TriggerGuide/TriggerOrderNotice';
import SDKAdapter from '../SDKAdapter';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import type ActivityDataModel from '../DataModel/ActivityDataModel';
import TaskWork from './taskWork';
import { getOrderViewportChildActive } from './activityWork';
import GameUtil from './GameUtil';
import GameBoardEffect from './GameBoardEffect';
import GameBoardCellFactory from './GameBoardCellFactory';
import GameBoardCreateQueue from './GameBoardCreateQueue';
import type BakingContestDataModel from '../DataModel/BakingContestDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import { type GuideRequestFailure, type GuideTriggerRequestResult } from '../DataModel/GuideDataModel';
import type MapDataModel from '../DataModel/MapDataModel';
import RedPointBadgeUICtrl from '../UI/Common/RedPointBadgeUICtrl';
import UIUtil from '../UI/Util/UIUtil';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import { ClientEvent } from '../Config/types';
import { ArtPath } from '../Config/ArtPath';
//import { createGameGeneratorBuildTestResponse } from "../../tests/GameGeneratorBuildTest"

type BoardRollbackData = {
    newX: number;
    newY: number;
    item: number;
    mask: number;
    guid: number;
    gitemid: number;
    num: number;
    state: number;
    end_time: number;
    type: number;
};
type ItemNumberRollState = { value: number; target: number; callback?: (dt: number) => void };
type BubbleRequestContext = {
    sourceGuid: number;
    sourceGitemid: number;
    bubbleSourceGuidSet: Set<number>;
    completeGuideTriggerBubble: boolean;
    driftScoreEligible?: boolean;
};
type SellRequestContext = {
    sourceX: number;
    sourceY: number;
    sourceGuid: number;
    sourceGitemid: number;
    itemId: number;
    showRevoke: boolean;
    localSourceNumBase?: number;
};
type BubbleRequestData = string | { name?: string; status?: string };
type BubbleAdState = { expired: boolean; buying: boolean; result?: boolean };
type BubbleAnimationKind = 'puncture' | 'purchase';
type BubbleBreathDriverNode = BubbleBreathNode & { __bubbleBreathProgress?: number };
type SocketReconnectRefreshState = {
    boardReady: boolean;
    orderReady: boolean;
    orderRequestStarted: boolean;
    orderRequestName: string;
    readyCallbacks: Array<() => void>;
};

type BottomDetailView = {
    selectionKey: string;
    title: string;
    description: string;
    buttons: string[];
    labels: Record<string, string>;
    delTime: boolean;
    ad?: { eventName: string; argument: string };
};

type GeneratorDeleteGuard = {
    sameOrHigherCount: number;
    highestGeneratorChess1Empty: boolean;
    hasProducingGenerator: boolean;
};

type BottomButtonEffectNode = cc.Node & { __bottomButtonFinished?: () => void };
type GameCreateAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
};
type SyncBubbleBreathStateOptions = {
    itemNode?: cc.Node;
    bubbleNode?: cc.Node;
    cell?: PieceJson;
    topItemIcon?: cc.Node;
};
type FindBuildAutoOptions = {
    startX: number;
    startY: number;
    board: PieceJson[][];
    num: number;
};
type GameCreateAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
};
type GameCreateRuntimeNode = cc.Node & {
    __luckyCreateRevealToken?: number;
    __fullMaskOpenToken?: number;
    __orderGuid?: number;
    __orderAvatar?: number;
    __orderAvatarReady?: Promise<void>;
    __orderAppearPending?: boolean;
    __orderAppearTimelinePlaying?: boolean;
    __orderCompleteAvatarAnimationPlaying?: boolean;
};
type BubblePunctureAnimationState = {
    kind: BubbleAnimationKind;
    sourceGuid: number;
    sourceGitemid: number;
    x: number;
    y: number;
    root: cc.Node;
    oldPieceNode: cc.Node;
    resultPieceNode: cc.Node;
    startedAt: number;
    resultRevealStarted: boolean;
    resultRevealFinished: boolean;
    visualFinished: boolean;
    resultReady: boolean;
};

type PlayLuckyCreateRevealOptions = {
    type: number;
    childNode: cc.Node;
    effectParent?: cc.Node;
    bottomNode?: cc.Node;
};
type PlaySellCoinMoreIconEffectOptions = {
    x: number;
    y: number;
    num: number;
    path: string;
    destPath?: string;
    skipFireReward?: boolean;
};
type ShowGeneratedPieceAirRewardOptions = {
    x: number;
    y: number;
    gitemid: number;
    airNumChange?: number;
};
type SetBoxOpenOptions = {
    showMaps: mapData[];
    x: number;
    y: number;
    sourceItem?: mapData;
    localSourceNum?: number;
};
type EmitGameGuideTriggerOptions = {
    guideTriggerId: number;
    targetGitemid?: number;
    targetGuid?: number;
    bubbleTargetReady?: boolean;
};
type RememberGeneratorDetailGuideTriggerOptions = {
    targetGitemid?: number;
    targetGuid?: number;
    source?: 'entry' | 'merge';
    targetItemId?: number;
};
type EmitTearResultPieceOptions = {
    result: mapData;
    bubbleSourceGuidSet?: Set<number>;
    userOperation?: boolean;
    playCreateRevealTween?: boolean;
};
type PlayIceMeltEffectOptions = {
    x: number;
    y: number;
    sourceGitemid: number;
    sourceGuid: number;
};
type PlayBubblePunctureEffectOptions = {
    x: number;
    y: number;
    sourceGitemid: number;
    sourceGuid: number;
    kind?: BubbleAnimationKind;
};
type PlaySellRewardEffectOptions = {
    x: number;
    y: number;
    data: successResponse;
    sellItemId: number;
};
type FlyEnterSpeedEffectOptions = {
    effectNode: cc.Node;
    effectRoot: cc.Node;
    targetNode: cc.Node;
    token: number;
    onComplete?: () => void;
};
type PiecePowerStateData = { type?: number };
type PiecePowerCellData = { num?: number; end_time?: number; mask?: number; type?: number };
type SyncPiecePowerStateOptions = {
    itemNode: cc.Node | undefined;
    topNode: cc.Node | undefined;
    itemD: PiecePowerStateData | undefined;
    cell: PiecePowerCellData | undefined;
    currentTime: number;
};
type IceMeltAnimationState = {
    sourceGuid: number;
    sourceGitemid: number;
    x: number;
    y: number;
    visualFinished: boolean;
    resultReady: boolean;
    result?: mapData;
    userOperation: boolean;
};
type TearResultContext = {
    sourceGitemids: number[];
    bubbleSourceGuidSet?: Set<number>;
    bubbleSourceGitemids?: Set<number>;
    iceSourceGitemids?: Set<number>;
    userOperation?: boolean;
};
type GuideRequestRecoveryState = {
    guideId: number;
    isTrigger: boolean;
    boardReady: boolean;
    orderReady: boolean;
    orderRequestName: string;
    refreshRetryCallback?: () => void;
    retryCallback?: () => void;
};

type BuildCdGuideContext = {
    sourceItemId: number;
    guideTriggerId: number;
    isGemPayment?: boolean;
};

/**
 * `GameCreate` 是 `UIGame` 界面的玩法入口控制器：
 * - 初始化棋盘数据 `board[y][x]`（配表 + 服务器存档/运行态）
 * - 动态生成棋盘 UI（Root/Board/items|bottom|top 三层）
 * - 绑定按钮/事件，驱动 `TouchMove` / `PieceCreate` 完成交互与表现
 * - 对接服务端接口：订单、仓库、卖出、撕碎、购买、保存地图等
 *
 * 约定：
 * - 棋盘变化统一通过 `UIEventNameM.GAMECHANGE` 事件进入 `gameChange()`
 * - `PieceJson` / `PieceJsonPos` 字段含义见 `assets/Scripts/Config/types.ts`
 */
export default class GameCreate extends TaskWork {
    private generatorUpgradeReturn?: GeneratorUpgradePopupData;
    private static readonly FirstGuideTriggerId = 1;
    private static readonly FirstGuideTriggerActivityId = 13;
    private static readonly GeneratorDetailPrerequisiteGuideTriggerId = 42;
    private static readonly SuperTimesGuidePending = 0;
    private static readonly SuperTimesGuideCompleted = 1;
    private static readonly RandomMaskNodeNames = ['mask', 'mask2', 'mask3', 'mask4'];
    private static readonly FireFlyTrailEffectPath = ArtPath['FX_wuzituowei'].path;
    private static readonly EnterSpeedEffectPath = ArtPath['FX_X8d'].path;
    private static readonly EnterSpeedEffectClipName = 'X8d';
    private static readonly EnterSpeedArriveEffectPath = ArtPath['FX_x8sg'].path;
    private static readonly EnterSpeedArriveEffectClipName = 'x8sg';
    private static readonly BubblePurchaseShellInflateDuration = 0.1;
    private static readonly BubblePurchaseShellSettleDuration = 0.05;
    private static readonly BubblePurchaseShellExpandDuration = 0.43;
    private static readonly BubblePurchaseRevealStartTime = 0.58;
    private static readonly BubblePurchaseRevealDuration = 0.3;
    private static readonly BubblePunctureAnimationDelay = 0.3; //气泡延迟
    private static readonly BoardPieceGuideRetryInterval = 0.1;
    private static readonly BoardRequestRetryInterval = 1;
    private static readonly SlothOrderGuideReadyCheckInterval = 0.05;
    private static readonly GeneratorTimeProgressMax = 0.9;
    private gameChangeListenerAdded = false;
    private loadingShowTime = 0;
    private leftGroupNode?: cc.Node;
    private leftGroupBagNode?: cc.Node;
    private leftGroupLineTaskNode?: cc.Node;
    private leftGroupVisible?: boolean;
    private loadingNode?: cc.Node;
    private loadingChildNode?: cc.Node;
    private entryGuideLoadingActive = false;
    private readonly entryGuideLoadingTimeoutCallback = () => this.setEntryGuideLoading(false);
    private readonly itemNumberRollDuration = 0.6;
    private readonly fireFlyDuration = 0.65;
    private readonly enterSpeedEffectFallbackDuration = 1;
    private readonly enterSpeedEffectPreScaleDuration = 0.12;
    private readonly enterSpeedEffectFlyDuration = 0.45;
    private readonly enterSpeedDetailPopupCheckInterval = 0.2;
    private readonly enterSpeedTimeTipDuration = 2;
    private static readonly BubbleBreathTweenTag = 0x424252;
    private readonly bubbleBreathScale = 1.05;
    private readonly bubbleBreathDownOffset = 2;
    private readonly bubbleBreathHalfDuration = 0.9;
    private itemNumberRollStates: Record<string, ItemNumberRollState> = {};
    private readonly sandRequestOwner = {};
    private fireFlyEffectNode?: cc.Node;
    private fireFlyEffectToken = 0;
    private enterSpeedEffectNode?: cc.Node;
    private enterSpeedArriveEffectNode?: cc.Node;
    private enterSpeedEffectToken = 0;
    private enterSpeedArriveEffectToken = 0;
    private pendingEnterSpeedEffect = false;
    private pendingEnterSpeedDetail = false;
    private pendingEnterSpeedTip = false;
    private enterSpeedDetailPopupCheckCallback?: () => void;
    private hasCheckedEnterSpeedTipThisEntry = false;
    private hasShownEnterSpeedEffectThisEntry = false;
    private readonly hideEnterSpeedTimeTipCallback = () => this.hideEnterSpeedTimeTip();
    private initialBoardReadyForOpen = false;
    private initialPieceUiReadyForOpen = false;
    private initialOrderReadyForOpen = false;
    private initialOrderUiLoaded = false;
    private pendingGuideAfterOrderAppear = 0;
    private uiOpenClosed = false;
    private openReadyResolved = false;
    private openReadyCallbacks: Array<() => void> = [];
    private readonly entryTaskDetailFlowState: {
        enterInfo?: enterResponse;
        handled: boolean;
        claimPopupRequested: boolean;
        openedGuideTriggerIds: number[];
        retryCallback?: () => void;
    } = {
        handled: false,
        claimPopupRequested: false,
        openedGuideTriggerIds: [],
    };
    private readonly slothOrderGuideMenuState: {
        updateToken: number;
        pending: boolean;
        readyCheckCallback?: () => void;
    } = {
        updateToken: 0,
        pending: false,
    };
    private refreshingBoardAfterFailedRequest = false;
    private boardRefreshVersion = 0;
    private boardRefreshWaitingForRequests = false;
    private runtimeErrorRecoveryPending = false;
    private runtimeErrorRecoveryScheduled = false;
    private readonly deferredBoardDeadlines = new Set<number>();
    private enterGameRetryCallback?: () => void;
    private enterInfoRetryCallback?: () => void;
    private readonly boardRefreshLoadingOwner = {};
    private readonly enterInfoLoadingOwner = {};
    private guideRequestRecoveryToken = 0;
    private guideRequestRecoveryState?: GuideRequestRecoveryState;
    private socketReconnectRefreshState?: SocketReconnectRefreshState;
    private socketReconnectRefreshPending = false;
    private boardCreateVersion = 0;
    private boardUiReady = false;
    private factoryRefreshPending = false;
    private readonly bubbleGuideTriggerState: {
        targetGitemid: number;
        targetGuid: number;
        source: '' | 'entry' | 'merge';
        targetReady: boolean;
        guideRequested: boolean;
    } = { targetGitemid: 0, targetGuid: 0, source: '', targetReady: false, guideRequested: false };
    private readonly iceGuideTriggerState: {
        targetGitemid: number;
        targetGuid: number;
        source: '' | 'entry' | 'merge';
        guideRequested: boolean;
    } = { targetGitemid: 0, targetGuid: 0, source: '', guideRequested: false };
    private readonly generatorDetailGuideTriggerState: {
        targetGitemid: number;
        targetGuid: number;
        targetItemId: number;
        source: '' | 'entry' | 'merge';
    } = { targetGitemid: 0, targetGuid: 0, targetItemId: 0, source: '' };
    private pendingGameGuideTriggerId = 0;
    private generatorEffectsSuppressed = false;
    private chestCells?: { x: number; y: number }[];
    private bottomDetailState: Pick<BottomDetailView, 'selectionKey' | 'ad'> = { selectionKey: '' };
    private sellRequesting = false;
    private type7BoxInfoLocked = false;
    private powerBuyRequestedDuringWait = false;
    private bubblePunctureAnimations = new Map<number, BubblePunctureAnimationState>();
    private readonly pendingBubbleAds = new Map<number, BubbleAdState>();
    private readonly cancelFactoryCollections = new Set<() => void>();
    private iceMeltAnimations = new Map<number, IceMeltAnimationState>();
    private readonly autoBuildQueueState = { activeGitemid: 0, pendingGitemids: [] as number[] };

    protected onEnable(): void {
        super.onEnable();
        if (this.socketReconnectRefreshPending) {
            this.onSocketReconnected();
        }
        if (this.runtimeErrorRecoveryPending) this.onRuntimeError();
    }

    protected onDisable(): void {
        this.powerBuyRequestedDuringWait = false;
        this.finishBubblePunctureVisuals();
    }

    protected onDestroy(): void {
        this.cancelFactoryCollections?.forEach(cancel => cancel());
        DataManager.getInstance()
            .getModel<BakingContestDataModel>(ModelName.BakingContestData)
            ?.clearBoardScoreSources();
        this.pendingBubbleAds.clear();
        this.boardRefreshVersion++;
        this.boardRefreshWaitingForRequests = false;
        this.deferredBoardDeadlines.clear();
        [
            cc.Node.EventType.TOUCH_START,
            cc.Node.EventType.TOUCH_MOVE,
            cc.Node.EventType.TOUCH_END,
            cc.Node.EventType.TOUCH_CANCEL,
        ].forEach(type => this.node.off(type, this.onBoardRecoveryTouch, this, true));
        this.gameModel.pendingSandRequests.forEach((request, gitemid) => {
            if (request.owner === this.sandRequestOwner) {
                this.gameModel.pendingSandRequests.delete(gitemid);
            }
        });
        const guideModel = DataManager.getInstance()?.getModel(ModelName.GuideData) as GuideDataModel | undefined;
        guideModel?.finishGeneratorUpgradePopupWait(GuideIDs.GeneratorUpgradeDialogue);
        const keepGeneratorUpgradePopup = !!this.generatorUpgradeReturn;
        this.generatorUpgradeReturn = undefined;
        if (!keepGeneratorUpgradePopup && UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade)) {
            UIManager.Instance.DestroyUIView(UIName.UIGeneratorUpgrade);
        }
        this.resetBtnNodeEffects();
        this.chestCells = undefined;
        this.bottomDetailState = { selectionKey: '' };
        const adButton = this.getChildByUrl('bottom/btnNode/ad');
        if (adButton && cc.isValid(adButton)) {
            adButton.off('click', this.onBottomDetailAdClick, this);
        }
        this.getComponent(GameBoardCreateQueue)?.cancel();
        this.clearSlothOrderGuideMenuState();
        this.clearPendingBubbleGuideTrigger();
        this.clearPendingIceGuideTrigger();
        this.clearPendingGeneratorDetailGuideTrigger();
        this.clearGuideRequestRecoveryState();
        this.clearEnterGameRetry();
        this.clearEnterInfoRetry();
        this.setBoardRequestLoading(this.boardRefreshLoadingOwner, false);
        this.setBoardRequestLoading(this.enterInfoLoadingOwner, false);
        this.unschedule(this.refreshPushedItemsIfNeeded);
        this.unschedule(this.refreshActivityOrders);
        this.pendingGameGuideTriggerId = 0;
        this.unschedule(this.tryResolveGameGuideOpenPending);
        this.clearNextEntryGuideTriggerSchedule();
        this.setEntryGuideLoading(false);
        this.stopWaitingEnterSpeedDetail();
        this.unschedule(this.hideEnterSpeedTimeTipCallback);
        this.clearEnterSpeedEffect();
        this.clearFireFlyRewardEffect(false);
        this.clearBubblePunctureEffects();
        this.clearIceMeltEffects();
        this.resetAutoBuildQueue();
        this.type7BoxInfoLocked = false;
        this.socketReconnectRefreshPending = false;
        this.finishSocketReconnectRefresh();
        super.onDestroy();
    }

    protected onOrderAppearReady(_name: string) {
        // A board update may supersede the initial 'chuxian' render while its
        // avatars load. The latest finished batch owns readiness, regardless of name.
        if (this.initialOrderReadyForOpen) {
            return;
        }
        this.initialOrderReadyForOpen = true;
        this.tryResolveInitialOpenReady();
    }

    protected onOrderLoadFinished(name: string) {
        super.onOrderLoadFinished(name);
        const entryFlowHandledBeforeRender = this.entryTaskDetailFlowState.handled;
        this.initialOrderUiLoaded = true;
        this.emitUI(UIEventName.UIGame_orderRenderFinished);
        this.scheduleSlothOrderGuideReadyCheck(0);
        this.markSocketReconnectOrderReady(name);
        if (this.markGuideRequestRecoveryOrderReady(name)) {
            return;
        }
        this.tryShowPendingGuideAfterOrderAppear();
        this.tryShowEntryGuideTrigger();
        if (entryFlowHandledBeforeRender) {
            this.scheduleNextEntryGuideTrigger();
        }
    }

    protected onOrderLoadFailed(name: string): void {
        const state = this.guideRequestRecoveryState;
        if (!state || name !== state.orderRequestName) {
            return;
        }

        state.boardReady = false;
        state.orderReady = false;
    }

    protected shouldSkipOrderLoad(name: string): boolean {
        const state = this.guideRequestRecoveryState;
        return !!state && name !== state.orderRequestName;
    }

    protected scheduleActivityOrderRefresh(): void {
        // 同一帧收到多个活动开关通知时只拉一次订单。
        this.unschedule(this.refreshActivityOrders);
        this.scheduleOnce(this.refreshActivityOrders, 0);
    }

    private refreshActivityOrders(): void {
        if (!cc.isValid(this.node, true)) return;
        // 恢复流程在棋盘就绪后会主动拉单。若已发出，沿用其请求名，保留恢复完成回调。
        const recovery = this.guideRequestRecoveryState ?? this.socketReconnectRefreshState;
        if (recovery && !recovery.boardReady) return;
        void this.orderShow(recovery?.orderRequestName);
    }

    protected onOrderMenuUpdated() {
        this.scheduleNextEntryGuideTrigger();
        if (!this.hasGuideTriggerSlothOrder()) {
            this.clearSlothOrderGuideMenuState();
            return;
        }

        const state = this.slothOrderGuideMenuState;
        if (state.readyCheckCallback) {
            this.unschedule(state.readyCheckCallback);
        }
        state.updateToken++;
        state.pending = true;
        state.readyCheckCallback = undefined;
        this.scheduleSlothOrderGuideReadyCheck(0);
    }

    protected onFireRewardNodesRefreshed() {
        if (this.initialOrderUiLoaded && this.entryTaskDetailFlowState.handled) {
            this.scheduleNextEntryGuideTrigger();
        }
    }

    protected shouldDeferOrderAppearAnimation(name: string) {
        const reconnectOrderRequestName = this.socketReconnectRefreshState?.orderRequestName;
        return (
            !this.uiOpenClosed && (!this.openReadyResolved || name === 'chuxian' || name === reconnectOrderRequestName)
        );
    }

    private onUIOpenClosed() {
        this.uiOpenClosed = true;
        this.playPendingOrderAppearAnimation();
        this.tryShowPendingGuideAfterOrderAppear();
        this.scheduleSlothOrderGuideReadyCheck(0);
        // UIOpen_closed is emitted before the transition view is destroyed, so restart idle timing next frame.
        this.scheduleOnce(() => {
            if (cc.isValid(this.node)) {
                this.scheduleNextEntryGuideTrigger();
                this.scheduleNearestMergeHint();
            }
        }, 0);
    }

    public waitForOpenReady(timeout = 0): Promise<void> {
        if (this.openReadyResolved) {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            let done = false;
            let fallback: (() => void) | undefined;
            const finish = () => {
                if (done) {
                    return;
                }
                done = true;
                if (fallback) {
                    this.unschedule(fallback);
                }
                resolve();
            };
            this.openReadyCallbacks.push(finish);
            if (timeout > 0) {
                fallback = () => this.resolveOpenReady();
                this.scheduleOnce(fallback, timeout);
            }
        });
    }

    public waitForSocketReconnectReady(): Promise<void> {
        const state = this.socketReconnectRefreshState;
        if (!state || (state.boardReady && state.orderReady)) {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            state.readyCallbacks.push(resolve);
        });
    }

    private beginSocketReconnectRefresh(): void {
        this.finishSocketReconnectRefresh();
        const guideOrderRequestName = this.guideRequestRecoveryState?.orderRequestName;
        this.socketReconnectRefreshState = {
            boardReady: false,
            orderReady: false,
            orderRequestStarted: false,
            orderRequestName: guideOrderRequestName || `socketReconnect${this.boardRefreshVersion + 1}`,
            readyCallbacks: [],
        };
        this.emitUI(UIControllerName.UIController_UIOpen, {
            openID: OpenID.Game,
            waitForGameReconnectRefresh: true,
        });
        this.uiOpenClosed = false;
        this.refreshBoardFromServer();
    }

    private markSocketReconnectBoardReady(): void {
        const state = this.socketReconnectRefreshState;
        if (!state || state.boardReady) {
            return;
        }
        const guideOrderRequestName = this.guideRequestRecoveryState?.orderRequestName;
        if (guideOrderRequestName) {
            state.orderRequestName = guideOrderRequestName;
        }
        state.boardReady = true;
        if (!guideOrderRequestName && !state.orderRequestStarted) {
            this.markSocketReconnectOrderRequestStarted(state.orderRequestName);
            void this.orderShow(state.orderRequestName);
        }
        this.tryResolveSocketReconnectRefresh(state);
    }

    private markSocketReconnectOrderReady(name: string): void {
        const state = this.socketReconnectRefreshState;
        if (!state || !state.orderRequestStarted || state.orderRequestName !== name || state.orderReady) {
            return;
        }
        state.orderReady = true;
        this.tryResolveSocketReconnectRefresh(state);
    }

    private markSocketReconnectOrderRequestStarted(name: string): void {
        const state = this.socketReconnectRefreshState;
        if (!state || state.orderRequestName !== name) {
            return;
        }
        state.orderRequestStarted = true;
    }

    private tryResolveSocketReconnectRefresh(state: SocketReconnectRefreshState): void {
        if (this.socketReconnectRefreshState !== state || !state.boardReady || !state.orderReady) {
            return;
        }
        this.socketReconnectRefreshState = undefined;
        const callbacks = state.readyCallbacks.splice(0);
        callbacks.forEach(callback => callback());
    }

    private finishSocketReconnectRefresh(): void {
        const state = this.socketReconnectRefreshState;
        if (!state) {
            return;
        }
        this.socketReconnectRefreshState = undefined;
        const callbacks = state.readyCallbacks.splice(0);
        callbacks.forEach(callback => callback());
    }

    private resolveOpenReady() {
        if (this.openReadyResolved) {
            return;
        }
        this.openReadyResolved = true;
        this.tryShowEntryGuideTrigger();
        const callbacks = this.openReadyCallbacks.splice(0);
        callbacks.forEach(callback => callback());
    }

    protected isBoardReadyForOrderReward() {
        return !this.gameModel.boardRecovering && this.boardUiReady && this.hasUsableBoardItemCells();
    }

    public isBoardUiCreated() {
        return this.boardUiReady;
    }

    private hasUsableBoardItemCells() {
        const itemRoot = this.getChildByUrl('Root/Board/items');
        if (!itemRoot || !cc.isValid(itemRoot)) {
            return false;
        }

        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            const group = itemRoot.getChildByName(`group${y}`);
            if (!group || !cc.isValid(group)) {
                return false;
            }
            const groupChildren = group.children;
            if (!groupChildren) {
                return false;
            }
            for (let x = 0; x < row.length; x++) {
                const itemCell = group.getChildByName(`piece${x + 1}`) || groupChildren[x];
                if (!itemCell || !cc.isValid(itemCell)) {
                    return false;
                }
                const itemCellChildren = itemCell.children;
                if (
                    !itemCellChildren ||
                    !itemCellChildren.some(
                        (node: cc.Node) =>
                            !!node && cc.isValid(node) && (node.name.includes('itemC') || node.name.includes('ItemC')),
                    )
                ) {
                    return false;
                }
            }
        }
        return true;
    }

    private markInitialBoardReadyForOpen() {
        this.initialBoardReadyForOpen = true;
        this.tryResolveInitialOpenReady();
    }

    private markInitialPieceUiReadyForOpen() {
        this.initialPieceUiReadyForOpen = true;
        this.tryResolveInitialOpenReady();
    }

    private tryResolveInitialOpenReady() {
        if (
            this.openReadyResolved ||
            !this.initialBoardReadyForOpen ||
            !this.initialPieceUiReadyForOpen ||
            !this.initialOrderReadyForOpen
        ) {
            return;
        }
        this.resolveOpenReady();
    }

    /** 入仓校验不通过或请求失败时，撤销拖拽到仓库的过渡表现并恢复原棋盘显示。 */
    private rollbackWarehouseTransition(onFinished?: () => void) {
        if (this.touchMove) {
            this.touchMove.cancelWarehouseTransition(onFinished);
            return;
        }
        onFinished?.();
    }

    private rollbackWarehouseTransitionWithTip(text: string, x: number, y: number) {
        this.rollbackWarehouseTransition(() => {
            const anchorNode = this.getBoardItemIconNode(y, x) || this.getBoardItemCellNode(y, x);
            if (!anchorNode || !cc.isValid(anchorNode)) {
                return;
            }
            this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text, node: anchorNode });
        });
    }

    private createBoardRollbackData(x: number, y: number) {
        const cell = this.gameModel.board[y]?.[x];
        if (!cell || !cell.item) {
            return undefined;
        }
        return {
            newX: x,
            newY: y,
            item: cell.item,
            mask: cell.mask,
            guid: cell.guid,
            gitemid: cell.gitemid,
            num: cell.num,
            state: cell.state,
            end_time: cell.end_time,
            type: cell.type,
        };
    }

    private findBoardCellByGitemidAndType(gitemid: number, type: number) {
        if (!gitemid) {
            return undefined;
        }
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (cell && Number(cell.gitemid) === gitemid && Number(cell.type) === type) {
                    return { x, y, cell };
                }
            }
        }
        return undefined;
    }

    private findBoardCellByGuidAndType(guid: number, type: number, expectedGitemid = 0) {
        const pos = this.gameModel.TbBoardData.get(guid)?.pos;
        if (!guid || !pos) {
            return undefined;
        }

        const y = Number(pos.split('-')[0]);
        const x = Number(pos.split('-')[1]);
        const cell = this.gameModel.getBoard()[y]?.[x];
        if (!cell || Number(cell.item || 0) <= 0 || Number(cell.type) !== type) {
            return undefined;
        }
        if (expectedGitemid > 0 && Number(cell.gitemid || 0) !== expectedGitemid) {
            return undefined;
        }
        return { x, y, cell };
    }

    private findFirstBoardCellByType(type: number) {
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (cell && Number(cell.item || 0) > 0 && Number(cell.gitemid || 0) > 0 && Number(cell.type) === type) {
                    return { x, y, cell };
                }
            }
        }
        return undefined;
    }

    private findBoardCellByGuidAndItem(guid: number, itemId: number, expectedGitemid = 0) {
        const pos = this.gameModel.TbBoardData.get(guid)?.pos;
        if (!guid || !itemId || !pos) {
            return undefined;
        }

        const y = Number(pos.split('-')[0]);
        const x = Number(pos.split('-')[1]);
        const cell = this.gameModel.getBoard()[y]?.[x];
        if (!this.isVisibleBoardItemGuideTarget(cell, itemId, expectedGitemid)) {
            return undefined;
        }
        return { x, y, cell };
    }

    private findFirstBoardCellByItem(itemId: number) {
        if (!itemId) {
            return undefined;
        }
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (this.isVisibleBoardItemGuideTarget(cell, itemId)) {
                    return { x, y, cell };
                }
            }
        }
        return undefined;
    }

    private getGuideTriggerTargetItemId(guideDataModel: GuideDataModel, guideTriggerId: number) {
        return Number(guideDataModel.getGuideTriggerStepData(guideTriggerId, 1)?.value || 0);
    }

    private isBoardProgressGuideTriggerId(guideTriggerId: number) {
        return (
            guideTriggerId === GuideTriggerCartBagID ||
            guideTriggerId === GuideTriggerCartMergeID ||
            guideTriggerId === GuideTriggerFoodGeneratorID ||
            guideTriggerId === GuideTriggerFoodMergeID ||
            guideTriggerId === GuideTriggerGiftBagID ||
            guideTriggerId === GuideTriggerGiftOpenID ||
            guideTriggerId === GuideTriggerGiftSpeedID ||
            guideTriggerId === GuideTriggerGiftGeneratorID ||
            guideTriggerId === GuideTriggerAnimalCoinMergeID
        );
    }

    private hasGuideTriggerBagTarget(guideDataModel: GuideDataModel, guideTriggerId: number) {
        if (!this.hasAvailableGuideBoardCell()) {
            return false;
        }
        if (
            guideTriggerId === GuideTriggerGiftBagID &&
            this.gameModel.playerManager.guideTrigger.some(id => Number(id) === GuideTriggerGeneratorUpgradeID)
        ) {
            return false;
        }

        const targetItemId = this.getGuideTriggerTargetItemId(guideDataModel, guideTriggerId);
        return (
            targetItemId > 0 &&
            this.gameModel.bagNum > 0 &&
            this.gameModel.bagId === targetItemId &&
            this.gameModel.playerManager.cardNum <= 0
        );
    }

    private hasGuideTriggerMergePair(guideDataModel: GuideDataModel, guideTriggerId: number, requireHalfMask: boolean) {
        const targetItemId = this.getGuideTriggerTargetItemId(guideDataModel, guideTriggerId);
        if (!targetItemId) {
            return false;
        }

        let clearCount = 0;
        let halfMaskCount = 0;
        this.gameModel.getBoard().forEach(row => {
            row?.forEach(cell => {
                if (
                    Number(cell?.item || 0) !== targetItemId ||
                    Number(cell?.type) !== ChessType.Common ||
                    Number(cell?.gitemid || 0) <= 0 ||
                    Number(cell?.guid || 0) <= 0 ||
                    Number(cell?.shade || 0) === 1
                ) {
                    return;
                }
                if (Number(cell.mask) === 0) {
                    clearCount++;
                } else if (Number(cell.mask) === 1) {
                    halfMaskCount++;
                }
            });
        });
        return requireHalfMask ? clearCount > 0 && halfMaskCount > 0 : clearCount >= 2;
    }

    private hasGuideTriggerChestTarget(guideDataModel: GuideDataModel, guideTriggerId: number, opening: boolean) {
        const targetItemId = this.getGuideTriggerTargetItemId(guideDataModel, guideTriggerId);
        const generator = this.gameModel.TbGeneratorData.get(targetItemId);
        const maxNum = Number(generator?.ttl_amount || 0);
        if (!targetItemId || generator?.type !== 4 || maxNum <= 0) {
            return false;
        }

        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        return this.gameModel.getBoard().some(row =>
            row?.some(cell => {
                if (!this.isVisibleBoardItemGuideTarget(cell, targetItemId)) {
                    return false;
                }
                if (!opening) {
                    return Number(cell?.num || 0) === 0;
                }
                return Number(cell?.num || 0) === maxNum && Number(cell?.end_time || 0) > currentTime;
            }),
        );
    }

    private hasGuideTriggerGeneratorTarget(
        guideDataModel: GuideDataModel,
        guideTriggerId = GuideTriggerFoodGeneratorID,
    ) {
        if (
            guideTriggerId === GuideTriggerFoodGeneratorID &&
            this.gameModel.playerManager.guideTrigger.some(id => Number(id) === GuideTriggerGeneratorUpgradeID)
        ) {
            return false;
        }

        const targetGeneratorId =
            guideTriggerId === GuideTriggerFoodGeneratorID
                ? guideDataModel.getGuideTriggerGeneratorItemId(guideTriggerId, 1)
                : this.getGuideTriggerTargetItemId(guideDataModel, guideTriggerId);
        if (targetGeneratorId <= 0 || !this.hasAvailableGuideBoardCell()) {
            return false;
        }
        if (guideTriggerId === GuideTriggerGiftGeneratorID) {
            const currentTime = this.gameModel.playerManager.getCurrentServerTime();
            return this.gameModel
                .getBoard()
                .some(row =>
                    row?.some(
                        cell =>
                            this.isVisibleBoardItemGuideTarget(cell, targetGeneratorId) &&
                            Number(cell.num || 0) > 0 &&
                            Number(cell.end_time || 0) < currentTime,
                    ),
                );
        }
        return !!this.findFirstBoardCellByItem(targetGeneratorId);
    }

    private hasAvailableGuideBoardCell() {
        return this.gameModel
            .getBoard()
            .some((row, y) =>
                row?.some(
                    (cell, x) =>
                        cell?.mask === 0 &&
                        cell?.item === 0 &&
                        !GameUtil.findNearestEmptyPos.includes(`${x}-${y}`) &&
                        !this.gameModel.isPendingBoardActionCell(x, y),
                ),
            );
    }

    private getNextBoardProgressGuideTriggerId(guideDataModel: GuideDataModel) {
        const linearGuideId = Number(guideDataModel.getGuideValue() || 0);
        if (
            !Number.isFinite(linearGuideId) ||
            linearGuideId < 0 ||
            (linearGuideId > 0 &&
                linearGuideId < ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue())
        ) {
            return 0;
        }
        const candidateIds = [
            this.hasGuideTriggerBagTarget(guideDataModel, GuideTriggerCartBagID) ? GuideTriggerCartBagID : 0,
            this.hasGuideTriggerMergePair(guideDataModel, GuideTriggerCartMergeID, false) ? GuideTriggerCartMergeID : 0,
            this.hasGuideTriggerGeneratorTarget(guideDataModel) ? GuideTriggerFoodGeneratorID : 0,
            this.hasGuideTriggerMergePair(guideDataModel, GuideTriggerFoodMergeID, true) ? GuideTriggerFoodMergeID : 0,
            this.hasGuideTriggerBagTarget(guideDataModel, GuideTriggerGiftBagID) ? GuideTriggerGiftBagID : 0,
            this.hasGuideTriggerChestTarget(guideDataModel, GuideTriggerGiftOpenID, false) ? GuideTriggerGiftOpenID : 0,
            this.hasGuideTriggerChestTarget(guideDataModel, GuideTriggerGiftSpeedID, true)
                ? GuideTriggerGiftSpeedID
                : 0,
            this.hasGuideTriggerGeneratorTarget(guideDataModel, GuideTriggerGiftGeneratorID)
                ? GuideTriggerGiftGeneratorID
                : 0,
            this.hasGuideTriggerMergePair(guideDataModel, GuideTriggerAnimalCoinMergeID, true)
                ? GuideTriggerAnimalCoinMergeID
                : 0,
        ];
        return candidateIds.find(id => id > 0 && guideDataModel.hasGuideTrigger(id)) || 0;
    }

    private isVisibleBoardItemGuideTarget(cell: PieceJson | undefined, itemId: number, expectedGitemid = 0) {
        return (
            !!cell &&
            Number(cell.item || 0) === itemId &&
            Number(cell.gitemid || 0) > 0 &&
            Number(cell.guid || 0) > 0 &&
            Number(cell.mask || 0) === 0 &&
            Number(cell.shade || 0) !== 1 &&
            (expectedGitemid <= 0 || Number(cell.gitemid || 0) === expectedGitemid)
        );
    }

    private getMaxEnergyGuideTarget() {
        const triggerData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(
            GuideTriggerMaxEnergyID,
        );
        const targetItemId = Number(triggerData?.guidetrigger[0]?.value || 0);
        return this.findFirstBoardCellByItem(targetItemId);
    }

    private getGeneratorDetailGuideTargetItemId() {
        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        return Number(guideDataModel.getGuideTriggerStepData(GuideTriggerGeneratorDetailID, 1)?.value || 0);
    }

    private hasCompletedGeneratorDetailPrerequisite(): boolean {
        return !this.gameModel.playerManager.guideTrigger.some(
            id => Number(id) === GameCreate.GeneratorDetailPrerequisiteGuideTriggerId,
        );
    }

    private findBubbleBoardCellByGitemid(gitemid: number) {
        return this.findBoardCellByGitemidAndType(gitemid, ChessType.bubble);
    }

    private findBubbleBoardCellByGuid(guid: number, expectedGitemid = 0) {
        return this.findBoardCellByGuidAndType(guid, ChessType.bubble, expectedGitemid);
    }

    private findFirstBubbleBoardCell() {
        return this.findFirstBoardCellByType(ChessType.bubble);
    }

    private rememberBubbleGuideTrigger(targetGitemid = 0, targetGuid = 0, source: 'entry' | 'merge' = 'entry') {
        if (source === 'merge' && targetGitemid > 0 && targetGuid > 0) {
            this.bubbleGuideTriggerState.targetGitemid = targetGitemid;
            this.bubbleGuideTriggerState.targetGuid = targetGuid;
            this.bubbleGuideTriggerState.source = source;
            return true;
        }

        const target =
            targetGuid > 0
                ? this.findBubbleBoardCellByGuid(targetGuid, targetGitemid)
                : targetGitemid > 0
                  ? this.findBubbleBoardCellByGitemid(targetGitemid)
                  : this.findFirstBubbleBoardCell();
        if (!target) {
            return false;
        }

        this.bubbleGuideTriggerState.targetGitemid = Number(target.cell.gitemid || 0);
        this.bubbleGuideTriggerState.targetGuid = Number(target.cell.guid || 0);
        this.bubbleGuideTriggerState.source = source;
        this.bubbleGuideTriggerState.targetReady = true;
        this.bubbleGuideTriggerState.guideRequested = false;
        return this.bubbleGuideTriggerState.targetGitemid > 0 && this.bubbleGuideTriggerState.targetGuid > 0;
    }

    private queueBubbleGuideTrigger(targetGitemid = 0, targetGuid = 0, waitForTargetReady = false) {
        const remembered = this.rememberBubbleGuideTrigger(targetGitemid, targetGuid, 'merge');
        if (!remembered) {
            return;
        }

        this.bubbleGuideTriggerState.targetReady = !waitForTargetReady;
        this.bubbleGuideTriggerState.guideRequested = false;
        this.unschedule(this.tryShowPendingBubbleGuideTrigger);
        this.schedulePendingBubbleGuideTrigger();
    }

    private markBubbleGuideTargetReady(targetGitemid: number) {
        const state = this.bubbleGuideTriggerState;
        if (state.source !== 'merge' || Number(state.targetGitemid) !== Number(targetGitemid)) {
            return;
        }

        state.targetReady = true;
        if (state.guideRequested) {
            const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
            if (guideView && cc.isValid(guideView)) {
                this.emitUI(UIEventName.UIGameGuide_BubbleTargetReady, { targetGitemid, targetGuid: state.targetGuid });
                this.clearPendingBubbleGuideTrigger();
            }
            return;
        }

        this.schedulePendingBubbleGuideTrigger();
    }

    private schedulePendingBubbleGuideTrigger() {
        const state = this.bubbleGuideTriggerState;
        if (!state.targetGitemid) {
            return;
        }
        if (state.source === 'entry') {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        this.unschedule(this.tryShowPendingBubbleGuideTrigger);
        this.schedule(this.tryShowPendingBubbleGuideTrigger, GameCreate.BoardPieceGuideRetryInterval);
        this.tryShowPendingBubbleGuideTrigger();
    }

    private emitGameGuideTrigger(options: EmitGameGuideTriggerOptions) {
        const { guideTriggerId, targetGitemid = 0, targetGuid = 0, bubbleTargetReady = true } = options;
        if (
            guideTriggerId === GuideTriggerSlothOrderID &&
            (this.isSmileOrderFeedPresentationActive() || this.isOrderCompletionPresentationActive())
        ) {
            this.slothOrderGuideMenuState.pending = true;
            this.scheduleSlothOrderGuideReadyCheck();
            return;
        }
        if (
            guideTriggerId === GuideTriggerOrderNoticeID &&
            (this.isOrderCompletionPresentationActive() || !UIUtil.isOnlyUIView(UIName.UIGame))
        ) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }
        this.pendingGameGuideTriggerId = guideTriggerId;
        this.unschedule(this.tryResolveGameGuideOpenPending);
        this.schedule(this.tryResolveGameGuideOpenPending, 0);
        this.emitUI(UIControllerName.UIGameGuide, {
            id: guideTriggerId,
            guideTable: UIGameGuideTable.TBGuideTrigger,
            targetGitemid: targetGitemid > 0 ? targetGitemid : undefined,
            targetGuid: targetGuid > 0 ? targetGuid : undefined,
            bubbleTargetReady: guideTriggerId === GuideTriggerBubbleID ? bubbleTargetReady : undefined,
        });
    }

    private requestBubbleGuideTrigger(targetGitemid: number, targetGuid: number, targetReady: boolean) {
        const state = this.bubbleGuideTriggerState;
        state.targetGitemid = targetGitemid;
        state.targetGuid = targetGuid;
        state.targetReady = targetReady;
        state.guideRequested = true;
        this.unschedule(this.tryShowPendingBubbleGuideTrigger);
        this.emitGameGuideTrigger({
            guideTriggerId: GuideTriggerBubbleID,
            targetGitemid,
            targetGuid,
            bubbleTargetReady: targetReady,
        });
    }

    private tryResolveGameGuideOpenPending() {
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (!guideView || !cc.isValid(guideView)) {
            return;
        }

        const openedGuideTriggerId = this.pendingGameGuideTriggerId;
        this.pendingGameGuideTriggerId = 0;
        this.unschedule(this.tryResolveGameGuideOpenPending);
        this.markEntryGuideTriggerOpened(openedGuideTriggerId);
        const state = this.bubbleGuideTriggerState;
        if (
            openedGuideTriggerId === GuideTriggerBubbleID &&
            state.guideRequested &&
            state.targetReady &&
            state.targetGitemid > 0
        ) {
            this.emitUI(UIEventName.UIGameGuide_BubbleTargetReady, {
                targetGitemid: state.targetGitemid,
                targetGuid: state.targetGuid,
            });
            this.clearPendingBubbleGuideTrigger();
        } else if (openedGuideTriggerId === GuideTriggerIceID) {
            this.clearPendingIceGuideTrigger();
        } else if (openedGuideTriggerId === GuideTriggerGeneratorDetailID) {
            this.clearPendingGeneratorDetailGuideTrigger();
        }
    }

    private tryShowPendingBubbleGuideTrigger() {
        const state = this.bubbleGuideTriggerState;
        const targetGitemid = state.targetGitemid;
        const targetGuid = state.targetGuid;
        if (this.guideRequestRecoveryState || !targetGitemid || !targetGuid) {
            return;
        }
        if (!this.boardUiReady) {
            return;
        }
        if (state.source === 'entry' && !this.entryTaskDetailFlowState.handled) {
            return;
        }
        if (!cc.isValid(this.node)) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (!guideDataModel.hasGuideTrigger(GuideTriggerBubbleID)) {
            this.clearPendingBubbleGuideTrigger();
            return;
        }

        const target = this.findBubbleBoardCellByGuid(targetGuid, targetGitemid);
        if (!target) {
            return;
        }

        const nextEntryGuideTriggerId = this.getNextEntryGuideTriggerId(guideDataModel);
        if (nextEntryGuideTriggerId > 0) {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        const hasGuideView = !!(guideView && cc.isValid(guideView));
        const hasPendingPopup = UIManager.Instance.hasPendingPopup();
        const isGameTopView = UIUtil.isTopUIView(UIName.UIGame);
        if (this.pendingGameGuideTriggerId > 0) {
            return;
        }
        if (hasGameMainGuide) {
            return;
        }
        if (hasGuideView) {
            return;
        }
        if (hasPendingPopup) {
            return;
        }
        if (!isGameTopView) {
            return;
        }

        this.requestBubbleGuideTrigger(targetGitemid, targetGuid, state.targetReady);
    }

    private clearPendingBubbleGuideTrigger() {
        this.unschedule(this.tryShowPendingBubbleGuideTrigger);
        this.bubbleGuideTriggerState.targetGitemid = 0;
        this.bubbleGuideTriggerState.targetGuid = 0;
        this.bubbleGuideTriggerState.source = '';
        this.bubbleGuideTriggerState.targetReady = false;
        this.bubbleGuideTriggerState.guideRequested = false;
    }

    private rememberIceGuideTrigger(targetGitemid = 0, targetGuid = 0, source: 'entry' | 'merge' = 'entry') {
        const state = this.iceGuideTriggerState;
        if (source === 'merge' && targetGitemid > 0 && targetGuid > 0) {
            state.targetGitemid = targetGitemid;
            state.targetGuid = targetGuid;
            state.source = source;
            return true;
        }

        const target =
            targetGuid > 0
                ? this.findBoardCellByGuidAndType(targetGuid, ChessType.ice, targetGitemid)
                : targetGitemid > 0
                  ? this.findBoardCellByGitemidAndType(targetGitemid, ChessType.ice)
                  : this.findFirstBoardCellByType(ChessType.ice);
        if (!target) {
            return false;
        }

        state.targetGitemid = Number(target.cell.gitemid || 0);
        state.targetGuid = Number(target.cell.guid || 0);
        state.source = source;
        state.guideRequested = false;
        return state.targetGitemid > 0 && state.targetGuid > 0;
    }

    private queueIceGuideTrigger(targetGitemid = 0, targetGuid = 0) {
        if (!this.rememberIceGuideTrigger(targetGitemid, targetGuid, 'merge')) {
            return;
        }

        const state = this.iceGuideTriggerState;
        state.guideRequested = false;
        this.unschedule(this.tryShowPendingIceGuideTrigger);
        this.schedulePendingIceGuideTrigger();
    }

    private schedulePendingIceGuideTrigger() {
        const state = this.iceGuideTriggerState;
        if (!state.targetGitemid) {
            return;
        }
        if (state.source === 'entry') {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        this.unschedule(this.tryShowPendingIceGuideTrigger);
        this.schedule(this.tryShowPendingIceGuideTrigger, GameCreate.BoardPieceGuideRetryInterval);
        this.tryShowPendingIceGuideTrigger();
    }

    private requestIceGuideTrigger(targetGitemid: number, targetGuid: number) {
        const state = this.iceGuideTriggerState;
        state.targetGitemid = targetGitemid;
        state.targetGuid = targetGuid;
        state.guideRequested = true;
        this.unschedule(this.tryShowPendingIceGuideTrigger);
        this.emitGameGuideTrigger({
            guideTriggerId: GuideTriggerIceID,
            targetGitemid,
            targetGuid,
        });
    }

    private tryShowPendingIceGuideTrigger() {
        const state = this.iceGuideTriggerState;
        if (this.guideRequestRecoveryState || !state.targetGitemid || !state.targetGuid) {
            return;
        }
        if (
            !this.boardUiReady ||
            (state.source === 'entry' && !this.entryTaskDetailFlowState.handled) ||
            !cc.isValid(this.node)
        ) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (!guideDataModel.hasGuideTrigger(GuideTriggerIceID)) {
            this.clearPendingIceGuideTrigger();
            return;
        }

        const target = this.findBoardCellByGuidAndType(state.targetGuid, ChessType.ice, state.targetGitemid);
        if (!target) {
            return;
        }

        const nextEntryGuideTriggerId = this.getNextEntryGuideTriggerId(guideDataModel);
        if (nextEntryGuideTriggerId > 0) {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        if (
            this.pendingGameGuideTriggerId > 0 ||
            hasGameMainGuide ||
            !!(guideView && cc.isValid(guideView)) ||
            UIManager.Instance.hasPendingPopup() ||
            !UIUtil.isTopUIView(UIName.UIGame)
        ) {
            return;
        }

        this.requestIceGuideTrigger(state.targetGitemid, state.targetGuid);
    }

    private clearPendingIceGuideTrigger() {
        this.unschedule(this.tryShowPendingIceGuideTrigger);
        this.iceGuideTriggerState.targetGitemid = 0;
        this.iceGuideTriggerState.targetGuid = 0;
        this.iceGuideTriggerState.source = '';
        this.iceGuideTriggerState.guideRequested = false;
    }

    private rememberGeneratorDetailGuideTrigger(options: RememberGeneratorDetailGuideTriggerOptions = {}) {
        const {
            targetGitemid = 0,
            targetGuid = 0,
            source = 'entry',
            targetItemId = this.getGeneratorDetailGuideTargetItemId(),
        } = options;
        const state = this.generatorDetailGuideTriggerState;
        if (!targetItemId) {
            return false;
        }

        const target =
            targetGuid > 0
                ? this.findBoardCellByGuidAndItem(targetGuid, targetItemId, targetGitemid)
                : this.findFirstBoardCellByItem(targetItemId);
        if (!target) {
            return false;
        }

        state.targetGitemid = Number(target.cell.gitemid || 0);
        state.targetGuid = Number(target.cell.guid || 0);
        state.targetItemId = targetItemId;
        state.source = source;
        return state.targetGitemid > 0 && state.targetGuid > 0;
    }

    private queueGeneratorDetailGuideTrigger(targetGitemid: number, targetGuid: number, targetItemId: number) {
        if (
            !this.rememberGeneratorDetailGuideTrigger({
                targetGitemid,
                targetGuid,
                source: 'merge',
                targetItemId,
            })
        ) {
            return;
        }

        this.unschedule(this.tryShowPendingGeneratorDetailGuideTrigger);
        this.schedulePendingGeneratorDetailGuideTrigger();
    }

    private checkGeneratorDetailGuideTriggerAfterMerge() {
        const targetItemId = this.getGeneratorDetailGuideTargetItemId();
        if (!targetItemId) {
            return;
        }

        const state = this.generatorDetailGuideTriggerState;
        const currentTarget =
            state.targetGuid > 0
                ? this.findBoardCellByGuidAndItem(state.targetGuid, targetItemId, state.targetGitemid)
                : undefined;
        if (currentTarget) {
            return;
        }

        this.clearPendingGeneratorDetailGuideTrigger();
        const target = this.findFirstBoardCellByItem(targetItemId);
        if (!target) {
            return;
        }
        this.queueGeneratorDetailGuideTrigger(
            Number(target.cell.gitemid || 0),
            Number(target.cell.guid || 0),
            targetItemId,
        );
    }

    private schedulePendingGeneratorDetailGuideTrigger() {
        const state = this.generatorDetailGuideTriggerState;
        if (!state.targetGitemid || !state.targetItemId) {
            return;
        }
        if (state.source === 'entry') {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        this.unschedule(this.tryShowPendingGeneratorDetailGuideTrigger);
        this.schedule(this.tryShowPendingGeneratorDetailGuideTrigger, GameCreate.BoardPieceGuideRetryInterval);
        this.tryShowPendingGeneratorDetailGuideTrigger();
    }

    private requestGeneratorDetailGuideTrigger() {
        if (!this.hasCompletedGeneratorDetailPrerequisite()) {
            return;
        }

        const state = this.generatorDetailGuideTriggerState;
        this.unschedule(this.tryShowPendingGeneratorDetailGuideTrigger);
        this.emitGameGuideTrigger({
            guideTriggerId: GuideTriggerGeneratorDetailID,
            targetGitemid: state.targetGitemid,
            targetGuid: state.targetGuid,
        });
    }

    private tryShowPendingGeneratorDetailGuideTrigger() {
        const state = this.generatorDetailGuideTriggerState;
        if (this.guideRequestRecoveryState || !state.targetGitemid || !state.targetGuid || !state.targetItemId) {
            return;
        }
        if (
            !this.boardUiReady ||
            (state.source === 'entry' && !this.entryTaskDetailFlowState.handled) ||
            !cc.isValid(this.node)
        ) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (!guideDataModel.hasGuideTrigger(GuideTriggerGeneratorDetailID)) {
            this.clearPendingGeneratorDetailGuideTrigger();
            return;
        }
        const target = this.findBoardCellByGuidAndItem(state.targetGuid, state.targetItemId, state.targetGitemid);
        if (!target) {
            this.clearPendingGeneratorDetailGuideTrigger();
            return;
        }
        const targetItemNode = this.getBoardItemIconNode(target.y, target.x);
        if (!targetItemNode || !cc.isValid(targetItemNode) || !targetItemNode.activeInHierarchy) {
            return;
        }

        const nextEntryGuideTriggerId = this.getNextEntryGuideTriggerId(guideDataModel);
        if (nextEntryGuideTriggerId > 0) {
            this.scheduleNextEntryGuideTrigger();
            return;
        }

        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        if (
            this.pendingGameGuideTriggerId > 0 ||
            hasGameMainGuide ||
            !!(guideView && cc.isValid(guideView)) ||
            UIManager.Instance.hasPendingPopup() ||
            !UIUtil.isTopUIView(UIName.UIGame)
        ) {
            return;
        }

        this.requestGeneratorDetailGuideTrigger();
    }

    private clearPendingGeneratorDetailGuideTrigger() {
        this.unschedule(this.tryShowPendingGeneratorDetailGuideTrigger);
        this.generatorDetailGuideTriggerState.targetGitemid = 0;
        this.generatorDetailGuideTriggerState.targetGuid = 0;
        this.generatorDetailGuideTriggerState.targetItemId = 0;
        this.generatorDetailGuideTriggerState.source = '';
    }

    private schedulePendingBoardPieceGuideTriggers() {
        this.schedulePendingBubbleGuideTrigger();
        this.schedulePendingIceGuideTrigger();
        this.schedulePendingGeneratorDetailGuideTrigger();
    }

    private resolveBubbleRequestTarget(data?: BubbleRequestData) {
        const rawGitemid = typeof data === 'string' ? data : data?.name;
        return this.findBubbleBoardCellByGitemid(Number(rawGitemid || 0));
    }

    /** 气泡被购买/戳破/到期结算后，回到同一个格子的产物应按普通棋子处理。 */
    private createBubbleSourceGuidSet(cells: Array<{ guid?: number; type?: number } | undefined>) {
        const sourceGuidSet = new Set<number>();
        cells.forEach(cell => {
            const guid = Number(cell?.guid || 0);
            if (guid && Number(cell?.type || 0) === ChessType.bubble) {
                sourceGuidSet.add(guid);
            }
        });
        return sourceGuidSet;
    }

    private resolveBubbleResultType(item: mapData, bubbleSourceGuidSet?: Set<number>) {
        const itemType = Number(item['type'] ?? ChessType.Common);
        const guid = Number(item['guid'] || 0);
        if (itemType === ChessType.bubble && bubbleSourceGuidSet?.has(guid)) {
            return ChessType.Common;
        }
        return itemType;
    }

    private emitTearResultPiece(options: EmitTearResultPieceOptions) {
        const { result, bubbleSourceGuidSet, userOperation = false, playCreateRevealTween } = options;
        const guid = Number(result['guid'] ?? 0);
        const pos = this.gameModel.TbBoardData.get(guid)?.pos.split('-');
        const dataXY = {
            newX: Number(pos?.[1]),
            newY: Number(pos?.[0]),
            item: Number(result['id'] || 0),
            guid,
            gitemid: Number(result['gitemid'] ?? 0),
            num: Number(result['num'] || 0),
            state: Number(result['state'] || 0),
            end_time: Number(result['end_time'] || 0),
            type: this.resolveBubbleResultType(result, bubbleSourceGuidSet),
            playCreateRevealTween,
            userOperation,
        };
        this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
    }

    private rollbackDeletedPieces(rollbackList: BoardRollbackData[], response: ErrorResponse) {
        rollbackList.forEach(dataXY => {
            this.cancelIceMeltEffect(dataXY.gitemid);
            const newj = {
                y: dataXY.newY,
                x: dataXY.newX,
                item: dataXY.item,
                mask: dataXY.mask,
                guid: dataXY.guid,
                gitemid: dataXY.gitemid,
                num: dataXY.num,
                state: dataXY.state,
                end_time: dataXY.end_time,
                type: dataXY.type,
            };
            this.emitUI(UIEventName.PieceCreate_privateEmit, {
                dataPrivate: { newj, oldj: null, newX: dataXY.newX, newY: dataXY.newY, cate: PieceActionType.Create },
                auto: false,
            });
            this.cancelBubblePunctureEffect(dataXY.gitemid);
        });
        const currPos = this.gameModel.getCurrGamePos();
        const selectedRollback = rollbackList.find(dataXY => dataXY.newX === currPos[0] && dataXY.newY === currPos[1]);
        if (selectedRollback) {
            this.emitUI(UIEventName.UIGame_revokeSelect, true);
            this.setBottomDetail({ itemId: selectedRollback.item, guid: selectedRollback.guid });
        }
        this._httpFailed(response);
    }

    private playRealPersonPkProgressIcon(addCount: number | undefined, sourceNode: cc.Node | undefined): void {
        if (
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            !addCount ||
            addCount <= 0 ||
            !sourceNode ||
            !cc.isValid(sourceNode, true)
        ) {
            return;
        }

        const realPersonPkEntry = this.activityModel.getEntryData(ActivityType.RealPersonPk);
        if (!realPersonPkEntry?.visible) {
            return;
        }

        const destNode = this.getChildByUrl('orderScroll/view/content/RealPersonPk/bj_icon_maisui_s');
        // 入口滚出视野后会被停用，飞行仍使用图标的实际位置。
        if (!destNode || !cc.isValid(destNode, true)) {
            return;
        }

        const spriteFrame = destNode.getComponent(cc.Sprite)?.spriteFrame;
        this.emitUI(UIControllerName.UIController_uiCommonGameIcon, {
            text: addCount.toString(),
            node: sourceNode,
            destNode,
            spriteFrame,
        });
    }

    private onBakingMergeScore(data: { x: number; y: number; score: number }): void {
        const cell = this.getBoardItemCellNode(data.y, data.x);
        this.playBakingScoreFlight(data.score, this.getNodeCenterWorldPosition(cell), 'board');
    }

    private onDriftBoardScore(data: DriftBoardScoreSource): void {
        this.queueDriftScoreFlight({
            response: data.response,
            kind: 'board',
            sourceNode: this.getBoardItemIconNode(data.y, data.x) || this.getBoardItemCellNode(data.y, data.x),
        });
    }

    private resetFireFlyNode(active = false) {
        const fireFly = this.getChildByUrl('fireFly');
        if (!fireFly || !cc.isValid(fireFly)) {
            return;
        }
        this.resetFireFlyNodeState(fireFly, active);
    }

    private resetFireFlyNodeState(fireFly: cc.Node, active = false) {
        cc.Tween.stopAllByTarget(fireFly);
        fireFly.active = active;
        fireFly.opacity = 255;
        fireFly.setPosition(0, 0);
        fireFly.setScale(1, 1);
    }

    private getFireFlyEffectRoot(fireFly: cc.Node) {
        let effectRoot = fireFly.getChildByName('effect');
        if (!effectRoot) {
            effectRoot = new cc.Node('effect');
            fireFly.addChild(effectRoot);
        }
        return effectRoot;
    }

    private getFireFlyWorldPosition(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return undefined;
        }
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    private getFireFlyTargetPosition(fireFly: cc.Node, targetNode: cc.Node) {
        const targetWorldPos = this.getFireFlyWorldPosition(targetNode);
        if (!targetWorldPos) {
            return undefined;
        }
        if (!fireFly.parent || !cc.isValid(fireFly.parent)) {
            return targetWorldPos;
        }
        const targetPos = fireFly.parent.convertToNodeSpaceAR(targetWorldPos);
        return cc.v2(targetPos.x, targetPos.y);
    }

    private getTargetPositionInParent(targetNode: cc.Node, parentNode: cc.Node) {
        const targetWorldPos = this.getFireFlyWorldPosition(targetNode);
        if (!targetWorldPos || !parentNode || !cc.isValid(parentNode)) {
            return undefined;
        }
        const targetPos = parentNode.convertToNodeSpaceAR(targetWorldPos);
        return cc.v2(targetPos.x, targetPos.y);
    }

    private getEffectAnimationDuration(effectNode: cc.Node, clipName: string, fallbackDuration: number) {
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            return fallbackDuration;
        }
        const state = (clipName && anim.getAnimationState(clipName)) || undefined;
        const defaultClip = (anim as GameCreateAnimation).defaultClip;
        const runtimeState = state as GameCreateAnimationState | undefined;
        const duration = Number(runtimeState?.duration || defaultClip?.duration || 0);
        const speed = Math.abs(Number(runtimeState?.speed || 1)) || 1;
        return duration > 0 ? duration / speed + 0.05 : fallbackDuration;
    }

    private clearEnterSpeedEffect(clearPendingState = true) {
        this.enterSpeedEffectToken++;
        if (clearPendingState) {
            this.pendingEnterSpeedEffect = false;
            this.pendingEnterSpeedDetail = false;
            this.pendingEnterSpeedTip = false;
        }
        this.unschedule(this.hideEnterSpeedTimeTipCallback);
        this.hideEnterSpeedTimeTip();
        if (this.enterSpeedEffectNode && cc.isValid(this.enterSpeedEffectNode)) {
            cc.Tween.stopAllByTarget(this.enterSpeedEffectNode);
        }
        GameBoardEffect.putPooledPrefabEffect(this.enterSpeedEffectNode);
        this.enterSpeedEffectNode = undefined;
        GameBoardEffect.putPooledPrefabEffect(this.enterSpeedArriveEffectNode);
        this.enterSpeedArriveEffectNode = undefined;
        this.enterSpeedArriveEffectToken++;
        const effectRoot = this.getChildByUrl('effect');
        const targetNode = this.getChildByUrl('topRight/time');
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameCreate.EnterSpeedEffectPath);
        GameBoardEffect.stopPooledPrefabEffect(targetNode, GameCreate.EnterSpeedArriveEffectPath);
    }

    private recycleEnterSpeedEffect(effectNode: cc.Node, token: number) {
        if (this.enterSpeedEffectToken !== token) {
            return;
        }
        GameBoardEffect.putPooledPrefabEffect(effectNode);
        if (this.enterSpeedEffectNode === effectNode) {
            this.enterSpeedEffectNode = undefined;
        }
    }

    private playTimeSpeedEffect(targetNode = this.getChildByUrl('topRight/time')) {
        if (GameBoardEffect.isEffectDisabled()) {
            return;
        }
        if (!targetNode || !cc.isValid(targetNode)) {
            return;
        }

        const token = ++this.enterSpeedArriveEffectToken;
        targetNode.active = true;
        GameBoardEffect.putPooledPrefabEffect(this.enterSpeedArriveEffectNode);
        this.enterSpeedArriveEffectNode = undefined;
        const canAttach = () =>
            this.enterSpeedArriveEffectToken === token && cc.isValid(this.node) && cc.isValid(targetNode);
        GameBoardEffect.showPooledPrefabEffect({
            parent: targetNode,
            prefabPath: GameCreate.EnterSpeedArriveEffectPath,
            clipName: GameCreate.EnterSpeedArriveEffectClipName,
            restart: true,
            canAttach,
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (!canAttach()) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            effectNode.setPosition(0, 0);
            effectNode.setScale(1, 1);
            effectNode.opacity = 255;
            effectNode.setSiblingIndex(targetNode.children.length - 1);
            this.enterSpeedArriveEffectNode = effectNode;
            this.scheduleOnce(
                () => {
                    if (this.enterSpeedArriveEffectToken !== token || this.enterSpeedArriveEffectNode !== effectNode) {
                        return;
                    }
                    GameBoardEffect.putPooledPrefabEffect(effectNode);
                    this.enterSpeedArriveEffectNode = undefined;
                },
                this.getEffectAnimationDuration(
                    effectNode,
                    GameCreate.EnterSpeedArriveEffectClipName,
                    this.enterSpeedEffectFallbackDuration,
                ),
            );
        });
    }

    private flyEnterSpeedEffect(options: FlyEnterSpeedEffectOptions) {
        const { effectNode, effectRoot, targetNode, token, onComplete } = options;
        if (
            this.enterSpeedEffectToken !== token ||
            !cc.isValid(effectNode) ||
            !cc.isValid(effectRoot) ||
            !cc.isValid(targetNode)
        ) {
            return;
        }
        const targetPos = this.getTargetPositionInParent(targetNode, effectRoot);
        if (!targetPos) {
            this.recycleEnterSpeedEffect(effectNode, token);
            this.playTimeSpeedEffect(targetNode);
            onComplete?.();
            return;
        }

        const startX = effectNode.x;
        const startY = effectNode.y;
        const distanceX = startX - targetPos.x;
        const distanceY = startY - targetPos.y;
        const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
        const arcHeight = Math.min(260, Math.max(120, distance * 0.28));
        const midX = (startX + targetPos.x) * 0.5;
        const topY = Math.max(startY, targetPos.y) + arcHeight;
        const cp1 = cc.v2(midX, topY);
        const cp2 = cc.v2(midX, topY);

        cc.Tween.stopAllByTarget(effectNode);
        cc.tween(effectNode)
            .to(this.enterSpeedEffectPreScaleDuration, { scale: 0.6 }, { easing: 'quadOut' })
            .parallel(
                cc.tween().bezierTo(this.enterSpeedEffectFlyDuration, cp1, cp2, targetPos),
                cc.tween().to(this.enterSpeedEffectFlyDuration, { scale: 0.22, opacity: 0 }, { easing: 'sineInOut' }),
            )
            .call(() => {
                GameBoardEffect.setPooledPrefabForceStopCallback(effectNode);
                this.playTimeSpeedEffect(targetNode);
                this.recycleEnterSpeedEffect(effectNode, token);
                onComplete?.();
            })
            .start();
    }

    private playEnterSpeedEffect(onComplete?: () => void) {
        if (GameBoardEffect.isEffectDisabled()) {
            onComplete?.();
            return;
        }
        const effectRoot = this.getChildByUrl('effect');
        const targetNode = this.getChildByUrl('topRight/time');
        if (!effectRoot || !targetNode || !cc.isValid(effectRoot) || !cc.isValid(targetNode)) {
            onComplete?.();
            return;
        }

        this.clearEnterSpeedEffect();
        const token = ++this.enterSpeedEffectToken;
        effectRoot.active = true;
        const canAttach = () =>
            this.enterSpeedEffectToken === token &&
            cc.isValid(this.node) &&
            cc.isValid(effectRoot) &&
            cc.isValid(targetNode);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: GameCreate.EnterSpeedEffectPath,
            clipName: GameCreate.EnterSpeedEffectClipName,
            restart: true,
            canAttach,
        }).then(effectNode => {
            if (!effectNode) {
                this.playTimeSpeedEffect(targetNode);
                onComplete?.();
                return;
            }
            if (!canAttach()) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            effectNode.setPosition(0, 0);
            effectNode.setScale(1, 1);
            effectNode.opacity = 255;
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.enterSpeedEffectNode = effectNode;
            GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, () => {
                if (this.enterSpeedEffectToken !== token) {
                    return;
                }
                if (this.enterSpeedEffectNode === effectNode) {
                    this.enterSpeedEffectNode = undefined;
                }
                onComplete?.();
            });
            this.scheduleOnce(
                () => this.flyEnterSpeedEffect({ effectNode, effectRoot, targetNode, token, onComplete }),
                this.getEffectAnimationDuration(
                    effectNode,
                    GameCreate.EnterSpeedEffectClipName,
                    this.enterSpeedEffectFallbackDuration,
                ),
            );
        });
    }

    private setFireFlyStageIcon(fireFly: cc.Node) {
        const heatfireTag = Math.min(Math.max(Math.floor(this.gameModel.heatfireTag || 1), 1), 3);
        const iconName = `icon${heatfireTag}`;
        fireFly.children.forEach(icon => {
            if (icon.name === 'icon1' || icon.name === 'icon2' || icon.name === 'icon3') {
                icon.active = icon.name === iconName;
            }
        });
    }

    private clearFireFlyRewardEffect(resetNode = true) {
        this.fireFlyEffectToken++;
        const fireFly = this.getChildByUrl('fireFly');
        const validFireFly = fireFly && cc.isValid(fireFly) ? fireFly : undefined;
        if (validFireFly) {
            cc.Tween.stopAllByTarget(validFireFly);
        }
        GameBoardEffect.putPooledPrefabEffect(this.fireFlyEffectNode);
        this.fireFlyEffectNode = undefined;
        const effectRoot = validFireFly?.getChildByName('effect');
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameCreate.FireFlyTrailEffectPath);
        if (resetNode && validFireFly) {
            this.resetFireFlyNodeState(validFireFly, false);
        }
    }

    private playFireFlyTrailEffect(fireFly: cc.Node, effectRoot: cc.Node, token: number) {
        const canAttach = () =>
            this.fireFlyEffectToken === token &&
            cc.isValid(this.node) &&
            cc.isValid(fireFly) &&
            cc.isValid(effectRoot) &&
            fireFly.active;
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: GameCreate.FireFlyTrailEffectPath,
            restart: true,
            canAttach,
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (!canAttach()) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectNode.setPosition(0, 0);
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.fireFlyEffectNode = effectNode;
        });
    }

    public _playFireFlyRewardEffect() {
        if (GameBoardEffect.isEffectDisabled()) {
            this.clearFireFlyRewardEffect(true);
            return;
        }
        const fireFly = this.getChildByUrl('fireFly');
        const fireNode = this.getChildByUrl('topRight/fire');
        if (!fireFly || !fireNode || !cc.isValid(fireFly) || !cc.isValid(fireNode)) {
            return;
        }
        const effectRoot = this.getFireFlyEffectRoot(fireFly);
        const targetPos = this.getFireFlyTargetPosition(fireFly, fireNode);
        if (!targetPos) {
            return;
        }

        this.clearFireFlyRewardEffect(false);
        const token = ++this.fireFlyEffectToken;
        fireFly.active = true;
        fireFly.opacity = 255;
        fireFly.setPosition(0, 0);
        fireFly.setScale(1, 1);
        this.setFireFlyStageIcon(fireFly);
        if (fireFly.parent) {
            fireFly.setSiblingIndex(fireFly.parent.childrenCount - 1);
        }
        this.playFireFlyTrailEffect(fireFly, effectRoot, token);

        cc.tween(fireFly)
            .to(this.fireFlyDuration, { x: targetPos.x, y: targetPos.y }, { easing: 'sineInOut' })
            .call(() => {
                if (this.fireFlyEffectToken === token) {
                    this.clearFireFlyRewardEffect(true);
                }
            })
            .start();
    }

    /**
     * 进入游戏后的初始化：
     * - 注册按钮/事件监听
     * - 根据配表 tbBoard + 服务器数据 maps/grids 组装 `board`
     * - 创建棋盘 UI（三层：items/bottom/top）
     * - 拉取仓库与订单数据
     */
    onLoad() {
        super.onLoad();
        [
            cc.Node.EventType.TOUCH_START,
            cc.Node.EventType.TOUCH_MOVE,
            cc.Node.EventType.TOUCH_END,
            cc.Node.EventType.TOUCH_CANCEL,
        ].forEach(type => this.node.on(type, this.onBoardRecoveryTouch, this, true));
        // 每次进入局内先清理全屏遮罩，后续业务按需重新开启。
        this._showMask(false);
        const effectMode = this.gameModel.playerManager.gettexiao();
        const clearEffectResources = !this.gameModel.playerManager.isRuntimeTexiaoActive();
        GameBoardEffect.setEffectMode(effectMode, clearEffectResources);
        this.cacheRuntimeNodes();
        if (!GameBoardEffect.isPrefabEffectDisabled()) {
            void GameBoardEffect.preloadIceEffects();
            void GameBoardEffect.preloadLuckyCreateEffects();
        }
        this.schedule(() => GameBoardEffect.releaseIdleEffectPrefabs(), 5);
        this.hasCheckedEnterSpeedTipThisEntry = false;
        this.hasShownEnterSpeedEffectThisEntry = false;
        this.hideEnterSpeedTimeTip();
        const pieceCreate = this.addComponent(PieceCreate);
        pieceCreate.init(this.gameModel, 'normal');
        this.addUIEventListener(UIEventName.UIGame_setItems, this.setItems, this);
        this.addUIEventListener(UIEventName.UIGame_bakingMergeScore, this.onBakingMergeScore, this);
        this.addUIEventListener(UIEventName.UIGame_driftBoardScore, this.onDriftBoardScore, this);
        this.addUIEventListener(UIEventName.Player_TopResourcesPushed, this.schedulePushedItemsRefresh, this);
        this.addUIEventListener(UIEventName.GeneratorPower_WaitFinished, this.onGeneratorPowerWaitFinished, this);
        this.addUIEventListener(UIEventName.UIGame_setBottomDetail, this.setBottomDetail, this);
        this.addUIEventListener(UIEventName.adUnavailable, this.hideBottomAdButton, this);
        this.getChildByUrl('bottom/btnNode/ad').on('click', this.onBottomDetailAdClick, this);
        this.addUIEventListener(UIEventName.UIGame_playBtnNodeEffect, this.playBtnNodeEffect, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onGameEffectModeChanged, this);
        this.addUIEventListener(UIEventName.UIGame_setEntryGuideLoading, this.setEntryGuideLoading, this);
        this.addUIEventListener(UIEventName.UIGame_BoardTransitionFinished, this.onBoardTransitionFinished, this);
        this.addUIEventListener(UIEventName.UIGeneratorUpgrade_Confirmed, this.onGeneratorUpgradeConfirmed, this);
        this.addUIEventListener(UIEventName.UIGeneratorUpgrade_ReturnFailed, this.onGeneratorUpgradeReturnFailed, this);
        this.addUIEventListener(UIEventName.UIGameGuide_Closed, this.onGameGuideClosed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_Available, this.onGameGuideClosed, this);
        this.addUIEventListener(UIEventName.UIGameGuide_OpenFailed, this.onGameGuideOpenFailed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerRequestFinished, this);
        this.addUIEventListener(UIEventName.GuideActionsChanged, this.onGuideActionsChanged, this);
        this.addUIEventListener(UIEventName.UIFireDetail_Closed, this.onFireDetailClosed, this);
        this.addUIEventListener(UIEventName.Guide_RequestFailed, this.onGuideRequestFailed, this);
        this.addUIEventListener(UIEventName.UIGame_gowarehouse, this.setGowarehouse, this);
        this.addUIEventListener(UIEventName.UIGame_requestCollectFactoryGenerator, this.onCollectFactoryGenerator, this);
        this.addUIEventListener(UIEventName.UIGame_factoryOpenChanged, this.onFactoryOpenChanged, this);
        this.addUIEventListener(UIEventName.UIGame_factoryInventoryChanged, this.refreshFactoryEntry, this);
        this.addUIEventListener(UIEventName.UIGame_factoryMerged, this.onFactoryMerged, this);
        this.addUIEventListener(UIEventName.UIGame_leavewarehouse, this.playWarehouseLeaveEffects, this);
        this.addUIEventListener(UIEventName.UIGame_refreshOrder, this.onOrderRefreshRequest, this);
        for (const id of [ActivityType.MatchPairs, ActivityType.RealPersonPk]) {
            this.addUIEventListener(UIEventName.UIActivity_activityEnd + id, this.scheduleActivityOrderRefresh, this);
        }
        this.addUIEventListener(UIEventName.GameData_orderMenuUpdated, this.onOrderMenuUpdated, this);
        this.addUIEventListener(UIEventName.UIGame_goOrderReward, this.goOrderReward, this);
        this.addUIEventListener(UIEventName.UIGame_timeOutShow, this.timeOutShow, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.onSocketReconnected, this);
        this.addUIEventListener(ClientEvent.RuntimeError, this.onRuntimeError, this);
        this.addUIEventListener(UIEventName.UIGame_requestSellBoardItem, this.onTouchSellRequest, this);
        this.addUIEventListener(UIEventName.UIGame_requestBuildGenerator, this.onTouchBuildRequest, this);
        this.addUIEventListener(UIEventName.UIGame_powerTime, this.powerTime, this);
        this.addUIEventListener(UIEventName.UIGame_sellSkinHttp, this.sellSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_buildCdSkinHttp, this.buildCdSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_tearSkinHttp, this.tearSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_buySkinHttp, this.buySkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_iceSkinHttp, this.iceSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_boxOpen, this.boxOpen, this);
        this.addUIEventListener(UIEventName.UIGame_boxOpenSkinHttp, this.boxOpenSkinHttp, this);
        this.addUIEventListener(UIEventName.UIChooseTip_OpenFailed, this.releaseType7BoxInfoLock, this);
        this.addUIEventListener(UIEventName.UIChooseTip_Closed, this.releaseType7BoxInfoLock, this);
        this.addUIEventListener(UIEventName.UIGame_UIFeedBackReward, this.UIFeedBackReward, this);
        this.addUIEventListener(UIEventName.UIGame_shopBuyToBoardSuccess, this.onShopBuyToBoardSuccess, this);
        this.addUIEventListener(UIEventName.UIGame_setFeedBack, this.setFeedBack, this);
        this.addUIEventListener(UIEventName.UIGame_setSpeedBack, this.setSpeedBack, this);
        this.addUIEventListener(UIEventName.UIGame_setAirTime, this.setAirTime, this);
        this.addUIEventListener(UIEventName.UIGame_setAir, this.setAir, this);
        this.addUIEventListener(UIEventName.UIGame_airTime, this._airTime, this);
        this.addUIEventListener(UIEventName.UIGame_closeAir, this.closeAir, this);
        this.addUIEventListener(UIEventName.UIGame_rewardAirDrop, this.rewardAirDrop, this);
        this.addUIEventListener(UIEventName.itemEffect, this.playItemEffect, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this._setPower, this);
        this.addUIEventListener(UIEventName.UIGame_setCoin, this._setCoin, this);
        this.addUIEventListener(UIEventName.UIGame_fireTime, this._fireTime, this);
        this.addUIEventListener(UIEventName.UIGame_refreshEnterInfo, this.refreshEnterInfo, this);
        this.addUIEventListener(UIEventName.UIGame_refreshBoard, this.refreshBoardFromServer, this);
        this.addUIEventListener(UIEventName.UIGame_setSaleBubbleTime, this._setSaleBubbleTime, this);
        this.addUIEventListener(UIEventName.UIGame_fiveTime, this._fiveTime, this);
        this.addUIEventListener(UIEventName.UIGame_carnivalTime, this._carnivalTime, this);
        this.addUIEventListener(UIEventName.UIGame_cardCarnivalTime, this._cardCarnivalTime, this);
        this.addUIEventListener(UIEventName.UIGame_setGem, this._setGem, this);
        this.addUIEventListener(UIEventName.UIGame_setDepositNum, this._setDepositNum, this);
        this.addUIEventListener(UIEventName.UIGame_setBag, this.setBag, this);
        this.addUIEventListener(UIEventName.levelChanged, this.levelChanged, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.onUIOpenClosed, this);

        this.addUIEventListener(UIEventName.UIGame_ClaimReward, this._ClaimReward, this);
        this.addUIEventListener(UIEventName.UIGame__ondayseasonrewardReward, this._ondayseasonrewardReward, this);
        this.addUIEventListener(UIEventName.UIGame_showMask, this._showMask, this);
        this.addUIEventListener(UIEventName.UIGame_playGuideSmileOrderFeed, this.playGuideSmileOrderFeed, this);
        this.addUIEventListener(
            UIEventName.UIGame_setGuideSmileOrderRewardsHidden,
            this.setGuideSmileOrderRewardsHidden,
            this,
        );

        //
        this.addUIEventListener(NetRequestEvent.enterGameSuccess, this._setEnter, this);
        this.addUIEventListener(NetRequestEvent.enterInfoRequestSuccess, this.onEnterInfoRequestSuccess, this);
        this.addUIEventListener(NetRequestEvent._httpFailed, this._httpFailed, this);
        this.addUIEventListener(NetRequestEvent.enterInfoSuccess, this._setEnterInfo, this);
        this.addUIEventListener(NetRequestEvent.airdropSuccess, this._setAirdrop, this);
        this.addUIEventListener(NetRequestEvent.airdropFailed, this._onAirdropFailed, this);
        this.addUIEventListener(NetRequestEvent._onTimesSuccess, this._onTimesSuccess, this);
        this.addUIEventListener(NetRequestEvent._onRevokeSuccess, this._onRevokeSuccess, this);
        this.addUIEventListener(NetRequestEvent._onSandSuccess, this._onSandSuccess, this);

        this.onGameEffectModeChanged({ mode: effectMode, clearEffectResources });

        this.onMainRefreshUI();
        //
        this.setHead();
        this._setCoin();
        this._setGem();
        this.powerHttp();
        this.resetFireFlyNode(false);
        this.getChildByUrl('bottom/btnNode').children.forEach((v: cc.Node) => {
            v.active = false;
        });

        // 2) 组装棋盘数据：以 tbBoard 为基准，填充服务器下发的 maps/grids
        const maps = this.gameModel.maps;
        if (!maps || maps.length === 0) {
            this.gameModel?.netEnterGame();
        } else {
            this.setItems(false);
            this.setBoard();
        }
    }

    private cacheRuntimeNodes() {
        this.leftGroupNode = this.getChildByUrl('orderScroll/view/content/leftGroup');
        this.leftGroupBagNode = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag');
        this.leftGroupLineTaskNode = this.getChildByUrl('orderScroll/view/content/leftGroup/LineTask');
        this.leftGroupVisible = this.refreshOrderContentLeftGroupActive();
        this.loadingNode = this.getChildByUrl('loading');
        this.loadingChildNode = this.loadingNode?.getChildByName('loading');
    }

    private setEntryGuideLoading(isActive: boolean) {
        this.unschedule(this.entryGuideLoadingTimeoutCallback);
        this.entryGuideLoadingActive = isActive;
        this.loadingShowTime = isActive ? 3 : 0;
        if (this.loadingNode) {
            this.loadingNode.active = isActive;
        }
        if (this.loadingChildNode) {
            this.loadingChildNode.active = isActive;
        }
        if (isActive) {
            this.scheduleOnce(this.entryGuideLoadingTimeoutCallback, GuideTriggerDailyTaskReadyTimeout * 2);
        }
    }
    //更新从主页过来的刷新ui
    private onMainRefreshUI(): void {
        RedPointBadgeUICtrl.regist(this.getChildByUrl('topRight/shop/common_tip'), RedPointName.ShopFreeChest);
    }

    setHead() {
        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(this.gameModel.playerManager.HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = this.getChildByUrl('top/avatar/header/img').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 120;
                img.node.height = 120;
            }
        }
        const levelData = this.gameModel.TbLevel.get(this.gameModel.playerManager.level);
        this.getChildByUrl('topRight/shop').active = levelData?.lock?.includes(LevelLock?.shop) || false;
    }

    _setEnter(data: enterResponse) {
        if (this.boardRefreshWaitingForRequests) {
            return;
        }
        const refreshOrders =
            this.refreshingBoardAfterFailedRequest &&
            !this.socketReconnectRefreshState &&
            !this.guideRequestRecoveryState;
        // A local exception while applying/building this snapshot must be able to restart recovery.
        if (this.runtimeErrorRecoveryPending) this.refreshingBoardAfterFailedRequest = false;
        this.clearEnterGameRetry();
        const serverMaps = this.gameModel.normalizeMapDataList(data['maps']);
        this.setItems(false);
        if (
            !this.runtimeErrorRecoveryPending &&
            this.refreshingBoardAfterFailedRequest &&
            this.boardUiReady &&
            this.hasUsableBoardItemCells()
        ) {
            const reconciled = this.reconcileBoardFromServer(serverMaps);
            this.refreshingBoardAfterFailedRequest = false;
            if (reconciled) {
                this.onWarehouseShow();
                this.setBoardRequestLoading(this.boardRefreshLoadingOwner, false);
                if (this.hasPendingOrderRefresh()) {
                    this.scheduleLoadOrder();
                }
                const isSocketReconnectRefresh = !!this.socketReconnectRefreshState;
                this.markSocketReconnectBoardReady();
                this.markGuideRequestRecoveryBoardReady();
                if (isSocketReconnectRefresh) {
                    this.triggerReadyAutoGenerators();
                }
            }
            if (refreshOrders) void this.orderShow('chuxian');
            return;
        }

        this.refreshingBoardAfterFailedRequest = false;
        this.gameModel.setMaps(serverMaps);
        this.setBoard(true);
        if (refreshOrders) void this.orderShow('chuxian');
    }

    private onRuntimeError(): void {
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy || this.runtimeErrorRecoveryScheduled) return;
        if (this.runtimeErrorRecoveryPending && this.refreshingBoardAfterFailedRequest) return;
        const retryDelay = this.runtimeErrorRecoveryPending ? GameCreate.BoardRequestRetryInterval : 0;
        this.runtimeErrorRecoveryPending = true;
        this.runtimeErrorRecoveryScheduled = true;
        this.gameModel.boardRecovering = true;
        // Leave the throwing callback before invalidating its presentation state.
        this.scheduleOnce(this.recoverBoardAfterRuntimeError, retryDelay);
    }

    private recoverBoardAfterRuntimeError(): void {
        this.runtimeErrorRecoveryScheduled = false;
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) return;
        this.boardCreateVersion++;
        this.boardUiReady = false;
        this.runBoardRecoveryCleanup(() => this.getComponent(GameBoardCreateQueue)?.cancel());
        this.runBoardRecoveryCleanup(() => this.cancelOrderPresentationForRecovery());
        this.runBoardRecoveryCleanup(() => this.clearBoardLock());
        this.clearDragForBoardRecovery();
        this.refreshBoardFromServer();
    }

    private runBoardRecoveryCleanup(cleanup: () => void): void {
        try {
            cleanup();
        } catch (error) {
            console.error('[BoardRecovery] cleanup failed', error);
        }
    }

    private clearDragForBoardRecovery(): void {
        this.runBoardRecoveryCleanup(() => this.touchMove?.resetAfterRuntimeError());
        this.runBoardRecoveryCleanup(() => this.emitUI(UIEventName.UIGame_revokeSelect, false));
        this.runBoardRecoveryCleanup(() => this.setTimedRemovalInteractionLocked());
    }

    private refreshBoardFromServer() {
        this.clearEnterGameRetry();
        const recoveryState = this.guideRequestRecoveryState;
        if (recoveryState) {
            recoveryState.boardReady = false;
            recoveryState.orderReady = false;
            this.invalidateOrderRequests();
            if (recoveryState.refreshRetryCallback) {
                this.unschedule(recoveryState.refreshRetryCallback);
                recoveryState.refreshRetryCallback = undefined;
            }
        }
        const socketReconnectState = this.socketReconnectRefreshState;
        if (socketReconnectState) {
            socketReconnectState.boardReady = false;
            socketReconnectState.orderReady = false;
            socketReconnectState.orderRequestStarted = false;
        }
        if (this.refreshingBoardAfterFailedRequest) {
            return;
        }
        this.setBoardRequestLoading(this.boardRefreshLoadingOwner, true);
        this.refreshingBoardAfterFailedRequest = true;
        this.cancelFactoryCollections?.forEach(cancel => cancel());
        this.autoBuildQueueState.pendingGitemids.length = 0;
        if (this.runtimeErrorRecoveryPending) {
            this.clearDragForBoardRecovery();
        } else {
            this.touchMove?.clearDragArtifactsForDelete();
            this.emitUI(UIEventName.UIGame_revokeSelect, false);
        }
        const version = ++this.boardRefreshVersion;
        const pending = LegacyApiAdapter.getInstance().waitForPendingBoardRequests();
        this.boardRefreshWaitingForRequests = !!pending;
        if (pending) {
            void pending.then(() => this.requestBoardRefreshSnapshot(version));
        } else {
            this.requestBoardRefreshSnapshot(version);
        }
    }

    private requestBoardRefreshSnapshot(version: number): void {
        if (version !== this.boardRefreshVersion || !cc.isValid(this.node, true)) {
            return;
        }
        this.boardRefreshWaitingForRequests = false;
        this.resetAutoBuildQueue();
        GameUtil.findNearestEmptyPos.length = 0;
        this.getComponent(PieceCreate)?.clearPendingMoveRequests();
        this.gameModel.gameChangeArr = new Map();
        if (this.runtimeErrorRecoveryPending) {
            this.clearDragForBoardRecovery();
            this.runBoardRecoveryCleanup(() => this.clearBubblePunctureEffects());
            this.runBoardRecoveryCleanup(() => this.clearIceMeltEffects());
            this.bubblePunctureAnimations.clear();
            this.iceMeltAnimations.clear();
            this.runBoardRecoveryCleanup(() => this.clearBoardLock());
            this.gameModel.clearRequestsAfterRuntimeRecovery();
            this.sellRequesting = false;
        } else {
            this.touchMove?.clearDragArtifactsForDelete();
        }
        this.gameModel.netEnterGame();
    }

    private scheduleEnterGameRetry(): void {
        if (this.enterGameRetryCallback) {
            return;
        }

        const callback = () => {
            if (this.enterGameRetryCallback !== callback) {
                return;
            }
            this.enterGameRetryCallback = undefined;
            if (!cc.isValid(this.node, true)) {
                return;
            }
            this.refreshBoardFromServer();
        };
        this.enterGameRetryCallback = callback;
        this.scheduleOnce(callback, GameCreate.BoardRequestRetryInterval);
    }

    private clearEnterGameRetry(): void {
        if (!this.enterGameRetryCallback) {
            return;
        }
        this.unschedule(this.enterGameRetryCallback);
        this.enterGameRetryCallback = undefined;
    }

    private setBoardRequestLoading(owner: object, loading: boolean): void {
        if (owner === this.boardRefreshLoadingOwner) {
            if (!loading) this.runtimeErrorRecoveryPending = false;
            this.gameModel.boardRecovering = loading;
            this.setTimedRemovalInteractionLocked();
            if (!loading) this.pendingBubbleAds.forEach((_state, gitemid) => this.settleBubbleAd(gitemid));
            if (!loading && this.deferredBoardDeadlines.size > 0) {
                const deadlines = Array.from(this.deferredBoardDeadlines);
                this.deferredBoardDeadlines.clear();
                void Promise.resolve().then(() => {
                    if (!cc.isValid(this.node, true)) return;
                    deadlines.forEach(deadline => this.timeOutShow({ deadline, remaining: 0 }));
                });
            }
        }
        this.emitUI(UIEventName.UIOpen_CommonLoadingChanged, { owner, loading });
    }

    private onBoardRecoveryTouch(event: cc.Event.EventTouch): void {
        if (this.gameModel.boardRecovering) {
            event.stopPropagation();
        }
    }

    private scheduleEnterInfoRetry(): void {
        if (this.enterInfoRetryCallback) {
            return;
        }

        const callback = () => {
            if (this.enterInfoRetryCallback !== callback) {
                return;
            }
            this.enterInfoRetryCallback = undefined;
            if (!cc.isValid(this.node, true)) {
                return;
            }
            this.gameModel.netEnterInfo(this.gameModel.isDailyEnterInfoRefresh);
        };
        this.enterInfoRetryCallback = callback;
        this.scheduleOnce(callback, GameCreate.BoardRequestRetryInterval);
    }

    private clearEnterInfoRetry(): void {
        if (!this.enterInfoRetryCallback) {
            return;
        }
        this.unschedule(this.enterInfoRetryCallback);
        this.enterInfoRetryCallback = undefined;
    }

    private isSameBoardCell(localCell: PieceJson | undefined, serverCell: PieceJson | undefined) {
        if (!localCell || !serverCell) {
            return localCell === serverCell;
        }

        return (
            Number(localCell.mask || 0) === Number(serverCell.mask || 0) &&
            Number(localCell.item || 0) === Number(serverCell.item || 0) &&
            Number(localCell.guid || 0) === Number(serverCell.guid || 0) &&
            Number(localCell.gitemid || 0) === Number(serverCell.gitemid || 0) &&
            Number(localCell.end_time || 0) === Number(serverCell.end_time || 0) &&
            Number(localCell.num || 0) === Number(serverCell.num || 0) &&
            Number(localCell.state || 0) === Number(serverCell.state || 0) &&
            Number(localCell.type || 0) === Number(serverCell.type || 0)
        );
    }

    private hasSameBoardShape(localBoard: PieceJson[][], serverBoard: PieceJson[][]) {
        if (localBoard.length !== serverBoard.length) {
            return false;
        }

        return serverBoard.every((row, y) => (localBoard[y]?.length || 0) === (row?.length || 0));
    }

    private reconcileBoardFromServer(serverMaps: mapData[]): boolean {
        const localBoard = this.gameModel.getBoard();
        const serverBoard = this.buildBoardData(serverMaps, true);
        this.gameModel.setMaps(serverMaps);
        if (!this.hasSameBoardShape(localBoard, serverBoard)) {
            this.setBoard(true);
            return false;
        }

        const changedCells: PieceJsonPos[] = [];
        const timerIds = new Set<string>();
        serverBoard.forEach((row, y) => {
            row?.forEach((serverCell, x) => {
                const localCell = localBoard[y]?.[x];
                if (this.isSameBoardCell(localCell, serverCell)) {
                    return;
                }

                const localGitemid = Number(localCell?.gitemid || 0);
                const serverGitemid = Number(serverCell?.gitemid || 0);
                if (localGitemid) {
                    timerIds.add(this.gameModel.playerManager.getGitemTimerId(localGitemid));
                }
                if (serverGitemid) {
                    timerIds.add(this.gameModel.playerManager.getGitemTimerId(serverGitemid));
                }
                changedCells.push({
                    ...serverCell,
                    x,
                    y,
                    playCreateRevealTween: false,
                });
            });
        });

        if (changedCells.length === 0) {
            return true;
        }
        if (timerIds.size > 0) {
            this.gameModel.playerManager.clearIdTimestamp(Array.from(timerIds));
        }
        this.gameChange({
            data: changedCells,
            cate: PieceActionType.Create,
            auto: false,
            skipAutoGeneratorCheck: true,
            serverReconcile: true,
        });
        return true;
    }

    private onEnterInfoRequestSuccess(): void {
        this.clearEnterInfoRetry();
        this.setBoardRequestLoading(this.enterInfoLoadingOwner, false);
    }

    _setEnterInfo(data: enterResponse) {
        const refreshTasksAndOrders = !this.gameModel.isDailyEnterInfoRefresh;
        if (data) {
            this.entryTaskDetailFlowState.enterInfo = data;
        }
        if (typeof data['card_bag_count'] === 'number' && typeof data['card_id'] === 'number') {
            this.gameModel.playerManager.setCardNum(data['card_bag_count'] || 0);
            this.gameModel.playerManager.setCardId(data['card_id'] || 0);
        }

        if (typeof data['bag_count'] === 'number') {
            this.gameModel.setBagNum(data['bag_count']);
        }
        if (typeof data['bag_id'] === 'number') {
            this.gameModel.setBagId(data['bag_id']);
        }
        this.gameModel.setMaxfeedback(data['max_good_feedback']);
        this.gameModel.setBubbleCount(data['bubble_count']);
        this.gameModel.setBuildCount(data['build_count']);
        const [selectedX, selectedY] = this.gameModel.getCurrGamePos();
        const selectedItem = this.gameModel.board[selectedY]?.[selectedX];
        if (selectedItem?.item) {
            this.setBottomDetail({ itemId: selectedItem.item, guid: selectedItem.guid });
        }
        this.setActivityEnterInfo(data);
        this.checkEnterSpeedOnEntry();
        this.refreshCoinRaceEntryFromModel();
        if (refreshTasksAndOrders && !this.guideRequestRecoveryState && !this.socketReconnectRefreshState) {
            void this.orderShow('chuxian');
        }
        this.refreshActivityEnterInfo();
        this.setBag();
        const isShowLineTask = this.taskDataModel.isShowLineTask();
        this.setLineTask(isShowLineTask);
        const pending = data['pending'] || [];
        const taskReward = data['task_reward'] || [];

        if (pending.length > 0 || taskReward.length > 0) {
            const reward: { id: number; num: number }[] = [];
            const addReward = (id: number, num: number) => {
                if (!id || !num) {
                    return;
                }

                const item = reward.find(v => v.id === id);
                if (item) {
                    item.num += num;
                } else {
                    reward.push({ id, num });
                }
            };

            pending.forEach(v => {
                const HttpDailyReward = NetConfig.getInstance().getDailyRewardById(v);
                if (HttpDailyReward?.['reward'] && v !== 5) {
                    HttpDailyReward['reward'].forEach(vv => {
                        addReward(vv['Id'], vv['Num']);
                    });
                }
                if (v === 5) {
                    addReward(11001, 1);
                }
            });
            taskReward.forEach(v => {
                addReward(v['id'], v['num']);
            });

            if (reward.length > 0) {
                if (!this.entryTaskDetailFlowState.claimPopupRequested) {
                    this.entryTaskDetailFlowState.claimPopupRequested = true;
                    this.emitUI(UIControllerName.UIController_UICommonClaim, {
                        rewards: reward,
                        claimEventName: UIEventName.UIGame_ClaimReward,
                    });
                }
            } else if (refreshTasksAndOrders) {
                this.setTask();
            }
        } else if (refreshTasksAndOrders) {
            this.setTask();
        }

        // HttpManager.Instance.request<successResponse, {}>(
        //     {
        //         msgId: NetRequestCode.heatfire,
        //         param: {},
        //     },
        //     this._onHeatfireSuccess.bind(this),
        //     this._httpFailed.bind(this),
        // );
        this.tryShowEntryGuideTrigger();
    }

    _showMask(isActive = true) {
        this.getChildByUrl('Mask').active = isActive;
    }

    private setGuideSmileOrderRewardsHidden(isHidden: boolean): void {
        if (isHidden) this.beginSmileOrderFeedRewardPresentation();
        else this.cancelSmileOrderFeedRewardPresentation();
    }

    private async playGuideSmileOrderFeed(data: { onFinished: () => void }): Promise<void> {
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            data.onFinished();
        };
        try {
            this.beginSmileOrderFeedRewardPresentation();
            await this.playSmileOrderFeedEffect(finish);
        } catch {
            this.cancelSmileOrderFeedRewardPresentation();
            finish();
        }
    }

    _ClaimReward() {
        HttpManager.Instance.request<taskResponse, {}>(
            {
                msgId: NetRequestCode.dayseasonreward,
                param: {},
            },
            this._ondayseasonrewardSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    _ondayseasonrewardSuccess(data: taskResponse) {
        const is10008 = data['show']?.filter(v => v['id'] === Items.Star) || [];
        if (is10008?.length > 0) {
            const HttpDailyReward = NetConfig.getInstance().dailyRewardData;
            const reward = HttpDailyReward[4]['reward'];
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: reward,
                callback: UIEventName.UIGame__ondayseasonrewardReward,
            });
        }
        this.setTask();
    }

    private _ondayseasonrewardReward() {
        const num10008 = this.gameModel.playerManager.getItemNum(Items.Star);
        if (num10008 === 3) {
            const HttpDailyReward = NetConfig.getInstance().dailyRewardData;
            const reward = HttpDailyReward[5]['reward'];
            this.emitUI(UIControllerName.UIController_UICommonReward, { rewards: reward });
        }
    }

    private tryShowEntryGuideTrigger() {
        const entryFlowState = this.entryTaskDetailFlowState;
        if (
            this.guideRequestRecoveryState ||
            !this.openReadyResolved ||
            !this.initialOrderUiLoaded ||
            entryFlowState.handled ||
            !entryFlowState.enterInfo
        ) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        const hasGuideView = !!UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (hasGuideView) {
            this.schedulePendingBoardPieceGuideTriggers();
            return;
        }
        if (this.tryShowPendingActionGuide(guideDataModel)) {
            return;
        }
        if (hasGameMainGuide) {
            entryFlowState.handled = true;
            this.schedulePendingBoardPieceGuideTriggers();
            return;
        }

        const playerLevel = Number(this.gameModel.playerManager.level || 0);
        const canOpenDailyTaskDetail = ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
            playerLevel,
            LevelLock.task,
        );
        const canShowDailyTaskGuide = canOpenDailyTaskDetail && guideDataModel.hasGuideTrigger(GuideTriggerDailyTaskID);
        if (Number(entryFlowState.enterInfo['first_enter']) === 0) {
            entryFlowState.handled = true;
            entryFlowState.enterInfo['first_enter'] = 1;
            if (canShowDailyTaskGuide) {
                this.openEntryGuideTrigger(GuideTriggerDailyTaskID);
            } else {
                if (canOpenDailyTaskDetail) {
                    this.emitUI(UIControllerName.UITaskDetail);
                }
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            }
            this.schedulePendingBoardPieceGuideTriggers();
            return;
        }

        entryFlowState.handled = true;
        this.tryShowNextEntryGuideTrigger();
    }

    private onGuideActionsChanged(): void {
        this.scheduleNextEntryGuideTrigger();
    }

    private onGameGuideClosed() {
        this.scheduleNextEntryGuideTrigger();
        this.scheduleSlothOrderGuideReadyCheck(0);
    }

    private onFireDetailClosed(): void {
        this.scheduleNextEntryGuideTrigger();
    }

    private onGameGuideOpenFailed(data?: { id: number }) {
        const guideTriggerId = Number(data?.id || 0);
        if (!guideTriggerId) {
            return;
        }
        if (
            guideTriggerId === GuideTriggerOrderNoticeID ||
            guideTriggerId === GuideTriggerMaxEnergyID ||
            guideTriggerId === GuideTriggerFactoryID
        ) {
            this.removeEntryGuideTriggerOpened(guideTriggerId);
        }

        if (this.pendingGameGuideTriggerId === guideTriggerId) {
            this.pendingGameGuideTriggerId = 0;
            this.unschedule(this.tryResolveGameGuideOpenPending);
        }
        if (guideTriggerId === GuideTriggerBubbleID) {
            this.clearPendingBubbleGuideTrigger();
        } else if (guideTriggerId === GuideTriggerIceID) {
            this.clearPendingIceGuideTrigger();
        } else if (guideTriggerId === GuideTriggerGeneratorDetailID) {
            this.clearPendingGeneratorDetailGuideTrigger();
        }

        this.scheduleNextEntryGuideTrigger();
        this.scheduleSlothOrderGuideReadyCheck(0);
    }

    private onGuideRequestFailed(data?: GuideRequestFailure): void {
        const guideId = Number(data?.id || 0);
        if (!guideId || !cc.isValid(this.node, true)) {
            return;
        }

        this.beginGuideRequestRecovery(guideId, data?.isTrigger === true);
    }

    private beginGuideRequestRecovery(guideId: number, isTrigger: boolean): void {
        this.clearGuideRequestRecoveryState();
        const token = ++this.guideRequestRecoveryToken;
        const state: GuideRequestRecoveryState = {
            guideId,
            isTrigger,
            boardReady: false,
            orderReady: false,
            orderRequestName: `guideRecovery${token}`,
        };
        this.guideRequestRecoveryState = state;
        this.clearNextEntryGuideTriggerSchedule();
        this.pendingGuideAfterOrderAppear = 0;
        this.pendingGameGuideTriggerId = 0;
        this.unschedule(this.tryResolveGameGuideOpenPending);

        if (isTrigger) {
            const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
            guideDataModel.enableGuideTriggerForCurrentSession(guideId);
            this.removeEntryGuideTriggerOpened(guideId);
        }

        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (guideView && cc.isValid(guideView)) {
            UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
        }

        this.refreshBoardFromServer();
    }

    private markGuideRequestRecoveryBoardReady(): void {
        const state = this.guideRequestRecoveryState;
        if (!state || state.boardReady) {
            return;
        }

        if (state.refreshRetryCallback) {
            this.unschedule(state.refreshRetryCallback);
            state.refreshRetryCallback = undefined;
        }
        state.boardReady = true;
        if (state.isTrigger) {
            this.rememberBubbleGuideTrigger(0, 0, 'entry');
            this.rememberIceGuideTrigger(0, 0, 'entry');
            this.rememberGeneratorDetailGuideTrigger({ source: 'entry' });
        }
        this.markSocketReconnectOrderRequestStarted(state.orderRequestName);
        void this.orderShow(state.orderRequestName);
    }

    private markGuideRequestRecoveryOrderReady(name: string): boolean {
        const state = this.guideRequestRecoveryState;
        if (!state || name !== state.orderRequestName) {
            return false;
        }

        state.orderReady = true;
        this.tryResumeGuideAfterRequestRecovery(state);
        return true;
    }

    private tryResumeGuideAfterRequestRecovery(state: GuideRequestRecoveryState): void {
        if (
            this.guideRequestRecoveryState !== state ||
            !state.boardReady ||
            !state.orderReady ||
            !cc.isValid(this.node, true)
        ) {
            return;
        }

        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const allowSleepingPopup = state.isTrigger && Boolean(GuideActivityOrderActions[state.guideId]);
        if (
            this.pendingGameGuideTriggerId > 0 ||
            (guideView && cc.isValid(guideView)) ||
            (!allowSleepingPopup && UIManager.Instance.hasPendingPopup()) ||
            !UIUtil.isTopUIView(UIName.UIGame)
        ) {
            this.scheduleGuideRequestRecoveryResume(state);
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (state.isTrigger) {
            guideDataModel.enableGuideTriggerForCurrentSession(state.guideId);
            if (!guideDataModel.hasGuideTrigger(state.guideId)) {
                this.finishGuideRequestRecoveryWithoutReopen(state, guideDataModel);
                return;
            }
            if (this.isBoardProgressGuideTriggerId(state.guideId) || state.guideId === GuideTriggerOrderFireRewardID) {
                if (state.guideId === GuideTriggerOrderFireRewardID) {
                    guideDataModel.disableGuideTriggerForCurrentSession(state.guideId);
                }
                if (!guideDataModel.netGuideTrigger(state.guideId)) {
                    this.scheduleGuideRequestRecoveryResume(state);
                    return;
                }
                this.clearGuideRequestRecoveryState(state);
                return;
            }
            if (!this.canReopenRecoveredGuideTrigger(state.guideId, guideDataModel)) {
                this.finishGuideRequestRecoveryWithoutReopen(state, guideDataModel);
                return;
            }

            const guideTriggerId = state.guideId;
            this.clearGuideRequestRecoveryState(state);
            this.openEntryGuideTrigger(guideTriggerId);
            return;
        }

        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const shouldReopen = currentGuide === state.guideId;
        this.clearGuideRequestRecoveryState(state);
        if (shouldReopen) {
            this.showGameGuideAfterBoardCreated();
        } else {
            this.scheduleNextEntryGuideTrigger();
        }
    }

    private canReopenRecoveredGuideTrigger(guideTriggerId: number, guideDataModel: GuideDataModel): boolean {
        if (guideTriggerId === GuideTriggerFactoryID) return this.gameModel.factoryOpen;
        if (guideTriggerId === GuideTriggerOrderNoticeID) {
            return this.getComponent(TriggerOrderNotice)?.hasConfiguredOrderData() === true;
        }
        if (GuideActivityOrderActions[guideTriggerId]) {
            return guideDataModel.getPendingActivityOrderGuide() === guideTriggerId;
        }
        if (guideTriggerId === GuideTriggerOrderItemDetailID) {
            const flow = this.getComponent(TriggerOrderItemDetail) || this.addComponent(TriggerOrderItemDetail);
            return guideDataModel.getPendingOrderItemDetailGuide() === guideTriggerId && flow.hasConfiguredOrderData();
        }
        if (guideTriggerId === GuideTriggerBubbleID) {
            return this.bubbleGuideTriggerState.targetGitemid > 0 && this.bubbleGuideTriggerState.targetGuid > 0;
        }
        if (guideTriggerId === GuideTriggerIceID) {
            return this.iceGuideTriggerState.targetGitemid > 0 && this.iceGuideTriggerState.targetGuid > 0;
        }
        if (guideTriggerId === GuideTriggerGeneratorDetailID) {
            return (
                this.hasCompletedGeneratorDetailPrerequisite() &&
                this.generatorDetailGuideTriggerState.targetGitemid > 0 &&
                this.generatorDetailGuideTriggerState.targetGuid > 0
            );
        }
        if (guideTriggerId === GuideTriggerMaxEnergyID) {
            return !!this.getMaxEnergyGuideTarget();
        }
        if (guideTriggerId === GuideTriggerSlothOrderID) {
            return this.hasGuideTriggerSlothOrder();
        }
        if (guideTriggerId === GuideTriggerOrderFireRewardID) {
            return this.hasFirstOrderFireReward();
        }
        return true;
    }

    private finishGuideRequestRecoveryWithoutReopen(
        state: GuideRequestRecoveryState,
        guideDataModel: GuideDataModel,
    ): void {
        this.clearGuideRequestRecoveryState(state);
        if (guideDataModel.consumePopupSleepGuide(state.guideId)) {
            UIManager.Instance.endPopSleep();
        }
        this.scheduleNextEntryGuideTrigger();
        this.scheduleSlothOrderGuideReadyCheck(0);
    }

    private scheduleGuideRequestRecoveryResume(state: GuideRequestRecoveryState): void {
        if (state.retryCallback) {
            return;
        }

        const callback = () => {
            if (this.guideRequestRecoveryState !== state || state.retryCallback !== callback) {
                return;
            }
            state.retryCallback = undefined;
            this.tryResumeGuideAfterRequestRecovery(state);
        };
        state.retryCallback = callback;
        this.scheduleOnce(callback, GameCreate.BoardPieceGuideRetryInterval);
    }

    private scheduleGuideRequestRecoveryRefresh(state: GuideRequestRecoveryState): void {
        if (this.guideRequestRecoveryState !== state || state.refreshRetryCallback) {
            return;
        }

        const callback = () => {
            if (this.guideRequestRecoveryState !== state || state.refreshRetryCallback !== callback) {
                return;
            }
            state.refreshRetryCallback = undefined;
            this.refreshBoardFromServer();
        };
        state.refreshRetryCallback = callback;
        this.scheduleOnce(callback, GameCreate.BoardRequestRetryInterval);
    }

    private clearGuideRequestRecoveryState(expectedState?: GuideRequestRecoveryState): void {
        const state = this.guideRequestRecoveryState;
        if (!state || (expectedState && state !== expectedState)) {
            return;
        }
        if (state.retryCallback) {
            this.unschedule(state.retryCallback);
        }
        if (state.refreshRetryCallback) {
            this.unschedule(state.refreshRetryCallback);
        }
        this.guideRequestRecoveryState = undefined;
    }

    private onGuideTriggerRequestFinished(data?: GuideTriggerRequestResult) {
        if (!data || !data.success) {
            return;
        }

        const activityOrderFlow = this.getComponent(TriggerActivityOrder);
        if (!activityOrderFlow?.isCompleting()) {
            const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
            if (guideDataModel.consumePopupSleepGuide(data.id)) {
                UIManager.Instance.endPopSleep();
            }
        }

        if (
            GuideActivityOrderActions[data.id] ||
            data.id === GuideTriggerOrderItemDetailID ||
            data.id === GuideTriggerOrderNoticeID ||
            data.id === GuideTriggerMaxEnergyID ||
            this.isBoardProgressGuideTriggerId(data.id)
        ) {
            this.scheduleNextEntryGuideTrigger();
        }
    }

    private tryShowActivityOrderGuide(guideDataModel: GuideDataModel): boolean {
        if (this.getComponent(TriggerActivityOrder)?.isCompleting()) {
            return true;
        }
        const id = guideDataModel.getPendingActivityOrderGuide();
        if (!id) {
            return false;
        }
        if (!this.getComponent(TriggerActivityOrder)) {
            this.addComponent(TriggerActivityOrder);
        }
        // Queued popups may be asleep until this guide finishes; only visible UIs block it.
        if (this.pendingGameGuideTriggerId > 0 || !UIUtil.isTopUIView(UIName.UIGame)) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return true;
        }
        this.emitGameGuideTrigger({ guideTriggerId: id });
        return true;
    }

    private tryShowOrderItemDetailGuide(guideDataModel: GuideDataModel): boolean {
        const currentFlow = this.getComponent(TriggerOrderItemDetail);
        if (currentFlow?.isCompleting()) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return true;
        }
        if (guideDataModel.getPendingOrderItemDetailGuide() !== GuideTriggerOrderItemDetailID) {
            return false;
        }
        const flow = currentFlow || this.addComponent(TriggerOrderItemDetail);
        if (!flow.hasConfiguredOrderData()) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return true;
        }
        if (this.pendingGameGuideTriggerId > 0 || !UIUtil.isTopUIView(UIName.UIGame)) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return true;
        }
        this.emitGameGuideTrigger({ guideTriggerId: GuideTriggerOrderItemDetailID });
        return true;
    }

    private tryShowPendingActionGuide(guideDataModel: GuideDataModel): boolean {
        const clientGuideId = guideDataModel.getPendingClientGuide();
        if (clientGuideId) {
            const flow = this.getComponent(TriggerOrderItemDetail) || this.addComponent(TriggerOrderItemDetail);
            if (
                this.pendingGameGuideTriggerId > 0 ||
                !this.uiOpenClosed ||
                !flow.hasOrderData(clientGuideId) ||
                !UIUtil.isTopUIView(UIName.UIGame)
            ) {
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
                return true;
            }
            this.pendingGameGuideTriggerId = clientGuideId;
            this.unschedule(this.tryResolveGameGuideOpenPending);
            this.schedule(this.tryResolveGameGuideOpenPending, 0);
            this.emitUI(UIControllerName.UIGameGuide, {
                id: clientGuideId,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                clientGuideId,
            });
            return true;
        }
        const guideTriggerId = guideDataModel.getPendingActionGuide();
        if (!guideTriggerId && this.hasPendingMaxEnergyGuideTrigger(guideDataModel)) {
            if (this.pendingGameGuideTriggerId > 0) return true;
            if (UIManager.Instance.hasPendingPopup() || !UIUtil.isTopUIView(UIName.UIGame)) {
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            } else {
                this.openEntryGuideTrigger(GuideTriggerMaxEnergyID);
            }
            return true;
        }
        if (!guideTriggerId) {
            return false;
        }
        if (GuideActivityOrderActions[guideTriggerId]) {
            if (!this.tryShowActivityOrderGuide(guideDataModel)) {
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            }
            return true;
        }
        if (guideTriggerId === GuideTriggerOrderItemDetailID) {
            if (!this.tryShowOrderItemDetailGuide(guideDataModel)) {
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            }
            return true;
        }
        this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
        return true;
    }

    private scheduleNextEntryGuideTrigger(delay = 0) {
        const entryFlowState = this.entryTaskDetailFlowState;
        this.clearNextEntryGuideTriggerSchedule();
        const callback = () => {
            if (entryFlowState.retryCallback !== callback) {
                return;
            }
            entryFlowState.retryCallback = undefined;
            this.tryShowNextEntryGuideTrigger();
        };
        entryFlowState.retryCallback = callback;
        this.scheduleOnce(callback, Math.max(0, delay));
    }

    private clearNextEntryGuideTriggerSchedule() {
        const callback = this.entryTaskDetailFlowState.retryCallback;
        if (!callback) {
            return;
        }
        this.unschedule(callback);
        this.entryTaskDetailFlowState.retryCallback = undefined;
    }

    private tryShowNextEntryGuideTrigger() {
        const entryFlowState = this.entryTaskDetailFlowState;
        if (
            !cc.isValid(this.node) ||
            this.guideRequestRecoveryState ||
            !entryFlowState.enterInfo ||
            !this.openReadyResolved ||
            !this.initialOrderUiLoaded
        ) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (this.pendingGameGuideTriggerId > 0 || !!(guideView && cc.isValid(guideView))) {
            return;
        }
        if (this.tryShowPendingActionGuide(guideDataModel)) {
            return;
        }
        if (UIManager.Instance.hasPendingPopup() || !UIUtil.isTopUIView(UIName.UIGame)) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }
        if (hasGameMainGuide) {
            this.showGameGuideAfterBoardCreated();
            return;
        }
        if (!entryFlowState.handled) {
            this.tryShowEntryGuideTrigger();
            return;
        }
        if (UIManager.Instance.hasPendingPopup() || !UIUtil.isTopUIView(UIName.UIGame)) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }

        const guideTriggerId = this.getNextEntryGuideTriggerId(guideDataModel);
        if (!guideTriggerId) {
            this.scheduleSlothOrderGuideReadyCheck(0);
            return;
        }

        this.openEntryGuideTrigger(guideTriggerId);
    }

    private hasPendingMaxEnergyGuideTrigger(guideDataModel: GuideDataModel): boolean {
        return (
            guideDataModel.hasGuideTrigger(GuideTriggerMaxEnergyID) &&
            !this.hasEntryGuideTriggerOpened(GuideTriggerMaxEnergyID) &&
            !!this.getMaxEnergyGuideTarget()
        );
    }

    private getNextEntryGuideTriggerId(guideDataModel: GuideDataModel) {
        const clientGuideId = guideDataModel.getPendingClientGuide();
        if (clientGuideId) return clientGuideId;
        const actionGuideId = guideDataModel.getPendingActionGuide();
        if (actionGuideId) {
            return actionGuideId;
        }
        if (this.hasPendingMaxEnergyGuideTrigger(guideDataModel)) return GuideTriggerMaxEnergyID;
        if (
            guideDataModel.hasGuideTrigger(GuideTriggerOrderNoticeID) &&
            !this.hasEntryGuideTriggerOpened(GuideTriggerOrderNoticeID)
        ) {
            const flow = this.getComponent(TriggerOrderNotice) || this.addComponent(TriggerOrderNotice);
            if (flow.hasConfiguredOrderData()) {
                return GuideTriggerOrderNoticeID;
            }
        }
        const boardProgressGuideId = this.getNextBoardProgressGuideTriggerId(guideDataModel);
        if (boardProgressGuideId) {
            return boardProgressGuideId;
        }
        const activityLevel = Number(
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbActivityData(GameCreate.FirstGuideTriggerActivityId)
                ?.level,
        );
        const openLevel = isNaN(activityLevel) ? 3 : activityLevel;
        const playerLevel = Number(this.gameModel.playerManager.level || 0);
        const candidateIds = [
            playerLevel >= openLevel ? GameCreate.FirstGuideTriggerId : 0,
            ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(playerLevel, LevelLock.task)
                ? GuideTriggerDailyTaskID
                : 0,
            playerLevel >= (this.gameModel.TbSpeed?.get(2)?.level ?? Infinity) ? GuideTriggerSpeedDetailID : 0,
            playerLevel >= (this.gameModel.TbSpeed?.get(4)?.level ?? Infinity) ? GuideTriggerSpeedBoost4ID : 0,
            this.bubbleGuideTriggerState.source === 'entry' && this.bubbleGuideTriggerState.targetGitemid > 0
                ? GuideTriggerBubbleID
                : 0,
            this.iceGuideTriggerState.source === 'entry' && this.iceGuideTriggerState.targetGitemid > 0
                ? GuideTriggerIceID
                : 0,
            this.generatorDetailGuideTriggerState.source === 'entry' &&
            this.generatorDetailGuideTriggerState.targetGitemid > 0 &&
            this.hasCompletedGeneratorDetailPrerequisite()
                ? GuideTriggerGeneratorDetailID
                : 0,
            guideDataModel.isWarehouseGuideUnlocked() ? GuideTriggerWarehouseID : 0,
            this.gameModel.factoryOpen && this.gameModel.TbLevel.get(playerLevel)?.lock?.includes(LevelLock.warehouse)
                ? GuideTriggerFactoryID
                : 0,
            this.hasFirstOrderFireReward() ? GuideTriggerOrderFireRewardID : 0,
        ];
        return (
            candidateIds.find(
                id => id > 0 && !this.hasEntryGuideTriggerOpened(id) && guideDataModel.hasGuideTrigger(id),
            ) || 0
        );
    }

    private openEntryGuideTrigger(guideTriggerId: number) {
        if (
            guideTriggerId === GuideTriggerFactoryID &&
            (!this.boardUiReady || this.gameModel.boardRecovering || !UIUtil.isOnlyUIView(UIName.UIGame))
        ) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }
        if (guideTriggerId === GuideTriggerMaxEnergyID) {
            const target = this.getMaxEnergyGuideTarget();
            if (!target) {
                this.scheduleNextEntryGuideTrigger();
                return;
            }
            const targetNode = this.getBoardItemIconNode(target.y, target.x);
            if (
                !this.boardUiReady ||
                !targetNode ||
                !cc.isValid(targetNode) ||
                !targetNode.activeInHierarchy ||
                targetNode.opacity === 0 ||
                this.touchMove?.hasPendingBuildTransitionAt(target.x, target.y) ||
                this.touchMove?.isConcurrentMoveFormalCellHidden(target.x, target.y)
            ) {
                this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
                return;
            }
            this.emitGameGuideTrigger({
                guideTriggerId,
                targetGitemid: Number(target.cell.gitemid),
                targetGuid: Number(target.cell.guid),
            });
            this.schedulePendingBoardPieceGuideTriggers();
            return;
        }
        if (guideTriggerId === GuideTriggerOrderFireRewardID && this.shouldWaitForOrderFireDetail()) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }
        if (guideTriggerId === GuideTriggerBubbleID) {
            const targetGitemid = this.bubbleGuideTriggerState.targetGitemid;
            this.schedulePendingIceGuideTrigger();
            if (this.bubbleGuideTriggerState.source !== 'entry') {
                this.schedulePendingBubbleGuideTrigger();
                return;
            }
            this.requestBubbleGuideTrigger(targetGitemid, this.bubbleGuideTriggerState.targetGuid, true);
            return;
        }
        if (guideTriggerId === GuideTriggerIceID) {
            const targetGitemid = this.iceGuideTriggerState.targetGitemid;
            this.schedulePendingBubbleGuideTrigger();
            if (this.iceGuideTriggerState.source !== 'entry') {
                this.schedulePendingIceGuideTrigger();
                return;
            }
            this.requestIceGuideTrigger(targetGitemid, this.iceGuideTriggerState.targetGuid);
            return;
        }
        if (guideTriggerId === GuideTriggerGeneratorDetailID) {
            this.schedulePendingBubbleGuideTrigger();
            this.schedulePendingIceGuideTrigger();
            if (this.generatorDetailGuideTriggerState.source !== 'entry') {
                this.schedulePendingGeneratorDetailGuideTrigger();
                return;
            }
            this.requestGeneratorDetailGuideTrigger();
            return;
        }

        this.emitGameGuideTrigger({ guideTriggerId });
        this.schedulePendingBoardPieceGuideTriggers();
    }

    private shouldWaitForOrderFireDetail(): boolean {
        if (this.hasPendingOrderFireDetail() || this.isOrderCompletionPresentationActive()) {
            return true;
        }
        const detail = UIManager.Instance.GetUIView(UIName.UIFireDetail);
        return !!detail && cc.isValid(detail, true);
    }

    private markEntryGuideTriggerOpened(guideTriggerId: number) {
        const normalizedId = Number(guideTriggerId || 0);
        const openedGuideTriggerIds = this.entryTaskDetailFlowState.openedGuideTriggerIds;
        if (normalizedId > 0 && !openedGuideTriggerIds.includes(normalizedId)) {
            openedGuideTriggerIds.push(normalizedId);
        }
    }

    private removeEntryGuideTriggerOpened(guideTriggerId: number): void {
        const openedGuideTriggerIds = this.entryTaskDetailFlowState.openedGuideTriggerIds;
        const index = openedGuideTriggerIds.indexOf(Number(guideTriggerId || 0));
        if (index >= 0) {
            openedGuideTriggerIds.splice(index, 1);
        }
    }

    private hasEntryGuideTriggerOpened(guideTriggerId: number) {
        return this.entryTaskDetailFlowState.openedGuideTriggerIds.includes(Number(guideTriggerId || 0));
    }

    private scheduleSlothOrderGuideReadyCheck(delay = GameCreate.SlothOrderGuideReadyCheckInterval) {
        const state = this.slothOrderGuideMenuState;
        if (!state.pending || state.readyCheckCallback) {
            return;
        }

        const updateToken = state.updateToken;
        const callback = () => {
            if (state.readyCheckCallback === callback) {
                state.readyCheckCallback = undefined;
            }
            if (!cc.isValid(this.node) || !state.pending || state.updateToken !== updateToken) {
                return;
            }
            this.tryShowSlothOrderGuideAfterMenuUpdate();
        };
        state.readyCheckCallback = callback;
        this.scheduleOnce(callback, delay);
    }

    private tryShowSlothOrderGuideAfterMenuUpdate() {
        const state = this.slothOrderGuideMenuState;
        if (this.guideRequestRecoveryState || !state.pending) {
            return;
        }

        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const playerLevel = Number(this.gameModel.playerManager.level || 0);
        const openLevel =
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbActivityData(GuideTriggerSlothOrderActivityID)
                ?.level ?? Infinity;
        if (
            !(playerLevel >= openLevel) ||
            this.hasEntryGuideTriggerOpened(GuideTriggerSlothOrderID) ||
            !guideDataModel.hasGuideTrigger(GuideTriggerSlothOrderID) ||
            !this.hasGuideTriggerSlothOrder()
        ) {
            this.clearSlothOrderGuideMenuState();
            return;
        }

        const isEntryReady = this.openReadyResolved && this.uiOpenClosed && this.entryTaskDetailFlowState.handled;
        if (!isEntryReady) {
            this.scheduleSlothOrderGuideReadyCheck();
            return;
        }

        const currentGuide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        const currentGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(currentGuide);
        const hasGameMainGuide = currentGuide > 0 && Number(currentGuideData?.prefab || 0) === 1;
        const hasGuideView = !!UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (this.pendingGameGuideTriggerId > 0 || hasGuideView) {
            return;
        }

        if (this.tryShowPendingActionGuide(guideDataModel)) {
            return;
        }
        if (hasGameMainGuide) {
            this.showGameGuideAfterBoardCreated();
            return;
        }
        const nextEntryGuideTriggerId = this.getNextEntryGuideTriggerId(guideDataModel);
        if (nextEntryGuideTriggerId > 0) {
            this.scheduleNextEntryGuideTrigger();
            return;
        }
        if (UIManager.Instance.hasPendingPopup() || !UIUtil.isTopUIView(UIName.UIGame)) {
            this.scheduleNextEntryGuideTrigger(GameCreate.BoardPieceGuideRetryInterval);
            return;
        }

        if (!this.initialOrderUiLoaded || !this.isGuideTriggerSlothOrderReady()) {
            this.scheduleSlothOrderGuideReadyCheck();
            return;
        }

        this.clearSlothOrderGuideMenuState();
        this.emitGameGuideTrigger({ guideTriggerId: GuideTriggerSlothOrderID });
    }

    private clearSlothOrderGuideMenuState() {
        const state = this.slothOrderGuideMenuState;
        if (state.readyCheckCallback) {
            this.unschedule(state.readyCheckCallback);
        }
        state.updateToken++;
        state.pending = false;
        state.readyCheckCallback = undefined;
    }

    private hasGuideTriggerSlothOrder() {
        return (this.gameModel.orderData || []).some(
            order => GuideTriggerSlothOrderAvatarIDs.indexOf(Number(order['avatar'])) >= 0,
        );
    }

    private isGuideTriggerSlothOrderReady(): boolean {
        const orderScroll = this.getChildByUrl('orderScroll');
        const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!orderScroll?.activeInHierarchy || orderScroll.opacity <= 0 || !orderGroup) {
            return false;
        }
        return orderGroup.children.some((orderNode: GameCreateRuntimeNode) => {
            const order = this.gameModel.orderData?.find(data => Number(data['guid']) === orderNode.__orderGuid);
            if (
                !cc.isValid(orderNode, true) ||
                !orderNode.activeInHierarchy ||
                orderNode.opacity <= 0 ||
                !order ||
                GuideTriggerSlothOrderAvatarIDs.indexOf(Number(order['avatar'])) < 0 ||
                Number(order['avatar']) !== orderNode.__orderAvatar ||
                orderNode.__orderAvatarReady
            ) {
                return false;
            }
            const sprite = orderNode.getChildByName('Sprite');
            const avatar = sprite?.children[0] as GameCreateRuntimeNode | undefined;
            return (
                !!avatar &&
                cc.isValid(avatar, true) &&
                avatar.children.length > 0 &&
                !avatar.__orderAppearPending &&
                !avatar.__orderAppearTimelinePlaying &&
                !avatar.__orderCompleteAvatarAnimationPlaying &&
                getOrderViewportChildActive(sprite) &&
                ['table', 'iconGroup'].every(name => {
                    const node = sprite.getChildByName(name);
                    return (
                        !!node &&
                        cc.isValid(node, true) &&
                        getOrderViewportChildActive(node) &&
                        Math.abs(node.scaleX - 1) <= 0.001 &&
                        Math.abs(node.scaleY - 1) <= 0.001
                    );
                })
            );
        });
    }

    private hasFirstOrderFireReward() {
        const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
        const firstOrder = orderGroup?.children.find(
            node => cc.isValid(node) && Number((node as GameCreateRuntimeNode).__orderGuid || 0) > 0,
        );
        const rewardFire = firstOrder?.getChildByName('rewardNode')?.getChildByName('rewardFire');
        if (!rewardFire || !cc.isValid(rewardFire) || !rewardFire.active) {
            return false;
        }
        return rewardFire.children.some(node => cc.isValid(node) && node.active && /^icon[1-3]$/.test(node.name));
    }

    private buildBoardData(maps: mapData[] = this.gameModel.maps, useServerMasks = false) {
        const board: PieceJson[][] = [];
        const localMaskMap = this.getLocalBoardMaskMap(useServerMasks);
        this.gameModel.TbBoardData.forEach((v: TBBoard, i: number) => {
            const y = Number(v.pos.split('-')[0]);
            const x = Number(v.pos.split('-')[1]);
            if (!board[y]) {
                board[y] = [];
            }

            const tbData = maps.find(vv => vv['guid'] === i);
            const mask = localMaskMap.get(i) || 0;
            if (!tbData) {
                board[y][x] = {
                    mask, //0:没有遮罩 ，1：半遮罩 ， 2：完全遮罩
                    item: 0,
                    guid: 0,
                    end_time: 0,
                    gitemid: 0,
                    num: 0,
                    state: 0,
                    type: 0,
                };
            } else {
                board[y][x] = {
                    mask, //0:没有遮罩 ，1：半遮罩 ， 2：完全遮罩
                    item: Number(tbData['id']),
                    guid: tbData['guid'],
                    end_time: Number(tbData['end_time']) || 0,
                    gitemid: tbData['gitemid'],
                    num: tbData['num'],
                    state: tbData['state'],
                    type: Number(tbData['type'] ?? ChessType.Common),
                };
            }
        });

        return board;
    }

    private getLocalBoardMaskMap(useServerMasks = false) {
        const localMaskMap = new Map<number, number>();
        this.gameModel.playerManager.grids.forEach(grid => {
            localMaskMap.set(grid.guid, grid.mask);
        });
        if (useServerMasks) {
            return localMaskMap;
        }
        const currentBoard = this.gameModel.getBoard();
        this.gameModel.TbBoardData.forEach((boardData, guid) => {
            const y = Number(boardData.pos.split('-')[0]);
            const x = Number(boardData.pos.split('-')[1]);
            const cell = currentBoard[y]?.[x];
            if (!cell) {
                return;
            }
            const mask = Number(cell.mask || 0);
            if (mask === 0 || mask === 1 || mask === 2) {
                localMaskMap.set(guid, mask);
            }
        });
        return localMaskMap;
    }

    private syncLocalBoardMask(x: number, y: number, mask: number) {
        let boardGuid: number | undefined;
        this.gameModel.TbBoardData.forEach((boardData, guid) => {
            if (boardGuid === undefined && boardData.pos === `${y}-${x}`) {
                boardGuid = guid;
            }
        });
        if (boardGuid === undefined) {
            return;
        }

        const grids = this.gameModel.playerManager.grids;
        const gridIndex = grids.findIndex(grid => grid.guid === boardGuid);
        if (mask === 1 || mask === 2) {
            if (gridIndex >= 0) {
                grids[gridIndex].mask = mask;
            } else {
                grids.push({ guid: boardGuid, mask });
            }
            return;
        }
        if (gridIndex >= 0) {
            grids.splice(gridIndex, 1);
        }
    }

    setBoard(useServerMasks = false) {
        const refreshEnterInfo = !this.gameModel.boardRecovering && !this.socketReconnectRefreshState;
        this.clearSlothOrderGuideMenuState();
        this.gameModel.playerManager.clearBoardGitemTimestamps();
        this.getComponent(PieceCreate)?.clearPendingMoveRequests();
        this.gameModel.setOrderData([], true);
        this.resetOrderRuntimeForBoardInit();
        this.initialOrderUiLoaded = false;
        this.pendingGuideAfterOrderAppear = 0;
        this.gameModel.setBoard(this.buildBoardData(this.gameModel.maps, useServerMasks));
        this.refillExpiredGeneratorCells();
        if (!this.openReadyResolved) {
            this.initialBoardReadyForOpen = false;
            this.initialPieceUiReadyForOpen = false;
            this.initialOrderReadyForOpen = false;
            this.markInitialBoardReadyForOpen();
        }

        // 3) 注册棋盘变化事件（由 TouchMove/PieceCreate 等触发）
        if (!this.gameChangeListenerAdded) {
            this.addUIEventListener(UIEventNameM.GAMECHANGE, this.gameChange, this);
            this.gameChangeListenerAdded = true;
        }

        // 4) 创建交互组件 & 生成棋盘 UI
        const boardCreateVersion = ++this.boardCreateVersion;
        this.boardUiReady = false;
        if (!this.touchMove) {
            this.touchMove = this.addComponent(TouchMove);
        }
        this.touchMove.init({
            gameModel: this.gameModel,
            gameCreateType: 'normal',
            refreshTaskMapAfterVisualRelease: coords => this.refreshReleasedBoardCells(coords),
            refreshTaskMapAfterMerge: coords => this.refreshTaskMapByCoords(coords),
            predictMergeTaskBgVisible: options =>
                this.shouldShowTaskBgAfterPredictedMerge({
                    sourceX: options.sourceX,
                    sourceY: options.sourceY,
                    targetX: options.targetX,
                    targetY: options.targetY,
                    predictedItemId: options.resultItemId,
                }),
            predictTaskOkVisible: itemId => this.gameModel.getOrderNeedItemIds().has(Number(itemId || 0)),
            refreshBubbleBreathAfterClick: (x, y) => this.refreshBubbleBreathAt(x, y),
            setGeneratorEffectsSuppressed: suppressed => this.setGeneratorEffectsSuppressed(suppressed),
        });
        this.gameModel.gameChangeArr = new Map();
        this.gameCreate(boardCreateVersion, () => {
            if (!cc.isValid(this.node) || boardCreateVersion !== this.boardCreateVersion) {
                return;
            }
            this.boardUiReady = true;
            this.setBoardRequestLoading(this.boardRefreshLoadingOwner, false);
            this.markSocketReconnectBoardReady();
            this.markGuideRequestRecoveryBoardReady();
            if (this.rememberBubbleGuideTrigger(0, 0, 'entry') && this.entryTaskDetailFlowState.handled) {
                this.schedulePendingBubbleGuideTrigger();
            }
            if (this.rememberIceGuideTrigger(0, 0, 'entry') && this.entryTaskDetailFlowState.handled) {
                this.schedulePendingIceGuideTrigger();
            }
            if (
                this.rememberGeneratorDetailGuideTrigger({ source: 'entry' }) &&
                this.entryTaskDetailFlowState.handled
            ) {
                this.schedulePendingGeneratorDetailGuideTrigger();
            }
            if (this.hasPendingOrderRefresh()) {
                this.scheduleLoadOrder();
            }
            if (this.factoryRefreshPending) this.onFactoryOpenChanged();
            else this.refreshFactoryEntry();
            this.onWarehouseShow();
            this.processAutoBuildQueue();
            if (refreshEnterInfo) this.gameModel?.netEnterInfo();
        });

        // 5) 拉取仓库 & 订单数据
    }

    private refreshEnterInfo() {
        this.gameModel?.netEnterInfo();
    }

    private onSocketReconnected(): void {
        // 隐藏棋盘的定时回调已暂停，恢复显示后再等待棋盘和订单刷新完成。
        if (!this.node.activeInHierarchy) {
            this.socketReconnectRefreshPending = true;
            return;
        }
        this.socketReconnectRefreshPending = false;
        this.beginSocketReconnectRefresh();
    }

    levelChanged(_data: { oldLevel: number; newLevel: number }) {
        const level = this.gameModel.playerManager.level;
        this.getChildByUrl('top/avatar/lvNum').getComponent(cc.Label).string = level.toString();
        this.getChildByUrl('top/avatar/lv/loading').getComponent(cc.Sprite).fillRange = UIUtil.getAvatarLevelFillRange(
            level,
            this.taskDataModel?.curLineTask?.task_id,
        );
        const levelData = this.gameModel.TbLevel.get(level);
        this.getChildByUrl('topRight/shop').active = levelData?.lock?.includes(LevelLock.shop) || false;
        this.refreshSpeedButtonVisible();
        this.scheduleNextEntryGuideTrigger();
    }

    private refreshFactoryMasks(): void {
        const changed = this.gameModel.unlockFactoryMaterials();
        if (!changed.length) return;
        for (const { x, y } of changed) {
            const top = this.getBoardTopCellNode(y, x);
            this.setRandomMaskVisible(top, false);
            this.setMaskHalfVisible(top, false);
            this.destroyUnlockedCellMasks(top);
            this.setBoardItemIconVisibleByMask(this.getBoardItemIconNode(y, x), 0);
        }
        this.refreshTaskMapByCoords(changed);
    }

    private onFactoryOpenChanged(): void {
        // 棋盘分帧创建，通知可能在前几排已绘制、后几排尚未创建时到达。
        this.factoryRefreshPending = !this.boardUiReady;
        if (this.factoryRefreshPending) return;
        this.refreshFactoryMasks();
        this.refreshFactoryEntry();
        this.touchMove?.scheduleNearestMergeHint();
        if (this.gameModel.factoryOpen) this.scheduleNextEntryGuideTrigger();
    }

    private refreshFactoryEntry(mergeSourceId?: number): void {
        if (mergeSourceId && this.gameModel.isFactoryItemPending(mergeSourceId)) return;
        const dot = this.getChildByUrl('bottom/warehouse/redDot');
        if (!dot) return;
        const groups = ServiceLocator.get<IJsonService>(ServiceName.Json).getFactorySeries();
        const visible = groups.some(group => this.gameModel.hasMergeableFactoryItem(group));
        if (dot.active !== visible) dot.active = visible;
    }

    private onFactoryMerged(result: FactoryMergeResult): void {
        if (!result.rewards.length) return;
        const bag = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag');
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards: result.rewards,
            flyTargets: [{ itemId: result.targetId, destNodes: [bag] }],
            callback: UIEventName.UIGame_setBag,
        });
    }

    setBag(data?: { bagNum: number; bagId: number }) {
        if (data) {
            this.gameModel.setBagNum(data.bagNum);
            this.gameModel.setBagId(data.bagId);
        }
        // 终点奖励先由 StatePatch 落地。飞行结束只重画最新值。
        if (this.gameModel.factoryRewardPending) return;
        const bagNum = this.gameModel.bagNum;
        const bagId = this.gameModel.bagId;
        const cardNum = this.gameModel.playerManager.cardNum;
        const cardId = this.gameModel.playerManager.cardId;
        if ((bagNum > 0 && bagId !== 0) || (cardNum > 0 && cardId !== 0)) {
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag').active = true;
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/NumBg/num').getComponent(cc.Label).string = (
                bagNum + cardNum
            ).toString();
            const atlas = this.getItemAtlas(this.gameModel.TbItem.get(cardId || bagId)?.document);
            if (atlas) {
                this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/icon').getComponent(cc.Sprite).spriteFrame =
                    atlas.getSpriteFrame(`${cardId || bagId}`);
            }
        } else {
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag').active = false;
            UIUtil.stopRedJumpAnimation(this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/NumBg'));
        }
        this.leftGroupVisible = this.refreshOrderContentLeftGroupActive();
        this.scheduleNextEntryGuideTrigger();
    }

    private triggerReadyAutoGenerators(): void {
        this.gameModel.getBoard().forEach((row, y) => {
            row?.forEach((cell, x) => {
                if (this.isCommonTimerPieceType(cell.type) && this.canBuildAutoFromCell(x, y)) {
                    this.buildAuto(cell.gitemid);
                }
            });
        });
    }

    buildAuto(gitemid: number) {
        const normalizedGitemid = Number(gitemid || 0);
        if (!normalizedGitemid) {
            return false;
        }
        const queueState = this.autoBuildQueueState;
        if (queueState.activeGitemid === normalizedGitemid || queueState.pendingGitemids.includes(normalizedGitemid)) {
            return true;
        }

        queueState.pendingGitemids.push(normalizedGitemid);
        this.processAutoBuildQueue();
        return true;
    }

    private processAutoBuildQueue() {
        if (this.gameModel.boardRecovering) {
            return;
        }
        const queueState = this.autoBuildQueueState;
        if (!this.boardUiReady || queueState.activeGitemid) {
            return;
        }

        while (queueState.pendingGitemids.length > 0) {
            const gitemid = Number(queueState.pendingGitemids.shift() || 0);
            const item = this.gameModel.maps.find((v: mapData) => Number(v['gitemid'] || 0) === gitemid);
            if (!item) {
                continue;
            }

            const board = this.gameModel.getBoard();
            const source = Number(item['guid'] || 0);
            const pos = this.gameModel.TbBoardData.get(source)?.pos.split('-');
            const x = Number(pos?.[1]);
            const y = Number(pos?.[0]);
            if (!Number.isFinite(x) || !Number.isFinite(y) || this.isPendingOrderBoardCell(x, y)) {
                continue;
            }
            const findItem = GameUtil.finddirectionsEmpty({
                startX: x,
                startY: y,
                board,
                num: item['num'],
                skipEmptyPos: (targetX, targetY) => this.isPendingOrderBoardCell(targetX, targetY),
            });
            const dest: number[] = [];
            findItem.forEach(v => {
                this.gameModel.TbBoardData.forEach((vv, guid) => {
                    if (vv.pos === `${v.y}-${v.x}`) {
                        dest.push(guid);
                    }
                });
            });
            if (dest.length === 0) {
                continue;
            }

            queueState.activeGitemid = gitemid;
            this.gameModel.buildAutoId = gitemid;
            this.gameModel.buildAutoSourcePos = { x, y };
            HttpManager.Instance.request<successResponse, buildAutoRequest>(
                {
                    msgId: NetRequestCode.buildauto,
                    param: { 'id': Number(item['id']), 'source': source, 'dest': dest.toString() },
                },
                data => {
                    if (queueState.activeGitemid !== gitemid) {
                        return;
                    }
                    this._onBuildAutoSuccess(data, gitemid, { x, y });
                    this.finishAutoBuildRequest(gitemid);
                },
                response => {
                    if (queueState.activeGitemid !== gitemid) {
                        return;
                    }
                    this.resetAutoBuildQueue();
                    this._httpFailed(response);
                },
            );
            return;
        }
    }

    private finishAutoBuildRequest(gitemid: number) {
        if (this.autoBuildQueueState.activeGitemid !== gitemid) {
            return;
        }
        this.autoBuildQueueState.activeGitemid = 0;
        this.gameModel.buildAutoId = 0;
        this.gameModel.buildAutoSourcePos = undefined;
        this.processAutoBuildQueue();
    }

    private resetAutoBuildQueue() {
        this.autoBuildQueueState.activeGitemid = 0;
        this.autoBuildQueueState.pendingGitemids.length = 0;
        this.gameModel.buildAutoId = 0;
        this.gameModel.buildAutoSourcePos = undefined;
    }

    _onBuildAutoSuccess(data: successResponse, sourceGitemid: number, sourcePos: { x: number; y: number }) {
        if (this.gameModel.boardRecovering) {
            return;
        }
        const addList: PieceJsonPos[] = [];
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        this.playLuckyGeneratorResultSound(showMaps);
        if (showMaps.length > 0) {
            showMaps.forEach((v: mapData) => {
                const itemData: TBItem | undefined = this.gameModel.TbItem.get(v['id']);
                const x = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? 0);
                const y = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? 0);
                if (itemData?.cate !== ItemCate.Prop) {
                    this.touchMove.queueBuildTransitionFromCell({
                        sourceX: sourcePos.x,
                        sourceY: sourcePos.y,
                        targetX: x,
                        targetY: y,
                        finishCallback: () => this.scheduleChangeTaskMap([{ x, y }]),
                        options: {
                            generatorPieceFlight: true,
                            taskOkVisible: this.gameModel.getOrderNeedItemIds().has(Number(v['id'] || 0)),
                        },
                    });
                    addList.push({
                        y,
                        x,
                        item: v['id'],
                        mask: this.gameModel.getBoard()[y]?.[x]?.mask ?? 0,
                        guid: v['guid'],
                        gitemid: v['gitemid'],
                        num: v['num'],
                        state: v['state'],
                        end_time: v['end_time'],
                        type: v['type'],
                    });
                }
            });
        }
        if (addList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, { data: addList, cate: PieceActionType.Create });
        }
        const maps = this.gameModel.maps;
        const changeItem = maps?.find(v => Number(v['gitemid'] || 0) === sourceGitemid);
        const xPos = Number(this.gameModel.TbBoardData.get(changeItem?.['guid'] ?? 0)?.pos.split('-')[1] ?? 0);
        const yPos = Number(this.gameModel.TbBoardData.get(changeItem?.['guid'] ?? 0)?.pos.split('-')[0] ?? 0);
        if (changeItem) {
            let newj;
            if (changeItem['guid'] !== 0) {
                newj = {
                    y: yPos,
                    x: xPos,
                    item: changeItem['id'],
                    mask: 0,
                    guid: changeItem['guid'],
                    gitemid: changeItem['gitemid'],
                    num: changeItem['num'],
                    state: changeItem['state'],
                    end_time: changeItem['end_time'],
                    type: changeItem['type'],
                };
                const dataPrivate = { newj, oldj: null, newX: xPos, newY: yPos, cate: PieceActionType.Create };
                //this.pieceCreate.privateEmit(dataPrivate, false);
                this.emitUI(UIEventName.PieceCreate_privateEmit, { dataPrivate, auto: false });
            } else {
                const dataXY = {
                    newX: xPos,
                    newY: yPos,
                };
                const currPos = this.gameModel.getCurrGamePos();
                if (currPos[0] === dataXY.newX && currPos[1] === dataXY.newY) {
                    this.emitUI(UIEventName.UIGame_revokeSelect, false);
                    this.emitUI(UIEventName.UIGame_setBottomDetail);
                }
                //this.pieceCreate.pieveDel(dataXY);
                this.emitUI(UIEventName.PieceCreate_pieveDel, dataXY);
            }
        }
    }

    _setCoin(data?: { type: string; item_id: number }) {
        const coin = this.gameModel.playerManager.getItemNum(Items.Coin);
        const oldCoin = this.gameModel.oldCoinNum;
        const num = coin - oldCoin;
        const heatfireTimes = this.gameModel.heatfireTimes;
        const heatfireCount = this.gameModel.heatfireCount;
        const TBGlobalD = this.gameModel.TbGlobal?.delivery_point || 1;
        const itemData = data ? this.gameModel.TbItem.get(data.item_id) : undefined;
        const canAddFire = !data || data.type !== 'sell' || itemData?.cate === ItemCate.SynthesisProp;
        const isShowLineTask = this.taskDataModel.isShowLineTask();
        this.setLineTask(isShowLineTask);
        if (data && heatfireTimes > 0 && num > 0 && TBGlobalD && canAddFire) {
            this.gameModel.setHeatfireCount(heatfireCount + num * TBGlobalD);
            this.setFire(this.isOrderCompletionPresentationActive());
        }

        if (coin !== this.gameModel.oldCoinNum) {
            this.gameModel.oldCoinNum = coin;
        }
        //任务埋点 收集金币
        if (data && num > 0 && canAddFire) {
            this.updateTaskInfoCountByCate(Tasks.task2, num);
        }
    }
    _setGem(_type?: string) {
        const coin = this.gameModel.playerManager.getItemNum(Items.Gem);
        const oldCoin = this.gameModel.oldGemNum;
        const num = oldCoin - coin;
        //任务埋点 花费x个宝石
        if (num > 0) {
            this.updateTaskInfoCountByCate(Tasks.task5, num);
        }
        if (coin !== this.gameModel.oldGemNum) {
            this.gameModel.oldGemNum = coin;
        }
    }
    _setDepositNum() {
        //任务埋点 花费x个宝石
        this.updateTaskInfoCountByCate(Tasks.task7, 1);
    }

    private formatRollingInteger(value: number) {
        return Math.round(value).toString();
    }

    private setRollingItemLabel(path: string, targetValue: number, formatter?: (value: number) => string) {
        const labelNode = this.getChildByUrl(path);
        const label = labelNode?.getComponent(cc.Label);
        if (!label || !cc.isValid(labelNode)) {
            return;
        }

        const formatValue = formatter || this.formatRollingInteger.bind(this);
        const target = Number(targetValue) || 0;
        let state = this.itemNumberRollStates[path];
        if (!state) {
            state = { value: target, target };
            this.itemNumberRollStates[path] = state;
            label.string = formatValue(target);
            return;
        }

        if (state.callback) {
            this.unschedule(state.callback);
            state.callback = undefined;
        }

        if (state.target === target && Math.round(state.value) === Math.round(target)) {
            state.value = target;
            label.string = formatValue(target);
            return;
        }

        const start = state.value;
        const change = target - start;
        let elapsed = 0;
        state.target = target;

        // 数值变化时用逐帧插值刷新 label，避免资源数量瞬间跳变。
        const updateLabel = (dt: number) => {
            if (!cc.isValid(this.node) || !cc.isValid(labelNode)) {
                this.unschedule(updateLabel);
                state.callback = undefined;
                return;
            }

            elapsed += dt;
            const ratio = Math.min(elapsed / this.itemNumberRollDuration, 1);
            state.value = start + change * ratio;
            label.string = formatValue(state.value);
            if (ratio >= 1) {
                state.value = target;
                label.string = formatValue(target);
                this.unschedule(updateLabel);
                state.callback = undefined;
            }
        };

        state.callback = updateLabel;
        this.schedule(updateLabel, 0);
    }

    private setImmediateItemLabel(path: string, value: number, formatter?: (value: number) => string) {
        const labelNode = this.getChildByUrl(path);
        const label = labelNode?.getComponent(cc.Label);
        if (!label || !cc.isValid(labelNode)) {
            return;
        }

        const state = this.itemNumberRollStates[path];
        if (state?.callback) {
            this.unschedule(state.callback);
        }
        const target = Number(value) || 0;
        this.itemNumberRollStates[path] = { value: target, target };
        label.string = (formatter || this.formatRollingInteger.bind(this))(target);
    }

    private schedulePushedItemsRefresh(): void {
        this.unschedule(this.refreshPushedItemsIfNeeded);
        this.scheduleOnce(this.refreshPushedItemsIfNeeded, 1.5);
    }

    private refreshPushedItemsIfNeeded(): void {
        const player = this.gameModel.playerManager;
        // 比较原始数值目标，避免“万”格式舍入或正在滚动的数字导致重复刷新。
        const resources: { path: string; value: number }[] = [
            { path: 'top/itemNumDown/Bg/num', value: player.getItemNum(Items.Power) },
            { path: 'top/itemNum/Bg/num', value: player.getItemNum(Items.Power) },
            { path: 'top/itemNum2/Bg/num', value: player.getItemNum(Items.Coin) },
            { path: 'top/itemNum3/Bg/num', value: player.getItemNum(Items.Gem) },
        ];
        if (resources.some(resource => this.itemNumberRollStates[resource.path]?.target !== resource.value)) {
            this.setItems();
        }
    }

    /** 刷新顶部资源数量与倍速按钮状态 */
    setItems(rolling = true) {
        const power = this.gameModel.playerManager.getItemNum(Items.Power);
        const maxPower: number | null = this.gameModel.TbGlobal?.on_hook_max_energy ?? 100;
        const isPowerRecovering = power < maxPower;
        const powerTimerId = this.gameModel.playerManager.getItemTimerId(Items.Power);
        if (power >= maxPower) {
            this.gameModel.playerManager.clearIdTimestamp([powerTimerId]);
        } else if (isPowerRecovering && !this.gameModel.powerLock) {
            this.powerHttp();
        }

        this.getChildByUrl('top/itemNum').active = !isPowerRecovering;
        this.getChildByUrl('top/itemNumDown').active = isPowerRecovering;
        const setItemLabel = rolling ? this.setRollingItemLabel.bind(this) : this.setImmediateItemLabel.bind(this);
        setItemLabel('top/itemNumDown/Bg/num', power, value => util.formatToWan(Math.round(value)));
        setItemLabel('top/itemNum/Bg/num', power, value => util.formatToWan(Math.round(value)));
        setItemLabel('top/itemNum2/Bg/num', this.gameModel.playerManager.getItemNum(Items.Coin), value =>
            util.formatToWan(Math.round(value)),
        );
        setItemLabel('top/itemNum3/Bg/num', this.gameModel.playerManager.getItemNum(Items.Gem), value =>
            util.formatToWan(Math.round(value)),
        );
        const time = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
        this.gameModel.playerManager.time = time;
        const timeNode = this.getChildByUrl(`topRight/time/${time}`);
        if (timeNode) {
            timeNode.active = true;
        }
        this.refreshSpeedButtonVisible();
    }

    /** 只有解锁了非 1 倍速档位后，才显示顶部倍速入口。 */
    private refreshSpeedButtonVisible() {
        const speedNode = this.getChildByUrl('topRight/time');
        if (!speedNode || !cc.isValid(speedNode)) {
            return;
        }

        const playerLevel = this.gameModel.playerManager.level;
        let hasUnlockedOtherSpeed = false;
        this.gameModel.TbSpeed.forEach(rule => {
            if (rule.id !== 1 && playerLevel >= rule.level) {
                hasUnlockedOtherSpeed = true;
            }
        });
        speedNode.active = hasUnlockedOtherSpeed;
    }

    _setPower(): void {
        this.tryShowEnterSpeed();
    }

    private checkEnterSpeedOnEntry(): void {
        if (this.hasCheckedEnterSpeedTipThisEntry) {
            return;
        }
        this.hasCheckedEnterSpeedTipThisEntry = true;
        this.tryShowEnterSpeed();
    }

    private tryShowEnterSpeed(): void {
        if (this.hasShownEnterSpeedEffectThisEntry || !this.canEnterEightSpeed()) {
            return;
        }
        if (this.pendingEnterSpeedEffect || this.pendingEnterSpeedDetail || this.pendingEnterSpeedTip) {
            return;
        }
        const superTimes = Number(this.gameModel.superTimes);
        if (superTimes === GameCreate.SuperTimesGuidePending) {
            this.showEnterSpeedDetail();
        } else if (superTimes === GameCreate.SuperTimesGuideCompleted) {
            this.showEnterSpeedTip();
        }
    }

    private canEnterEightSpeed() {
        const power = this.gameModel.playerManager.getItemNum(Items.Power);
        const power_max_speed = this.gameModel.TbGlobal?.power_max_speed ?? 300;
        const nextRule = this.gameModel.TbSpeed.get(8);
        const mylevel = this.gameModel.playerManager.level;
        const currentSpeed = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
        return currentSpeed !== 8 && power >= power_max_speed && !!nextRule && mylevel >= nextRule.level;
    }

    /** 体力接口 `PlayerManager.time` 档位（见 `GameNextTimes`） */
    powerHttp() {
        this.gameModel.netHeartbeat();
    }
    //体力倒计时回调
    private powerTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const powerTimerId = this.gameModel.playerManager.getItemTimerId(Items.Power);
        timestampIds.slice().forEach((element: string) => {
            if (element === powerTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('top/itemNumDown/Bg/downNum').getComponent(cc.Label).string = util.formatTime(
                    time,
                    false,
                );
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([powerTimerId]);
                    this.powerHttp();
                }
            }
        });
    }

    private showEnterSpeedDetail() {
        if (this.pendingEnterSpeedDetail) {
            return;
        }
        this.pendingEnterSpeedDetail = true;
        this.startWaitingEnterSpeedDetail();
    }

    private showEnterSpeedTip(): void {
        if (this.pendingEnterSpeedTip || this.hasShownEnterSpeedEffectThisEntry) {
            return;
        }
        this.pendingEnterSpeedTip = true;
        this.startWaitingEnterSpeedDetail();
    }

    private tryShowEnterSpeedDetail(): void {
        if (!this.pendingEnterSpeedDetail && !this.pendingEnterSpeedTip) {
            this.stopWaitingEnterSpeedDetail();
            return;
        }
        if (this.hasShownEnterSpeedEffectThisEntry || !this.canEnterEightSpeed()) {
            this.pendingEnterSpeedDetail = false;
            this.pendingEnterSpeedTip = false;
            this.stopWaitingEnterSpeedDetail();
            return;
        }
        const superTimes = Number(this.gameModel.superTimes);
        if (this.pendingEnterSpeedDetail && superTimes !== GameCreate.SuperTimesGuidePending) {
            this.pendingEnterSpeedDetail = false;
        }
        if (this.pendingEnterSpeedTip && superTimes !== GameCreate.SuperTimesGuideCompleted) {
            this.pendingEnterSpeedTip = false;
        }
        if (!this.pendingEnterSpeedDetail && !this.pendingEnterSpeedTip) {
            this.stopWaitingEnterSpeedDetail();
            return;
        }
        if (!UIUtil.isOnlyUIView(UIName.UIGame)) {
            this.startWaitingEnterSpeedDetail();
            return;
        }

        this.stopWaitingEnterSpeedDetail();
        if (this.pendingEnterSpeedTip) {
            this.pendingEnterSpeedTip = false;
            this.hasShownEnterSpeedEffectThisEntry = true;
            this.playEnterSpeedEffect(() => this.showEnterSpeedTimeTip());
            return;
        }
        this.emitUI(UIControllerName.UISpeedDetail, {
            speed: 8,
            showClose: true,
            onClose: () => {
                this.pendingEnterSpeedDetail = false;
                this.requestEnterSpeedChange();
            },
        });
    }

    private startWaitingEnterSpeedDetail() {
        if (this.enterSpeedDetailPopupCheckCallback) {
            return;
        }
        this.enterSpeedDetailPopupCheckCallback = () => this.tryShowEnterSpeedDetail();
        this.schedule(this.enterSpeedDetailPopupCheckCallback, this.enterSpeedDetailPopupCheckInterval);
    }

    private stopWaitingEnterSpeedDetail() {
        if (!this.enterSpeedDetailPopupCheckCallback) {
            return;
        }
        this.unschedule(this.enterSpeedDetailPopupCheckCallback);
        this.enterSpeedDetailPopupCheckCallback = undefined;
    }

    private requestEnterSpeedChange(): void {
        if (this.pendingEnterSpeedEffect || this.hasShownEnterSpeedEffectThisEntry) {
            return;
        }
        this.pendingEnterSpeedEffect = true;
        this.gameModel?.netChangeTimes(8);
        if (Number(this.gameModel.superTimes) === GameCreate.SuperTimesGuidePending) {
            this.gameModel?.netDone(1);
        }
    }

    /** 切换倍速成功：更新 UI 并落到 `PlayerManager.time` */
    _onTimesSuccess(data: speedResponse) {
        const time = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
        const nextTime = this.getSafeSpeedLevel(data['level']);
        const oldTimeNode = this.getChildByUrl(`topRight/time/${time}`);
        const nextTimeNode = this.getChildByUrl(`topRight/time/${nextTime}`);
        if (oldTimeNode) {
            oldTimeNode.active = false;
        }
        if (nextTimeNode) {
            nextTimeNode.active = true;
        }
        this.gameModel.playerManager.setTime(nextTime);
        const shouldPlayEnterSpeedEffect =
            this.pendingEnterSpeedEffect && !this.hasShownEnterSpeedEffectThisEntry && nextTime === 8;
        this.pendingEnterSpeedEffect = false;
        if (nextTime === 8) {
            this.gameModel.setSuperTimes(GameCreate.SuperTimesGuideCompleted);
        }
        if (shouldPlayEnterSpeedEffect) {
            this.hasShownEnterSpeedEffectThisEntry = true;
            this.playEnterSpeedEffect();
        } else {
            this.playTimeSpeedEffect();
            this.emitUI(UIControllerName.UISpeedTip);
        }
        this.gameRefreshPower();
    }

    private showEnterSpeedTimeTip() {
        const tipNode = this.getChildByUrl('topRight/time/tip');
        if (!tipNode || !cc.isValid(tipNode)) {
            return;
        }
        this.unschedule(this.hideEnterSpeedTimeTipCallback);
        tipNode.active = true;
        this.scheduleOnce(this.hideEnterSpeedTimeTipCallback, this.enterSpeedTimeTipDuration);
    }

    private hideEnterSpeedTimeTip() {
        const tipNode = this.getChildByUrl('topRight/time/tip');
        if (tipNode && cc.isValid(tipNode)) {
            tipNode.active = false;
        }
    }

    setSpeedBack() {
        const time = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
        this.gameModel.playerManager.time = time;
        [1, 2, 4, 8].forEach(level => {
            const node = this.getChildByUrl(`topRight/time/${level}`);
            if (node) {
                node.active = false;
            }
        });
        const timeNode = this.getChildByUrl(`topRight/time/${time}`);
        if (timeNode) {
            timeNode.active = true;
        }
        this.playTimeSpeedEffect();
        this.gameRefreshPower();
    }

    onWarehouseShow() {
        if (this.boardUiReady) this.refreshFactoryMasks();
        this.gameModel.queryWarehouse();
    }

    private playWarehouseLeaveEffects(gitemids: number[]) {
        if (!Array.isArray(gitemids) || gitemids.length <= 0) {
            return;
        }

        const board = this.gameModel.getBoard();
        gitemids.forEach(value => {
            const gitemid = Number(value);
            if (!gitemid) {
                return;
            }
            board.some((row, y) => {
                if (!row) {
                    return false;
                }
                return row.some((cell, x) => {
                    if (Number(cell?.gitemid || 0) !== gitemid) {
                        return false;
                    }
                    GameBoardEffect.playWarehouseLeaveEffect(this, this.getBoardTopCellNode(y, x));
                    return true;
                });
            });
        });
    }

    /** 正式 top 格子始终保留在固定行列，拖拽只移动影子节点。 */
    private getBoardTopCellNode(y: number, x: number) {
        const topRoot = this.getChildByUrl('Root/Board/top');
        const group = GameBoardCellFactory.getRowGroup(topRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardTopEffectCellNode(y: number, x: number) {
        const topEffectRoot = this.getChildByUrl('Root/Board/topEffect');
        const group = GameBoardCellFactory.getRowGroup(topEffectRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardItemCellNode(y: number, x: number) {
        const itemRoot = this.getChildByUrl('Root/Board/items');
        if (!itemRoot || !cc.isValid(itemRoot)) {
            return undefined;
        }
        const group = GameBoardCellFactory.getRowGroup(itemRoot, y);
        if (!group || !cc.isValid(group)) {
            return undefined;
        }
        const itemCell = GameBoardCellFactory.getPieceCell(group, x);
        return itemCell && cc.isValid(itemCell) ? itemCell : undefined;
    }

    private getBoardItemIconNode(y: number, x: number) {
        return this.getBoardItemCellNode(y, x)?.children.find(
            v => v.name.includes('itemC') || v.name.includes('ItemC'),
        );
    }

    private getTopItemIconNode(topNode: cc.Node | undefined) {
        return topNode?.getChildByName('itemIcon') || undefined;
    }

    private resetTopItemIconTransform(topItemIcon?: cc.Node) {
        if (!topItemIcon || !cc.isValid(topItemIcon) || topItemIcon.name !== 'itemIcon') {
            return;
        }
        cc.Tween.stopAllByTarget(topItemIcon);
        topItemIcon.setPosition(0, 0);
        topItemIcon.setContentSize(0, 0);
        topItemIcon.setScale(1, 1);
        topItemIcon.opacity = 255;
        const breathNode = topItemIcon as BubbleBreathNode;
        breathNode.__bubbleBreathBaseScaleX = 1;
        breathNode.__bubbleBreathBaseScaleY = 1;
        breathNode.__bubbleBreathBaseY = 0;
    }

    private getBoardTopItemIconNode(y: number, x: number) {
        return this.getTopItemIconNode(this.getBoardTopCellNode(y, x));
    }

    private setBoardItemIconVisibleByMask(itemNode: cc.Node | undefined, mask: number, visibleWhenUnmasked = true) {
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }
        const maskValue = Number(mask || 0);
        itemNode.color = maskValue === 1 ? new cc.Color(150, 150, 150, 255) : new cc.Color(255, 255, 255, 255);
        itemNode.active = maskValue !== 2 && visibleWhenUnmasked;
    }

    private isPieceItemStateNode(childName: string) {
        return (
            [
                'ice',
                'bubble',
                'taskOK',
                'openBefore',
                'openOf',
                'time',
                'timeIce',
                'max',
                'power1',
                'power2',
                'power4',
                'power8',
            ].indexOf(childName) !== -1
        );
    }

    private getPieceStateNodeFromNodes(itemNode: cc.Node | undefined, topNode: cc.Node | undefined, childName: string) {
        const topItemIcon = this.getTopItemIconNode(topNode);
        return (
            topItemIcon?.getChildByName(childName) ||
            itemNode?.getChildByName(childName) ||
            topNode?.getChildByName(childName) ||
            undefined
        );
    }

    private isOpeningChestCell(cell: PieceJson | undefined, currentTime: number) {
        if (!cell || !cell.item) {
            return false;
        }
        const generator = this.gameModel.TbGeneratorData.get(Number(cell.item));
        if (generator?.type !== 4) {
            return false;
        }
        const maxNum = Number(generator.ttl_amount || 0);
        const isNormalPiece =
            cell.type === ChessType.Common || cell.type === ChessType.luck || cell.type === ChessType.superLuck;
        return isNormalPiece && Number(cell.num || 0) === maxNum && Number(cell.end_time || 0) > currentTime;
    }

    private refreshChestOpenBeforeVisibility(
        currentTime = this.gameModel.playerManager.getCurrentServerTime(),
        coords?: { x: number; y: number }[],
    ) {
        const board = this.gameModel.getBoard();
        if (!this.chestCells || !coords) {
            this.chestCells = [];
            board.forEach((row, y) =>
                row?.forEach((cell, x) => {
                    if (this.gameModel.TbGeneratorData.get(Number(cell?.item || 0))?.type === 4)
                        this.chestCells?.push({ x, y });
                }),
            );
        } else {
            let changed = false;
            coords.forEach(({ x, y }) => {
                const index = this.chestCells?.findIndex(coord => coord.x === x && coord.y === y) ?? -1;
                const isChest = this.gameModel.TbGeneratorData.get(Number(board[y]?.[x]?.item || 0))?.type === 4;
                if (index >= 0 || isChest) changed = true;
                if (index >= 0 && !isChest) this.chestCells?.splice(index, 1);
                else if (index < 0 && isChest) this.chestCells?.push({ x, y });
            });
            if (!changed) return;
        }
        const hasOpeningChest = this.chestCells.some(({ x, y }) => this.isOpeningChestCell(board[y]?.[x], currentTime));
        this.chestCells.forEach(({ x, y }) => {
            const cell = board[y]?.[x];
            const openBeforeNode = this.getPieceStateNodeFromNodes(
                this.getBoardItemIconNode(y, x),
                this.getBoardTopCellNode(y, x),
                'openBefore',
            );
            const visible = Number(cell?.num || 0) === 0 && !hasOpeningChest;
            if (openBeforeNode && openBeforeNode.active !== visible) openBeforeNode.active = visible;
        });
    }

    private forEachPiecePowerStateNode(
        itemNode: cc.Node | undefined,
        topNode: cc.Node | undefined,
        callback: (node: cc.Node, speed: number) => void,
    ) {
        [1, 2, 4, 8].forEach(speed => {
            const node = this.getPieceStateNodeFromNodes(itemNode, topNode, `power${speed}`);
            if (node && cc.isValid(node)) {
                callback(node, speed);
            }
        });
    }

    private hidePiecePowerStateNodes(itemNode?: cc.Node, topNode?: cc.Node) {
        this.forEachPiecePowerStateNode(itemNode, topNode, node => {
            node.active = false;
        });
    }

    private showPiecePowerStateNode(itemNode: cc.Node | undefined, topNode: cc.Node | undefined, speed: number) {
        const node = this.getPieceStateNodeFromNodes(itemNode, topNode, `power${speed}`);
        if (!node || !cc.isValid(node)) {
            return;
        }
        node.active = true;
        node.opacity = 255;
    }

    private isGeneratorReadyForClick(
        itemD: { type?: number } | undefined,
        cell: PiecePowerCellData | undefined,
        currentTime: number,
    ) {
        if (!itemD || itemD.type === 0 || itemD.type === 6 || itemD.type === 7 || Number(cell?.mask || 0) !== 0) {
            return false;
        }
        if (Number(cell?.num || 0) <= 0 || cell?.type === ChessType.bubble) {
            return false;
        }
        return itemD.type !== 4 || Number(cell?.end_time || 0) < currentTime;
    }

    private syncPiecePowerState(options: SyncPiecePowerStateOptions) {
        const { itemNode, topNode, itemD, cell, currentTime } = options;
        this.hidePiecePowerStateNodes(itemNode, topNode);
        if (!this.isGeneratorReadyForClick(itemD, cell, currentTime)) {
            return;
        }
        if (itemD?.type === 1 || itemD?.type === 3) {
            const powerSpeed = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
            this.showPiecePowerStateNode(itemNode, topNode, powerSpeed);
        }
        if (itemD?.type === 5) {
            this.showPiecePowerStateNode(itemNode, topNode, 1);
        }
    }

    /** 安全获取 top 格子的子节点；已迁到 ItemC 的状态节点优先从 ItemC 获取，拖拽占位期间保留旧 top 兜底。 */
    protected getBoardTopCellChild(y: number, x: number, childName: string) {
        const topNode = this.getBoardTopCellNode(y, x);
        if (this.isPieceItemStateNode(childName)) {
            return this.getPieceStateNodeFromNodes(this.getBoardItemIconNode(y, x), topNode, childName);
        }
        return topNode?.getChildByName(childName) || undefined;
    }

    private getBoardPieceStateNode(y: number, x: number, childName: string) {
        return this.getPieceStateNodeFromNodes(
            this.getBoardItemIconNode(y, x),
            this.getBoardTopCellNode(y, x),
            childName,
        );
    }

    private scheduleSandSuccessBoardEffects(center: { x: number; y: number }) {
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            SoundManager.Instance.PlaySound(SoundID.sandUse);
            GameBoardEffect.playSandSuccessBoardEffects(this, {
                center,
                board: this.gameModel.getBoard(),
                getTopNode: (y: number, x: number) => this.getBoardTopCellNode(y, x),
                getItemNode: (y: number, x: number) => this.getBoardItemIconNode(y, x),
            });
        }, 0);
    }

    private playBuildCdSuccessItemScale(y: number, x: number) {
        const itemNode = this.getBoardItemIconNode(y, x);
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }
        const topItemIcon = this.getBoardTopItemIconNode(y, x);
        this.resetTopItemIconTransform(topItemIcon);
        const nodes = [itemNode].filter(node => !!node && cc.isValid(node)) as cc.Node[];

        nodes.forEach(node => {
            cc.Tween.stopAllByTarget(node);
            node.setScale(0.2, 0.2);
            cc.tween(node)
                .to(0.12, { scaleX: 1.3, scaleY: 1.3 }, { easing: 'quadOut' })
                .to(0.1, { scaleX: 1, scaleY: 1 }, { easing: 'quadIn' })
                .call(() => {
                    if (cc.isValid(node)) {
                        node.setScale(1, 1);
                    }
                })
                .start();
        });
    }

    private playRevokeCreateTween(itemNode?: cc.Node) {
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }
        cc.Tween.stopAllByTarget(itemNode);
        itemNode.setScale(0.1, 0.1);
        cc.tween(itemNode)
            .to(0.2, { scaleX: 1.2, scaleY: 1.2 })
            .to(0.2, { scaleX: 1, scaleY: 1 })
            .call(() => {
                if (cc.isValid(itemNode)) {
                    itemNode.setScale(1, 1);
                }
            })
            .start();
    }

    private isLuckyCreatePiece(cate: number, type: number) {
        return cate === PieceActionType.Create && (type === ChessType.luck || type === ChessType.superLuck);
    }

    private playLuckyGeneratorResultSound(items?: mapData[]) {
        const hasLuckyResult = items?.some(item =>
            this.isLuckyCreatePiece(PieceActionType.Create, Number(item['type'] || 0)),
        );
        if (hasLuckyResult) {
            SoundManager.Instance.PlaySound(SoundID.superLucky);
        }
    }

    private playLuckyCreateRevealEffect(options: PlayLuckyCreateRevealOptions) {
        const { type, childNode, effectParent, bottomNode } = options;
        const topItemIcon = this.getTopItemIconNode(effectParent);
        if (!effectParent || !cc.isValid(effectParent)) {
            childNode.active = true;
            if (topItemIcon && cc.isValid(topItemIcon)) {
                topItemIcon.active = true;
            }
            GameBoardEffect.playLuckyPieceBottomEffect(this, bottomNode);
            return;
        }

        const runtimeChildNode = childNode as GameCreateRuntimeNode;
        const token = (runtimeChildNode.__luckyCreateRevealToken || 0) + 1;
        runtimeChildNode.__luckyCreateRevealToken = token;
        childNode.active = false;
        if (topItemIcon && cc.isValid(topItemIcon)) {
            topItemIcon.active = false;
        }
        let bottomEffectPlayed = false;
        const playBottomEffect = () => {
            if (bottomEffectPlayed || !cc.isValid(childNode) || runtimeChildNode.__luckyCreateRevealToken !== token) {
                return;
            }
            bottomEffectPlayed = true;
            GameBoardEffect.playLuckyPieceBottomEffect(this, bottomNode);
        };
        GameBoardEffect.playLuckyCreateRevealEffect({
            owner: this,
            parent: effectParent,
            type,
            canPlay: () => cc.isValid(childNode) && runtimeChildNode.__luckyCreateRevealToken === token,
            onFinished: () => {
                if (!cc.isValid(childNode) || runtimeChildNode.__luckyCreateRevealToken !== token) {
                    return;
                }
                playBottomEffect();
                childNode.active = true;
                if (topItemIcon && cc.isValid(topItemIcon)) {
                    topItemIcon.active = true;
                }
            },
            onBottomEffectStart: playBottomEffect,
        });
    }

    private playLuckyCreateRevealAt(x: number, y: number, type: number) {
        const node = this.getBoardItemCellNode(y, x);
        if (!node || !cc.isValid(node)) {
            return;
        }
        const childNode = node.children.find(v => v.name.includes('itemC') || v.name.includes('ItemC'));
        if (!childNode || !cc.isValid(childNode)) {
            return;
        }
        this.playLuckyCreateRevealEffect({
            type,
            childNode,
            effectParent: this.getBoardTopCellNode(y, x) || node,
            bottomNode: this.getBoardBottomCellNode(y, x),
        });
    }

    /** 停止气泡道具的呼吸动画，并把节点复位到初始缩放和位置。 */
    private stopBubbleBreath(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const breathNode = node as BubbleBreathNode;
        if (breathNode.__bubbleBreathTween) {
            breathNode.__bubbleBreathTween.stop();
            breathNode.__bubbleBreathTween = undefined;
        }
        (breathNode as BubbleBreathDriverNode).__bubbleBreathProgress = 0;
        if (node.name === 'itemIcon') {
            this.resetTopItemIconTransform(node);
            return;
        }
        node.setScale(breathNode.__bubbleBreathBaseScaleX ?? 1, breathNode.__bubbleBreathBaseScaleY ?? 1);
        node.y = breathNode.__bubbleBreathBaseY ?? node.y;
    }

    /** 用同一个驱动同步更新棋子与气泡，避免 itemC 的独立 Tween 被过渡动画单独停止。 */
    private playBubbleBreath(itemCell?: cc.Node, itemIcon?: cc.Node, bubbleNode?: cc.Node) {
        if (
            !itemCell ||
            !cc.isValid(itemCell, true) ||
            !itemIcon ||
            !cc.isValid(itemIcon, true) ||
            !bubbleNode ||
            !cc.isValid(bubbleNode, true)
        ) {
            return;
        }
        const animatedNodes = [itemIcon, bubbleNode] as BubbleBreathNode[];
        animatedNodes.forEach(node => {
            node.__bubbleBreathBaseScaleX = node.__bubbleBreathBaseScaleX ?? node.scaleX;
            node.__bubbleBreathBaseScaleY = node.__bubbleBreathBaseScaleY ?? node.scaleY;
            node.__bubbleBreathBaseY = node.__bubbleBreathBaseY ?? node.y;
        });

        const driverNode = itemCell as BubbleBreathDriverNode;
        driverNode.__bubbleBreathProgress = 0;
        const applyProgress = (progress: number) => {
            const scaleRatio = 1 + (this.bubbleBreathScale - 1) * progress;
            animatedNodes.forEach(node => {
                if (!cc.isValid(node)) {
                    return;
                }
                node.scaleX = (node.__bubbleBreathBaseScaleX ?? 1) * scaleRatio;
                node.scaleY = (node.__bubbleBreathBaseScaleY ?? 1) * scaleRatio;
                node.y = (node.__bubbleBreathBaseY ?? node.y) - this.bubbleBreathDownOffset * progress;
            });
        };
        const progressTween = (...data: [number, number, number, number]) => {
            const [start, end, _current, ratio] = data;
            const progress = start + (end - start) * ratio;
            applyProgress(progress);
            return progress;
        };
        applyProgress(0);
        const breathTween = cc.tween(driverNode).repeatForever(
            cc
                .tween()
                .to(
                    this.bubbleBreathHalfDuration,
                    { __bubbleBreathProgress: 1 },
                    {
                        easing: 'sineInOut',
                        progress: progressTween,
                    },
                )
                .to(
                    this.bubbleBreathHalfDuration,
                    { __bubbleBreathProgress: 0 },
                    {
                        easing: 'sineInOut',
                        progress: progressTween,
                    },
                ),
        );
        [itemCell, itemIcon, bubbleNode].forEach(
            node => ((node as BubbleBreathNode).__bubbleBreathTween = breathTween),
        );
        breathTween.tag(GameCreate.BubbleBreathTweenTag).start();
    }

    /** 仅气泡棋子参与浮动，格子复用时清理上一个棋子的动画。 */
    private syncBubbleBreathState(options: SyncBubbleBreathStateOptions) {
        const { itemNode, bubbleNode, cell, topItemIcon } = options;
        const itemIconNode = itemNode?.children.find(
            node => node.name.includes('itemC') || node.name.includes('ItemC'),
        );
        const isBubble = cell?.type === ChessType.bubble;
        const breathTween = (itemNode as BubbleBreathNode)?.__bubbleBreathTween;
        if (
            isBubble &&
            !GameBoardEffect.isEffectDisabled() &&
            itemNode &&
            cc.isValid(itemNode, true) &&
            itemNode.active &&
            itemIconNode &&
            cc.isValid(itemIconNode, true) &&
            itemIconNode.active &&
            bubbleNode &&
            cc.isValid(bubbleNode, true) &&
            bubbleNode.active &&
            breathTween &&
            (itemIconNode as BubbleBreathNode).__bubbleBreathTween === breathTween &&
            (bubbleNode as BubbleBreathNode).__bubbleBreathTween === breathTween &&
            !(topItemIcon as BubbleBreathNode)?.__bubbleBreathTween &&
            itemNode.getActionByTag(GameCreate.BubbleBreathTweenTag)
        ) {
            return;
        }
        this.stopBubbleBreath(itemNode);
        this.stopBubbleBreath(itemIconNode);
        this.stopBubbleBreath(topItemIcon);
        this.stopBubbleBreath(bubbleNode);
        if (!isBubble || GameBoardEffect.isEffectDisabled() || !itemNode?.active || !itemIconNode?.active) {
            return;
        }
        if (!bubbleNode?.active || !cc.isValid(bubbleNode, true)) return;
        this.setBubbleNodeSize(bubbleNode);
        this.playBubbleBreath(itemNode, itemIconNode, bubbleNode);
    }

    private refreshBubbleBreathAt(x: number, y: number) {
        const cell = this.gameModel.board[y]?.[x];
        if (!cell) {
            return;
        }
        const itemCell = this.getBoardItemCellNode(y, x);
        const topNode = this.getBoardTopCellNode(y, x);
        const bubbleNode = this.getPieceStateNodeFromNodes(this.getBoardItemIconNode(y, x), topNode, 'bubble');
        this.syncBubbleBreathState({
            itemNode: itemCell,
            bubbleNode,
            cell,
            topItemIcon: this.getTopItemIconNode(topNode),
        });
    }

    private setBubbleNodeSize(bubbleNode?: cc.Node) {
        if (!bubbleNode || !cc.isValid(bubbleNode)) {
            return;
        }

        bubbleNode.width = PieceWidth * 1.1;
        bubbleNode.height = PieceHigh * 1.1;
        bubbleNode.setScale(1, 1);
        bubbleNode.opacity = 255;
    }

    private setTimedRemovalInteractionLocked() {
        this.touchMove?.setBoardInteractionLocked(
            this.gameModel.boardRecovering || this.bubblePunctureAnimations.size > 0 || this.iceMeltAnimations.size > 0,
        );
    }

    private hideBubblePunctureFormalNodes(x: number, y: number) {
        const itemNode = this.getBoardItemIconNode(y, x);
        const bubbleNode = this.getBoardPieceStateNode(y, x, 'bubble');
        if (itemNode && cc.isValid(itemNode)) {
            cc.Tween.stopAllByTarget(itemNode);
            itemNode.opacity = 0;
        }
        if (bubbleNode && cc.isValid(bubbleNode)) {
            cc.Tween.stopAllByTarget(bubbleNode);
            bubbleNode.active = false;
        }
    }

    private tryFinishBubblePunctureEffect(state: BubblePunctureAnimationState) {
        if (
            !state.visualFinished ||
            !state.resultReady ||
            !state.resultRevealFinished ||
            this.bubblePunctureAnimations.get(state.sourceGitemid) !== state
        ) {
            return;
        }
        if (cc.isValid(state.root)) {
            state.root.children.forEach(node => cc.Tween.stopAllByTarget(node));
            cc.Tween.stopAllByTarget(state.root);
            state.root.destroy();
        }
        this.bubblePunctureAnimations.delete(state.sourceGitemid);
        this.refreshReleasedBoardCells([{ x: state.x, y: state.y }]);
        this.setTimedRemovalInteractionLocked();
    }

    private markBubblePunctureResultReady(sourceGitemid: number, resultMaps: mapData[] = []) {
        const state = this.bubblePunctureAnimations.get(sourceGitemid);
        if (!state) {
            return;
        }
        const result = resultMaps.find(item => Number(item['guid'] || 0) === state.sourceGuid);
        if (result && cc.isValid(state.resultPieceNode)) {
            const tbItem = this.gameModel.TbItem.get(Number(result['id'] || 0));
            const spriteFrame = tbItem
                ? this.getBoardItemSpriteFrame(Number(result['id'] || 0), tbItem.document)
                : null;
            const sprite = state.resultPieceNode.getComponent(cc.Sprite);
            if (!sprite || !spriteFrame) {
                state.resultRevealFinished = true;
            } else {
                sprite.spriteFrame = spriteFrame;
                this.playBubblePunctureResultReveal(state);
            }
        } else {
            state.resultRevealFinished = true;
        }
        state.resultReady = true;
        this.hideBubblePunctureFormalNodes(state.x, state.y);
        this.tryFinishBubblePunctureEffect(state);
    }

    private playBubblePunctureResultReveal(state: BubblePunctureAnimationState) {
        if (state.resultRevealStarted || !cc.isValid(state.resultPieceNode)) {
            return;
        }
        state.resultRevealStarted = true;
        const isPurchase = state.kind === 'purchase';
        const elapsed = (Date.now() - state.startedAt) / 1000;
        const revealDelay = Math.max(0, (isPurchase ? GameCreate.BubblePurchaseRevealStartTime : 0.16) - elapsed);
        cc.tween(state.resultPieceNode)
            .delay(revealDelay)
            .call(() => {
                if (!cc.isValid(state.resultPieceNode)) {
                    return;
                }
                if (isPurchase) {
                    if (cc.isValid(state.oldPieceNode)) {
                        state.oldPieceNode.active = false;
                    }
                    GameBoardEffect.playBubblePurchaseEffect(this, state.root.parent);
                }
                state.resultPieceNode.active = true;
                state.resultPieceNode.opacity = 255;
                state.resultPieceNode.setScale(isPurchase ? 0.8 : 0, isPurchase ? 0.8 : 0);
            })
            .to(
                isPurchase ? GameCreate.BubblePurchaseRevealDuration : 0.24,
                { scaleX: 1, scaleY: 1 },
                { easing: 'quadOut' },
            )
            .call(() => {
                state.resultRevealFinished = true;
                this.tryFinishBubblePunctureEffect(state);
            })
            .start();
    }

    private cancelBubblePunctureEffect(sourceGitemid: number) {
        const state = this.bubblePunctureAnimations.get(sourceGitemid);
        if (!state) {
            return;
        }
        if (cc.isValid(state.root)) {
            state.root.children.forEach(node => cc.Tween.stopAllByTarget(node));
            cc.Tween.stopAllByTarget(state.root);
            state.root.destroy();
        }
        this.bubblePunctureAnimations.delete(sourceGitemid);
        this.refreshReleasedBoardCells([{ x: state.x, y: state.y }]);
        this.setTimedRemovalInteractionLocked();
    }

    private cancelBubblePunctureEffectAt(x: number, y: number) {
        const state = Array.from(this.bubblePunctureAnimations.values()).find(
            animation => animation.x === x && animation.y === y,
        );
        if (state) {
            this.cancelBubblePunctureEffect(state.sourceGitemid);
        }
    }

    private finishBubblePunctureVisual(state: BubblePunctureAnimationState) {
        if (cc.isValid(state.root)) {
            state.root.children.forEach(node => cc.Tween.stopAllByTarget(node));
            cc.Tween.stopAllByTarget(state.root);
            state.root.active = false;
        }
        state.visualFinished = true;
        state.resultRevealStarted = true;
        state.resultRevealFinished = true;
        // 隐藏棋盘或关闭特效只结束表现；请求未完成时仍保留操作锁。
        this.tryFinishBubblePunctureEffect(state);
    }

    private finishBubblePunctureVisuals() {
        Array.from(this.bubblePunctureAnimations.values()).forEach(state => this.finishBubblePunctureVisual(state));
    }

    private clearBubblePunctureEffects() {
        this.bubblePunctureAnimations.forEach(state => {
            if (cc.isValid(state.root)) {
                state.root.children.forEach(node => cc.Tween.stopAllByTarget(node));
                cc.Tween.stopAllByTarget(state.root);
                state.root.destroy();
            }
        });
        this.bubblePunctureAnimations.clear();
        this.setTimedRemovalInteractionLocked();
    }

    private tryFinishIceMeltEffect(state: IceMeltAnimationState) {
        if (!state.visualFinished || !state.resultReady || this.iceMeltAnimations.get(state.sourceGitemid) !== state) {
            return;
        }
        this.iceMeltAnimations.delete(state.sourceGitemid);
        this.setTimedRemovalInteractionLocked();
        if (state.result) {
            this.emitTearResultPiece({
                result: state.result,
                userOperation: state.userOperation,
                playCreateRevealTween: false,
            });
        }
    }

    private markIceMeltResultReady(sourceGitemid: number, result?: mapData, userOperation: boolean = false) {
        const state = this.iceMeltAnimations.get(sourceGitemid);
        if (!state) {
            return false;
        }
        state.result = result;
        state.resultReady = true;
        state.userOperation = userOperation;
        this.tryFinishIceMeltEffect(state);
        return true;
    }

    private findIceMeltStateByGuid(sourceGuid: number) {
        return Array.from(this.iceMeltAnimations.values()).find(state => state.sourceGuid === sourceGuid);
    }

    private cancelIceMeltEffect(sourceGitemid: number) {
        const state = this.iceMeltAnimations.get(sourceGitemid);
        if (!state) {
            return;
        }
        this.iceMeltAnimations.delete(sourceGitemid);
        GameBoardEffect.stopIceMeltTopEffect(this.getBoardTopCellNode(state.y, state.x));
        this.setTimedRemovalInteractionLocked();
    }

    private clearIceMeltEffects() {
        const states = Array.from(this.iceMeltAnimations.values());
        this.iceMeltAnimations.clear();
        states.forEach(state => {
            GameBoardEffect.stopIceMeltTopEffect(this.getBoardTopCellNode(state.y, state.x));
        });
        this.setTimedRemovalInteractionLocked();
    }

    private playIceMeltEffect(options: PlayIceMeltEffectOptions) {
        const { x, y, sourceGitemid, sourceGuid } = options;
        if (!sourceGitemid) {
            return;
        }
        this.cancelIceMeltEffect(sourceGitemid);
        const state: IceMeltAnimationState = {
            sourceGuid,
            sourceGitemid,
            x,
            y,
            visualFinished: false,
            resultReady: false,
            userOperation: false,
        };
        this.iceMeltAnimations.set(sourceGitemid, state);
        this.setTimedRemovalInteractionLocked();

        const topNode = this.getBoardTopCellNode(y, x);
        const iceNode = this.getBoardPieceStateNode(y, x, 'ice');
        if (iceNode && cc.isValid(iceNode)) {
            iceNode.active = false;
        }
        GameBoardEffect.setIceIdleTopEffectActive(topNode, false);
        const isCurrent = () => this.iceMeltAnimations.get(sourceGitemid) === state;
        void GameBoardEffect.playIceMeltTopEffect({
            owner: this,
            topNode,
            onFinished: () => {
                if (this.iceMeltAnimations.get(sourceGitemid) !== state) {
                    return;
                }
                state.visualFinished = true;
                this.tryFinishIceMeltEffect(state);
            },
            canPlay: isCurrent,
        });
    }

    /** 气泡消失表现：戳破沿用原时间轴，购买使用独立的膨胀与购买特效时间轴。 */
    private playBubblePunctureEffect(options: PlayBubblePunctureEffectOptions) {
        const { x, y, sourceGitemid, sourceGuid, kind = 'puncture' } = options;
        const animationDelay = kind === 'puncture' ? GameCreate.BubblePunctureAnimationDelay : 0;
        const itemCell = this.getBoardItemCellNode(y, x);
        const itemNode = this.getBoardItemIconNode(y, x);
        const topItemIcon = this.getBoardTopItemIconNode(y, x);
        const bubbleNode = this.getBoardPieceStateNode(y, x, 'bubble');
        const effectCell = this.getBoardTopEffectCellNode(y, x);

        if (
            !sourceGitemid ||
            !itemNode ||
            !bubbleNode ||
            !effectCell ||
            !cc.isValid(itemNode) ||
            !cc.isValid(bubbleNode) ||
            !cc.isValid(effectCell)
        ) {
            return;
        }
        this.cancelBubblePunctureEffect(sourceGitemid);

        this.stopBubbleBreath(itemCell);
        this.stopBubbleBreath(itemNode);
        this.stopBubbleBreath(topItemIcon);
        this.stopBubbleBreath(bubbleNode);

        cc.Tween.stopAllByTarget(itemNode);
        itemNode.opacity = 255;
        itemNode.setScale(1, 1);
        this.setBubbleNodeSize(bubbleNode);

        const effectRoot = new cc.Node('bubblePunctureEffect');
        effectRoot.parent = effectCell;
        effectRoot.setPosition(0, 0);
        effectRoot.setContentSize(PieceWidth, PieceHigh);
        effectRoot.zIndex = LayerZIndex.BubblePunctureEffect;

        const oldPieceClone = cc.instantiate(itemNode);
        const pieceWorldPos = itemNode.convertToWorldSpaceAR(cc.Vec2.ZERO);
        oldPieceClone.parent = effectRoot;
        oldPieceClone.name = 'bubbleOldPiece';
        oldPieceClone.setPosition(effectRoot.convertToNodeSpaceAR(pieceWorldPos));
        oldPieceClone.children.forEach(node => (node.active = false));
        oldPieceClone.active = true;
        oldPieceClone.opacity = 255;
        oldPieceClone.setScale(1, 1);
        oldPieceClone.zIndex = LayerZIndex.BubblePuncturePiece;

        const resultPieceClone = cc.instantiate(oldPieceClone);
        resultPieceClone.parent = effectRoot;
        resultPieceClone.name = 'bubbleResultPiece';
        resultPieceClone.setContentSize(itemW, itemH);
        resultPieceClone.active = false;
        resultPieceClone.opacity = 255;
        resultPieceClone.setScale(0, 0);
        resultPieceClone.zIndex = LayerZIndex.BubblePuncturePieceTop;

        const bubbleClone = cc.instantiate(bubbleNode);
        const bubbleCenterOffset = cc.v2(
            (0.5 - bubbleNode.anchorX) * bubbleNode.width,
            (0.5 - bubbleNode.anchorY) * bubbleNode.height,
        );
        const bubbleCenterWorldPos = bubbleNode.convertToWorldSpaceAR(bubbleCenterOffset);
        bubbleClone.parent = effectRoot;
        bubbleClone.name = 'bubbleShell';
        bubbleClone.setAnchorPoint(0.5, 0.5);
        bubbleClone.setPosition(effectRoot.convertToNodeSpaceAR(bubbleCenterWorldPos));
        const saleNode = bubbleClone.getChildByName('sale');
        if (saleNode) {
            saleNode.active = false;
        }
        bubbleClone.active = true;
        bubbleClone.opacity = 255;
        bubbleClone.setScale(1, 1);
        bubbleClone.zIndex = LayerZIndex.BubblePunctureBubble;

        const state: BubblePunctureAnimationState = {
            kind,
            sourceGuid,
            sourceGitemid,
            x,
            y,
            root: effectRoot,
            oldPieceNode: oldPieceClone,
            resultPieceNode: resultPieceClone,
            startedAt: Date.now() + animationDelay * 1000,
            resultRevealStarted: false,
            resultRevealFinished: false,
            visualFinished: false,
            resultReady: false,
        };
        this.bubblePunctureAnimations.set(sourceGitemid, state);
        this.hideBubblePunctureFormalNodes(x, y);
        this.setTimedRemovalInteractionLocked();

        if (GameBoardEffect.isPrefabEffectDisabled() || !this.node.activeInHierarchy) {
            this.finishBubblePunctureVisual(state);
            return;
        }

        if (kind === 'purchase') {
            this.playBubblePunctureResultReveal(state);
            cc.tween(bubbleClone)
                .to(GameCreate.BubblePurchaseShellInflateDuration, { scaleX: 1.4, scaleY: 1.4 }, { easing: 'sineOut' })
                .to(
                    GameCreate.BubblePurchaseShellSettleDuration,
                    { scaleX: 1.25, scaleY: 1.25 },
                    { easing: 'sineInOut' },
                )
                .to(
                    GameCreate.BubblePurchaseShellExpandDuration,
                    { scaleX: 2, scaleY: 2, opacity: 0 },
                    { easing: 'sineOut' },
                )
                .call(() => {
                    if (cc.isValid(bubbleClone)) {
                        bubbleClone.active = false;
                    }
                })
                .start();

            cc.tween(effectRoot)
                .delay(GameCreate.BubblePurchaseRevealStartTime + GameCreate.BubblePurchaseRevealDuration)
                .call(() => {
                    if (this.bubblePunctureAnimations.get(sourceGitemid) !== state) {
                        return;
                    }
                    state.visualFinished = true;
                    this.tryFinishBubblePunctureEffect(state);
                })
                .start();
            return;
        }

        cc.tween(oldPieceClone)
            .delay(animationDelay)
            .to(0.16, { scaleX: 0, scaleY: 0, opacity: 0 }, { easing: 'quadIn' })
            .call(() => {
                if (cc.isValid(oldPieceClone)) {
                    oldPieceClone.active = false;
                }
            })
            .start();

        cc.tween(bubbleClone)
            .delay(animationDelay + 0.16)
            .to(0.12, { scaleX: 1.25, scaleY: 1.25 }, { easing: 'sineOut' })
            .to(0.43, { scaleX: 2, scaleY: 2, opacity: 0 }, { easing: 'sineOut' })
            .call(() => {
                if (cc.isValid(bubbleClone)) {
                    bubbleClone.active = false;
                }
            })
            .start();

        cc.tween(effectRoot)
            .delay(animationDelay + 0.71)
            .call(() => {
                if (this.bubblePunctureAnimations.get(sourceGitemid) !== state) {
                    return;
                }
                state.visualFinished = true;
                this.tryFinishBubblePunctureEffect(state);
            })
            .start();
    }

    private restoreBubblePunctureEffect(x: number, y: number) {
        const cell = this.gameModel.board[y]?.[x];
        if (!cell || cell.type !== ChessType.bubble) {
            return;
        }
        const itemCell = this.getBoardItemCellNode(y, x);
        const itemNode = this.getBoardItemIconNode(y, x);
        const topItemIcon = this.getBoardTopItemIconNode(y, x);
        const bubbleNode = this.getBoardPieceStateNode(y, x, 'bubble');

        [itemNode, topItemIcon].forEach(node => {
            if (!node || !cc.isValid(node)) {
                return;
            }
            cc.Tween.stopAllByTarget(node);
            if (node.name === 'itemIcon') {
                this.resetTopItemIconTransform(node);
                return;
            }
            node.width = itemW * 0.8;
            node.height = itemH * 0.8;
            node.opacity = 255;
            node.setScale(1, 1);
        });
        if (bubbleNode && cc.isValid(bubbleNode)) {
            cc.Tween.stopAllByTarget(bubbleNode);
            this.setBubbleNodeSize(bubbleNode);
            bubbleNode.active = true;
            bubbleNode.opacity = 255;
            bubbleNode.setScale(1, 1);
            this.setSaleBubbleNodeState(bubbleNode, cell.item);
        }
        this.syncBubbleBreathState({ itemNode: itemCell, bubbleNode, cell, topItemIcon });
    }

    private _onBuyFailedWithBubbleEffect(x: number, y: number, response: ErrorResponse) {
        this.cancelBubblePunctureEffectAt(x, y);
        this.restoreBubblePunctureEffect(x, y);
        this._httpFailed(response);
    }

    /** 正式 bottom 格子始终保留在固定行列，拖拽只调整显示状态。 */
    private getBoardBottomCellNode(y: number, x: number) {
        const bottomRoot = this.getChildByUrl('Root/Board/bottom');
        const group = GameBoardCellFactory.getRowGroup(bottomRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    /** 安全获取 bottom 格子的子节点。 */
    protected getBoardBottomCellChild(y: number, x: number, childName: string) {
        return this.getBoardBottomCellNode(y, x)?.getChildByName(childName) || undefined;
    }

    private getBoardMaskNode(topNode: cc.Node | undefined, name: string) {
        return topNode?.getChildByName(name) || undefined;
    }

    private destroyCellMaskNodes(topNode: cc.Node | undefined, names: readonly string[]) {
        if (!topNode || !cc.isValid(topNode, true)) {
            return false;
        }
        let destroyed = false;
        names.forEach(name => {
            const node = this.getBoardMaskNode(topNode, name);
            if (!node || !cc.isValid(node, true)) {
                return;
            }
            cc.Tween.stopAllByTarget(node);
            const runtimeNode = node as GameCreateRuntimeNode;
            runtimeNode.__fullMaskOpenToken = (runtimeNode.__fullMaskOpenToken || 0) + 1;
            node.active = false;
            node.removeFromParent();
            node.destroy();
            destroyed = true;
        });
        if (destroyed && topNode.parent) {
            const url = `Root/Board/top/${topNode.parent.name}/${topNode.name}`;
            if (this.getChildByUrl(url) === topNode) {
                UIUtil.refreshNodeCache(this, url);
            }
        }
        return destroyed;
    }

    /** 仅在格子已确认永久解锁后释放剩余遮罩，保留棋子状态与特效节点。 */
    private destroyUnlockedCellMasks(topNode: cc.Node | undefined) {
        return this.destroyCellMaskNodes(topNode, ['maskEmty', 'maskHalf', ...GameCreate.RandomMaskNodeNames]);
    }

    /** 普通合成只揭开相邻一层。工厂材料在这一层就能收取，不停留在半遮罩。 */
    private revealMergeNeighbor(x: number, y: number, unlockFactoryMaterials: boolean): boolean {
        const cell = this.gameModel.board[y]?.[x];
        if (!cell || (cell.mask !== 1 && cell.mask !== 2)) return false;
        const wasFull = cell.mask === 2;
        const unlock = unlockFactoryMaterials && this.gameModel.jsonService.isFactoryMaterial(cell.item);
        if (!wasFull && !unlock) return false;

        const mask = unlock ? 0 : 1;
        cell.mask = mask;
        this.syncLocalBoardMask(x, y, mask);
        const top = this.getBoardTopCellNode(y, x);
        const icon = this.getBoardItemIconNode(y, x);
        const gitemid = cell.gitemid;
        const reveal = (): void => {
            if (!cc.isValid(this.node, true)) return;
            const current = this.gameModel.board[y]?.[x];
            if (current !== cell || current.mask !== mask || current.gitemid !== gitemid) return;
            this.setBoardItemIconVisibleByMask(icon, mask, !!current.item);
            this.setMaskHalfVisible(top, mask === 1);
        };
        if (wasFull) {
            this.setBoardItemIconVisibleByMask(icon, 2);
            this.playFullMaskOpenAnimation(top, reveal);
        } else {
            // 合并回包尚未确认邻格遮罩，先隐藏半遮罩，保留节点供重连快照校正。
            this.setRandomMaskVisible(top, false);
            reveal();
        }
        return true;
    }

    private getRandomMaskNodes(topNode: cc.Node | undefined) {
        return GameCreate.RandomMaskNodeNames.map(name => this.getBoardMaskNode(topNode, name)).filter(
            node => !!node,
        ) as cc.Node[];
    }

    private resetRandomMaskNode(node: cc.Node) {
        node.width = PieceWidth;
        node.height = PieceHigh;
        node.x = 0;
        node.y = 0;
        node.setScale(1, 1);
    }

    private playFullMaskOpenAnimation(
        topNode: cc.Node | undefined,
        onEffectStart?: () => void,
        onFinished?: () => void,
    ) {
        this.setMaskHalfVisible(topNode, false);
        const nodes = this.getRandomMaskNodes(topNode);
        const maskNode = nodes.find(node => node.active) || nodes[0];
        let token = 0;
        let revealed = false;
        const showRevealedMaskState = (force = false) => {
            if (
                revealed ||
                (!force &&
                    token &&
                    maskNode &&
                    cc.isValid(maskNode) &&
                    (maskNode as GameCreateRuntimeNode).__fullMaskOpenToken !== token)
            ) {
                return;
            }
            revealed = true;
            if (onEffectStart) {
                onEffectStart();
            }
        };
        const scheduleRevealAfterEffectStart = () => {
            this.scheduleOnce(() => showRevealedMaskState(), 0.1);
        };
        const finish = () => {
            if (
                token &&
                maskNode &&
                cc.isValid(maskNode) &&
                (maskNode as GameCreateRuntimeNode).__fullMaskOpenToken !== token
            ) {
                return;
            }
            showRevealedMaskState(true);
            this.destroyCellMaskNodes(topNode, GameCreate.RandomMaskNodeNames);
            if (onFinished) {
                onFinished();
            }
        };
        if (!maskNode || !cc.isValid(maskNode)) {
            GameBoardEffect.playNormalMaskDustEffect(this, topNode, finish);
            scheduleRevealAfterEffectStart();
            return;
        }

        nodes.forEach(node => {
            if (node !== maskNode) {
                node.active = false;
            }
        });

        cc.Tween.stopAllByTarget(maskNode);
        this.resetRandomMaskNode(maskNode);
        maskNode.active = true;

        const runtimeMaskNode = maskNode as GameCreateRuntimeNode;
        token = (runtimeMaskNode.__fullMaskOpenToken || 0) + 1;
        runtimeMaskNode.__fullMaskOpenToken = token;
        const baseY = maskNode.y;
        cc.tween(maskNode)
            .to(0.08, { scaleX: 1, scaleY: 0.8 })
            .to(0.08, { scaleX: 0.95, scaleY: 1.4 })
            .to(0.16, { y: baseY + PieceHigh * 0.5, scaleX: 1, scaleY: 1 }, { easing: 'quadOut' })
            .to(0.16, { y: baseY, scaleX: 0.0, scaleY: 0.0 }, { easing: 'quadIn' })
            .call(() => {
                if (!cc.isValid(maskNode) || runtimeMaskNode.__fullMaskOpenToken !== token) {
                    return;
                }
                GameBoardEffect.playNormalMaskDustEffect(this, topNode, finish);
                scheduleRevealAfterEffectStart();
            })
            .start();
    }

    private setRandomMaskVisible(topNode: cc.Node | undefined, visible: boolean) {
        const nodes = this.getRandomMaskNodes(topNode);
        if (nodes.length === 0) {
            return;
        }
        nodes.forEach(node => {
            cc.Tween.stopAllByTarget(node);
            const runtimeNode = node as GameCreateRuntimeNode;
            runtimeNode.__fullMaskOpenToken = (runtimeNode.__fullMaskOpenToken || 0) + 1;
            this.resetRandomMaskNode(node);
        });
        if (!visible) {
            this.destroyCellMaskNodes(topNode, GameCreate.RandomMaskNodeNames);
            return;
        }
        const selectedNode = nodes.find(node => node.active) || nodes[Math.floor(Math.random() * nodes.length)];
        nodes.forEach(node => (node.active = node === selectedNode));
        this.destroyCellMaskNodes(
            topNode,
            nodes.filter(node => node !== selectedNode).map(node => node.name),
        );
    }

    private setMaskHalfVisible(topNode: cc.Node | undefined, visible: boolean) {
        const maskHalfNode = this.getBoardMaskNode(topNode, 'maskHalf');
        if (!maskHalfNode) {
            return;
        }
        maskHalfNode.width = PieceWidth;
        maskHalfNode.height = PieceHigh;
        maskHalfNode.x = 0;
        maskHalfNode.y = 0;
        maskHalfNode.off(cc.Node.EventType.TOUCH_START, this.touchMove.onTouchStart, this.touchMove);
        if (visible) {
            maskHalfNode.on(cc.Node.EventType.TOUCH_START, this.touchMove.onTouchStart, this.touchMove);
        }
        maskHalfNode.active = visible;
    }

    private shouldShowGeneratorEffect(
        itemD: { type?: number } | undefined,
        cell: PiecePowerCellData | undefined,
        currentTime: number,
    ) {
        return !this.generatorEffectsSuppressed && this.isGeneratorReadyForClick(itemD, cell, currentTime);
    }

    private syncBoardCellPersistentTopEffects(
        topNode: cc.Node | undefined,
        cell: { item?: number; type?: number; mask?: number } | undefined,
        showGeneratorEffect: boolean,
    ) {
        GameBoardEffect.setGeneratorTopEffectActive(topNode, showGeneratorEffect);
        const showIceIdleEffect =
            Number(cell?.item || 0) > 0 &&
            Number(cell?.type || ChessType.Common) === ChessType.ice &&
            Number(cell?.mask || 0) !== 2;
        GameBoardEffect.setIceIdleTopEffectActive(topNode, showIceIdleEffect);
    }

    private setGeneratorEffectsSuppressed(suppressed: boolean) {
        if (this.generatorEffectsSuppressed === suppressed) {
            return;
        }
        this.generatorEffectsSuppressed = suppressed;
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        this.gameModel.getBoard().forEach((row, y) => {
            row?.forEach((cell, x) => {
                const topNode = this.getBoardTopCellNode(y, x);
                const generator = this.gameModel.TbGeneratorData.get(Number(cell?.item || 0));
                this.syncBoardCellPersistentTopEffects(
                    topNode,
                    cell,
                    this.shouldShowGeneratorEffect(generator, cell, currentTime),
                );
            });
        });
    }

    private normalizeTimerDeadline(deadline: number | undefined | null, currentTime: number) {
        const time = Number(deadline);
        if (isNaN(time) || time <= 0) {
            return 0;
        }
        return time > currentTime ? time : 1;
    }

    private setGeneratorTimeProgress(timeNode: cc.Node | undefined, itemId: number, remaining: number) {
        const okSprite = timeNode?.getChildByName('ok')?.getComponent(cc.Sprite);
        const totalTime = Number(this.gameModel.TbGeneratorData.get(itemId)?.time || 0);
        if (!okSprite || totalTime <= 0) {
            return;
        }

        const progress = Math.max(0, Number(remaining || 0) / totalTime);
        okSprite.fillRange = Math.min(progress, GameCreate.GeneratorTimeProgressMax);
    }

    private isCommonTimerPieceType(type: number) {
        return type === ChessType.Common || type === ChessType.luck || type === ChessType.superLuck;
    }

    private refillExpiredGeneratorCells() {
        const board = this.gameModel.getBoard();
        if (!board || board.length <= 0) {
            return;
        }

        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        board.forEach((row, _y) => {
            row?.forEach((cell, _x) => {
                if (!this.shouldRefillExpiredGeneratorCell(cell, currentTime)) {
                    return;
                }

                const generator = this.gameModel.TbGeneratorData.get(cell.item);
                const maxNum = Number(generator?.ttl_amount || 0);
                cell.num = maxNum;
                cell.end_time = 0;
                this.gameModel.playerManager.clearIdTimestamp([
                    this.gameModel.playerManager.getGitemTimerId(cell.gitemid),
                ]);
                const mapItem = this.gameModel.maps.find(v => Number(v['gitemid'] || 0) === Number(cell.gitemid || 0));
                if (mapItem) {
                    mapItem['num'] = maxNum;
                    mapItem['end_time'] = 0;
                }
            });
        });
    }

    private shouldRefillExpiredGeneratorCell(cell: PieceJson | undefined, currentTime: number) {
        return this.shouldRefillExpiredGeneratorData(cell, currentTime);
    }

    private shouldRefillExpiredGeneratorData(
        data: { item?: number; gitemid?: number; num?: number; end_time?: number; type?: number } | undefined,
        currentTime: number,
    ) {
        if (!data || !data.item || !data.gitemid || Number(data.num || 0) !== 0) {
            return false;
        }

        const endTime = Number(data.end_time || 0);
        if (endTime === 0 || endTime === 1 || endTime >= currentTime) {
            return false;
        }

        const type = Number(data.type || ChessType.Common);
        if (!this.isCommonTimerPieceType(type)) {
            return false;
        }

        const itemData = this.gameModel.TbItem.get(data.item);
        if (Number(itemData?.cate || 0) !== ItemCate.Generator) {
            return false;
        }

        const generator = this.gameModel.TbGeneratorData.get(data.item);
        if (!generator || Number(generator.ttl_amount || 0) <= 0) {
            return false;
        }

        return true;
    }

    private refillExpiredGeneratorGameChangeElement(element: PieceJsonPos, currentTime: number) {
        if (!this.shouldRefillExpiredGeneratorData(element, currentTime)) {
            return;
        }

        const generator = this.gameModel.TbGeneratorData.get(element.item);
        const maxNum = Number(generator?.ttl_amount || 0);
        element.num = maxNum;
        element.end_time = 0;
        this.gameModel.playerManager.clearIdTimestamp([this.gameModel.playerManager.getGitemTimerId(element.gitemid)]);
        const mapItem = this.gameModel.maps.find(v => Number(v['gitemid'] || 0) === Number(element.gitemid || 0));
        if (mapItem) {
            mapItem['num'] = maxNum;
            mapItem['end_time'] = 0;
        }
    }

    private syncGameChangeElementToMaps(element: PieceJsonPos) {
        if (!element || !element.gitemid || !element.item) {
            return;
        }

        const mapItem = this.gameModel.maps.find(v => Number(v['gitemid'] || 0) === Number(element.gitemid || 0));
        const nextData = {
            'end_time': Number(element.end_time || 0),
            'gitemid': Number(element.gitemid || 0),
            'guid': Number(element.guid || 0),
            'id': Number(element.item || 0),
            'num': Number(element.num || 0),
            'state': Number(element.state || 0),
            'index': mapItem?.['index'] || 0,
            'type': Number(element.type || 0),
            'mask': Number(element.mask || 0),
        };
        if (mapItem) {
            Object.assign(mapItem, nextData);
            return;
        }

        this.gameModel.maps.push(nextData);
    }

    private isAutoGeneratorReadyData(data: { item?: number; gitemid?: number; num?: number; mask?: number }) {
        if (!data || !data.gitemid || Number(data.num || 0) <= 0 || Number(data.mask || 0) !== 0) {
            return false;
        }

        return Number(this.gameModel.TbGeneratorData.get(Number(data.item || 0))?.type || 0) === 2;
    }

    private canBuildAutoFromCell(x: number, y: number) {
        const board = this.gameModel.getBoard();
        const cell = board[y]?.[x];
        if (!this.isAutoGeneratorReadyData(cell)) {
            return false;
        }
        if (this.isPendingOrderBoardCell(x, y)) {
            return false;
        }

        return (
            GameUtil.finddirectionsEmpty({
                startX: x,
                startY: y,
                board,
                num: 1,
                skipEmptyPos: (targetX, targetY) => this.isPendingOrderBoardCell(targetX, targetY),
            }).length > 0
        );
    }

    private getSafeSpeedLevel(level: number | undefined | null): 1 | 2 | 4 | 8 {
        const value = Number(level);
        return (value === 2 || value === 4 || value === 8 ? value : 1) as 1 | 2 | 4 | 8;
    }

    private setUniversalGemTopEffect(topEffectNode: cc.Node | undefined, itemId: number) {
        GameBoardEffect.setUniversalGemTopEffectActive(topEffectNode, itemId === Items.universal);
    }

    private setMaxCoinGemTopEffect(topNode: cc.Node | undefined, itemId: number) {
        GameBoardEffect.setMaxCoinGemTopEffectActive(topNode, itemId === 41004 || itemId === 42005);
    }

    private syncItemTopEffects(topNode: cc.Node | undefined, topEffectNode: cc.Node | undefined, itemId: number) {
        this.setUniversalGemTopEffect(topEffectNode, itemId);
        GameBoardEffect.setMaxCoinGemTopEffectActive(topEffectNode, false);
        this.setMaxCoinGemTopEffect(topNode, itemId);
    }

    private refreshUniversalGemTopEffects() {
        this.gameModel.board.forEach((row, y) => {
            row?.forEach((cell, x) => {
                const topNode = this.getBoardTopCellNode(y, x);
                const topEffectNode = this.getBoardTopEffectCellNode(y, x);
                const itemId = cell?.item || 0;
                this.syncItemTopEffects(topNode, topEffectNode, itemId);
            });
        });
    }

    private refreshBoardPersistentTopEffects() {
        if (GameBoardEffect.isEffectDisabled()) {
            return;
        }
        this.refreshUniversalGemTopEffects();
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        this.gameModel.getBoard().forEach((row, y) => {
            row?.forEach((cell, x) => {
                const topNode = this.getBoardTopCellNode(y, x);
                const generator = this.gameModel.TbGeneratorData.get(Number(cell?.item || 0));
                this.syncBoardCellPersistentTopEffects(
                    topNode,
                    cell,
                    this.shouldShowGeneratorEffect(generator, cell, currentTime),
                );
            });
        });
    }

    private refreshBoardBubbleBreathStates() {
        this.gameModel.getBoard().forEach((row, y) => {
            row?.forEach((_, x) => this.refreshBubbleBreathAt(x, y));
        });
    }

    private onGameEffectModeChanged(data?: {
        mode?: number;
        disabled?: boolean;
        prefabDisabled?: boolean;
        clearEffectResources?: boolean;
    }) {
        const mode = data?.mode ?? this.gameModel.playerManager.gettexiao();
        const disabled = data?.disabled ?? mode === 2;
        const prefabDisabled = data?.prefabDisabled ?? mode !== 0;
        GameBoardEffect.setEffectMode(mode, data?.clearEffectResources ?? true);
        this.syncActivityEffectMode(disabled, prefabDisabled);
        if (prefabDisabled) {
            this.finishBubblePunctureVisuals();
        }
        const topEffectRoot = this.getChildByUrl('Root/Board/topEffect');
        if (prefabDisabled && topEffectRoot && cc.isValid(topEffectRoot)) {
            topEffectRoot.active = false;
        }
        if (disabled) {
            this.touchMove?.stopVisualEffects();
            this.stopOrderVisualEffects();
            this.clearEnterSpeedEffect(false);
            this.clearFireFlyRewardEffect(true);
            this.resetBtnNodeEffects();
            this.refreshBoardBubbleBreathStates();
            if (topEffectRoot && cc.isValid(topEffectRoot)) {
                topEffectRoot.active = false;
            }
            return;
        }

        this.refreshBoardBubbleBreathStates();
        if (prefabDisabled) {
            return;
        }

        void GameBoardEffect.preloadLuckyCreateEffects();
        if (topEffectRoot && cc.isValid(topEffectRoot)) {
            topEffectRoot.active = true;
        }
        void GameBoardEffect.restoreTopEffectCells(topEffectRoot).then(restored => {
            if (!restored || GameBoardEffect.isEffectDisabled() || !cc.isValid(this.node) || !this.boardUiReady) {
                return;
            }
            this.refreshBoardPersistentTopEffects();
            this.refreshBoardBubbleBreathStates();
        });
    }

    private hidePieceGoneTopState(topNode?: cc.Node, itemNode?: cc.Node) {
        if ((!topNode || !cc.isValid(topNode)) && (!itemNode || !cc.isValid(itemNode))) {
            return;
        }
        ['ice', 'bubble', 'gen', 'time', 'timeIce', 'max', 'openBefore', 'openOf', 'taskOK'].forEach(name => {
            const node = this.getPieceStateNodeFromNodes(itemNode, topNode, name);
            if (node) {
                node.active = false;
            }
        });
        this.hidePiecePowerStateNodes(itemNode, topNode);
        if (topNode) {
            GameBoardEffect.clearDynamicTopEffects(topNode);
        }
    }

    private playIceBreakEffectIfNeeded(oldType: number, nextType: number, topNode?: cc.Node) {
        if (oldType !== ChessType.ice || nextType === ChessType.ice) {
            return;
        }

        GameBoardEffect.playIceBreakTopEffect({ owner: this, topNode });
    }

    private refreshReleasedBoardCells(coords: { x: number; y: number }[]) {
        this.refreshTaskMapByCoords(coords);
        const refreshedKeys = new Set<string>();
        coords.forEach(coord => {
            const x = Number(coord?.x);
            const y = Number(coord?.y);
            const key = `${y}-${x}`;
            if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || refreshedKeys.has(key)) {
                return;
            }
            refreshedKeys.add(key);

            const cell = this.gameModel.board[y]?.[x];
            const itemCell = this.getBoardItemCellNode(y, x);
            const itemNode = this.getBoardItemIconNode(y, x);
            const topNode = this.getBoardTopCellNode(y, x);
            const topItemIcon = this.getTopItemIconNode(topNode);
            const bubbleNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'bubble');
            if (!cell || !itemCell) {
                return;
            }

            const type = Number(cell.type || ChessType.Common);
            const hasItem = Number(cell.item || 0) !== 0;
            const shouldShowBubble = hasItem && type === ChessType.bubble;
            if (itemNode && cc.isValid(itemNode)) {
                itemNode.opacity = 255;
                this.setBoardItemIconVisibleByMask(itemNode, Number(cell.mask || 0), hasItem);
            }
            if (topNode && cc.isValid(topNode)) {
                topNode.opacity = 255;
            }
            if (topItemIcon && cc.isValid(topItemIcon)) {
                topItemIcon.opacity = 255;
            }
            if (bubbleNode && cc.isValid(bubbleNode)) {
                bubbleNode.active = shouldShowBubble;
                bubbleNode.opacity = 255;
                if (shouldShowBubble) {
                    this.setBubbleNodeSize(bubbleNode);
                    this.setSaleBubbleNodeState(bubbleNode, cell.item);
                }
            }
            this.syncBubbleBreathState({ itemNode: itemCell, bubbleNode, cell, topItemIcon });
            this.syncItemTopEffects(topNode, this.getBoardTopEffectCellNode(y, x), cell.item);
        });
        this.refreshChestOpenBeforeVisibility(undefined, coords);
    }

    /**
     * 棋盘变化入口（由 `UIEventNameM.GAMECHANGE` 触发）。
     *
     * @param data.cate 操作类型：
     * - 0: 拖动
     * - 1: 合成
     * - 2: 创建/生成
     * - 3: 删除
     * @param data.data 变化的格子列表（可能包含多个格子）
     */
    public gameChange(data: {
        data: PieceJsonPos[];
        cate: number;
        auto?: boolean;
        userOperation?: boolean;
        mergeBuildTransition?: BoardBuildTransition;
        mergeBuildTransitions?: BoardBuildTransition[];
        pvpAddCount?: number;
        optimisticMove?: boolean;
        skipMoveSideEffects?: boolean;
        skipAutoGeneratorCheck?: boolean;
        skipOrderRefresh?: boolean;
        serverReconcile?: boolean;
        syncLocalMask?: boolean;
        mergeRequestId?: number;
        generatorUpgrade?: GeneratorUpgradePopupData;
        autoGeneratorGitemids?: number[];
        bubbleGuideTargetGitemid?: number;
        bubbleGuideTargetGuid?: number;
        iceGuideTargetGitemid?: number;
        iceGuideTargetGuid?: number;
    }) {
        const optimisticMove = data.cate === PieceActionType.Move && !!data.optimisticMove;
        const skipMoveSideEffects = data.cate === PieceActionType.Move && !!data.skipMoveSideEffects;
        const skipAutoGeneratorCheck = data.skipAutoGeneratorCheck === true;
        const serverReconcile = data.serverReconcile === true;
        const mergeBuildTransitions =
            data.mergeBuildTransitions || (data.mergeBuildTransition ? [data.mergeBuildTransition] : []);
        const bubbleGuideTargetGitemid = Number(data.bubbleGuideTargetGitemid || 0);
        const bubbleGuideTargetGuid = Number(data.bubbleGuideTargetGuid || 0);
        const iceGuideTargetGitemid = Number(data.iceGuideTargetGitemid || 0);
        const iceGuideTargetGuid = Number(data.iceGuideTargetGuid || 0);
        let bubbleGuideTriggerBoundToTransition = false;
        const changedOrderItemIds = new Set<number>();
        const taskMapCoords = data.data.map(element => ({ x: element.x, y: element.y }));
        const autoGeneratorCandidates: { x: number; y: number; gitemid: number }[] = [];
        const requestedAutoGeneratorGitemids = new Set(
            (data.autoGeneratorGitemids || []).map(gitemid => Number(gitemid || 0)).filter(gitemid => gitemid > 0),
        );
        // 同一冰冻棋子仍在本批更新中时，原格变成普通棋子只表示换位，不代表破冰。
        const preservedIceGitemids = new Set(
            data.data
                .filter(element => Number(element.item) > 0 && Number(element.type) === ChessType.ice)
                .map(element => Number(element.gitemid || 0))
                .filter(gitemid => gitemid > 0),
        );
        let emtyPos: { x: number; y: number; isBubble: boolean }[] = [];
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        data.data.forEach((element: PieceJsonPos, i: number) => {
            // 1) 先把变化落到数据层（board）
            if (element.x >= 0 && element.y >= 0) {
                const oldCell = this.gameModel.board[element.y]?.[element.x];
                if (data.cate !== PieceActionType.Move) {
                    const oldItemId = Number(oldCell?.item || 0);
                    const newItemId = Number(element.item || 0);
                    const itemIdentityChanged =
                        oldItemId !== newItemId || Number(oldCell?.gitemid || 0) !== Number(element.gitemid || 0);
                    if (oldItemId && (!serverReconcile || itemIdentityChanged)) {
                        changedOrderItemIds.add(oldItemId);
                    }
                    if (newItemId && (!serverReconcile || itemIdentityChanged)) {
                        changedOrderItemIds.add(newItemId);
                    }
                }
                const oldMask = Number(oldCell?.mask || 0);
                const nextMask = Number(element.mask || 0);
                const shouldPlayFullMaskOpenAnimation = !serverReconcile && oldMask === 2 && nextMask === 1;
                if ((data.cate === PieceActionType.Merge || data.syncLocalMask === true) && oldMask !== nextMask) {
                    this.syncLocalBoardMask(element.x, element.y, nextMask);
                }
                const oldGitemid = Number(oldCell?.gitemid || 0);
                const oldType = Number(oldCell?.type || ChessType.Common);
                const nextType = Number(element.type || ChessType.Common);
                element.type = nextType;
                const isBubble = this.gameModel.board[element.y][element.x].type === ChessType.bubble;
                if (!this.gameModel.gameChangeArr) {
                    this.gameModel.gameChangeArr = new Map<string, PieceJsonPos>();
                }
                if (element.gitemid === 0) {
                    emtyPos.push({ x: element.x, y: element.y, isBubble });
                }
                if (element.guid === null || element.guid === undefined) {
                    // 兜底：部分事件只携带 x/y，需要通过 tbBoard.pos 反查 guid
                    this.gameModel.TbBoardData.forEach((v, i) => {
                        if (v.pos === `${element.y}-${element.x}`) {
                            element.guid = i;
                        }
                    });
                }
                if (
                    data.cate === PieceActionType.Create ||
                    (data.cate === PieceActionType.Move && !skipMoveSideEffects)
                ) {
                    this.refillExpiredGeneratorGameChangeElement(element, currentTime);
                }
                element.end_time = Number(element.end_time) || 0;
                this.gameModel.gameChangeArr.set(`${element.y}-${element.x}`, element);
                this.gameModel.board[element.y][element.x].mask = element.mask;
                this.gameModel.board[element.y][element.x].item = element.item;
                this.gameModel.board[element.y][element.x].guid = element.guid;
                this.gameModel.board[element.y][element.x].gitemid = element.gitemid;
                this.gameModel.board[element.y][element.x].state = element.state;
                this.gameModel.board[element.y][element.x].end_time = element.end_time;
                this.gameModel.board[element.y][element.x].type = nextType;
                this.gameModel.board[element.y][element.x].num = element.num;
                if (data.cate === PieceActionType.Create || data.cate === PieceActionType.Move) {
                    this.syncGameChangeElementToMaps(element);
                }
                const shouldCheckAutoGenerator =
                    requestedAutoGeneratorGitemids.has(Number(element.gitemid || 0)) ||
                    (data.cate === PieceActionType.Create && data.auto) ||
                    (data.cate === PieceActionType.Move && !skipMoveSideEffects);
                if (shouldCheckAutoGenerator && this.isAutoGeneratorReadyData(element)) {
                    autoGeneratorCandidates.push({ x: element.x, y: element.y, gitemid: element.gitemid });
                }
                // 2) 只处理合成落点的上下左右，不向外继续扩散。
                if (i === 0 && data.cate === PieceActionType.Merge) {
                    // 剪刀和万能宝石也复用 Merge 表现，只有普通合成成功事件携带本地 mergeRequestId。
                    const unlockFactoryMaterials = data.mergeRequestId !== undefined && this.gameModel.factoryOpen;
                    const maskPosArr = [
                        { x: element.x, y: element.y - 1 }, //上
                        { x: element.x - 1, y: element.y }, //左
                        { x: element.x + 1, y: element.y }, //右
                        { x: element.x, y: element.y + 1 }, //下
                    ];

                    maskPosArr.forEach(coord => {
                        if (this.revealMergeNeighbor(coord.x, coord.y, unlockFactoryMaterials)) {
                            taskMapCoords.push(coord);
                        }
                    });
                    this.setBottomDetail({ itemId: element.item, guid: element.guid });
                }
                const node = this.getBoardItemCellNode(element.y, element.x);
                if (!node) {
                    return;
                }
                const itemD = this.gameModel.TbGeneratorData.get(element.item);
                const childNode: cc.Node | undefined = node.children.find(
                    v => v['name'].includes('itemC') || v['name'].includes('ItemC'),
                );
                const shouldPlayLuckyCreateReveal =
                    !serverReconcile && this.isLuckyCreatePiece(data.cate, element.type);
                // 3) 创建/合成：若有 end_time，注册（或更新）倒计时回调；气泡和冰块到期后走 tear 结算
                if (itemD?.type !== 4) {
                    //合成生成//是否在空投时间并且没有超过最大领取
                    if (data.cate === PieceActionType.Create) {
                        this.showGeneratedPieceAirReward({
                            x: element.x,
                            y: element.y,
                            gitemid: element.gitemid,
                            airNumChange: element.airNumChange,
                        });
                    }

                    if (
                        (data.cate === PieceActionType.Create || data.cate === PieceActionType.Merge) &&
                        element.end_time
                    ) {
                        const diffTime = this.gameModel.playerManager.getDiffTime();
                        const currentTime = Date.now() / 1000 + diffTime;
                        // end_time - currentTime > 0 ? end_time : 1  如果end_time已经过期 就设置成1 避免出现负数时间
                        element.end_time = this.normalizeTimerDeadline(element.end_time, currentTime);
                        this.gameModel.board[element.y][element.x].end_time = element.end_time;
                        if (
                            element.end_time &&
                            element.gitemid &&
                            (element.type === ChessType.bubble || element.type === ChessType.ice)
                        ) {
                            this.gameModel.playerManager.setIdTimestamp(
                                [
                                    {
                                        timestamp: element.end_time,
                                        id: this.gameModel.playerManager.getGitemTimerId(element.gitemid),
                                    },
                                ],
                                UIEventName.UIGame_timeOutShow,
                            );
                        }
                        const maxNum = this.gameModel.TbGeneratorData.get(element.item)?.ttl_amount || 0;
                        if (
                            element.end_time > 1 &&
                            (element.type === ChessType.Common ||
                                element.type === ChessType.luck ||
                                element.type === ChessType.superLuck) &&
                            element.num < maxNum &&
                            element.guid
                        ) {
                            this.gameModel.playerManager.setIdTimestamp(
                                [
                                    {
                                        timestamp: element.end_time,
                                        id: this.gameModel.playerManager.getGitemTimerId(element.gitemid),
                                    },
                                ],
                                UIEventName.UIGame_timeOutShow,
                            );
                        }
                    }
                }

                // 4) 刷新 UI：更新 icon、遮罩(bubble/mask) 等表现
                const nodeBottom = this.getBoardBottomCellNode(element.y, element.x);
                if (!nodeBottom) {
                    return;
                }
                const nodeTop = this.getBoardTopCellNode(element.y, element.x);
                const topItemIcon = this.getTopItemIconNode(nodeTop);
                this.resetTopItemIconTransform(topItemIcon);
                const nodeTopEffect = this.getBoardTopEffectCellNode(element.y, element.x);
                GameBoardEffect.stopLuckyPieceBottomEffect(nodeBottom);
                const hasItem = element.item !== 0;
                if (!hasItem) {
                    this.hidePieceGoneTopState(nodeTop, childNode);
                }
                this.syncItemTopEffects(nodeTop, nodeTopEffect, element.item);
                if (
                    data.cate !== PieceActionType.Move &&
                    !serverReconcile &&
                    !element.skipIceBreakEffect &&
                    !preservedIceGitemids.has(oldGitemid) &&
                    !this.touchMove.isIceMergeTransition(data.mergeRequestId)
                ) {
                    this.playIceBreakEffectIfNeeded(oldType, nextType, nodeTop);
                }

                let itemVisibleWhenUnmasked = false;
                if (childNode) {
                    this.touchMove.finishMergeRevealTween(childNode);
                    cc.Tween.stopAllByTarget(childNode);
                    childNode.setPosition(0, 0);
                    childNode.setScale(1, 1);
                    childNode.name = `${element.item}-${element.y}-${element.x}-${element.type}-itemC`;
                    const TBitem = this.gameModel.TbItem.get(element.item);
                    const maxNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'max');
                    if (maxNode) {
                        maxNode.active = hasItem && element.type !== ChessType.bubble && !!TBitem && !TBitem.update;
                        maxNode.opacity = 255;
                    }

                    const spriteFrame = TBitem ? this.getBoardItemSpriteFrame(element.item, TBitem.document) : null;
                    if (spriteFrame) {
                        childNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                        childNode.active = true;
                        childNode.opacity = 255;
                    } else {
                        childNode.active = false;
                    }
                    itemVisibleWhenUnmasked = childNode.active;
                    this.setBoardItemIconVisibleByMask(
                        childNode,
                        shouldPlayFullMaskOpenAnimation ? 2 : element.mask,
                        itemVisibleWhenUnmasked,
                    );
                    childNode.width = itemW;
                    childNode.height = itemH;
                    const iceNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'ice');
                    const bubbleNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'bubble');
                    if (iceNode) {
                        iceNode.active = false;
                    }
                    if (bubbleNode) {
                        bubbleNode.active = false;
                    }
                    //1是气泡道具 0是普通道具 2是冰块道具 气泡和冰块需要缩小显示，并且显示对应遮罩，普通道具则不显示遮罩
                    if (ChessType.bubble === element.type) {
                        childNode.width = itemW * 0.8;
                        childNode.height = itemH * 0.8;
                        if (bubbleNode) {
                            this.setBubbleNodeSize(bubbleNode);
                            bubbleNode.active = true;
                            bubbleNode.opacity = 255;
                            this.setSaleBubbleNodeState(bubbleNode, element.item);
                        }
                    } else if (ChessType.ice === element.type) {
                        childNode.width = itemW * 0.8;
                        childNode.height = itemH * 0.8;
                        if (iceNode) {
                            iceNode.active = true;
                            iceNode.opacity = 255;
                        }
                    }
                    // 6) 最后一步：如果有气泡道具，根据 end_time 判断是否显示倒计时（end_time > 1 代表未过期，=1 代表已过期但 UI 上仍显示0秒）
                    const timeNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'time');
                    const timeIceNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'timeIce');
                    const openBeforeNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'openBefore');
                    const openOfNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'openOf');

                    this.syncPiecePowerState({
                        itemNode: childNode,
                        topNode: nodeTop,
                        itemD,
                        cell: element,
                        currentTime,
                    });
                    this.syncBoardCellPersistentTopEffects(
                        nodeTop,
                        element,
                        !!(nodeTop && this.shouldShowGeneratorEffect(itemD, element, currentTime)),
                    );

                    this.syncBubbleBreathState({ itemNode: node, bubbleNode, cell: element, topItemIcon });

                    if (timeNode) {
                        timeNode.active = false;
                    }
                    if (timeIceNode) {
                        timeIceNode.active = false;
                    }

                    if (openBeforeNode) {
                        openBeforeNode.active = false;
                    }
                    if (openOfNode) {
                        openOfNode.active = false;
                    }

                    if (hasItem && element.end_time > currentTime && element.type !== ChessType.bubble) {
                        if (
                            itemD &&
                            (element.type === ChessType.Common ||
                                element.type === ChessType.luck ||
                                element.type === ChessType.superLuck) &&
                            element.num === 0 &&
                            element.num < itemD.ttl_amount
                        ) {
                            if (timeNode) {
                                timeNode.active = true;
                                timeNode.opacity = 255;
                                this.gameModel.playerManager.setTimeNode(element.end_time, timeNode);
                                const timerCurrentTime =
                                    new Date().getTime() / 1000 + this.gameModel.playerManager.getDiffTime();
                                this.setGeneratorTimeProgress(
                                    timeNode,
                                    element.item,
                                    element.end_time - timerCurrentTime,
                                );
                            }
                        }
                        if (element.type === ChessType.ice) {
                            if (timeIceNode) {
                                timeIceNode.active = true;
                                timeIceNode.opacity = 255;
                                this.gameModel.playerManager.setTimeNode(element.end_time, timeIceNode);
                                const okNode = timeIceNode?.getChildByName('ok');
                                const okSprite = okNode?.getComponent(cc.Sprite);
                                const endTime = this.gameModel.TbIce.get(element.item)?.time ?? 0;
                                if (okSprite && endTime > 0) {
                                    const currentTime =
                                        new Date().getTime() / 1000 + this.gameModel.playerManager.getDiffTime();
                                    const remaining = element.end_time - currentTime;
                                    okSprite.fillRange = -((endTime - remaining) / endTime);
                                }
                            }
                        }
                    }

                    if (
                        shouldPlayLuckyCreateReveal &&
                        childNode.active &&
                        !this.touchMove.hasLuckyPieceFlightAt(element.x, element.y)
                    ) {
                        this.playLuckyCreateRevealEffect({
                            type: element.type,
                            childNode,
                            effectParent: nodeTop || node,
                            bottomNode: nodeBottom,
                        });
                    }

                    //类型4 宝箱单独处理
                    if (hasItem && itemD?.type === 4 && timeNode && openOfNode && openBeforeNode) {
                        const maxNum = this.gameModel.TbGeneratorData.get(element.item)?.ttl_amount || 0;
                        if (element.num === 0) {
                            //打开前
                            openBeforeNode.active = true;
                            openOfNode.active = false;
                            timeNode.active = false;
                        } else if (
                            element.end_time > currentTime &&
                            (element.type === ChessType.Common ||
                                element.type === ChessType.luck ||
                                element.type === ChessType.superLuck) &&
                            element.num === maxNum
                        ) {
                            //打开中
                            openBeforeNode.active = false;
                            timeNode.active = true;
                            openOfNode.active = false;
                            this.gameModel.playerManager.setIdTimestamp(
                                [
                                    {
                                        timestamp: element.end_time,
                                        id: this.gameModel.playerManager.getGitemTimerId(element.gitemid),
                                    },
                                ],
                                UIEventName.UIGame_timeOutShow,
                            );
                            this.gameModel.playerManager.setTimeNode(element.end_time, timeNode);
                            this.setGeneratorTimeProgress(timeNode, element.item, element.end_time - currentTime);
                        } else {
                            //打开后
                            openBeforeNode.active = false;
                            timeNode.active = false;
                            openOfNode.active = true;
                        }
                    }
                }
                if (shouldPlayFullMaskOpenAnimation) {
                    this.playFullMaskOpenAnimation(nodeTop, () => {
                        if (this.gameModel.board[element.y]?.[element.x]?.mask !== 1) return;
                        this.setBoardItemIconVisibleByMask(childNode, 1, itemVisibleWhenUnmasked);
                        this.setMaskHalfVisible(nodeTop, true);
                    });
                } else {
                    this.setRandomMaskVisible(nodeTop, element.mask !== 1 && element.mask !== 0);
                    this.setMaskHalfVisible(nodeTop, element.mask === 1);
                }
                if (!optimisticMove && nextMask === 0 && (oldMask !== 0 || data.syncLocalMask === true)) {
                    this.destroyUnlockedCellMasks(nodeTop);
                }
                if (data.cate === PieceActionType.Merge && i === 0 && mergeBuildTransitions.length > 0) {
                    mergeBuildTransitions.forEach((transition: BoardBuildTransition) => {
                        const targetItem = data.data.find(
                            item => item.x === transition.targetX && item.y === transition.targetY,
                        );
                        const isBubbleGuideTarget =
                            bubbleGuideTargetGitemid > 0 &&
                            (Number(targetItem?.gitemid || 0) === bubbleGuideTargetGitemid ||
                                (bubbleGuideTargetGuid > 0 && Number(targetItem?.guid || 0) === bubbleGuideTargetGuid));
                        const queued = this.touchMove.queueBuildTransitionFromCell({
                            sourceX: transition.sourceX,
                            sourceY: transition.sourceY,
                            targetX: transition.targetX,
                            targetY: transition.targetY,
                            finishCallback: () => {
                                this.scheduleChangeTaskMap([{ x: transition.targetX, y: transition.targetY }]);
                                if (isBubbleGuideTarget) {
                                    this.markBubbleGuideTargetReady(bubbleGuideTargetGitemid);
                                }
                            },
                            mergeItemId: targetItem?.item || element.item,
                            options: {
                                skipMergeLevelEffect: true,
                                mergeRevealRequestId: data.mergeRequestId,
                                finishCallbackAfterRefresh: isBubbleGuideTarget,
                                finishCallbackAfterReveal: isBubbleGuideTarget,
                            },
                        });
                        if (queued && isBubbleGuideTarget) {
                            bubbleGuideTriggerBoundToTransition = true;
                        }
                    });
                }
                this.touchMove.syncBoardTransitionCell({
                    x: element.x,
                    y: element.y,
                    itemNode: childNode,
                    bottomNode: nodeBottom,
                    topNode: nodeTop,
                });
                this.touchMove.syncBuildTransitionCell({
                    x: element.x,
                    y: element.y,
                    itemNode: childNode,
                    bottomNode: nodeBottom,
                    topNode: nodeTop,
                });
                const shouldPlayCreateRevealTween =
                    data.cate === PieceActionType.Create &&
                    element.item !== 0 &&
                    element.playCreateRevealTween !== false &&
                    !element.playRevokeCreateTween &&
                    childNode &&
                    childNode.active &&
                    !this.touchMove.hasPendingBoardTransition() &&
                    !this.touchMove.hasPendingBuildTransitionAt(element.x, element.y);
                if (
                    data.cate === PieceActionType.Create &&
                    element.playRevokeCreateTween &&
                    childNode &&
                    childNode.active
                ) {
                    this.playRevokeCreateTween(childNode);
                } else if (shouldPlayCreateRevealTween) {
                    const shouldRestartBubbleBreath = element.type === ChessType.bubble;
                    if (shouldRestartBubbleBreath) {
                        const bubbleNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'bubble');
                        this.syncBubbleBreathState({ itemNode: node, bubbleNode, topItemIcon });
                    }
                    this.touchMove.playCreateRevealTween(
                        childNode,
                        shouldRestartBubbleBreath ? () => this.refreshBubbleBreathAt(element.x, element.y) : undefined,
                    );
                }
                if (data.cate === PieceActionType.Merge && i === 0 && element.item !== 0) {
                    this.playRealPersonPkProgressIcon(data.pvpAddCount, childNode);
                }
                if (
                    data.cate === PieceActionType.Merge &&
                    data.mergeRequestId === undefined &&
                    i === 0 &&
                    element.item !== 0 &&
                    childNode &&
                    !this.touchMove.hasPendingBoardTransition() &&
                    !this.touchMove.hasPendingBuildTransitionAt(element.x, element.y)
                ) {
                    this.touchMove.playMergeRevealTween(childNode);
                    this.touchMove.playMergeLevelEffect(element.x, element.y, element.item);
                }
            }
        });
        this.refreshChestOpenBeforeVisibility(currentTime, data.data);
        this.gameModel.setBoard(this.gameModel.board);
        if (data.cate === PieceActionType.Move && data.auto !== false) {
            const movedItem = data.data[0];
            if (movedItem && movedItem.item !== 0) {
                this.setBottomDetail({ itemId: movedItem.item, guid: movedItem.guid });
            }
        }
        if (bubbleGuideTargetGitemid > 0) {
            this.queueBubbleGuideTrigger(
                bubbleGuideTargetGitemid,
                bubbleGuideTargetGuid,
                bubbleGuideTriggerBoundToTransition,
            );
        }
        if (iceGuideTargetGitemid > 0) {
            this.queueIceGuideTrigger(iceGuideTargetGitemid, iceGuideTargetGuid);
        }
        if (data.cate === PieceActionType.Merge && data.mergeRequestId !== undefined) {
            this.checkGeneratorDetailGuideTriggerAfterMerge();
        }
        if (!skipMoveSideEffects) {
            this.tryCompleteGuide6AfterBoardChange();
            this.refreshGuide11AfterBoardChange();
        }
        const triggeredAutoGitemids = new Set<number>();
        if (!skipAutoGeneratorCheck) {
            for (const candidate of autoGeneratorCandidates) {
                if (
                    candidate.gitemid &&
                    !triggeredAutoGitemids.has(candidate.gitemid) &&
                    this.canBuildAutoFromCell(candidate.x, candidate.y)
                ) {
                    triggeredAutoGitemids.add(candidate.gitemid);
                    this.buildAuto(candidate.gitemid);
                }
            }
        }
        //移动或删除后检查空位周围是否有自动生成器；同一批变化里同一个生成器只触发一次。
        if (!skipAutoGeneratorCheck && !skipMoveSideEffects && emtyPos.length > 0) {
            this.triggerAutoGeneratorsAroundEmptyCells(emtyPos, triggeredAutoGitemids);
        }

        this.refreshTaskMapByCoords(taskMapCoords);
        if (data.cate === PieceActionType.Merge && data.mergeRequestId !== undefined) {
            const mergeResult = data.data.find(element => element.item !== 0) || data.data[0];
            if (mergeResult) {
                this.touchMove.completeConcurrentMergeTransition({
                    requestId: data.mergeRequestId,
                    resultX: mergeResult.x,
                    resultY: mergeResult.y,
                    generatorUpgrade: data.generatorUpgrade,
                });
            }
        } else if (data.cate !== PieceActionType.Move || optimisticMove) {
            this.touchMove.completeBoardTransition(data.cate);
        }
        this.scheduleNearestMergeHint();
        if (
            !data.skipOrderRefresh &&
            data.cate !== PieceActionType.Move &&
            (!data.serverReconcile || !this.guideRequestRecoveryState)
        ) {
            this.scheduleLoadOrderForChangedItems(Array.from(changedOrderItemIds), data.userOperation === true);
        }
        this.scheduleNextEntryGuideTrigger();
    }

    private refreshGuide11AfterBoardChange() {
        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = parseInt(String(guideDataModel.getGuideValue()), 10) || 0;
        if (guide === 11 || this.isGuideTargetItemSoftGuide(guide)) {
            this.emitUI(UIEventName.refreshGuide);
        }
    }

    private isGuideTargetItemSoftGuide(guide: number) {
        if (guide < 12) {
            return false;
        }

        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuide().get(guide);
        return Number(guideData?.cate || 0) === 1;
    }

    private tryCompleteGuide6AfterBoardChange() {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = Number(guideModel.getGuideValue()) || 0;
        if (guide !== 6) {
            return;
        }

        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(guide);
        const targetItemId = Number(guideData?.value || 0);
        const targetNeed = Number(guideData?.need || 0);
        if (!targetItemId || targetNeed <= 0) {
            return;
        }

        let targetCount = 0;
        const board = this.gameModel.getBoard();
        for (const row of board) {
            if (!row) {
                continue;
            }
            for (const cell of row) {
                if (
                    Number(cell?.item || 0) === targetItemId &&
                    Number(cell?.mask) === 0 &&
                    Number(cell?.type) === ChessType.Common
                ) {
                    targetCount++;
                    if (targetCount >= targetNeed) {
                        guideModel.netGuild(String(guide));
                        return;
                    }
                }
            }
        }
    }

    private onBoardTransitionFinished(
        data: {
            cate?: number;
            itemId?: number;
            generatorUpgrade?: GeneratorUpgradePopupData;
        } | null,
    ): void {
        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideValue = Number(guideDataModel.getGuideValue()) || 0;
        if (!data || Number(data.cate) !== PieceActionType.Merge || this.generatorUpgradeReturn) {
            return;
        }
        const itemId = Number(data.generatorUpgrade?.itemId || data.itemId || 0);
        const generatorUpgradeGuideTriggerID =
            GuideTriggerGeneratorUpgradeIDs.find(guideTriggerID => {
                const targetItemID = Number(guideDataModel.getGuideTriggerStepData(guideTriggerID, 1)?.value || 0);
                return targetItemID > 0 && itemId === targetItemID && guideDataModel.hasGuideTrigger(guideTriggerID);
            }) || 0;
        const isGeneratorUpgradeTrigger = generatorUpgradeGuideTriggerID > 0;
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(
            GuideIDs.GeneratorUpgradeDialogue,
        );
        const isStep5 =
            !guideDataModel.isLinearGuideDisabled() &&
            guideValue === GuideIDs.GeneratorUpgradeDialogue &&
            itemId === Number(guideData?.value || 0);
        if (!data.generatorUpgrade && !isStep5 && !isGeneratorUpgradeTrigger) {
            return;
        }
        const generator = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData().get(itemId);
        const upgrade: GeneratorUpgradePopupData = {
            series: data.generatorUpgrade?.series || Number(generator?.series || 0),
            itemId,
            anime: data.generatorUpgrade?.anime,
            guideID: isStep5 ? GuideIDs.GeneratorUpgradeDialogue : 0,
            guideTriggerID: generatorUpgradeGuideTriggerID,
        };
        if (upgrade.series > 0) {
            this.emitUI(UIControllerName.UIController_UIGeneratorUpgrade, upgrade);
        }
    }

    private getPreviousGeneratorLevel(data: GeneratorUpgradePopupData): number | undefined {
        const generators = this.gameModel.TbGeneratorData;
        const upgraded = generators.get(data.itemId);
        if (!upgraded || upgraded.series !== data.series) {
            return undefined;
        }
        const predecessors = Array.from(generators.values()).filter(
            generator =>
                generator.series === upgraded.series && this.gameModel.TbItem.get(generator.id)?.update === upgraded.id,
        );
        const level = predecessors.length === 1 ? predecessors[0].level : 0;
        return level > 0 && level + 1 === upgraded.level ? level : undefined;
    }

    private onGeneratorUpgradeConfirmed(data: GeneratorUpgradePopupData): void {
        if (!data || data.series <= 0 || this.generatorUpgradeReturn) {
            return;
        }
        this.generatorUpgradeReturn = data;
        const mapDataModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        mapDataModel.setPendingGeneratorUpgradeSeries(data.series, this.getPreviousGeneratorLevel(data));
        this.emitUI(UIControllerName.UIController_UIOpen, { openID: OpenID.Main, waitForTarget: true });
        if (GuideTriggerGeneratorUpgradeIDs.includes(data.guideTriggerID || 0)) {
            mapDataModel.netbuildInfoForGeneratorUpgradeGuide(data.guideTriggerID);
            return;
        }
        if (data.guideID === GuideIDs.GeneratorUpgradeDialogue) {
            mapDataModel.netbuildInfoForGeneratorUpgradeGuide();
            return;
        }
        mapDataModel.netbuildInfo(true);
    }

    private onGeneratorUpgradeReturnFailed(): void {
        const data = this.generatorUpgradeReturn;
        this.generatorUpgradeReturn = undefined;
        if (cc.isValid(this.node, true)) this._showMask(false);
        if (data) {
            this.emitUI(UIControllerName.UIController_UIOpen, { openID: OpenID.Game, cancelPending: true });
        }
        if (data && cc.isValid(this.node, true) && this.node.activeInHierarchy) {
            if (UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade)) {
                UIManager.Instance.DestroyUIView(UIName.UIGeneratorUpgrade);
            }
            this.emitUI(UIControllerName.UIController_UIGeneratorUpgrade, data);
        }
    }

    /**
     *寻找自动生成器
     * @param startX 起始X坐标
     * @param startY 起始Y坐标
     * @param board 棋盘数据
     * @param num 需要寻找的自动生成器数量
     * @returns
     */
    public findBuildAuto(options: FindBuildAutoOptions): Pos[] {
        const { startX, startY, board, num } = options;
        const gridHeight = board?.length || 0;
        const gridWidth = board?.[0]?.length || 0;
        if (gridHeight <= 0 || gridWidth <= 0) {
            return [];
        }

        const limit = Math.max(0, Math.floor(num));
        if (limit === 0) {
            return [];
        }

        const surroundingDirections = [
            { dx: -1, dy: -1 },
            { dx: 0, dy: -1 },
            { dx: 1, dy: -1 },
            { dx: -1, dy: 0 },
            { dx: 1, dy: 0 },
            { dx: -1, dy: 1 },
            { dx: 0, dy: 1 },
            { dx: 1, dy: 1 },
        ];
        const emptyPosList: Pos[] = [];
        for (const direction of surroundingDirections) {
            const x = startX + direction.dx;
            const y = startY + direction.dy;

            if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) {
                continue;
            }
            const GeneratorData = this.gameModel.TbGeneratorData.get(board[y]?.[x]?.item);

            if (GeneratorData?.type === 2 && board[y]?.[x]?.num > 0 && board[y]?.[x]?.mask === 0) {
                emptyPosList.push({ x, y });
                if (emptyPosList.length >= limit) {
                    break;
                }
            }
        }

        return emptyPosList;
    }

    protected triggerAutoGeneratorsAfterOrderConsume(consumeDeletes: PieceJsonPos[]) {
        const board = this.gameModel.getBoard();
        const emptyCells = (consumeDeletes || [])
            .filter(cell => {
                const currentCell = board[cell.y]?.[cell.x];
                return !!currentCell && Number(currentCell.item || 0) === 0 && Number(currentCell.gitemid || 0) === 0;
            })
            .map(cell => ({ x: cell.x, y: cell.y, isBubble: false }));
        this.triggerAutoGeneratorsAroundEmptyCells(emptyCells);
    }

    private triggerAutoGeneratorsAroundEmptyCells(
        emptyCells: { x: number; y: number; isBubble: boolean }[],
        triggeredAutoGitemids = new Set<number>(),
    ) {
        emptyCells.forEach(cell => {
            if (cell.isBubble) {
                return;
            }
            const buildAutoPos = this.findBuildAuto({
                startX: cell.x,
                startY: cell.y,
                board: this.gameModel.board,
                num: 1,
            });
            if (buildAutoPos.length <= 0) {
                return;
            }
            const generatorPos = buildAutoPos[0];
            const gitemid = this.gameModel.board[generatorPos.y]?.[generatorPos.x]?.gitemid;
            if (!gitemid || triggeredAutoGitemids.has(gitemid)) {
                return;
            }
            triggeredAutoGitemids.add(gitemid);
            this.buildAuto(gitemid);
        });
    }

    private getBuildTargetKey(x: number, y: number) {
        return `${x}-${y}`;
    }

    private releaseReservedBuildTarget(targetKey?: string) {
        if (!targetKey) return;
        const index = GameUtil.findNearestEmptyPos.indexOf(targetKey);
        if (index !== -1) {
            GameUtil.findNearestEmptyPos.splice(index, 1);
        }
    }

    private isSameManualBuildSource(left: PendingBuildRequest, right: PendingBuildRequest) {
        const leftGitemid = Number(left.sourceGitemid || 0);
        const rightGitemid = Number(right.sourceGitemid || 0);
        if (leftGitemid && rightGitemid) {
            return leftGitemid === rightGitemid;
        }
        return (
            Number(left.sourceGuid || 0) === Number(right.sourceGuid || 0) &&
            Number(left.itemId || 0) === Number(right.itemId || 0)
        );
    }

    private getPendingManualBuildRequests(request: PendingBuildRequest) {
        return Array.from(this.gameModel.pendingBuildRequests.values()).filter(
            pending => pending.requestId !== request.requestId && this.isSameManualBuildSource(pending, request),
        );
    }

    private getLaterPendingManualBuildRequests(request: PendingBuildRequest) {
        return this.getPendingManualBuildRequests(request)
            .filter(pending => pending.requestId > request.requestId)
            .sort((left, right) => left.requestId - right.requestId);
    }

    private findManualBuildSourceCell(request: PendingBuildRequest) {
        const board = this.gameModel.getBoard();
        const sourceCell = board[request.sourceY]?.[request.sourceX];
        const sourceGitemid = Number(request.sourceGitemid || 0);
        if (sourceCell && (!sourceGitemid || Number(sourceCell.gitemid || 0) === sourceGitemid)) {
            return sourceCell;
        }
        if (!sourceGitemid) {
            return undefined;
        }
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            for (let x = 0; x < (row?.length || 0); x++) {
                const cell = row[x];
                if (cell && Number(cell.gitemid || 0) === sourceGitemid) {
                    return cell;
                }
            }
        }
        return undefined;
    }

    private setLocalManualBuildSourceNum(request: PendingBuildRequest, num: number) {
        const nextNum = Math.max(0, Math.floor(Number(num) || 0));
        const sourceCell = this.findManualBuildSourceCell(request);
        if (sourceCell) {
            sourceCell.num = nextNum;
        }
        const sourceGitemid = Number(request.sourceGitemid || 0);
        const sourceMap = sourceGitemid
            ? this.gameModel.maps.find(item => Number(item['gitemid'] || 0) === sourceGitemid)
            : this.gameModel.maps.find(
                  item =>
                      Number(item['guid'] || 0) === Number(request.sourceGuid || 0) &&
                      Number(item['id'] || 0) === Number(request.itemId || 0),
              );
        if (sourceMap) {
            sourceMap['num'] = nextNum;
        }
        return nextNum;
    }

    private getManualBuildNumCost(generatorType: number | undefined, speed: number) {
        return [4, 5, 6, 7, 8, 9].includes(Number(generatorType)) ? 1 : this.getSafeSpeedLevel(speed);
    }

    private getManualBuildMaxPowerCost(generatorType: number | undefined, speed: number): number {
        if ([2, 4, 8, 9].includes(Number(generatorType))) {
            return 0;
        }
        return this.getSafeSpeedLevel(speed);
    }

    private requestStaminaRestoredSubscribeIfNeeded(powerBefore: number, maxPowerCost: number): void {
        if (powerBefore < 100 || powerBefore - maxPowerCost >= 100) {
            return;
        }
        const sessionId = this.gameModel.tryStartStaminaRestoredSubscribeRequest();
        if (sessionId === null) {
            console.warn('[GameCreate] 预计消耗将跨过100阈值，但未发起恢复订阅请求（设置未接受或本次登录已请求）', {
                powerBefore,
                predictedPowerAfterMaxCost: powerBefore - maxPowerCost,
                maxPowerCost,
                canRequest: this.gameModel.canRequestStaminaRestoredSubscribe(),
            });
            return;
        }

        const gameModel = this.gameModel;
        console.warn('[GameCreate] 预计消耗将跨过100阈值，发起SDK恢复订阅请求', {
            sessionId,
            powerBefore,
            predictedPowerAfterMaxCost: powerBefore - maxPowerCost,
            maxPowerCost,
        });
        SDKAdapter.getInstance().HLDDZ_requestStaminaRestoredSubscribe(result => {
            console.warn('[GameCreate] 恢复订阅请求返回', { sessionId, result });
            gameModel.recordStaminaRestoredSubscribeResult(sessionId, result);
        });
    }

    private deductLocalManualBuildSourceNum(
        request: PendingBuildRequest,
        generatorType: number | undefined,
        speed: number,
    ) {
        const sourceCell = this.findManualBuildSourceCell(request);
        const currentNum = Math.max(0, Math.floor(Number(sourceCell?.num) || 0));
        if (!sourceCell || currentNum <= 0) {
            return false;
        }

        const pendingRequests = this.getPendingManualBuildRequests(request);
        if (pendingRequests.some(pending => pending.localSourceNumExhausted)) {
            this.setLocalManualBuildSourceNum(request, 0);
            return false;
        }
        const pendingCost = pendingRequests.reduce(
            (total, pending) => total + Math.max(0, Number(pending.localSourceNumCost || 0)),
            0,
        );
        const inheritedBase = pendingRequests
            .map(pending => Number(pending.localSourceNumBase))
            .filter(base => Number.isFinite(base))
            .reduce((base, value) => Math.min(base, value), Number.POSITIVE_INFINITY);
        request.localSourceNumBase = Number.isFinite(inheritedBase) ? inheritedBase : currentNum + pendingCost;
        if (request.localSourceNumBase - pendingCost <= 0) {
            this.setLocalManualBuildSourceNum(request, 0);
            return false;
        }
        request.localSourceNumCost = this.getManualBuildNumCost(generatorType, speed);
        const remainingNum = this.setLocalManualBuildSourceNum(
            request,
            request.localSourceNumBase - pendingCost - request.localSourceNumCost,
        );
        if (remainingNum === 0) {
            // 库存已被这批点击用完，所有请求回包前不能重新放行。
            request.localSourceNumExhausted = true;
            pendingRequests.forEach(pending => {
                pending.localSourceNumExhausted = true;
            });
        }
        return true;
    }

    private commitLocalManualBuildSourceNum(request: PendingBuildRequest, serverNum?: number) {
        const requestBase = Number(request.localSourceNumBase);
        const hasServerNum = serverNum !== undefined && Number.isFinite(Number(serverNum));
        if (!Number.isFinite(requestBase)) {
            return hasServerNum ? Math.max(0, Math.floor(Number(serverNum))) : undefined;
        }

        const normalizedServerNum = Math.max(0, Math.floor(Number(serverNum)));
        const committedBase = hasServerNum
            ? normalizedServerNum
            : Math.max(0, requestBase - Math.max(0, Number(request.localSourceNumCost || 0)));
        const pendingRequests = this.getLaterPendingManualBuildRequests(request);
        pendingRequests.forEach(pending => {
            pending.localSourceNumBase = committedBase;
        });
        const pendingCost = pendingRequests.reduce(
            (total, pending) => total + Math.max(0, Number(pending.localSourceNumCost || 0)),
            0,
        );
        const remainingNum = pendingRequests.some(pending => pending.localSourceNumExhausted)
            ? 0
            : committedBase - pendingCost;
        return this.setLocalManualBuildSourceNum(request, remainingNum);
    }

    private rollbackLocalManualBuildSourceNum(request: PendingBuildRequest) {
        const requestBase = Number(request.localSourceNumBase);
        if (!Number.isFinite(requestBase)) {
            return;
        }
        const pendingRequests = this.getLaterPendingManualBuildRequests(request);
        pendingRequests.forEach(pending => {
            pending.localSourceNumBase = requestBase;
        });
        const pendingCost = pendingRequests.reduce(
            (total, pending) => total + Math.max(0, Number(pending.localSourceNumCost || 0)),
            0,
        );
        const remainingNum = pendingRequests.some(pending => pending.localSourceNumExhausted)
            ? 0
            : requestBase - pendingCost;
        this.setLocalManualBuildSourceNum(request, remainingNum);
    }

    private shouldHideSellRevokeAfterDelete(x: number, y: number) {
        return this.findBuildAuto({ startX: x, startY: y, board: this.gameModel.board, num: 1 }).length > 0;
    }

    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        ErrorMessage.reportBoardError(response, { scene: 'UIGame' });
        console.error('stageOp failed=', response);
        if (response?.['msgId'] === NetRequestCode.times) {
            this.pendingEnterSpeedEffect = false;
        }
        this.gameModel.overOder = 0;
        this.gameModel.buildAutoSourcePos = undefined;
        this.gameModel.pendingSellShowRevoke = false;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
        if (
            response?.['msgId'] === NetRequestCode.gowarehouse ||
            response?.['msgId'] === NetRequestCode.leavewarehouse ||
            response?.['msgId'] === NetRequestCode.expandwarehouse
        ) {
            this.onWarehouseShow();
        }
        if (response?.['msgId'] === NetRequestCode.enterInfo) {
            this.setBoardRequestLoading(this.enterInfoLoadingOwner, true);
            this.scheduleEnterInfoRetry();
            return;
        }
        if (response?.['msgId'] === NetRequestCode.enterGame) {
            this.setBoardRequestLoading(this.boardRefreshLoadingOwner, true);
            this.refreshingBoardAfterFailedRequest = false;
            const recoveryState = this.guideRequestRecoveryState;
            if (recoveryState) {
                this.scheduleGuideRequestRecoveryRefresh(recoveryState);
            } else {
                this.scheduleEnterGameRetry();
            }
            return;
        }
        this.refreshBoardFromServer();
        if (
            response?.['msgId'] !== NetRequestCode.orderShow &&
            !this.guideRequestRecoveryState &&
            !this.socketReconnectRefreshState
        ) {
            void this.orderShow();
        }
    }

    private scheduleNearestMergeHint(delay = MergeHintDelay.BoardChange) {
        this.touchMove?.scheduleNearestMergeHint(delay);
    }

    /**
     * 根据 `board` 动态生成棋盘 UI（分三层：bottom/items/top）。
     * 同时构建 `xPosArr/yPosArr` 并做坐标系转换，供拖拽/定位逻辑使用。
     */
    private gameCreate(createVersion: number, onFinished?: () => void) {
        this.chestCells = undefined;
        this.getChildByUrl('Root/Board').active = false;
        this.getChildByUrl('Root/Board/bottom').destroyAllChildren();
        this.getChildByUrl('Root/Board/items').destroyAllChildren();
        this.getChildByUrl('Root/Board/top').destroyAllChildren();
        this.getChildByUrl('Root/Board/topEffect').destroyAllChildren();
        this.gameModel.yPosArr.length = 0;
        this.gameModel.xPosArr.length = 0;

        //添加最左边的边界
        this.gameModel.yPosArr.push(0);
        this.gameModel.xPosArr.push(0);

        let totalCellCount = 0;
        let createdCellCount = 0;
        const initialTimestamps: { timestamp: number; id: string }[] = [];
        this.gameModel.board.forEach(row => row?.forEach(() => totalCellCount++));
        let boardCreateFinished = false;
        const finishBoardCreate = () => {
            if (boardCreateFinished || createVersion !== this.boardCreateVersion || !cc.isValid(this.node)) {
                return;
            }
            boardCreateFinished = true;
            // Layout 跳过未激活的格子，先激活棋盘再同步布局，确保引导读取最终坐标。
            this.getChildByUrl('Root/Board').active = true;
            GameBoardCellFactory.normalizeBoardRows(this);
            UIUtil.refreshNodeCache(this, 'Root/Board');
            this.XYTransformation();
            this.refreshChestOpenBeforeVisibility();
            this.scheduleChangeTaskMap();
            this.refreshUniversalGemTopEffects();
            this.gameModel.playerManager.setIdTimestamp(initialTimestamps, UIEventName.UIGame_timeOutShow);
            initialTimestamps.length = 0;
            this.changeTaskMap();
            this.scheduleNearestMergeHint();
            this.showGameGuideAfterBoardCreated();
            this.markInitialPieceUiReadyForOpen();
            if (onFinished) {
                onFinished();
            }
        };
        const onCellCreated = () => {
            if (createVersion !== this.boardCreateVersion) {
                return;
            }
            createdCellCount++;
        };
        if (totalCellCount <= 0) {
            finishBoardCreate();
        }

        const createTasks: Array<() => Promise<void>> = [];
        this.gameModel.board.forEach((v, i) => {
            //生成Y轴组ui
            const rowGroups = GameBoardCellFactory.createRowGroups(this, i);
            if (!rowGroups) return;
            //生成Y轴坐标数组
            this.gameModel.yPosArr.push((i + 1) * PieceHigh);
            v.forEach((vv: PieceJson, ii) => {
                createTasks.push(async () => {
                    // 坐标刻度按列写入，不能依赖异步格子创建的完成顺序。
                    if (i === 0) {
                        this.gameModel.xPosArr[ii + 1] = (ii + 1) * PieceWidth;
                    }
                    if (createVersion !== this.boardCreateVersion) {
                        return;
                    }
                    const itemNewNode = await GameBoardCellFactory.createPieceItemCell({
                        parentGroup: rowGroups.items,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (createVersion !== this.boardCreateVersion) {
                        return;
                    }
                    if (!itemNewNode) return;
                    const clickEvent = itemNewNode.getChildByName('itemC') || itemNewNode.getChildByName('ItemC');
                    if (!clickEvent) return;
                    clickEvent.setPosition(0, 0);
                    clickEvent.name = `${vv.item}-${i}-${ii}-${vv.type}-itemC`;
                    //1是气泡道具 0是普通道具
                    const document = this.gameModel.TbItem.get(vv.item)?.document;
                    const spriteFrame = this.getBoardItemSpriteFrame(vv.item, document);
                    if (spriteFrame) {
                        clickEvent.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                    }
                    this.setBoardItemIconVisibleByMask(clickEvent, vv.mask, clickEvent.active);

                    clickEvent.on(cc.Node.EventType.TOUCH_START, this.touchMove.onTouchStart, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_MOVE, this.touchMove.onTouchMove, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_END, this.touchMove.onTouchEnd, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_CANCEL, this.touchMove.onTouchEnd, this.touchMove);

                    const bottomNode = await GameBoardCellFactory.createPieceBottomCell({
                        parentGroup: rowGroups.bottom,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (createVersion !== this.boardCreateVersion) {
                        return;
                    }
                    if (!bottomNode) return;

                    const topNode = await GameBoardCellFactory.createPieceTopCell({
                        parentGroup: rowGroups.top,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (createVersion !== this.boardCreateVersion) {
                        return;
                    }
                    if (!topNode) return;
                    const topItemIcon = this.getTopItemIconNode(topNode);
                    this.resetTopItemIconTransform(topItemIcon);
                    const hasItem = vv.item !== 0;
                    this.hidePieceGoneTopState(topNode, clickEvent);
                    const updata = this.gameModel.TbItem.get(vv.item)?.update;
                    const maxNode = this.getPieceStateNodeFromNodes(clickEvent, topNode, 'max');
                    if (maxNode) {
                        maxNode.active = hasItem && vv.type !== ChessType.bubble && !updata;
                    }
                    this.setRandomMaskVisible(topNode, vv.mask !== 1 && vv.mask !== 0);
                    this.setMaskHalfVisible(topNode, vv.mask === 1);
                    if (vv.mask === 0) {
                        this.destroyUnlockedCellMasks(topNode);
                    }

                    //最上方特效 最后渲染
                    const effectNode = await GameBoardEffect.createTopEffectCell(rowGroups.topEffect, ii, i);
                    if (createVersion !== this.boardCreateVersion) {
                        return;
                    }
                    if (!effectNode) return;

                    const itemNode = itemNewNode.children.find(
                        v => v['name'].includes('itemC') || v['name'].includes('ItemC'),
                    );
                    if (itemNode) {
                        itemNode.width = itemW;
                        itemNode.height = itemH;
                        const bubbleNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'bubble');
                        const iceNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'ice');
                        if (bubbleNode) {
                            bubbleNode.active = false;
                        }
                        if (iceNode) {
                            iceNode.active = false;
                        }
                        if (ChessType.bubble === vv.type) {
                            itemNode.width = itemW * 0.8;
                            itemNode.height = itemH * 0.8;
                            if (bubbleNode) {
                                this.setBubbleNodeSize(bubbleNode);
                                bubbleNode.active = true;
                                this.setSaleBubbleNodeState(bubbleNode, vv.item);
                            }
                        } else if (ChessType.ice === vv.type) {
                            itemNode.width = itemW * 0.8;
                            itemNode.height = itemH * 0.8;
                            if (iceNode) {
                                iceNode.active = true;
                            }
                        }
                    }

                    // 6) 最后一步：如果有气泡道具，根据 end_time 判断是否显示倒计时（end_time > 1 代表未过期，=1 代表已过期但 UI 上仍显示0秒）
                    const diffTime = this.gameModel.playerManager.getDiffTime();
                    const currentTime = Date.now() / 1000 + diffTime;
                    // end_time - currentTime > 0 ? end_time : 1  如果end_time已经过期 就设置成1 避免出现负数时间
                    vv.end_time = this.normalizeTimerDeadline(vv.end_time, currentTime);
                    if (
                        hasItem &&
                        vv.gitemid &&
                        vv.end_time &&
                        (vv.type === ChessType.bubble || vv.type === ChessType.ice)
                    ) {
                        initialTimestamps.push({
                            timestamp: vv.end_time,
                            id: this.gameModel.playerManager.getGitemTimerId(vv.gitemid),
                        });
                    }
                    const maxNum = this.gameModel.TbGeneratorData.get(vv.item)?.ttl_amount || 0;
                    const genType = this.gameModel.TbGeneratorData.get(vv.item)?.type || 0;
                    //类型4 宝箱单独处理
                    if (hasItem && genType === 4) {
                        const openBeforeNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'openBefore');
                        const openOfNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'openOf');
                        const timeNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'time');
                        if (vv.num === 0) {
                            //打开前
                            if (openBeforeNode) {
                                openBeforeNode.active = true;
                            }
                        } else if (
                            vv.end_time > 1 &&
                            (vv.type === ChessType.Common ||
                                vv.type === ChessType.luck ||
                                vv.type === ChessType.superLuck) &&
                            vv.num === maxNum
                        ) {
                            //打开中
                            initialTimestamps.push({
                                timestamp: vv.end_time,
                                id: this.gameModel.playerManager.getGitemTimerId(vv.gitemid),
                            });
                            if (timeNode) {
                                timeNode.active = true;
                                this.gameModel.playerManager.setTimeNode(vv.end_time, timeNode);
                                this.setGeneratorTimeProgress(timeNode, vv.item, vv.end_time - currentTime);
                            }
                        } else {
                            //打开后
                            if (openOfNode) {
                                openOfNode.active = true;
                            }
                        }
                    } else {
                        if (
                            hasItem &&
                            vv.end_time > 1 &&
                            (vv.type === ChessType.Common ||
                                vv.type === ChessType.luck ||
                                vv.type === ChessType.superLuck) &&
                            vv.num < maxNum
                        ) {
                            initialTimestamps.push({
                                timestamp: vv.end_time,
                                id: this.gameModel.playerManager.getGitemTimerId(vv.gitemid),
                            });
                        }
                        //判断类型和时间显示隐藏 top层
                        if (hasItem && vv.end_time > 1 && vv.type !== ChessType.bubble) {
                            const timeNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'time');
                            const timeIceNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'timeIce');
                            if (
                                (vv.type === ChessType.Common ||
                                    vv.type === ChessType.luck ||
                                    vv.type === ChessType.superLuck) &&
                                vv.num === 0
                            ) {
                                if (timeNode) {
                                    timeNode.active = true;
                                    this.gameModel.playerManager.setTimeNode(vv.end_time, timeNode);
                                    this.setGeneratorTimeProgress(timeNode, vv.item, vv.end_time - currentTime);
                                }
                            }
                            if (vv.type === ChessType.ice) {
                                if (timeIceNode) {
                                    timeIceNode.active = true;
                                    this.gameModel.playerManager.setTimeNode(vv.end_time, timeIceNode);
                                }
                            }
                        } else {
                            const timeNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'time');
                            const timeIceNode = this.getPieceStateNodeFromNodes(itemNode, topNode, 'timeIce');
                            if (timeNode) {
                                timeNode.active = false;
                            }
                            if (timeIceNode) {
                                timeIceNode.active = false;
                            }
                        }
                    }

                    //判断自动生成器
                    const tbGenerator = this.gameModel.TbGeneratorData.get(vv.item);
                    if (
                        (vv.type === ChessType.Common ||
                            vv.type === ChessType.luck ||
                            vv.type === ChessType.superLuck) &&
                        tbGenerator?.type === 2 &&
                        vv.num > 0 &&
                        vv.mask === 0
                    ) {
                        this.buildAuto(vv.gitemid);
                    }
                    this.syncItemTopEffects(topNode, effectNode, vv.item);
                    let showGeneratorEffect = false;
                    if (vv.mask === 0) {
                        this.syncPiecePowerState({ itemNode, topNode, itemD: tbGenerator, cell: vv, currentTime });
                        if (this.shouldShowGeneratorEffect(tbGenerator, vv, currentTime)) {
                            showGeneratorEffect = true;
                        }
                    } else {
                        this.hidePiecePowerStateNodes(itemNode, topNode);
                    }
                    this.syncBoardCellPersistentTopEffects(topNode, vv, showGeneratorEffect);

                    // 初次建棋盘时也统一走一遍气泡呼吸状态，避免只有刷新后才开始播放。
                    this.syncBubbleBreathState({
                        itemNode: itemNewNode,
                        bubbleNode: this.getPieceStateNodeFromNodes(itemNode, topNode, 'bubble'),
                        cell: vv,
                        topItemIcon,
                    });
                    onCellCreated();
                });
            });
        });
        const queue = this.getComponent(GameBoardCreateQueue) || this.addComponent(GameBoardCreateQueue);
        void queue
            .run(createTasks, () => createVersion === this.boardCreateVersion && cc.isValid(this.node, true))
            .then(completed => {
                if (createVersion !== this.boardCreateVersion || !cc.isValid(this.node, true)) return;
                if (completed && createdCellCount === totalCellCount) finishBoardCreate();
                else this.onRuntimeError();
            });
    }

    private showGameGuideAfterBoardCreated() {
        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (guideDataModel.getPendingActionGuide()) {
            this.scheduleNextEntryGuideTrigger();
            return;
        }
        const thisGuide = parseInt(guideDataModel.getGuideValue(), 10);
        const guideCompletedValue = ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue();
        if (!thisGuide || thisGuide >= guideCompletedValue) {
            return;
        }
        if (guideDataModel.mainLinkGuideID.includes(thisGuide.toString())) {
            return;
        }
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(thisGuide);
        if (!guideData || Number(guideData.prefab || 0) !== 1) {
            return;
        }
        if (this.shouldWaitForOrderAppearBeforeGuide(thisGuide)) {
            this.pendingGuideAfterOrderAppear = thisGuide;
            return;
        }

        this.emitUI(UIControllerName.UIGameGuide, { id: thisGuide, guideTable: UIGameGuideTable.TBGuide });
    }

    private shouldWaitForOrderAppearBeforeGuide(guide: number) {
        if (this.initialOrderUiLoaded && this.uiOpenClosed) {
            return false;
        }

        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(guide);
        if (Number(guideData?.cate || 0) === 2) {
            return true;
        }
        const nextGuide = Number(guideData?.next || 0);
        return Number(ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(nextGuide)?.cate || 0) === 2;
    }

    private tryShowPendingGuideAfterOrderAppear() {
        if (!this.pendingGuideAfterOrderAppear || !this.initialOrderUiLoaded || !this.uiOpenClosed) {
            return;
        }

        const guide = this.pendingGuideAfterOrderAppear;
        this.pendingGuideAfterOrderAppear = 0;
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
            if (parseInt(String(guideDataModel.getGuideValue()), 10) !== guide) {
                return;
            }
            this.showGameGuideAfterBoardCreated();
        }, 0);
    }

    /**
     * 刷新体力图标
     */
    private gameRefreshPower() {
        this.gameModel.board.forEach(async (v, y) => {
            v.forEach(async (vv: PieceJson, x) => {
                if (vv.mask === 0) {
                    const itemD = this.gameModel.TbGeneratorData.get(vv.item);
                    const itemNode = this.getBoardItemIconNode(y, x);
                    const topNode = this.getBoardTopCellNode(y, x);
                    const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
                    this.syncPiecePowerState({ itemNode, topNode, itemD, cell: vv, currentTime });
                }
            });
        });
    }

    /**
     * 棋子倒计时回调（由 `TimeoutManager` 驱动）。
     * remaining === 0 时，会删除对应道具并调用 `tear` 接口让服务端结算。
     */
    private timeOutShow(data: { deadline: number; remaining: number }) {
        if (this.gameModel.boardRecovering) {
            if (data.remaining === 0) this.deferredBoardDeadlines.add(data.deadline);
            return;
        }
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }

        this.gameModel.playerManager.setTimeRemaining(data.deadline, data.remaining);
        timestampIds.slice().forEach((element: string) => {
            const gitemid = this.gameModel.playerManager.getGitemIdFromTimerId(element);
            const itemId = this.gameModel.maps.find((v: mapData) => v['gitemid'] === gitemid);
            const guid = itemId ? itemId['guid'] : 0;
            const tbBoard = this.gameModel.TbBoardData.get(guid);
            const y = Number(tbBoard?.pos.split('-')[0]);
            const x = Number(tbBoard?.pos.split('-')[1]);
            let endTime = 0;
            let timeNode = this.getBoardTopCellChild(y, x, 'time');
            const generatorData = itemId ? this.gameModel.TbGeneratorData.get(Number(itemId['id'] || 0)) : undefined;
            if (itemId && itemId['type'] === 2) {
                endTime = this.gameModel.TbIce.get(itemId['id'])?.time ?? 0;
                timeNode = this.getBoardTopCellChild(y, x, 'timeIce');
            } else if (generatorData) {
                endTime = generatorData.time ?? 0;
            }
            const okNode = timeNode?.getChildByName('ok');
            const okSprite = okNode?.getComponent(cc.Sprite);
            if (okSprite && endTime > 0) {
                const remaining = Math.ceil(data.remaining);
                if (itemId && itemId['type'] === 2) {
                    okSprite.fillRange = -((endTime - remaining) / endTime);
                } else {
                    this.setGeneratorTimeProgress(timeNode, Number(itemId?.['id'] || 0), remaining);
                }
            }
        });

        const currPos = this.gameModel.getCurrGamePos();
        if (currPos[0] >= 0 && currPos[1] >= 0) {
            const curItem = this.gameModel.getBoard()[currPos[1]][currPos[0]];
            const endTime = curItem.end_time;
            if (
                curItem &&
                curItem.mask === 0 &&
                endTime &&
                timestampIds.includes(this.gameModel.playerManager.getGitemTimerId(curItem.gitemid))
            ) {
                const time = Math.max(0, Math.ceil(data.remaining));
                const hasCountdown = time > 0;
                const genData = this.gameModel.TbGeneratorData.get(Number(curItem.item));
                //前一种为生成器倒计时，后一种为宝箱
                const show =
                    hasCountdown &&
                    this.canSpeedUpGenerator(Number(curItem.item)) &&
                    ((curItem.type !== 2 && curItem.num === 0) || genData?.type === 4);
                this.getChildByUrl('bottom/btnNode/speed').active = !!show;
                this.getChildByUrl('bottom/btnNode/speed/time').getComponent(cc.Label).string = hasCountdown
                    ? util.formatTimeZ(time, false)
                    : '';
                if (curItem.type === 0) {
                    const itemData = this.gameModel.TbItem.get(Number(curItem.item));
                    if (itemData?.cate === ItemCate.Generator) {
                        this.setGeneratorAdVisible(show ? time : 0, Number(curItem.item));
                    } else {
                        const buildCountMax =
                            NetConfig.getInstance().adSpeedupMax ?? this.gameModel.TbGlobal?.ad_speedup ?? 3;
                        const buildCount = this.gameModel.buildCount;
                        this.getChildByUrl('bottom/btnNode/ad').active =
                            !util.isAppPCGame() &&
                            show &&
                            curItem.num === 0 &&
                            data.remaining <= 600 &&
                            this.hasBoardAdQuota() &&
                            buildCount < buildCountMax;
                    }
                    this.getChildByUrl('bottom/btnNode/speed/num').getComponent(cc.Label).string = hasCountdown
                        ? this.getGeneratorSpeedCostText(Math.ceil(this.gemCost(time, curItem.item)).toString())
                        : '';
                }
                //气泡
                if (curItem.type === 1) {
                    this.getChildByUrl('bottom/btnNode/speed').active = hasCountdown;
                    const num = this.getSaleBubbleBuyNum(curItem.item);
                    const showAd = hasCountdown && !!curItem.gitemid && this.canShowBubbleAd(curItem.item, num);
                    this.setBottomDetailActive('btnNode/ad', showAd);
                    if (num && hasCountdown) {
                        this.getChildByUrl('bottom/btnNode/speed/num').getComponent(cc.Label).string = num.toString();
                    }
                }
                //冰冻
                if (curItem.type === 2) {
                    this.getChildByUrl('bottom/btnNode/del/time').active = true;
                    this.getChildByUrl('bottom/btnNode/del/time').getComponent(cc.Label).string = time
                        ? util.formatTimeZ(Number(time), false)
                        : '';
                }
                this.refreshBottomDescMaxWidth();
            }
        }

        if (data.remaining === 0) {
            const pendingIceGitemid = Number(this.iceGuideTriggerState.targetGitemid || 0);
            if (
                pendingIceGitemid > 0 &&
                timestampIds.includes(this.gameModel.playerManager.getGitemTimerId(pendingIceGitemid))
            ) {
                this.clearPendingIceGuideTrigger();
                if (this.pendingGameGuideTriggerId === GuideTriggerIceID) {
                    this.pendingGameGuideTriggerId = 0;
                    this.unschedule(this.tryResolveGameGuideOpenPending);
                }
            }
            let gitemList: number[] = [];
            const rollbackList: BoardRollbackData[] = [];
            const bubbleSourceGuidSet = new Set<number>();
            const bubbleSourceGitemids = new Set<number>();
            const iceSourceGitemids = new Set<number>();
            const expiredChestCoords: { x: number; y: number }[] = [];
            timestampIds.slice().forEach(element => {
                const gitemid = this.gameModel.playerManager.getGitemIdFromTimerId(element);
                const mapData = this.gameModel.maps.find((vv: mapData) => vv['gitemid'] === gitemid);
                if (!mapData) {
                    return;
                }
                const bubbleAd = this.pendingBubbleAds.get(gitemid);
                if (mapData['type'] === ChessType.bubble && bubbleAd) {
                    bubbleAd.expired = true;
                    return;
                }
                if (mapData['type'] === 0) {
                    const tbGenerator = this.gameModel.TbGeneratorData.get(mapData['id']);
                    //生成器倒计时到直接修改库存 不调用服务器
                    const dataXY = {
                        newX: Number(this.gameModel.TbBoardData.get(mapData['guid'])?.pos.split('-')[1]),
                        newY: Number(this.gameModel.TbBoardData.get(mapData['guid'])?.pos.split('-')[0]),
                    };
                    if (tbGenerator?.type === 4) expiredChestCoords.push({ x: dataXY.newX, y: dataXY.newY });
                    if (tbGenerator) {
                        this.gameModel.board[dataXY.newY][dataXY.newX].num = tbGenerator.ttl_amount;
                        this.gameModel.board[dataXY.newY][dataXY.newX].end_time = 0;
                        mapData['num'] = tbGenerator.ttl_amount;
                        mapData['end_time'] = 0;
                        this.gameModel.playerManager.clearIdTimestamp([
                            this.gameModel.playerManager.getGitemTimerId(mapData['gitemid']),
                        ]);
                        const timeNode = this.getBoardTopCellChild(dataXY.newY, dataXY.newX, 'time');
                        if (timeNode) {
                            timeNode.active = false;
                            timeNode.opacity = 255;
                        }
                        const topNode = this.getBoardTopCellNode(dataXY.newY, dataXY.newX);
                        const itemNode = this.getBoardItemIconNode(dataXY.newY, dataXY.newX);
                        const currentCell = this.gameModel.board[dataXY.newY]?.[dataXY.newX];
                        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
                        this.syncPiecePowerState({
                            itemNode,
                            topNode,
                            itemD: tbGenerator,
                            cell: currentCell,
                            currentTime,
                        });
                        this.syncBoardCellPersistentTopEffects(
                            topNode,
                            currentCell,
                            !!(topNode && this.shouldShowGeneratorEffect(tbGenerator, currentCell, currentTime)),
                        );
                    }
                    if (tbGenerator?.type === 2) {
                        //自动生成器时间到了调用buildAuto
                        this.buildAuto(mapData['gitemid']);
                    } else {
                        if (tbGenerator?.type === 4) {
                            //宝箱需要增加特效
                            this.setBottomDetail({ itemId: mapData['id'], guid: mapData['guid'] });
                        }
                    }
                } else {
                    const dataXY = {
                        newX: Number(this.gameModel.TbBoardData.get(mapData['guid'])?.pos.split('-')[1]),
                        newY: Number(this.gameModel.TbBoardData.get(mapData['guid'])?.pos.split('-')[0]),
                    };
                    const currPos = this.gameModel.getCurrGamePos();
                    if (currPos[0] === dataXY.newX && currPos[1] === dataXY.newY) {
                        this.emitUI(UIEventName.UIGame_revokeSelect, false);
                        this.setBottomDetail();
                    }
                    const rollbackData = this.createBoardRollbackData(dataXY.newX, dataXY.newY);
                    if (rollbackData) {
                        rollbackList.push(rollbackData);
                    }
                    const pieceType = Number(mapData['type'] || 0);
                    if (pieceType === ChessType.bubble) {
                        bubbleSourceGuidSet.add(Number(mapData['guid'] || 0));
                        bubbleSourceGitemids.add(Number(mapData['gitemid'] || 0));
                        this.playBubblePunctureEffect({
                            x: dataXY.newX,
                            y: dataXY.newY,
                            sourceGitemid: Number(mapData['gitemid'] || 0),
                            sourceGuid: Number(mapData['guid'] || 0),
                        });
                    }
                    //this.pieceCreate.pieveDel(dataXY);
                    this.emitUI(UIEventName.PieceCreate_pieveDel, {
                        ...dataXY,
                        skipIceBreakEffect: pieceType === ChessType.ice,
                    });
                    if (pieceType === ChessType.ice) {
                        const sourceGitemid = Number(mapData['gitemid'] || 0);
                        if (sourceGitemid) {
                            iceSourceGitemids.add(sourceGitemid);
                            this.playIceMeltEffect({
                                x: dataXY.newX,
                                y: dataXY.newY,
                                sourceGitemid,
                                sourceGuid: Number(mapData['guid'] || 0),
                            });
                        }
                    }
                    gitemList.push(mapData['gitemid']);
                }
            });
            this.refreshChestOpenBeforeVisibility(undefined, expiredChestCoords);
            //只有冰冻和气泡才需要调接口
            if (gitemList.length > 0) {
                this.gameModel.requestBoardMutation<successResponse, tearRequest>(
                    {
                        msgId: NetRequestCode.tear,
                        param: { 'gitemlist': gitemList.toString() },
                    },
                    (response: successResponse) =>
                        this._onTearSuccess(response, {
                            sourceGitemids: gitemList,
                            bubbleSourceGuidSet,
                            bubbleSourceGitemids,
                            iceSourceGitemids,
                        }),
                    this.rollbackDeletedPieces.bind(this, rollbackList),
                );
            }
        }
    }

    /** 撕碎回包：清理倒计时索引，并根据 show_maps 补回棋盘变化 */
    private _onTearSuccess(data: successResponse, context: TearResultContext) {
        const { bubbleSourceGuidSet, bubbleSourceGitemids, iceSourceGitemids, userOperation = false } = context;
        SoundManager.Instance.PlaySound(SoundID.tearB);
        const timerIds = context.sourceGitemids.map(gitemid => this.gameModel.playerManager.getGitemTimerId(gitemid));
        this.gameModel.playerManager.clearIdTimestamp(timerIds);

        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        showMaps.forEach((v: mapData) => {
            const iceMeltState = this.findIceMeltStateByGuid(Number(v['guid'] || 0));
            if (iceMeltState && iceSourceGitemids?.has(iceMeltState.sourceGitemid)) {
                this.markIceMeltResultReady(iceMeltState.sourceGitemid, v, userOperation);
                return;
            }
            const isBubbleResult = bubbleSourceGuidSet?.has(Number(v['guid'] || 0)) === true;
            this.emitTearResultPiece({
                result: v,
                bubbleSourceGuidSet,
                userOperation,
                playCreateRevealTween: isBubbleResult ? false : undefined,
            });
        });
        iceSourceGitemids?.forEach(gitemid => {
            const state = this.iceMeltAnimations.get(gitemid);
            if (state && !state.resultReady) {
                this.markIceMeltResultReady(gitemid, undefined, userOperation);
            }
        });
        bubbleSourceGitemids?.forEach(gitemid => this.markBubblePunctureResultReady(gitemid, showMaps));
        const [selectedX, selectedY] = this.gameModel.getCurrGamePos();
        const selectedCell = this.gameModel.board[selectedY]?.[selectedX];
        if (selectedCell && showMaps.some(item => Number(item['guid'] || 0) === selectedCell.guid)) {
            this.setBottomDetail(
                selectedCell.item ? { itemId: selectedCell.item, guid: selectedCell.guid } : undefined,
            );
        }
    }

    /**
     * 将棋盘坐标从“左上原点”转换为 Creator 默认的“中心原点”坐标系：
     * - `xPosArr/yPosArr` 是生成 UI 时记录的坐标刻度（从 0 到边界）
     * - 转换后写回 `PlayerManager`，供拖拽/定位等逻辑使用
     */
    public XYTransformation() {
        // 假设画布尺寸（您需要根据实际情况调整）
        const canvasWidth = this.gameModel.xPosArr[this.gameModel.xPosArr.length - 1];
        const canvasHeight = this.gameModel.yPosArr[this.gameModel.yPosArr.length - 1];

        // 转换函数
        function convertToLeftTopToCenter(coords: number[], isXAxis: boolean, canvasSize: number) {
            const center = canvasSize / 2;
            return coords.map(coord => {
                if (isXAxis) {
                    // X轴: 新坐标 = 原坐标 - 中心点
                    return coord - center;
                } else {
                    // Y轴: 新坐标 = 中心点 - 原坐标 (Y轴方向反转)
                    return center - coord;
                }
            });
        }

        // 执行转换
        const newXAxis = convertToLeftTopToCenter(this.gameModel.xPosArr, true, canvasWidth);
        const newYAxis = convertToLeftTopToCenter(this.gameModel.yPosArr, false, canvasHeight);

        this.gameModel.setXPosArr(newXAxis);
        this.gameModel.setYPosArr(newYAxis);
    }

    private getBoardGuidByCoord(x: number, y: number) {
        let dest = 0;
        this.gameModel.TbBoardData.forEach((v, i) => {
            if (v.pos === `${y}-${x}`) {
                dest = i;
            }
        });
        return dest;
    }

    private matchesFactorySource(request: FactoryCollectRequest): boolean {
        const cell = this.gameModel.getBoard()?.[request.y]?.[request.x];
        return cell?.guid === request.guid && cell.gitemid === request.gitemid && cell.item === request.itemId;
    }

    /** 同时开始飞行和收取，实例匹配且两者都成功后才清格。 */
    private onCollectFactoryGenerator(request: FactoryCollectRequest): void {
        const { x, y, guid, gitemid, itemId } = request;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        if (
            !this.gameModel.factoryOpen ||
            this.gameModel.isFactoryItemPending(itemId) ||
            !json.isFactoryMaterial(itemId) ||
            !this.matchesFactorySource(request)
        ) {
            return;
        }
        // 复用仓库的实例和格子互斥，这里占用的是棋盘源格，不申请普通仓位。
        const pending = { x, y, gitemid, dest: guid };
        if (!this.gameModel.reservePendingWarehouseRequest(pending)) return;

        let stopFlight: (() => void) | undefined;
        let arrived = false;
        let result: boolean | undefined;
        const release = (): boolean => {
            if (!this.cancelFactoryCollections.delete(release)) return false;
            const owned = this.gameModel.finishPendingWarehouseRequest(pending);
            stopFlight?.();
            return owned;
        };
        this.cancelFactoryCollections.add(release);
        const finish = (): void => {
            if (result === undefined || (result && !arrived)) return;
            if (!release() || !cc.isValid(this.node, true)) return;
            if (!result || !this.matchesFactorySource(request)) {
                this.refreshBoardFromServer();
                return;
            }
            const [selectedX, selectedY] = this.gameModel.getCurrGamePos();
            this.emitUI(UIEventName.PieceCreate_pieveDel, { newX: x, newY: y });
            if (selectedX === x && selectedY === y) this.emitUI(UIEventName.UIGame_revokeSelect, false);
            if (request.fromWarehouseDrop) this.emitUI(UIEventName.UIGame_WarehousePutSuccess);
        };
        const onResult = (success: boolean, error?: ErrorResponse): void => {
            if (result !== undefined) return;
            result = success;
            if (error?.['code'] === 10006) {
                release();
                return;
            }
            finish();
        };
        try {
            stopFlight = this.touchMove.playFactoryCollectFlight(request, () => {
                arrived = true;
                finish();
            });
            if (!stopFlight) arrived = true;
            this.gameModel.requestFactoryCollect(request, onResult);
        } catch {
            onResult(false);
        }
    }

    private onTouchSellRequest(data: QuickSellRequest) {
        this.gameModel.requestDoubleClickAt({ x: data.x, y: data.y, showRevoke: data.showRevoke ?? false });
    }

    private playSellCoinMoreIconEffect(options: PlaySellCoinMoreIconEffectOptions) {
        const { x, y, num, path, destPath = 'top/itemNum2', skipFireReward = false } = options;
        const sourceNode = this.getBoardItemCellNode(y, x);
        const destNode = this.getChildByUrl(destPath);
        if (!sourceNode || !destNode || !cc.isValid(sourceNode) || !cc.isValid(destNode)) {
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            destNode,
            EffectPath: path,
            num: Math.min(num, this.gameModel.gameMoreIconMaxNum),
            skipFireReward,
        });
    }

    private getBoardCenterItemEffectNode() {
        const boardNode = this.getChildByUrl('Root/Board');
        if (!boardNode || !cc.isValid(boardNode)) {
            return undefined;
        }

        let sourceNode = boardNode.getChildByName('itemEffectCenter');
        if (!sourceNode || !cc.isValid(sourceNode)) {
            sourceNode = new cc.Node('itemEffectCenter');
            boardNode.addChild(sourceNode);
        }
        sourceNode.active = true;
        sourceNode.opacity = 0;
        sourceNode.setPosition(0, 0);
        sourceNode.setSiblingIndex(boardNode.childrenCount - 1);
        return sourceNode;
    }

    private getItemEffectConfig(itemId: number) {
        if (itemId === Items.Power) {
            return { path: GameBoardEffect.RewardPowerEffectPath, destPath: 'top/itemNum' };
        }
        if (itemId === Items.Coin) {
            return { path: GameBoardEffect.RewardCoinEffectPath, destPath: 'top/itemNum2' };
        }
        if (itemId === Items.Gem) {
            return { path: GameBoardEffect.RewardGemEffectPath, destPath: 'top/itemNum3' };
        }
        return undefined;
    }

    private playSellRewardEffect(options: PlaySellRewardEffectOptions) {
        const { x, y, data, sellItemId } = options;
        const isCoinPiece = sellItemId >= 42001 && sellItemId <= 42005;
        const showItems = data['show_items'] || [];
        const playShowItemEffect = (itemId: number) => {
            const config = this.getItemEffectConfig(itemId);
            const reward = showItems.find(v => Number(v['id']) === itemId && Number(v['num'] || 0) > 0);
            if (!config || !reward) {
                return false;
            }
            this.playSellCoinMoreIconEffect({
                x,
                y,
                num: Number(reward['num'] || 0),
                path: config.path,
                destPath: config.destPath,
            });
            return true;
        };

        if (sellItemId >= 43001 && sellItemId <= 43005 && playShowItemEffect(Items.Power)) {
            return;
        }
        if (isCoinPiece && playShowItemEffect(Items.Coin)) {
            return;
        }
        if (sellItemId >= 41001 && sellItemId <= 41004 && playShowItemEffect(Items.Gem)) {
            return;
        }

        const sellReward = this.gameModel.TbItem.get(sellItemId)?.price?.[0];
        const config = sellReward ? this.getItemEffectConfig(sellReward.id) : undefined;
        if (!sellReward || !config || Number(sellReward.num || 0) <= 0) {
            return;
        }
        this.playSellCoinMoreIconEffect({
            x,
            y,
            num: Number(sellReward.num || 0),
            path: config.path,
            destPath: config.destPath,
            skipFireReward: !isCoinPiece,
        });
    }

    private playItemEffect(data: number) {
        const itemId = data;
        const config = this.getItemEffectConfig(itemId);
        const sourceNode = this.getBoardCenterItemEffectNode();
        const destNode = config ? this.getChildByUrl(config.destPath) : undefined;
        if (!config || !sourceNode || !destNode || !cc.isValid(sourceNode) || !cc.isValid(destNode)) {
            return;
        }

        const rawNum = 15;
        const num = Math.min(Math.max(1, Math.floor(rawNum || 1)), this.gameModel.gameMoreIconMaxNum);
        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            destNode,
            EffectPath: config.path,
            num,
        });
    }

    public iceSkinHttp(data: string) {
        if (this.gameModel.boardRecovering) return;
        const guid = Number(data.split('-')[0]);
        const gitemid = this.gameModel.maps.find(v => v['guid'] === guid)?.['gitemid'];
        if (!gitemid) {
            return;
        }
        this.gameModel.requestBoardMutation<successResponse, tearRequest>(
            {
                msgId: NetRequestCode.tear,
                param: { 'gitemlist': gitemid.toString() },
            },
            (response: successResponse) => this._onTearSuccess(response, { sourceGitemids: [gitemid] }),
            this._httpFailed.bind(this),
        );
    }

    private findSellSourceCell(sourceX: number, sourceY: number, sourceGitemid: number) {
        const board = this.gameModel.getBoard();
        const sourceCell = board[sourceY]?.[sourceX];
        if (sourceCell && (!sourceGitemid || Number(sourceCell.gitemid || 0) === sourceGitemid)) {
            return sourceCell;
        }
        if (!sourceGitemid) {
            return undefined;
        }
        for (const row of board) {
            const cell = row?.find(item => Number(item?.gitemid || 0) === sourceGitemid);
            if (cell) {
                return cell;
            }
        }
        return undefined;
    }

    private setLocalSellSourceNum(request: SellRequestContext, num: number) {
        const nextNum = Math.max(0, Math.floor(Number(num) || 0));
        const sourceCell = this.findSellSourceCell(request.sourceX, request.sourceY, request.sourceGitemid);
        if (sourceCell) {
            sourceCell.num = nextNum;
        }
        const sourceMap = request.sourceGitemid
            ? this.gameModel.maps.find(item => Number(item['gitemid'] || 0) === request.sourceGitemid)
            : this.gameModel.maps.find(
                  item =>
                      Number(item['guid'] || 0) === request.sourceGuid && Number(item['id'] || 0) === request.itemId,
              );
        if (sourceMap) {
            sourceMap['num'] = nextNum;
        }
    }

    private beginSellRequest(guid: number, itemId: number) {
        const boardPos = this.gameModel.TbBoardData.get(guid)?.pos;
        const sourceX = Number(boardPos?.split('-')[1] ?? -1);
        const sourceY = Number(boardPos?.split('-')[0] ?? -1);
        const sourceCell = this.gameModel.getBoard()[sourceY]?.[sourceX];
        if (!sourceCell || Number(sourceCell.guid || 0) !== guid || Number(sourceCell.item || 0) !== itemId) {
            return undefined;
        }

        const request: SellRequestContext = {
            sourceX,
            sourceY,
            sourceGuid: guid,
            sourceGitemid: Number(sourceCell.gitemid || 0),
            itemId,
            showRevoke: this.gameModel.pendingSellShowRevoke,
        };
        if (this.gameModel.TbItem.get(itemId)?.cate !== ItemCate.SynthesisProp) {
            return request;
        }

        const currentNum = Math.max(0, Math.floor(Number(sourceCell.num) || 0));
        if (currentNum <= 0) {
            return undefined;
        }
        request.localSourceNumBase = currentNum;
        this.setLocalSellSourceNum(request, currentNum - 1);
        return request;
    }

    private rollbackLocalSellSourceNum(request: SellRequestContext) {
        const requestBase = Number(request.localSourceNumBase);
        if (!Number.isFinite(requestBase)) {
            return;
        }
        const sourceCell = this.findSellSourceCell(request.sourceX, request.sourceY, request.sourceGitemid);
        if (!sourceCell) {
            return;
        }
        const currentNum = Math.max(0, Math.floor(Number(sourceCell.num) || 0));
        this.setLocalSellSourceNum(request, Math.min(requestBase, currentNum + 1));
    }

    private sellSkinHttp(data: string) {
        if (this.gameModel.boardRecovering) return;
        if (this.sellRequesting) {
            return;
        }
        const guid = Number(data.split('-')[0]);
        const item = Number(data.split('-')[1]);
        const type = Number(data.split('-')[2]) || 0;
        const itemData = this.gameModel.TbItem.get(item);
        if (
            itemData?.cate === ItemCate.Generator &&
            !this.getGeneratorDeleteGuardWithWarehouse(itemData).hasProducingGenerator
        ) {
            this.gameModel.pendingSellShowRevoke = false;
            SoundManager.Instance.PlaySound(SoundID.notBuild);
            return;
        }
        const request = this.beginSellRequest(guid, item);
        this.gameModel.pendingSellShowRevoke = false;
        if (!request) {
            SoundManager.Instance.PlaySound(SoundID.notBuild);
            return;
        }
        this.sellRequesting = true;
        HttpManager.Instance.request<successResponse, sellRequest>(
            {
                msgId: NetRequestCode.sell,
                param: { 'source': guid, 'id': item, 'type': type },
            },
            this._onSellSuccess.bind(this, request),
            this._onSellFailed.bind(this, request),
        );
    }

    public onTouchBuildRequest(data: BuildGeneratorRequest) {
        if (this.gameModel.isPendingBoardActionCell(data.sourceX, data.sourceY)) {
            this.releaseReservedBuildTarget(this.getBuildTargetKey(data.targetX, data.targetY));
            return;
        }
        const requestId = ++this.gameModel.buildRequestIdSeed;
        const gitemid = this.gameModel.maps.find(v => v['guid'] === data.sourceGuid)?.['gitemid'];

        const request: PendingBuildRequest = {
            ...data,
            requestId,
            targetKey: this.getBuildTargetKey(data.targetX, data.targetY),
            sourceGitemid: gitemid,
            sourceItemPos: cc.v2(data.sourceItemPos.x, data.sourceItemPos.y),
            sourceTopPos: cc.v2(data.sourceTopPos.x, data.sourceTopPos.y),
        };
        this.gameModel.pendingBuildRequests.set(requestId, request);
        const dest = this.getBoardGuidByCoord(data.targetX, data.targetY);
        const tbItem = this.gameModel.TbItem.get(data.itemId);
        //类型1货币2生成器3棋子4可合成道具5剪刀 6万能宝石7气泡8冰块 9沙漏
        if (tbItem?.cate === ItemCate.Sand) {
            this.gameModel.pendingBuildRequests.delete(requestId);
            this.releaseReservedBuildTarget(request.targetKey);
            const sourceCell = this.gameModel.getBoard()[data.sourceY]?.[data.sourceX];
            if (!gitemid || sourceCell?.gitemid !== gitemid || sourceCell.item !== data.itemId) {
                return;
            }
            this.gameModel.netSand({
                x: data.sourceX,
                y: data.sourceY,
                gitemid,
                sourceItemId: data.itemId,
                owner: this.sandRequestOwner,
            });
        } else {
            const tbG = this.gameModel.TbGeneratorData.get(data.itemId);
            const power = this.gameModel.playerManager.getAvailableGeneratorPower();
            const time = this.getSafeSpeedLevel(this.gameModel.playerManager.time); //倍速
            const maxPowerCost = this.getManualBuildMaxPowerCost(tbG?.type, time);
            if (power < maxPowerCost) {
                this._noPowerFun(requestId);
                return;
            }
            if (!this.deductLocalManualBuildSourceNum(request, tbG?.type, time)) {
                this.gameModel.pendingBuildRequests.delete(requestId);
                this.releaseReservedBuildTarget(request.targetKey);
                SoundManager.Instance.PlaySound(SoundID.notBuild);
                return;
            }
            const param: buildRequest = { 'id': data.itemId, 'source': data.sourceGuid, 'dest': dest };
            request.powerRequest = param;
            if (!this.gameModel.playerManager.reserveGeneratorPower(param, maxPowerCost)) {
                this.rollbackLocalManualBuildSourceNum(request);
                this._noPowerFun(requestId);
                return;
            }
            if (maxPowerCost > 0 && power >= 100 && power - maxPowerCost < 100) {
                this.requestStaminaRestoredSubscribeIfNeeded(power, maxPowerCost);
            }
            const testResponse = '';
            // createGameGeneratorBuildTestResponse({
            //     sourceItemId: Number(sourceCell?.item || data.itemId),
            //     sourceGuid: Number(sourceCell?.guid || data.sourceGuid),
            //     sourceGitemid: Number(sourceCell?.gitemid || request.sourceGitemid || 0),
            //     sourceNum: Number(sourceCell?.num || 0),
            //     sourceState: Number(sourceCell?.state || 0),
            //     sourceEndTime: Number(sourceCell?.end_time || 0),
            //     sourceType: Number(sourceCell?.type || ChessType.Common),
            //     targetGuid: dest,
            // });
            if (testResponse) {
                this._onTouchBuildSuccess(requestId, testResponse);
                return;
            }

            HttpManager.Instance.request<successResponse, buildRequest>(
                {
                    msgId: NetRequestCode.build,
                    param,
                },
                this._onTouchBuildSuccess.bind(this, requestId),
                this._onTouchBuildFailed.bind(this, requestId),
            );
        }
    }

    private _onSandSuccess(result: { response: successResponse; request: PendingSandRequest }) {
        const { response: data, request } = result;
        if (this.gameModel.pendingSandRequests.get(request.gitemid) !== request) {
            return;
        }
        const addList: PieceJsonPos[] = [];
        const addTimeList: number[] = [];
        const delList: PieceJsonPos[] = [];
        const sandCenter = { x: request.x, y: request.y };
        const responseMaps = this.gameModel.normalizeMapDataList(data['maps']);
        if (responseMaps.length > 0) {
            responseMaps.forEach((v: mapData) => {
                const itemData: TBItem | undefined = this.gameModel.TbItem.get(v['id']);

                if (itemData?.cate !== ItemCate.Prop) {
                    if (v['guid'] !== 0) {
                        const x = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? 0);
                        const y = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? 0);
                        addList.push({
                            y,
                            x,
                            item: v['id'],
                            mask: this.gameModel.getBoard()[y]?.[x]?.mask ?? 0,
                            guid: v['guid'],
                            gitemid: v['gitemid'],
                            num: v['num'],
                            state: v['state'],
                            end_time: v['end_time'],
                            type: v['type'],
                        });
                        addTimeList.push(v['gitemid']);
                    } else {
                        const { x, y } = sandCenter;
                        const boardCell = this.gameModel.getBoard()[y]?.[x];
                        if (boardCell?.gitemid !== request.gitemid || boardCell.item !== request.sourceItemId) {
                            return;
                        }
                        delList.push({
                            y,
                            x,
                            item: 0,
                            mask: boardCell?.mask ?? 0,
                            guid: boardCell?.guid || this.getBoardGuidByCoord(x, y),
                            gitemid: 0,
                            num: 0,
                            state: 0,
                            end_time: 0,
                            type: ChessType.Common,
                        });
                    }
                }
            });
        }
        if (addTimeList.length > 0) {
            this.gameModel.playerManager.clearIdTimestamp(
                addTimeList.map(id => this.gameModel.playerManager.getGitemTimerId(id)),
            );
        }
        if (delList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, {
                data: delList,
                cate: PieceActionType.Del,
                skipAutoGeneratorCheck: true,
            });
        }
        // 先清空并解锁已消耗的沙漏格，再让自动生成器选择落点。
        this.gameModel.pendingSandRequests.delete(request.gitemid);
        if (addList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, {
                data: addList,
                cate: PieceActionType.Create,
                auto: true,
                userOperation: true,
            });
        }
        if (delList.length > 0) {
            this.triggerAutoGeneratorsAroundEmptyCells(
                delList.map((cell: PieceJsonPos) => ({ x: cell.x, y: cell.y, isBubble: false })),
            );
        }
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        this.scheduleSandSuccessBoardEffects(sandCenter);
    }

    private showGeneratedPieceAirReward(options: ShowGeneratedPieceAirRewardOptions) {
        const { x, y, gitemid, airNumChange } = options;
        if (
            airNumChange === undefined ||
            !cc.isValid(this.node, true) ||
            !this.gameModel.airTime ||
            this.gameModel.airTag > this.gameModel.TbAirList.length
        ) {
            return;
        }
        const cell = this.gameModel.board[y]?.[x];
        if (
            !cell ||
            Number(cell.gitemid) !== Number(gitemid) ||
            this.gameModel.TbGeneratorData.get(cell.item)?.type === 4
        ) {
            return;
        }
        const sourceNode = this.getBoardItemIconNode(y, x);
        const destNode = this.getChildByUrl('orderScroll/view/content/Air/bj_icon_maisui_s');
        if (!sourceNode || !cc.isValid(sourceNode, true) || !destNode || !cc.isValid(destNode, true)) {
            return;
        }
        this.emitUI(UIControllerName.UIController_uiCommonGameIcon, { text: airNumChange, node: sourceNode, destNode });
    }

    private _onTouchBuildSuccess(requestId: number, data: successResponse) {
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        const request = this.gameModel.pendingBuildRequests.get(requestId);
        if (request?.powerRequest) {
            const hasPowerSnapshot = data['items']?.some(item => Number(item['id']) === Items.Power) === true;
            this.gameModel.playerManager.settleGeneratorPower(request.powerRequest, !hasPowerSnapshot, data);
        }
        this.gameModel.pendingBuildRequests.delete(requestId);
        if (!request) {
            return;
        }
        if (this.gameModel.boardRecovering || !cc.isValid(this.node, true)) {
            this.releaseReservedBuildTarget(request.targetKey);
            return;
        }
        this.setItems();
        SoundManager.Instance.PlaySound(SoundID.build);
        const oldAirNum = this.gameModel.airNum;
        let shouldShowAirDetail = false;
        if (data['air_drop_time']) {
            localStorage.setItem('airNum', '0');
            this.gameModel.setAirTime(data['air_drop_time']);
            this.emitUI(UIEventName.UIGame_setAirTime);
            this.emitUI(UIEventName.UIGame_setAir);
            shouldShowAirDetail = true;
        }
        const isAirDrop = this.gameModel.airTime;
        if (isAirDrop && data['air_drop'] !== null && data['air_drop'] >= 0) {
            this.gameModel.setAirNum(data['air_drop']);
            const tag = this.gameModel.airTag;
            if (tag <= this.gameModel.TbAirList.length) {
                const tagNum = this.gameModel.TbAir.get(tag)?.point;
                const num = this.gameModel.airNum;
                if (tagNum && num >= tagNum) {
                    shouldShowAirDetail = true;
                }
            }
            this.emitUI(UIEventName.UIGame_setAir);
        }
        if (shouldShowAirDetail) {
            this.emitUI(UIControllerName.UIAirDetail);
        }
        const newAirNum = this.gameModel.airNum;
        let queuedBuildTransition = false;
        const sourceGitemid =
            request.sourceGitemid ?? this.gameModel.maps.find(v => v['guid'] === request.sourceGuid)?.['gitemid'];
        const sourceItemByGitemid = sourceGitemid
            ? showMaps.find((v: mapData) => Number(v['gitemid'] || 0) === Number(sourceGitemid))
            : undefined;
        const sourceItem =
            sourceItemByGitemid ||
            showMaps.find(
                (v: mapData) =>
                    Number(v['id'] || 0) === Number(request.itemId) &&
                    (Number(v['guid'] || 0) === Number(request.sourceGuid) || Number(v['guid'] || 0) === 0),
            );
        const createItems = showMaps.filter((v: mapData) => v !== sourceItem && v['guid'] !== 0 && v['id'] !== 0);
        if (
            cc.isValid(this.node, true) &&
            this.node.activeInHierarchy &&
            createItems.some(item => {
                const itemData = this.gameModel.TbItem.get(Number(item['id']));
                return (
                    Number(item['guid']) > 0 &&
                    Number(item['gitemid']) > 0 &&
                    !!itemData &&
                    itemData.cate !== ItemCate.Prop
                );
            })
        ) {
            DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        }
        const localSourceNum = this.commitLocalManualBuildSourceNum(
            request,
            sourceItem ? Number(sourceItem['num']) : undefined,
        );
        const pendingExhaustedSource = this.getPendingManualBuildRequests(request).some(
            pending => pending.localSourceNumExhausted,
        );
        if (showMaps.length > 0) {
            this.playLuckyGeneratorResultSound(createItems);
            createItems.forEach((v: mapData) => {
                const itemData: TBItem | undefined = this.gameModel.TbItem.get(v['id']);
                if (itemData?.cate !== ItemCate.Prop) {
                    const targetPos = this.gameModel.TbBoardData.get(v['guid'])?.pos;
                    const targetX = Number(targetPos?.split('-')[1] ?? request.targetX);
                    const targetY = Number(targetPos?.split('-')[0] ?? request.targetY);
                    const airNumChange = isAirDrop && newAirNum !== oldAirNum ? newAirNum - oldAirNum : undefined;
                    const needsBuildTransition = !queuedBuildTransition;
                    if (needsBuildTransition) {
                        const isLuckyPiece = this.isLuckyCreatePiece(PieceActionType.Create, Number(v['type'] || 0));
                        this.touchMove.queueBuildTransition({
                            sourceItemPos: request.sourceItemPos,
                            sourceTopPos: request.sourceTopPos,
                            targetX,
                            targetY,
                            finishCallback: () => {
                                if (isLuckyPiece) {
                                    this.playLuckyCreateRevealAt(targetX, targetY, Number(v['type'] || 0));
                                }
                                this.scheduleChangeTaskMap([{ x: targetX, y: targetY }]);
                                this.showGeneratedPieceAirReward({
                                    x: targetX,
                                    y: targetY,
                                    gitemid: Number(v['gitemid']),
                                    airNumChange,
                                });
                            },
                            options: {
                                generatorPieceFlight: true,
                                generatorPieceFlightReadyAt: request.generatorPieceFlightReadyAt,
                                taskOkVisible: this.gameModel.getOrderNeedItemIds().has(Number(v['id'] || 0)),
                                trailEffectPath: ArtPath['FX_tongyongtw'].path,
                                luckyPieceFlight: isLuckyPiece,
                            },
                        });
                        queuedBuildTransition = true;
                    }
                    const dataXY = {
                        newX: targetX,
                        newY: targetY,
                        item: v['id'],
                        guid: v['guid'] ?? 0,
                        gitemid: v['gitemid'],
                        num: v['num'],
                        state: v['state'] ?? 0,
                        end_time: v['end_time'] ?? 0,
                        type: v['type'] ?? 0,
                        airNumChange: needsBuildTransition ? undefined : airNumChange,
                        userOperation: true,
                    };
                    //this.pieceCreate.pieveAdd(dataXY);
                    this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
                }
            });
            if (sourceItem && !pendingExhaustedSource) {
                if (sourceItem['guid'] !== 0) {
                    const sourcePos = this.gameModel.TbBoardData.get(sourceItem['guid'])?.pos;
                    const sourceX = Number(sourcePos?.split('-')[1] ?? request.sourceX);
                    const sourceY = Number(sourcePos?.split('-')[0] ?? request.sourceY);
                    const dataPrivate = {
                        newj: {
                            y: sourceY,
                            x: sourceX,
                            item: sourceItem['id'],
                            mask: 0,
                            guid: sourceItem['guid'],
                            gitemid: sourceItem['gitemid'],
                            num: localSourceNum ?? sourceItem['num'],
                            state: sourceItem['state'],
                            end_time: sourceItem['end_time'],
                            type: sourceItem['type'],
                        },
                        oldj: null,
                        newX: sourceX,
                        newY: sourceY,
                        cate: PieceActionType.Create,
                    };
                    this.emitUI(UIEventName.PieceCreate_privateEmit, {
                        dataPrivate,
                        auto: false,
                        userOperation: true,
                    });
                } else {
                    this.touchMove.clearDragArtifactsForDeletedCell(request.sourceX, request.sourceY);
                    const currPos = this.gameModel.getCurrGamePos();
                    if (currPos[0] === request.sourceX && currPos[1] === request.sourceY) {
                        this.emitUI(UIEventName.UIGame_revokeSelect, false);
                        this.emitUI(UIEventName.UIGame_setBottomDetail);
                    }
                    //this.pieceCreate.pieveDel({ newX: request.sourceX, newY: request.sourceY });
                    this.emitUI(UIEventName.PieceCreate_pieveDel, { newX: request.sourceX, newY: request.sourceY });
                }
            }
        }

        this.releaseReservedBuildTarget(request.targetKey);
        this.tryCompleteGuideTriggerAfterBuild(request, createItems);
        this.refreshGuideFromBuildResponse(data);
    }

    private tryCompleteGuideTriggerAfterBuild(request: PendingBuildRequest, createItems: mapData[]) {
        const guideTriggerId = Number(request.guideTriggerId || 0);
        if (guideTriggerId !== GuideTriggerFoodGeneratorID && guideTriggerId !== GuideTriggerGiftGeneratorID) {
            return;
        }
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const targetGeneratorId =
            guideTriggerId === GuideTriggerFoodGeneratorID
                ? guideModel.getGuideTriggerGeneratorItemId(guideTriggerId, 1)
                : this.getGuideTriggerTargetItemId(guideModel, guideTriggerId);
        if (
            targetGeneratorId > 0 &&
            Number(request.itemId || 0) === targetGeneratorId &&
            guideModel.hasGuideTrigger(guideTriggerId) &&
            createItems.length > 0
        ) {
            guideModel.netGuideTrigger(guideTriggerId);
        }
    }

    private refreshGuideFromBuildResponse(data: successResponse, localGuideStep?: number) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const currentGuide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        if (localGuideStep && currentGuide === localGuideStep) {
            guideModel.advanceGuideLocally(String(currentGuide + 1));
            return;
        }

        if (data['guide'] === undefined || data['guide'] === null) {
            return;
        }

        const guide = Number(data['guide']);
        guideModel.setGuideValue(guide.toString());
        if (guide >= ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue()) {
            return;
        }
        this.showGameGuideAfterBoardCreated();
    }

    private _onTouchBuildFailed(requestId: number, response: ErrorResponse) {
        const request = this.gameModel.pendingBuildRequests.get(requestId);
        ErrorMessage.reportBoardError(response, {
            scene: 'UIGame',
            operation: 'build',
            operationId: requestId,
            itemId: request?.itemId,
            gitemid: request?.sourceGitemid,
            sourceGuid: request?.sourceGuid,
        });
        this.gameModel.pendingBuildRequests.delete(requestId);
        if (request) {
            if (request.powerRequest) {
                this.gameModel.playerManager.settleGeneratorPower(request.powerRequest, false);
            }
            if (!this.gameModel.boardRecovering && cc.isValid(this.node, true)) {
                this.rollbackLocalManualBuildSourceNum(request);
            }
        }
        this.releaseReservedBuildTarget(request?.targetKey);
        if (cc.isValid(this.node, true)) this._httpFailed(response);
    }

    private onGeneratorPowerWaitFinished(state: GeneratorPowerState): void {
        if (state.owner !== this.gameModel.playerManager) {
            return;
        }
        const requested = this.powerBuyRequestedDuringWait;
        this.powerBuyRequestedDuringWait = false;
        if (!requested || !cc.isValid(this.node, true) || !this.node.activeInHierarchy) {
            return;
        }
        if (state.availablePower < this.getSafeSpeedLevel(this.gameModel.playerManager.time)) {
            this._noPowerFun();
        }
    }

    _noPowerFun(requestId?: number) {
        if (requestId !== undefined) {
            const request = this.gameModel.pendingBuildRequests.get(requestId);
            this.gameModel.pendingBuildRequests.delete(requestId);
            this.releaseReservedBuildTarget(request?.targetKey);
            const requiredPower = this.getSafeSpeedLevel(this.gameModel.playerManager.time);
            if (this.gameModel.playerManager.waitForGeneratorPower(requiredPower)) {
                this.powerBuyRequestedDuringWait = true;
                return;
            }
        }
        this.powerBuyRequestedDuringWait = false;
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            ActivityType.GiftPower,
        ) as activityItemData;
        if (saleBubbleTime) {
            const diffTime = this.gameModel.playerManager.getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            const end_time = saleBubbleTime['end_time'];
            const start_time = saleBubbleTime['start_time'];
            if (start_time <= currentTime && currentTime <= end_time) {
                this.emitUI(UIControllerName.UIController_UIGiftPower);
            } else {
                this.emitUI(UIControllerName.UIController_UIPowerBuy);
            }
        } else {
            this.emitUI(UIControllerName.UIController_UIPowerBuy);
        }
        SoundManager.Instance.PlaySound(SoundID.notBuild);
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (guideModel.hasGuideTrigger(GuideTriggerPowerBuyID)) {
            guideModel.showGuideTrigger(GuideTriggerPowerBuyID);
            return;
        }
    }

    /** 卖出回包：删除棋盘上的道具，并提示可撤销 */
    _onSellSuccess(request: SellRequestContext, data: successResponse) {
        this.sellRequesting = false;
        this.gameModel.playerManager.setSellPos({ x: request.sourceX, y: request.sourceY });
        const sellItemId = Number(data['item_id'] || request.itemId);
        SoundManager.Instance.PlaySound(
            sellItemId >= 43001 && sellItemId <= 43005
                ? SoundID.tiliChess
                : sellItemId >= 41001 && sellItemId <= 41004
                  ? SoundID.initGem
                  : SoundID.initCoin,
        );
        if (request.sourceGitemid) {
            this.gameModel.playerManager.clearIdTimestamp([
                this.gameModel.playerManager.getGitemTimerId(request.sourceGitemid),
            ]);
        }
        this.touchMove.clearDragArtifactsForDelete();
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        this.getChildByUrl('bottom/btnNode').children.forEach((v: cc.Node) => {
            v.active = false;
        });
        const curX = request.sourceX;
        const curY = request.sourceY;
        const canShowRevoke = request.showRevoke && !this.shouldHideSellRevokeAfterDelete(curX, curY);
        const dataXY = { newX: curX, newY: curY };
        //this.pieceCreate.pieveDel(dataXY);
        this.emitUI(UIEventName.PieceCreate_pieveDel, dataXY);
        if (canShowRevoke) {
            this.getChildByUrl('bottom/revoke').active = true;
            this.getChildByUrl('bottom/bgT').active = false;
            this.getChildByUrl('bottom/bgF').active = true;
            this.getChildByUrl('bottom/descLabel').active = false;
            this.getChildByUrl('bottom/emptyTip').active = false;
            this.getChildByUrl('bottom/revoke/labelNum').active = false;
            this.getChildByUrl('bottom/revoke/label').getComponent(cc.Label).string = '已被移除。';
            const itemoid = data['item_id'];
            if (itemoid) {
                const num = this.gameModel.TbItem.get(itemoid)?.price[0].num;
                const document = this.gameModel.TbItem.get(itemoid)?.document;
                const atlas = this.getItemAtlas(document);
                if (atlas) {
                    this.getChildByUrl('bottom/revoke/icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                        `${itemoid}`,
                    );
                }
                if (itemoid && num && num > 0) {
                    this.getChildByUrl('bottom/revoke/label').getComponent(cc.Label).string = '已被卖出。';
                    this.getChildByUrl('bottom/revoke/labelNum').active = true;
                    this.getChildByUrl('bottom/revoke/labelNum/label').getComponent(cc.Label).string = `-${num}`;
                }
            }
        }
        this.playSellRewardEffect({
            x: curX,
            y: curY,
            data,
            sellItemId,
        });
    }

    private _onSellFailed(request: SellRequestContext, response: ErrorResponse) {
        this.sellRequesting = false;
        this.rollbackLocalSellSourceNum(request);
        this._httpFailed(response);
    }

    protected getOrderShowReward(data: successResponse, itemId: number) {
        const showList = data.show || [];
        return showList.find((item: itemsData) => Number(item?.['id']) === itemId && Number(item?.['num'] || 0) > 0) as
            | itemsData
            | undefined;
    }

    private getGeneratorDeleteGuardWithWarehouse(itemData: TBItem): GeneratorDeleteGuard {
        if (itemData.cate !== ItemCate.Generator) {
            return { sameOrHigherCount: 0, highestGeneratorChess1Empty: false, hasProducingGenerator: false };
        }

        const myLevel = Number(itemData.level || 0);
        const mySeries = this.gameModel.TbGeneratorData.get(itemData.id)?.series;
        if (!myLevel || mySeries === undefined || mySeries === null) {
            return { sameOrHigherCount: 0, highestGeneratorChess1Empty: false, hasProducingGenerator: false };
        }

        let sameOrHigherCount = 0;
        let highestGeneratorLevel = -1;
        let highestGeneratorChess1Empty = false;
        let hasProducingGenerator = false;
        const addIfSameSeriesGenerator = (itemId: number, mask: number, type: number): void => {
            const generator = this.gameModel.TbGeneratorData.get(itemId);
            const item = this.gameModel.TbItem.get(itemId);
            const level = Number(item?.level || 0);
            if (
                item?.cate !== ItemCate.Generator ||
                generator?.series !== mySeries ||
                mask !== 0 ||
                type === ChessType.bubble ||
                type === ChessType.ice
            ) {
                return;
            }
            if (generator.pro > 0) {
                hasProducingGenerator = true;
            }
            if (level >= myLevel) {
                sameOrHigherCount++;
            }
            const generatorLevel = Number(generator.level || 0);
            if (generatorLevel > highestGeneratorLevel) {
                highestGeneratorLevel = generatorLevel;
                highestGeneratorChess1Empty = generator.chess1.length === 0;
            }
        };

        // 合成和移除会先更新 board，不能让尚未同步的 maps 放行旧生成器。
        this.gameModel.board.forEach(row => {
            row.forEach(cell => addIfSameSeriesGenerator(cell.item, cell.mask, cell.type));
        });

        this.gameModel.storeData.forEach((v: mapData) => {
            addIfSameSeriesGenerator(Number(v['id'] || 0), 0, Number(v['type'] || 0));
        });

        return { sameOrHigherCount, highestGeneratorChess1Empty, hasProducingGenerator };
    }

    /**
     * 刷新底部详情面板：根据当前选中的道具类型/配置，展示可用操作按钮。
     * - 普通道具(type=0)：可能显示卖出、加速（生成器）等
     * - 气泡道具(type=1)：显示戳破、购买等
     */
    setBottomDetail(data?: { itemId: number; guid: number }) {
        if (!data) {
            this.clearBottomDetail();
            return;
        }
        const { itemId, guid } = data;
        const itemDta = this.gameModel.TbItem.get(Number(itemId));
        const view: BottomDetailView = {
            selectionKey: '',
            title: itemDta?.name || '',
            description: itemDta?.desc || '',
            buttons: [],
            labels: {},
            delTime: false,
        };
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        const x = Number(this.gameModel.TbBoardData.get(guid)?.pos.split('-')[1]) || 0;
        const y = Number(this.gameModel.TbBoardData.get(guid)?.pos.split('-')[0]) || 0;
        const boardItem = this.gameModel.board[y]?.[x];
        const mapItem =
            this.gameModel.maps.find(v => Number(v['gitemid'] || 0) === Number(boardItem?.gitemid || 0)) ||
            this.gameModel.maps.find(v => Number(v['guid'] || 0) === Number(guid));
        // 合成等局部刷新会先更新 board，再异步补齐 maps。详情面板必须以当前格数据为准，
        // 否则 maps 尚未同步时会在隐藏全部按钮后提前 return，出现选中棋子但无删除/出售按钮。
        // 快照保留 maps 的协议键，覆盖字段同样使用字符串键，避免高级压缩后读回旧值。
        const thisItem =
            boardItem && boardItem.item
                ? Object.assign({}, mapItem, {
                      'id': boardItem.item,
                      'guid': boardItem.guid,
                      'gitemid': boardItem.gitemid,
                      'num': boardItem.num,
                      'state': boardItem.state,
                      'end_time': boardItem.end_time,
                      'type': boardItem.type,
                  })
                : mapItem;
        view.selectionKey = `${guid}:${thisItem?.['gitemid'] || 0}:${itemId}:${thisItem?.['type'] || 0}`;
        if (boardItem?.mask === 1) {
            this.applyBottomDetailView(view);
            return;
        }
        //1是气泡，0是棋子 生成器 2:冰冻
        if (!thisItem) {
            this.applyBottomDetailView(view);
            return;
        }
        const isBubble = Number(thisItem['type']) === ChessType.bubble;
        const bubbleBuyNum = this.setSaleBubbleBottomOldNum(itemId, isBubble);
        view.labels['speed/name'] = isBubble ? '购买' : '加速';
        const remainingTime = Number(thisItem['end_time'] || 0) - currentTime;
        const setCountdown = (num: string) => {
            const seconds = Math.max(0, Math.ceil(remainingTime));
            if (seconds > 0) view.buttons.push('speed');
            view.labels['speed/time'] = seconds > 0 ? util.formatTimeZ(seconds, false) : '';
            view.labels['speed/num'] = seconds > 0 ? (isBubble ? num : this.getGeneratorSpeedCostText(num)) : '';
        };
        const setBuildAd = (visible: boolean) => {
            view.ad = { eventName: UIEventName.UIGame_buildCdSkinHttp, argument: `${itemId}-${guid}` };
            if (visible) view.buttons.push('ad');
            this.gameModel.buyGid = thisItem['gitemid'];
        };
        if (thisItem['type'] === 0 || thisItem['type'] === 9 || thisItem['type'] === 10) {
            if (!itemDta) {
                this.applyBottomDetailView(view);
                return;
            }

            if (itemDta.cate === ItemCate.SynthesisProp) {
                this.applyBottomDetailView(view);
                return;
            }
            const generatorDeleteGuard = this.getGeneratorDeleteGuardWithWarehouse(itemDta);
            const canSellGenerator =
                itemDta.cate !== ItemCate.Generator ||
                (generatorDeleteGuard.sameOrHigherCount > 1 && generatorDeleteGuard.hasProducingGenerator);
            if (itemDta.price.length > 0 && canSellGenerator) {
                //显示图标 金币或者删除
                if (itemDta.price[0].num === 0) {
                    // === 0 显示删除图标
                    if (!generatorDeleteGuard.highestGeneratorChess1Empty) {
                        view.buttons.push('del');
                    }
                } else {
                    // !== 0 显示金币图标
                    view.buttons.push('sell');
                    if (itemDta.price.length > 0) {
                        view.labels['sell/num'] = `${itemDta.price[0].num}`;
                    }
                }
            }
            const genType = this.gameModel.TbGeneratorData.get(itemId)?.type;
            const manNum = this.gameModel.TbGeneratorData.get(itemId)?.ttl_amount;
            const time = this.gameModel.TbGeneratorData.get(itemId)?.time ?? 0;
            const maxNum = this.gameModel.TbGeneratorData.get(itemId)?.ttl_amount || 0;
            if (genType === 4) {
                //宝箱
                if (thisItem['num'] === 0) {
                    //打开前
                    view.description += '点击打开！';
                    view.buttons.push('open');
                    view.labels['open/time'] = util.timestampToDateTime(time, false);
                } else if (
                    this.canSpeedUpGenerator(itemId) &&
                    remainingTime > 0 &&
                    thisItem['type'] === 0 &&
                    thisItem['num'] === manNum
                ) {
                    //打开中
                    view.description += '正在开启中！';
                    const nowTime = Math.ceil(remainingTime);
                    setCountdown(Math.ceil(this.gemCost(nowTime, itemId)).toString());
                    setBuildAd(this.canShowGeneratorAd(nowTime, itemId));
                } else {
                    //打开后
                }
            } else {
                const nowTime = remainingTime;
                if (
                    (itemDta.cate === ItemCate.Generator || itemDta.cate === ItemCate.Prop) &&
                    this.canSpeedUpGenerator(itemId) &&
                    nowTime > 0 &&
                    thisItem['num'] < maxNum &&
                    thisItem['num'] === 0
                ) {
                    const num = nowTime ? Math.ceil(this.gemCost(Number(nowTime), thisItem['id'])).toString() : '';
                    setCountdown(num);
                    if (itemDta.cate === ItemCate.Generator) {
                        setBuildAd(this.canShowGeneratorAd(nowTime, itemId));
                    } else {
                        const buildCountMax =
                            NetConfig.getInstance().adSpeedupMax ?? this.gameModel.TbGlobal?.ad_speedup ?? 3;
                        const buildCount = this.gameModel.buildCount;
                        setBuildAd(nowTime <= 600 && this.hasBoardAdQuota() && buildCount < buildCountMax);
                    }
                }
            }
            if (itemId === Items.shears) {
                view.buttons.push('useNum');
                view.labels['useNum/num'] = thisItem['num'].toString();
            }
        } else if (thisItem['type'] === 1) {
            const TbBubble = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBubble().get(Number(itemId));
            if (!TbBubble) {
                this.applyBottomDetailView(view);
                return;
            }
            view.description = this.gameModel.TbBubble.get(Number(itemId))?.desc || '';
            view.buttons.push('puncture');
            const num = bubbleBuyNum;
            if (remainingTime > 0) {
                if (num) setCountdown(num.toString());
                const bubbleGitemid = Number(thisItem['gitemid'] || 0);
                if (bubbleGitemid) {
                    view.ad = { eventName: UIEventName.UIGame_buySkinHttp, argument: bubbleGitemid.toString() };
                    if (this.canShowBubbleAd(itemId, num)) view.buttons.push('ad');
                }
            }
        } else if (thisItem['type'] === 2) {
            view.buttons.push('del');
            view.description = this.gameModel.TbIce.get(Number(itemId))?.desc || '';
            view.labels['speed/time'] = '';
            const nowTime = remainingTime;
            view.delTime = true;
            view.labels['del/time'] = nowTime ? util.formatTimeZ(Number(nowTime), false) : '';
        }
        this.applyBottomDetailView(view);
    }

    private setBottomDetailActive(path: string, active: boolean) {
        const node = this.getChildByUrl(`bottom/${path}`);
        if (node && node.active !== active) node.active = active;
    }

    private setBottomDetailLabel(path: string, value: string) {
        const label = this.getChildByUrl(`bottom/${path}`)?.getComponent(cc.Label);
        if (label && label.string !== value) label.string = value;
    }

    private applyBottomDetailView(view: BottomDetailView) {
        const changedSelection = this.bottomDetailState.selectionKey !== view.selectionKey;
        this.bottomDetailState = { selectionKey: view.selectionKey, ad: view.ad };
        this.setBottomDetailLabel('descLabel/Label', '');
        this.setBottomDetailLabel('itemTitle/name', view.title);
        this.setBottomDetailActive('emptyTip', false);
        this.setBottomDetailActive('descLabel', true);
        this.setBottomDetailActive('bgT', true);
        this.setBottomDetailActive('bgF', false);
        this.setBottomDetailActive('itemTitle', true);
        this.setBottomDetailActive('revoke', false);
        this.getChildByUrl('bottom/btnNode').children.forEach(button => {
            const visible = view.buttons.indexOf(button.name) >= 0 && (button.name !== 'ad' || !util.isAppPCGame());
            if (changedSelection || (button.active && !visible)) this.resetBottomButtonEffect(button);
            if (button.active !== visible) button.active = visible;
        });
        this.setBottomDetailActive('btnNode/del/time', view.delTime);
        Object.keys(view.labels).forEach(path => this.setBottomDetailLabel(`btnNode/${path}`, view.labels[path]));
        const description = this.getChildByUrl('bottom/descLabel').getComponent(cc.RichText);
        if (description.fontSize !== 23) description.fontSize = 23;
        this.refreshBottomDescMaxWidth();
        if (description.string !== view.description) description.string = view.description;
    }

    private hideBottomAdButton(): void {
        const button = this.getChildByUrl('bottom/btnNode/ad');
        if (!button?.active) return;
        this.resetBottomButtonEffect(button);
        button.active = false;
        this.refreshBottomDescMaxWidth();
    }

    private onBottomDetailAdClick() {
        const action = this.bottomDetailState.ad;
        if (!action || !this.getChildByUrl('bottom/btnNode/ad')?.active) return;
        this.onClickAd(action.eventName, action.argument);
    }

    private refreshBottomDescMaxWidth() {
        const btnNum = this.getChildByUrl('bottom/btnNode').children.filter((node: cc.Node) => node.active).length;
        const allWidth = this.getChildByUrl('bottom/bgF').width;
        const description = this.getChildByUrl('bottom/descLabel').getComponent(cc.RichText);
        const width = allWidth - btnNum * (66 + 5) - 50;
        if (description.maxWidth !== width) description.maxWidth = width;
    }

    private canSpeedUpGenerator(itemId: number) {
        const generator = this.gameModel.TbGeneratorData.get(itemId);
        return !!generator && generator.time > 0 && generator.type !== 6 && generator.type !== 7;
    }

    private hasBoardAdQuota(): boolean {
        return DataManager.getInstance().canAd !== 0 && this.gameModel.playerManager.ad < NetConfig.getInstance().adMax;
    }

    private canShowBubbleAd(itemId: number, price: number | undefined): boolean {
        const limit = NetConfig.getInstance().adBubbleMax ?? this.gameModel.TbGlobal?.ad_bubble ?? 3;
        return (
            !!price &&
            price <= 600 &&
            !util.isAppPCGame() &&
            !!this.gameModel.TbBubble.get(itemId)?.ad &&
            this.gameModel.bubbleCount < limit &&
            this.hasBoardAdQuota()
        );
    }

    private canShowGeneratorAd(remaining: number, itemId: number) {
        const buildCountMax = NetConfig.getInstance().adSpeedupMax ?? this.gameModel.TbGlobal?.ad_speedup ?? 3;
        const remainingSeconds = Number(remaining);
        return (
            !util.isAppPCGame() &&
            this.canSpeedUpGenerator(itemId) &&
            itemId !== 47046 &&
            remainingSeconds > 0 &&
            remainingSeconds <= 600 &&
            this.hasBoardAdQuota() &&
            this.gameModel.buildCount < buildCountMax
        );
    }

    private setGeneratorAdVisible(remaining: number, itemId = 0) {
        const visible = this.canShowGeneratorAd(remaining, itemId);
        this.setBottomDetailActive('btnNode/ad', visible);
        return visible;
    }

    private getGeneratorSpeedCostText(cost: string): string {
        return cost;
    }

    setTimeBottom(endTime: number, num: string) {
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        const nowTime = Math.max(0, Math.ceil(endTime - currentTime));
        const hasCountdown = nowTime > 0;
        this.getChildByUrl('bottom/btnNode/speed').active = hasCountdown;
        this.getChildByUrl('bottom/btnNode/speed/time').getComponent(cc.Label).string = hasCountdown
            ? util.formatTimeZ(nowTime, false)
            : '';
        const [currentX, currentY] = this.gameModel.getCurrGamePos();
        const item = this.gameModel.getBoard()[currentY]?.[currentX];
        this.getChildByUrl('bottom/btnNode/speed/num').getComponent(cc.Label).string = hasCountdown
            ? item?.type === ChessType.bubble
                ? num
                : this.getGeneratorSpeedCostText(num)
            : '';
        this.refreshBottomDescMaxWidth();
    }

    gemCost(time: number, itemId: number): number {
        const tbGTime = this.gameModel.TbGeneratorData.get(itemId)?.time;
        if (!tbGTime) {
            return 0;
        }
        const tbGem = ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbGem_costList()
            .find(v => v.time >= tbGTime);
        if (!tbGem) {
            return 0;
        }
        const nNeedDiamond = (tbGem.gem / tbGem.time) * time;
        return nNeedDiamond;
    }

    /** 清空底部详情面板，并重置当前选中格 */
    clearBottomDetail() {
        this.resetBtnNodeEffects();
        this.bottomDetailState = { selectionKey: '' };
        this.setBottomDetailActive('revoke', false);
        this.setBottomDetailActive('bgT', false);
        this.setBottomDetailActive('bgF', true);
        this.setBottomDetailActive('itemTitle', false);
        this.setBottomDetailLabel('itemTitle/name', '');
        this.setBottomDetailLabel('descLabel/Label', '');
        // this.getChildByUrl("bottom/itemTitle/tip").active = false
        this.setBottomDetailActive('descLabel', false);
        const emptyTip = this.getChildByUrl('bottom/emptyTip');
        emptyTip.active = true;
        const emptyTipLabel = emptyTip.getComponent(cc.Label);
        emptyTipLabel.fontSize = 28;
        emptyTipLabel.string = '点击棋子在此查看详情';
        this.getChildByUrl('bottom/btnNode').children.forEach((v: cc.Node) => {
            v.active = false;
        });
        this.refreshBottomDescMaxWidth();
        this.gameModel.setCurrGamePos(-1, -1);
    }

    private resetBtnNodeEffects() {
        const btnNode = this.getChildByUrl('bottom/btnNode');
        if (!btnNode || !cc.isValid(btnNode)) {
            return;
        }
        btnNode.children.forEach((node: cc.Node) => {
            this.resetBottomButtonEffect(node);
        });
    }

    private resetBottomButtonEffect(node: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        if (node.scaleX !== 1 || node.scaleY !== 1) node.setScale(1);
        this.stopBtnNodeChildAnimation(node, 'FX_shanguang');
    }

    private stopBtnNodeChildAnimation(btn: cc.Node, childName: string) {
        if (!btn || !cc.isValid(btn)) {
            return;
        }
        const effectNode = btn.getChildByName(childName) as BottomButtonEffectNode;
        if (!effectNode || !cc.isValid(effectNode)) {
            return;
        }
        const anim = effectNode.getComponent(cc.Animation);
        const finished = effectNode.__bottomButtonFinished;
        effectNode.__bottomButtonFinished = undefined;
        if (anim && cc.isValid(anim)) {
            if (finished) anim.off('finished', finished, this);
            anim.stop();
        }
        if (effectNode.active) effectNode.active = false;
    }

    private playBtnNodeChildAnimation(btn: cc.Node, childName: string, clipName: string) {
        const effectNode = btn.getChildByName(childName) as BottomButtonEffectNode;
        if (!effectNode) {
            return;
        }
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            return;
        }
        this.stopBtnNodeChildAnimation(btn, childName);
        effectNode.active = true;
        const finished = () => {
            anim.off('finished', finished, this);
            if (!cc.isValid(effectNode, true) || effectNode.__bottomButtonFinished !== finished) return;
            effectNode.__bottomButtonFinished = undefined;
            effectNode.active = false;
        };
        effectNode.__bottomButtonFinished = finished;
        anim.on('finished', finished, this);
        if (anim.getAnimationState(clipName)) {
            anim.play(clipName);
        } else {
            anim.play();
        }
    }

    private playBtnNodeEffect(data?: { name: string; type?: 'scale'; scale?: number; duration?: number }) {
        if (!data?.name) {
            return;
        }
        if (GameBoardEffect.isEffectDisabled()) {
            this.resetBtnNodeEffects();
            return;
        }
        const btn = this.getChildByUrl(`bottom/btnNode/${data.name}`);
        if (!btn || !btn.active) {
            return;
        }
        if (data.name === 'speed') {
            this.playBtnNodeChildAnimation(btn, 'FX_shanguang', 'SG');
        }
        switch (data.type || 'scale') {
            case 'scale':
                cc.Tween.stopAllByTarget(btn);
                btn.setScale(1);
                cc.tween(btn)
                    .to(data.duration ?? 0.1, { scale: data.scale ?? 1.04 })
                    .to(0.1, { scale: 1.0 })
                    .start();
                break;
        }
    }

    /** 将当前选中道具放入仓库（容量/类型校验后请求后端 putin） */
    setGowarehouse() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const storeNum = this.gameModel.storeData.length;
        const storeMaxNum = this.gameModel.store_count;
        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        if (storeNum >= storeMaxNum) {
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerWarehouseID, expectedStep: 1 });
            this.rollbackWarehouseTransitionWithTip('仓库已满', curX, curY);
            return;
        }
        const currentCell = this.gameModel.board[curY]?.[curX];
        if (curX === -1 || curY === -1 || !currentCell) {
            this.rollbackWarehouseTransition();
            return;
        }

        const guid = currentCell.guid;
        const gitemid = currentCell.gitemid;
        if (!this.gameModel.canStoreBoardPiece(currentCell)) {
            this.rollbackWarehouseTransitionWithTip('无法存储', curX, curY);
            return;
        }

        if (curX !== -1 && curY !== -1 && this.gameModel.board[curY][curX]) {
            //提交服务器
            HttpManager.Instance.request<successResponse, gowarehouseRequest>(
                {
                    msgId: NetRequestCode.gowarehouse,
                    param: { 'item': gitemid, 'source': guid },
                },
                this._onGowarehouseSuccess.bind(this),
                this._onGowarehouseFailed.bind(this),
            );
        }
    }

    /** 放入仓库回包：更新仓库缓存并从棋盘移除该道具 */
    _onGowarehouseSuccess(data: successResponse) {
        SoundManager.Instance.PlaySound(SoundID.goHouse);
        this.gameModel.applyFactorySnapshot(data);
        const responseStore = this.gameModel.normalizeMapDataList(data['store']);
        if (responseStore.length > 0) {
            this.gameModel.setStoreData([...this.gameModel.storeData, ...responseStore]);
        }

        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        const dataXY = { newX: curX, newY: curY };

        //this.pieceCreate.pieveDel(dataXY); //删除棋盘上的道具 会调用map接口
        this.emitUI(UIEventName.PieceCreate_pieveDel, dataXY);
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        this.emitUI(UIEventName.UIGame_WarehousePutSuccess);
    }

    /** 放入仓库失败：撤销入仓过渡表现，并保留原棋盘/选中状态。 */
    _onGowarehouseFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.rollbackWarehouseTransition();
        this._httpFailed(response);
    }

    /** recall 回包：把道具补回棋盘，并刷新订单/选中状态 */
    _onRevokeSuccess(data: successResponse) {
        const xPos = this.gameModel.playerManager.sellPos.x;
        const yPos = this.gameModel.playerManager.sellPos.y;
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        if (showMaps.length > 0) {
            showMaps.forEach((v: mapData) => {
                const dataXY = {
                    newX: xPos,
                    newY: yPos,
                    item: v['id'],
                    guid: v['guid'] ?? 0,
                    gitemid: v['gitemid'] ?? 0,
                    num: v['num'],
                    state: v['state'],
                    end_time: v['end_time'],
                    type: v['type'] ?? 0,
                    playRevokeCreateTween: true,
                    userOperation: true,
                };
                //this.pieceCreate.pieveAdd(dataXY);
                this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
                this.setBottomDetail({ itemId: v['id'], guid: v['guid'] });
            });
        }
        this.gameModel.setCurrGamePos(xPos, yPos);
        this.emitUI(UIEventName.UIGame_revokeSelect, true);
    }

    private tearSkinHttp(data?: BubbleRequestData) {
        if (this.gameModel.boardRecovering) return;
        const target = this.resolveBubbleRequestTarget(data);
        if (!target) {
            return;
        }
        const curX = target.x;
        const curY = target.y;
        const currentCell = target.cell;
        const gitemid = currentCell.gitemid;
        if (this.pendingBubbleAds.has(gitemid)) return;
        const bubbleSourceGuidSet = this.createBubbleSourceGuidSet([currentCell]);
        const rollbackData = this.createBoardRollbackData(curX, curY);
        const dataXY = {
            newX: curX,
            newY: curY,
        };

        this.playBubblePunctureEffect({
            x: curX,
            y: curY,
            sourceGitemid: gitemid,
            sourceGuid: Number(currentCell.guid || 0),
        });
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        this.setBottomDetail();
        //this.pieceCreate.pieveDel(dataXY);
        this.emitUI(UIEventName.PieceCreate_pieveDel, dataXY);
        this.gameModel.requestBoardMutation<successResponse, tearRequest>(
            {
                msgId: NetRequestCode.tear,
                param: { 'gitemlist': gitemid.toString() },
            },
            (response: successResponse) =>
                this._onTearSuccess(response, {
                    sourceGitemids: [gitemid],
                    bubbleSourceGuidSet,
                    bubbleSourceGitemids: new Set([gitemid]),
                    userOperation: true,
                }),
            this.rollbackDeletedPieces.bind(this, rollbackData ? [rollbackData] : []),
        );
    }

    private buySkinHttp(data?: BubbleRequestData) {
        if (this.gameModel.boardRecovering) return;
        const status = typeof data === 'string' ? '' : data?.status || '';
        const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const completeGuideTriggerBubble = guideDataModel.hasGuideTrigger(GuideTriggerBubbleID);
        const needGemPayment = status !== 'isAd' && !completeGuideTriggerBubble;
        const target = this.resolveBubbleRequestTarget(data);
        if (!target) {
            return;
        }
        const curX = target.x;
        const curY = target.y;
        const item = target.cell;
        const gitemid = item.gitemid;
        if (this.pendingBubbleAds.has(gitemid) && status !== 'isAd') return;
        if (needGemPayment) {
            const needDiamond = Number(this.getSaleBubbleBuyNum(item.item)) || 0;
            const item10001 = this.gameModel.playerManager.getItemNum(10001);
            if (item10001 < needDiamond) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足' });
                return;
            }
        }
        const bubbleSourceGuidSet = this.createBubbleSourceGuidSet([item]);
        const requestContext: BubbleRequestContext = {
            sourceGuid: item.guid,
            sourceGitemid: gitemid,
            bubbleSourceGuidSet,
            completeGuideTriggerBubble,
            driftScoreEligible: needGemPayment,
        };
        const requestBuy = () => {
            this.gameModel.requestBoardMutation<successResponse, buyRequest>(
                {
                    msgId: NetRequestCode.buy,
                    param: { 'id': gitemid, 'cate': status === 'isAd' ? 1 : 0 },
                    waitHttpCommonPush: needGemPayment,
                },
                (response: successResponse) => {
                    try {
                        this._onBuySuccess(response, requestContext);
                    } finally {
                        this.pendingBubbleAds.delete(gitemid);
                    }
                },
                (response: ErrorResponse) => {
                    this.pendingBubbleAds.delete(gitemid);
                    this._onBuyFailedWithBubbleEffect(curX, curY, response);
                },
            );
        };
        if (status === 'isAd') {
            const bubbleCount = this.gameModel.bubbleCount;
            this.gameModel.setBubbleCount(bubbleCount + 1);
            SoundManager.Instance.PlaySound(SoundID.initGem);
        }

        this.playBubblePunctureEffect({
            x: curX,
            y: curY,
            sourceGitemid: gitemid,
            sourceGuid: Number(item.guid || 0),
            kind: 'purchase',
        });
        requestBuy();
    }

    private buildCdSkinHttp(data: { name: string; status?: string; free?: boolean; guideTriggerId?: number }) {
        if (this.gameModel.boardRecovering) return;
        const { name, status, free = false, guideTriggerId = 0 } = data;
        const id = Number(name.split('-')[0]);
        const source = Number(name.split('-')[1]);
        if (status !== 'isAd' && !free) {
            const pos = this.gameModel.TbBoardData.get(source)?.pos?.split('-');
            const boardItem = pos?.length === 2 ? this.gameModel.board[Number(pos[0])]?.[Number(pos[1])] : undefined;
            const mapItem = this.gameModel.maps.find(
                v => Number(v['guid'] || 0) === source && Number(v['id'] || 0) === id,
            );
            const targetEndTime =
                boardItem && Number(boardItem.item || 0) === id ? boardItem.end_time : mapItem?.['end_time'];
            const remainingTime = Math.max(
                0,
                Math.ceil(Number(targetEndTime || 0) - this.gameModel.playerManager.getCurrentServerTime()),
            );
            const needGem = Math.ceil(this.gemCost(remainingTime, id));
            const item10001 = this.gameModel.playerManager.getItemNum(10001);
            if (item10001 < needGem) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足' });
                return;
            }
        }
        if (status === 'isAd') {
            const buildAD = this.gameModel.buildCount;
            this.gameModel.setBuildCount(buildAD + 1);
        }

        HttpManager.Instance.request<successResponse, buildRequest>(
            {
                msgId: NetRequestCode.buildCd,
                param: { 'id': id, 'source': source, 'cate': status === 'isAd' ? 1 : 0 },
            },
            response =>
                this._onBuildCdSuccess(response, {
                    sourceItemId: id,
                    guideTriggerId,
                    isGemPayment: status !== 'isAd' && !free,
                }),
            this._httpFailed.bind(this),
        );
    }

    _onBuildCdSuccess(data: successResponse, guideContext?: BuildCdGuideContext) {
        this.emitUI(UIEventName.UIGame_setItems);
        const acceleratedGitemid = Number(this.gameModel.buyGid || 0);
        if (acceleratedGitemid) {
            this.gameModel.playerManager.clearIdTimestamp([
                this.gameModel.playerManager.getGitemTimerId(acceleratedGitemid),
            ]);
            const localMapItem = this.gameModel.maps.find(v => Number(v['gitemid'] || 0) === acceleratedGitemid);
            if (localMapItem) {
                localMapItem['end_time'] = 0;
            }
            const curX = this.gameModel.getCurrGamePos()[0];
            const curY = this.gameModel.getCurrGamePos()[1];
            const selectedItem = this.gameModel.board[curY]?.[curX];
            if (Number(selectedItem?.gitemid || 0) === acceleratedGitemid) {
                selectedItem.end_time = 0;
            }
        }
        const speedNode = this.getChildByUrl('bottom/btnNode/speed');
        speedNode.active = false;
        speedNode.getChildByName('time').getComponent(cc.Label).string = '';
        speedNode.getChildByName('num').getComponent(cc.Label).string = '';
        const responseMaps = [
            ...this.gameModel.normalizeMapDataList(data['maps']),
            ...this.gameModel.normalizeMapDataList(data['show_maps']),
        ];
        const changeItem = responseMaps.find(v => Number(v['gitemid'] || 0) === acceleratedGitemid);
        const xPos = Number(this.gameModel.TbBoardData.get(changeItem?.['guid'] ?? 0)?.pos.split('-')[1] ?? 0);
        const yPos = Number(this.gameModel.TbBoardData.get(changeItem?.['guid'] ?? 0)?.pos.split('-')[0] ?? 0);
        const isAuto = this.gameModel.TbGeneratorData.get(Number(changeItem?.['id']))?.type === 2;
        if (changeItem) {
            let newj;
            if (changeItem['guid'] !== 0) {
                newj = {
                    y: yPos,
                    x: xPos,
                    item: changeItem['id'],
                    mask: 0,
                    guid: changeItem['guid'],
                    gitemid: changeItem['gitemid'],
                    num: changeItem['num'],
                    state: changeItem['state'],
                    end_time: changeItem['end_time'],
                    type: changeItem['type'],
                };
                const dataPrivate = { newj, oldj: null, newX: xPos, newY: yPos, cate: PieceActionType.Create };
                //this.pieceCreate.privateEmit(dataPrivate, isAuto);
                this.emitUI(UIEventName.PieceCreate_privateEmit, {
                    dataPrivate,
                    auto: isAuto,
                    userOperation: true,
                });
                this.setBottomDetail({ itemId: changeItem['id'], guid: changeItem['guid'] });
                this.scheduleOnce(() => {
                    if (isRedChestItemId(Number(guideContext?.sourceItemId || 0))) {
                        SoundManager.Instance.PlaySound(SoundID.redChestSpeedComplete);
                    } else if (guideContext?.isGemPayment && isGreenChestItemId(guideContext.sourceItemId)) {
                        SoundManager.Instance.PlaySound(SoundID.initGem);
                    }
                    GameBoardEffect.playBuildCdSuccessEffect(this, this.getBoardTopCellNode(yPos, xPos));
                    this.playBuildCdSuccessItemScale(yPos, xPos);
                }, 0);
            }
        }
        this.setGeneratorAdVisible(0);
        this.tryCompleteGuideTriggerAfterBuildCd(guideContext);
        this.refreshGuideFromBuildResponse(data);
    }

    private tryCompleteGuideTriggerAfterBuildCd(guideContext?: BuildCdGuideContext) {
        if (guideContext?.guideTriggerId !== GuideTriggerGiftSpeedID) {
            return;
        }
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const targetItemId = this.getGuideTriggerTargetItemId(guideModel, GuideTriggerGiftSpeedID);
        if (
            targetItemId > 0 &&
            guideContext.sourceItemId === targetItemId &&
            guideModel.hasGuideTrigger(GuideTriggerGiftSpeedID)
        ) {
            guideModel.netGuideTrigger(GuideTriggerGiftSpeedID);
        }
    }

    /** buy 回包：清理对应的倒计时索引，并根据 show_maps 更新棋盘 */
    _onBuySuccess(data: successResponse, context: BubbleRequestContext) {
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        this.emitUI(UIEventName.UIGame_setItems);
        const target = this.findBubbleBoardCellByGitemid(context.sourceGitemid);
        if (target && context.driftScoreEligible) {
            this.onDriftBoardScore({ response: data, x: target.x, y: target.y });
        }
        const currPos = this.gameModel.getCurrGamePos();
        const selectedSource = !!target && currPos[0] === target.x && currPos[1] === target.y;
        if (target) {
            this.emitUI(UIEventName.PieceCreate_pieveDel, { newX: target.x, newY: target.y });
        }
        this.gameModel.playerManager.clearIdTimestamp([
            this.gameModel.playerManager.getGitemTimerId(context.sourceGitemid),
        ]);
        if (showMaps.length > 0) {
            showMaps.forEach((v: mapData) => {
                const xPos = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[1]);
                const yPos = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[0]);
                const isBubbleResult = Number(v['guid'] || 0) === context.sourceGuid;
                const dataXY = {
                    newX: xPos,
                    newY: yPos,
                    item: v['id'],
                    guid: v['guid'] ?? 0,
                    gitemid: v['gitemid'] ?? 0,
                    num: v['num'],
                    state: v['state'],
                    end_time: v['end_time'],
                    type: this.resolveBubbleResultType(v, context.bubbleSourceGuidSet),
                    playCreateRevealTween: isBubbleResult ? false : undefined,
                    userOperation: true,
                };
                //this.pieceCreate.pieveAdd(dataXY);
                this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
                if (selectedSource && Number(v['guid'] || 0) === context.sourceGuid) {
                    this.setBottomDetail({ itemId: v['id'], guid: v['guid'] });
                }
            });
        }
        this.markBubblePunctureResultReady(context.sourceGitemid, showMaps);
        if (context.completeGuideTriggerBubble) {
            const guideDataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
            guideDataModel.completeGuideTriggerLocally(GuideTriggerBubbleID);
        }
    }

    protected getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    protected getBoardItemSpriteFrame(itemId: number, document?: string): cc.SpriteFrame | null {
        return (
            ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(`${itemId}`, document) ||
            ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(`${itemId}`)
        );
    }

    protected getItemSpriteFrame(itemId: number, document?: string): cc.SpriteFrame | null {
        return this.getBoardItemSpriteFrame(itemId, document);
    }

    async boxOpen(data: { itemId: number; sourceX: number; sourceY: number }) {
        if (this.gameModel.boardRecovering) return;
        const { itemId, sourceX, sourceY } = data;
        const genData = this.gameModel.TbGeneratorData.get(Number(itemId));
        const json = {
            itemId1: 0,
            itemId2: 0,
            itemId3: 0,
            callBack: UIEventName.UIGame_boxOpenSkinHttp,
            argument: [sourceX, sourceY].toString(),
        };
        if (genData?.type === 6) {
            this.gameModel.boxOpenPos = [sourceX, sourceY];
            const items = genData.chess1;
            json.itemId1 = items[0].id;
            json.itemId2 = items[1].id;
            json.itemId3 = items[2].id;
            this.emitUI(UIControllerName.UIChooseTip, json);
            return;
        }
        if (genData?.type === 7) {
            if (this.type7BoxInfoLocked) {
                return;
            }
            this.type7BoxInfoLocked = true;
            this.gameModel.boxOpenPos = [sourceX, sourceY];
            const gitemid = this.gameModel.board[sourceY][sourceX].gitemid;

            this.gameModel.netBoxInfo(gitemid, () => this.releaseType7BoxInfoLock());
            return;
        }
    }

    private releaseType7BoxInfoLock() {
        this.type7BoxInfoLocked = false;
    }

    private beginManualBoxBuildRequest(x: number, y: number) {
        const sourceCell = this.gameModel.board[y]?.[x];
        if (!sourceCell) {
            return undefined;
        }
        const request: PendingBuildRequest = {
            sourceX: x,
            sourceY: y,
            targetX: x,
            targetY: y,
            itemId: Number(sourceCell.item || 0),
            sourceGuid: Number(sourceCell.guid || 0),
            sourceItemPos: cc.v2(),
            sourceTopPos: cc.v2(),
            requestId: 0,
            targetKey: '',
            sourceGitemid: Number(sourceCell.gitemid || 0),
        };
        const currentNum = Math.max(0, Math.floor(Number(sourceCell.num) || 0));
        if (currentNum <= 0) {
            SoundManager.Instance.PlaySound(SoundID.notBuild);
            return undefined;
        }
        request.localSourceNumBase = currentNum;
        request.localSourceNumCost = 1;
        this.setLocalManualBuildSourceNum(request, currentNum - 1);
        return request;
    }

    async boxOpenSkinHttp(data: { pos: string; itemId: number }) {
        if (this.gameModel.boardRecovering) return;
        const { pos, itemId } = data;
        const x = Number(pos.split(',')[0]);
        const y: number = Number(pos.split(',')[1]);
        const itemData = this.gameModel.board[y][x];
        if (itemData) {
            const genData = this.gameModel.TbGeneratorData.get(Number(itemData.item));
            if (genData?.type !== 6 && genData?.type !== 7) {
                return;
            }
            const request = this.beginManualBoxBuildRequest(x, y);
            if (!request) {
                return;
            }

            if (genData?.type === 6) {
                await HttpManager.Instance.request<successResponse, { gitemid: number; id: number }>(
                    {
                        msgId: NetRequestCode.basebox,
                        param: { 'gitemid': itemData.gitemid, 'id': itemId },
                    },
                    this._onManualBoxOpenSuccess.bind(this, request),
                    this._onManualBoxOpenFailed.bind(this, request),
                );
            }
            if (genData?.type === 7) {
                await HttpManager.Instance.request<successResponse, { id: number }>(
                    {
                        msgId: NetRequestCode.boxopen,
                        param: { 'id': itemId },
                    },
                    this._onManualBoxOpenSuccess.bind(this, request),
                    this._onManualBoxOpenFailed.bind(this, request),
                );
            }
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '宝箱参数错误' });
        }
    }

    private _onManualBoxOpenSuccess(request: PendingBuildRequest, data: successResponse) {
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        if (
            cc.isValid(this.node, true) &&
            this.node.activeInHierarchy &&
            showMaps.some(item => {
                const itemData = this.gameModel.TbItem.get(Number(item['id']));
                const isNewPiece =
                    Number(item['gitemid']) !== Number(request.sourceGitemid) ||
                    Number(item['id']) !== Number(request.itemId);
                return (
                    isNewPiece &&
                    Number(item['guid']) > 0 &&
                    Number(item['gitemid']) > 0 &&
                    !!itemData &&
                    itemData.cate !== ItemCate.Prop
                );
            })
        ) {
            DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        }
        const sourceItem = showMaps.find(item => Number(item['gitemid'] || 0) === Number(request.sourceGitemid || 0));
        const currentNum = Math.max(0, Math.floor(Number(this.findManualBuildSourceCell(request)?.num) || 0));
        const serverNum = sourceItem ? Math.max(0, Math.floor(Number(sourceItem['num']) || 0)) : currentNum;
        const localSourceNum = this.setLocalManualBuildSourceNum(request, Math.min(currentNum, serverNum));
        this._setBoxopen({
            showMaps,
            x: request.sourceX,
            y: request.sourceY,
            sourceItem,
            localSourceNum,
        });
    }

    private _onManualBoxOpenFailed(request: PendingBuildRequest, response: ErrorResponse) {
        const requestBase = Number(request.localSourceNumBase);
        if (Number.isFinite(requestBase)) {
            const currentNum = Math.max(0, Math.floor(Number(this.findManualBuildSourceCell(request)?.num) || 0));
            this.setLocalManualBuildSourceNum(request, Math.min(requestBase, currentNum + 1));
        }
        this._httpFailed(response);
    }

    private _setBoxopen(options: SetBoxOpenOptions) {
        const { showMaps, x, y, sourceItem, localSourceNum } = options;
        const changeItem = showMaps[0];
        if (changeItem) {
            const newj = {
                y,
                x,
                item: changeItem['id'],
                mask: 0,
                guid: changeItem['guid'],
                gitemid: changeItem['gitemid'],
                num: changeItem === sourceItem ? (localSourceNum ?? changeItem['num']) : changeItem['num'],
                state: changeItem['state'],
                end_time: changeItem['end_time'],
                type: changeItem['type'],
            };

            const dataPrivate = { newj, oldj: null, newX: x, newY: y, cate: PieceActionType.Create };
            //this.pieceCreate.privateEmit(dataPrivate, false);
            this.emitUI(UIEventName.PieceCreate_privateEmit, {
                dataPrivate,
                auto: false,
                userOperation: true,
            });
            this.setBottomDetail({ itemId: changeItem['id'], guid: changeItem['guid'] });
        }
    }

    /** 广告期间保留到期气泡，广告结果与棋盘恢复都就绪后再结算。 */
    private settleBubbleAd(gitemid: number): void {
        const state = this.pendingBubbleAds.get(gitemid);
        if (!state || state.result === undefined || state.buying || this.gameModel.boardRecovering) return;
        const target = this.findBubbleBoardCellByGitemid(gitemid);
        if (!target) {
            this.pendingBubbleAds.delete(gitemid);
            return;
        }
        if (state.result) {
            state.buying = true;
            try {
                this.emitUI(UIEventName.UIGame_buySkinHttp, { name: gitemid.toString(), status: 'isAd' });
            } catch (error: unknown) {
                this.pendingBubbleAds.delete(gitemid);
                this._httpFailed({
                    'msgId': NetRequestCode.buy,
                    'msg': error instanceof Error ? error.message : '气泡购买处理异常，正在刷新',
                });
            }
        } else {
            this.pendingBubbleAds.delete(gitemid);
            const endTime = Number(target.cell.end_time || 0);
            if (state.expired || (endTime > 0 && endTime <= this.gameModel.playerManager.getCurrentServerTime())) {
                this.tearSkinHttp(gitemid.toString());
            }
        }
    }

    /** data: 1成功，其他结果不发广告奖励。 */
    onClickAd(callBack: string, argument?: string) {
        if (DataManager.getInstance().canAd === 0) return;
        const bubbleTarget =
            callBack === UIEventName.UIGame_buySkinHttp ? this.resolveBubbleRequestTarget(argument) : undefined;
        const bubbleGitemid = bubbleTarget?.cell.gitemid || 0;
        if (
            callBack === UIEventName.UIGame_buySkinHttp &&
            (!bubbleGitemid || this.gameModel.boardRecovering || this.pendingBubbleAds.has(bubbleGitemid))
        )
            return;
        const bubbleAd: BubbleAdState | undefined = bubbleTarget ? { expired: false, buying: false } : undefined;
        if (bubbleAd) this.pendingBubbleAds.set(bubbleGitemid, bubbleAd);
        let finished = false;
        const speedItemId = callBack === UIEventName.UIGame_buildCdSkinHttp ? Number(argument?.split('-')[0] || 0) : 0;
        if (callBack !== UIEventName.UIGame_buySkinHttp && !isRedChestItemId(speedItemId)) {
            SoundManager.Instance.PlaySound(SoundID.initGem);
        }
        const onAdResult = (data: number, fromSdk = true): void => {
            if (finished) return;
            finished = true;
            if (fromSdk) ErrorMessage.reportRewardedVideoAdResult(data, 'GameCreate.onClickAd');
            SDKAdapter.getInstance().HLDDZ_ResumeMusic();
            if (bubbleAd && (!cc.isValid(this.node, true) || this.pendingBubbleAds.get(bubbleGitemid) !== bubbleAd))
                return;
            if (bubbleAd) {
                bubbleAd.result = data === 1;
                this.settleBubbleAd(bubbleGitemid);
            }

            if (1 === data) {
                if (callBack === UIEventName.UIGame_buildCdSkinHttp) {
                    this.setGeneratorAdVisible(0);
                }
                DataManager.getInstance().queryViewableAdCount();
                this.gameModel.playerManager.ad = this.gameModel.playerManager.ad + 1;
                let json: BubbleRequestData;
                if (argument) {
                    json = {
                        name: argument,
                        status: 'isAd',
                    };
                } else {
                    json = {
                        status: 'isAd',
                    };
                }

                if (!bubbleAd) this.emitUI(callBack, json);
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                } else {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请重新登录斗地主！' });
                }
            }
        };
        const onAdError = (error: unknown): void => {
            if (finished) return;
            console.error('[GameCreate] rewarded video failed', error);
            onAdResult(0, false);
        };
        try {
            void Promise.resolve(SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd(onAdResult)).catch(onAdError);
        } catch (error: unknown) {
            onAdError(error);
        }
    }

    update(dt: number): void {
        if (this.leftGroupNode && this.leftGroupBagNode && this.leftGroupLineTaskNode) {
            const visible = this.leftGroupBagNode.active || this.leftGroupLineTaskNode.active;
            if (this.leftGroupVisible !== visible || this.getOrderContentEntryActive(this.leftGroupNode) !== visible) {
                this.setOrderContentEntryActive(this.leftGroupNode, visible);
                this.leftGroupVisible = visible;
            }
        }

        const loadingNode = this.loadingNode;
        const loadingChild = this.loadingChildNode;
        if (this.entryGuideLoadingActive) {
            if (loadingNode && !loadingNode.active) {
                loadingNode.active = true;
            }
            if (loadingChild && !loadingChild.active) {
                loadingChild.active = true;
            }
            return;
        }
        if (!loadingNode?.active) {
            if (this.loadingShowTime !== 0) {
                this.loadingShowTime = 0;
            }
            if (loadingChild?.active) {
                loadingChild.active = false;
            }
            return;
        }

        this.loadingShowTime += dt;
        if (loadingChild && !loadingChild.active && this.loadingShowTime >= 3) {
            loadingChild.active = true;
        }
    }
}

profileRuntime(GameCreate.prototype, 'setBoard', '棋盘初始化');
profileRuntime(GameCreate.prototype, 'gameChange', '棋盘刷新');
