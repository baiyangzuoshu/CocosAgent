import HttpManager from '../../FrameWork/manager/HttpManager';
import LegacyApiAdapter from '../DataModel/Api/LegacyApiAdapter';
import ErrorMessage from '../ErrorMessage';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    BundleName,
    ChessType,
    HapticStyle,
    ItemCate,
    Items,
    itemH,
    itemW,
    LayerZIndex,
    ModelName,
    NetRequestCode,
    OrderType,
    OrderTypeAvatar,
    PieceActionType,
    SoundID,
    Tasks,
} from '../Config/Constant';
import { ActivityType, UIName, UIPopConfig } from '../Config/UIName';
import { PlistConfig } from '../Config/PlistConfig';
import NetConfig from '../Config/NetConfig';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type BakingContestDataModel from '../DataModel/BakingContestDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import DataManager from '../Manager/DataManager';
import FPSRuntime from '../Manager/FPSRuntime';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import type {
    billId,
    BoardBuildTransition,
    GiftOrderDetailOpenData,
    GameActivityEntryData,
    itemsData,
    mapData,
    orderData,
    PieceJson,
    PieceJsonPos,
    successResponse,
} from '../Config/types';
import ActivityWork, {
    getOrderViewportChildActive,
    isOrderViewportNodeCulled,
    restoreOrderViewportNode,
    setOrderViewportChildActive,
    setOrderViewportNodeCulled,
} from './activityWork';
import GameBoardEffect from './GameBoardEffect';
import GameUtil from './GameUtil';
import MathUtil from '../../FrameWork/Utils/mathUtil';
import GameWork from './GameWork';
import UIFeedEffectUICtrl from '../UI/Game/UIFeedEffectUICtrl';
import UIAnimationUtil from '../UI/Util/UIAnimationUtil';
import { profileRuntime } from '../UI/Util/RuntimeProfiler';
import { ArtPath } from '../Config/ArtPath';
import type { PieceEffectFlightOptions } from './TouchMove';
import UIUtil from '../UI/Util/UIUtil';

type OrderRewardFlyEffect = {
    num: number;
    path?: string;
    copyNode?: cc.Node;
    destNode: cc.Node;
    onArrived?: () => void;
};
type OrderBoardCellRef = { x: number; y: number; cell: PieceJson };
type OrderBoardCellAvailableOptions = {
    cell: PieceJson | undefined;
    itemId?: number;
    chosenBoardGitemids?: Set<number>;
    orderGuid?: number;
    x?: number;
    y?: number;
};
type PredictedMergeTaskBgOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    predictedItemId: number;
};
type OrderRewardExitAnimationOptions = {
    orderGuid: number;
    isResourceOrder: boolean;
    fallbackAvatarNode?: cc.Node;
    resourceRewardsLaunched?: Promise<void>;
    onRewardsHidden?: () => void;
};
type ResourceOrderChestOpenAnimationOptions = {
    curNode: cc.Node | undefined;
    onFinished: () => void;
    effectPos?: cc.Vec2;
    finishWhen?: Promise<void>;
};
type OrderRefreshFinishOptions = {
    refreshVersion: number;
    name: string;
    contentTop: cc.Node;
    firstRenderPosition: cc.Vec2 | undefined;
    newCharacterAvatarNodes: cc.Node[];
    silentAvatarAppear?: boolean;
};
type RefreshTaskMapCellOptions = {
    x: number;
    y: number;
    orderNeedItemIds: Set<number>;
    completedOrderItemIds: Set<number>;
    allowPendingMoveTaskBg?: boolean;
};
type OrderLeftRewardGameIconOptions = {
    orderGuid: number;
    itemId: number;
    num: number;
    destNode: cc.Node | undefined;
    onFinished: () => void;
};
type LoadOrderOptions = {
    name?: string;
    silentAvatarAppear?: boolean;
    refreshPendingMatches?: boolean;
    userOperation?: boolean;
};
type PlaceOrderOptions = {
    node: cc.Node;
    order: orderData;
    matched: number;
    required: number;
};
type ReuseOrderPresentationOptions = {
    node: cc.Node;
    signature: string;
    name: string;
    silentAvatarAppear: boolean;
};
type ScheduleOrderCharacterLoopOptions = {
    anim: cc.Animation;
    animationNode: cc.Node;
    avatarNode: cc.Node;
    token: number;
};
type PlayOrderCharacterAnimationOptions = {
    name: string;
    avatarNode: cc.Node;
    token: number;
    hiddenChildren: { node: cc.Node; active: boolean }[];
};
type JiaoseAnimationOptions = {
    name: string;
    curNode?: cc.Node;
    refreshName?: string;
    onOrderRefreshed?: () => void;
};
type OrderRewardMoreIconsFromNodeOptions = {
    sourceNode: cc.Node | undefined;
    effects: OrderRewardFlyEffect[];
    onFinished: () => void;
    onCreated?: () => void;
};
type OrderRewardMoreIconsOptions = {
    orderGuid: number;
    effects: OrderRewardFlyEffect[];
    onFinished: () => void;
    onCreated?: () => void;
};
type MenuRewardSuccessOptions = {
    data: successResponse;
    context: OrderRewardContext;
    skipFly?: boolean;
    rewardUiPrepared?: boolean;
};
type OrderMatchInventory = Map<number, { board: number[]; store: number[] }>;
type OrderMatchResult = {
    signature: string;
    matches: { itemId: number; source: string; gitemid: number }[];
    matchedCount: number;
    boardGitemids: number[];
    storeGitemids: number[];
    taskRewardGitemids: number[];
};
type OrderRenderEntry = {
    order: orderData;
    renderBills: billId[];
    matchState: OrderMatchResult;
    signature: string;
};

type OrderMatchSnapshot = {
    inventory: OrderMatchInventory;
    pendingSignature: string;
    entries: Map<string, { guid: number; billKey: string; matchState: OrderMatchResult }>;
};

type TaskMapItemState = {
    orderNeedItemIds: Set<number>;
    completedOrderItemIds: Set<number>;
};
type OrderRewardConsumeData = { consumeDeletes: PieceJsonPos[]; storeGitemids: number[] };
type OrderPieceRewardTask = {
    launched: Promise<void>;
    completion: Promise<void>;
    start: () => void;
};
type OrderRewardContext = OrderRewardConsumeData & {
    orderGuid: number;
    orderInfo?: orderData;
    fireRewardWorldPos?: cc.Vec2;
    firePieceReward?: OrderPieceRewardTask;
    ordinaryPieceReward?: OrderPieceRewardTask;
    avatarNode?: cc.Node;
    rewardWorldPos?: cc.Vec2;
    consumeApplied?: boolean;
};
type OrdinaryOrderPieceRewardOptions = {
    data: successResponse;
    context: OrderRewardContext;
    isResourceOrder: boolean;
    sourceWorldPos: cc.Vec2 | undefined;
    hasFirePieceReward: boolean;
};
type CompletedOrderRewardPresentationState = { presented: boolean; visualsFinished: boolean };
type OrderConsumeFlyNode = cc.Node & { __orderConsumeFlyProgress?: number };
type OrderFlyTargetScaleOptions = {
    flyNode: cc.Node;
    iconNode: cc.Node;
    flyLayer: cc.Node;
    defaultScale: cc.Vec2;
};
type PlaySingleOrderConsumeFlyOptions = {
    sourceNode: cc.Node;
    warehouseNode?: cc.Node;
    iconNode: cc.Node;
    flyLayer: cc.Node;
    index: number;
};
type SmileRewardBezierPointOptions = {
    startPos: cc.Vec2;
    controlPos: cc.Vec2;
    endPos: cc.Vec2;
    ratio: number;
};
type OrderVisualFinishNode = cc.Node & { __orderVisualFinish?: () => void };
type DeferOrderCompleteVisualOptions = {
    orderNode: cc.Node;
    avatarNode: cc.Node;
    restart: boolean;
    isResourceOrder: boolean;
    playAvatarAnimation?: boolean;
    playSound?: boolean;
};
type PlayOrderCompleteVisualOptions = {
    orderNode: cc.Node;
    restart: boolean;
    isResourceOrder: boolean;
    playAvatarAnimation?: boolean;
    playSound?: boolean;
};
type OrderLeftRewardScaleNode = cc.Node & {
    __orderLeftRewardScaleTween?: cc.Tween;
    __orderLeftRewardBaseScale?: cc.Vec2;
};
type OrderCardTipTargetNode = cc.Node & { __orderCardPackId?: number; __orderGuid?: number };
type OrderRuntimeNode = cc.Node & {
    __orderGuid?: number;
    __orderCacheKey?: string;
    __orderAvatar?: number;
    __orderAvatarKey?: string;
    __orderAvatarReady?: Promise<void>;
    __orderAvatarForceRefresh?: boolean;
    __orderAvatarLoadToken?: number;
    __orderAvatarExitingGuid?: number;
    __orderAppearToken?: number;
    __orderAppearLoopLoadToken?: number;
    __orderAppearPending?: boolean;
    __orderAppearTimelinePlaying?: boolean;
    __orderCompleteAvatarAnimationPlaying?: boolean;
    __orderCompleteAvatarAnimationToken?: number;
    __orderCompleteVisualPending?: {
        restart: boolean;
        isResourceOrder: boolean;
        playAvatarAnimation: boolean;
        playSound: boolean;
    };
    __orderCanComplete?: boolean;
    __orderRewardFlying?: boolean;
    __orderRenderSignature?: string;
    __orderCompleteEffectPhase?: string;
    __orderCompleteEffectToken?: number;
    __orderCompleteButtonEffectPlaying?: boolean;
    __orderGitemid?: number;
    __tipItemId?: number;
    __smileRewardTrailEffect?: cc.Node;
};
type OrderAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
    sample?: () => void;
    _sample?: () => void;
};
type OrderAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
};
type OrderConsumeTopItemIconChildState = {
    node: cc.Node;
    active: boolean;
    opacity: number;
};
type OrderConsumeBoardVisualState = {
    gitemid: number;
    itemNode?: cc.Node;
    itemNodeActive?: boolean;
    itemNodeOpacity?: number;
    topItemIconChildStates?: OrderConsumeTopItemIconChildState[];
    taskOkNode?: cc.Node;
    taskOkActive?: boolean;
    taskBgNode?: cc.Node;
    taskBgActive?: boolean;
};
type SmileOrderFeedTargetState = {
    target: SmileOrderFeedTargetNode;
    active: boolean;
    arrived: boolean;
};
type SmileOrderFeedTargetNode = cc.Node & {
    __smileOrderBusinessActive?: boolean;
};
type SmileOrderFeedPresentationState = {
    active: boolean;
    targets: SmileOrderFeedTargetState[];
};

export default abstract class OrderWork extends ActivityWork {
    private lastBakingCollectSoundAt = Number.NEGATIVE_INFINITY;
    private static readonly LineOrderType = 8; ///长线订单
    private static readonly OrderRewardBoardLockKeyPrefix = 'orderReward';
    private static readonly OrderRewardClickIntervalMs = 300;
    private static readonly EmptyOrderRecoveryDelay = 3;
    private static readonly TaskOkDefaultPos = cc.v2(24.586, -30.553);
    private orderRequestVersion = 0;
    private orderRewardRequestGeneration = 0;
    private readonly pendingOrderBoardRequests = new Set<() => void>();
    private emptyOrderRecoveryCallback?: () => void;
    private orderRefreshVersion = 0;
    private giftOrderDeadlineQueryKey = '';
    private pendingGiftOrderDetail?: GiftOrderDetailOpenData;
    private pendingGiftOrderDetailStage = 0;
    private giftOrderForCountdown?: orderData;
    private pendingGiftOrderFinish?: orderData;
    private giftOrderSettledKeys = new Set<string>();
    private orderRefreshScheduled = false;
    private orderAvatarRecoverScheduled = false;
    private orderRefreshDeferredDuringExit = false;
    private orderRewardBatchRefreshLocked = false;
    private pendingOrderRefreshName = '';
    private pendingOrderRefreshSilentAvatarAppear = false;
    private pendingOrderRefreshUserOperation = false;
    private orderRefreshFinishedCallback?: () => void;
    private guide9NextOrderRefreshVersion = 0;
    private pendingOrderAppearAnimation?: {
        name: string;
        avatarNodes: cc.Node[];
        silentAvatarAppear: boolean;
    };
    private taskMapRefresh?: { coords?: { x: number; y: number }[]; orderChanged?: boolean };
    private taskMapItemState?: TaskMapItemState;
    private taskMapChangedCoords?: Map<string, { x: number; y: number }>;
    private orderMatchSnapshot?: OrderMatchSnapshot;
    private orderPrefab?: cc.Node;
    // 棋子先用 270ms 飞完 90% 路程并放大，再用 180ms 飞完剩余路程并缩到订单图标尺寸。
    private readonly orderConsumeFlyGrowDuration = 0.27;
    private readonly orderConsumeFlySettleDuration = 0.18;
    private readonly orderConsumeFlyGrowDistanceRatio = 0.9;
    private readonly orderConsumeFlyPeakScale = 1.7;
    // 棋子到达订单后需要停止的通用光效资源。
    private readonly orderConsumeGlowEffectPath = ArtPath['FX_tongyongguang'].path;
    // 每个消耗棋子到达订单道具点时播放的合成特效。
    private readonly orderConsumeArriveMergeEffectPath = ArtPath['FX_hecheng2'].path;
    private readonly orderConsumeArriveMergeEffectClip = ArtPath['FX_hecheng2'].clip;
    private readonly smileRewardTrailEffectPath = ArtPath['FX_wuzituowei'].path;
    private readonly smileRewardArriveEffectPath = ArtPath['FX_zhakaixingxing'].path;
    private readonly smileRewardGrowDuration = 0.2;
    private readonly smileRewardFlyDuration = 0.75;
    private readonly smileRewardArriveEffectDuration = 1;
    private smileRewardTargetJump?: { node: cc.Node; position: cc.Vec2; finish: () => void };
    private readonly resourceOrderChestOpenEffectPath = ArtPath['FX_kaibaoxiangg'].path;
    private readonly resourceOrderChestOpenEffectPos = cc.v2(0, 100);
    private readonly resourceOrderChestOpenDuration = 1.5;
    private readonly smileOrderFeedFlyDuration = 0.55;
    private readonly smileOrderFeedFlyInterval = 0.06;
    private readonly smileOrderFeedFlyStartX = 0;
    private readonly smileOrderFeedFlyStartY = 100;
    private readonly smileOrderFeedPresentationState: SmileOrderFeedPresentationState = {
        active: false,
        targets: [],
    };
    private readonly orderLeftRewardGameIconHoldDuration = 0.22;
    private readonly orderAvatarAppearDelay = 0.33;
    private readonly orderCharacterLoopDelayPerAvatarId = 0.05;
    private readonly orderAvatarExitHoldDuration = 0.24;
    private readonly orderCompleteAvatarAnimationFallbackDuration = 0.5;
    private readonly fireOrderPieceLoadFallbackDuration = 2;
    private readonly fireOrderPieceArriveFallbackDuration = 0.7;
    private readonly fireOrderPieceRevealStartScale = 0.5;
    private readonly fireOrderPieceRevealDuration = 0.7;
    private readonly orderContentAppearGrowDuration = 0.3;
    private readonly orderContentAppearSettleDuration = 0.15;
    private readonly orderContentAppearPeakScale = 1.06;
    private orderIconTipClickLocked = false;
    private hasRenderedOrderOnce = false;
    private lastOrderRenderSignature = '';
    private firstOrderRenderPosition?: cc.Vec2;
    private orderScrollInitialOpacity?: number;
    private orderScrollHorizontalEnabled?: boolean;
    private hiddenOrderRewardButtonGuids = new Set<number>();
    private pendingOrderRewardGuids = new Set<number>();
    private orderRewardBoardLockGuids = new Set<number>();
    private orderRewardButtonHideTokens = new Map<number, number>();
    // 重建棋盘不重置序号，避免历史记录淘汰后旧回调误认同一订单的新请求。
    private orderRewardButtonHideTokenSeed = 0;
    private readonly orderRewardButtonHistoryLimit = 10;
    private pendingOrderConsumeGitemids = new Set<number>();
    private pendingOrderConsumeGitemidsByOrderGuid = new Map<number, number[]>();
    private clickedOrderRewardGuids = new Set<number>();
    private clickedOrderRewardButtonNodes = new Map<number, cc.Node>();
    private completedOrderRewardGuids = new Set<number>();
    private finishedOrderRewardAnimationGuids = new Set<number>();
    private completedOrderRewardPresentations = new Map<number, CompletedOrderRewardPresentationState>();
    private exitingOrderRewardGuids = new Set<number>();
    private orderRewardPositionLocks = new Map<number, number>();
    private orderRewardCellLockFallbackCallbacks = new Map<number, () => void>();
    private pendingCompletableOrderFocusGuid?: number;
    private lastOrderRewardClickTime = 0;
    private hiddenOrderConsumeBoardVisualsByOrderGuid = new Map<number, OrderConsumeBoardVisualState[]>();
    private readonly orderFocusScrollDuration = 0.3;
    private readonly orderRewardButtonHideFallbackDuration = 3;
    private readonly orderRewardCellLockFallbackDuration = 3;
    private readonly orderRewardAnimationWaitFallbackDuration = 3;
    private readonly orderAvatarAppearFallbackDuration = 2.5;
    private orderAvatarPrefabs: Map<string, cc.Prefab> = new Map();
    private orderAvatarLoadingPrefabs: Map<string, Promise<cc.Prefab | undefined>> = new Map();
    private orderAvatarReleaseVersion = 0;

    abstract gameChange(data: {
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
    }): void;
    protected abstract getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined;
    protected abstract getBoardTopCellChild(y: number, x: number, childName: string): cc.Node | undefined;
    protected abstract getBoardBottomCellChild(y: number, x: number, childName: string): cc.Node | undefined;
    protected abstract updateTaskInfoCountByCate(cate: number, num: number): void;
    protected abstract getOrderShowReward(data: successResponse, itemId: number): itemsData | undefined;
    protected abstract isBoardReadyForOrderReward(): boolean;
    protected abstract triggerAutoGeneratorsAfterOrderConsume(consumeDeletes: PieceJsonPos[]): void;

    private rewardNode?: cc.Node;
    private rewardData?: itemsData[];
    private rewardOrderData?: orderData;

    onLoad() {
        super.onLoad();
        this.hasRenderedOrderOnce = false;
        this.hideOrderScrollBeforeFirstRender();
        this.addUIEventListener(UIEventName.UIGame_onOrderRewardClick, this.onOrderRewardClick, this);
        this.addUIEventListener(UIEventName.UIGame_orderTime, this.orderTime, this);
        this.addUIEventListener(UIEventName.UIGame_refreshFireReward, this.refreshFireRewardNodes, this);
        this.addUIEventListener(UIEventName.UIActivity_gameEntryUpdate, this.onShovelActivityUpdate, this);
        this.addUIEventListener(
            UIEventName.UIGame_feedbackRewardClaimStarted,
            this.beginSmileOrderFeedRewardPresentation,
            this,
        );
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.setOrderScrollMaskLocked(false);
        this.setOrderScrollSlidingLocked(false);
        this.schedule(this.refreshGiftOrderCountdowns, 1);
        this.addUIEventListener(UIEventName.UIGiftDetail_openFinished, this.onGiftOrderDetailOpenFinished, this);
    }

    protected onDestroy(): void {
        this.pendingGiftOrderDetail = undefined;
        this.pendingGiftOrderDetailStage = 0;
        this.unschedule(this.refreshGiftOrderCountdowns);
        this.giftOrderDeadlineQueryKey = '';
        this.giftOrderForCountdown = undefined;
        this.pendingGiftOrderFinish = undefined;
        this.giftOrderSettledKeys.clear();
        this.orderRewardRequestGeneration++;
        this.finishPendingOrderBoardRequests();
        this.clearEmptyOrderRecovery();
        this.orderRequestVersion++;
        this.restoreSmileOrderFeedTargetStates();
        this.smileRewardTargetJump?.finish();
        this.node.children.slice().forEach(child => {
            if (
                child.name === 'smileRewardFlyIcon' ||
                (child as OrderConsumeFlyNode).__orderConsumeFlyProgress !== undefined
            ) {
                (child as OrderVisualFinishNode).__orderVisualFinish?.();
            }
        });
        this.orderRefreshVersion++;
        this.orderRefreshScheduled = false;
        this.orderAvatarRecoverScheduled = false;
        this.orderRefreshDeferredDuringExit = false;
        this.orderRewardBatchRefreshLocked = false;
        this.pendingOrderRefreshName = '';
        this.pendingOrderRefreshSilentAvatarAppear = false;
        this.pendingOrderRefreshUserOperation = false;
        this.orderRefreshFinishedCallback = undefined;
        this.pendingOrderAppearAnimation = undefined;
        this.clearTaskMapRefresh();
        this.taskMapItemState = undefined;
        this.taskMapChangedCoords = undefined;
        this.orderMatchSnapshot = undefined;
        this.hasRenderedOrderOnce = false;
        this.lastOrderRenderSignature = '';
        this.firstOrderRenderPosition = undefined;
        this.orderScrollInitialOpacity = undefined;
        this.hiddenOrderRewardButtonGuids.clear();
        this.pendingOrderRewardGuids.clear();
        this.clearOrderRewardBoardLocks();
        this.orderRewardButtonHideTokens.clear();
        this.pendingOrderConsumeGitemids.clear();
        this.pendingOrderConsumeGitemidsByOrderGuid.clear();
        this.clickedOrderRewardGuids.clear();
        this.clickedOrderRewardButtonNodes.clear();
        this.completedOrderRewardGuids.clear();
        this.finishedOrderRewardAnimationGuids.clear();
        this.completedOrderRewardPresentations.clear();
        this.exitingOrderRewardGuids.clear();
        this.orderRewardPositionLocks.clear();
        this.setOrderScrollMaskLocked(false);
        this.setOrderScrollSlidingLocked(false);
        this.orderRewardCellLockFallbackCallbacks.forEach(callback => this.unschedule(callback));
        this.orderRewardCellLockFallbackCallbacks.clear();
        this.gameModel.clearAllPendingOrderBoardCells();
        this.pendingCompletableOrderFocusGuid = undefined;
        this.hiddenOrderConsumeBoardVisualsByOrderGuid.clear();
        this.rewardNode = undefined;
        this.rewardData = undefined;
        this.rewardOrderData = undefined;
        const orderContent = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (orderContent && cc.isValid(orderContent)) {
            this.releaseOrderCompleteEffects(orderContent);
        }
        if (this.orderPrefab && cc.isValid(this.orderPrefab)) {
            this.orderPrefab.destroy();
        }
        this.orderPrefab = undefined;
        this.releaseOrderAvatarPrefabs();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        this.unschedule(this.refreshGiftOrderCountdowns);
        this.giftOrderForCountdown = undefined;
        this.pendingGiftOrderFinish = undefined;
        this.orderRewardRequestGeneration++;
        this.finishPendingOrderBoardRequests();
        this.clearEmptyOrderRecovery();
        this.orderRequestVersion++;
        this.orderRefreshVersion++;
        this.orderRefreshScheduled = false;
        this.orderAvatarRecoverScheduled = false;
        this.pendingOrderRefreshName = '';
        this.pendingOrderRefreshSilentAvatarAppear = false;
        this.pendingOrderRefreshUserOperation = false;
        this.releaseOrderAvatarPrefabs();
    }

    protected stopOrderVisualEffects() {
        this.restoreSmileOrderFeedTargetStates();
        this.smileRewardTargetJump?.finish();
        const finishers = new Set<() => void>();
        const collectFinishers = (node: cc.Node) => {
            const visualNode = node as OrderVisualFinishNode;
            if (
                visualNode.__orderVisualFinish &&
                (node as OrderConsumeFlyNode).__orderConsumeFlyProgress === undefined
            ) {
                finishers.add(visualNode.__orderVisualFinish);
                visualNode.__orderVisualFinish = undefined;
            }
            node.children.slice().forEach(collectFinishers);
        };
        collectFinishers(this.node);
        finishers.forEach(finish => finish());

        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        content?.children.slice().forEach(orderNode => {
            if (!cc.isValid(orderNode)) {
                return;
            }
            this.stopOrderCompleteEffect(orderNode);
            this.stopOrderCompleteButtonEffect(orderNode.getChildByName('button'));
            this.getOrderContentNodes(orderNode).forEach(node => {
                cc.Tween.stopAllByTarget(node);
                node.setScale(1);
            });
            const avatarNode = this.getOrderAvatarNode(orderNode);
            if (avatarNode && cc.isValid(avatarNode) && !this.isOrderAvatarExiting(avatarNode)) {
                this.stopOrderCompleteAvatarAnimation(avatarNode);
                this.finishOrderAvatarAppearAsLoop(orderNode, avatarNode);
            }
        });
    }

    protected refreshOrderViewportVisibility(viewRect: cc.Rect) {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return;
        }

        content.children.forEach((orderNode: cc.Node) => {
            if (!cc.isValid(orderNode) || !orderNode.active) {
                return;
            }

            const wasCulled = isOrderViewportNodeCulled(orderNode);
            const visible = this.isViewportRectIntersecting(viewRect, this.getNodeSelfWorldRect(orderNode));
            setOrderViewportNodeCulled(orderNode, !visible);
            const avatarNode = this.getOrderAvatarNode(orderNode);
            if (
                !visible &&
                !wasCulled &&
                avatarNode &&
                cc.isValid(avatarNode) &&
                ((avatarNode as OrderRuntimeNode).__orderAppearPending ||
                    (avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying)
            ) {
                this.finishOrderAvatarAppearAsLoop(orderNode, avatarNode);
            } else if (wasCulled && visible) {
                if (
                    avatarNode &&
                    cc.isValid(avatarNode) &&
                    !(avatarNode as OrderRuntimeNode).__orderAppearPending &&
                    !(avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying &&
                    !(avatarNode as OrderRuntimeNode).__orderCompleteAvatarAnimationPlaying
                ) {
                    this.ensureOrderAvatarVisible(avatarNode);
                }
            }
        });
    }

    /** 棋盘重新初始化时恢复到首次进入局内前的订单运行态。 */
    protected resetOrderRuntimeForBoardInit(): void {
        this.pendingGiftOrderDetail = undefined;
        this.pendingGiftOrderDetailStage = 0;
        this.giftOrderDeadlineQueryKey = '';
        this.orderRewardRequestGeneration++;
        this.finishPendingOrderBoardRequests();
        this.clearEmptyOrderRecovery();
        this.taskMapItemState = undefined;
        this.taskMapChangedCoords = undefined;
        this.orderMatchSnapshot = undefined;
        this.orderRefreshVersion++;
        this.orderRefreshScheduled = false;
        this.orderAvatarRecoverScheduled = false;
        this.orderRefreshDeferredDuringExit = false;
        this.orderRewardBatchRefreshLocked = false;
        this.pendingOrderRefreshName = '';
        this.pendingOrderRefreshSilentAvatarAppear = false;
        this.pendingOrderRefreshUserOperation = false;
        this.orderRefreshFinishedCallback = undefined;
        this.pendingOrderAppearAnimation = undefined;
        this.clearTaskMapRefresh();
        this.hasRenderedOrderOnce = false;
        this.lastOrderRenderSignature = '';
        this.hiddenOrderRewardButtonGuids.clear();
        this.pendingOrderRewardGuids.clear();
        this.clearOrderRewardBoardLocks();
        this.orderRewardButtonHideTokens.clear();
        this.pendingOrderConsumeGitemids.clear();
        this.pendingOrderConsumeGitemidsByOrderGuid.clear();
        this.clickedOrderRewardGuids.clear();
        this.clickedOrderRewardButtonNodes.clear();
        this.completedOrderRewardGuids.clear();
        this.finishedOrderRewardAnimationGuids.clear();
        this.completedOrderRewardPresentations.clear();
        this.exitingOrderRewardGuids.clear();
        this.orderRewardPositionLocks.clear();
        this.orderRewardCellLockFallbackCallbacks.forEach(callback => this.unschedule(callback));
        this.orderRewardCellLockFallbackCallbacks.clear();
        this.gameModel.clearAllPendingOrderBoardCells();
        this.pendingCompletableOrderFocusGuid = undefined;
        this.hiddenOrderConsumeBoardVisualsByOrderGuid.clear();
        this.clearLineOrderRewardState();
        this.setOrderScrollMaskLocked(false);
        this.setOrderScrollSlidingLocked(false);

        const contentTop = this.getChildByUrl('orderScroll');
        if (contentTop && cc.isValid(contentTop)) {
            if (this.firstOrderRenderPosition) {
                contentTop.setPosition(this.firstOrderRenderPosition);
            }
            this.firstOrderRenderPosition = undefined;
            this.orderScrollInitialOpacity = contentTop.opacity || this.orderScrollInitialOpacity || 255;
            contentTop.opacity = 0;
        }

        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (content && cc.isValid(content)) {
            if (!this.orderPrefab || !cc.isValid(this.orderPrefab)) {
                const template = content.getChildByName('order');
                if (template && cc.isValid(template)) {
                    this.orderPrefab = template;
                    this.orderPrefab.removeFromParent(false);
                    this.orderPrefab.active = false;
                }
            }
            this.releaseOrderCompleteEffects(content);
            content.destroyAllChildren();
        }
    }

    private async loadOrderAvatarPrefab(avatar: number | string) {
        const prefabPath = `Arterhe/prefab/jiaose/${avatar}`;
        const cachedPrefab = this.orderAvatarPrefabs.get(prefabPath);
        if (cachedPrefab) {
            return cachedPrefab;
        }

        const loadingPrefab = this.orderAvatarLoadingPrefabs.get(prefabPath);
        if (loadingPrefab) {
            return loadingPrefab;
        }

        const version = this.orderAvatarReleaseVersion;
        const loadingState: { promise?: Promise<cc.Prefab | undefined> } = {};
        const loading = ResManager.Instance.IE_GetAsset(BundleName.BundleMain, prefabPath, cc.Prefab)
            .then(asset => {
                const prefab = asset as cc.Prefab;
                if (this.orderAvatarLoadingPrefabs.get(prefabPath) === loadingState.promise) {
                    this.orderAvatarLoadingPrefabs.delete(prefabPath);
                }
                if (!prefab || version !== this.orderAvatarReleaseVersion) {
                    return undefined;
                }

                prefab.addRef();
                this.orderAvatarPrefabs.set(prefabPath, prefab);
                return prefab;
            })
            .catch(() => {
                if (this.orderAvatarLoadingPrefabs.get(prefabPath) === loadingState.promise) {
                    this.orderAvatarLoadingPrefabs.delete(prefabPath);
                }
                return undefined;
            });
        loadingState.promise = loading;
        this.orderAvatarLoadingPrefabs.set(prefabPath, loading);
        return loading;
    }

    private releaseOrderAvatarPrefabs() {
        this.orderAvatarReleaseVersion++;
        this.orderAvatarPrefabs.forEach(prefab => {
            prefab.decRef();
        });
        this.orderAvatarPrefabs.clear();
        this.orderAvatarLoadingPrefabs.clear();
    }

    private setOrderScrollMaskLocked(locked: boolean) {
        const maskNode = this.getChildByUrl('orderMask');
        if (!maskNode || !cc.isValid(maskNode)) {
            return;
        }
        maskNode.active = locked;
    }

    private setOrderScrollSlidingLocked(locked: boolean) {
        const orderScroll = this.getChildByUrl('orderScroll');
        if (!orderScroll || !cc.isValid(orderScroll, true)) {
            if (!locked) {
                this.orderScrollHorizontalEnabled = undefined;
            }
            return;
        }

        const scrollView = orderScroll.getComponent(cc.ScrollView);
        if (!scrollView) {
            return;
        }

        if (locked) {
            if (this.orderScrollHorizontalEnabled === undefined) {
                this.orderScrollHorizontalEnabled = scrollView.horizontal;
            }
            scrollView.stopAutoScroll();
            scrollView.horizontal = false;
            return;
        }

        if (this.orderScrollHorizontalEnabled !== undefined) {
            scrollView.horizontal = this.orderScrollHorizontalEnabled;
            this.orderScrollHorizontalEnabled = undefined;
        }
    }

    private schedulePendingCompletableOrderFocus(refreshVersion: number) {
        if (this.pendingCompletableOrderFocusGuid === undefined) {
            return;
        }

        this.scheduleOnce(() => {
            if (!cc.isValid(this.node) || refreshVersion !== this.orderRefreshVersion) {
                return;
            }
            this.scrollToPendingCompletableOrder();
        }, 0);
    }

    private scrollToPendingCompletableOrder() {
        const orderGuid = this.pendingCompletableOrderFocusGuid;
        if (orderGuid === undefined) {
            return;
        }

        const orderNode = this.getOrderNodeByGuid(orderGuid);
        if (!orderNode || !cc.isValid(orderNode) || !orderNode.activeInHierarchy) {
            if (!this.gameModel.orderData.some((order: orderData) => Number(order['guid']) === orderGuid)) {
                this.pendingCompletableOrderFocusGuid = undefined;
            }
            return;
        }

        const orderScroll = this.getChildByUrl('orderScroll');
        const viewNode = this.getChildByUrl('orderScroll/view');
        const scrollView = orderScroll?.getComponent(cc.ScrollView);
        if (!viewNode || !cc.isValid(viewNode) || !scrollView) {
            return;
        }

        this.updateOrderContentLayout(orderNode.parent || undefined);
        const targetWorldPos = this.getNodeCenterWorldPosition(orderNode);
        if (!targetWorldPos) {
            return;
        }
        scrollView.stopAutoScroll();
        const currentOffset = scrollView.getScrollOffset();
        const maxOffset = scrollView.getMaxScrollOffset();
        const targetViewPos = viewNode.convertToNodeSpaceAR(targetWorldPos);
        const targetOffsetX = Math.max(0, Math.min(maxOffset.x, -currentOffset.x + targetViewPos.x));
        this.pendingCompletableOrderFocusGuid = undefined;
        scrollView.scrollToOffset(cc.v2(targetOffsetX, 0), this.orderFocusScrollDuration);
    }

    private clearOrderRewardCellLockFallback(orderGuid: number) {
        const fallback = this.orderRewardCellLockFallbackCallbacks.get(orderGuid);
        if (fallback) {
            this.unschedule(fallback);
        }
        this.orderRewardCellLockFallbackCallbacks.delete(orderGuid);
    }

    private beginOrderRewardCellLockFallback(orderGuid: number) {
        if (!orderGuid) {
            return;
        }

        this.clearOrderRewardCellLockFallback(orderGuid);
        const fallback = () => {
            this.orderRewardCellLockFallbackCallbacks.delete(orderGuid);
            this.gameModel.clearPendingOrderBoardCells(orderGuid);
        };
        this.orderRewardCellLockFallbackCallbacks.set(orderGuid, fallback);
        this.scheduleOnce(fallback, this.orderRewardCellLockFallbackDuration);
    }

    private unlockOrderRewardCells(orderGuid: number) {
        this.clearOrderRewardCellLockFallback(orderGuid);
        this.gameModel.clearPendingOrderBoardCells(orderGuid);
    }

    private getOrderRewardBoardLockKey(orderGuid: number) {
        return `${OrderWork.OrderRewardBoardLockKeyPrefix}:${orderGuid}`;
    }

    private lockOrderRewardBoard(orderGuid: number) {
        this.orderRewardBoardLockGuids.add(orderGuid);
        this.lockBoard(this.getOrderRewardBoardLockKey(orderGuid));
    }

    private unlockOrderRewardBoard(orderGuid: number) {
        this.orderRewardBoardLockGuids.delete(orderGuid);
        this.unlockBoard(this.getOrderRewardBoardLockKey(orderGuid));
    }

    private clearOrderRewardBoardLocks() {
        const orderGuids = Array.from(this.orderRewardBoardLockGuids);
        this.orderRewardBoardLockGuids.clear();
        orderGuids.forEach(orderGuid => this.unlockBoard(this.getOrderRewardBoardLockKey(orderGuid)));
    }

    private reserveOrderRewardConsumeCells(orderGuid: number, gitemids: number[]) {
        const cells: { x: number; y: number }[] = [];
        (gitemids || []).forEach(gitemid => {
            const boardCell = this.findBoardCellByGitemid(gitemid);
            if (boardCell) {
                cells.push({ x: boardCell.x, y: boardCell.y });
            }
        });
        this.gameModel.reservePendingOrderBoardCells(orderGuid, cells);
        this.touchMove?.cancelDragForBoardCells(cells);
        const currPos = this.gameModel.getCurrGamePos();
        if (cells.some(cell => cell.x === currPos[0] && cell.y === currPos[1])) {
            this.emitUI(UIEventName.UIGame_revokeSelect, false);
            this.setBottomDetail();
        }
    }

    private reserveOrderRewardDestCells(orderGuid: number, destGuids: number[]) {
        const cells: { x: number; y: number }[] = [];
        (destGuids || []).forEach(guid => {
            const pos = this.gameModel.TbBoardData.get(guid)?.pos.split('-');
            const y = Number(pos?.[0]);
            const x = Number(pos?.[1]);
            if (!isNaN(x) && !isNaN(y)) {
                cells.push({ x, y });
            }
        });
        this.gameModel.addPendingOrderBoardCells(orderGuid, cells);
    }

    private isLineOrder(data?: orderData) {
        return Number(data?.['type'] || 0) === OrderWork.LineOrderType;
    }

    private getOrderDataByGuid(orderGuid: number) {
        return this.gameModel.orderData.find((order: orderData) => Number(order['guid']) === Number(orderGuid));
    }

    private clearLineOrderRewardState() {
        this.rewardNode = undefined;
        this.rewardData = undefined;
        this.rewardOrderData = undefined;
    }

    private refreshLineOrderRewardState(orderGuid: number, rewardButton?: cc.Node) {
        const orderData = this.getOrderDataByGuid(orderGuid);
        if (!this.isLineOrder(orderData)) {
            this.clearLineOrderRewardState();
            return;
        }

        this.rewardNode = rewardButton || this.rewardNode;
        this.rewardData = orderData?.['show_reward'] || [];
        this.rewardOrderData = orderData;
    }

    private hideOrderScrollBeforeFirstRender() {
        const contentTop = this.getChildByUrl('orderScroll');
        if (!contentTop || !cc.isValid(contentTop)) {
            return;
        }
        this.orderScrollInitialOpacity = contentTop.opacity;
        contentTop.opacity = 0;
    }

    private showOrderScrollAfterFirstRender(contentTop: cc.Node) {
        contentTop.opacity = this.orderScrollInitialOpacity ?? 255;
        this.orderScrollInitialOpacity = undefined;
    }

    protected scheduleLoadOrder(
        name: string = '',
        silentAvatarAppear: boolean = false,
        userOperation: boolean = false,
    ) {
        if (name) {
            this.pendingOrderRefreshName = name;
            this.pendingOrderRefreshSilentAvatarAppear = false;
        } else if (silentAvatarAppear && !this.pendingOrderRefreshName) {
            this.pendingOrderRefreshSilentAvatarAppear = true;
        }
        if (userOperation) {
            this.pendingOrderRefreshUserOperation = true;
        }
        if (this.exitingOrderRewardGuids.size > 0 || this.orderRewardBatchRefreshLocked) {
            this.orderRefreshDeferredDuringExit = true;
            return;
        }
        if (this.orderRefreshScheduled) {
            return;
        }

        this.orderRefreshScheduled = true;
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.orderRefreshScheduled = false;
            const refreshName = this.pendingOrderRefreshName;
            const refreshSilentAvatarAppear = !refreshName && this.pendingOrderRefreshSilentAvatarAppear;
            const refreshUserOperation = this.pendingOrderRefreshUserOperation;
            this.pendingOrderRefreshName = '';
            this.pendingOrderRefreshSilentAvatarAppear = false;
            this.pendingOrderRefreshUserOperation = false;
            if (this.exitingOrderRewardGuids.size > 0 || this.orderRewardBatchRefreshLocked) {
                this.orderRefreshDeferredDuringExit = true;
                if (refreshName) {
                    this.pendingOrderRefreshName = refreshName;
                }
                if (refreshSilentAvatarAppear) {
                    this.pendingOrderRefreshSilentAvatarAppear = true;
                }
                if (refreshUserOperation) {
                    this.pendingOrderRefreshUserOperation = true;
                }
                return;
            }
            this.loadOrder({
                name: refreshName,
                silentAvatarAppear: refreshSilentAvatarAppear,
                refreshPendingMatches: false,
                userOperation: refreshUserOperation,
            });
        }, 0);
    }

    protected onOrderRefreshRequest(data?: { changedItemIds?: number[]; userOperation?: boolean }) {
        const hasUnrenderedOrder = this.hasUnrenderedOrderNode();
        if (
            Array.isArray(data?.changedItemIds) &&
            !this.gameModel.hasOrderNeedItemChange(data.changedItemIds) &&
            !hasUnrenderedOrder
        ) {
            return;
        }
        this.notifyFireStageOrderRefreshRequested();
        this.scheduleLoadOrder(hasUnrenderedOrder ? 'chuxian' : '', false, data?.userOperation === true);
    }

    protected scheduleLoadOrderForChangedItems(itemIds: number[], userOperation: boolean = false) {
        const hasUnrenderedOrder = this.hasUnrenderedOrderNode();
        if (this.gameModel.hasOrderNeedItemChange(itemIds) || hasUnrenderedOrder) {
            this.scheduleLoadOrder(hasUnrenderedOrder ? 'chuxian' : '', false, userOperation);
        }
    }

    private hasUnrenderedOrderNode() {
        if (!this.hasRenderedOrderOnce) {
            return false;
        }

        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return false;
        }

        return this.getVisibleOrderData(this.gameModel.orderData || []).some((order: orderData) => {
            const orderGuid = Number(order['guid'] || 0);
            if (!orderGuid || this.getRenderableOrderBills(order['bills']).length <= 0) {
                return false;
            }
            return !content.children.some(
                (node: cc.Node) => cc.isValid(node) && this.getOrderNodeGuid(node) === orderGuid,
            );
        });
    }

    protected scheduleChangeTaskMap(coords?: { x: number; y: number }[]) {
        if (this.taskMapRefresh) {
            if (!coords) this.taskMapRefresh.coords = undefined;
            else if (this.taskMapRefresh.coords) this.taskMapRefresh.coords.push(...coords);
            return;
        }
        this.taskMapRefresh = { coords: coords?.slice() };
        this.scheduleOnce(this.flushTaskMapRefresh, 0);
    }

    private scheduleOrderTaskMapRefresh() {
        if (!this.taskMapRefresh) {
            this.taskMapRefresh = { coords: [] };
            this.scheduleOnce(this.flushTaskMapRefresh, 0);
        }
        this.taskMapRefresh.orderChanged = true;
    }

    private clearTaskMapRefresh() {
        this.unschedule(this.flushTaskMapRefresh);
        this.taskMapRefresh = undefined;
    }

    private flushTaskMapRefresh() {
        const refresh = this.taskMapRefresh;
        this.clearTaskMapRefresh();
        if (!refresh || !cc.isValid(this.node, true)) return;
        if (refresh.coords && refresh.orderChanged) this.refreshOrderTaskMap(refresh.coords);
        else if (refresh.coords) this.refreshTaskMapByCoords(refresh.coords);
        else this.changeTaskMap();
    }

    protected onOrderLoadFinished(_name: string) {
        if (!this.guide9NextOrderRefreshVersion || this.orderRefreshVersion < this.guide9NextOrderRefreshVersion) {
            return;
        }
        this.guide9NextOrderRefreshVersion = 0;
        this.tryAdvanceGuide9AfterOrderDataApplied();
    }

    protected onOrderLoadFailed(_name: string) {}

    protected shouldSkipOrderLoad(_name: string): boolean {
        return false;
    }

    protected invalidateOrderRequests(): void {
        this.orderRequestVersion++;
    }

    protected onFireRewardNodesRefreshed() {}

    protected onOrderMenuUpdated() {}

    protected onOrderAppearReady(_name: string) {}

    protected hasPendingOrderRefresh() {
        return (
            !!this.pendingOrderRefreshName ||
            this.pendingOrderRefreshSilentAvatarAppear ||
            this.pendingOrderRefreshUserOperation ||
            this.orderRefreshDeferredDuringExit
        );
    }

    protected shouldDeferOrderAppearAnimation(_name: string) {
        return false;
    }

    protected playPendingOrderAppearAnimation() {
        const pending = this.pendingOrderAppearAnimation;
        this.pendingOrderAppearAnimation = undefined;
        if (!pending || pending.avatarNodes.length <= 0) {
            return;
        }
        this.playOrderAppearAnimation(pending.name, pending.avatarNodes, pending.silentAvatarAppear);
    }

    private unlockOrderIconTipClick() {
        this.orderIconTipClickLocked = false;
    }

    private unlockOrderIconTipClickAfterPopup() {
        if (!cc.isValid(this.node)) {
            this.unlockOrderIconTipClick();
            return;
        }
        this.scheduleOnce(() => {
            this.unlockOrderIconTipClick();
        }, 0);
    }

    private onOrderIconTipClick(event: { node: cc.Node }) {
        if (this.orderIconTipClickLocked) {
            return;
        }

        const gameWork = this.getComponent(GameWork);
        if (!gameWork) {
            return;
        }

        const sourceNode = event.node;
        const orderNode = sourceNode.parent?.parent?.parent;
        const orderGuid = orderNode ? Number(this.getOrderNodeGuid(orderNode) || 0) : 0;
        const popupEventData = { orderGuid, sourceNode };
        this.orderIconTipClickLocked = true;
        gameWork.onTipDetailClick(
            event,
            () => {
                this.unlockOrderIconTipClickAfterPopup();
                this.emitUI(UIEventName.UIGame_orderIconTipOpened, popupEventData);
            },
            () => {
                this.unlockOrderIconTipClick();
                this.emitUI(UIEventName.UIGame_orderIconTipOpenFailed, popupEventData);
            },
        );
    }

    protected prepareSmileOrderFeedEffect() {
        this.touchMove?.setIdleHintBlocked(this, true);
        this.smileOrderFeedPresentationState.active = true;
        this.captureSmileOrderFeedTargetStates();
        return UIFeedEffectUICtrl.prepare(this.node, true);
    }

    protected beginSmileOrderFeedRewardPresentation() {
        this.touchMove?.setIdleHintBlocked(this, true);
        this.smileOrderFeedPresentationState.active = true;
        this.captureSmileOrderFeedTargetStates();
    }

    protected cancelSmileOrderFeedRewardPresentation() {
        this.restoreSmileOrderFeedTargetStates();
    }

    public isSmileOrderFeedPresentationActive(): boolean {
        return this.smileOrderFeedPresentationState.active;
    }

    protected async playSmileOrderFeedEffect(onFinished?: () => void, preparedEffect?: cc.Node) {
        this.touchMove?.setIdleHintBlocked(this, true);
        this.smileOrderFeedPresentationState.active = true;
        const targetStates = this.captureSmileOrderFeedTargetStates();
        if (targetStates.length <= 0) {
            if (preparedEffect && cc.isValid(preparedEffect)) {
                preparedEffect.destroy();
            }
            this.restoreSmileOrderFeedTargetStates();
            if (onFinished) {
                onFinished();
            }
            return;
        }
        const targets = targetStates.map(state => state.target);

        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            this.restoreSmileOrderFeedTargetStates();
            onFinished?.();
        };

        try {
            await UIFeedEffectUICtrl.play(
                this.node,
                {
                    targets,
                    flyEffectPath: ArtPath['FX_ssjg'].path,
                    mainEffectPath: ArtPath['FX_huiminxingdong5'].path,
                    mainFollowupEffect: ArtPath['FX_huiminxingdong5shouzhi'],
                    maskFromStart: !!preparedEffect,
                    mainSoundId: SoundID.residentApproveB,
                    mainSoundDelay: 0.25, // 留出最后一枚棋子落盘音的尾音，仅延后点赞声音。
                    flySoundId: SoundID.residentFlyB,
                    targetHitSoundId: SoundID.shouqian,
                    targetHitEffectChildName: 'icon',
                    targetHitEffectOffset: cc.v2(-20, 0),
                    startPos: cc.v2(this.smileOrderFeedFlyStartX, this.smileOrderFeedFlyStartY),
                    flightDuration: this.smileOrderFeedFlyDuration,
                    queueInterval: this.smileOrderFeedFlyInterval,
                    onTargetArrived: target => {
                        const state = targetStates.find(item => item.target === target);
                        if (!state || state.arrived || !cc.isValid(state.target, true)) {
                            return;
                        }
                        state.arrived = true;
                        state.target.active = state.active;
                    },
                    onFinished: finish,
                },
                preparedEffect,
            );
        } catch {
            if (preparedEffect && cc.isValid(preparedEffect, true)) {
                preparedEffect.destroy();
            }
            finish();
        }
    }

    private captureSmileOrderFeedTargetStates() {
        this.restoreSmileOrderFeedTargetStates(false);
        const targetStates = this.getSmileOrderFeedTargetNodes().map(target => ({
            target,
            active: target.__smileOrderBusinessActive ?? target.active,
            arrived: false,
        }));
        targetStates.forEach(state => {
            state.target.active = false;
        });
        this.smileOrderFeedPresentationState.targets = targetStates;
        return targetStates;
    }

    private syncSmileOrderFeedTargetState(target: SmileOrderFeedTargetNode, businessActive: boolean) {
        target.__smileOrderBusinessActive = businessActive;
        if (!this.smileOrderFeedPresentationState.active) {
            target.active = businessActive;
            return;
        }

        let targetState = this.smileOrderFeedPresentationState.targets.find(state => state.target === target);
        if (!targetState) {
            targetState = {
                target,
                active: businessActive,
                arrived: false,
            };
            this.smileOrderFeedPresentationState.targets.push(targetState);
        } else {
            targetState.active = businessActive;
        }
        target.active = targetState.arrived ? businessActive : false;
    }

    private restoreSmileOrderFeedTargetStates(endPresentation = true) {
        const targetStates = this.smileOrderFeedPresentationState.targets;
        this.smileOrderFeedPresentationState.targets = [];
        if (endPresentation) {
            this.smileOrderFeedPresentationState.active = false;
        }
        targetStates.forEach(state => {
            if (!state.arrived && cc.isValid(state.target, true)) {
                state.target.active = state.active;
            }
        });
        if (endPresentation) {
            this.touchMove?.setIdleHintBlocked(this, false);
        }
    }

    private getSmileOrderFeedTargetNodes(): SmileOrderFeedTargetNode[] {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return [];
        }

        return content.children
            .filter(orderNode => cc.isValid(orderNode))
            .map(orderNode => orderNode.getChildByName('rewardNode')?.getChildByName('rewardS'))
            .filter(rewardS => !!rewardS && cc.isValid(rewardS)) as SmileOrderFeedTargetNode[];
    }

    private clearEmptyOrderRecovery(): void {
        if (this.emptyOrderRecoveryCallback) {
            this.unschedule(this.emptyOrderRecoveryCallback);
            this.emptyOrderRecoveryCallback = undefined;
        }
    }

    /** 最后一个可用的非长线订单提交后，给新订单推送三秒时间。 */
    private scheduleEmptyOrderRecovery(): void {
        const hasAvailableOrder = (): boolean =>
            this.gameModel.orderData.some(
                (order: orderData) => !this.isLineOrder(order) && !this.clickedOrderRewardGuids.has(order['guid']),
            );
        if (this.emptyOrderRecoveryCallback || hasAvailableOrder()) {
            return;
        }

        const generation = this.orderRewardRequestGeneration;
        const recover = (): void => {
            if (this.emptyOrderRecoveryCallback !== recover) {
                return;
            }
            this.emptyOrderRecoveryCallback = undefined;
            if (generation !== this.orderRewardRequestGeneration || !cc.isValid(this.node) || hasAvailableOrder()) {
                return;
            }
            void this.orderShow('chuxian');
        };
        this.emptyOrderRecoveryCallback = recover;
        this.scheduleOnce(recover, OrderWork.EmptyOrderRecoveryDelay);
    }

    /** 拉取订单列表 */
    protected async orderShow(name: string = '') {
        if (!cc.isValid(this.node)) {
            return;
        }
        if (this.shouldSkipOrderLoad(name)) {
            return;
        }

        const requestVersion = ++this.orderRequestVersion;
        const orderDataVersion = this.gameModel.orderDataVersion;
        await HttpManager.Instance.request<{ menus: orderData[]; left_time: number; build: false }, {}>(
            {
                msgId: NetRequestCode.orderShow,
                param: {},
            },
            data => {
                if (requestVersion !== this.orderRequestVersion) {
                    return;
                }
                if (orderDataVersion !== this.gameModel.orderDataVersion) {
                    void this.orderShow(name);
                    return;
                }
                this._onOrderShowSuccess(data, name);
            },
            response => {
                if (requestVersion !== this.orderRequestVersion) {
                    return;
                }
                this._httpFailed(response);
                this.onOrderLoadFailed(name);
            },
        );
    }

    /** 订单回包：缓存到 PlayerManager 并刷新订单列表 UI */
    private _onOrderShowSuccess(data: { menus: orderData[]; left_time: number; build: false }, name: string) {
        if (!cc.isValid(this.node)) {
            return;
        }

        this.gameModel.setOrderData(data['menus'], true);
        const orderTime = this.gameModel.orderTime;
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        //避免重复倒计时 订单
        if (orderTime <= currentTime) {
            this.gameModel.setOrderTime(data['left_time']);
        }
        this.loadOrder({ name });
    }

    /**
     * 根据 `PlayerManager.orderData` 渲染订单列表，并在棋盘/仓库中匹配所需道具：
     * - 单个订单内部用临时字段/集合避免同一件道具被重复占用；不同订单可以同时匹配同一个道具
     * - 若订单所需道具全部匹配成功，则显示按钮，并把 gitemid 列表编码到节点 name
     */
    loadOrder(options: LoadOrderOptions = {}) {
        const { name = '', silentAvatarAppear = false, refreshPendingMatches = false, userOperation = false } = options;
        if (!cc.isValid(this.node)) {
            return;
        }
        this.observeGiftOrderCountdown();
        if (this.shouldSkipOrderLoad(name)) {
            return;
        }
        if (!this.isBoardReadyForOrderReward()) {
            if (name) {
                this.pendingOrderRefreshName = name;
                this.pendingOrderRefreshSilentAvatarAppear = false;
            } else if (silentAvatarAppear) {
                this.pendingOrderRefreshSilentAvatarAppear = true;
            }
            if (userOperation) {
                this.pendingOrderRefreshUserOperation = true;
            }
            this.orderRefreshDeferredDuringExit = true;
            return;
        }
        this.orderRefreshDeferredDuringExit = false;
        if ((this.exitingOrderRewardGuids.size > 0 || this.orderRewardBatchRefreshLocked) && !refreshPendingMatches) {
            this.orderRefreshDeferredDuringExit = true;
            if (name) {
                this.pendingOrderRefreshName = name;
                this.pendingOrderRefreshSilentAvatarAppear = false;
            } else if (silentAvatarAppear) {
                this.pendingOrderRefreshSilentAvatarAppear = true;
            }
            if (userOperation) {
                this.pendingOrderRefreshUserOperation = true;
            }
            return;
        }

        const gameWork = this.getComponent(GameWork);
        const orderTime = this.gameModel.orderTime;
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        //避免重复倒计时 订单
        if (orderTime > currentTime) {
            //存在订单倒计时
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: orderTime, id: this.gameModel.playerManager.getItemTimerId(Items.Order) }],
                UIEventName.UIGame_orderTime,
            );
        }
        const sourceOrderData = this.gameModel.orderData;
        if (!sourceOrderData) {
            return;
        }
        const orderData = this.getVisibleOrderData(sourceOrderData);
        const orderRenderEntries = this.createOrderRenderEntries(orderData);
        const orderRenderSignature = orderRenderEntries.map(entry => entry.signature).join(';');
        const contentTop = this.getChildByUrl('orderScroll');
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!contentTop || !content || !cc.isValid(contentTop) || !cc.isValid(content)) {
            return;
        }
        if (this.canSkipOrderRender(orderRenderSignature, name, silentAvatarAppear)) {
            const refreshVersion = this.orderRefreshVersion;
            this.scheduleOrderTaskMapRefresh();
            this.notifyFireStageOrderRenderReady();
            this.onOrderLoadFinished(name);
            if (refreshVersion === this.orderRefreshVersion) this.onOrderAppearReady(name);
            return;
        }
        const isInitialOrderRender = !this.hasRenderedOrderOnce;
        const refreshVersion = ++this.orderRefreshVersion;
        // 订单节点按 id 复用，旧协议回退到 guid。交单、引导和位置锁仍使用当前 guid。
        // 只有订单新增/移除时才创建或销毁节点，棋盘匹配、奖励、按钮等状态直接刷新到已有节点。
        if (!this.orderPrefab || !cc.isValid(this.orderPrefab)) {
            this.orderPrefab = this.getChildByUrl('orderScroll/view/content/orderGroup/order');
            if (!this.orderPrefab || !cc.isValid(this.orderPrefab)) {
                return;
            }
            this.orderPrefab.removeFromParent(false);
            this.orderPrefab.active = false;
        }
        this.lastOrderRenderSignature = orderRenderSignature;
        let firstRenderPosition: cc.Vec2 | undefined;
        if (!this.hasRenderedOrderOnce) {
            if (!this.firstOrderRenderPosition) {
                this.firstOrderRenderPosition = contentTop.getPosition();
                contentTop.setPosition(9999, 0);
            }
            firstRenderPosition = this.firstOrderRenderPosition;
        }

        const reusableOrderNodes = this.collectReusableOrderNodes(content, orderRenderEntries);
        this.gameModel.maps.forEach((v: mapData) => {
            v['choose'] = false; //重置地图道具的选中状态
        });
        this.gameModel.storeData.forEach((v: mapData) => {
            v['choose'] = false; //重置地图道具的选中状态
        });
        this.gameModel.setTaskReward(0); //重置订单奖励完成情况
        const newCharacterAvatarNodes: cc.Node[] = [];
        const avatarReadyList: Promise<void>[] = [];
        const orderNodes: PlaceOrderOptions[] = [];
        const placeOrderNode = (options: PlaceOrderOptions) => {
            options.node.active = true;
            orderNodes.push(options);
        };
        orderRenderEntries.forEach(({ order: v, renderBills, matchState, signature }) => {
            const orderGuid = v['guid'];
            const previousOrderNode = this.getOrderNodeByGuid(v['guid']);
            if (this.shouldPreservePendingOrderNode(orderGuid) && previousOrderNode && cc.isValid(previousOrderNode)) {
                previousOrderNode.active = true;
                return;
            }
            const wasOrderComplete = (previousOrderNode as OrderRuntimeNode)?.__orderCanComplete === true;
            const newNode = this.getOrderNode(content, v, reusableOrderNodes);
            if (!newNode) {
                return;
            }
            if (this.canReuseOrderPresentation({ node: newNode, signature, name, silentAvatarAppear })) {
                matchState.boardGitemids.forEach(gitemid => this.markOrderMapItemChosen(gitemid));
                this.gameModel.storeData.forEach(item => {
                    item['choose'] = matchState.storeGitemids.indexOf(Number(item['gitemid'])) >= 0;
                });
                matchState.taskRewardGitemids.forEach(gitemid => this.gameModel.setTaskReward(gitemid));
                placeOrderNode({
                    node: newNode,
                    order: v,
                    matched: matchState.matchedCount,
                    required: renderBills.length,
                });
                return;
            }
            this.resetOrderNode(newNode);
            let orderCompleteVisual:
                | { restart: boolean; isResourceOrder: boolean; playAvatarAnimation: boolean; playSound: boolean }
                | undefined;
            let isFind: number = 0;
            let isWarehouse: boolean = false; //订单道具是否在仓库里
            let isHouseItems: number[] = [];
            this.gameModel.storeData.forEach((v: mapData) => {
                v['choose'] = matchState.storeGitemids.indexOf(Number(v['gitemid'])) >= 0;
            });
            renderBills.forEach((_vv: billId, i: number) => {
                const icon = newNode
                    .getChildByName('Sprite')
                    .getChildByName('iconGroup')
                    .getChildByName(`icon${i + 1}`);
                if (!icon) {
                    return;
                }
                const document = this.gameModel.TbItem.get(_vv['bill_id'])?.document;
                const atlas = this.getItemAtlas(document);
                if (atlas) {
                    icon.getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(`${_vv['bill_id']}`);
                    // const TBItem = this.TbItem.get(_vv["bill_id"]);
                    // const d = { id: 10002, num: Number(TBItem?.price[0].num), gitemid: 0, guid: 0, type: 0 };
                    // if (!v["show_reward"]) {
                    //     v["show_reward"] = [];
                    // }
                    // v["show_reward"].push(d);
                }
                icon.active = true;
                icon.name = `icon${i + 1}`;
                (icon as OrderRuntimeNode).__tipItemId = _vv['bill_id'];
                (icon as OrderRuntimeNode).__orderGitemid = undefined;
                icon.targetOff(this);
                if (gameWork) {
                    icon.targetOff(gameWork);
                    icon.on('click', this.onOrderIconTipClick, this);
                }
                const match = matchState.matches[i];
                if (match.source !== 'none') {
                    (icon as OrderRuntimeNode).__orderGitemid = match.gitemid;
                    isFind++;
                    icon.getChildByName('true').active = true;
                    if (match.source === 'board') {
                        this.markOrderMapItemChosen(match.gitemid);
                    } else {
                        isHouseItems.push(_vv['bill_id']);
                        isWarehouse = true;
                    }
                }
            });
            const rewardData = MathUtil.reduceItem(v['show_reward'], 'num');
            //判断订单完成
            if (isFind === renderBills.length) {
                let gitemid = '';
                const taskRewardGitemids: number[] = [];
                newNode
                    .getChildByName('Sprite')
                    .getChildByName('iconGroup')
                    .children.forEach((vv: cc.Node) => {
                        const orderGitemid = (vv as OrderRuntimeNode).__orderGitemid;
                        if (vv.active === true && orderGitemid !== undefined) {
                            taskRewardGitemids.push(Number(orderGitemid));
                            gitemid = gitemid ? `${gitemid},${orderGitemid}` : `${orderGitemid}`;
                        }
                    });
                taskRewardGitemids.forEach((orderGitemid: number) => {
                    if (this.isGitemidPendingOrderConsume(orderGitemid)) {
                        return;
                    }
                    this.gameModel.setTaskReward(orderGitemid); //订单可完成时，才显示所需棋子的 taskBg
                });
                if (isWarehouse) {
                    newNode.name = `${v['guid']}-1-${gitemid}-${isHouseItems.toString()}`; //订单id-1代表仓库-道具id
                } else {
                    newNode.name = `${v['guid']}-0-${gitemid}-${isHouseItems.toString()}`; //订单id-0代表地图-道具id
                }
                const buttonNode = newNode.getChildByName('button');
                buttonNode.targetOff(this);
                const hideRewardButton = this.shouldHideOrderRewardButton(v['guid']);
                if (hideRewardButton) {
                    this.hideOrderRewardButton(newNode);
                } else {
                    setOrderViewportChildActive(buttonNode, true);
                    this.setOrderRewardButtonInteractable(newNode, true);
                }
                if (!hideRewardButton) {
                    buttonNode.on('click', this.onOrderRewardClick, this);
                }
                const restartCompleteEffect = !wasOrderComplete;
                (newNode as OrderRuntimeNode).__orderCanComplete = true;
                if (!wasOrderComplete && !isInitialOrderRender) {
                    this.pendingCompletableOrderFocusGuid = orderGuid;
                }
                orderCompleteVisual = {
                    restart: restartCompleteEffect,
                    isResourceOrder: this.isResourceOrderAvatar(v['avatar']),
                    playAvatarAnimation: !isInitialOrderRender,
                    playSound: userOperation,
                };
            } else {
                this.clearPendingOrderCompleteVisual(this.getOrderAvatarNode(newNode));
                this.stopOrderCompleteEffect(newNode);
                this.stopOrderCompleteButtonEffect(newNode.getChildByName('button'));
                (newNode as OrderRuntimeNode).__orderCanComplete = false;
            }

            const rewardS = newNode.getChildByName('rewardNode').getChildByName('rewardS') as SmileOrderFeedTargetNode;
            const smileRewardActive = v['smile'] > 0;
            this.syncSmileOrderFeedTargetState(rewardS, smileRewardActive);
            if (smileRewardActive) {
                //笑脸订单展示笑脸
                rewardS.getChildByName('value').getComponent(cc.Label).string = `+${v['smile']}`;
            }
            if (this.isLineOrder(v)) {
                const rewardLine = newNode
                    .getChildByName(`rewardNode`)
                    .getChildByName('rewardGroup')
                    .getChildByName('rewardLine');
                rewardLine.active = true;
                rewardLine.targetOff(this);
                if (gameWork) {
                    rewardLine.targetOff(gameWork);
                }
                rewardLine.on('click', this.lineOrder.bind(this, v, false), this);
            } else {
                //奖励
                rewardData.forEach((vv: itemsData) => {
                    const rewardNode = newNode.getChildByName(`rewardNode`);
                    if (vv['id'] === Items.RealPersonPkScore || vv['id'] === Items.LotteryTicket) {
                        return;
                    }
                    if (vv['id'] === Items.Power) {
                        this.setOrderPowerRewardNode(rewardNode, vv);
                        return;
                    }
                    if (vv['id'] === Items.Shovel) {
                        this.setOrderShovelRewardNode(newNode, vv);
                        return;
                    }
                    const tbItem = this.gameModel.jsonService.getItemData(vv['id']);
                    if (tbItem?.cate === ItemCate.Prop) {
                        const node = rewardNode.getChildByName(`rewardGroup`).getChildByName(`reward${vv['id']}`);
                        if (!node) {
                            return;
                        }
                        node.active = true;
                        UIUtil.setLabelString(node.getChildByName('value'), `+${vv['num']}`);
                    }
                    if (tbItem?.cate === ItemCate.Card) {
                        const node = newNode.getChildByName(`rewardCard`);
                        if (!node) {
                            return;
                        }
                        setOrderViewportChildActive(node, true);
                        const document = this.gameModel.TbItem.get(vv['id'])?.document;
                        const atlas = this.getItemAtlas(document);
                        if (atlas) {
                            const iconName = this.getCardRewardIconName(vv['id']);
                            node.getChildByName('icon').getComponent(cc.Sprite).spriteFrame =
                                atlas.getSpriteFrame(iconName) || atlas.getSpriteFrame(`${vv['id']}`);
                        }
                        const numNode = node.getChildByName('num');
                        if (numNode) {
                            const cardCarnivalActive = this.isCardCarnivalActive();
                            const cardCarnivalPopupShown = this.gameModel.cardCarnivalTag !== 0;
                            if (!cardCarnivalActive || cardCarnivalPopupShown) {
                                cc.Tween.stopAllByTarget(numNode);
                                numNode.active = cardCarnivalActive;
                                numNode.setScale(1, 1);
                            }
                        }
                        this.bindOrderCardTip(node, Number(vv['id']), Number(v['guid']));
                    }
                });
            }
            this.setOrderRealPersonPkRewardNode(newNode, v);
            this.setOrderMatchPairsRewardNode(newNode, v);
            this.setOrderScoreRewardNode(newNode, rewardData, Items.DriftScore);
            this.setOrderScoreRewardNode(newNode, rewardData, Items.BakingScore);
            if (this.isLineOrder(v)) {
                const rewardLeft = newNode.getChildByName('rewardLeft');
                if (rewardLeft && cc.isValid(rewardLeft)) {
                    setOrderViewportChildActive(
                        rewardLeft,
                        rewardLeft.children.some(child => cc.isValid(child) && child.active),
                    );
                }
            }
            this.updateOrderRewardGroupWidth(newNode);

            const avatarResult = this.updateOrderAvatar(newNode, v, silentAvatarAppear);
            if (avatarResult.loadedCharacterAvatar && avatarResult.avatarNode) {
                newCharacterAvatarNodes.push(avatarResult.avatarNode);
            }
            if (avatarResult.ready) {
                avatarReadyList.push(avatarResult.ready);
            }
            if (orderCompleteVisual) {
                const avatarNode = avatarResult.avatarNode || this.getOrderAvatarNode(newNode);
                if (
                    !silentAvatarAppear &&
                    avatarNode &&
                    cc.isValid(avatarNode) &&
                    ((avatarNode as OrderRuntimeNode).__orderAppearPending ||
                        (avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying)
                ) {
                    this.deferOrderCompleteVisual({
                        orderNode: newNode,
                        avatarNode,
                        restart: orderCompleteVisual.restart,
                        isResourceOrder: orderCompleteVisual.isResourceOrder,
                        playAvatarAnimation: false,
                        playSound: orderCompleteVisual.playSound,
                    });
                } else {
                    this.clearPendingOrderCompleteVisual(avatarNode);
                    this.playOrderCompleteVisual({
                        orderNode: newNode,
                        restart: orderCompleteVisual.restart,
                        isResourceOrder: orderCompleteVisual.isResourceOrder,
                        playAvatarAnimation: orderCompleteVisual.playAvatarAnimation,
                        playSound: orderCompleteVisual.playSound,
                    });
                }
            }
            this.setFireRewardNode(newNode, v['chess_reward'], v['guid']);
            (newNode as OrderRuntimeNode).__orderRenderSignature = signature;
            placeOrderNode({ node: newNode, order: v, matched: isFind, required: renderBills.length });
        });
        this.sortOrderNodes(orderNodes);
        this.restorePendingRewardOrderPositions(content);
        this.releaseUnusedOrderNodes(reusableOrderNodes);
        this.updateOrderContentLayout(content);
        this.schedulePendingCompletableOrderFocus(refreshVersion);
        this.notifyFireStageOrderRenderReady();

        Promise.all(avatarReadyList).then(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.finishOrderRefresh({
                refreshVersion,
                name,
                contentTop,
                firstRenderPosition,
                newCharacterAvatarNodes,
                silentAvatarAppear,
            });
        });
    }

    public getIdleHintOrderTargetItemIds(scope: 'first' | 'all' | 'visible' = 'first'): number[] {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) return [];
        const viewNode = scope === 'visible' ? this.getChildByUrl('orderScroll/view') : undefined;
        if (scope === 'visible' && (!viewNode || !cc.isValid(viewNode) || !viewNode.activeInHierarchy)) return [];
        const viewRect = viewNode ? this.getNodeSelfWorldRect(viewNode) : undefined;
        const orders = this.getVisibleOrderData(this.gameModel.orderData || []);
        const inventory = this.createOrderMatchInventory();
        const missingItemIds = new Set<number>();
        // 合并提示参考首个订单；生成器提示优先参考视口内订单，再回退全部订单。
        for (const node of content.children) {
            const guid = Number((node as OrderRuntimeNode).__orderGuid || 0);
            if (!cc.isValid(node) || !node.active || !guid || this.clickedOrderRewardGuids.has(guid)) continue;
            if (
                viewRect &&
                (!node.activeInHierarchy ||
                    node.opacity <= 0 ||
                    !this.isViewportRectIntersecting(viewRect, this.getNodeSelfWorldRect(node)))
            )
                continue;
            const order = orders.find(value => Number(value['guid']) === guid);
            if (!order) continue;
            const state = this.createOrderMatchSignature(guid, this.getRenderableOrderBills(order['bills']), inventory);
            state.matches.forEach(match => {
                if (match.source === 'none') missingItemIds.add(match.itemId);
            });
            if (scope === 'first') break;
        }
        return Array.from(missingItemIds);
    }

    private getVisibleOrderData(orderData: orderData[]) {
        return this.gameModel.getVisibleOrderData(orderData);
    }

    private sortOrderNodes(orderNodes: PlaceOrderOptions[]) {
        const entries = orderNodes.map((data, index) => ({ data, index }));
        entries.sort((left, right) => {
            const a = left.data;
            const b = right.data;
            const aComplete = a.matched === a.required;
            const bComplete = b.matched === b.required;
            const giftOrderDiff =
                Number(b.order['type'] === OrderType.Gift) - Number(a.order['type'] === OrderType.Gift);
            // 长线设计图订单固定置后，其余订单沿用可完成、已满足 2/1/0 件分组。
            const lineOrderDiff = Number(this.isLineOrder(a.order)) - Number(this.isLineOrder(b.order));
            const completionDiff = (bComplete ? 3 : b.matched) - (aComplete ? 3 : a.matched);
            const smileDiff = Number(b.order['smile'] > 0) - Number(a.order['smile'] > 0);
            return giftOrderDiff || lineOrderDiff || completionDiff || smileDiff || left.index - right.index;
        });
        entries.forEach(({ data }, index) => data.node.setSiblingIndex(index));
    }

    private getOrderBillCount(bills: billId[]) {
        const countMap = new Map<number, number>();
        bills.forEach((bill: billId) => {
            const billId = bill['bill_id'];
            countMap.set(billId, (countMap.get(billId) || 0) + 1);
        });
        return countMap;
    }

    protected shouldShowTaskBgAfterPredictedMerge(data: PredictedMergeTaskBgOptions) {
        const { sourceX, sourceY, targetX, targetY, predictedItemId } = data;
        if (!predictedItemId) {
            return false;
        }

        return this.getVisibleOrderData(this.gameModel.orderData || []).some((order: orderData) => {
            const bills = this.getRenderableOrderBills(order?.['bills']);
            if (!bills.some(bill => Number(bill?.['bill_id'] || 0) === predictedItemId)) {
                return false;
            }

            const availableCounts = this.getAvailableStoreItemCountForSignature(order['guid']);
            const usedGitemids = new Set<number>();
            this.gameModel.board.forEach((row, y) => {
                row?.forEach((cell, x) => {
                    if ((x === sourceX && y === sourceY) || (x === targetX && y === targetY)) {
                        return;
                    }
                    if (
                        !this.isOrderBoardCellAvailable({ cell, orderGuid: order['guid'], x, y }) ||
                        usedGitemids.has(cell.gitemid)
                    ) {
                        return;
                    }
                    usedGitemids.add(cell.gitemid);
                    availableCounts.set(cell.item, (availableCounts.get(cell.item) || 0) + 1);
                });
            });

            const targetCell = this.gameModel.board[targetY]?.[targetX];
            if (targetCell?.mask === 0) {
                availableCounts.set(predictedItemId, (availableCounts.get(predictedItemId) || 0) + 1);
            }

            const needCounts = this.getOrderBillCount(bills);
            return Array.from(needCounts.entries()).every(
                ([itemId, count]) => (availableCounts.get(itemId) || 0) >= count,
            );
        });
    }

    private getRenderableOrderBills(bills?: billId[]): billId[] {
        if (!Array.isArray(bills)) {
            return [];
        }
        const chessTable = this.gameModel.jsonService.getTbChess();
        return bills
            .filter(bill => !!bill && !!bill['bill_id'])
            .slice(0, 3)
            .map((bill, index) => ({ bill, index, chess: chessTable.get(bill['bill_id']) }))
            .sort((left, right) => {
                return (
                    (right.chess?.level ?? 0) - (left.chess?.level ?? 0) ||
                    (left.chess?.series ?? 0) - (right.chess?.series ?? 0) ||
                    left.index - right.index
                );
            })
            .map(entry => entry.bill);
    }

    private canSkipOrderRender(signature: string, name: string, silentAvatarAppear: boolean) {
        if (!this.hasRenderedOrderOnce) {
            return false;
        }
        if (name || silentAvatarAppear || this.orderRefreshFinishedCallback) {
            return false;
        }
        return signature === this.lastOrderRenderSignature;
    }

    private canReuseOrderPresentation(options: ReuseOrderPresentationOptions) {
        const { node, signature, name, silentAvatarAppear } = options;
        const avatar = this.getOrderAvatarNode(node);
        return (
            this.hasRenderedOrderOnce &&
            !name &&
            !silentAvatarAppear &&
            (node as OrderRuntimeNode).__orderRenderSignature === signature &&
            !(node as OrderRuntimeNode).__orderAvatarReady &&
            !(node as OrderRuntimeNode).__orderAvatarForceRefresh &&
            !!avatar &&
            cc.isValid(avatar) &&
            avatar.children.length > 0 &&
            !(avatar as OrderRuntimeNode).__orderAppearPending &&
            !(avatar as OrderRuntimeNode).__orderAppearTimelinePlaying
        );
    }

    private getOrderCacheKey(order: orderData): string {
        return order['id'] ? `id:${order['id']}` : `guid:${order['guid']}`;
    }

    private createOrderRenderEntries(orderData: orderData[]): OrderRenderEntry[] {
        const cardCarnivalActive = this.isCardCarnivalActive() ? 1 : 0;
        const cardCarnivalPopupShown = this.gameModel.cardCarnivalTag !== 0 ? 1 : 0;
        const realPersonPkActive = this.isRealPersonPkOrderRewardActive() ? 1 : 0;
        const matchPairsActive = this.isMatchPairsOrderRewardActive() ? 1 : 0;
        const inventory = this.createOrderMatchInventory();
        const previous = this.orderMatchSnapshot;
        const pendingSignature = [
            Array.from(this.pendingOrderConsumeGitemids).join(','),
            Array.from(this.pendingOrderConsumeGitemidsByOrderGuid, ([guid, ids]) => `${guid}:${ids.join(',')}`).join(
                ';',
            ),
        ].join('|');
        const changedItemIds = this.getChangedOrderMatchItemIds(inventory, previous?.inventory);
        const entries: OrderMatchSnapshot['entries'] = new Map();
        const result = orderData
            .map((order: orderData) => {
                if (!order || !order['guid']) {
                    return;
                }
                const renderBills = this.getRenderableOrderBills(order['bills']);
                if (renderBills.length <= 0) {
                    return;
                }
                const billKey = renderBills.map((bill: billId) => Number(bill['bill_id'] || 0)).join(',');
                const cacheKey = this.getOrderCacheKey(order);
                const cached = previous?.entries.get(cacheKey);
                const canReuseMatch =
                    cached?.billKey === billKey &&
                    (cached.guid === order['guid'] || this.pendingOrderConsumeGitemids.size === 0) &&
                    previous?.pendingSignature === pendingSignature &&
                    !renderBills.some(bill => changedItemIds.has(Number(bill['bill_id'] || 0)));
                const matchState = canReuseMatch
                    ? cached.matchState
                    : this.createOrderMatchSignature(order['guid'], renderBills, inventory);
                entries.set(cacheKey, { guid: order['guid'], billKey, matchState });
                const rewardKey = this.createItemsSignature(order['show_reward']);
                const chessRewardKey = (order['chess_reward'] || []).map(value => `${value}`).join(',');
                const signature = [
                    cacheKey,
                    order['guid'],
                    order['type'] || 0,
                    order['end_time'] || 0,
                    order['avatar'] || 0,
                    this.getOrderAvatarPrefabName(order),
                    order['smile'] || 0,
                    billKey,
                    rewardKey,
                    chessRewardKey,
                    matchState.signature,
                    this.createOrderRuntimeSignature(order['guid']),
                    cardCarnivalActive,
                    cardCarnivalPopupShown,
                    realPersonPkActive,
                    matchPairsActive,
                ].join('|');
                return { order, renderBills, matchState, signature };
            })
            .filter((entry): entry is OrderRenderEntry => !!entry);
        this.orderMatchSnapshot = { inventory, pendingSignature, entries };
        return result;
    }

    private getChangedOrderMatchItemIds(inventory: OrderMatchInventory, previous?: OrderMatchInventory) {
        const changed = new Set<number>();
        const sameIds = (left: number[] | undefined, right: number[] | undefined) =>
            !!left && !!right && left.length === right.length && left.every((id, index) => id === right[index]);
        inventory.forEach((items, itemId) => {
            const old = previous?.get(itemId);
            if (!old || !sameIds(items['board'], old['board']) || !sameIds(items['store'], old['store']))
                changed.add(itemId);
        });
        previous?.forEach((_items, itemId) => {
            if (!inventory.has(itemId)) changed.add(itemId);
        });
        return changed;
    }

    private createItemsSignature(items?: itemsData[]) {
        return MathUtil.reduceItem((items || []).slice(), 'num')
            .map((item: itemsData) =>
                [
                    item['id'] || 0,
                    item['num'] || 0,
                    item['gitemid'] || 0,
                    item['guid'] || 0,
                    item['type'] || 0,
                    item['state'] || 0,
                    item['end_time'] || 0,
                ].join(':'),
            )
            .join(',');
    }

    private createOrderRuntimeSignature(orderGuid: number) {
        const rewardPresented = this.completedOrderRewardPresentations.get(orderGuid)?.presented === true;
        const rewardPending = !rewardPresented && this.pendingOrderRewardGuids.has(orderGuid);
        return [
            rewardPending ? 1 : 0,
            rewardPending && this.hiddenOrderRewardButtonGuids.has(orderGuid) ? 1 : 0,
            !rewardPresented && this.clickedOrderRewardGuids.has(orderGuid) ? 1 : 0,
            !rewardPresented && this.completedOrderRewardGuids.has(orderGuid) ? 1 : 0,
            !rewardPresented && this.exitingOrderRewardGuids.has(orderGuid) ? 1 : 0,
            rewardPresented ? 1 : 0,
        ].join('');
    }

    private shouldPreservePendingOrderNode(orderGuid: number) {
        return (
            this.clickedOrderRewardGuids.has(orderGuid) &&
            this.completedOrderRewardPresentations.get(orderGuid)?.presented !== true
        );
    }

    private createOrderMatchInventory(): OrderMatchInventory {
        const inventory: OrderMatchInventory = new Map();
        const addItem = (itemId: number, gitemid: number, source: 'board' | 'store') => {
            let items = inventory.get(itemId);
            if (!items) {
                items = { 'board': [], 'store': [] };
                inventory.set(itemId, items);
            }
            items[source].push(gitemid);
        };
        const usedBoardGitemids = new Set<number>();
        this.gameModel.board.forEach((row, y) => {
            row?.forEach((cell, x) => {
                if (
                    !cell ||
                    !cell.gitemid ||
                    !cell.item ||
                    cell.mask !== 0 ||
                    (cell.type !== ChessType.Common &&
                        cell.type !== ChessType.luck &&
                        cell.type !== ChessType.superLuck) ||
                    this.gameModel.isPendingMoveBoardCell(x, y) ||
                    usedBoardGitemids.has(cell.gitemid)
                )
                    return;
                usedBoardGitemids.add(cell.gitemid);
                addItem(cell.item, Number(cell.gitemid), 'board');
            });
        });
        this.gameModel.storeData.forEach(item => {
            if (item?.['id']) addItem(item['id'], Number(item['gitemid'] || 0), 'store');
        });
        return inventory;
    }

    private createOrderMatchSignature(
        orderGuid: number,
        renderBills: billId[],
        inventory = this.createOrderMatchInventory(),
    ): OrderMatchResult {
        const billCount = this.getOrderBillCount(renderBills);
        const chosenBoardGitemids = new Set<number>();
        const chosenStoreGitemids = new Set<number>();
        const availableItems: OrderMatchInventory = new Map();
        billCount.forEach((_count, itemId) => {
            const items = inventory.get(itemId);
            availableItems.set(itemId, {
                'board': (items?.['board'] || []).filter(
                    gitemid => !this.isGitemidPendingForOtherOrder(gitemid, orderGuid),
                ),
                'store': (items?.['store'] || []).filter(
                    gitemid => !this.isGitemidPendingForOtherOrder(gitemid, orderGuid),
                ),
            });
        });
        const matches: { itemId: number; source: string; gitemid: number }[] = [];
        const matchedGitemids: number[] = [];
        let isFind = 0;
        let isWarehouse = false;

        renderBills.forEach((bill: billId) => {
            const billItemId = Number(bill['bill_id'] || 0);
            const needCount = billCount.get(billItemId) || 0;
            const isRepeatBillItem = needCount > 1;
            let source = 'none';
            let matchedGitemid = 0;

            const items = availableItems.get(billItemId);
            if (!items) {
                return;
            }
            const boardGitemid = items['board'].find(gitemid => !chosenBoardGitemids.has(gitemid));
            if (boardGitemid !== undefined) {
                matchedGitemid = boardGitemid;
                chosenBoardGitemids.add(matchedGitemid);
                source = 'board';
                isFind++;
            } else {
                const availableItemCount = items['board'].length + items['store'].length;
                const canUseWarehouse = !isRepeatBillItem || availableItemCount >= needCount;
                const storeGitemid = canUseWarehouse
                    ? items['store'].find(gitemid => !chosenStoreGitemids.has(gitemid))
                    : undefined;
                if (storeGitemid !== undefined) {
                    matchedGitemid = storeGitemid;
                    chosenStoreGitemids.add(matchedGitemid);
                    source = 'store';
                    isWarehouse = true;
                    isFind++;
                }
            }

            if (matchedGitemid) {
                matchedGitemids.push(matchedGitemid);
            }
            matches.push({ itemId: billItemId, source, gitemid: matchedGitemid });
        });

        const taskRewardGitemids =
            isFind === renderBills.length
                ? matchedGitemids.filter((gitemid: number) => !this.isGitemidPendingOrderConsume(gitemid))
                : [];
        return {
            signature: `${isFind}/${renderBills.length}:${isWarehouse ? 1 : 0}:${matches.map(match => `${match.itemId}:${match.source}:${match.gitemid}`).join(',')}:${taskRewardGitemids.join(',')}`,
            matches,
            matchedCount: isFind,
            boardGitemids: Array.from(chosenBoardGitemids),
            storeGitemids: Array.from(chosenStoreGitemids),
            taskRewardGitemids,
        };
    }

    private getAvailableStoreItemCountForSignature(orderGuid?: number) {
        const countMap = new Map<number, number>();
        (this.gameModel.storeData || []).forEach((item: mapData) => {
            if (!item || !item['id'] || this.isGitemidPendingForOtherOrder(item['gitemid'], orderGuid)) {
                return;
            }
            countMap.set(item['id'], (countMap.get(item['id']) || 0) + 1);
        });
        return countMap;
    }

    private isGitemidPendingForOtherOrder(gitemid: number | string | undefined, orderGuid?: number) {
        const pendingGitemid = Number(gitemid || 0);
        if (!pendingGitemid || !this.pendingOrderConsumeGitemids.has(pendingGitemid)) {
            return false;
        }

        const ownPendingGitemids =
            orderGuid !== undefined ? this.pendingOrderConsumeGitemidsByOrderGuid.get(orderGuid) : undefined;
        return !ownPendingGitemids || !ownPendingGitemids.some(value => Number(value) === pendingGitemid);
    }

    private isGitemidPendingOrderConsume(gitemid: number | string | undefined) {
        const pendingGitemid = Number(gitemid || 0);
        return !!pendingGitemid && this.pendingOrderConsumeGitemids.has(pendingGitemid);
    }

    private isOrderBoardCellAvailable(options: OrderBoardCellAvailableOptions) {
        const { cell, itemId, chosenBoardGitemids, orderGuid, x, y } = options;
        if (!cell || !cell.gitemid || cell.mask !== 0 || !cell.item) {
            return false;
        }
        if (x !== undefined && y !== undefined && this.gameModel.isPendingMoveBoardCell(x, y)) {
            return false;
        }
        if (itemId !== undefined && cell.item !== itemId) {
            return false;
        }
        if (chosenBoardGitemids?.has(cell.gitemid)) {
            return false;
        }
        if (this.isGitemidPendingForOtherOrder(cell.gitemid, orderGuid)) {
            return false;
        }
        return cell.type === ChessType.Common || cell.type === ChessType.luck || cell.type === ChessType.superLuck;
    }

    private isCardCarnivalActive() {
        const cardCarnivalTime = Number(this.gameModel.cardCarnivalTimes || 0);
        if (!cardCarnivalTime) {
            return false;
        }
        return cardCarnivalTime > this.gameModel.playerManager.getCurrentServerTime();
    }

    private getCardRewardIconName(itemId: number) {
        return this.isCardCarnivalActive() ? `${itemId}` : `${itemId}`;
    }

    private getOrderCardTipTargetNode(rewardCard?: cc.Node) {
        if (!rewardCard || !cc.isValid(rewardCard)) {
            return undefined;
        }
        return (rewardCard.getChildByName('Card') || rewardCard.getChildByName('icon')) as
            | OrderCardTipTargetNode
            | undefined;
    }

    private bindOrderCardTip(rewardCard: cc.Node, cardPackId: number, orderGuid: number) {
        const target = this.getOrderCardTipTargetNode(rewardCard);
        if (!target || !cardPackId || !orderGuid) {
            return;
        }
        const button = target.getComponent(cc.Button) || target.addComponent(cc.Button);
        button.enabled = true;
        button.interactable = true;
        target.targetOff(this);
        target.__orderCardPackId = cardPackId;
        target.__orderGuid = orderGuid;
        target.on('click', this.onOrderCardTipClick, this);
    }

    private clearOrderCardTip(rewardCard?: cc.Node) {
        const target = this.getOrderCardTipTargetNode(rewardCard);
        if (!target) {
            return;
        }
        target.targetOff(this);
        target.__orderCardPackId = undefined;
        target.__orderGuid = undefined;
    }

    private onOrderCardTipClick(button?: cc.Button) {
        const target = button?.node as OrderCardTipTargetNode | undefined;
        const cardPackId = Number(target?.__orderCardPackId || 0);
        const orderGuid = Number(target?.__orderGuid || 0);
        if (!target || !cc.isValid(target) || !cardPackId || !orderGuid) {
            return;
        }
        this.emitUI(UIControllerName.UICardTip, { cardPackId, node: target, orderGuid });
    }

    private isRealPersonPkOrderRewardActive() {
        return this.isRealPersonPkEntryVisible() && this.isRealPersonPkOrderHasStart();
    }

    private isMatchPairsOrderRewardActive() {
        return this.isMatchPairsEntryVisible();
    }

    private isRealPersonPkOrderHasStart() {
        const entryData = this.activityModel.getEntryData(ActivityType.RealPersonPk);
        return !!entryData?.hasStart;
    }

    private getOrderActivityRewardNum(order: orderData | undefined, itemId: number): number {
        const count = (order?.['show_reward'] || []).reduce(
            (sum, reward) => (reward['id'] === itemId ? sum + reward['num'] : sum),
            0,
        );
        return Number.isFinite(count) && count > 0 ? count : 0;
    }

    private getOrderLeftRewardNode(orderNode: cc.Node, itemId: number) {
        const nodeName = `reward${itemId}`;
        return (
            orderNode?.getChildByName('rewardLeft')?.getChildByName(nodeName) ||
            orderNode?.getChildByName(nodeName) ||
            orderNode?.getChildByName('rewardNode')?.getChildByName('rewardGroup')?.getChildByName(nodeName)
        );
    }

    private getOrderRealPersonPkRewardNode(orderNode: cc.Node) {
        return this.getOrderLeftRewardNode(orderNode, Items.RealPersonPkScore);
    }

    private getOrderMatchPairsRewardNode(orderNode: cc.Node) {
        return this.getOrderLeftRewardNode(orderNode, Items.LotteryTicket);
    }

    private getOrderShovelRewardNode(orderNode: cc.Node) {
        return this.getOrderLeftRewardNode(orderNode, Items.Shovel);
    }

    private setOrderRealPersonPkRewardNode(orderNode: cc.Node, orderData: orderData) {
        const rewardNode = this.getOrderRealPersonPkRewardNode(orderNode);
        if (!rewardNode || !cc.isValid(rewardNode)) {
            return;
        }
        if (!this.isRealPersonPkOrderRewardActive()) {
            rewardNode.active = false;
            return;
        }

        const rewardValue = this.getOrderActivityRewardNum(orderData, Items.RealPersonPkScore);
        rewardNode.active = rewardValue > 0;
        const valueNode = rewardNode.getChildByName('num') || rewardNode.getChildByName('value');
        if (valueNode && cc.isValid(valueNode)) {
            UIUtil.setLabelString(valueNode, `${rewardValue}`);
        }
    }

    private setOrderMatchPairsRewardNode(orderNode: cc.Node, orderData: orderData) {
        const rewardNode = this.getOrderMatchPairsRewardNode(orderNode);
        if (!rewardNode || !cc.isValid(rewardNode)) {
            return;
        }
        if (!this.isMatchPairsOrderRewardActive()) {
            rewardNode.active = false;
            return;
        }

        const rewardValue = this.getOrderActivityRewardNum(orderData, Items.LotteryTicket);
        rewardNode.active = rewardValue > 0;
        const valueNode = rewardNode.getChildByName('num') || rewardNode.getChildByName('value');
        if (valueNode && cc.isValid(valueNode)) {
            UIUtil.setLabelString(valueNode, `${rewardValue}`);
        }
    }

    private setOrderScoreRewardNode(orderNode: cc.Node, rewards: itemsData[], itemId: number): void {
        const node = this.getOrderLeftRewardNode(orderNode, itemId);
        if (!node || !cc.isValid(node)) return;
        const reward = rewards.find(value => value['id'] === itemId);
        const count = Number(reward?.['num'] || 0);
        node.active = !!reward && Number.isFinite(count) && (itemId === Items.BakingScore || count > 0);
        const numNode = node.getChildByName('num') || node.getChildByName('value');
        if (numNode) UIUtil.setLabelString(numNode, `${count}`);
    }

    private markOrderMapItemChosen(gitemid: number) {
        this.gameModel.maps.forEach((v: mapData) => {
            if (v['gitemid'] === gitemid) {
                v['choose'] = true;
            }
        });
    }

    private findBoardCellByGitemid(gitemid: number): OrderBoardCellRef | undefined {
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
                if (cell && Number(cell.gitemid) === Number(gitemid)) {
                    return { x, y, cell };
                }
            }
        }

        return undefined;
    }

    private lineOrder(data: orderData, status: boolean) {
        this.emitUI(UIControllerName.UILineOrder, {
            orderData: data,
            itemsData: data?.['show_reward'] || [],
            status,
        });
    }

    private getOrderNodeGuid(node: cc.Node) {
        const orderGuid = (node as OrderRuntimeNode).__orderGuid;
        if (typeof orderGuid === 'number') {
            return orderGuid;
        }
        const parsedGuid = parseInt(node.name.split('-')[0], 10);
        return isNaN(parsedGuid) ? undefined : parsedGuid;
    }

    private getOrderNodeByGuid(orderGuid: number) {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return undefined;
        }
        return content.children.find((node: cc.Node) => this.getOrderNodeGuid(node) === orderGuid);
    }

    private shouldHideOrderRewardButton(orderGuid: number) {
        if (this.completedOrderRewardPresentations.get(orderGuid)?.presented === true) {
            this.clearOrderRewardButtonPending(orderGuid);
            return false;
        }
        if (!this.hiddenOrderRewardButtonGuids.has(orderGuid)) {
            return false;
        }
        if (this.pendingOrderRewardGuids.has(orderGuid)) {
            return true;
        }

        this.clearOrderRewardButtonPending(orderGuid);
        return false;
    }

    private clearOrderRewardButtonPending(orderGuid: number) {
        this.pendingOrderRewardGuids.delete(orderGuid);
        this.hiddenOrderRewardButtonGuids.delete(orderGuid);
        this.updateOrderRewardButtonHideToken(orderGuid);
        if (!this.isOrderRewardButtonHideTokenActive(orderGuid)) {
            this.pruneOrderRewardButtonHideTokens();
        }
    }

    private updateOrderRewardButtonHideToken(orderGuid: number) {
        const token = ++this.orderRewardButtonHideTokenSeed;
        this.orderRewardButtonHideTokens.delete(orderGuid);
        this.orderRewardButtonHideTokens.set(orderGuid, token);
        return token;
    }

    private isOrderRewardButtonHideTokenActive(orderGuid: number) {
        return (
            this.pendingOrderRewardGuids.has(orderGuid) ||
            this.clickedOrderRewardGuids.has(orderGuid) ||
            this.completedOrderRewardPresentations.has(orderGuid) ||
            this.exitingOrderRewardGuids.has(orderGuid)
        );
    }

    private pruneOrderRewardButtonHideTokens() {
        if (this.orderRewardButtonHideTokens.size <= this.orderRewardButtonHistoryLimit) {
            return;
        }
        const historyGuids: number[] = [];
        this.orderRewardButtonHideTokens.forEach((_token, orderGuid) => {
            if (!this.isOrderRewardButtonHideTokenActive(orderGuid)) {
                historyGuids.push(orderGuid);
            }
        });
        const excess = historyGuids.length - this.orderRewardButtonHistoryLimit;
        for (let index = 0; index < excess; index++) {
            this.orderRewardButtonHideTokens.delete(historyGuids[index]);
        }
    }

    private beginOrderRewardBatch(orderGuid: number, orderButtonNode?: cc.Node) {
        if (!orderGuid) {
            return;
        }

        this.resetPresentedOrderRewardState(orderGuid);
        this.orderRewardBatchRefreshLocked = true;
        this.setOrderScrollSlidingLocked(true);
        this.lockCurrentOrderPositions();
        this.clickedOrderRewardGuids.add(orderGuid);
        if (orderButtonNode && cc.isValid(orderButtonNode)) {
            this.clickedOrderRewardButtonNodes.set(orderGuid, orderButtonNode);
        }
    }

    private resetPresentedOrderRewardState(orderGuid: number) {
        if (this.completedOrderRewardPresentations.get(orderGuid)?.presented !== true) {
            return;
        }

        this.clickedOrderRewardGuids.delete(orderGuid);
        this.clickedOrderRewardButtonNodes.delete(orderGuid);
        this.completedOrderRewardGuids.delete(orderGuid);
        this.finishedOrderRewardAnimationGuids.delete(orderGuid);
        this.completedOrderRewardPresentations.delete(orderGuid);
        this.exitingOrderRewardGuids.delete(orderGuid);
        this.orderRewardPositionLocks.delete(orderGuid);
        this.clearOrderRewardButtonPending(orderGuid);
    }

    private recordCompletedOrderReward(orderGuid: number) {
        this.orderRewardBatchRefreshLocked = true;
        this.setOrderScrollSlidingLocked(true);
        this.clickedOrderRewardGuids.add(orderGuid);
        this.completedOrderRewardGuids.add(orderGuid);
        this.completedOrderRewardPresentations.set(orderGuid, {
            presented: false,
            visualsFinished: false,
        });
    }

    private retainPendingOrderRewardPositionLocks() {
        Array.from(this.orderRewardPositionLocks.keys()).forEach((orderGuid: number) => {
            if (!this.shouldPreservePendingOrderNode(orderGuid)) {
                this.orderRewardPositionLocks.delete(orderGuid);
            }
        });
    }

    private presentReadyCompletedOrderRewards() {
        let presented = false;
        let hasNewOrder = false;
        this.completedOrderRewardPresentations.forEach(
            (state: CompletedOrderRewardPresentationState, orderGuid: number) => {
                if (
                    state.presented ||
                    !this.completedOrderRewardGuids.has(orderGuid) ||
                    !this.finishedOrderRewardAnimationGuids.has(orderGuid)
                ) {
                    return;
                }

                state.presented = true;
                hasNewOrder = true;
                presented = true;
            },
        );
        if (presented) {
            this.retainPendingOrderRewardPositionLocks();
        }
        return { presented, hasNewOrder };
    }

    private tryAdvanceOrderRewardBatch() {
        const presentation = this.presentReadyCompletedOrderRewards();
        if (this.isOrderRewardBatchReadyToFlush()) {
            this.tryFlushOrderRewardBatch();
            return;
        }
        if (presentation.presented) {
            this.loadOrder({ name: presentation.hasNewOrder ? 'chuxian' : '', refreshPendingMatches: true });
        }
    }

    private isOrderRewardBatchReadyToFlush() {
        if (this.clickedOrderRewardGuids.size <= 0) {
            return false;
        }

        let ready = true;
        this.clickedOrderRewardGuids.forEach((orderGuid: number) => {
            if (
                !this.completedOrderRewardGuids.has(orderGuid) ||
                !this.finishedOrderRewardAnimationGuids.has(orderGuid) ||
                !this.completedOrderRewardPresentations.get(orderGuid)?.visualsFinished
            ) {
                ready = false;
            }
        });
        return ready;
    }

    public isOrderCompletionPresentationActive(): boolean {
        return (
            this.orderRewardBatchRefreshLocked ||
            this.clickedOrderRewardGuids.size > 0 ||
            this.exitingOrderRewardGuids.size > 0
        );
    }

    private notifyOrderCompletionPresentationFinished() {
        if (this.isOrderCompletionPresentationActive() || !cc.isValid(this.node)) {
            return;
        }
        this.flushPendingOrderFireDetail();
        this.flushGiftOrderFinish();
        this.flushPendingGiftOrderDetail();
        this.emitUI(UIEventName.UIGame_orderCompletionPresentationFinished);
    }

    private clearCompletedOrderRewardBatch() {
        this.clickedOrderRewardGuids.forEach((orderGuid: number) => {
            this.clearOrderRewardButtonPending(orderGuid);
            this.clickedOrderRewardButtonNodes.delete(orderGuid);
        });
        this.clickedOrderRewardGuids.clear();
        this.completedOrderRewardGuids.clear();
        this.finishedOrderRewardAnimationGuids.clear();
        this.completedOrderRewardPresentations.clear();
        this.exitingOrderRewardGuids.clear();
        this.orderRewardPositionLocks.clear();
        this.pruneOrderRewardButtonHideTokens();
        this.orderRewardBatchRefreshLocked = false;
        this.setOrderScrollMaskLocked(false);
        this.setOrderScrollSlidingLocked(false);
        this.orderRefreshDeferredDuringExit = false;
    }

    private tryFlushOrderRewardBatch() {
        if (!this.isOrderRewardBatchReadyToFlush()) {
            return;
        }

        const userOperation = this.pendingOrderRefreshUserOperation;
        this.clearCompletedOrderRewardBatch();
        this.pendingOrderRefreshName = '';
        this.pendingOrderRefreshSilentAvatarAppear = false;
        this.pendingOrderRefreshUserOperation = false;
        this.guide9NextOrderRefreshVersion = this.orderRefreshVersion + 1;
        this.loadOrder({ name: 'chuxian', userOperation });
        this.notifyOrderCompletionPresentationFinished();
    }

    private finishOrderRewardAnimation(orderGuid: number) {
        this.finishedOrderRewardAnimationGuids.add(orderGuid);
        this.finishOrderExitAnimation(orderGuid);
        this.tryAdvanceOrderRewardBatch();
    }

    private cancelOrderRewardBatch(orderGuid: number) {
        this.clickedOrderRewardGuids.delete(orderGuid);
        this.clickedOrderRewardButtonNodes.delete(orderGuid);
        this.completedOrderRewardGuids.delete(orderGuid);
        this.finishedOrderRewardAnimationGuids.delete(orderGuid);
        this.completedOrderRewardPresentations.delete(orderGuid);
        this.orderRewardPositionLocks.delete(orderGuid);
        this.finishOrderExitAnimation(orderGuid);
        if (this.clickedOrderRewardGuids.size <= 0) {
            this.orderRewardBatchRefreshLocked = false;
            this.setOrderScrollMaskLocked(false);
            this.setOrderScrollSlidingLocked(false);
            this.orderRefreshDeferredDuringExit = false;
            this.orderRewardPositionLocks.clear();
        } else {
            this.setOrderScrollMaskLocked(false);
            this.setOrderScrollSlidingLocked(true);
            this.tryFlushOrderRewardBatch();
        }
        this.notifyOrderCompletionPresentationFinished();
    }

    private finishOrderRewardVisuals(orderGuid: number) {
        const state = this.completedOrderRewardPresentations.get(orderGuid);
        if (!state || state.visualsFinished) {
            return;
        }
        state.visualsFinished = true;
        this.tryAdvanceOrderRewardBatch();
    }

    private hideOrderRewardButtonForPending(orderGuid: number, orderNode?: cc.Node) {
        this.pendingOrderRewardGuids.add(orderGuid);
        this.hiddenOrderRewardButtonGuids.add(orderGuid);
        const token = this.updateOrderRewardButtonHideToken(orderGuid);
        if (orderNode && cc.isValid(orderNode)) {
            (orderNode as OrderRuntimeNode).__orderRewardFlying = true;
            this.hideOrderRewardButton(orderNode);
        }

        this.scheduleOnce(() => {
            if (
                !cc.isValid(this.node) ||
                this.orderRewardButtonHideTokens.get(orderGuid) !== token ||
                !this.pendingOrderRewardGuids.has(orderGuid)
            ) {
                return;
            }
            if (
                this.clickedOrderRewardGuids.has(orderGuid) &&
                (this.orderRewardBatchRefreshLocked ||
                    this.completedOrderRewardGuids.has(orderGuid) ||
                    this.exitingOrderRewardGuids.has(orderGuid))
            ) {
                return;
            }

            this.clearOrderRewardButtonPending(orderGuid);
            const currentOrderNode = this.getOrderNodeByGuid(orderGuid);
            if (currentOrderNode && cc.isValid(currentOrderNode)) {
                (currentOrderNode as OrderRuntimeNode).__orderRewardFlying = false;
                if ((currentOrderNode as OrderRuntimeNode).__orderCanComplete === true) {
                    this.showOrderRewardButton(currentOrderNode);
                }
            }
            if (!this.recoverEmptyOrderAvatars()) {
                this.scheduleLoadOrder('', true);
            }
        }, this.orderRewardButtonHideFallbackDuration);
    }

    private collectReusableOrderNodes(content: cc.Node, entries: OrderRenderEntry[]): cc.Node[] {
        const activeGuids = new Set(entries.map(entry => entry.order['guid']));
        const guidByKey = new Map<string, number>();
        for (const { order } of entries) {
            if (!this.shouldPreservePendingOrderNode(order['guid'])) {
                guidByKey.set(this.getOrderCacheKey(order), order['guid']);
            }
        }
        const reusableNodes: cc.Node[] = [];
        const keptGuids = new Set<number>();
        content.children.slice().forEach((node: OrderRuntimeNode) => {
            const guid = this.getOrderNodeGuid(node);
            const pending = guid !== undefined && this.shouldPreservePendingOrderNode(guid);
            const nextGuid = pending ? guid : guidByKey.get(node.__orderCacheKey || '');
            if (guid !== undefined && !pending && !activeGuids.has(guid)) {
                this.clearOrderRewardButtonPending(guid);
            }
            if (nextGuid !== undefined && !keptGuids.has(nextGuid)) {
                // 头像加载回调会校验 guid，换绑时不能继续等待旧回调。
                if (guid !== nextGuid && node.__orderAvatarReady) {
                    node.__orderAvatarForceRefresh = true;
                }
                node.__orderGuid = nextGuid;
                keptGuids.add(nextGuid);
                return;
            }

            this.clearOrderAvatarRuntimeState(node, true);
            this.stopOrderCompleteEffect(node);
            this.stopOrderCompleteButtonEffect(node.getChildByName('button'));
            // 回收池中的节点不能再被旧 guid 或节点名命中。
            node.__orderGuid = 0;
            node.__orderCacheKey = undefined;
            node.__orderRenderSignature = undefined;
            node.__orderCanComplete = false;
            reusableNodes.push(node);
        });
        return reusableNodes;
    }

    private updateOrderContentLayout(content?: cc.Node) {
        if (!content || !cc.isValid(content)) {
            return;
        }

        const layout = content.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }
        this.requestOrderContentViewportLayoutRefresh();
    }

    private lockCurrentOrderPositions() {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return;
        }

        content.children.forEach((node: cc.Node) => {
            const guid = this.getOrderNodeGuid(node);
            if (guid === undefined || this.orderRewardPositionLocks.has(guid)) {
                return;
            }
            this.orderRewardPositionLocks.set(guid, node.getSiblingIndex());
        });
    }

    private restoreOrderRewardLockedPositions(content: cc.Node) {
        if (!content || !cc.isValid(content) || this.orderRewardPositionLocks.size <= 0) {
            return;
        }

        const lockedNodes = content.children.filter((node: cc.Node) => {
            const guid = this.getOrderNodeGuid(node);
            return guid !== undefined && this.orderRewardPositionLocks.has(guid);
        });
        lockedNodes
            .sort((left: cc.Node, right: cc.Node) => {
                const leftGuid = this.getOrderNodeGuid(left) as number;
                const rightGuid = this.getOrderNodeGuid(right) as number;
                return (
                    (this.orderRewardPositionLocks.get(leftGuid) || 0) -
                    (this.orderRewardPositionLocks.get(rightGuid) || 0)
                );
            })
            .forEach((node: cc.Node) => {
                if (!cc.isValid(node)) {
                    return;
                }
                const guid = this.getOrderNodeGuid(node) as number;
                const index = this.orderRewardPositionLocks.get(guid) || 0;
                node.setSiblingIndex(Math.min(index, content.childrenCount - 1));
            });
        const giftOrder = this.gameModel.orderData.find(order => order['type'] === OrderType.Gift);
        const giftOrderNode =
            giftOrder && content.children.find(node => this.getOrderNodeGuid(node) === giftOrder['guid']);
        if (giftOrderNode && cc.isValid(giftOrderNode)) {
            giftOrderNode.setSiblingIndex(0);
        }
        this.updateOrderContentLayout(content);
    }

    private keepOrderNodeAtLockedPosition(orderGuid: number) {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return undefined;
        }

        const orderNode = content.children.find((node: cc.Node) => this.getOrderNodeGuid(node) === orderGuid);
        if (!orderNode || !cc.isValid(orderNode)) {
            return undefined;
        }

        this.restoreOrderRewardLockedPositions(content);
        return orderNode;
    }

    private beginOrderExitAnimation(orderGuid: number) {
        this.exitingOrderRewardGuids.add(orderGuid);
        return this.keepOrderNodeAtLockedPosition(orderGuid);
    }

    private finishOrderExitAnimation(orderGuid: number) {
        this.exitingOrderRewardGuids.delete(orderGuid);
        if (!this.isOrderRewardButtonHideTokenActive(orderGuid)) {
            this.pruneOrderRewardButtonHideTokens();
        }
        if (this.exitingOrderGuidsCanClearPositionLocks()) {
            this.orderRewardPositionLocks.clear();
        }
        if (this.exitingOrderRewardGuids.size <= 0 && !this.orderRewardBatchRefreshLocked) {
            this.orderRefreshDeferredDuringExit = false;
        }
    }

    private exitingOrderGuidsCanClearPositionLocks() {
        return (
            this.exitingOrderRewardGuids.size <= 0 &&
            this.clickedOrderRewardGuids.size <= 0 &&
            this.pendingOrderRewardGuids.size <= 0
        );
    }

    private restorePendingRewardOrderPositions(content: cc.Node) {
        if (!content || !cc.isValid(content)) {
            return;
        }

        this.restoreOrderRewardLockedPositions(content);
    }

    private getOrderAvatarAnimationRoot(avatarNode: cc.Node | undefined, clipName?: string) {
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return undefined;
        }

        return avatarNode.children.find(child => {
            if (!child || !cc.isValid(child)) {
                return false;
            }
            const anim = child.getComponent(cc.Animation);
            return !!anim && (!clipName || !!anim.getAnimationState(clipName));
        });
    }

    private isOrderAvatarExiting(avatarNode: cc.Node | undefined) {
        const orderGuid = Number((avatarNode as OrderRuntimeNode)?.__orderAvatarExitingGuid || 0);
        return orderGuid > 0 && this.exitingOrderRewardGuids.has(orderGuid);
    }

    private createOrderExitAvatarNode(orderNode: cc.Node | undefined, sourceAvatarNode: cc.Node | undefined) {
        const effectRoot = orderNode?.getChildByName('effect');
        if (!sourceAvatarNode || !cc.isValid(sourceAvatarNode) || !effectRoot || !cc.isValid(effectRoot)) {
            return undefined;
        }

        const worldPos = this.getNodeWorldPosition(sourceAvatarNode);
        if (!worldPos) {
            return undefined;
        }

        const exitAvatarNode = cc.instantiate(sourceAvatarNode);
        exitAvatarNode.children.forEach(child => this.prepareGiftOrderAvatarAnimation(child));
        exitAvatarNode.name = 'orderExitAvatar';
        exitAvatarNode.active = true;
        exitAvatarNode.opacity = 255;
        exitAvatarNode.targetOff(this);
        const button = exitAvatarNode.getComponent(cc.Button);
        if (button) {
            button.interactable = false;
        }
        setOrderViewportChildActive(effectRoot, true);
        effectRoot.addChild(exitAvatarNode);
        exitAvatarNode.zIndex = LayerZIndex.GameEffectBase;
        exitAvatarNode.setSiblingIndex(effectRoot.childrenCount - 1);
        exitAvatarNode.setPosition(effectRoot.convertToNodeSpaceAR(worldPos));
        const scale = this.getNodeScaleInParent(sourceAvatarNode, effectRoot);
        exitAvatarNode.setScale(scale.x, scale.y);
        return exitAvatarNode;
    }

    private playOrderExitAnimationNode(exitAvatarNode: cc.Node | undefined, onFinished: () => void) {
        let finished = false;
        let fallback: (() => void) | undefined;
        let animationNode: OrderVisualFinishNode | undefined;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            if (animationNode) {
                animationNode.__orderVisualFinish = undefined;
            }
            if (fallback) {
                this.unschedule(fallback);
            }
            if (cc.isValid(this.node) && onFinished) {
                onFinished();
            }
        };

        if (!exitAvatarNode || !cc.isValid(exitAvatarNode)) {
            finish();
            return;
        }

        const node = this.getOrderAvatarAnimationRoot(exitAvatarNode, 'xiatai') as OrderVisualFinishNode | undefined;
        const anim = node?.getComponent(cc.Animation);
        if (!node || !cc.isValid(node) || !anim || !anim.getAnimationState('xiatai')) {
            finish();
            return;
        }
        animationNode = node;
        animationNode.__orderVisualFinish = finish;
        if (GameBoardEffect.isEffectDisabled()) {
            anim.stop();
            finish();
            return;
        }

        this.resetOrderAvatarAnimationState(node);
        fallback = finish;
        this.scheduleOnce(fallback, 2.5);
        anim.stop();
        anim.once('finished', finish, this);
        anim.play('xiatai');
    }

    private hideCompletedOrderRewards(orderNode?: cc.Node) {
        if (!orderNode || !cc.isValid(orderNode)) {
            return;
        }

        ['rewardCard', 'rewardLeft', 'rewardNode'].forEach(nodeName => {
            const rewardNode = orderNode.getChildByName(nodeName);
            if (rewardNode && cc.isValid(rewardNode)) {
                setOrderViewportChildActive(rewardNode, false);
            }
        });
    }

    private hideCompletedOrderContent(orderNode?: cc.Node) {
        if (!orderNode || !cc.isValid(orderNode)) {
            return;
        }

        this.getOrderContentNodes(orderNode).forEach(node => {
            cc.Tween.stopAllByTarget(node);
            node.active = false;
            node.setScale(1);
        });
    }

    private startOrderRewardExitAnimation(data: OrderRewardExitAnimationOptions) {
        const { orderGuid, isResourceOrder, fallbackAvatarNode, resourceRewardsLaunched, onRewardsHidden } = data;
        if (this.exitingOrderRewardGuids.has(orderGuid) || this.finishedOrderRewardAnimationGuids.has(orderGuid)) {
            return;
        }

        const completedOrderNode = this.beginOrderExitAnimation(orderGuid) || this.getOrderNodeByGuid(orderGuid);
        const sourceAvatarNode =
            completedOrderNode && cc.isValid(completedOrderNode)
                ? this.getOrderAvatarNode(completedOrderNode)
                : fallbackAvatarNode && cc.isValid(fallbackAvatarNode)
                  ? fallbackAvatarNode
                  : undefined;
        const exitAvatarNode = GameBoardEffect.isEffectDisabled()
            ? sourceAvatarNode
            : this.createOrderExitAvatarNode(completedOrderNode, sourceAvatarNode) || sourceAvatarNode;
        if (completedOrderNode && cc.isValid(completedOrderNode)) {
            (completedOrderNode as OrderRuntimeNode).__orderAvatarForceRefresh = true;
            (completedOrderNode as OrderRuntimeNode).__orderAvatarReady = undefined;
            (completedOrderNode as OrderRuntimeNode).__orderAvatarLoadToken =
                ((completedOrderNode as OrderRuntimeNode).__orderAvatarLoadToken || 0) + 1;
            (completedOrderNode as OrderRuntimeNode).__orderRewardFlying = true;
            this.hideOrderRewardButton(completedOrderNode);
            this.hideCompletedOrderRewards(completedOrderNode);
        }
        if (sourceAvatarNode && cc.isValid(sourceAvatarNode)) {
            this.stopOrderCompleteAvatarAnimation(sourceAvatarNode);
            (sourceAvatarNode as OrderRuntimeNode).__orderAppearToken =
                ((sourceAvatarNode as OrderRuntimeNode).__orderAppearToken || 0) + 1;
            (sourceAvatarNode as OrderRuntimeNode).__orderAppearPending = false;
            (sourceAvatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying = false;
            this.clearPendingOrderCompleteVisual(sourceAvatarNode);
            (sourceAvatarNode as OrderRuntimeNode).__orderAvatarExitingGuid = orderGuid;
            if (exitAvatarNode !== sourceAvatarNode) {
                sourceAvatarNode.active = false;
            }
        }

        const finishExitAvatar = () => {
            if (exitAvatarNode && exitAvatarNode !== sourceAvatarNode && cc.isValid(exitAvatarNode)) {
                exitAvatarNode.destroy();
            }
            if (
                sourceAvatarNode &&
                cc.isValid(sourceAvatarNode) &&
                completedOrderNode &&
                cc.isValid(completedOrderNode) &&
                this.getOrderNodeGuid(completedOrderNode) === orderGuid &&
                this.getOrderAvatarNode(completedOrderNode) === sourceAvatarNode
            ) {
                sourceAvatarNode.active = false;
            }
        };

        const playExitAnimation = () => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.playOrderExitAnimationNode(exitAvatarNode, () => {
                const finishOrderExit = () => {
                    if (!cc.isValid(this.node)) {
                        return;
                    }
                    this.hideCompletedOrderContent(completedOrderNode);
                    finishExitAvatar();
                    this.emitUI(UIEventName.UIGame_orderAvatarExitFinished, { orderGuid });
                    this.finishOrderRewardAnimation(orderGuid);
                };
                if (GameBoardEffect.isEffectDisabled()) {
                    finishOrderExit();
                } else {
                    this.scheduleOnce(finishOrderExit, this.orderAvatarExitHoldDuration);
                }
            });
        };
        const playExistingExitFlow = () => {
            if (completedOrderNode && cc.isValid(completedOrderNode)) {
                this.stopOrderCompleteEffect(completedOrderNode);
            }
            if (isResourceOrder) {
                this.playResourceOrderChestOpenAnimation({
                    curNode: exitAvatarNode,
                    onFinished: playExitAnimation,
                    effectPos: this.resourceOrderChestOpenEffectPos,
                    finishWhen: resourceRewardsLaunched,
                });
                onRewardsHidden?.();
            } else {
                onRewardsHidden?.();
                playExitAnimation();
            }
        };
        playExistingExitFlow();
    }

    private releaseUnusedOrderNodes(nodes: cc.Node[]) {
        nodes.forEach((node: cc.Node) => {
            if (!cc.isValid(node)) {
                return;
            }
            this.stopOrderCompleteEffect(node);
            this.stopOrderCompleteButtonEffect(node.getChildByName('button'));
            node.removeFromParent(false);
            node.destroy();
        });
    }

    private getOrderNode(content: cc.Node, data: orderData, reusableOrderNodes: cc.Node[]) {
        const oldNode = content.children.find((node: cc.Node) => this.getOrderNodeGuid(node) === data['guid']);
        if (oldNode) {
            return oldNode;
        }

        const reusableNode: OrderRuntimeNode | undefined = reusableOrderNodes.shift();
        if (reusableNode && cc.isValid(reusableNode)) {
            reusableNode.__orderGuid = data['guid'];
            reusableNode.__orderCacheKey = this.getOrderCacheKey(data);
            reusableNode.active = true;
            return reusableNode;
        }

        if (!this.orderPrefab || !cc.isValid(this.orderPrefab)) {
            return undefined;
        }

        restoreOrderViewportNode(this.orderPrefab);
        const newNode = cc.instantiate(this.orderPrefab);
        (newNode as OrderRuntimeNode).__orderGuid = data['guid'];
        (newNode as OrderRuntimeNode).__orderCacheKey = this.getOrderCacheKey(data);
        newNode.active = true;
        content.addChild(newNode);
        return newNode;
    }

    private resetOrderNode(node: cc.Node) {
        restoreOrderViewportNode(node);
        const gameWork = this.getComponent(GameWork);
        const orderGuid = this.getOrderNodeGuid(node);
        node.name = 'order';
        (node as OrderRuntimeNode).__orderCanComplete = false;
        (node as OrderRuntimeNode).__orderRewardFlying =
            orderGuid !== undefined && this.pendingOrderRewardGuids.has(orderGuid);

        const timeNode = node.getChildByName('time');
        if (timeNode) {
            setOrderViewportChildActive(timeNode, false);
            this.updateFiveStarOrderTimePosition(node);
        }

        const spriteNode = node.getChildByName('Sprite');
        const avatarNode = this.getOrderAvatarNode(node) as OrderRuntimeNode | undefined;
        const preserveContentScale = avatarNode?.__orderAppearPending || avatarNode?.__orderAppearTimelinePlaying;
        const iconGroup = spriteNode.getChildByName('iconGroup');
        iconGroup.active = true;
        if (!preserveContentScale) {
            cc.Tween.stopAllByTarget(iconGroup);
            iconGroup.setScale(1);
        }
        iconGroup.children.forEach((icon: cc.Node, index: number) => {
            icon.active = false;
            icon.name = `icon${index + 1}`;
            (icon as OrderRuntimeNode).__tipItemId = undefined;
            (icon as OrderRuntimeNode).__orderGitemid = undefined;
            icon.targetOff(this);
            if (gameWork) {
                icon.targetOff(gameWork);
            }
            const trueNode = icon.getChildByName('true');
            if (trueNode) {
                trueNode.active = false;
            }
        });

        const buttonNode = node.getChildByName('button');
        setOrderViewportChildActive(buttonNode, false);
        buttonNode.targetOff(this);
        this.stopOrderCompleteButtonEffect(buttonNode);
        this.setOrderRewardButtonInteractable(node, true);

        const rewardNode = node.getChildByName('rewardNode');
        setOrderViewportChildActive(rewardNode, true);
        const rewardLeft = node.getChildByName('rewardLeft');
        if (rewardLeft) {
            setOrderViewportChildActive(rewardLeft, true);
        }
        rewardNode.getChildByName('rewardS').active = false;
        const rewardTili = rewardNode.getChildByName('rewardTili');
        if (rewardTili) {
            rewardTili.active = false;
        }
        const rewardShovel = this.getOrderShovelRewardNode(node);
        if (rewardShovel) {
            rewardShovel.active = false;
        }
        const rewardRealPersonPk = this.getOrderRealPersonPkRewardNode(node);
        if (rewardRealPersonPk) {
            rewardRealPersonPk.active = false;
        }
        const rewardMatchPairs = this.getOrderMatchPairsRewardNode(node);
        if (rewardMatchPairs) {
            rewardMatchPairs.active = false;
        }
        const rewardCard = node.getChildByName('rewardCard');
        if (rewardCard) {
            this.clearOrderCardTip(rewardCard);
            setOrderViewportChildActive(rewardCard, false);
        }
        const tableNode = spriteNode.getChildByName('table');
        if (tableNode) {
            tableNode.active = true;
            if (!preserveContentScale) {
                cc.Tween.stopAllByTarget(tableNode);
                tableNode.setScale(1);
            }
        }
        this.resetFireRewardNode(rewardNode);
        rewardNode.getChildByName('rewardGroup').children.forEach((reward: cc.Node) => {
            reward.active = false;
            reward.targetOff(this);
            if (gameWork) {
                reward.targetOff(gameWork);
            }
        });
    }

    private getOrderRewardDisplayValue(reward: itemsData) {
        const rewardData = reward as { ['value']?: number; ['num']?: number };
        const value = Number(rewardData['value'] ?? rewardData['num'] ?? 0);
        return isNaN(value) ? 0 : value;
    }

    private updateOrderRewardGroupWidth(orderNode: cc.Node) {
        const rewardGroup = orderNode?.getChildByName('rewardNode')?.getChildByName('rewardGroup');
        if (!rewardGroup || !cc.isValid(rewardGroup)) {
            return;
        }
        let maxWidth = 0;
        ['reward10001', 'reward10003', 'reward10002', 'rewardLine'].forEach(nodeName => {
            const rewardNode = rewardGroup.getChildByName(nodeName);
            if (rewardNode?.active) {
                const valueNode = rewardNode.getChildByName('value');
                const label = valueNode
                    ? valueNode.getComponent(cc.Label) || valueNode.getComponent(cc.Label)
                    : undefined;
                const renderLabel = label as
                    | (cc.Label & {
                          _forceUpdateRenderData?: (force?: boolean) => void;
                          _updateRenderData?: (force?: boolean) => void;
                          updateRenderData?: (force?: boolean) => void;
                      })
                    | undefined;
                if (renderLabel?._forceUpdateRenderData) {
                    renderLabel._forceUpdateRenderData(true);
                } else if (renderLabel?._updateRenderData) {
                    renderLabel._updateRenderData(true);
                } else if (renderLabel?.updateRenderData) {
                    renderLabel.updateRenderData(true);
                }
                rewardNode.getComponent(cc.Layout)?.updateLayout();
                maxWidth = Math.max(maxWidth, rewardNode.width);
            }
        });
        if (maxWidth > 0) {
            rewardGroup.width = maxWidth + 13;
        }
    }

    private setOrderPowerRewardNode(rewardNode: cc.Node, reward: itemsData) {
        const legacyNode = rewardNode?.getChildByName('rewardGroup')?.getChildByName(`reward${Items.Power}`);
        if (legacyNode) {
            legacyNode.active = false;
        }
        const node = rewardNode?.getChildByName('rewardTili');
        if (!node) {
            return;
        }
        node.active = true;
        const valueNode = node.getChildByName('value');
        if (valueNode) {
            UIUtil.setLabelString(valueNode, `+${this.getOrderRewardDisplayValue(reward)}`);
        }
    }

    private setOrderShovelRewardNode(orderNode: cc.Node, reward: itemsData) {
        const node = this.getOrderShovelRewardNode(orderNode);
        if (!node) {
            return;
        }
        node.active = reward['num'] > 0;
        if (node.active) this.updateShovelIcon(node);
        const numNode = node.getChildByName('num');
        if (numNode) {
            UIUtil.setLabelString(numNode, `${reward['num']}`);
        }
    }

    private onShovelActivityUpdate(entry: GameActivityEntryData): void {
        if (entry.activityId !== ActivityType.MistBoard2 || !this.orderPrefab) return;
        const group = this.getChildByUrl('orderScroll/view/content/orderGroup');
        group?.children.forEach(order => {
            if (order === this.orderPrefab) return;
            const reward = this.getOrderShovelRewardNode(order);
            if (reward?.active) this.updateShovelIcon(reward);
        });
    }

    private updateShovelIcon(reward: cc.Node): void {
        const sprite = reward.getChildByName('icon')?.getComponent(cc.Sprite);
        if (!sprite) return;
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const key = String(Items.Shovel);
        const mist2 = this.activityModel.isActivityOpen(ActivityType.MistBoard2);
        const frame = atlas.getSpriteFrame(key, mist2 ? PlistConfig.synitem4_1.name : PlistConfig.synitem1.name);
        if (frame) {
            if (sprite.spriteFrame !== frame) sprite.spriteFrame = frame;
            return;
        }
        if (!mist2) return;
        void atlas.loadItems4SpriteAtlas(true)
            .then(loaded => {
                if (!loaded || !cc.isValid(this.node, true) || !cc.isValid(sprite, true)) return;
                if (!this.activityModel.isActivityOpen(ActivityType.MistBoard2)) return;
                const pickaxe = atlas.getSpriteFrame(key, PlistConfig.synitem4_1.name);
                if (pickaxe) sprite.spriteFrame = pickaxe;
            })
            .catch((error: unknown) => console.error('[Mist2] 订单矿镐图集加载失败', error));
    }

    private refreshFireRewardNodes(data?: { failed?: boolean; stage?: number }) {
        this.prepareFireStageRewardNodeRefresh(data);
        this.refreshFireNodeIcon();
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return;
        }
        content.children.forEach((orderNode: cc.Node) => {
            if (!cc.isValid(orderNode)) {
                return;
            }
            const orderGuid = this.getOrderNodeGuid(orderNode);
            const orderData = this.gameModel.orderData.find(v => v['guid'] === orderGuid);
            const rewardNode = orderNode.getChildByName('rewardNode');
            if (!orderData || !rewardNode) {
                return;
            }
            this.resetFireRewardNode(rewardNode);
            this.setFireRewardNode(orderNode, orderData['chess_reward'], orderData['guid']);
        });
        this.completeFireStageRewardNodeRefresh();
        this.onFireRewardNodesRefreshed();
    }

    private getOrderAvatarNode(orderNode: cc.Node): cc.Node | undefined {
        if (!orderNode || !cc.isValid(orderNode)) {
            return undefined;
        }

        const spriteNode = orderNode.getChildByName('Sprite');
        if (!spriteNode || !cc.isValid(spriteNode)) {
            return undefined;
        }

        const avatarNode = spriteNode.children[0];
        return avatarNode && cc.isValid(avatarNode) ? avatarNode : undefined;
    }

    private clearOrderAvatarRuntimeState(orderNode: cc.Node, clearAvatarCache: boolean = false) {
        (orderNode as OrderRuntimeNode).__orderAvatarForceRefresh = false;
        (orderNode as OrderRuntimeNode).__orderAvatarReady = undefined;
        (orderNode as OrderRuntimeNode).__orderAvatarLoadToken =
            ((orderNode as OrderRuntimeNode).__orderAvatarLoadToken || 0) + 1;
        if (clearAvatarCache) {
            (orderNode as OrderRuntimeNode).__orderAvatar = undefined;
            (orderNode as OrderRuntimeNode).__orderAvatarKey = undefined;
        }

        const avatarNode = this.getOrderAvatarNode(orderNode);
        if (avatarNode && cc.isValid(avatarNode)) {
            this.stopOrderCompleteAvatarAnimation(avatarNode);
            (avatarNode as OrderRuntimeNode).__orderAvatarExitingGuid = undefined;
            (avatarNode as OrderRuntimeNode).__orderAppearToken =
                ((avatarNode as OrderRuntimeNode).__orderAppearToken || 0) + 1;
            (avatarNode as OrderRuntimeNode).__orderAppearPending = false;
            (avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying = false;
            this.clearPendingOrderCompleteVisual(avatarNode);
            if (avatarNode.children.length > 0) {
                this.ensureOrderAvatarVisible(avatarNode);
            } else {
                avatarNode.active = true;
            }
        }

        this.getOrderContentNodes(orderNode).forEach(node => {
            cc.Tween.stopAllByTarget(node);
            node.active = true;
            node.setScale(1);
        });
    }

    private clearEmptyOrderAvatarRuntimeStates() {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return false;
        }

        const activeOrderGuidMap: Record<number, boolean> = {};
        (this.gameModel.orderData || []).forEach((order: orderData) => {
            activeOrderGuidMap[order['guid']] = true;
        });

        let needReload = false;
        content.children.forEach((orderNode: cc.Node) => {
            if (!cc.isValid(orderNode) || !orderNode.active) {
                return;
            }

            const orderGuid = this.getOrderNodeGuid(orderNode);
            if (orderGuid === undefined || !activeOrderGuidMap[orderGuid]) {
                return;
            }

            const avatarNode = orderNode.getChildByName('Sprite')?.children?.[0];
            if (!avatarNode || !cc.isValid(avatarNode)) {
                return;
            }

            if (avatarNode.children.length > 0) {
                if (
                    !(avatarNode as OrderRuntimeNode).__orderAppearPending &&
                    !(avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying &&
                    !(avatarNode as OrderRuntimeNode).__orderCompleteAvatarAnimationPlaying
                ) {
                    this.ensureOrderAvatarVisible(avatarNode);
                }
                return;
            }

            this.clearOrderAvatarRuntimeState(orderNode, true);
            needReload = true;
        });

        return needReload;
    }

    private recoverEmptyOrderAvatars() {
        const needReload = this.clearEmptyOrderAvatarRuntimeStates();
        if (needReload) {
            this.scheduleLoadOrder('', true);
        }
        return needReload;
    }

    private scheduleRecoverEmptyOrderAvatars() {
        if (this.orderAvatarRecoverScheduled) {
            return;
        }

        this.orderAvatarRecoverScheduled = true;
        this.scheduleOnce(() => {
            this.orderAvatarRecoverScheduled = false;
            if (!cc.isValid(this.node)) {
                return;
            }
            this.recoverEmptyOrderAvatars();
        }, 0);
    }

    private markOrderAvatarAppearPending(orderNode: cc.Node, avatarNode: cc.Node) {
        this.stopOrderCompleteAvatarAnimation(avatarNode);
        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        const token = (runtimeAvatarNode.__orderAppearToken || 0) + 1;
        runtimeAvatarNode.__orderAppearToken = token;
        runtimeAvatarNode.__orderAppearPending = true;
        runtimeAvatarNode.__orderAppearTimelinePlaying = false;
        avatarNode.active = false;

        this.scheduleOrderAvatarAppearFallback(orderNode, avatarNode, token);

        return token;
    }

    private scheduleOrderAvatarAppearFallback(orderNode: cc.Node | undefined, avatarNode: cc.Node, token: number) {
        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        this.scheduleOnce(() => {
            if (
                !cc.isValid(this.node) ||
                !cc.isValid(avatarNode) ||
                this.isOrderAvatarExiting(avatarNode) ||
                runtimeAvatarNode.__orderAppearToken !== token ||
                !runtimeAvatarNode.__orderAppearPending
            ) {
                return;
            }
            // Resource/transition waits are intentional; the real appearance
            // start registers a new token and its own fallback afterwards.
            if (
                (orderNode as OrderRuntimeNode | undefined)?.__orderAvatarReady ||
                this.shouldDeferOrderAppearAnimation('chuxian')
            ) {
                return;
            }

            runtimeAvatarNode.__orderAppearPending = false;
            runtimeAvatarNode.__orderAppearTimelinePlaying = false;
            this.ensureOrderAvatarVisible(avatarNode);
            this.getOrderContentNodes(orderNode).forEach(node => {
                cc.Tween.stopAllByTarget(node);
                node.active = true;
                node.setScale(1);
            });
            this.flushPendingOrderCompleteVisual(avatarNode);
        }, this.orderAvatarAppearFallbackDuration);
    }

    private getOrderCompleteEffectRoot(orderNode: cc.Node) {
        return orderNode.getChildByName('effect');
    }

    private getOrderCompleteEffectPath(isResourceOrder: boolean) {
        return isResourceOrder
            ? GameBoardEffect.ResourceOrderCompleteEffectPath
            : GameBoardEffect.OrderCompleteEffectPath;
    }

    private getOrderCompleteEffectClipName(isResourceOrder: boolean) {
        return isResourceOrder ? 'shulanbao' : 'ddwc';
    }

    private clearPendingOrderCompleteVisual(avatarNode?: cc.Node) {
        if (avatarNode && cc.isValid(avatarNode)) {
            delete (avatarNode as OrderRuntimeNode).__orderCompleteVisualPending;
        }
    }

    private playOrderCompleteVisual(options: PlayOrderCompleteVisualOptions) {
        const { orderNode, restart, isResourceOrder, playAvatarAnimation = true, playSound = true } = options;
        if (!orderNode || !cc.isValid(orderNode) || (orderNode as OrderRuntimeNode).__orderCanComplete !== true) {
            return;
        }

        const orderGuid = this.getOrderNodeGuid(orderNode);
        const hideRewardButton = orderGuid !== undefined && this.shouldHideOrderRewardButton(orderGuid);
        if (restart && playSound && !hideRewardButton) {
            SoundManager.Instance.PlaySound(SoundID.orderAll);
        }
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            this.stopOrderCompleteEffect(orderNode);
        } else {
            this.playOrderCompleteEffect(orderNode, restart, isResourceOrder);
        }
        if (!hideRewardButton) {
            this.showOrderRewardButton(orderNode);
            if (GameBoardEffect.isEffectDisabled()) {
                const avatarNode = this.getOrderAvatarNode(orderNode);
                if (avatarNode && cc.isValid(avatarNode)) {
                    this.ensureOrderAvatarVisible(avatarNode);
                }
            } else if (restart && playAvatarAnimation) {
                this.playOrderCompleteAvatarAnimation(orderNode);
            }
        }
    }

    private playOrderCompleteAvatarAnimation(orderNode: cc.Node) {
        const avatarNode = this.getOrderAvatarNode(orderNode);
        if (GameBoardEffect.isEffectDisabled()) {
            if (avatarNode && cc.isValid(avatarNode)) {
                this.stopOrderCompleteAvatarAnimation(avatarNode);
                this.ensureOrderAvatarVisible(avatarNode);
            }
            return;
        }
        const animationNode = this.getOrderAvatarAnimationRoot(avatarNode, 'chuxian');
        const anim = animationNode?.getComponent(cc.Animation);
        if (
            !avatarNode ||
            !cc.isValid(avatarNode) ||
            this.isOrderAvatarExiting(avatarNode) ||
            !animationNode ||
            !cc.isValid(animationNode) ||
            !anim ||
            !anim.getAnimationState('chuxian')
        ) {
            return;
        }

        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        const token = (runtimeAvatarNode.__orderCompleteAvatarAnimationToken || 0) + 1;
        runtimeAvatarNode.__orderCompleteAvatarAnimationToken = token;
        runtimeAvatarNode.__orderCompleteAvatarAnimationPlaying = true;
        avatarNode.active = true;
        let finished = false;
        let fallback: (() => void) | undefined;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            if (fallback) {
                this.unschedule(fallback);
            }
            if (
                !cc.isValid(this.node) ||
                !cc.isValid(avatarNode) ||
                !cc.isValid(animationNode) ||
                runtimeAvatarNode.__orderCompleteAvatarAnimationToken !== token
            ) {
                return;
            }
            runtimeAvatarNode.__orderCompleteAvatarAnimationPlaying = false;
            const loopState = anim.getAnimationState('loop') ? anim.play('loop') : undefined;
            if (loopState) {
                loopState.wrapMode = cc.WrapMode.Loop;
            }
        };

        fallback = finish;
        this.scheduleOnce(fallback, this.orderCompleteAvatarAnimationFallbackDuration);
        anim.stop();
        anim.once('finished', finish, this);
        anim.play('chuxian');
    }

    private stopOrderCompleteAvatarAnimation(avatarNode?: cc.Node) {
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return;
        }
        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        runtimeAvatarNode.__orderCompleteAvatarAnimationToken =
            (runtimeAvatarNode.__orderCompleteAvatarAnimationToken || 0) + 1;
        runtimeAvatarNode.__orderCompleteAvatarAnimationPlaying = false;
    }

    private deferOrderCompleteVisual(options: DeferOrderCompleteVisualOptions) {
        const {
            orderNode,
            avatarNode,
            restart,
            isResourceOrder,
            playAvatarAnimation = true,
            playSound = true,
        } = options;
        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        const pending = runtimeAvatarNode.__orderCompleteVisualPending;
        runtimeAvatarNode.__orderCompleteVisualPending = {
            restart: !!pending?.restart || restart,
            isResourceOrder,
            playAvatarAnimation: !!pending?.playAvatarAnimation || playAvatarAnimation,
            playSound: !!pending?.playSound || playSound,
        };
        this.stopOrderCompleteEffect(orderNode);
        this.hideOrderRewardButton(orderNode);
    }

    private flushPendingOrderCompleteVisual(avatarNode: cc.Node) {
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return;
        }

        const pending = (avatarNode as OrderRuntimeNode).__orderCompleteVisualPending;
        this.clearPendingOrderCompleteVisual(avatarNode);
        if (!pending) {
            return;
        }

        const orderNode = this.getOrderNodeByAvatarNode(avatarNode);
        if (orderNode && cc.isValid(orderNode)) {
            this.playOrderCompleteVisual({
                orderNode,
                restart: pending.restart,
                isResourceOrder: pending.isResourceOrder,
                playAvatarAnimation: pending.playAvatarAnimation,
                playSound: pending.playSound,
            });
        }
    }

    private playOrderCompleteEffect(orderNode: cc.Node, restart: boolean, isResourceOrder: boolean) {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            this.stopOrderCompleteEffect(orderNode);
            return;
        }
        const effectRoot = this.getOrderCompleteEffectRoot(orderNode);
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        setOrderViewportChildActive(effectRoot, true);
        const effectPhase = (orderNode as OrderRuntimeNode).__orderCompleteEffectPhase;
        if (isResourceOrder && !restart && effectPhase) {
            return;
        }

        const runtimeOrderNode = orderNode as OrderRuntimeNode;
        const token = (runtimeOrderNode.__orderCompleteEffectToken || 0) + 1;
        runtimeOrderNode.__orderCompleteEffectToken = token;
        const canShowEffect = () =>
            cc.isValid(this.node) &&
            cc.isValid(orderNode) &&
            cc.isValid(effectRoot) &&
            runtimeOrderNode.__orderCanComplete === true &&
            runtimeOrderNode.__orderCompleteEffectToken === token;

        if (isResourceOrder) {
            GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.OrderCompleteEffectPath);
            GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.ResourceOrderCompleteEffectPath);
            runtimeOrderNode.__orderCompleteEffectPhase = 'resource';
            GameBoardEffect.showPooledPrefabEffect({
                parent: effectRoot,
                prefabPath: GameBoardEffect.ResourceOrderCompleteEffectPath,
                clipName: this.getOrderCompleteEffectClipName(true),
                restart: true,
                canAttach: canShowEffect,
            }).then(effectNode => {
                if (!effectNode || !canShowEffect()) {
                    if (runtimeOrderNode.__orderCompleteEffectToken === token) {
                        delete runtimeOrderNode.__orderCompleteEffectPhase;
                    }
                    return;
                }

                const anim = effectNode.getComponent(cc.Animation);
                const state = anim?.getAnimationState(this.getOrderCompleteEffectClipName(true));
                const runtimeState = state as OrderAnimationState;
                const stateDuration = Number(runtimeState?.duration || 0);
                const stateSpeed = Math.abs(Number(runtimeState?.speed || 1)) || 1;
                const duration = stateDuration > 0 ? stateDuration / stateSpeed : 0.85;
                this.scheduleOnce(() => {
                    if (!canShowEffect()) {
                        return;
                    }
                    GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.ResourceOrderCompleteEffectPath);
                    runtimeOrderNode.__orderCompleteEffectPhase = 'normal';
                    GameBoardEffect.showPooledPrefabEffect({
                        parent: effectRoot,
                        prefabPath: GameBoardEffect.OrderCompleteEffectPath,
                        clipName: this.getOrderCompleteEffectClipName(false),
                        restart: true,
                        canAttach: canShowEffect,
                    }).then(normalEffectNode => {
                        if (!normalEffectNode && runtimeOrderNode.__orderCompleteEffectToken === token) {
                            delete runtimeOrderNode.__orderCompleteEffectPhase;
                        }
                    });
                }, duration);
            });
            return;
        }

        delete runtimeOrderNode.__orderCompleteEffectPhase;
        const effectPath = this.getOrderCompleteEffectPath(false);
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.ResourceOrderCompleteEffectPath);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: effectPath,
            clipName: this.getOrderCompleteEffectClipName(isResourceOrder),
            restart,
            canAttach: canShowEffect,
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (!canShowEffect()) {
                GameBoardEffect.stopPooledPrefabEffect(effectRoot, effectPath);
            }
        });
    }

    private stopOrderCompleteEffect(orderNode: cc.Node) {
        const runtimeOrderNode = orderNode as OrderRuntimeNode;
        runtimeOrderNode.__orderCompleteEffectToken = (runtimeOrderNode.__orderCompleteEffectToken || 0) + 1;
        delete runtimeOrderNode.__orderCompleteEffectPhase;
        const effectRoot = this.getOrderCompleteEffectRoot(orderNode);
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.OrderCompleteEffectPath);
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.ResourceOrderCompleteEffectPath);
    }

    private releaseOrderCompleteEffects(content: cc.Node) {
        content.children.forEach((orderNode: cc.Node) => {
            this.stopOrderCompleteEffect(orderNode);
        });
    }

    private playOrderConsumeArriveMergeEffect(parent: cc.Node, localPos: cc.Vec2) {
        if (GameBoardEffect.isPrefabEffectDisabled() || !parent || !cc.isValid(parent)) {
            return;
        }

        const effectAnchor = new cc.Node('orderConsumeArriveMergeEffect');
        parent.addChild(effectAnchor);
        effectAnchor.setPosition(localPos);
        effectAnchor.zIndex = LayerZIndex.GameProxy;
        effectAnchor.setSiblingIndex(parent.childrenCount - 1);
        const destroyAnchor = () => {
            if (cc.isValid(effectAnchor)) {
                effectAnchor.destroy();
            }
        };
        void GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectAnchor,
            prefabPath: this.orderConsumeArriveMergeEffectPath,
            clipName: this.orderConsumeArriveMergeEffectClip,
            onFinished: destroyAnchor,
            fallbackDuration: 0.8,
            onNodeReady: effectNode => {
                effectNode.setPosition(0, 0);
                effectNode.setScale(1, 1);
                effectNode.setSiblingIndex(effectAnchor.childrenCount - 1);
            },
        });
    }

    protected playOrderCompleteButtonEffect(buttonNode?: cc.Node): void {
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }
        if (GameBoardEffect.isEffectDisabled()) {
            this.stopOrderCompleteButtonEffect(buttonNode);
            return;
        }
        if ((buttonNode as OrderRuntimeNode).__orderCompleteButtonEffectPlaying) {
            return;
        }

        (buttonNode as OrderRuntimeNode).__orderCompleteButtonEffectPlaying = true;
        cc.Tween.stopAllByTarget(buttonNode);
        buttonNode.setScale(1);
        cc.tween(buttonNode).to(0.7, { scale: 1.2 }).to(0.7, { scale: 1 }).union().repeatForever().start();
    }

    protected stopOrderCompleteButtonEffect(buttonNode?: cc.Node): void {
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }

        (buttonNode as OrderRuntimeNode).__orderCompleteButtonEffectPlaying = false;
        cc.Tween.stopAllByTarget(buttonNode);
        buttonNode.setScale(1);
    }

    private setOrderRewardButtonInteractable(orderNode: cc.Node, interactable: boolean) {
        const buttonNode = orderNode.getChildByName('button');
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }

        const button = buttonNode.getComponent(cc.Button);
        if (button) {
            button.interactable = interactable;
        }
    }

    private setOrderCompleteCheckmarksActive(orderNode: cc.Node, active: boolean) {
        const iconGroup = orderNode.getChildByName('Sprite')?.getChildByName('iconGroup');
        if (!iconGroup || !cc.isValid(iconGroup)) {
            return;
        }

        iconGroup.children.forEach(iconNode => {
            const checkNode = iconNode.getChildByName('true');
            if (!checkNode || !cc.isValid(checkNode)) {
                return;
            }
            checkNode.active = active && iconNode.active && (iconNode as OrderRuntimeNode).__orderGitemid !== undefined;
        });
    }

    private hideOrderRewardButton(orderNode: cc.Node) {
        this.setOrderCompleteCheckmarksActive(orderNode, false);
        const buttonNode = orderNode.getChildByName('button');
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }

        setOrderViewportChildActive(buttonNode, false);
        this.updateFiveStarOrderTimePosition(orderNode);
        this.stopOrderCompleteButtonEffect(buttonNode);
        this.setOrderRewardButtonInteractable(orderNode, false);
    }

    private showOrderRewardButton(orderNode: cc.Node) {
        this.setOrderCompleteCheckmarksActive(orderNode, true);
        const buttonNode = orderNode.getChildByName('button');
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }

        buttonNode.targetOff(this);
        setOrderViewportChildActive(buttonNode, true);
        this.updateFiveStarOrderTimePosition(orderNode);
        buttonNode.on('click', this.onOrderRewardClick, this);
        this.setOrderRewardButtonInteractable(orderNode, true);
        this.playOrderCompleteButtonEffect(buttonNode);
    }

    private getOrderIconByGitemid(orderNode: cc.Node, gitemid: number) {
        const iconGroup = orderNode.getChildByName('Sprite')?.getChildByName('iconGroup');
        if (!iconGroup || !cc.isValid(iconGroup)) {
            return undefined;
        }

        return iconGroup.children.find(
            (icon: cc.Node) => icon.active && Number((icon as OrderRuntimeNode).__orderGitemid) === gitemid,
        );
    }

    private getBoardOrderItemNodeByGitemid(gitemid: number) {
        const boardCell = this.findBoardCellByGitemid(gitemid);
        if (!boardCell) {
            return undefined;
        }
        const itemsRoot = this.getChildByUrl('Root/Board/items');
        if (!itemsRoot || !cc.isValid(itemsRoot)) {
            return undefined;
        }
        const itemGroup = itemsRoot.getChildByName(`group${boardCell.y}`);
        if (!itemGroup || !cc.isValid(itemGroup)) {
            return undefined;
        }
        const itemGroupChildren = itemGroup.children;
        const itemCell = itemGroup.getChildByName(`piece${boardCell.x + 1}`) || itemGroupChildren?.[boardCell.x];
        if (!itemCell || !cc.isValid(itemCell)) {
            return undefined;
        }
        const itemCellChildren = itemCell.children;
        if (!itemCellChildren) {
            return undefined;
        }
        return itemCellChildren.find(
            (node: cc.Node) =>
                !!node && cc.isValid(node) && (node.name.includes('itemC') || node.name.includes('ItemC')),
        );
    }

    private areOrderConsumeBoardNodesReady(gitemids: number[]) {
        for (const gitemid of gitemids) {
            const boardCell = this.findBoardCellByGitemid(gitemid);
            if (!boardCell) {
                continue;
            }
            if (this.gameModel.isPendingMoveBoardCell(boardCell.x, boardCell.y)) {
                return false;
            }
            const itemNode = this.getBoardOrderItemNodeByGitemid(gitemid);
            if (!itemNode || !cc.isValid(itemNode)) {
                return false;
            }
        }
        return true;
    }

    private collectOrderConsumeTopItemIconChildStates(topItemIconNode?: cc.Node, excludeNode?: cc.Node) {
        const states: OrderConsumeTopItemIconChildState[] = [];
        if (!topItemIconNode || !cc.isValid(topItemIconNode)) {
            return states;
        }

        topItemIconNode.children.forEach(child => {
            if (!child || !cc.isValid(child) || child === excludeNode || !child.active) {
                return;
            }
            states.push({
                node: child,
                active: child.active,
                opacity: child.opacity,
            });
        });
        return states;
    }

    private hideOrderConsumeBoardVisual(orderGuid: number, gitemid: number, itemNode?: cc.Node) {
        const boardCell = this.findBoardCellByGitemid(gitemid);
        if (!boardCell) {
            return;
        }

        let states = this.hiddenOrderConsumeBoardVisualsByOrderGuid.get(orderGuid);
        if (!states) {
            states = [];
            this.hiddenOrderConsumeBoardVisualsByOrderGuid.set(orderGuid, states);
        }
        if (states.some(state => state.gitemid === gitemid)) {
            return;
        }

        const visualItemNode = itemNode || this.getBoardOrderItemNodeByGitemid(gitemid);
        const taskOkNode = this.getBoardTopCellChild(boardCell.y, boardCell.x, 'taskOK');
        const topItemIconNode = this.getBoardTopCellChild(boardCell.y, boardCell.x, 'itemIcon');
        const topItemIconChildStates = this.collectOrderConsumeTopItemIconChildStates(topItemIconNode, taskOkNode);
        const taskBgNode = this.getBoardBottomCellChild(boardCell.y, boardCell.x, 'taskBg');
        if (!visualItemNode && !taskOkNode && !taskBgNode && topItemIconChildStates.length <= 0) {
            return;
        }

        states.push({
            gitemid,
            itemNode: visualItemNode,
            itemNodeActive: visualItemNode?.active,
            itemNodeOpacity: visualItemNode?.opacity,
            topItemIconChildStates,
            taskOkNode,
            taskOkActive: taskOkNode?.active,
            taskBgNode,
            taskBgActive: taskBgNode?.active,
        });

        topItemIconChildStates.forEach(childState => {
            if (childState.node && cc.isValid(childState.node)) {
                childState.node.active = false;
                childState.node.opacity = 0;
            }
        });
        if (taskOkNode && cc.isValid(taskOkNode)) {
            taskOkNode.active = false;
        }
        if (taskBgNode && cc.isValid(taskBgNode)) {
            taskBgNode.active = false;
        }
        if (visualItemNode && cc.isValid(visualItemNode)) {
            visualItemNode.active = false;
            visualItemNode.opacity = 0;
        }
    }

    private restoreOrderConsumeBoardVisuals(orderGuid: number) {
        const states = this.hiddenOrderConsumeBoardVisualsByOrderGuid.get(orderGuid);
        if (!states) {
            return;
        }

        states.forEach(state => {
            if (state.itemNode && cc.isValid(state.itemNode)) {
                state.itemNode.active = state.itemNodeActive ?? true;
                state.itemNode.opacity = state.itemNodeOpacity ?? 255;
            }
            state.topItemIconChildStates?.forEach(childState => {
                if (childState.node && cc.isValid(childState.node)) {
                    childState.node.active = childState.active;
                    childState.node.opacity = childState.opacity;
                }
            });
            if (state.taskOkNode && cc.isValid(state.taskOkNode)) {
                if (state.taskOkActive) {
                    this.showTaskOkNode(state.taskOkNode);
                } else {
                    state.taskOkNode.active = false;
                }
            }
            if (state.taskBgNode && cc.isValid(state.taskBgNode)) {
                state.taskBgNode.active = state.taskBgActive ?? false;
            }
        });
        this.hiddenOrderConsumeBoardVisualsByOrderGuid.delete(orderGuid);
    }

    private clearOrderConsumeBoardVisuals(orderGuid: number) {
        this.hiddenOrderConsumeBoardVisualsByOrderGuid.delete(orderGuid);
    }

    private getNodeWorldScale(node: cc.Node) {
        let scaleX = 1;
        let scaleY = 1;
        let curNode: cc.Node | null = node;
        while (curNode) {
            scaleX *= curNode.scaleX;
            scaleY *= curNode.scaleY;
            curNode = curNode.parent;
        }
        return cc.v2(scaleX, scaleY);
    }

    private getNodeScaleInParent(node: cc.Node, parent: cc.Node) {
        const nodeWorldScale = this.getNodeWorldScale(node);
        const parentWorldScale = this.getNodeWorldScale(parent);
        return cc.v2(
            parentWorldScale.x === 0 ? node.scaleX : nodeWorldScale.x / parentWorldScale.x,
            parentWorldScale.y === 0 ? node.scaleY : nodeWorldScale.y / parentWorldScale.y,
        );
    }

    private getOrderFlyTargetScale(options: OrderFlyTargetScaleOptions) {
        const { flyNode, iconNode, flyLayer, defaultScale } = options;
        const flyLayerWorldScale = this.getNodeWorldScale(flyLayer);
        const iconWorldScale = this.getNodeWorldScale(iconNode);
        const nodeWidth = flyNode.width;
        const nodeHeight = flyNode.height;
        const targetWorldWidth = Math.abs(iconNode.width * iconWorldScale.x);
        const targetWorldHeight = Math.abs(iconNode.height * iconWorldScale.y);
        const layerScaleX = Math.abs(flyLayerWorldScale.x) || 1;
        const layerScaleY = Math.abs(flyLayerWorldScale.y) || 1;
        if (nodeWidth <= 0 || nodeHeight <= 0 || targetWorldWidth <= 0 || targetWorldHeight <= 0) {
            return defaultScale;
        }

        const scaleX = targetWorldWidth / nodeWidth / layerScaleX;
        const scaleY = targetWorldHeight / nodeHeight / layerScaleY;
        const scale = Math.min(scaleX, scaleY);
        if (!isFinite(scale) || scale <= 0) {
            return defaultScale;
        }

        return cc.v2(defaultScale.x < 0 ? -scale : scale, defaultScale.y < 0 ? -scale : scale);
    }

    private playSingleOrderConsumeFly(options: PlaySingleOrderConsumeFlyOptions) {
        const { sourceNode, warehouseNode, iconNode, flyLayer, index } = options;
        return new Promise<void>(resolve => {
            const startWorldPos = this.getNodeWorldPosition(warehouseNode || sourceNode);
            const initialEndWorldPos = this.getNodeWorldPosition(iconNode);
            if (
                !startWorldPos ||
                !initialEndWorldPos ||
                !cc.isValid(sourceNode) ||
                !cc.isValid(iconNode) ||
                !cc.isValid(flyLayer)
            ) {
                resolve();
                return;
            }

            const flyNode = (warehouseNode ? new cc.Node() : cc.instantiate(sourceNode)) as OrderConsumeFlyNode;
            if (warehouseNode) {
                flyNode.setContentSize(itemW, itemH);
                const sprite = flyNode.addComponent(cc.Sprite);
                sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                sprite.spriteFrame = sourceNode.getComponent(cc.Sprite)?.spriteFrame || null;
            }
            flyNode.name = `orderFly_${sourceNode.name}`;
            flyNode.active = true;
            flyNode.opacity = 255;
            flyLayer.addChild(flyNode);
            flyNode.zIndex = LayerZIndex.EffectFly;
            flyNode.setSiblingIndex(flyLayer.childrenCount - 1);

            const startPos = flyLayer.convertToNodeSpaceAR(startWorldPos);
            let endPos = flyLayer.convertToNodeSpaceAR(initialEndWorldPos);
            const scaleNode = warehouseNode ? this.getChildByUrl('Root/Board/items') || warehouseNode : sourceNode;
            const startScale = this.getNodeScaleInParent(scaleNode, flyLayer);
            let endScale = this.getOrderFlyTargetScale({ flyNode, iconNode, flyLayer, defaultScale: startScale });
            const peakScale = cc.v2(
                startScale.x * this.orderConsumeFlyPeakScale,
                startScale.y * this.orderConsumeFlyPeakScale,
            );
            // Submitting refreshes the order layout after the tween is queued, so keep the destination current until arrival.
            const refreshFlyTarget = (updateLayout: boolean = false) => {
                if (!cc.isValid(iconNode) || !cc.isValid(flyLayer)) {
                    return;
                }
                if (updateLayout) {
                    iconNode.parent?.getComponent(cc.Layout)?.updateLayout();
                }
                const currentEndWorldPos = this.getNodeWorldPosition(iconNode);
                if (!currentEndWorldPos) {
                    return;
                }

                endPos = flyLayer.convertToNodeSpaceAR(currentEndWorldPos);
                endScale = this.getOrderFlyTargetScale({ flyNode, iconNode, flyLayer, defaultScale: startScale });
            };
            refreshFlyTarget();
            const oldOpacity = sourceNode.opacity;
            if (!warehouseNode) {
                sourceNode.opacity = 0;
            }
            flyNode.setPosition(startPos);
            flyNode.setScale(startScale.x, startScale.y);
            flyNode.__orderConsumeFlyProgress = 0;

            let finished = false;
            const finish = (arrived: boolean = false) => {
                if (finished) {
                    return;
                }
                finished = true;
                (flyNode as OrderVisualFinishNode).__orderVisualFinish = undefined;
                if (cc.isValid(flyNode)) {
                    if (arrived && cc.isValid(flyLayer)) {
                        this.playOrderConsumeArriveMergeEffect(flyLayer, cc.v2(flyNode.x, flyNode.y));
                    }
                    GameBoardEffect.stopPooledPrefabEffect(flyNode, this.orderConsumeGlowEffectPath);
                    flyNode.destroy();
                }
                if (!warehouseNode && !cc.isValid(this.node) && cc.isValid(sourceNode)) {
                    sourceNode.opacity = oldOpacity;
                }
                resolve();
            };
            (flyNode as OrderVisualFinishNode).__orderVisualFinish = () => finish(false);

            const delay = index * 0.05;
            cc.tween(flyNode)
                .delay(delay)
                .call(() => refreshFlyTarget(true))
                .to(
                    this.orderConsumeFlyGrowDuration,
                    { __orderConsumeFlyProgress: this.orderConsumeFlyGrowDistanceRatio },
                    {
                        easing: 'linear',
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const progress = start + (end - start) * ratio;
                            refreshFlyTarget();
                            flyNode.setPosition(
                                startPos.x + (endPos.x - startPos.x) * progress,
                                startPos.y + (endPos.y - startPos.y) * progress,
                            );
                            const growRatio = progress / this.orderConsumeFlyGrowDistanceRatio;
                            flyNode.setScale(
                                startScale.x + (peakScale.x - startScale.x) * growRatio,
                                startScale.y + (peakScale.y - startScale.y) * growRatio,
                            );
                            return progress;
                        },
                    },
                )
                .to(
                    this.orderConsumeFlySettleDuration,
                    { __orderConsumeFlyProgress: 1 },
                    {
                        easing: 'linear',
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const progress = start + (end - start) * ratio;
                            refreshFlyTarget();
                            flyNode.setPosition(
                                startPos.x + (endPos.x - startPos.x) * progress,
                                startPos.y + (endPos.y - startPos.y) * progress,
                            );
                            const settleRatio =
                                (progress - this.orderConsumeFlyGrowDistanceRatio) /
                                (1 - this.orderConsumeFlyGrowDistanceRatio);
                            flyNode.setScale(
                                peakScale.x + (endScale.x - peakScale.x) * settleRatio,
                                peakScale.y + (endScale.y - peakScale.y) * settleRatio,
                            );
                            return progress;
                        },
                    },
                )
                .call(() => finish(true))
                .start();
            this.scheduleOnce(
                () => finish(false),
                delay + this.orderConsumeFlyGrowDuration + this.orderConsumeFlySettleDuration + 0.1,
            );
        });
    }

    private playOrderConsumeFlyAnimation(orderGuid: number, gitemidCsv: string) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const flyLayer = this.node;
        if (!orderNode || !cc.isValid(orderNode) || !gitemidCsv || !flyLayer || !cc.isValid(flyLayer)) {
            return Promise.resolve();
        }

        const flyList: Promise<void>[] = [];
        gitemidCsv.split(',').forEach((gitemidText: string) => {
            const gitemid = Number(gitemidText);
            if (!gitemid) {
                return;
            }

            const iconNode = this.getOrderIconByGitemid(orderNode, gitemid);
            const boardSourceNode = this.getBoardOrderItemNodeByGitemid(gitemid);
            const inWarehouse = this.gameModel.storeData.some(item => Number(item['gitemid']) === gitemid);
            const warehouseNode = !boardSourceNode && inWarehouse ? this.getChildByUrl('bottom/warehouse') : undefined;
            const sourceNode = boardSourceNode || (warehouseNode ? iconNode : undefined);
            if (!iconNode || !sourceNode || !cc.isValid(iconNode) || !cc.isValid(sourceNode)) {
                return;
            }
            if (warehouseNode && !cc.isValid(warehouseNode)) {
                return;
            }

            if (boardSourceNode) {
                this.hideOrderConsumeBoardVisual(orderGuid, gitemid, boardSourceNode);
            }
            flyList.push(
                this.playSingleOrderConsumeFly({
                    sourceNode,
                    warehouseNode,
                    iconNode,
                    flyLayer,
                    index: flyList.length,
                }),
            );
        });

        if (flyList.length === 0) {
            return Promise.resolve();
        }

        return Promise.all(flyList).then(() => undefined);
    }

    private getOrderSmileRewardIconNode(orderGuid: number) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const rewardS = orderNode?.getChildByName('rewardNode')?.getChildByName('rewardS');
        return rewardS?.getChildByName('icon');
    }

    private getSmileRewardTargetNode() {
        const feedbackIcon = this.getChildByUrl('topRight/feed/feedback/1');
        if (feedbackIcon && cc.isValid(feedbackIcon, true) && feedbackIcon.activeInHierarchy) {
            return feedbackIcon;
        }
        const feedbackMaxIcon = this.getChildByUrl('topRight/feed/feedbackMax/1');
        return feedbackMaxIcon && cc.isValid(feedbackMaxIcon, true) && feedbackMaxIcon.activeInHierarchy
            ? feedbackMaxIcon
            : undefined;
    }

    private playSmileRewardTargetJump(targetNode?: cc.Node) {
        this.smileRewardTargetJump?.finish();
        if (
            !targetNode ||
            !cc.isValid(targetNode, true) ||
            !targetNode.activeInHierarchy ||
            GameBoardEffect.isEffectDisabled()
        ) {
            return;
        }
        const position = targetNode.getPosition();
        const jumpTween = cc.tween(targetNode);
        const jump = {
            node: targetNode,
            position,
            finish: () => {
                if (this.smileRewardTargetJump !== jump) {
                    return;
                }
                this.smileRewardTargetJump = undefined;
                jumpTween.stop();
                if (cc.isValid(targetNode, true)) {
                    targetNode.setPosition(position);
                }
            },
        };
        this.smileRewardTargetJump = jump;
        jumpTween
            .to(0.12, { y: position.y + 12 }, { easing: 'quadOut' })
            .to(0.16, { y: position.y }, { easing: 'quadIn' })
            .call(jump.finish)
            .start();
    }

    private playSmileRewardArriveEffect(targetNode?: cc.Node) {
        if (!targetNode || !cc.isValid(targetNode, true) || !targetNode.activeInHierarchy) {
            return;
        }
        void GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: targetNode,
            prefabPath: this.smileRewardArriveEffectPath,
            fallbackDuration: this.smileRewardArriveEffectDuration,
        });
    }

    private getSmileRewardBezierPoint(options: SmileRewardBezierPointOptions) {
        const { startPos, controlPos, endPos, ratio } = options;
        const reverseRatio = 1 - ratio;
        const x =
            reverseRatio * reverseRatio * startPos.x +
            2 * reverseRatio * ratio * controlPos.x +
            ratio * ratio * endPos.x;
        const y =
            reverseRatio * reverseRatio * startPos.y +
            2 * reverseRatio * ratio * controlPos.y +
            ratio * ratio * endPos.y;
        return cc.v2(x, y);
    }

    private playSmileRewardTrailVisuals(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const defaultClip = (anim as OrderAnimation).defaultClip;
            if (defaultClip) {
                anim.play(defaultClip.name);
            } else {
                anim.play();
            }
        }
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.node.active = true;
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private playSmileRewardTrailEffect(flyNode: cc.Node) {
        GameBoardEffect.getPooledPrefabEffect({
            prefabPath: this.smileRewardTrailEffectPath,
            parent: flyNode,
        }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode)) {
                return;
            }
            if (!flyNode || !cc.isValid(flyNode, true)) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            (flyNode as OrderRuntimeNode).__smileRewardTrailEffect = effectNode;
            effectNode.name = 'FX_wuzituowei';
            effectNode.active = true;
            effectNode.opacity = 255;
            effectNode.zIndex = 0;
            effectNode.setSiblingIndex(0);
            effectNode.setPosition(0, 0);
            effectNode.setScale(1, 1);
            this.playSmileRewardTrailVisuals(effectNode);
        });
    }

    private playSmileRewardFlyAnimation(orderGuid: number) {
        return new Promise<void>(resolve => {
            if (GameBoardEffect.isEffectDisabled()) {
                resolve();
                return;
            }
            const sourceIcon = this.getOrderSmileRewardIconNode(orderGuid);
            const targetNode = this.getSmileRewardTargetNode();
            const flyLayer = this.node;
            const startWorldPos = this.getNodeWorldPosition(sourceIcon);
            const jump = this.smileRewardTargetJump;
            const endWorldPos =
                jump && jump.node === targetNode && targetNode.parent
                    ? targetNode.parent.convertToWorldSpaceAR(jump.position)
                    : this.getNodeWorldPosition(targetNode);
            if (
                !sourceIcon ||
                !targetNode ||
                !flyLayer ||
                !cc.isValid(sourceIcon, true) ||
                !cc.isValid(targetNode, true) ||
                !cc.isValid(flyLayer, true) ||
                !startWorldPos ||
                !endWorldPos
            ) {
                resolve();
                return;
            }

            const flyNode = new cc.Node('smileRewardFlyIcon');
            const flyIcon = cc.instantiate(sourceIcon);
            flyNode.setContentSize(flyIcon.width, flyIcon.height);
            flyIcon.active = true;
            flyIcon.opacity = 255;
            flyIcon.setPosition(0, 0);
            flyIcon.setScale(1, 1);
            flyIcon.zIndex = 1;
            flyNode.addChild(flyIcon);
            flyNode.active = true;
            flyNode.opacity = 255;
            flyLayer.addChild(flyNode);
            flyNode.zIndex = LayerZIndex.EffectFly;
            flyNode.setSiblingIndex(flyLayer.childrenCount - 1);

            const startPos = flyLayer.convertToNodeSpaceAR(startWorldPos);
            const endPos = flyLayer.convertToNodeSpaceAR(endWorldPos);
            const controlOffsetY = Math.max(
                100,
                Math.abs(endPos.x - startPos.x) * 0.18 + Math.abs(endPos.y - startPos.y) * 0.12,
            );
            const controlPos = cc.v2((startPos.x + endPos.x) * 0.5, Math.min(startPos.y, endPos.y) - controlOffsetY);
            const startScale = this.getNodeScaleInParent(sourceIcon, flyLayer);
            const sizeReference = this.getChildByUrl('topRight/feed/feedback/1') || targetNode;
            const endScale = this.getOrderFlyTargetScale({
                flyNode,
                iconNode: sizeReference,
                flyLayer,
                defaultScale: startScale,
            });
            const tweenTarget = { growRatio: 0, ratio: 0 };

            flyNode.setPosition(startPos);
            flyNode.setScale(startScale.x, startScale.y);

            let finished = false;
            const fallback = () => finish();
            const finish = (arrived = false) => {
                if (finished) {
                    return;
                }
                finished = true;
                this.unschedule(fallback);
                cc.Tween.stopAllByTarget(tweenTarget);
                if (
                    arrived &&
                    cc.isValid(this.node, true) &&
                    cc.isValid(flyNode, true) &&
                    !GameBoardEffect.isEffectDisabled()
                ) {
                    SoundManager.Instance.PlaySound(SoundID.getReward);
                    const currentTarget = this.getSmileRewardTargetNode();
                    if (this.node.activeInHierarchy && currentTarget) {
                        // 单张推荐单交付和同次满条共用一次真实到达反馈，不在刷新时补震。
                        DataManager.getInstance().playVibrateShort(HapticStyle.Light);
                    }
                    this.playSmileRewardTargetJump(currentTarget);
                    this.playSmileRewardArriveEffect(currentTarget);
                }
                (flyNode as OrderVisualFinishNode).__orderVisualFinish = undefined;
                if (flyNode && cc.isValid(flyNode)) {
                    const trailEffect = (flyNode as OrderRuntimeNode).__smileRewardTrailEffect;
                    if (trailEffect && cc.isValid(trailEffect)) {
                        GameBoardEffect.putPooledPrefabEffect(trailEffect);
                    }
                    flyNode.destroy();
                }
                resolve();
            };
            (flyNode as OrderVisualFinishNode).__orderVisualFinish = finish;

            cc.tween(tweenTarget)
                .to(
                    this.smileRewardGrowDuration,
                    { growRatio: 1 },
                    {
                        easing: 'quadOut',
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const nextRatio = start + (end - start) * ratio;
                            if (
                                finished ||
                                !cc.isValid(this.node, true) ||
                                !cc.isValid(flyNode, true) ||
                                !cc.isValid(targetNode, true)
                            ) {
                                finish();
                                return nextRatio;
                            }
                            flyNode.setScale(
                                startScale.x + (endScale.x - startScale.x) * nextRatio,
                                startScale.y + (endScale.y - startScale.y) * nextRatio,
                            );
                            return nextRatio;
                        },
                    },
                )
                .call(() => {
                    if (!finished && cc.isValid(flyNode, true)) {
                        this.playSmileRewardTrailEffect(flyNode);
                    }
                })
                .to(
                    this.smileRewardFlyDuration,
                    { ratio: 1 },
                    {
                        easing: 'sineInOut',
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const nextRatio = start + (end - start) * ratio;
                            if (
                                finished ||
                                !cc.isValid(this.node, true) ||
                                !cc.isValid(flyNode, true) ||
                                !cc.isValid(targetNode, true)
                            ) {
                                finish();
                                return nextRatio;
                            }
                            const nextPos = this.getSmileRewardBezierPoint({
                                startPos,
                                controlPos,
                                endPos,
                                ratio: nextRatio,
                            });
                            flyNode.setPosition(nextPos);
                            return nextRatio;
                        },
                    },
                )
                .call(() => finish(true))
                .start();
            this.scheduleOnce(fallback, this.smileRewardGrowDuration + this.smileRewardFlyDuration + 0.2);
        });
    }

    private getOrderContentNodes(orderNode?: cc.Node) {
        if (!orderNode || !cc.isValid(orderNode)) {
            return [] as cc.Node[];
        }

        const spriteNode = orderNode.getChildByName('Sprite');
        return [spriteNode?.getChildByName('table'), spriteNode?.getChildByName('iconGroup')].filter(
            node => !!node && cc.isValid(node),
        ) as cc.Node[];
    }

    private getOrderNodeByAvatarNode(avatarNode: cc.Node) {
        const spriteNode = avatarNode.parent;
        if (!spriteNode || !cc.isValid(spriteNode)) {
            return undefined;
        }
        const orderNode = spriteNode.parent;
        return orderNode && cc.isValid(orderNode) ? orderNode : undefined;
    }

    private prepareOrderAvatarAppear(orderNode: cc.Node, avatarNode: cc.Node) {
        if (GameBoardEffect.isEffectDisabled()) {
            this.finishOrderAvatarAppearAsLoop(orderNode, avatarNode);
            return;
        }
        this.markOrderAvatarAppearPending(orderNode, avatarNode);
        this.getOrderContentNodes(orderNode).forEach(node => {
            cc.Tween.stopAllByTarget(node);
            node.active = true;
            node.setScale(0);
        });
    }

    private finishOrderAvatarAppearAsLoop(orderNode: cc.Node | undefined, avatarNode: cc.Node) {
        const avatarLoadToken = Number((orderNode as OrderRuntimeNode)?.__orderAvatarLoadToken || 0);
        if (avatarLoadToken > 0) {
            (avatarNode as OrderRuntimeNode).__orderAppearLoopLoadToken = avatarLoadToken;
        }
        const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
        runtimeAvatarNode.__orderAppearToken = (runtimeAvatarNode.__orderAppearToken || 0) + 1;
        runtimeAvatarNode.__orderAppearPending = false;
        runtimeAvatarNode.__orderAppearTimelinePlaying = false;
        this.getOrderContentNodes(orderNode).forEach(node => {
            cc.Tween.stopAllByTarget(node);
            node.active = true;
            node.setScale(1);
        });
        this.ensureOrderAvatarVisible(avatarNode);
        this.flushPendingOrderCompleteVisual(avatarNode);
    }

    private playOrderAppearAnimation(name: string, avatarNodes: cc.Node[], silentAvatarAppear: boolean = false) {
        avatarNodes.forEach((avatarNode: cc.Node) => {
            if (!cc.isValid(avatarNode) || this.isOrderAvatarExiting(avatarNode)) {
                return;
            }

            const orderNode = this.getOrderNodeByAvatarNode(avatarNode);
            if (GameBoardEffect.isEffectDisabled()) {
                this.finishOrderAvatarAppearAsLoop(orderNode, avatarNode);
                return;
            }
            const avatarLoadToken = Number((orderNode as OrderRuntimeNode)?.__orderAvatarLoadToken || 0);
            if (
                avatarLoadToken > 0 &&
                (avatarNode as OrderRuntimeNode).__orderAppearLoopLoadToken === avatarLoadToken
            ) {
                return;
            }

            this.stopOrderCompleteAvatarAnimation(avatarNode);
            const contentNodes = this.getOrderContentNodes(orderNode);
            const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
            const token = (runtimeAvatarNode.__orderAppearToken || 0) + 1;
            runtimeAvatarNode.__orderAppearToken = token;
            runtimeAvatarNode.__orderAppearPending = true;

            if (silentAvatarAppear || isOrderViewportNodeCulled(orderNode)) {
                this.finishOrderAvatarAppearAsLoop(orderNode, avatarNode);
                return;
            }

            avatarNode.active = false;
            this.scheduleOrderAvatarAppearFallback(orderNode, avatarNode, token);

            contentNodes.forEach(node => {
                cc.Tween.stopAllByTarget(node);
                node.active = true;
                node.setScale(0);
                cc.tween(node)
                    .to(this.orderContentAppearGrowDuration, { scale: this.orderContentAppearPeakScale })
                    .to(this.orderContentAppearSettleDuration, { scale: 1 })
                    .start();
            });

            this.scheduleOnce(() => {
                if (
                    !cc.isValid(this.node) ||
                    !cc.isValid(avatarNode) ||
                    this.isOrderAvatarExiting(avatarNode) ||
                    runtimeAvatarNode.__orderAppearToken !== token
                ) {
                    return;
                }
                const hiddenChildren = name === 'chuxian' ? this.hideOrderCharacterChildren(avatarNode) : undefined;
                avatarNode.active = true;
                runtimeAvatarNode.__orderAppearPending = false;
                runtimeAvatarNode.__orderAppearTimelinePlaying = true;
                if (hiddenChildren) {
                    this.playOrderCharacterAnimationAfterFirstFrame({ name, avatarNode, token, hiddenChildren });
                } else {
                    this.playOrderCharacterAnimation(name, [avatarNode]);
                }
                this.scheduleOnce(() => {
                    if (
                        !cc.isValid(this.node) ||
                        !cc.isValid(avatarNode) ||
                        runtimeAvatarNode.__orderAppearToken !== token
                    ) {
                        return;
                    }
                    runtimeAvatarNode.__orderAppearPending = false;
                    runtimeAvatarNode.__orderAppearTimelinePlaying = false;
                    this.flushPendingOrderCompleteVisual(avatarNode);
                }, this.orderContentAppearGrowDuration + this.orderContentAppearSettleDuration);
            }, this.orderAvatarAppearDelay);
        });
    }

    private hideOrderCharacterChildren(avatarNode: cc.Node) {
        const node = avatarNode.children?.[0];
        if (!node || !cc.isValid(node)) {
            return undefined;
        }

        const states: { node: cc.Node; active: boolean }[] = [];
        node.children.forEach(child => {
            states.push({ node: child, active: child.active });
            child.active = false;
        });
        return states;
    }

    private showOrderCharacterChildren(states: { node: cc.Node; active: boolean }[]) {
        states.forEach(state => {
            if (cc.isValid(state.node)) {
                state.node.active = state.active;
            }
        });
    }

    private sampleOrderAnimationFirstFrame(state: cc.AnimationState) {
        const runtimeState = state as OrderAnimationState;
        state.time = 0;
        if (typeof runtimeState.sample === 'function') {
            runtimeState.sample();
            return true;
        }
        if (typeof runtimeState._sample === 'function') {
            runtimeState._sample();
            return true;
        }
        return false;
    }

    private scheduleOrderCharacterLoop(options: ScheduleOrderCharacterLoopOptions) {
        const { anim, animationNode, avatarNode, token } = options;
        if (GameBoardEffect.isEffectDisabled()) {
            this.resetOrderAvatarAnimationState(animationNode);
            return;
        }
        const orderNode = this.getOrderNodeByAvatarNode(avatarNode);
        const avatarId = Math.max(0, Number((orderNode as OrderRuntimeNode)?.__orderAvatar || 0));
        const delay = avatarId * this.orderCharacterLoopDelayPerAvatarId;
        this.scheduleOnce(() => {
            if (
                !cc.isValid(this.node) ||
                !cc.isValid(animationNode) ||
                !cc.isValid(avatarNode) ||
                this.isOrderAvatarExiting(avatarNode) ||
                (avatarNode as OrderRuntimeNode).__orderAppearToken !== token ||
                (avatarNode as OrderRuntimeNode).__orderCompleteAvatarAnimationPlaying
            ) {
                return;
            }
            if (GameBoardEffect.isEffectDisabled()) {
                this.resetOrderAvatarAnimationState(animationNode);
                return;
            }
            const loopState = anim.play('loop');
            loopState.wrapMode = cc.WrapMode.Loop;
        }, delay);
    }

    private playOrderCharacterAnimationAfterFirstFrame(options: PlayOrderCharacterAnimationOptions) {
        const { name, avatarNode, token, hiddenChildren } = options;
        const node = avatarNode.children?.[0];
        if (!node || !cc.isValid(node)) {
            this.showOrderCharacterChildren(hiddenChildren);
            return;
        }

        const anim = node.getComponent(cc.Animation);
        if (!anim) {
            this.showOrderCharacterChildren(hiddenChildren);
            return;
        }
        if (GameBoardEffect.isEffectDisabled()) {
            this.showOrderCharacterChildren(hiddenChildren);
            this.resetOrderAvatarAnimationState(node);
            return;
        }

        const animName = name || 'loop';
        const state = anim.play(animName);
        const showChildren = () => {
            if (
                !cc.isValid(this.node) ||
                !cc.isValid(avatarNode) ||
                (avatarNode as OrderRuntimeNode).__orderAppearToken !== token
            ) {
                return;
            }
            this.showOrderCharacterChildren(hiddenChildren);
        };

        if (this.sampleOrderAnimationFirstFrame(state)) {
            showChildren();
        } else {
            this.scheduleOnce(showChildren, 0);
        }

        if (animName !== 'loop') {
            anim.once(
                'finished',
                () => {
                    this.scheduleOrderCharacterLoop({ anim, animationNode: node, avatarNode, token });
                },
                this,
            );
        }
    }

    private getNodeWorldPosition(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return undefined;
        }
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    protected getNodeCenterWorldPosition(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return undefined;
        }

        const localCenter = cc.v2((0.5 - node.anchorX) * node.width, (0.5 - node.anchorY) * node.height);
        const worldPos = node.convertToWorldSpaceAR(localCenter);
        return cc.v2(worldPos.x, worldPos.y);
    }

    private getOrderRewardWorldPosition(orderGuid: number) {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        const orderNode = content?.children.find((node: cc.Node) => this.getOrderNodeGuid(node) === orderGuid);
        if (!orderNode || !cc.isValid(orderNode)) {
            return this.getNodeWorldPosition(this.gameModel.jiaoseAnimNode);
        }

        const rewardNode = orderNode.getChildByName('rewardNode');
        const fireRewardWorldPos = this.getFireRewardWorldPosition(rewardNode);
        if (fireRewardWorldPos) {
            return fireRewardWorldPos;
        }

        const buttonNode = orderNode.getChildByName('button');
        return this.getNodeWorldPosition(
            getOrderViewportChildActive(buttonNode)
                ? buttonNode
                : rewardNode || this.getOrderAvatarNode(orderNode) || orderNode,
        );
    }

    private getOrderFireRewardWorldPosition(orderGuid: number) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const rewardFire = orderNode?.getChildByName('rewardNode')?.getChildByName('rewardFire');
        if (!rewardFire || !cc.isValid(rewardFire) || !rewardFire.active) {
            return undefined;
        }
        return this.getNodeCenterWorldPosition(rewardFire);
    }

    private getFireOrderPieceFlightOptions(): PieceEffectFlightOptions {
        const stage = Math.min(Math.max(Math.floor(Number(this.gameModel.heatfireTag || 1)), 1), 3);
        const effectConfig = [ArtPath['FX_dssg_waimai1'], ArtPath['FX_dssg_waimai2'], ArtPath['FX_dssg_waimai3']][
            stage - 1
        ];
        return {
            prefabPath: effectConfig.path,
            arriveClip: effectConfig.clip,
            loadFallbackDuration: this.fireOrderPieceLoadFallbackDuration,
            arriveFallbackDuration: this.fireOrderPieceArriveFallbackDuration,
            revealStartScale: this.fireOrderPieceRevealStartScale,
            revealDuration: this.fireOrderPieceRevealDuration,
        };
    }

    private getHeatFireRewardGitemids(data: successResponse) {
        const values = data['heat_fire_gitemids'];
        const gitemids = new Set<number>();
        if (!Array.isArray(values)) {
            return gitemids;
        }

        values.forEach(value => {
            const gitemid = Number(value);
            if (gitemid > 0) {
                gitemids.add(gitemid);
            }
        });
        return gitemids;
    }

    private getOrderRewardShowMapEntries(data: successResponse, heatFireReward: boolean) {
        const heatFireGitemids = this.getHeatFireRewardGitemids(data);
        return this.getShowMapCreateEntries(data['show_maps']).filter(entry => {
            const isHeatFireReward = heatFireGitemids.has(Number(entry.map['gitemid'] || 0));
            return isHeatFireReward === heatFireReward;
        });
    }

    private getMenuRewardFlySourceWorldPosition(orderGuid: number) {
        return (
            this.getNodeCenterWorldPosition(this.getOrderNodeByGuid(orderGuid)) ||
            this.getNodeCenterWorldPosition(this.getChildByUrl('orderScroll/view/content/orderGroup/order'))
        );
    }

    private getResourceOrderChestPieceSourceWorldPosition(orderGuid: number, fallbackAvatarNode?: cc.Node) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const avatarNode =
            orderNode && cc.isValid(orderNode)
                ? this.getOrderAvatarNode(orderNode)
                : fallbackAvatarNode && cc.isValid(fallbackAvatarNode)
                  ? fallbackAvatarNode
                  : undefined;
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return undefined;
        }

        const worldPos = avatarNode.convertToWorldSpaceAR(this.resourceOrderChestOpenEffectPos);
        return cc.v2(worldPos.x, worldPos.y);
    }

    private getOrderAvatarRefreshKey(data: orderData) {
        const billKey = this.getRenderableOrderBills(data['bills'])
            .map(bill => bill['bill_id'])
            .join(',');
        const rewardKey = (data['show_reward'] || []).map(reward => `${reward['id']}:${reward['num']}`).join(',');
        const chessRewardKey = (data['chess_reward'] || []).join(',');
        return `${this.getOrderCacheKey(data)}|${this.getOrderAvatarPrefabName(data)}|${billKey}|${rewardKey}|${chessRewardKey}`;
    }

    private getOrderAvatarPrefabName(data: orderData): number | string {
        if (data['type'] === OrderType.Gift) {
            const stageIndex = NetConfig.getInstance().giftStackData.findIndex(stage => stage['id'] === data['guid']);
            if (stageIndex >= 0) return `mao_${stageIndex + 1}`;
        }
        return data['avatar'];
    }

    private prepareGiftOrderAvatarAnimation(avatarRoot: cc.Node): void {
        const animation = avatarRoot.getComponent(cc.Animation);
        if (!animation) return;
        const clips = animation.getClips();
        ['chuxian', 'loop', 'xiatai'].forEach(name => {
            const clip = clips.find(value => value.name === `mao_${name}`);
            if (clip) animation.addClip(clip, name);
        });
    }

    private isResourceOrderAvatar(avatar: number) {
        return (
            avatar === OrderTypeAvatar.Wood ||
            avatar === OrderTypeAvatar.Gem ||
            avatar === OrderTypeAvatar.Copper ||
            avatar === OrderTypeAvatar.Silver
        );
    }

    private hasOrderDetail(avatar: number) {
        return avatar === OrderTypeAvatar.Sloth || this.isResourceOrderAvatar(avatar);
    }

    private ensureOrderAvatarVisible(avatarNode: cc.Node) {
        if (!avatarNode || !cc.isValid(avatarNode) || this.isOrderAvatarExiting(avatarNode)) {
            return;
        }
        avatarNode.active = true;
        avatarNode.opacity = 255;
        const avatarRoot = avatarNode.children?.[0];
        if (avatarRoot && cc.isValid(avatarRoot)) {
            this.resetOrderAvatarAnimationState(avatarRoot);
        }
    }

    private resetOrderAvatarAnimationState(avatarRoot: cc.Node) {
        avatarRoot.active = true;
        avatarRoot.opacity = 255;

        const bodyNode = avatarRoot.getChildByName('shenti');
        if (bodyNode && cc.isValid(bodyNode)) {
            bodyNode.active = true;
            bodyNode.opacity = 255;
            bodyNode.setScale(1);
            bodyNode.angle = 0;
        }

        const anim = avatarRoot.getComponent(cc.Animation);
        const loopState = anim?.getAnimationState('loop');
        if (!anim || !loopState) {
            return;
        }

        anim.stop();
        const state = anim.play('loop');
        state.wrapMode = cc.WrapMode.Loop;
        state.time = 0;
        const runtimeState = state as OrderAnimationState;
        if (typeof runtimeState.sample === 'function') {
            runtimeState.sample();
        } else if (typeof runtimeState._sample === 'function') {
            runtimeState._sample();
        }
        if (GameBoardEffect.isEffectDisabled()) {
            anim.stop();
        }
    }

    private refreshGiftOrderCountdowns(): void {
        if (!cc.isValid(this.node)) {
            return;
        }
        this.observeGiftOrderCountdown();
        const expiredOrders = this.gameModel.orderData.filter(order => this.gameModel.isGiftOrderExpired(order));
        if (expiredOrders.length > 0) {
            this.gameModel.removeOrderData(expiredOrders.map(order => order['guid']));
            this.loadOrder();
        }
        const missingDeadlineGuids: number[] = [];
        this.gameModel.orderData.forEach((order: orderData) => {
            if (order['type'] !== OrderType.Gift) {
                return;
            }
            const endTime = Number(order['end_time'] || 0);
            if (!Number.isFinite(endTime) || endTime <= 0) {
                missingDeadlineGuids.push(order['guid']);
            }
            const orderNode = this.getOrderNodeByGuid(order['guid']);
            if (orderNode && cc.isValid(orderNode)) {
                this.updateGiftOrderProgress(orderNode, order);
                this.updateGiftOrderCountdown(orderNode, order);
            }
        });
        const queryKey = missingDeadlineGuids.sort((a, b) => a - b).join(',');
        const shouldQuery = expiredOrders.length > 0 || (!!queryKey && queryKey !== this.giftOrderDeadlineQueryKey);
        if (!queryKey) {
            this.giftOrderDeadlineQueryKey = '';
        }
        if (shouldQuery && !this.shouldSkipOrderLoad('')) {
            this.giftOrderDeadlineQueryKey = queryKey;
            void this.orderShow();
        }
        this.flushGiftOrderFinish();
        this.flushPendingGiftOrderDetail();
    }

    private getGiftOrderKey(order: orderData): string {
        return `${order['guid']}:${order['end_time'] || 0}`;
    }

    private onGiftOrderDetailOpenFinished(data: GiftOrderDetailOpenData): void {
        if (this.pendingGiftOrderDetail === data) this.pendingGiftOrderDetail = undefined;
    }

    private flushPendingGiftOrderDetail(): void {
        const firstOpen = this.gameModel.giftStackFirstTag === 1;
        if (
            (this.pendingGiftOrderDetailStage <= 0 && !firstOpen) ||
            this.pendingGiftOrderFinish ||
            this.pendingGiftOrderDetail ||
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            !this.isBoardReadyForOrderReward() ||
            this.shouldSkipOrderLoad('') ||
            this.isOrderCompletionPresentationActive() ||
            UIUtil.hasActiveGuideUIView() ||
            UIUtil.hasUIViewAbove(UIName.UIGame, Object.keys(UIPopConfig))
        )
            return;
        if (
            [UIName.UICommonReward, UIName.UICommonRewardFly].some(path => {
                const view = UIManager.Instance.GetUIView(path);
                return !!view && cc.isValid(view, true) && view.activeInHierarchy;
            })
        )
            return;
        const stage = NetConfig.getInstance().giftStackData[this.pendingGiftOrderDetailStage - 1];
        const order = this.gameModel.orderData.find(
            value =>
                value['type'] === OrderType.Gift &&
                (value['guid'] === stage?.['id'] || firstOpen) &&
                Number.isFinite(Number(value['end_time'])) &&
                Number(value['end_time']) > 0 &&
                !this.gameModel.isGiftOrderExpired(value),
        );
        if (order) {
            this.pendingGiftOrderDetailStage = 0;
            this.openGiftOrderDetail(order);
        }
    }

    private openGiftOrderDetail(order: orderData): void {
        if (this.pendingGiftOrderDetail || this.gameModel.isGiftOrderExpired(order)) return;
        const pendingStage = NetConfig.getInstance().giftStackData[this.pendingGiftOrderDetailStage - 1];
        if (pendingStage?.['id'] === order['guid']) this.pendingGiftOrderDetailStage = 0;
        const generation = this.orderRewardRequestGeneration;
        const player = this.gameModel.playerManager;
        const roleId = player.role_id;
        const netType = player.netType;
        const endTime = Number(order['end_time'] || 0);
        const data: GiftOrderDetailOpenData = {
            orderGuid: order['guid'],
            endTime,
            isCurrent: () => {
                const current = this.getOrderDataByGuid(order['guid']);
                return (
                    generation === this.orderRewardRequestGeneration &&
                    cc.isValid(this.node, true) &&
                    this.node.activeInHierarchy &&
                    player.role_id === roleId &&
                    player.netType === netType &&
                    current?.['type'] === OrderType.Gift &&
                    Number(current['end_time'] || 0) === endTime &&
                    !this.gameModel.isGiftOrderExpired(current)
                );
            },
        };
        this.pendingGiftOrderDetail = data;
        this.emitUI(UIControllerName.UIGiftDetail, data);
    }

    private observeGiftOrderCountdown(): void {
        const order = this.gameModel.orderData.find(
            value => value['type'] === OrderType.Gift && !this.giftOrderSettledKeys.has(this.getGiftOrderKey(value)),
        );
        if (order) this.giftOrderForCountdown = order;
    }

    private acceptGiftOrderReward(order: orderData): void {
        if (order['type'] !== OrderType.Gift) return;
        const key = this.getGiftOrderKey(order);
        if (this.giftOrderSettledKeys.has(key)) return;
        this.giftOrderSettledKeys.add(key);
        if (this.giftOrderForCountdown?.['guid'] === order['guid']) this.giftOrderForCountdown = undefined;
        const stages = NetConfig.getInstance().giftStackData;
        const lastStage = stages[stages.length - 1];
        if (lastStage && Number(lastStage['id']) === order['guid']) {
            this.pendingGiftOrderDetailStage = 0;
            this.pendingGiftOrderFinish = order;
        } else {
            const index = stages.findIndex(stage => stage['id'] === order['guid']);
            if (index >= 0) this.pendingGiftOrderDetailStage = Math.max(this.pendingGiftOrderDetailStage, index + 2);
        }
    }

    private flushGiftOrderFinish(): void {
        const completed = this.pendingGiftOrderFinish;
        const expired = this.giftOrderForCountdown;
        const order = completed || (expired && this.gameModel.isGiftOrderExpired(expired) ? expired : undefined);
        if (!order) return;
        const key = this.getGiftOrderKey(order);
        if (!completed && this.giftOrderSettledKeys.has(key)) return;
        if (
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            this.shouldSkipOrderLoad('') ||
            !this.isBoardReadyForOrderReward() ||
            this.isOrderCompletionPresentationActive() ||
            UIUtil.hasActiveGuideUIView() ||
            UIUtil.hasUIViewAbove(UIName.UIGame)
        ) {
            return;
        }
        // 通用奖励不是排队弹窗，等待它及飞行页结束后再把本流程加入现有队列。
        const manager = UIManager.Instance;
        if (
            [UIName.UICommonReward, UIName.UICommonRewardFly].some(path => {
                const view = manager.GetUIView(path);
                return !!view && cc.isValid(view, true) && view.activeInHierarchy;
            })
        )
            return;
        this.giftOrderSettledKeys.add(key);
        this.pendingGiftOrderDetailStage = 0;
        this.pendingGiftOrderFinish = undefined;
        if (this.giftOrderForCountdown === order) this.giftOrderForCountdown = undefined;
        const rewards = completed
            ? NetConfig.getInstance()
                  .giftStackFinalReward.map(item => ({ id: Number(item['id']), num: Number(item['num']) }))
                  .filter(item => Number.isFinite(item.id) && item.id > 0 && Number.isFinite(item.num) && item.num > 0)
            : [];
        const generation = this.orderRewardRequestGeneration;
        this.emitUI(UIControllerName.UIGiftFinish, {
            textType: completed ? 2 : 1,
            rewards,
            isCurrent: () =>
                generation === this.orderRewardRequestGeneration &&
                cc.isValid(this.node, true) &&
                this.node.activeInHierarchy,
        });
    }

    private updateGiftOrderProgress(orderNode: cc.Node, order: orderData): void {
        const giftBg = orderNode.getChildByName('giftBg');
        if (!giftBg || !cc.isValid(giftBg)) return;
        const isGiftOrder = order['type'] === OrderType.Gift;
        setOrderViewportChildActive(giftBg, isGiftOrder);
        if (!isGiftOrder) return;
        const stages = NetConfig.getInstance().giftStackData;
        const total = stages.length;
        const completed = Math.max(
            0,
            stages.findIndex(stage => stage['id'] === order['guid']),
        );
        const progress = giftBg.getChildByName('rk_jdt_on')?.getComponent(cc.Sprite);
        if (progress) progress.fillRange = total > 0 ? completed / total : 0;
        const num = giftBg.getChildByName('num');
        if (num) UIUtil.setLabelString(num, `${completed}/${total}`);
    }

    private updateGiftOrderCountdown(orderNode: cc.Node, order: orderData): void {
        const timeNode = orderNode.getChildByName('time');
        if (!timeNode || !cc.isValid(timeNode)) {
            return;
        }
        const labelNode = timeNode.getChildByName('time');
        if (this.gameModel.fiveStarNode === labelNode) {
            this.gameModel.fiveStarNode = undefined;
        }
        const endTime = Number(order['end_time'] || 0);
        const hasDeadline = Number.isFinite(endTime) && endTime > 0;
        setOrderViewportChildActive(timeNode, hasDeadline);
        this.updateFiveStarOrderTimePosition(orderNode);
        if (hasDeadline) {
            UIUtil.setLabelString(labelNode, util.formatTime(this.gameModel.getGiftOrderRemainingSeconds(order), true));
        }
    }

    private updateOrderAvatar(
        orderNode: cc.Node,
        data: orderData,
        silentAvatarAppear: boolean = false,
    ): { loadedCharacterAvatar: boolean; avatarNode?: cc.Node; ready?: Promise<void> } {
        const isGiftOrder = data['type'] === OrderType.Gift;
        this.updateGiftOrderProgress(orderNode, data);
        if (isGiftOrder) {
            this.updateGiftOrderCountdown(orderNode, data);
        } else {
            this.updateFiveStarOrderAvatar(orderNode, data['avatar']);
        }
        const avatarNode = this.getOrderAvatarNode(orderNode);
        if (!avatarNode) return { loadedCharacterAvatar: false };
        const avatar = data['avatar'];
        const avatarRefreshKey = this.getOrderAvatarRefreshKey(data);
        const forceAvatarRefresh = (orderNode as OrderRuntimeNode).__orderAvatarForceRefresh === true;

        avatarNode.targetOff(this);
        if (!this.exitingOrderRewardGuids.has(data['guid'])) {
            (avatarNode as OrderRuntimeNode).__orderAvatarExitingGuid = undefined;
        }
        (avatarNode as OrderRuntimeNode).__orderGuid = data['guid'];
        const avatarButton = avatarNode.getComponent(cc.Button);
        if (avatarButton) {
            avatarButton.interactable = false;
        }
        if (isGiftOrder && avatarButton) {
            avatarButton.interactable = true;
            avatarNode.on('click', this.onOrderDetailClick, this);
        }
        const orderDetailReady =
            !isGiftOrder && this.hasOrderDetail(avatar)
                ? (ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadOrder
                      ? Promise.resolve()
                      : ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadOrderAtlas()
                  )
                      .then(() => {
                          if (
                              !cc.isValid(this.node) ||
                              !cc.isValid(orderNode) ||
                              !cc.isValid(avatarNode) ||
                              this.getOrderNodeGuid(orderNode) !== data['guid'] ||
                              (orderNode as OrderRuntimeNode).__orderAvatarKey !== avatarRefreshKey
                          ) {
                              return;
                          }
                          if (avatarButton) {
                              avatarButton.interactable = true;
                          }
                          avatarNode.on('click', this.onOrderDetailClick, this);
                          avatarNode.name = (
                              avatar === OrderTypeAvatar.Sloth ? OrderTypeAvatar.Wood : avatar
                          ).toString();
                      })
                      .catch(error => {
                          // The order can still be shown; keep its detail button disabled
                          // until a later refresh successfully loads the atlas.
                          console.error('[OrderWork] Order detail atlas load failed:', error);
                      })
                : undefined;

        if (
            !forceAvatarRefresh &&
            (orderNode as OrderRuntimeNode).__orderAvatar === avatar &&
            (orderNode as OrderRuntimeNode).__orderAvatarKey === avatarRefreshKey
        ) {
            const pendingReady = (orderNode as OrderRuntimeNode).__orderAvatarReady;
            if (pendingReady) {
                return { loadedCharacterAvatar: true, avatarNode, ready: pendingReady };
            }
            if (avatarNode.children.length > 0) {
                if ((avatarNode as OrderRuntimeNode).__orderAppearPending) {
                    return { loadedCharacterAvatar: true, avatarNode };
                }
                if ((avatarNode as OrderRuntimeNode).__orderAppearTimelinePlaying) {
                    return { loadedCharacterAvatar: false };
                }
                if ((avatarNode as OrderRuntimeNode).__orderCompleteAvatarAnimationPlaying) {
                    return { loadedCharacterAvatar: false };
                }
                this.ensureOrderAvatarVisible(avatarNode);
                return { loadedCharacterAvatar: false };
            }
        }

        const runtimeOrderNode = orderNode as OrderRuntimeNode;
        runtimeOrderNode.__orderAvatar = avatar;
        runtimeOrderNode.__orderAvatarKey = avatarRefreshKey;
        runtimeOrderNode.__orderAvatarForceRefresh = false;
        const loadToken = (runtimeOrderNode.__orderAvatarLoadToken || 0) + 1;
        runtimeOrderNode.__orderAvatarLoadToken = loadToken;
        (avatarNode as OrderRuntimeNode).__orderAppearLoopLoadToken = undefined;
        avatarNode.name = 'bg';
        avatarNode.destroyAllChildren();
        if (silentAvatarAppear) {
            const runtimeAvatarNode = avatarNode as OrderRuntimeNode;
            runtimeAvatarNode.__orderAppearToken = (runtimeAvatarNode.__orderAppearToken || 0) + 1;
            runtimeAvatarNode.__orderAppearPending = false;
            runtimeAvatarNode.__orderAppearTimelinePlaying = false;
            avatarNode.active = true;
            this.getOrderContentNodes(orderNode).forEach(node => {
                cc.Tween.stopAllByTarget(node);
                node.active = true;
                node.setScale(1);
            });
        } else {
            this.prepareOrderAvatarAppear(orderNode, avatarNode);
        }
        const avatarReady = this.loadOrderAvatarPrefab(this.getOrderAvatarPrefabName(data))
            .then(asset => {
                if (
                    !cc.isValid(this.node) ||
                    !cc.isValid(orderNode) ||
                    !cc.isValid(avatarNode) ||
                    this.getOrderNodeGuid(orderNode) !== data['guid'] ||
                    runtimeOrderNode.__orderAvatar !== avatar ||
                    runtimeOrderNode.__orderAvatarKey !== avatarRefreshKey ||
                    runtimeOrderNode.__orderAvatarLoadToken !== loadToken
                ) {
                    return;
                }
                const FX_juese = asset as cc.Prefab;
                if (!FX_juese) {
                    return;
                }
                const avatarRoot = cc.instantiate(FX_juese);
                avatarNode.addChild(avatarRoot);
                if (isGiftOrder) this.prepareGiftOrderAvatarAnimation(avatarRoot);
                this.resetOrderAvatarAnimationState(avatarRoot);
            })
            .catch(error => {
                console.error('[OrderWork] Order avatar preparation failed:', error);
            });
        let ready: Promise<void>;
        ready = (
            orderDetailReady ? Promise.all([avatarReady, orderDetailReady]).then(() => undefined) : avatarReady
        ).then(() => {
            if (
                cc.isValid(orderNode) &&
                runtimeOrderNode.__orderAvatarLoadToken === loadToken &&
                runtimeOrderNode.__orderAvatarReady === ready
            ) {
                runtimeOrderNode.__orderAvatarReady = undefined;
            }
        });
        runtimeOrderNode.__orderAvatarReady = ready;
        return { loadedCharacterAvatar: true, avatarNode, ready };
    }

    private finishOrderRefresh(data: OrderRefreshFinishOptions) {
        const {
            refreshVersion,
            name,
            contentTop,
            firstRenderPosition,
            newCharacterAvatarNodes,
            silentAvatarAppear = false,
        } = data;
        if (!cc.isValid(this.node) || !cc.isValid(contentTop)) {
            return;
        }

        if (refreshVersion !== this.orderRefreshVersion) {
            if (firstRenderPosition) {
                contentTop.setPosition(firstRenderPosition);
                this.firstOrderRenderPosition = undefined;
            }
            return;
        }

        this.scheduleOrderTaskMapRefresh();

        this.scheduleOnce(() => {
            if (!cc.isValid(this.node) || !cc.isValid(contentTop)) {
                return;
            }
            if (refreshVersion !== this.orderRefreshVersion) {
                return;
            }
            if (firstRenderPosition) {
                contentTop.setPosition(firstRenderPosition);
                this.firstOrderRenderPosition = undefined;
            }
            this.hasRenderedOrderOnce = true;
            this.showOrderScrollAfterFirstRender(contentTop);
            this.refreshOrderContentViewportVisibility();
            if (name === 'chuxian' || newCharacterAvatarNodes.length > 0) {
                this.getChildByUrl('loading').active = false;
            }
            this.refreshCoinRaceEntryFromModel();
            if (name === 'chuxian') {
                this.playCoinRaceEntryCharacterAppear(name);
            }
            if (newCharacterAvatarNodes.length > 0) {
                if (this.shouldDeferOrderAppearAnimation(name)) {
                    this.pendingOrderAppearAnimation = {
                        name,
                        avatarNodes: newCharacterAvatarNodes.slice(),
                        silentAvatarAppear,
                    };
                } else {
                    this.scheduleOnce(() => {
                        if (!cc.isValid(this.node)) {
                            return;
                        }
                        this.playOrderAppearAnimation(name, newCharacterAvatarNodes, silentAvatarAppear);
                    }, 0);
                }
            }
            const onFinished = this.orderRefreshFinishedCallback;
            this.orderRefreshFinishedCallback = undefined;
            if (onFinished) {
                onFinished();
            }
            this.onOrderLoadFinished(name);
            // Only the current, laid-out batch may release the entry transition.
            // Register deferred appearance above before UIOpen can close.
            if (refreshVersion === this.orderRefreshVersion) this.onOrderAppearReady(name);
            this.scheduleRecoverEmptyOrderAvatars();
        }, 0);
    }

    private playOrderCharacterAnimation(name: string, avatarNodes: cc.Node[]) {
        const animName = name || 'loop';
        avatarNodes.forEach((avatarNode: cc.Node) => {
            if (!cc.isValid(avatarNode)) {
                return;
            }
            const node = avatarNode.children?.[0];
            if (!node) {
                return;
            }
            const anim = node.getComponent(cc.Animation);
            if (!anim) {
                return;
            }
            if (GameBoardEffect.isEffectDisabled()) {
                this.resetOrderAvatarAnimationState(node);
                return;
            }
            const token = (avatarNode as OrderRuntimeNode).__orderAppearToken;
            anim.play(animName);
            if (animName !== 'loop') {
                anim.once(
                    'finished',
                    () => {
                        if (!node) {
                            return;
                        }
                        this.scheduleOrderCharacterLoop({ anim, animationNode: node, avatarNode, token: token ?? 0 });
                    },
                    this,
                );
            }
        });
    }

    private playResourceOrderChestOpenAnimation(options: ResourceOrderChestOpenAnimationOptions) {
        const { curNode, onFinished, effectPos, finishWhen } = options;
        if (!curNode || !cc.isValid(curNode)) {
            onFinished();
            return;
        }

        const node = this.getOrderAvatarAnimationRoot(curNode, 'kaibaoxiang') as OrderVisualFinishNode | undefined;
        const anim = node?.getComponent(cc.Animation);
        const finishNode = (node && cc.isValid(node) ? node : curNode) as OrderVisualFinishNode;
        let finished = false;
        let fallbackFinish: (() => void) | undefined;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            finishNode.__orderVisualFinish = undefined;
            if (fallbackFinish) {
                this.unschedule(fallbackFinish);
            }
            anim?.stop();
            GameBoardEffect.stopPooledPrefabAnimation(curNode, this.resourceOrderChestOpenEffectPath);
            if (cc.isValid(this.node)) {
                onFinished();
            }
        };
        finishNode.__orderVisualFinish = finish;

        if (GameBoardEffect.isEffectDisabled()) {
            finish();
            return;
        }

        if (node && cc.isValid(node) && anim?.getAnimationState('kaibaoxiang')) {
            anim.play('kaibaoxiang');
        }

        void GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: curNode,
            prefabPath: this.resourceOrderChestOpenEffectPath,
            fallbackDuration: this.resourceOrderChestOpenDuration,
            onNodeReady: effectNode => {
                if (effectPos) {
                    effectNode.setPosition(effectPos);
                }
            },
            speed: 1,
            canPlay: () => !finished && cc.isValid(curNode),
        });
        if (finishWhen) {
            finishWhen.then(finish, finish);
        } else {
            fallbackFinish = finish;
            this.scheduleOnce(fallbackFinish, this.resourceOrderChestOpenDuration);
        }
    }

    public _jiaoseAnimation(options: JiaoseAnimationOptions) {
        let { name, curNode, refreshName = '', onOrderRefreshed } = options;
        if (!cc.isValid(this.node)) {
            return;
        }

        const refreshOrder = () => {
            this.orderRefreshFinishedCallback = onOrderRefreshed;
            this.loadOrder({ name: refreshName });
        };

        if (!name) {
            name = 'loop';
        }
        if (curNode && cc.isValid(curNode)) {
            const node = curNode.children?.[0];
            if (node) {
                let anim = node.getComponent(cc.Animation);
                anim.play(name);
                anim.once(
                    'finished',
                    () => {
                        if (!cc.isValid(this.node)) {
                            return;
                        }
                        refreshOrder();
                    },
                    this,
                );
            } else {
                refreshOrder();
            }
        } else {
            if (refreshName || onOrderRefreshed) {
                refreshOrder();
                return;
            }
            const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
            if (!orderGroup || !cc.isValid(orderGroup)) {
                return;
            }
            orderGroup.children.forEach((v: cc.Node) => {
                const node = v.getChildByName('Sprite').children[0].children?.[0];
                if (node) {
                    let anim = node.getComponent(cc.Animation);
                    anim.play(name);
                    anim.once(
                        'finished',
                        () => {
                            if (!cc.isValid(this.node) || !cc.isValid(node)) {
                                return;
                            }
                            let loopState = anim.play('loop');
                            loopState.wrapMode = cc.WrapMode.Loop;
                        },
                        this,
                    );
                }
            });
        }
    }

    private onOrderDetailClick(node: { node: cc.Node }) {
        const orderGuid = Number((node.node as OrderRuntimeNode).__orderGuid || 0);
        const order = this.getOrderDataByGuid(orderGuid);
        if (order?.['type'] === OrderType.Gift) {
            this.openGiftOrderDetail(order);
            return;
        }
        this.emitUI(UIControllerName.UIOrderTips, {
            name: Number(node.node.name),
            node: node.node,
            orderGuid,
        });
    }

    //订单倒计时回调
    protected orderTime(data: { deadline: number; remaining: number }) {
        if (!cc.isValid(this.node)) {
            return;
        }

        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data['deadline']];
        if (!timestampIds) {
            return;
        }
        const orderTimerId = this.gameModel.playerManager.getItemTimerId(Items.Order);
        timestampIds.slice().forEach((element: string) => {
            if (element === orderTimerId) {
                const time = Math.ceil(data['remaining']);
                if (time === 0) {
                    this.gameModel.setOrderTime(0);
                    this.orderShow();
                }
            }
        });
    }

    private getOrderNeedItemIds() {
        return this.gameModel.getOrderNeedItemIds();
    }

    private showTaskOkNode(taskNode: cc.Node) {
        if (!taskNode || !cc.isValid(taskNode)) {
            return;
        }
        const widget = taskNode.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }
        cc.Tween.stopAllByTarget(taskNode);
        taskNode.stopAllActions();
        taskNode.setPosition(OrderWork.TaskOkDefaultPos);
        taskNode.setScale(1, 1);
        taskNode.angle = 0;
        if (!taskNode.active) taskNode.active = true;
        this.setNodeTreeOpacity(taskNode, 255);
    }

    private setNodeTreeOpacity(node: cc.Node | undefined, opacity: number) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        if (node.opacity !== opacity) node.opacity = opacity;
        node.children.forEach(child => {
            this.setNodeTreeOpacity(child, opacity);
        });
    }

    private getCompletedOrderItemIds() {
        const itemIds = new Set<number>();
        const unresolved = new Set<number>(this.gameModel.TaskReward.filter(gitemid => !!gitemid));
        if (!unresolved.size) return itemIds;
        this.gameModel.board.forEach(row => {
            row?.forEach(cell => {
                const gitemid = Number(cell?.gitemid || 0);
                if (!unresolved.has(gitemid)) return;
                unresolved.delete(gitemid);
                if (cell.item) itemIds.add(Number(cell.item));
            });
        });
        this.gameModel.maps.forEach(item => {
            const gitemid = Number(item?.['gitemid'] || 0);
            if (!unresolved.has(gitemid) || !item['id']) return;
            unresolved.delete(gitemid);
            itemIds.add(Number(item['id']));
        });
        this.gameModel.storeData.forEach(item => {
            const gitemid = Number(item?.['gitemid'] || 0);
            if (!unresolved.has(gitemid)) return;
            unresolved.delete(gitemid);
            if (item['id']) itemIds.add(Number(item['id']));
        });
        return itemIds;
    }

    private refreshTaskMapCell(data: RefreshTaskMapCellOptions) {
        const { x, y, orderNeedItemIds, completedOrderItemIds, allowPendingMoveTaskBg = false } = data;
        const cell = this.gameModel.board[y]?.[x];
        const available =
            !!cell &&
            cell.mask === 0 &&
            (cell.type === ChessType.Common || cell.type === ChessType.luck || cell.type === ChessType.superLuck) &&
            !this.touchMove?.hasPendingBuildTransitionAt(x, y) &&
            !this.touchMove?.isConcurrentMoveFormalCellHidden(x, y) &&
            !this.isGitemidPendingOrderConsume(cell.gitemid);
        const pendingMove = available && this.gameModel.isPendingMoveBoardCell(x, y);
        const taskNode = this.getBoardTopCellChild(y, x, 'taskOK');
        const taskBgNode = this.getBoardBottomCellChild(y, x, 'taskBg');
        if (taskNode && cc.isValid(taskNode, true) && !this.touchMove?.isMergeTaskOkTransitionActiveAt(x, y)) {
            const visible = available && !pendingMove && orderNeedItemIds.has(cell.item);
            if (!visible) {
                if (taskNode.active) taskNode.active = false;
            } else {
                const position = OrderWork.TaskOkDefaultPos;
                if (
                    !taskNode.active ||
                    taskNode.opacity !== 255 ||
                    taskNode.x !== position.x ||
                    taskNode.y !== position.y ||
                    taskNode.scaleX !== 1 ||
                    taskNode.scaleY !== 1 ||
                    taskNode.angle !== 0 ||
                    taskNode.getComponent(cc.Widget)?.enabled
                ) {
                    this.showTaskOkNode(taskNode);
                } else {
                    this.setNodeTreeOpacity(taskNode, 255);
                }
            }
        }
        if (taskBgNode && cc.isValid(taskBgNode, true) && !this.touchMove?.isMergeTaskBgTransitionActiveAt(x, y)) {
            const visible =
                available && (allowPendingMoveTaskBg || !pendingMove) && completedOrderItemIds.has(cell.item);
            if (taskBgNode.active !== visible) taskBgNode.active = visible;
            if (visible) this.setNodeTreeOpacity(taskBgNode, 255);
        }
    }

    protected refreshTaskMapByCoords(coords: { x: number; y: number }[], orderState?: TaskMapItemState) {
        if (!cc.isValid(this.node) || !Array.isArray(coords) || coords.length <= 0) {
            return;
        }

        const { orderNeedItemIds, completedOrderItemIds } = orderState || {
            orderNeedItemIds: this.getOrderNeedItemIds(),
            completedOrderItemIds: this.getCompletedOrderItemIds(),
        };
        const refreshedKeys = new Set<string>();
        coords.forEach(coord => {
            const x = Number(coord?.x);
            const y = Number(coord?.y);
            const key = `${y}-${x}`;
            if (
                !Number.isInteger(x) ||
                !Number.isInteger(y) ||
                !this.gameModel.board[y]?.[x] ||
                refreshedKeys.has(key)
            ) {
                return;
            }
            refreshedKeys.add(key);

            if (!orderState) {
                if (!this.taskMapChangedCoords) this.taskMapChangedCoords = new Map();
                this.taskMapChangedCoords.set(key, { x, y });
            }

            this.refreshTaskMapCell({
                x,
                y,
                orderNeedItemIds,
                completedOrderItemIds,
                allowPendingMoveTaskBg: !!orderState,
            });
        });
    }

    private refreshOrderTaskMap(coords: { x: number; y: number }[]) {
        const previous = this.taskMapItemState;
        if (!previous) {
            this.changeTaskMap();
            return;
        }
        const state: TaskMapItemState = {
            orderNeedItemIds: new Set(this.getOrderNeedItemIds()),
            completedOrderItemIds: this.getCompletedOrderItemIds(),
        };
        const changedItemIds = new Set<number>();
        const collectChanges = (before: Set<number>, after: Set<number>) => {
            before.forEach(id => {
                if (!after.has(id)) changedItemIds.add(id);
            });
            after.forEach(id => {
                if (!before.has(id)) changedItemIds.add(id);
            });
        };
        collectChanges(previous.orderNeedItemIds, state.orderNeedItemIds);
        collectChanges(previous.completedOrderItemIds, state.completedOrderItemIds);
        this.taskMapChangedCoords?.forEach(coord => coords.push(coord));
        if (changedItemIds.size > 0) {
            this.gameModel.board.forEach((row, y) => {
                row?.forEach((cell, x) => {
                    if (cell && changedItemIds.has(cell.item)) coords.push({ x, y });
                });
            });
        }
        this.refreshTaskMapByCoords(coords, state);
        this.refreshWarehouseTaskState();
        this.taskMapItemState = state;
        this.taskMapChangedCoords = undefined;
    }

    /**
     * 根据当前订单所需棋子 id 刷新棋盘上的任务标记（taskOK）。
     * TaskReward 只在订单整单满足时写入，用来显示 bottom/taskBg 或标记仓库 choose。
     */
    changeTaskMap() {
        this.clearTaskMapRefresh();
        if (!cc.isValid(this.node)) {
            return;
        }

        const _thisNode = this.getChildByUrl('Root/Board/top');
        const _thisNodeBg = this.getChildByUrl('Root/Board/bottom');
        if (
            !_thisNode ||
            !_thisNodeBg ||
            !cc.isValid(_thisNode) ||
            !cc.isValid(_thisNodeBg) ||
            _thisNode.children.length === 0 ||
            _thisNodeBg.children.length === 0
        ) {
            return;
        }
        const orderNeedItemIds = this.getOrderNeedItemIds();
        const completedOrderItemIds = this.getCompletedOrderItemIds();
        this.gameModel.board.forEach((row, y) => {
            row?.forEach((_cell, x) =>
                this.refreshTaskMapCell({
                    x,
                    y,
                    orderNeedItemIds,
                    completedOrderItemIds,
                    allowPendingMoveTaskBg: true,
                }),
            );
        });
        this.refreshWarehouseTaskState();
        this.taskMapItemState = { orderNeedItemIds: new Set(orderNeedItemIds), completedOrderItemIds };
        this.taskMapChangedCoords = undefined;
    }

    private refreshWarehouseTaskState() {
        const wareHouse = this.gameModel.storeData;
        const taskGitemids = new Set<number>(this.gameModel.TaskReward);
        const warehouseItemIds = new Set<number>();
        wareHouse.forEach(item => {
            if (item['id'] && taskGitemids.has(Number(item['gitemid']))) warehouseItemIds.add(item['id']);
        });
        wareHouse.forEach(item => {
            const chosen = warehouseItemIds.has(item['id']);
            if (item['choose'] !== chosen) item['choose'] = chosen;
        });
    }

    private parseOrderConsumeGitemids(gitemidCsv: string) {
        const gitemids: number[] = [];
        const added = new Set<number>();
        if (!gitemidCsv) {
            return gitemids;
        }

        gitemidCsv.split(',').forEach((value: string) => {
            const gitemid = Number(value);
            if (!gitemid || added.has(gitemid)) {
                return;
            }
            added.add(gitemid);
            gitemids.push(gitemid);
        });
        return gitemids;
    }

    private hasPendingOrderConsumeGitemids(gitemids: number[]) {
        return gitemids.some(gitemid => this.pendingOrderConsumeGitemids.has(gitemid));
    }

    private rebuildPendingOrderConsumeGitemids() {
        this.pendingOrderConsumeGitemids.clear();
        this.pendingOrderConsumeGitemidsByOrderGuid.forEach(gitemids => {
            gitemids.forEach(gitemid => this.pendingOrderConsumeGitemids.add(gitemid));
        });
    }

    private clearPendingOrderConsumeGitemids(orderGuid: number) {
        this.pendingOrderConsumeGitemidsByOrderGuid.delete(orderGuid);
        this.rebuildPendingOrderConsumeGitemids();
    }

    private reservePendingOrderConsumeGitemids(orderGuid: number, gitemids: number[]) {
        this.clearPendingOrderConsumeGitemids(orderGuid);
        if (gitemids.length <= 0) {
            return;
        }

        this.pendingOrderConsumeGitemidsByOrderGuid.set(orderGuid, gitemids);
        this.rebuildPendingOrderConsumeGitemids();
    }

    private collectOrderConsumeData(gitemidCsv: string) {
        const consumeDeletes: PieceJsonPos[] = [];
        const storeGitemids: number[] = [];
        if (!gitemidCsv) {
            return { consumeDeletes, storeGitemids };
        }

        const board = this.gameModel.getBoard();
        gitemidCsv.split(',').forEach((v: string) => {
            const gitemid = Number(v);
            if (!gitemid) {
                return;
            }

            const boardCell = this.findBoardCellByGitemid(gitemid);
            if (!boardCell) {
                storeGitemids.push(gitemid);
                return;
            }

            const x = boardCell.x;
            const y = boardCell.y;
            const newNode = boardCell.cell;
            if (!newNode || !board[y]?.[x]) {
                return;
            }

            consumeDeletes.push({
                y,
                x,
                item: 0,
                mask: newNode.mask,
                guid: newNode.guid,
                gitemid: 0,
                end_time: 0,
                state: 0,
                num: 0,
                type: 0,
            });
        });

        return { consumeDeletes, storeGitemids };
    }

    private getOrderRewardDestList(consumeDeletes: PieceJsonPos[], orderGuid: number) {
        const board = this.gameModel.getBoard().map(row => row.map(cell => ({ ...cell })));
        consumeDeletes.forEach(v => {
            if (!board[v.y]?.[v.x]) {
                return;
            }
            board[v.y][v.x] = {
                ...board[v.y][v.x],
                item: 0,
                gitemid: 0,
                end_time: 0,
                state: 0,
                num: 0,
                type: 0,
            };
        });

        const findItem = GameUtil.findNearestEmpty({
            startX: 0,
            startY: 0,
            board,
            num: 63,
            skipEmptyPos: (x, y, currentBoard) =>
                this.isAutoGeneratorReservedEmptyPos({
                    x,
                    y,
                    board: currentBoard,
                    exceptOrderGuid: orderGuid,
                }),
        });
        const dest: number[] = [];
        if (!findItem) {
            return dest;
        }

        if (Array.isArray(findItem)) {
            findItem.forEach(v => {
                this.gameModel.TbBoardData.forEach((vv, i) => {
                    if (vv.pos === `${v.y}-${v.x}`) {
                        dest.push(i);
                    }
                });
            });
        } else {
            this.gameModel.TbBoardData.forEach((vv, i) => {
                if (vv.pos === `${findItem.y}-${findItem.x}`) {
                    dest.push(i);
                }
            });
        }

        return dest;
    }

    private applyOrderConsume(consumeDeletes: PieceJsonPos[], storeGitemids: number[]) {
        if (storeGitemids.length > 0) {
            const storeGitemidMap = new Set<number>(storeGitemids);
            const newH = this.gameModel.storeData.filter((vv: mapData) => !storeGitemidMap.has(Number(vv['gitemid'])));
            this.gameModel.setStoreData(newH);
        }

        if (consumeDeletes.length <= 0) {
            return;
        }

        this.touchMove?.cancelDragForBoardCells(consumeDeletes);
        this.removeOrderConsumeMaps(consumeDeletes);
        this.gameChange({ data: consumeDeletes, cate: PieceActionType.Del, auto: true, skipAutoGeneratorCheck: true });
        const currPos = this.gameModel.getCurrGamePos();
        if (consumeDeletes.some(v => currPos[0] === v.x && currPos[1] === v.y)) {
            this.emitUI(UIEventName.UIGame_revokeSelect, false);
            this.setBottomDetail();
        }
    }

    private commitOrderConsumeAfterAccepted(data: successResponse, context: OrderRewardContext) {
        if (context.consumeApplied) {
            return;
        }
        context.consumeApplied = true;
        this.gameModel.completeOrderData(context.orderInfo);

        this.applyOrderConsume(context.consumeDeletes, context.storeGitemids);
        this.clearOrderConsumeBoardVisuals(context.orderGuid);
        this.clearPendingOrderConsumeGitemids(context.orderGuid);

        const rewardCells = this.getShowMapCreateEntries(data['show_maps']).map(entry => ({ x: entry.x, y: entry.y }));
        this.gameModel.reservePendingOrderBoardCells(context.orderGuid, rewardCells);
    }

    private removeOrderConsumeMaps(consumeDeletes: PieceJsonPos[]) {
        if (consumeDeletes.length <= 0) {
            return;
        }

        const consumeGuidMap = new Set<number>();
        consumeDeletes.forEach(item => {
            const guid = Number(item?.guid || 0);
            if (guid > 0) {
                consumeGuidMap.add(guid);
            }
        });
        if (consumeGuidMap.size <= 0) {
            return;
        }

        const nextMaps = (this.gameModel.maps || []).filter(
            (item: mapData) => !consumeGuidMap.has(Number(item?.['guid'] || 0)),
        );
        this.gameModel.setMaps(nextMaps);
    }

    /**
     * 点击订单领取按钮：
     * - 订单节点 name 格式：`${orderGuid}-${fromWarehouse}-${gitemidCsv}`
     * - 若来自仓库（fromWarehouse=1），会弹二次确认；否则直接领取
     */
    private onOrderRewardClick(node?: { node: cc.Node }) {
        const currentTime = Date.now();
        const clickInterval = currentTime - this.lastOrderRewardClickTime;
        if (clickInterval < OrderWork.OrderRewardClickIntervalMs) {
            return;
        }
        this.lastOrderRewardClickTime = currentTime;
        this.getComponent(GameWork)?.resetIdleHint();
        let curNode;
        if (!node) {
            curNode = this.rewardNode;
        } else {
            curNode = node.node;
        }
        if (!curNode) return;
        if (!this.isBoardReadyForOrderReward()) {
            return;
        }
        this.gameModel.jiaoseAnimNode = curNode.parent.getChildByName('Sprite').children[0];
        const guid = curNode.parent.name.split('-')[0];
        const order = this.getOrderDataByGuid(Number(guid));
        if (!order || this.gameModel.isGiftOrderExpired(order)) {
            this.refreshGiftOrderCountdowns();
            return;
        }
        const type = curNode.parent.name.split('-')[1]; //0代表地图 1代表仓库
        const gitemid = curNode.parent.name.split('-')?.[2]; //道具ID
        const items = curNode.parent.name.split('-')?.[3]; //道具ID
        if (type === '1' && items) {
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                callBack: UIEventName.UIGame_goOrderReward,
                argument: `${guid}-${gitemid}-${items}`,
            });
        } else {
            this.goOrderReward(`${guid}-${gitemid}`);
        }
    }

    /**
     * 领取订单奖励
     * @param id `${orderGuid}-${gitemidCsv}`（gitemidCsv 可能是 "1,2,3"）
     *
     * 逻辑：消耗棋子飞行和后端结算并行，二者完成后立即释放未被奖励棋子占用的格子。
     */
    protected goOrderReward(id: string, skipFly: boolean = false) {
        const idArr = id.split('-');
        const orderGuid = Number(idArr[0]);
        const orderInfo = this.getOrderDataByGuid(orderGuid);
        if (!orderInfo || this.gameModel.isGiftOrderExpired(orderInfo)) {
            this.clearLineOrderRewardState();
            this.refreshGiftOrderCountdowns();
            return;
        }
        const consumeGitemids = idArr[1] || '';
        const consumeGitemidList = this.parseOrderConsumeGitemids(consumeGitemids);
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        let flyPromise: Promise<void> = Promise.resolve();

        if (!this.isBoardReadyForOrderReward()) {
            this.clearLineOrderRewardState();
            return;
        }
        const bakingScore = (orderInfo['show_reward'] || []).reduce(
            (sum, reward) => (reward['id'] === Items.BakingScore ? sum + reward['num'] : sum),
            0,
        );
        const bakingWorldPos =
            bakingScore > 0
                ? this.getNodeCenterWorldPosition(
                      this.getOrderLeftRewardFlySourceNode(orderGuid, Items.BakingScore)?.getChildByName('icon'),
                  )
                : undefined;
        const fireRewardWorldPos = this.getOrderFireRewardWorldPosition(orderGuid);
        const rewardWorldPos =
            this.getMenuRewardFlySourceWorldPosition(orderGuid) || this.getOrderRewardWorldPosition(orderGuid);
        const driftRewardWorldPos = this.getNodeCenterWorldPosition(
            this.getOrderLeftRewardFlySourceNode(orderGuid, Items.DriftScore),
        );

        if (!skipFly) {
            this.refreshLineOrderRewardState(orderGuid, orderNode?.getChildByName('button'));
            if (
                this.pendingOrderRewardGuids.has(orderGuid) ||
                (orderNode && (orderNode as OrderRuntimeNode).__orderRewardFlying === true)
            ) {
                return;
            }
            if (this.hasPendingOrderConsumeGitemids(consumeGitemidList)) {
                this.loadOrder({ refreshPendingMatches: true });
                return;
            }
            if (!this.areOrderConsumeBoardNodesReady(consumeGitemidList)) {
                this.loadOrder({ refreshPendingMatches: true });
                return;
            }
        }

        this.lockOrderRewardBoard(orderGuid);
        if (!skipFly) {
            this.beginOrderRewardBatch(orderGuid, orderNode?.getChildByName('button'));
            this.hideOrderRewardButtonForPending(orderGuid, orderNode);
            this.reservePendingOrderConsumeGitemids(orderGuid, consumeGitemidList);
            this.reserveOrderRewardConsumeCells(orderGuid, consumeGitemidList);
            flyPromise = this.playOrderConsumeFlyAnimation(orderGuid, consumeGitemids);
            this.loadOrder({ refreshPendingMatches: true });
        }

        this.gameModel.overOder = orderGuid;
        const consumeData = this.collectOrderConsumeData(consumeGitemids);
        if (skipFly) {
            this.beginOrderRewardBatch(orderGuid, orderNode?.getChildByName('button'));
        }
        const context: OrderRewardContext = {
            orderGuid,
            consumeDeletes: consumeData.consumeDeletes,
            storeGitemids: consumeData.storeGitemids,
            orderInfo,
            fireRewardWorldPos,
            avatarNode: orderNode && cc.isValid(orderNode) ? this.getOrderAvatarNode(orderNode) : undefined,
            rewardWorldPos,
        };
        const requestGeneration = this.orderRewardRequestGeneration;
        let settled = false;
        const dest = this.getOrderRewardDestList(context.consumeDeletes, orderGuid);
        this.reserveOrderRewardDestCells(orderGuid, dest);
        if (!this.isLineOrder(orderInfo)) {
            this.scheduleEmptyOrderRecovery();
        }
        const releaseBoardRequest = LegacyApiAdapter.getInstance().beginBoardRequest();
        const releaseGiftOrderCountdown = this.gameModel.beginGiftOrderSubmission(orderInfo);
        const finishBoardRequest = () => {
            this.pendingOrderBoardRequests.delete(finishBoardRequest);
            releaseGiftOrderCountdown();
            releaseBoardRequest();
        };
        this.pendingOrderBoardRequests.add(finishBoardRequest);
        const finishBakingScore =
            bakingScore > 0
                ? DataManager.getInstance()
                      .getModel<BakingContestDataModel>(ModelName.BakingContestData)
                      ?.beginBoardScoreSource()
                : undefined;
        HttpManager.Instance.request<successResponse, { id: number; chess: string; dests: string; fps: number }>(
            {
                msgId: NetRequestCode.menureward,
                waitHttpCommonPush: true,
                param: {
                    'id': orderGuid,
                    'chess': consumeGitemids,
                    'dests': dest.toString(),
                    'fps': FPSRuntime.getRewardFps('/task/menureward'),
                },
            },
            response => {
                if (settled) return;
                if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                    finishBakingScore?.(false);
                    finishBoardRequest();
                    return;
                }
                settled = true;
                finishBakingScore?.(true);
                // 先让同一推送的所有监听结束，订单序号和增量落地后再消耗旧订单。
                Promise.resolve()
                    .then(() => {
                        if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                            return;
                        }
                        this.acceptGiftOrderReward(orderInfo);
                        releaseGiftOrderCountdown();
                        this.clearGuide9BoardPieceLock();
                        this.commitOrderConsumeAfterAccepted(response, context);
                        this.unlockOrderRewardBoard(orderGuid);
                        return flyPromise.then(() => {
                            if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                                return;
                            }
                            this._onMenurewardSuccess({ data: response, context });
                            this.queueDriftScoreFlight({ response, kind: 'order', worldPos: driftRewardWorldPos });
                            if (bakingScore > 0) this.playBakingScoreFlight(bakingScore, bakingWorldPos, 'order');
                            return Promise.all([
                                context.ordinaryPieceReward?.completion,
                                context.firePieceReward?.completion,
                            ]).then(() => undefined);
                        });
                    })
                    .catch((error: unknown) => {
                        if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                            return;
                        }
                        ErrorMessage.reportBoardError(error, { scene: 'UIGame', operation: 'menureward', orderGuid });
                        try {
                            this.unlockOrderRewardBoard(orderGuid);
                            this.unlockOrderRewardCells(orderGuid);
                            this.clearOrderConsumeBoardVisuals(orderGuid);
                            this.clearPendingOrderConsumeGitemids(orderGuid);
                            this.clearOrderRewardButtonPending(orderGuid);
                            if (this.gameModel.overOder === orderGuid) {
                                this.gameModel.overOder = 0;
                            }
                            this.cancelOrderRewardBatch(orderGuid);
                        } catch (cleanupError: unknown) {
                            ErrorMessage.reportBoardError(cleanupError, {
                                scene: 'UIGame',
                                operation: 'menureward',
                                orderGuid,
                            });
                        }
                        // 服务端已经结算成功，只补查最新订单，不重复领奖或恢复已消耗棋子。
                        void this.orderShow('chuxian');
                    })
                    .then(finishBoardRequest, finishBoardRequest);
            },
            response => {
                if (settled) return;
                if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                    finishBakingScore?.(false);
                    finishBoardRequest();
                    return;
                }
                settled = true;
                finishBakingScore?.(false);
                releaseGiftOrderCountdown();
                ErrorMessage.reportBoardError(response, {
                    scene: 'UIGame',
                    operation: 'menureward',
                    orderGuid,
                });
                this.clearGuide9BoardPieceLock();
                void flyPromise
                    .then(() => {
                        if (requestGeneration !== this.orderRewardRequestGeneration || !cc.isValid(this.node)) {
                            return;
                        }
                        this.unlockOrderRewardCells(orderGuid);
                        this.restoreOrderConsumeBoardVisuals(orderGuid);
                        this.clearPendingOrderConsumeGitemids(orderGuid);
                        this.clearOrderRewardButtonPending(orderGuid);
                        this.cancelOrderRewardBatch(orderGuid);
                        this.unlockOrderRewardBoard(orderGuid);
                        const orderNode = this.getOrderNodeByGuid(orderGuid);
                        if (orderNode && cc.isValid(orderNode)) {
                            (orderNode as OrderRuntimeNode).__orderRewardFlying = false;
                            this.showOrderRewardButton(orderNode);
                        }
                        if (this.gameModel.overOder === orderGuid) {
                            this.gameModel.overOder = 0;
                        }
                        this.emitUI(UIEventName.UIGame_orderRewardFailed, { orderGuid });
                        this.loadOrder({ refreshPendingMatches: true });
                        this.scheduleChangeTaskMap();
                        this._httpFailed(response);
                    })
                    .then(finishBoardRequest, error => {
                        finishBoardRequest();
                        ErrorMessage.reportBoardError(error, { scene: 'UIGame', operation: 'menureward', orderGuid });
                        this._httpFailed(response);
                    });
            },
        );
    }

    protected cancelOrderPresentationForRecovery(): void {
        this.orderRewardRequestGeneration++;
        this.finishPendingOrderBoardRequests();
    }

    private finishPendingOrderBoardRequests(): void {
        Array.from(this.pendingOrderBoardRequests).forEach(finish => finish());
    }

    private clearGuide9BoardPieceLock() {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (parseInt(String(guideModel.getGuideValue()), 10) === 9) {
            guideModel.clearGuideBoardPieceLock();
        }
    }

    private tryAdvanceGuide9AfterOrderDataApplied() {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        if (guide === 9) {
            guideModel.advanceGuideLocally(String(guide + 1));
        }
    }

    private tryCompleteOrderGuideAfterReward(orderGuid?: number) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = parseInt(String(guideModel.getGuideValue()), 10) || 0;

        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuide().get(guide);
        if (
            guide >= 12 &&
            Number(guideData?.cate || 0) === 2 &&
            Number(guideData?.value || 0) === Number(orderGuid || 0)
        ) {
            if (guide === 12 || guide === 19) {
                guideModel.advanceGuideLocally(String(guide + 1));
                return;
            }
            guideModel.netGuild(guide.toString());
        }
    }

    protected playBakingScoreFlight(score: number, worldPos: cc.Vec2 | undefined, kind: 'order' | 'board'): void {
        if (
            !worldPos ||
            score <= 0 ||
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            GameBoardEffect.isEffectDisabled()
        )
            return;
        const entry = this.getChildByUrl('orderScroll/view/content/bakingEntryPk');
        if (!entry || !this.getOrderContentEntryActive(entry) || !this.orderPrefab) return;
        const spriteFrame = this.getOrderLeftRewardNode(this.orderPrefab, Items.BakingScore)
            ?.getChildByName('icon')
            ?.getComponent(cc.Sprite)?.spriteFrame;
        if (!spriteFrame) return;
        const model = DataManager.getInstance().getModel<BakingContestDataModel>(ModelName.BakingContestData);
        const season = model?.season;
        const matchId = model?.presentationTarget?.matchId;
        const current = (): boolean => !!model && !!matchId && cc.isValid(this.node, true) && this.node.activeInHierarchy &&
            cc.isValid(entry, true) && entry.activeInHierarchy && this.getOrderContentEntryActive(entry) &&
            model.season === season && model.presentationTarget?.matchId === matchId && model.isOpen() && !model.hasEnded &&
            DataManager.getInstance().getModel<BakingContestDataModel>(ModelName.BakingContestData) === model;
        let arrived = false;
        this.playActivityScoreFlight({ score, worldPos, kind, spriteFrame, destNode: entry,
            onArrived: (): void => {
                if (arrived) return;
                arrived = true;
                if (!current()) return;
                const now = Date.now();
                if (now - this.lastBakingCollectSoundAt < 380) return;
                this.lastBakingCollectSoundAt = now;
                const manager = SoundManager.Instance;
                void manager?.PlaySound(SoundID.bakingNibble).then((id: number): void => {
                    if (id >= 0 && !current()) manager.StopEffect(id);
                }).catch((error: unknown): void => {
                    if (current()) console.error('[BakingContest] 积分到达音效加载失败', error);
                });
            },
        });
    }

    private getOrderLeftRewardIconSpriteFrame(orderGuid: number, itemId: number) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const rewardNode = orderNode ? this.getOrderLeftRewardNode(orderNode, itemId) : undefined;
        const iconNode = rewardNode?.getChildByName('icon');
        const spriteFrame = iconNode?.getComponent(cc.Sprite)?.spriteFrame;
        if (!iconNode || !cc.isValid(iconNode) || !spriteFrame) {
            return undefined;
        }

        return spriteFrame;
    }

    private getOrderLeftRewardFlySourceNode(orderGuid: number, itemId: number) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const rewardNode = orderNode ? this.getOrderLeftRewardNode(orderNode, itemId) : undefined;
        if (!rewardNode || !cc.isValid(rewardNode)) {
            return undefined;
        }
        return rewardNode;
    }

    private playOrderRewardMoreIconsFromNode(options: OrderRewardMoreIconsFromNodeOptions) {
        const { sourceNode, effects, onFinished, onCreated } = options;
        if (!sourceNode || !cc.isValid(sourceNode)) {
            onFinished();
            return;
        }

        const effectList = effects
            .filter(
                effect =>
                    effect.destNode &&
                    cc.isValid(effect.destNode) &&
                    effect.num > 0 &&
                    (!!effect.path || !!effect.copyNode),
            )
            .map(effect => ({
                destNode: effect.destNode,
                EffectPath: effect.path,
                copyNode: effect.copyNode,
                num: Math.min(effect.num, this.gameModel.gameMoreIconMaxNum),
                onArrived: effect.onArrived,
            }));
        if (effectList.length <= 0) {
            onFinished();
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            effects: effectList,
            onCreated,
            onFinished,
        });
    }

    private playOrderRewardMoreIcons(options: OrderRewardMoreIconsOptions) {
        const { orderGuid, effects, onFinished, onCreated } = options;
        this.playOrderRewardMoreIconsFromNode({
            sourceNode: this.getOrderNodeByGuid(orderGuid),
            effects,
            onFinished,
            onCreated,
        });
    }

    private playOrderShovelRewardFlight(
        data: successResponse,
        orderGuid: number,
        orderInfo?: orderData,
    ): Promise<void> | undefined {
        // 部分领奖回包省略活动道具，沿用本次提交的订单展示数量。
        const rewards = data['show']?.some(reward => reward['id'] === Items.Shovel)
            ? data['show']
            : orderInfo?.['show_reward'];
        const num = (rewards ?? []).reduce(
            (sum, reward) => (reward['id'] === Items.Shovel ? sum + reward['num'] : sum),
            0,
        );
        if (num <= 0) return;
        const entry = this.getChildByUrl('orderScroll/view/content/mwqp');
        if (!this.getOrderContentEntryActive(entry)) return;
        return new Promise<void>(resolve =>
            this.playOrderLeftRewardGameIcon({
                orderGuid,
                itemId: Items.Shovel,
                num,
                destNode: entry.getChildByName('bj_icon_b1'),
                onFinished: resolve,
            }),
        );
    }

    private playOrderLeftRewardGameIcon(data: OrderLeftRewardGameIconOptions) {
        const { orderGuid, itemId, num, destNode, onFinished } = data;
        const sourceNode = this.getOrderLeftRewardFlySourceNode(orderGuid, itemId);
        const spriteFrame = this.getOrderLeftRewardIconSpriteFrame(orderGuid, itemId);
        if (!sourceNode || !destNode || !cc.isValid(destNode) || !spriteFrame || num <= 0) {
            onFinished();
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonGameIcon, {
            text: num.toString(),
            node: sourceNode,
            destNode,
            spriteFrame,
            holdDuration: this.orderLeftRewardGameIconHoldDuration,
            flightDuration: this.smileRewardFlyDuration,
            flightArcHeight: this.orderBagRewardFlightArcHeight,
            flightPeakScaleMultiplier: this.orderBagRewardFlightPeakScale,
            onArrived: () => this.playOrderLeftRewardTargetScale(destNode),
            onFinished,
        });
    }

    private playOrderLeftRewardTargetScale(targetNode: cc.Node | undefined) {
        if (!targetNode || !cc.isValid(targetNode, true) || GameBoardEffect.isEffectDisabled()) {
            return;
        }

        const scaleNode = targetNode as OrderLeftRewardScaleNode;
        const baseScale = scaleNode.__orderLeftRewardBaseScale || cc.v2(targetNode.scaleX, targetNode.scaleY);
        scaleNode.__orderLeftRewardBaseScale = baseScale;
        scaleNode.__orderLeftRewardScaleTween?.stop();
        targetNode.setScale(baseScale.x, baseScale.y);

        const tween = cc
            .tween(targetNode)
            .to(0.1, { scaleX: baseScale.x * 0.83, scaleY: baseScale.y * 0.85 }, { easing: 'quadIn' })
            .to(0.2, { scaleX: baseScale.x * 1.15, scaleY: baseScale.y * 1.2 }, { easing: 'backOut' })
            .to(0.2, { scaleX: baseScale.x, scaleY: baseScale.y * 1.05 }, { easing: 'sineOut' })
            .to(0.15, { scaleX: baseScale.x * 1.05, scaleY: baseScale.y * 1.08 }, { easing: 'sineOut' })
            .to(0.2, { scaleX: baseScale.x, scaleY: baseScale.y }, { easing: 'quadIn' })
            .call(() => {
                if (!cc.isValid(targetNode)) {
                    return;
                }
                targetNode.setScale(baseScale.x, baseScale.y);
                if (scaleNode.__orderLeftRewardScaleTween === tween) {
                    scaleNode.__orderLeftRewardScaleTween = undefined;
                }
            });
        scaleNode.__orderLeftRewardScaleTween = tween;
        tween.start();
    }

    private isCardPackReward(reward?: itemsData) {
        const itemId = Number(reward?.['id'] || 0);
        const num = Number(reward?.['num'] || 0);
        if (!itemId || num <= 0) {
            return false;
        }

        const tbItem = this.gameModel.TbItem.get(itemId) || this.gameModel.jsonService.getItemData(itemId);
        return Number(tbItem?.cate || 0) === ItemCate.Card;
    }

    private getOrderCardPackReward(data: successResponse, orderGuid: number, orderInfo?: orderData) {
        const showData = data['show'];
        const showList = Array.isArray(showData) ? showData : showData ? [showData] : [];
        const showCardReward = showList.find((reward: itemsData) => this.isCardPackReward(reward));
        if (showCardReward) {
            return showCardReward;
        }

        const orderData = orderInfo || this.gameModel.orderData.find(v => v['guid'] === orderGuid);
        return (orderData?.['show_reward'] || []).find((reward: itemsData) => this.isCardPackReward(reward));
    }

    private getOrderCardRewardIconNode(orderGuid: number) {
        const orderNode = this.getOrderNodeByGuid(orderGuid);
        const rewardCard = orderNode?.getChildByName('rewardCard');
        const icon = rewardCard?.getChildByName('icon');
        if (!rewardCard || !icon || !cc.isValid(rewardCard) || !cc.isValid(icon)) {
            return undefined;
        }
        return icon;
    }

    private getOrderCardRewardTargetNode() {
        return this.getChildByUrl('orderScroll/view/content/leftGroup/Bag');
    }

    private getOrderBagRewardFlightSegmentDurations(startLength: number, endLength: number) {
        return {
            startDuration:
                this.orderBagRewardFlightStartSpeed > 0 ? startLength / this.orderBagRewardFlightStartSpeed : 0,
            endDuration: this.orderBagRewardFlightSpeed > 0 ? endLength / this.orderBagRewardFlightSpeed : 0,
        };
    }

    private playCardPackRewardFlyAnimation(orderGuid: number) {
        return new Promise<void>(resolve => {
            if (GameBoardEffect.isEffectDisabled()) {
                resolve();
                return;
            }
            const sourceIcon = this.getOrderCardRewardIconNode(orderGuid);
            const destNode = this.getOrderCardRewardTargetNode();
            const flyLayer = this.node;
            const startWorldPos = this.getNodeWorldPosition(sourceIcon);
            const endWorldPos = this.getNodeWorldPosition(destNode);
            if (
                !sourceIcon ||
                !destNode ||
                !flyLayer ||
                !cc.isValid(sourceIcon) ||
                !cc.isValid(destNode) ||
                !cc.isValid(flyLayer) ||
                !startWorldPos ||
                !endWorldPos
            ) {
                resolve();
                return;
            }

            const flyNode = cc.instantiate(sourceIcon);
            flyNode.name = 'orderCardRewardFlyIcon';
            flyNode.active = true;
            flyNode.opacity = 255;
            flyLayer.addChild(flyNode);
            flyNode.zIndex = LayerZIndex.EffectFly;
            flyNode.setSiblingIndex(flyLayer.childrenCount - 1);

            const startPos = flyLayer.convertToNodeSpaceAR(startWorldPos);
            const endPos = flyLayer.convertToNodeSpaceAR(endWorldPos);
            const startScale = this.getNodeScaleInParent(sourceIcon, flyLayer);
            flyNode.setPosition(startPos);
            flyNode.setScale(startScale.x, startScale.y);
            const flightArc = UIAnimationUtil.buildTwoStageUpwardArc(
                startPos,
                endPos,
                this.orderBagRewardFlightArcHeight,
            );
            const flightDurations = this.getOrderBagRewardFlightSegmentDurations(
                flightArc.startSegment.length,
                flightArc.endSegment.length,
            );
            const flightDuration = flightDurations.startDuration + flightDurations.endDuration;
            const peakScaleX = startScale.x * this.orderBagRewardFlightPeakScale;
            const peakScaleY = startScale.y * this.orderBagRewardFlightPeakScale;
            SoundManager.Instance.PlaySound(SoundID.goHouse);

            let finished = false;
            const finish = () => {
                if (finished) {
                    return;
                }
                finished = true;
                SoundManager.Instance.PlaySound(SoundID.shouqian);
                (flyNode as OrderVisualFinishNode).__orderVisualFinish = undefined;
                if (cc.isValid(flyNode)) {
                    cc.Tween.stopAllByTarget(flyNode);
                    flyNode.destroy();
                }
                resolve();
            };
            (flyNode as OrderVisualFinishNode).__orderVisualFinish = finish;

            cc.tween(flyNode)
                .parallel(
                    cc
                        .tween()
                        .bezierTo(
                            flightDurations.startDuration,
                            flightArc.startSegment.control1,
                            flightArc.startSegment.control2,
                            flightArc.apex,
                        ),
                    cc.tween().to(flightDurations.startDuration, { scaleX: peakScaleX, scaleY: peakScaleY }),
                )
                .parallel(
                    cc
                        .tween()
                        .bezierTo(
                            flightDurations.endDuration,
                            flightArc.endSegment.control1,
                            flightArc.endSegment.control2,
                            endPos,
                        ),
                    cc.tween().to(flightDurations.endDuration, { scaleX: startScale.x, scaleY: startScale.y }),
                )
                .call(finish)
                .start();
            this.scheduleOnce(finish, flightDuration + 0.1);
        });
    }

    private ensureFireOrderPieceReward(data: successResponse, context: OrderRewardContext, isResourceOrder: boolean) {
        if (context.firePieceReward) {
            return context.firePieceReward;
        }
        const rewardEntries = this.getOrderRewardShowMapEntries(data, true);
        if (rewardEntries.length <= 0) {
            return undefined;
        }
        const firePieceFlight = this.getFireOrderPieceFlightOptions();

        let started = false;
        let finished = false;
        let launched = false;
        let resolveLaunched: (() => void) | undefined;
        let resolveCompletion: (() => void) | undefined;
        const launchedPromise = new Promise<void>(resolve => {
            resolveLaunched = resolve;
        });
        const completion = new Promise<void>(resolve => {
            resolveCompletion = resolve;
        });
        const markLaunched = () => {
            if (launched) {
                return;
            }
            launched = true;
            resolveLaunched?.();
            resolveLaunched = undefined;
        };
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            resolveCompletion?.();
            resolveCompletion = undefined;
        };
        const start = () => {
            if (started) {
                return;
            }
            started = true;
            if (!cc.isValid(this.node)) {
                markLaunched();
                finish();
                return;
            }

            this.syncBoardMapsFromResponse(
                data['maps'],
                rewardEntries.map(entry => entry.map),
            );
            if (isResourceOrder) {
                this.hideCompletedOrderContent(this.getOrderNodeByGuid(context.orderGuid));
            }
            const sourceWorldPos =
                context.fireRewardWorldPos ||
                context.rewardWorldPos ||
                this.getOrderRewardWorldPosition(context.orderGuid);
            this.playShowMapCreateEntriesSequentially({
                entries: rewardEntries,
                sourceWorldPos,
                trailEffect: !!sourceWorldPos,
                emitMode: 'pieceCreate',
                userOperation: true,
                fallbackDuration: 5,
                buildTransitionOptions: {
                    rewardPieceFlightScale: !isResourceOrder,
                    chestOrderPieceFlight: isResourceOrder,
                    pieceEffectFlight: firePieceFlight,
                    finishCallbackAfterReveal: true,
                },
                onEachFinished: sourceWorldPos
                    ? () => {
                          this.scheduleChangeTaskMap();
                      }
                    : undefined,
                onAllStarted: markLaunched,
                onFinished: finish,
            });
        };

        context.firePieceReward = { launched: launchedPromise, completion, start };
        return context.firePieceReward;
    }

    private ensureOrdinaryOrderPieceReward(options: OrdinaryOrderPieceRewardOptions) {
        const { data, context, isResourceOrder, sourceWorldPos, hasFirePieceReward } = options;
        if (context.ordinaryPieceReward) {
            return context.ordinaryPieceReward;
        }
        const rewardEntries = this.getOrderRewardShowMapEntries(data, false);
        let started = false;
        let finished = false;
        let launched = false;
        let resolveLaunched: (() => void) | undefined;
        let resolveCompletion: (() => void) | undefined;
        const launchedPromise = new Promise<void>(resolve => {
            resolveLaunched = resolve;
        });
        const completion = new Promise<void>(resolve => {
            resolveCompletion = resolve;
        });
        const markLaunched = () => {
            if (launched) {
                return;
            }
            launched = true;
            resolveLaunched?.();
            resolveLaunched = undefined;
        };
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            resolveCompletion?.();
            resolveCompletion = undefined;
        };
        const start = () => {
            if (started) {
                return;
            }
            started = true;
            if (!cc.isValid(this.node)) {
                markLaunched();
                finish();
                return;
            }

            this.syncBoardMapsFromResponse(
                hasFirePieceReward ? undefined : data['maps'],
                rewardEntries.map(entry => entry.map),
            );
            if (rewardEntries.length <= 0) {
                markLaunched();
                finish();
                return;
            }
            if (isResourceOrder) {
                this.hideCompletedOrderContent(this.getOrderNodeByGuid(context.orderGuid));
            }
            this.playShowMapCreateEntriesSequentially({
                entries: rewardEntries,
                sourceWorldPos,
                trailEffect: !!sourceWorldPos,
                emitMode: 'pieceCreate',
                userOperation: true,
                buildTransitionOptions: {
                    rewardPieceFlightScale: !isResourceOrder,
                    chestOrderPieceFlight: isResourceOrder,
                    finishCallbackAfterReveal: true,
                },
                onEachFinished: sourceWorldPos
                    ? () => {
                          this.scheduleChangeTaskMap();
                      }
                    : undefined,
                onAllStarted: markLaunched,
                onFinished: finish,
            });
        };

        context.ordinaryPieceReward = { launched: launchedPromise, completion, start };
        return context.ordinaryPieceReward;
    }

    /** 订单结算回包：刷新订单列表并清理中间态 overOder */
    private _onMenurewardSuccess(options: MenuRewardSuccessOptions) {
        const { data, context, skipFly = false, rewardUiPrepared = false } = options;
        if (!cc.isValid(this.node)) {
            return;
        }

        if (!rewardUiPrepared) {
            SoundManager.Instance.PlaySound(SoundID.orderFinish);
        }
        const overOrderGuid = context.orderGuid;
        if (!rewardUiPrepared) {
            this.emitUI(UIEventName.UIGame_orderRewardSuccess, { orderGuid: overOrderGuid });
            this.beginOrderRewardCellLockFallback(overOrderGuid);
            this.commitOrderConsumeAfterAccepted(data, context);
        }
        const order = this.gameModel.orderData;
        const completedOrderInfo = context.orderInfo || order.find(item => item['guid'] === overOrderGuid);
        const currOrderData = completedOrderInfo || this.gameModel.orderData.find(v => v['guid'] === overOrderGuid);
        const isResourceOrder = this.isResourceOrderAvatar(currOrderData?.['avatar'] || 0);
        const firePieceReward = this.ensureFireOrderPieceReward(data, context, isResourceOrder);
        const defaultOrderRewardWorldPos =
            context.rewardWorldPos ||
            this.getMenuRewardFlySourceWorldPosition(overOrderGuid) ||
            this.getOrderRewardWorldPosition(overOrderGuid);
        const orderRewardWorldPos = isResourceOrder
            ? this.getResourceOrderChestPieceSourceWorldPosition(overOrderGuid, context.avatarNode) ||
              defaultOrderRewardWorldPos
            : defaultOrderRewardWorldPos;
        const ordinaryPieceReward = this.ensureOrdinaryOrderPieceReward({
            data,
            context,
            isResourceOrder,
            sourceWorldPos: orderRewardWorldPos,
            hasFirePieceReward: !!firePieceReward,
        });
        const startPieceRewards = () => {
            firePieceReward?.start();
            ordinaryPieceReward.start();
        };
        const smileRewardNum = Number(completedOrderInfo?.['smile'] || 0);
        if (!rewardUiPrepared) {
            if (completedOrderInfo) {
                const goodMum = this.gameModel.good_feedback + smileRewardNum;
                this.gameModel.setGood_feedback(goodMum);
                if (smileRewardNum > 0) {
                    this.updateTaskInfoCountByCate(Tasks.task3, smileRewardNum);
                }
            }
            this.setFeedBack();
        }

        if (!skipFly) {
            const powerReward = this.getOrderShowReward(data, Items.Power);
            const coinReward = this.getOrderShowReward(data, Items.Coin);
            const gemReward = this.getOrderShowReward(data, Items.Gem);
            const cardPackReward = this.getOrderCardPackReward(data, overOrderGuid, completedOrderInfo);
            const realPersonPkRewardValue = this.getOrderActivityRewardNum(completedOrderInfo, Items.RealPersonPkScore);
            const matchPairsRewardValue = this.getOrderActivityRewardNum(completedOrderInfo, Items.LotteryTicket);
            const rewardEffects: OrderRewardFlyEffect[] = [];
            const rewardAnimations: Promise<void>[] = [];
            if (powerReward) {
                rewardEffects.push({
                    num: powerReward['num'],
                    path: GameBoardEffect.RewardPowerEffectPath,
                    destNode: this.getChildByUrl('top/itemNum'),
                });
            }
            if (coinReward) {
                rewardEffects.push({
                    num: coinReward['num'],
                    path: GameBoardEffect.RewardCoinEffectPath,
                    destNode: this.getChildByUrl('top/itemNum2'),
                });
            }
            if (gemReward) {
                rewardEffects.push({
                    num: gemReward['num'],
                    path: GameBoardEffect.RewardGemEffectPath,
                    destNode: this.getChildByUrl('top/itemNum3'),
                });
            }
            if (this.isRealPersonPkOrderRewardActive() && realPersonPkRewardValue > 0) {
                const realPersonPkNode = this.getChildByUrl('orderScroll/view/content/RealPersonPk/effect');
                rewardAnimations.push(
                    new Promise<void>(resolve =>
                        this.playOrderLeftRewardGameIcon({
                            orderGuid: overOrderGuid,
                            itemId: Items.RealPersonPkScore,
                            num: realPersonPkRewardValue,
                            destNode: realPersonPkNode,
                            onFinished: resolve,
                        }),
                    ),
                );
            }
            if (this.isMatchPairsOrderRewardActive() && matchPairsRewardValue > 0) {
                const matchPairsNode = this.getChildByUrl('orderScroll/view/content/MatchPairs/bj_icon_b1');
                rewardAnimations.push(
                    new Promise<void>(resolve =>
                        this.playOrderLeftRewardGameIcon({
                            orderGuid: overOrderGuid,
                            itemId: Items.LotteryTicket,
                            num: matchPairsRewardValue,
                            destNode: matchPairsNode,
                            onFinished: resolve,
                        }),
                    ),
                );
            }
            const shovelFlight = this.playOrderShovelRewardFlight(data, overOrderGuid, completedOrderInfo);
            if (shovelFlight) rewardAnimations.push(shovelFlight);
            if (rewardEffects.length > 0) {
                rewardAnimations.push(
                    new Promise<void>(resolve => {
                        this.playOrderRewardMoreIcons({
                            orderGuid: overOrderGuid,
                            effects: rewardEffects,
                            onFinished: resolve,
                            onCreated: () => {
                                if (!isResourceOrder) {
                                    this.startOrderRewardExitAnimation({
                                        orderGuid: overOrderGuid,
                                        isResourceOrder: false,
                                        fallbackAvatarNode: context.avatarNode,
                                        onRewardsHidden: startPieceRewards,
                                    });
                                }
                            },
                        });
                    }),
                );
            }
            if (smileRewardNum > 0) {
                rewardAnimations.push(this.playSmileRewardFlyAnimation(overOrderGuid));
            }
            if (cardPackReward) {
                rewardAnimations.push(this.playCardPackRewardFlyAnimation(overOrderGuid));
            }
            if (rewardAnimations.length > 0) {
                if (!isResourceOrder && rewardEffects.length === 0) {
                    this.startOrderRewardExitAnimation({
                        orderGuid: overOrderGuid,
                        isResourceOrder: false,
                        fallbackAvatarNode: context.avatarNode,
                        onRewardsHidden: startPieceRewards,
                    });
                }
                let continued = false;
                const continueOrderReward = () => {
                    if (continued) {
                        return;
                    }
                    continued = true;
                    this.unschedule(continueOrderReward);
                    if (!cc.isValid(this.node)) {
                        return;
                    }
                    this._onMenurewardSuccess({ data, context, skipFly: true, rewardUiPrepared: true });
                };
                this.scheduleOnce(continueOrderReward, this.orderRewardAnimationWaitFallbackDuration);
                Promise.all(rewardAnimations).then(continueOrderReward, continueOrderReward);
                return;
            }
        }

        this.emitUI(UIEventName.UIRealPersonPk_updateProgress, { res: data });

        //任务埋点 完成订单
        this.updateTaskInfoCountByCate(Tasks.task6, 1);
        //任务埋点 收集卡包 功能待做

        if (currOrderData?.['type'] !== OrderType.Gift && currOrderData?.['avatar'] === OrderTypeAvatar.FIve) {
            this.gameModel.playerManager.clearIdTimestamp([
                this.gameModel.playerManager.getItemTimerId(Items.FiveStar),
            ]);
            this.gameModel.setFiveStarTag(0);
            this.gameModel.setFiveStarTimes(0);
            this.gameModel.fiveStarNode = undefined;
        }
        const pieceRewardLaunches = [ordinaryPieceReward.launched];
        if (firePieceReward) {
            pieceRewardLaunches.push(firePieceReward.launched);
        }
        const boardPiecesLaunched = Promise.all(pieceRewardLaunches).then(() => undefined);
        const hasBagRewards = isResourceOrder && this.hasShowBagRewards(data['show_bag']);
        let bagRewardsLaunched: Promise<void> | undefined;
        let resolveBagRewardsLaunched: (() => void) | undefined;
        if (hasBagRewards) {
            bagRewardsLaunched = new Promise<void>(resolve => {
                resolveBagRewardsLaunched = resolve;
            });
        }
        const markBagRewardsLaunched = () => {
            const resolve = resolveBagRewardsLaunched;
            resolveBagRewardsLaunched = undefined;
            resolve?.();
        };
        const resourceRewardsLaunched = isResourceOrder ? bagRewardsLaunched || boardPiecesLaunched : undefined;
        const finishResourceRewardVisuals = () => {
            this.finishOrderRewardVisuals(overOrderGuid);
        };
        const finishOrderReward = () => {
            if (!cc.isValid(this.node)) {
                finishResourceRewardVisuals();
                return;
            }

            this.gameModel.buildAutoSourcePos = undefined;
            this.recordCompletedOrderReward(overOrderGuid);
            this.startOrderRewardExitAnimation({
                orderGuid: overOrderGuid,
                isResourceOrder,
                fallbackAvatarNode: context.avatarNode,
                resourceRewardsLaunched,
                onRewardsHidden: startPieceRewards,
            });
            startPieceRewards();
            if (this.gameModel.overOder === overOrderGuid) {
                this.gameModel.overOder = 0;
            }
            const orderTime = this.gameModel.orderTime;
            const diffTime = this.gameModel.playerManager.getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            if (orderTime <= currentTime && data['left_time'] && data['left_time'] > currentTime) {
                this.gameModel.setOrderTime(data['left_time']);
                this.gameModel.playerManager.setIdTimestamp(
                    [{ timestamp: data['left_time'], id: this.gameModel.playerManager.getItemTimerId(Items.Order) }],
                    UIEventName.UIGame_orderTime,
                );
            }
            const playBagRewards = () => {
                if (!cc.isValid(this.node)) {
                    markBagRewardsLaunched();
                    finishResourceRewardVisuals();
                    return;
                }
                this.playOrderBagRewardsSequentially({
                    showBag: data['show_bag'],
                    sourceWorldPos: orderRewardWorldPos,
                    onFinished: finishResourceRewardVisuals,
                    onAllStarted: markBagRewardsLaunched,
                });
            };
            const finishPieceRewardsAndPlayBag = () => {
                if (!cc.isValid(this.node)) {
                    markBagRewardsLaunched();
                    finishResourceRewardVisuals();
                    return;
                }
                this.unlockOrderRewardCells(overOrderGuid);
                this.triggerAutoGeneratorsAfterOrderConsume(context.consumeDeletes);
                playBagRewards();
            };
            const pieceRewardCompletions = [ordinaryPieceReward.completion];
            if (firePieceReward) {
                pieceRewardCompletions.push(firePieceReward.completion);
            }
            Promise.all(pieceRewardCompletions).then(finishPieceRewardsAndPlayBag, finishPieceRewardsAndPlayBag);
            if (
                this.rewardNode &&
                this.rewardOrderData?.['guid'] === overOrderGuid &&
                this.isLineOrder(this.rewardOrderData)
            ) {
                const rewardData = {
                    orderData: this.rewardOrderData,
                    itemsData: this.rewardData,
                    status: true,
                };
                this.emitUI(UIControllerName.UILineOrder, rewardData);
            }
            this.clearLineOrderRewardState();
            this.tryCompleteOrderGuideAfterReward(overOrderGuid);
            this.tryAdvanceOrderRewardBatch();
        };

        finishOrderReward();
    }
}

profileRuntime(OrderWork.prototype, 'loadOrder', '订单刷新');
