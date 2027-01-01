import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    ChessType,
    HapticStyle,
    ItemCate,
    Items,
    LayerZIndex,
    LevelLock,
    MergeHintDelay,
    ModelName,
    PieceActionType,
    PieceHigh,
    PieceWidth,
    SoundID,
    UIGameGuideTable,
    itemH,
    itemW,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PieceCreate, { type GameCreateType, type GameRuntimeDataModel } from './PieceCreate';
import PieceAction, { type PieceFlightProfile } from './PieceAction';
import TouchCoincide from './TouchCoincide';
import type GameDataModel from '../DataModel/GameDataModel';
import type MistDataModel from '../DataModel/MistDataModel';
import DataManager from '../Manager/DataManager';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import GameUtil from './GameUtil';
import type { BubbleBreathNode, FactoryCollectRequest, GeneratorUpgradePopupData, PieceJson } from '../Config/types';
import GameBoardEffect from './GameBoardEffect';
import GameBoardCellFactory from './GameBoardCellFactory';
import type GuideDataModel from '../DataModel/GuideDataModel';
import {
    getUIGameIdleOrderTargetChesses,
    type MistClickHint,
    UIGameMergeHintController,
} from '../UI/Guide/UIGameGuideUICtrl';
import type { TBChess, TBGenerator } from '../Config/JsonTypes';
import { ArtPath } from '../Config/ArtPath';

type RuntimeAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
};

type RuntimeAnimationState = cc.AnimationState & {
    duration?: number;
    speed: number;
    sample?: () => void;
    _sample?: () => void;
};

type BuildTrailNode = cc.Node & {
    __buildTrailEffectToken?: number;
};

type GeneratorPieceFlightOptions = {
    node: cc.Node | undefined;
    targetPos: cc.Vec2;
    finishOneTween: () => void;
    onReachedEdge?: () => void;
    startDelay?: number;
    rewardPieceFlightScale?: boolean;
    profile?: PieceFlightProfile;
};

type RerouteBuildTransitionOptions = {
    targetX: number;
    targetY: number;
    sourceX: number;
    sourceY: number;
};

type PieceEffectArrivalOptions = {
    key: string;
    effectNode: cc.Node;
    options: PieceEffectFlightOptions;
    onFinished: () => void;
};

type ChestOrderPieceFlightTweenOptions = {
    node: cc.Node | undefined;
    targetPos: cc.Vec2;
    finishOneTween: () => void;
    onReachedEdge?: () => void;
};

type SwapTransitionShadowOptions = {
    itemNode?: cc.Node;
    topNode?: cc.Node;
    startItemPos?: cc.Vec2;
    startTopPos?: cc.Vec2;
};

type QuadraticBezierPointOptions = {
    startPos: cc.Vec2;
    controlPos: cc.Vec2;
    targetPos: cc.Vec2;
    ratio: number;
};

type ExchangeMoveTweenOptions = {
    node: cc.Node;
    targetPos: cc.Vec2;
    duration: number;
    onFinished: () => void;
};

type BeginBoardTransitionOptions = {
    lockCells: { x: number; y: number }[];
    focusPos?: { x: number; y: number };
    moveContext?: {
        sourceX: number;
        sourceY: number;
        targetX: number;
        targetY: number;
        hadOccupiedTarget: boolean;
        buildRetargeted?: boolean;
    };
    expectedCate?: number;
};

type FinishMergeRevealStateOptions = {
    itemNode: cc.Node;
    revealState: MergeRevealVisualState;
    revealFormalNode: boolean;
    completeCallback: boolean;
};

type BoardCoord = {
    x: number;
    y: number;
};
type GuideDropOptions = {
    oldCoord: BoardCoord;
    newCoord: BoardCoord;
    canMergeTarget: boolean;
    isWarehouse?: boolean;
};
type SelectedNodeActiveOptions = {
    x: number;
    y: number;
    active: boolean;
    playAnimation?: boolean;
};
type DistanceBasedDurationOptions = {
    startPos: cc.Vec2 | null | undefined;
    targetPos: cc.Vec2 | null | undefined;
    minDuration?: number;
    maxDuration?: number;
};
type MergePreviewEffectOptions = {
    oldX: number;
    oldY: number;
    currentX: number;
    currentY: number;
    isWarehouse: boolean;
};
type PredictedMergeTaskBgOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    resultItemId: number;
};
type TouchMoveInitOptions = {
    mistDataModel?: MistDataModel;
    mistItemDocument?: string;
    mistClickHint?: MistClickHint;
    gameModel: GameRuntimeDataModel;
    gameCreateType?: GameCreateType;
    refreshTaskMapAfterVisualRelease?: (coords: BoardCoord[]) => void;
    refreshTaskMapAfterMerge?: (coords: BoardCoord[]) => void;
    predictMergeTaskBgVisible?: (options: PredictedMergeTaskBgOptions) => boolean;
    predictTaskOkVisible?: (itemId: number) => boolean;
    refreshBubbleBreathAfterClick?: (x: number, y: number) => void;
    setGeneratorEffectsSuppressed?: (suppressed: boolean) => void;
};

/** 一次选中后，后续逻辑需要反复使用的格子上下文。 */
type SelectedCell = {
    itemNode: cc.Node;
    bottomNode: cc.Node;
    topNode: cc.Node;
    selectedNode?: cc.Node;
    coord: BoardCoord;
    itemId: number;
    guid: number;
    generatorPieceFlightReadyAt?: number;
};

type PieceClickScaleNode = cc.Node & {
    __pieceClickScaleTween?: cc.Tween;
};

type DragSessionPhase = 'pressed' | 'dragging' | 'dropping';

type DragInputState = {
    pending: boolean;
    deltaX: number;
    deltaY: number;
    pointerX: number;
    pointerY: number;
    hasPointer: boolean;
    designScale: number;
    warehouseEnabled: boolean;
    warehouseRect: cc.Rect | null;
};

/**
 * 一次拖拽从按下到松手的现场信息。
 * 这样点击、拖拽、松手都围绕同一份状态工作，不用再散落一堆并行字段。
 */
type DragSession = {
    selection: SelectedCell;
    sourceGitemid: number;
    collectFactoryOnClick: boolean;
    phase: DragSessionPhase;
    startPos: cc.Vec2; // item 原本所在的位置
    currentPos: cc.Vec2; // 当前拖到了哪里
    accumulatedDelta: cc.Vec2; // 进入真正拖拽前累计的位移，用来判断是不是只是轻微抖动
    input: DragInputState; // 本轮拖拽的最新触点和稳定坐标缓存
    originItemParent?: cc.Node; // item 正式节点的父节点，只用于换算原格坐标
    itemDragRoot?: cc.Node; // 拖拽影子的坐标容器
    itemShadow?: cc.Node; // 拖拽时显示的 item 影子，正式 item 永远留在原格
    topShadow?: cc.Node; // 拖拽时显示在上层的 top 影子
};

type QuickSellRequest = {
    x: number;
    y: number;
    showRevoke?: boolean;
};

type PieceClickRecord = {
    lastClickTime: number;
    timer?: ReturnType<typeof setTimeout>;
    startedUnselected?: boolean;
};

type BuildGeneratorRequest = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    itemId: number;
    sourceGuid: number;
    sourceItemPos: cc.Vec2;
    sourceTopPos: cc.Vec2;
    generatorPieceFlightReadyAt?: number;
    guideTriggerId?: number;
};

export type BuildTransitionOptions = {
    onArrived?: () => void;
    trailEffect?: boolean;
    trailEffectPath?: string;
    flightMinDuration?: number;
    flightMaxDuration?: number;
    centerSettleDuration?: number;
    generatorPieceFlight?: boolean;
    generatorPieceFlightReadyAt?: number;
    rewardPieceFlightScale?: boolean;
    pieceFlightProfile?: PieceFlightProfile;
    chestOrderPieceFlight?: boolean;
    taskOkVisible?: boolean;
    skipMergeLevelEffect?: boolean;
    mergeRevealRequestId?: number;
    finishCallbackAfterRefresh?: boolean;
    finishCallbackAfterReveal?: boolean;
    luckyPieceFlight?: boolean;
    pieceEffectFlight?: PieceEffectFlightOptions;
};

export type PieceEffectFlightOptions = {
    prefabPath: string;
    arriveClip: string;
    loadFallbackDuration: number;
    arriveFallbackDuration: number;
    revealStartScale: number;
    revealDuration: number;
};

type QueueBuildTransitionFromCellOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    finishCallback?: () => void;
    mergeItemId?: number;
    options?: BuildTransitionOptions;
};

type QueueBuildTransitionOptions = {
    sourceItemPos: cc.Vec2;
    sourceTopPos: cc.Vec2;
    targetX: number;
    targetY: number;
    finishCallback?: () => void;
    options?: BuildTransitionOptions;
};

type QueueBuildTransitionFromWorldOptions = {
    sourceWorldPos: cc.Vec2;
    targetX: number;
    targetY: number;
    sourceTopWorldPos?: cc.Vec2;
    finishCallback?: () => void;
    options?: BuildTransitionOptions;
};

type EnqueueBuildTransitionOptions = {
    sourceItemPos: cc.Vec2;
    sourceTopPos: cc.Vec2;
    targetX: number;
    targetY: number;
    finishCallback?: () => void;
    mergeItemId?: number;
    options?: BuildTransitionOptions;
};

type PieceEdgeToCenterTweenOptions = {
    node: cc.Node | undefined;
    targetPos: cc.Vec2;
    onComplete: () => void;
    duration?: number;
    easing?: string;
    startDelay?: number;
};

type BuildFlightTweenOptions = {
    node: cc.Node | undefined;
    targetPos: cc.Vec2;
    finishOneTween: () => void;
    duration?: number;
    centerSettleDuration?: number;
    onReachedEdge?: () => void;
};

type CloneConcurrentMoveVisualNodeOptions = {
    sourceNode: cc.Node | undefined;
    parentNode: cc.Node | undefined;
    startPos: cc.Vec2 | null | undefined;
    zIndex: number;
    isTopNode?: boolean;
};

type ReparentConcurrentMoveVisualNodeOptions = {
    node: cc.Node | undefined;
    parentNode: cc.Node | undefined;
    zIndex: number;
    isTopNode?: boolean;
};

type AppendConcurrentMovePieceVisualOptions = {
    gitemid: number;
    sourceItemNode: cc.Node | undefined;
    sourceTopNode: cc.Node | undefined;
    parentNode: cc.Node;
    itemStartPos: cc.Vec2 | null | undefined;
    topStartPos: cc.Vec2 | null | undefined;
    itemTargetPos: cc.Vec2;
    topTargetPos: cc.Vec2;
    itemZIndex: number;
    topZIndex: number;
};

type CaptureConcurrentMoveVisualOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    hadOccupiedTarget: boolean;
    sourceGitemid: number;
    targetGitemid: number;
    skipOccupiedTargetVisual?: boolean;
};

type SubmitConcurrentBoardMoveOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    hadOccupiedTarget: boolean;
    sourceGitemid: number;
    targetGitemid: number;
};

type SubmitQueuedBoardMergeOptions = {
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    sourceGitemid: number;
    targetGitemid: number;
    durationOverride?: number;
};

type FinishDirectDragOptions = {
    targetPos: cc.Vec2;
    topTargetPos: cc.Vec2;
    callback?: () => void;
    shouldRestore?: boolean;
    durationOverride?: number;
    allowTouchInterrupt?: boolean;
};

type SyncTransitionCellOptions = {
    x: number;
    y: number;
    itemNode?: cc.Node;
    bottomNode?: cc.Node;
    topNode?: cc.Node;
};

type BuildItemStateNodeState = {
    name: string;
    node?: cc.Node;
    active: boolean;
    opacity: number;
};

type BuildShadowNodes = {
    item?: cc.Node;
    top?: cc.Node;
    trail?: cc.Node;
    pooledItemEffect?: cc.Node;
    itemEffectAnimation?: cc.Animation;
    itemEffectAnimationFinish?: () => void;
    itemEffectAnimationFallback?: () => void;
    flyInEffectAnchor?: cc.Node;
    flyInEffectPath?: string;
};

type MergeRevealVisualState = {
    visualNode: cc.Node;
    onFinished?: () => void;
};

type ConcurrentMoveTween = {
    node: cc.Node;
    targetPos: cc.Vec2;
    duration: number;
};

type ConcurrentMovePieceVisual = {
    gitemid: number;
    itemNode?: cc.Node;
    topNode?: cc.Node;
};

type ConcurrentMoveTouchRuntime = {
    node: cc.Node;
    gitemid: number;
    activeTouch: boolean;
    retired: boolean;
};

type ConcurrentMoveVisualDraft = {
    source: BoardCoord;
    target: BoardCoord;
    nodes: cc.Node[];
    tweens: ConcurrentMoveTween[];
    pieces: ConcurrentMovePieceVisual[];
};

type ConcurrentMoveVisual = ConcurrentMoveVisualDraft & {
    requestId: number;
    fallbackFinalize?: () => void;
    activeTweenNodes: Set<cc.Node>;
};

type QueuedMergeAction = {
    source: BoardCoord;
    target: BoardCoord;
    sourceGitemid: number;
    visual: ConcurrentMoveVisualDraft;
    targetShadowItem?: cc.Node;
    ready: boolean;
    fallbackFinalize?: () => void;
};

type MergeTaskBgTransition = {
    coord: BoardCoord;
    wasVisible: boolean;
    shouldVisible: boolean;
    node?: cc.Node;
};

type MergeTaskOkTransition = {
    coord: BoardCoord;
    wasVisible: boolean;
    shouldVisible: boolean;
    node?: cc.Node;
    visualNode?: cc.Node;
};

type ConcurrentMergeTransition = {
    requestId: number;
    source: BoardCoord;
    target: BoardCoord;
    sourceGitemid: number;
    visual: ConcurrentMoveVisualDraft;
    targetShadowItem?: cc.Node;
    heldCoords: BoardCoord[];
    convergeDriver?: { progress: number };
    predictedItemId: number;
    iceMerge: boolean;
    iceBreakEffectAnchor?: cc.Node;
    convergeFinished: boolean;
    previewStarted: boolean;
    previewFinished: boolean;
    responseReceived: boolean;
    generatorUpgrade?: GeneratorUpgradePopupData;
    resultCoord?: BoardCoord;
    resultItem?: cc.Node;
    resultSpriteSuppressed: boolean;
    taskBgTransition?: MergeTaskBgTransition;
    taskOkTransition?: MergeTaskOkTransition;
};

type TouchEventLike = {
    type?: string;
    currentTarget?: cc.Node;
    getDelta?: () => cc.Vec2;
    getLocation?: () => cc.Vec2;
    getID?: () => number;
    getTouches?: () => unknown[];
    stopPropagation?: () => void;
};

/**
 * `TouchMove` 只管“手指怎么操作棋盘”这件事。
 * 它本身不直接改棋盘数据，而是把用户意图整理好后发给别的模块处理。
 *
 * 主要负责 4 件事：
 * - 按下时记录当前选中的格子，并更新底部详情
 * - 位移超过阈值后，把点击升级成真正拖拽
 * - 松手后判断是回原位、移动/合成，还是丢进仓库
 * - 处理生成器出货、选中后点击收取工厂材料、快捷卖出和拖拽后的过渡动画
 *
 * 这里最容易看晕的是“影子节点 / reveal / transition”：
 * - 拖拽时移动的是真实 item 节点
 * - move/build/sell 真正生效后，棋盘会由 `GameCreate.gameChange()` 统一重刷
 * - 为了避免重刷瞬间闪一下，这里会先用影子节点顶住画面，等正式节点准备好再显示出来
 */
export default class TouchMove extends UIComponent {
    private touchCoincide!: TouchCoincide;
    private pieceCreate!: PieceCreate;
    private selectedCell?: SelectedCell; // 当前被选中的格子
    private dragSession?: DragSession; // 当前这一轮按下/拖拽/松手的现场

    // 这几个引用主要是兼容现有旧逻辑，方便在重构过程中继续沿用。
    private currNode?: cc.Node;
    private currNodeBottom?: cc.Node;
    private currNodeTop?: cc.Node;
    private activeTouchId?: number;
    private dragLayer?: cc.Node; // 拖拽和过渡动画统一挂在这里，避免受原布局影响
    private dragRuntimeLayer?: cc.Node;
    private boardTransitionLayer?: cc.Node;
    private swapTransitionLayer?: cc.Node;
    private buildTransitionLayer?: cc.Node;
    // 拖拽提交后，棋盘正式刷新前，会先用影子节点“顶住画面”，防止视觉闪烁。
    private transitionShadowItem?: cc.Node;
    private transitionShadowTop?: cc.Node;
    private transitionMergeTargetShadowItem?: cc.Node;
    private transitionSwapShadowItem?: cc.Node;
    private transitionSwapShadowTop?: cc.Node;
    private transitionMoveContext?: {
        sourceX: number;
        sourceY: number;
        targetX: number;
        targetY: number;
        hadOccupiedTarget: boolean;
        buildRetargeted?: boolean;
    };
    private transitionExpectedCate?: number;
    private boardTransitionToken = 0;
    private transitionFocusPos?: { x: number; y: number };
    private transitionLockKeys = new Set<string>();
    private transitionRevealNodes = new Map<
        string,
        { item?: cc.Node; bottom?: cc.Node; top?: cc.Node; itemStateNodes?: BuildItemStateNodeState[] }
    >();
    private mergeRevealVisuals = new Map<cc.Node, MergeRevealVisualState>();
    private mergeTimelineDriver?: { progress: number };
    private mergeConvergeFinished = false;
    private mergeRevealRequest?: { token: number; onComplete: () => void };
    private mergeTimelineResultItem?: cc.Node;
    private mergeTransitionTouchProxy?: { node: cc.Node; itemNode: cc.Node; activeTouch: boolean };
    private concurrentMoveVisuals = new Map<number, ConcurrentMoveVisual>();
    private concurrentMoveHiddenCellCounts = new Map<string, number>();
    private concurrentMoveTouchRuntimes = new Map<cc.Node, ConcurrentMoveTouchRuntime>();
    private queuedMergeActions: QueuedMergeAction[] = [];
    private activeMergeAction?: QueuedMergeAction;
    private concurrentMergeTransitions = new Map<number, ConcurrentMergeTransition>();
    private localReturnVisualIdSeed = -1;
    private refreshTaskMapAfterVisualRelease?: (coords: BoardCoord[]) => void;
    private refreshTaskMapAfterMerge?: (coords: BoardCoord[]) => void;
    private refreshBubbleBreathAfterClick?: (x: number, y: number) => void;
    private predictMergeTaskBgVisible?: (options: PredictedMergeTaskBgOptions) => boolean;
    private predictTaskOkVisible?: (itemId: number) => boolean;
    private setGeneratorEffectsSuppressed?: (suppressed: boolean) => void;
    private boardEffect?: GameBoardEffect;
    private mergeHintController?: UIGameMergeHintController;
    private readonly specialDragDimOpacity = 128;
    private readonly specialDragHintReplayInterval = 3;
    private readonly specialDragHintState = {
        active: false,
        dimmedKeys: new Set<string>(),
        targets: [] as {
            x: number;
            y: number;
            effectName: 'FX_jiandao' | 'FX_jiantou';
            keepUniversalEffect: boolean;
        }[],
        replayCallback: undefined as (() => void) | undefined,
    };

    // build（比如生成器吐道具）没有真实拖拽过程，这里单独缓存它的飞行动画数据。
    private pendingBuildTransitions: {
        key: string;
        onArrived?: () => void;
        targetX: number;
        targetY: number;
        sourceItemPos: cc.Vec2;
        sourceTopPos: cc.Vec2;
        finishCallback?: () => void;
        mergeItemId?: number;
        trailEffect?: boolean;
        trailEffectPath?: string;
        flightMinDuration?: number;
        flightMaxDuration?: number;
        centerSettleDuration?: number;
        generatorPieceFlight?: boolean;
        generatorPieceFlightReadyAt?: number;
        rewardPieceFlightScale?: boolean;
        pieceFlightProfile?: PieceFlightProfile;
        chestOrderPieceFlight?: boolean;
        taskOkVisible?: boolean;
        skipMergeLevelEffect?: boolean;
        mergeRevealRequestId?: number;
        finishCallbackAfterRefresh?: boolean;
        finishCallbackAfterReveal?: boolean;
        luckyPieceFlight?: boolean;
        pieceEffectFlight?: PieceEffectFlightOptions;
        flightVersion?: number; // 飞行被重定向时递增，用于让上一轮动画回调失效。
        useSwapMoveAnimation?: boolean; // 交换重定向后的续移动画复用普通棋子交换表现。
    }[] = [];
    private buildRevealNodes = new Map<
        string,
        { item?: cc.Node; bottom?: cc.Node; top?: cc.Node; itemStateNodes?: BuildItemStateNodeState[] }
    >();
    private buildShadowNodes = new Map<string, BuildShadowNodes>();
    private buildRevealTokens = new Map<string, number>();
    private runningBuildTransitionKeys = new Set<string>();
    private hiddenDragItemStateNodes?: BuildItemStateNodeState[];
    private isAnimatingDrop = false;
    private isInterruptibleReturn = false;
    private dropAnimationToken = 0;
    private TbGeneratorData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData(); //生成器
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
    private doubleClickInterval = 400;
    private readonly dragStartThreshold = 8;
    private readonly mistEatTipDuration = 3;
    private readonly mergeConvergeDuration = 0.15;
    private readonly mergeRevealGrowDuration = 0.2;
    private readonly mergeRevealSettleDuration = 0.2;
    private readonly mergeRevealInitialScale = 0.4;
    private readonly mergeRevealPeakScale = 1.2;
    // 用时间窗区分单击和双击。单击会稍微延迟，等确认没双击再执行。
    private clickRecords = new Map<string, PieceClickRecord>();
    private boardInteractionLocked = false;
    private mistAutoFeedAnimating = false;

    // move/merge/回位等直线动画按距离映射时长，远距离只小幅增加时间，因此实际速度更快。
    private readonly moveMinDuration = 0.3;
    private readonly moveMaxDuration = 0.2;
    // 生成器出货飞行动画：这里表示“飞行一格所需的基准时长（秒）”。
    // 现在已改为固定速度，所以不同距离会按这个基准时长等比例换算。
    // 飞行时长按起点到落点的距离，在最短和最长时长之间线性计算。
    private readonly buildFlightMaxDuration = 0.8;
    private readonly buildFlightDuration = 0.4;
    // 飞行或目标节点同步异常时，超过该时间强制显示正式棋子。
    private readonly buildRevealFallbackDuration = 2.5;
    // 强制显示兜底时间额外增加的缓冲时长，避免正常动画尚未结束就被打断。
    private readonly buildRevealFallbackBufferDuration = 0.5;
    // 起飞阶段的缩放增量；值为 1 时，峰值目标约为原大小的 2 倍。
    private readonly buildFlightScaleBoost = 1;
    // 贝塞尔飞行轨迹的最小拱高，避免近距离飞行时弧线太平，看起来没有“抛物线”感觉。
    private readonly buildFlightArcMin = 90;
    // 贝塞尔飞行轨迹的最大拱高，避免远距离飞行时弧线过高、飘得太夸张。
    private readonly buildFlightArcMax = 190;
    // 起飞缩放占整段飞行时长的比例；缩放和位移使用同一时间轴并行播放。
    private readonly buildFlightPopPhaseRatio = 0;
    // 生成器出货飞行到总时长的最后 30% 时开始收速。
    private readonly buildFlightSlowTimeStartRatio = 0.7;
    // 第一段飞到目标格边缘后停顿的时间，单位为秒。
    private readonly buildFlightEdgePauseDuration = 0.05;
    // 从边缘直线平移到格子中心的默认时长，单位为秒；活动入口可单独覆盖。
    private readonly buildFlightCenterSettleDuration = 0.3;
    // 第一段终点距格子中心的比例，以相邻格中心距为基准；0.5 表示半格边缘。
    private readonly buildFlightEdgeStopRatio = 0.4;
    private readonly chestOrderPieceReachPeakDuration = PieceAction.FAST_TO_PEAK_PROFILE.reachPeakDuration;
    private readonly chestOrderPiecePeakToEdgeDuration = PieceAction.FAST_TO_PEAK_PROFILE.peakToEdgeDuration;
    private readonly chestOrderPieceFlightDuration =
        this.chestOrderPieceReachPeakDuration + this.chestOrderPiecePeakToEdgeDuration;
    private readonly chestOrderPieceRiseHeight = 130;
    private readonly chestOrderPiecePeakScale = 1.5;
    // 需要尾迹时使用的跟随特效资源。
    private readonly buildTrailEffectPath = ArtPath['FX_wuzituowei'].path;
    // 当棋盘格实际距离暂时取不到时，使用这个值作为“一格距离”的兜底值。
    // 102 来自当前棋盘单格尺寸，主要用于保证距离映射不至于失效。
    private readonly fallbackBoardCellDistance = 102;
    // 缓存运行时计算出的棋盘相邻格中心距，避免每次飞行重复换算节点坐标。
    private boardCellDistanceCache?: number;
    gameModel: GameRuntimeDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    gameCreateType: GameCreateType = 'normal';
    private mistDataModel?: MistDataModel;
    private mistItemDocument?: string;
    private getSelectedNodeName() {
        return this.gameCreateType === 'mist' ? 'fogSelected' : 'selected';
    }
    private getItemTable(gameCreateType: GameCreateType) {
        return gameCreateType === 'mist'
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getFogItemsData()
            : ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
    }
    private getGeneratorTable(gameCreateType: GameCreateType) {
        return gameCreateType === 'mist'
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogGeneratorData()
            : ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData();
    }
    private getGeneratorTtlAmount(itemId: number) {
        const ttlAmount = this.TbGeneratorData.get(itemId)?.ttl_amount;
        if (Array.isArray(ttlAmount)) {
            return Number(ttlAmount[0] || 0);
        }
        return Number(ttlAmount || 0);
    }

    private playNotBuildSound() {
        SoundManager.Instance.PlaySound(SoundID.notBuild);
    }

    private canSingleClickTriggerAction(selection: SelectedCell) {
        const board = this.gameModel.getBoard();
        const currentCell = board?.[selection.coord.y]?.[selection.coord.x];
        if (!currentCell) {
            return false;
        }
        if (this.isMistDigMaskCell(currentCell)) {
            return true;
        }
        const itemData = this.TbItem.get(Number(selection.itemId));
        const isBubbleCell = this.gameCreateType !== 'mist' && currentCell.type === ChessType.bubble;
        const canClickGenerator =
            itemData?.cate === ItemCate.Generator && !this.isMistNoClickGenerator(selection.itemId);
        return (
            !!itemData &&
            (canClickGenerator || itemData.cate === ItemCate.Sand || itemData.cate === ItemCate.eatGen || isBubbleCell)
        );
    }

    private canDoubleClickQuickSell(selection: SelectedCell) {
        const board = this.gameModel.getBoard();
        const item = board?.[selection.coord.y]?.[selection.coord.x]?.item;
        if (!item) {
            return false;
        }
        const itemData = this.TbItem.get(Number(item));
        return itemData?.cate === ItemCate.SynthesisProp;
    }

    private canDoubleClickMistFeed(selection: SelectedCell) {
        if (this.gameCreateType !== 'mist') {
            return false;
        }
        const piece = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        return this.canMistFeedPiece(piece);
    }

    private canDoubleClickGeneratorBuild(selection: SelectedCell) {
        if (this.gameCreateType !== 'normal') {
            return false;
        }
        const itemData = this.TbItem.get(Number(selection.itemId));
        return itemData?.cate === ItemCate.Generator || itemData?.cate === ItemCate.eatGen;
    }

    /** 材料按配置判定，拖入仓库的引导权限由 canGuideDrop 校验。 */
    private canCollectFactoryGenerator(selection: SelectedCell, piece?: PieceJson, fromWarehouseDrop = false): boolean {
        return (
            this.gameCreateType === 'normal' &&
            this.TbItem.get(selection.itemId)?.cate === ItemCate.Generator &&
            piece?.item === selection.itemId &&
            piece.guid === selection.guid &&
            piece.gitemid > 0 &&
            piece.mask === 0 &&
            !piece.shade &&
            this.isCommonPiece(piece) &&
            this.isWarehouseEnabled() &&
            (fromWarehouseDrop || !this.getActiveGuideInteractionRule()) &&
            (this.gameModel as GameDataModel).factoryOpen &&
            ServiceLocator.get<IJsonService>(ServiceName.Json).isFactoryMaterial(selection.itemId)
        );
    }

    private canWaitForDoubleClick(selection: SelectedCell) {
        return this.canDoubleClickQuickSell(selection) || this.canDoubleClickMistFeed(selection);
    }

    private getClickRecordKey(selection: SelectedCell) {
        const piece = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        return `${selection.coord.x}:${selection.coord.y}:${Number(piece?.gitemid || selection.guid || 0)}`;
    }

    private isMistNoClickGenerator(itemId: number) {
        return this.gameCreateType === 'mist' && Number(this.TbGeneratorData.get(Number(itemId))?.type || 0) === 9;
    }

    private getActiveGuideInteractionRule() {
        if (this.gameCreateType !== 'normal') {
            return undefined;
        }

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        return guideModel.getGuideInteractionRule();
    }

    private getActiveGuideValue(guideModel?: GuideDataModel) {
        const model = guideModel || (DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel);
        return parseInt(String(model?.getGuideValue?.() || '0'), 10) || 0;
    }

    private isGuide4MergeSource(coord: BoardCoord) {
        return coord.y === 4 && coord.x === 2;
    }

    private isGuide4MergeTarget(coord: BoardCoord) {
        return coord.y === 4 && coord.x === 3;
    }

    private isGuideCoordInCells(coord: BoardCoord, cells: BoardCoord[]) {
        return cells.some(cell => cell.x === coord.x && cell.y === coord.y);
    }

    private isGuideMergeOnlyDragStart(coord: BoardCoord, cells: BoardCoord[]) {
        const startCell = cells[0];
        return !!startCell && startCell.x === coord.x && startCell.y === coord.y;
    }

    private isGuideMergeOnlyDropTarget(coord: BoardCoord, cells: BoardCoord[]) {
        const targetCell = cells[1];
        return !!targetCell && targetCell.x === coord.x && targetCell.y === coord.y;
    }

    private canGuideTouchStart(coord: BoardCoord) {
        if (this.getActiveGuideValue() === 4) {
            return this.isGuide4MergeSource(coord);
        }

        const rule = this.getActiveGuideInteractionRule();
        if (!rule) {
            return true;
        }

        if (rule.mergeOnly) {
            return (
                this.isGuideCoordInCells(coord, rule.clickCells) ||
                this.isGuideMergeOnlyDragStart(coord, rule.dragCells)
            );
        }

        return this.isGuideCoordInCells(coord, rule.clickCells) || this.isGuideCoordInCells(coord, rule.dragCells);
    }

    private isGuideBoardPieceLocked(gitemid: number) {
        if (this.gameCreateType !== 'normal') {
            return false;
        }

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        return guideModel.isGuideBoardPieceLocked(gitemid);
    }

    private isPendingOrderBoardCoord(coord?: BoardCoord) {
        return !!coord && this.gameModel.isPendingBoardActionCell(coord.x, coord.y);
    }

    private isBoardTransitionInteractionLocked(coord?: BoardCoord) {
        if (!coord) {
            return false;
        }
        const key = this.getTransitionKey(coord.x, coord.y);
        // 生成和挖沙请求会预占空格，手动拖动必须遵守同一份落点占用状态。
        const isReservedBuildTarget = GameUtil.findNearestEmptyPos.includes(`${coord.x}-${coord.y}`);
        return (
            this.transitionLockKeys.has(key) ||
            (this.concurrentMoveHiddenCellCounts.get(key) || 0) > 0 ||
            isReservedBuildTarget
        );
    }

    private canHandoffConcurrentMoveAt(coord: BoardCoord) {
        const key = this.getTransitionKey(coord.x, coord.y);
        if (
            GameUtil.findNearestEmptyPos.includes(`${coord.x}-${coord.y}`) ||
            this.transitionLockKeys.has(key) ||
            (this.concurrentMoveHiddenCellCounts.get(key) || 0) <= 0
        ) {
            return false;
        }
        const gitemid = Number(this.gameModel.getBoard()?.[coord.y]?.[coord.x]?.gitemid || 0);
        if (!gitemid) {
            return false;
        }
        return Array.from(this.concurrentMoveVisuals.values()).some(visual =>
            visual.pieces.some(piece => piece.gitemid === gitemid),
        );
    }

    private canGuideClick(coord: BoardCoord) {
        const rule = this.getActiveGuideInteractionRule();
        if (!rule) {
            return true;
        }

        return this.isGuideCoordInCells(coord, rule.clickCells);
    }

    private canGuideDragStart(coord: BoardCoord) {
        if (this.getActiveGuideValue() === 4) {
            return this.isGuide4MergeSource(coord);
        }

        const rule = this.getActiveGuideInteractionRule();
        if (!rule) {
            return true;
        }

        if (rule.mergeOnly) {
            return this.isGuideMergeOnlyDragStart(coord, rule.dragCells);
        }

        return this.isGuideCoordInCells(coord, rule.dragCells);
    }

    private canGuideDrop(options: GuideDropOptions) {
        const { oldCoord, newCoord, canMergeTarget, isWarehouse = false } = options;
        if (this.getActiveGuideValue() === 4) {
            return this.isGuide4MergeSource(oldCoord) && this.isGuide4MergeTarget(newCoord) && canMergeTarget;
        }

        const rule = this.getActiveGuideInteractionRule();
        if (!rule) {
            return true;
        }
        if (isWarehouse) {
            return (
                !rule.mergeOnly && rule.warehouseEnabled === true && this.isGuideCoordInCells(oldCoord, rule.dragCells)
            );
        }
        if (newCoord.x === -1 || newCoord.y === -1) {
            return false;
        }
        if (oldCoord.x === newCoord.x && oldCoord.y === newCoord.y) {
            return false;
        }
        if (rule.mergeOnly) {
            return (
                this.isGuideMergeOnlyDragStart(oldCoord, rule.dragCells) &&
                this.isGuideMergeOnlyDropTarget(newCoord, rule.dragCells) &&
                canMergeTarget
            );
        }

        return this.isGuideCoordInCells(oldCoord, rule.dragCells) && this.isGuideCoordInCells(newCoord, rule.dragCells);
    }

    private clearGuideBlockedClick(selection: SelectedCell) {
        const clickRecordKey = this.getClickRecordKey(selection);
        const record = this.clickRecords.get(clickRecordKey);
        if (record?.timer) {
            clearTimeout(record.timer);
        }
        this.clickRecords.delete(clickRecordKey);
        this.setSelectionSelectedActive(selection, false);
        this.setSelectedCell(undefined);
        this.gameModel.setPrevGamePos(-1, -1);
        this.gameModel.setCurrGamePos(-1, -1);
        this.emitUI(UIEventName.UIGame_setBottomDetail);
        const revokeNode = this.getChildByUrl('bottom/revoke');
        if (revokeNode) {
            revokeNode.active = false;
        }
    }

    private getBoardEffect() {
        if (!this.boardEffect) {
            this.boardEffect = new GameBoardEffect(this, itemId => Number(this.TbItem.get(itemId)?.level || 0));
        }
        return this.boardEffect;
    }

    private isMistHalfMaskGeneratorCell(cell?: PieceJson) {
        if (this.gameCreateType !== 'mist' || !cell) {
            return false;
        }
        const itemId = Number(cell.item || 0);
        const tbItem = this.TbItem.get(itemId);
        if (tbItem?.cate !== ItemCate.Generator) {
            return false;
        }
        const tbGenerator = this.TbGeneratorData.get(itemId);
        if (tbGenerator?.type !== 12) {
            return false;
        }
        const maxNum = this.getGeneratorTtlAmount(itemId);
        return maxNum > 0 && Number(cell.num || 0) <= maxNum;
    }

    private isMistDigMaskCell(cell?: PieceJson) {
        return (
            this.gameCreateType === 'mist' &&
            !!cell &&
            Number(cell.gitemid || 0) > 0 &&
            Number(cell.num || 0) > 0 &&
            Number(cell.shade || 0) !== 1 &&
            (cell.mask === 2 || this.isMistHalfMaskGeneratorCell(cell))
        );
    }

    init(options: TouchMoveInitOptions) {
        const {
            gameModel,
            gameCreateType = 'normal',
            refreshTaskMapAfterVisualRelease,
            refreshTaskMapAfterMerge,
            predictMergeTaskBgVisible,
            predictTaskOkVisible,
            refreshBubbleBreathAfterClick,
            setGeneratorEffectsSuppressed,
        } = options;
        this.gameModel = gameModel;
        this.gameCreateType = gameCreateType;
        this.mistDataModel = gameCreateType === 'mist' ? options.mistDataModel : undefined;
        this.mistItemDocument = gameCreateType === 'mist' ? options.mistItemDocument : undefined;
        this.refreshTaskMapAfterVisualRelease = refreshTaskMapAfterVisualRelease;
        this.refreshTaskMapAfterMerge = refreshTaskMapAfterMerge;
        this.refreshBubbleBreathAfterClick = refreshBubbleBreathAfterClick;
        this.predictMergeTaskBgVisible = predictMergeTaskBgVisible;
        this.predictTaskOkVisible = predictTaskOkVisible;
        this.setGeneratorEffectsSuppressed = setGeneratorEffectsSuppressed;
        this.TbItem = this.getItemTable(gameCreateType);
        this.TbGeneratorData = this.getGeneratorTable(gameCreateType);
        this.mergeHintController?.dispose();
        this.mergeHintController = new UIGameMergeHintController({
            owner: this,
            gameCreateType,
            mistClickHint: options.mistClickHint,
            getBoard: () => this.gameModel.getBoard(),
            isPendingOrderBoardCoord: coord => this.isPendingOrderBoardCoord(coord),
            getBoardCellPosition: (x, y) => this.getBoardCellDragLayerPosition(x, y),
            getItemNode: (x, y) => this.getItemNodeByCoord(x, y),
            getTopItemIconNode: (x, y) => this.getTopItemIconNodeByCoord(x, y),
            canMergeHintPair: (first, second) =>
                this.canShowMergePreview(first, second) || this.canShowMergePreview(second, first),
            isBusy: () => this.isBoardBusy(),
            requestIdleTargetHint: target =>
                this.emitUI(UIControllerName.UIGameGuide, {
                    id: 0,
                    guideTable: UIGameGuideTable.TBGuide,
                    idleTargetHint: target,
                }),
        });
        this.setWarehouseHotAreaActive(false);
        if (this.pieceCreate) {
            this.pieceCreate.init(gameModel, gameCreateType);
        }
    }

    /** 初始化依赖，并提前把拖拽层准备好。 */
    onLoad() {
        super.onLoad();
        this.clickRecords = new Map();
        // 优先复用已经挂好的组件，避免反复 addComponent 导致组件越来越多。
        this.pieceCreate = this.getComponent(PieceCreate) || this.addComponent(PieceCreate);
        this.pieceCreate.init(this.gameModel, this.gameCreateType);
        this.touchCoincide = this.getComponent(TouchCoincide) || this.addComponent(TouchCoincide);
        this.ensureDragLayer();
        this.addUIEventListener(UIEventName.UIGame_revokeSelect, this.revokeSelect, this);
        this.addUIEventListener(UIEventName.UIGame_rollbackBoardTransition, this.rollbackBoardTransition, this);
        this.addUIEventListener(UIEventName.UIGame_playNearestMergeHint, this.onPlayNearestMergeHint, this);
    }

    protected onDestroy(): void {
        this.boardEffect?.clearAllTopEffectNodes();
        this.mistAutoFeedAnimating = false;
        this.clearDragInputState();
        this.clearMergeTransitionTouchProxy(true);
        this.clearConcurrentMoveTouchRuntimes(true);
        this.clearMergeRevealVisuals(false);
        this.mergeHintController?.dispose();
        this.mergeHintController = undefined;
        super.onDestroy();
    }

    /** 从 item 节点名里拆出 itemId 和棋盘坐标。改命名规则时这里也要一起改。 */
    private parseItemNodeMeta(node: cc.Node) {
        const [itemIdText = '0', yText = '-1', xText = '-1'] = node.name.split('-');
        return {
            itemId: Number(itemIdText),
            coord: {
                x: Number(xText),
                y: Number(yText),
            },
        };
    }

    /** 把点击到的 item 节点扩展成一份完整的“当前格子上下文”。 */
    private createSelectedCell(itemNode: cc.Node) {
        const meta = this.parseItemNodeMeta(itemNode);
        const bottomNode = this.getBoardBottomCellNode(meta.coord.x, meta.coord.y);
        const topNode = this.getBoardTopCellNode(meta.coord.x, meta.coord.y);
        const guid = this.gameModel.getBoard()?.[meta.coord.y]?.[meta.coord.x]?.guid;
        if (!bottomNode || !topNode || guid === undefined) {
            return undefined;
        }
        return {
            itemNode,
            bottomNode,
            topNode,
            selectedNode: itemNode.parent?.getChildByName(this.getSelectedNodeName()) || undefined,
            coord: meta.coord,
            itemId: meta.itemId,
            guid,
        } as SelectedCell;
    }

    /**
     * 统一维护当前选中格子，并顺手同步 `currNode/currNodeTop`。
     * 这两个字段还被部分旧流程使用，所以这里相当于一个兼容层。
     */
    private setSelectedCell(selection?: SelectedCell) {
        this.selectedCell = selection;
        this.currNode = selection?.itemNode;
        this.currNodeBottom = selection?.bottomNode;
        this.currNodeTop = selection?.topNode;
    }

    private clearFormalSelectedNodes(keepNode?: cc.Node) {
        const itemRoot = this.getChildByUrl('Root/Board/items');
        itemRoot?.children.forEach((group, y) => {
            group.children.forEach((cell, x) => {
                const selectedNode = cell.getChildByName(this.getSelectedNodeName());
                if (!selectedNode || selectedNode === keepNode) {
                    return;
                }
                this.setSelectedNodeVisible(selectedNode, false);
                this.hideMistEatTip(this.getBoardTopCellNode(x, y));
            });
        });
    }

    private restoreRecordedSelectedNode() {
        const [x, y] = this.gameModel.getPrevGamePos();
        if (x < 0 || y < 0) {
            this.clearFormalSelectedNodes();
            this.setSelectedCell(undefined);
            return;
        }
        this.refreshSelectedCellByCoord(x, y);
        this.setSelectedNodeActive({ x, y, active: true });
    }

    private getSelectedNodeByCoord(x: number, y: number) {
        const sessionSelection = this.dragSession?.selection;
        if (
            sessionSelection?.coord.x === x &&
            sessionSelection.coord.y === y &&
            sessionSelection.selectedNode &&
            cc.isValid(sessionSelection.selectedNode)
        ) {
            return sessionSelection.selectedNode;
        }
        return this.getBoardItemCellNode(x, y)?.getChildByName(this.getSelectedNodeName());
    }

    private setSelectedNodeActive(options: SelectedNodeActiveOptions) {
        const { x, y, active, playAnimation = true } = options;
        const selectedNode = this.getSelectedNodeByCoord(x, y);
        if (active) {
            this.clearFormalSelectedNodes(selectedNode);
        }
        this.setSelectedNodeVisible(selectedNode, active, playAnimation);
        if (!active) {
            this.hideMistEatTip(this.getBoardTopCellNode(x, y));
        }
    }

    private setSelectionSelectedActive(selection: SelectedCell | undefined, active: boolean, playAnimation = true) {
        const selectedNode = selection?.selectedNode;
        if (active) {
            this.clearFormalSelectedNodes(selectedNode);
        }
        this.setSelectedNodeVisible(selectedNode, active, playAnimation);
        if (!active) {
            this.hideMistEatTip(selection?.topNode);
        }
    }

    private setSelectedNodeVisible(selectedNode: cc.Node | undefined, active: boolean, playAnimation = true) {
        if (!selectedNode || !cc.isValid(selectedNode)) {
            return;
        }
        if (selectedNode.name === 'selected' || selectedNode.name === 'fogSelected') {
            GameBoardCellFactory.setPieceSelectedVisible(selectedNode, active, playAnimation);
            return;
        }
        if (!active) {
            cc.Tween.stopAllByTarget(selectedNode);
            selectedNode.setScale(1, 1);
            selectedNode.opacity = 255;
            selectedNode.active = false;
            return;
        }
        selectedNode.active = true;
        selectedNode.setScale(1, 1);
        selectedNode.opacity = 255;
    }

    private isTopItemIconNode(node?: cc.Node): boolean {
        return !!(node && cc.isValid(node) && node.name === 'itemIcon');
    }

    private isFormalBoardItemNode(node?: cc.Node): boolean {
        if (!node || !cc.isValid(node) || (!node.name.includes('itemC') && !node.name.includes('ItemC'))) {
            return false;
        }
        const itemCell = node.parent;
        const rowGroup = itemCell?.parent;
        return (
            !!itemCell &&
            /^piece\d+$/.test(itemCell.name) &&
            !!rowGroup &&
            /^group\d+$/.test(rowGroup.name) &&
            rowGroup.parent?.name === 'items'
        );
    }

    private resetFormalBoardItemPosition(node?: cc.Node) {
        if (node && cc.isValid(node) && this.isFormalBoardItemNode(node)) {
            node.setPosition(0, 0);
        }
    }

    private resetTopItemIconTransform(node?: cc.Node) {
        if (!node || !cc.isValid(node) || !this.isTopItemIconNode(node)) {
            return;
        }
        const breathNode = node as BubbleBreathNode;
        if (breathNode.__bubbleBreathTween) {
            breathNode.__bubbleBreathTween.stop();
            breathNode.__bubbleBreathTween = undefined;
        }
        cc.Tween.stopAllByTarget(node);
        node.active = true;
        node.setPosition(0, 0);
        node.setContentSize(0, 0);
        node.setScale(1, 1);
        node.opacity = 255;
        breathNode.__bubbleBreathBaseScaleX = 1;
        breathNode.__bubbleBreathBaseScaleY = 1;
        breathNode.__bubbleBreathBaseY = 0;
    }

    private resetTopPieceVisual(topNode?: cc.Node, restoreOpacity = false) {
        if (!topNode || !cc.isValid(topNode)) {
            return;
        }
        // itemIcon 的局部变换和气泡呼吸由 maps 刷新链路维护，拖动层只处理 top 根节点。
        cc.Tween.stopAllByTarget(topNode);
        topNode.setScale(1, 1);
        if (restoreOpacity) {
            this.setTopNodeOpacity(topNode, 255);
        }
    }

    private resetPieceAnimationNode(node: cc.Node) {
        if (this.isTopItemIconNode(node)) {
            this.resetTopItemIconTransform(node);
            return;
        }
        cc.Tween.stopAllByTarget(node);
        this.resetFormalBoardItemPosition(node);
        node.setScale(1, 1);
    }

    private isPieceLaunchingGenerator(selection: SelectedCell | undefined) {
        if (!selection) {
            return false;
        }
        const itemData = this.TbItem.get(Number(selection.itemId));
        if (itemData?.cate !== ItemCate.Generator && itemData?.cate !== ItemCate.eatGen) {
            return false;
        }
        const generatorType = Number(this.TbGeneratorData.get(Number(selection.itemId))?.type || 0);
        return generatorType !== 6 && generatorType !== 7 && !this.isMistNoClickGenerator(selection.itemId);
    }

    private playSelectedPieceClickScale(selection: SelectedCell | undefined) {
        const itemNode = selection?.itemNode;
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }

        const topStateNode = this.getSelectedTopStateClickScaleNode(selection);
        if (topStateNode?.name === 'bubble') {
            this.stopBubbleBreathForClick(itemNode.parent);
        }

        const pressDuration = 0.1;
        if (this.isPieceLaunchingGenerator(selection)) {
            selection.generatorPieceFlightReadyAt = Date.now() + pressDuration * 1000;
        }

        if (GameBoardEffect.isEffectDisabled()) {
            if (this.isPieceLaunchingGenerator(selection)) {
                selection.generatorPieceFlightReadyAt = Date.now();
            }
            this.getItemAnimationNodes(itemNode).forEach(node => this.resetPieceAnimationNode(node));
            if (topStateNode && cc.isValid(topStateNode)) {
                const clickScaleNode = topStateNode as PieceClickScaleNode;
                clickScaleNode.__pieceClickScaleTween?.stop();
                clickScaleNode.__pieceClickScaleTween = undefined;
                cc.Tween.stopAllByTarget(topStateNode);
                topStateNode.setScale(1, 1);
            }
            this.restoreBubbleBreathAfterClick(selection);
            return;
        }

        this.getItemAnimationNodes(itemNode).forEach(node => {
            this.resetPieceAnimationNode(node);
            cc.tween(node)
                .to(pressDuration, { scaleX: 0.83, scaleY: 0.85 }, { easing: 'quadIn' })
                .to(0.2, { scaleX: 1.15, scaleY: 1.2 }, { easing: 'backOut' })
                .to(0.2, { scaleX: 1, scaleY: 1.05 }, { easing: 'sineOut' })
                .to(0.15, { scaleX: 1.05, scaleY: 1.08 }, { easing: 'sineOut' })
                .to(0.2, { scaleX: 1, scaleY: 1 }, { easing: 'quadIn' })
                .call(() => {
                    if (cc.isValid(node)) {
                        this.resetPieceAnimationNode(node);
                    }
                    if (!topStateNode) {
                        this.restoreBubbleBreathAfterClick(selection);
                    }
                })
                .start();
        });

        if (topStateNode) {
            const clickScaleNode = topStateNode as PieceClickScaleNode;
            clickScaleNode.__pieceClickScaleTween?.stop();
            this.stopBubbleBreathForClick(topStateNode);
            topStateNode.setScale(1, 1);
            const clickScaleTween = cc
                .tween(topStateNode)
                .to(pressDuration, { scaleX: 0.83, scaleY: 0.85 }, { easing: 'quadIn' })
                .to(0.2, { scaleX: 1.15, scaleY: 1.2 }, { easing: 'backOut' })
                .to(0.2, { scaleX: 1, scaleY: 1.05 }, { easing: 'sineOut' })
                .to(0.15, { scaleX: 1.05, scaleY: 1.08 }, { easing: 'sineOut' })
                .to(0.2, { scaleX: 1, scaleY: 1 }, { easing: 'quadIn' })
                .call(() => {
                    if (!cc.isValid(topStateNode)) {
                        return;
                    }
                    topStateNode.setScale(1, 1);
                    if (clickScaleNode.__pieceClickScaleTween === clickScaleTween) {
                        clickScaleNode.__pieceClickScaleTween = undefined;
                    }
                    this.restoreBubbleBreathAfterClick(selection);
                });
            clickScaleNode.__pieceClickScaleTween = clickScaleTween;
            clickScaleTween.start();
        }
    }

    private getSelectedTopStateClickScaleNode(selection: SelectedCell | undefined) {
        if (!selection) {
            return undefined;
        }
        const pieceType = Number(this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x]?.type || 0);
        if (pieceType !== ChessType.bubble && pieceType !== ChessType.ice) return undefined;
        const stateNodeName = pieceType === ChessType.bubble ? 'bubble' : 'ice';
        const stateNode = this.getTopItemIconNode(selection.topNode)?.getChildByName(stateNodeName);
        return stateNode && cc.isValid(stateNode) && stateNode.active ? stateNode : undefined;
    }

    private resetSelectedTopStateClickScale(selection: SelectedCell | undefined) {
        const stateNode = this.getSelectedTopStateClickScaleNode(selection) as PieceClickScaleNode | undefined;
        if (!stateNode) {
            return;
        }
        stateNode.__pieceClickScaleTween?.stop();
        stateNode.__pieceClickScaleTween = undefined;
        stateNode.setScale(1, 1);
        this.restoreBubbleBreathAfterClick(selection);
    }

    private stopBubbleBreathForClick(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const breathNode = node as BubbleBreathNode;
        breathNode.__bubbleBreathTween?.stop();
        breathNode.__bubbleBreathTween = undefined;
        node.setScale(breathNode.__bubbleBreathBaseScaleX ?? 1, breathNode.__bubbleBreathBaseScaleY ?? 1);
        node.y = breathNode.__bubbleBreathBaseY ?? node.y;
    }

    private restoreBubbleBreathAfterClick(selection: SelectedCell | undefined) {
        if (!selection) {
            return;
        }
        const pieceType = Number(this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x]?.type || 0);
        if (pieceType === ChessType.bubble) {
            this.refreshBubbleBreathAfterClick?.(selection.coord.x, selection.coord.y);
        }
    }

    private getBoardItemCellNode(x: number, y: number) {
        const group = GameBoardCellFactory.getRowGroup(this.getChildByUrl('Root/Board/items'), y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardTopCellNode(x: number, y: number) {
        const group = GameBoardCellFactory.getRowGroup(this.getChildByUrl('Root/Board/top'), y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardTopEffectCellNode(x: number, y: number) {
        const group = GameBoardCellFactory.getRowGroup(this.getChildByUrl('Root/Board/topEffect'), y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardBottomCellNode(x: number, y: number) {
        const group = GameBoardCellFactory.getRowGroup(this.getChildByUrl('Root/Board/bottom'), y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getTaskBgNode(x: number, y: number) {
        return this.getBoardBottomCellNode(x, y)?.getChildByName('taskBg') || undefined;
    }

    private getTaskOkNodeFromNodes(itemNode?: cc.Node, topNode?: cc.Node) {
        return (
            this.getTopItemIconNode(topNode)?.getChildByName('taskOK') ||
            itemNode?.getChildByName('taskOK') ||
            topNode?.getChildByName('taskOK') ||
            undefined
        );
    }

    private getTaskOkNode(x: number, y: number) {
        return this.getTaskOkNodeFromNodes(this.getItemNodeByCoord(x, y), this.getBoardTopCellNode(x, y));
    }

    private setTaskOkNodeVisible(taskOkNode: cc.Node | undefined, visible: boolean, scale = 1) {
        if (!taskOkNode || !cc.isValid(taskOkNode)) {
            return;
        }
        const widget = taskOkNode.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }
        cc.Tween.stopAllByTarget(taskOkNode);
        taskOkNode.stopAllActions();
        taskOkNode.active = visible;
        taskOkNode.setScale(scale, scale);
        taskOkNode.angle = 0;
        this.setNodeTreeOpacity(taskOkNode, 255);
    }

    private getTopItemIconNode(topNode: cc.Node | undefined) {
        return topNode?.getChildByName('itemIcon') || undefined;
    }

    private getTopItemIconNodeByCoord(x: number, y: number) {
        return this.getTopItemIconNode(this.getBoardTopCellNode(x, y));
    }

    private showMistEatTip(selection: SelectedCell) {
        const piece = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        if (this.gameCreateType !== 'mist' || !this.canMistFeedPiece(piece)) {
            return;
        }

        const eatNode = this.getTopItemIconNode(selection.topNode)?.getChildByName('eat');
        const tipNode = eatNode?.getChildByName('tip');
        if (!eatNode || !tipNode || !cc.isValid(eatNode) || !cc.isValid(tipNode)) {
            return;
        }

        eatNode.active = true;
        cc.Tween.stopAllByTarget(tipNode);
        tipNode.active = true;
        cc.tween(tipNode)
            .delay(this.mistEatTipDuration)
            .call(() => {
                if (cc.isValid(tipNode)) {
                    tipNode.active = false;
                }
            })
            .start();
    }

    private hideMistEatTip(topNode: cc.Node | undefined) {
        const tipNode = this.getTopItemIconNode(topNode)?.getChildByName('eat')?.getChildByName('tip');
        if (!tipNode || !cc.isValid(tipNode)) {
            return;
        }
        cc.Tween.stopAllByTarget(tipNode);
        tipNode.active = false;
    }

    private getItemAnimationNodes(itemNode?: cc.Node) {
        const nodes: cc.Node[] = [];
        if (itemNode && cc.isValid(itemNode)) {
            nodes.push(itemNode);
        }
        return nodes;
    }

    private setItemCellOpacity(itemNode: cc.Node | undefined, opacity: number) {
        if (!itemNode || !cc.isValid(itemNode)) return;
        itemNode.opacity = opacity;
        itemNode.children.forEach(child => {
            if (!cc.isValid(child)) return;
            child.opacity = opacity;
        });
        const selectedNodeName = this.getSelectedNodeName();
        const selectedNode =
            itemNode.name.includes('itemC') || itemNode.name.includes('ItemC')
                ? itemNode.parent?.getChildByName(selectedNodeName)
                : itemNode.getChildByName(selectedNodeName);
        if (selectedNode && cc.isValid(selectedNode)) {
            selectedNode.opacity = opacity;
        }
    }

    private setBoardPieceOpacity(x: number, y: number, opacity: number) {
        this.setItemCellOpacity(this.getBoardItemCellNode(x, y), opacity);
        this.setTopNodeOpacity(this.getBoardTopCellNode(x, y), opacity);
    }

    private restoreSpecialDragDimmedPieces() {
        const board = this.gameModel.getBoard();
        this.specialDragHintState.dimmedKeys.forEach(key => {
            const [yText, xText] = key.split('-');
            const x = Number(xText);
            const y = Number(yText);
            this.setBoardPieceOpacity(x, y, 255);
            if (board?.[y]?.[x]?.item === Items.universal) {
                GameBoardEffect.setUniversalGemTopEffectActive(this.getBoardTopEffectCellNode(x, y), true);
            }
        });
        this.specialDragHintState.dimmedKeys.clear();
    }

    private restoreSpecialDragTargetEffects() {
        this.stopSpecialDragHintReplay();
        this.specialDragHintState.targets.forEach(target => {
            this.getBoardEffect().stopCellEffect(target.x, target.y, 'FX_jiandao');
            this.getBoardEffect().stopCellEffect(target.x, target.y, 'FX_jiantou');
            GameBoardEffect.setUniversalGemTopEffectActive(
                this.getBoardTopEffectCellNode(target.x, target.y),
                target.keepUniversalEffect,
            );
        });
        this.specialDragHintState.targets.length = 0;
    }

    private stopSpecialDragHintReplay() {
        const replayCallback = this.specialDragHintState.replayCallback;
        if (!replayCallback) {
            return;
        }
        this.unschedule(replayCallback);
        this.specialDragHintState.replayCallback = undefined;
    }

    private playSpecialDragTargetEffects() {
        if (!this.specialDragHintState.active) {
            return;
        }
        this.specialDragHintState.targets.forEach(target => {
            void this.getBoardEffect().playCellEffectOnce(target.x, target.y, target.effectName);
        });
    }

    private startSpecialDragHintReplay() {
        this.stopSpecialDragHintReplay();
        this.playSpecialDragTargetEffects();
        if (this.specialDragHintState.targets.length <= 0) {
            return;
        }
        const replayCallback = () => this.playSpecialDragTargetEffects();
        this.specialDragHintState.replayCallback = replayCallback;
        this.schedule(replayCallback, this.specialDragHintReplayInterval);
    }

    private clearSpecialDragBoardHints() {
        const wasActive = this.specialDragHintState.active;
        if (wasActive) {
            this.getBoardEffect().clearAllTopEffectNodes();
        }
        this.restoreSpecialDragTargetEffects();
        this.restoreSpecialDragDimmedPieces();
        this.specialDragHintState.active = false;
        if (wasActive) {
            this.setGeneratorEffectsSuppressed?.(false);
        }
    }

    private restoreCurrentSelectedNode() {
        this.restoreRecordedSelectedNode();
    }

    /** 按下时先记住起点；只有真的拖够距离后，才会进入拖拽阶段。 */
    private createDragSession(selection: SelectedCell, collectFactoryOnClick = false) {
        const startPos = selection.itemNode.getPosition();
        this.dragSession = {
            selection,
            sourceGitemid: Number(this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x]?.gitemid || 0),
            collectFactoryOnClick,
            phase: 'pressed',
            startPos: cc.v2(startPos.x, startPos.y),
            currentPos: cc.v2(startPos.x, startPos.y),
            accumulatedDelta: cc.v2(),
            input: {
                pending: false,
                deltaX: 0,
                deltaY: 0,
                pointerX: 0,
                pointerY: 0,
                hasPointer: false,
                designScale: 0,
                warehouseEnabled: false,
                warehouseRect: null,
            },
        };
    }

    private prepareDragInputState(session: DragSession) {
        this.clearPendingTouchMove(session);
        const designScale = util.setDesignResolution(false);
        session.input.designScale = designScale > 0 ? designScale : 1;
        session.input.warehouseEnabled = this.isWarehouseEnabled();
        const warehouseNode = session.input.warehouseEnabled ? this.getChildByUrl('bottom/warehouse') : null;
        session.input.warehouseRect = warehouseNode ? this.getNodeDragLayerRect(warehouseNode, 20) : null;
    }

    private clearPendingTouchMove(session = this.dragSession) {
        if (!session) {
            return;
        }
        session.input.pending = false;
        session.input.deltaX = 0;
        session.input.deltaY = 0;
        session.input.pointerX = 0;
        session.input.pointerY = 0;
        session.input.hasPointer = false;
    }

    private clearDragInputState(session = this.dragSession) {
        if (!session) {
            return;
        }
        this.clearPendingTouchMove(session);
        session.input.designScale = 0;
        session.input.warehouseEnabled = false;
        session.input.warehouseRect = null;
    }

    private queueTouchMove(event: TouchEventLike, includeDelta = true) {
        const input = this.dragSession?.input;
        if (!input) {
            return;
        }
        let hasInput = false;
        if (includeDelta && event.getDelta) {
            const delta = event.getDelta();
            input.deltaX += delta.x;
            input.deltaY += delta.y;
            hasInput = true;
        }
        const pointerWorldPos = event.getLocation?.();
        if (pointerWorldPos) {
            input.pointerX = pointerWorldPos.x;
            input.pointerY = pointerWorldPos.y;
            input.hasPointer = true;
            hasInput = true;
        }
        input.pending = input.pending || hasInput;
    }

    private recoverInvalidDragSource(): boolean {
        const session = this.dragSession;
        if (!session || session.phase === 'dropping' || this.gameCreateType !== 'normal') {
            return false;
        }
        const cell = this.gameModel.getBoard()?.[session.selection.coord.y]?.[session.selection.coord.x];
        if (
            Number(cell?.item || 0) === session.selection.itemId &&
            Number(cell?.gitemid || 0) > 0 &&
            Number(cell?.gitemid || 0) === session.sourceGitemid
        ) {
            return false;
        }

        try {
            this.cancelDragForBoardCells([session.selection.coord]);
        } finally {
            this.emitUI(UIEventName.UIGame_refreshBoard);
        }
        return true;
    }

    private flushPendingTouchMove() {
        if (this.recoverInvalidDragSource()) {
            return;
        }
        const session = this.dragSession;
        const input = session?.input;
        if (!session || !input?.pending) {
            return;
        }
        const delta = cc.v2(input.deltaX, input.deltaY);
        const pointerWorldPos = input.hasPointer ? cc.v2(input.pointerX, input.pointerY) : undefined;
        this.clearPendingTouchMove(session);
        this.handleTouchMove(delta, pointerWorldPos);
    }

    lateUpdate() {
        this.flushPendingTouchMove();
    }

    private isMistInfoMaskCell(selection: SelectedCell) {
        const cell = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        return this.isMistDigMaskCell(cell);
    }

    /** 棋盘刷新后，按坐标重新取一次正式节点，避免还拿着旧引用。 */
    private refreshSelectedCellByCoord(x: number, y: number) {
        const boardNode = this.getBoardItemCellNode(x, y);
        const itemNode = boardNode?.children.find(v => v.name.includes('itemC'));
        const selection = itemNode ? this.createSelectedCell(itemNode) : undefined;
        this.setSelectedCell(selection);
    }

    /** 确保拖拽层存在。拖拽和过渡动画都挂到这里，避免受原布局影响。 */
    private ensureDragLayer() {
        if (this.dragLayer && cc.isValid(this.dragLayer)) return;
        const boardNode = this.getChildByUrl('Root/Board');
        if (!boardNode) return;
        let dragLayer = boardNode.getChildByName('dragLayer');
        if (!dragLayer) {
            dragLayer = new cc.Node('dragLayer');
            boardNode.addChild(dragLayer);
        }
        dragLayer.width = boardNode.width;
        dragLayer.height = boardNode.height;
        dragLayer.setPosition(0, 0);
        dragLayer.zIndex = LayerZIndex.GameDragLayer;
        dragLayer.active = false;
        this.dragLayer = dragLayer;
        this.ensureDragAnimationLayers();
        this.refreshDragLayerVisibility();
    }

    private ensureDragSubLayer(name: string, zIndex: number) {
        if (!this.dragLayer) return undefined;
        let layer = this.dragLayer.getChildByName(name);
        if (!layer) {
            layer = new cc.Node(name);
            this.dragLayer.addChild(layer);
        }
        layer.width = this.dragLayer.width;
        layer.height = this.dragLayer.height;
        layer.setPosition(0, 0);
        layer.zIndex = zIndex;
        layer.active = true;
        return layer;
    }

    private ensureDragAnimationLayers() {
        if (!this.dragLayer) return;
        this.buildTransitionLayer = this.ensureDragSubLayer('buildTransitionLayer', 0);
        this.boardTransitionLayer = this.ensureDragSubLayer('boardTransitionLayer', 10);
        this.swapTransitionLayer = this.ensureDragSubLayer('swapTransitionLayer', 20);
        this.dragRuntimeLayer = this.ensureDragSubLayer('dragRuntimeLayer', 30);
    }

    private hasLayerChildren(layer?: cc.Node) {
        return !!(layer && cc.isValid(layer) && layer.childrenCount > 0);
    }

    private refreshDragLayerVisibility() {
        if (!this.dragLayer || !cc.isValid(this.dragLayer)) return;
        this.ensureDragAnimationLayers();
        const shouldShow =
            this.hasLayerChildren(this.dragRuntimeLayer) ||
            this.hasLayerChildren(this.boardTransitionLayer) ||
            this.hasLayerChildren(this.swapTransitionLayer) ||
            this.hasLayerChildren(this.buildTransitionLayer);
        if (shouldShow && this.dragLayer.parent) {
            this.dragLayer.setSiblingIndex(this.dragLayer.parent.childrenCount - 1);
        }
        this.dragLayer.active = shouldShow;
    }

    /** 获取任意节点的世界坐标，供不同父节点之间做坐标转换时复用。 */
    private getNodeWorldPosition(node: cc.Node) {
        const worldPos = node.parent.convertToWorldSpaceAR(node.getPosition());
        return cc.v2(worldPos.x, worldPos.y);
    }

    /** 把世界坐标转换到拖拽层坐标系，保证拖拽和吸附都用同一套参考系。 */
    private convertWorldToDragLayer(worldPos: cc.Vec2) {
        this.ensureDragLayer();
        if (!this.dragLayer) {
            return cc.v2(worldPos.x, worldPos.y);
        }
        const localPos = this.dragLayer.convertToNodeSpaceAR(worldPos);
        return cc.v2(localPos.x, localPos.y);
    }

    /** 直接获取节点在拖拽层坐标系里的位置。 */
    private getNodeDragLayerPosition(node: cc.Node) {
        return this.convertWorldToDragLayer(this.getNodeWorldPosition(node));
    }

    /** 计算原始 item 节点在拖拽层里的位置，用于无效拖拽时平滑回原格。 */
    private getOriginDragLayerPosition() {
        if (!this.dragSession) {
            return cc.v2();
        }
        if (!this.dragSession.originItemParent) {
            return cc.v2(this.dragSession.startPos.x, this.dragSession.startPos.y);
        }
        const worldPos = this.dragSession.originItemParent.convertToWorldSpaceAR(this.dragSession.startPos);
        return this.convertWorldToDragLayer(cc.v2(worldPos.x, worldPos.y));
    }

    /** 获取目标格子里 item 节点的中心点（拖拽层坐标），用于松手后的吸附动画。 */
    private getBoardCellDragLayerPosition(x: number, y: number) {
        const pieceNode = this.getBoardItemCellNode(x, y);
        if (!pieceNode) {
            return null;
        }
        const itemNode = pieceNode.children.find(v => v.name.includes('itemC')) || pieceNode;
        return this.getNodeDragLayerPosition(itemNode);
    }

    private getItemNodeByCoord(x: number, y: number) {
        const pieceNode = this.getBoardItemCellNode(x, y);
        return pieceNode?.children.find(v => v.name.includes('itemC'));
    }

    /** 获取目标格子 top 节点的中心点（拖拽层坐标），让顶层表现和 item 一起吸附。 */
    private getBoardCellTopDragLayerPosition(x: number, y: number) {
        const topNode = this.getBoardTopCellNode(x, y);
        if (!topNode) {
            return null;
        }
        return this.getNodeDragLayerPosition(topNode);
    }

    /** 获取仓库热区在拖拽层里的中心点，用于拖入仓库时的吸附动画。 */
    private getWarehouseDragLayerPosition() {
        if (!this.isWarehouseEnabled()) {
            return this.getOriginDragLayerPosition();
        }
        const warehouseNode = this.getWarehouseTargetNode() || this.getWarehouseHotAreaNode();
        if (!warehouseNode) {
            return this.getOriginDragLayerPosition();
        }
        return this.getNodeDragLayerPosition(warehouseNode);
    }

    private isWarehouseEnabled() {
        if (this.gameCreateType === 'mist') {
            return false;
        }
        const levelData = this.gameModel.TbLevel.get(this.gameModel.playerManager.level);
        return levelData?.lock?.includes(LevelLock.warehouse) || false;
    }

    private getWarehouseHotAreaNode() {
        if (!this.isWarehouseEnabled()) {
            return null;
        }
        return this.getChildByUrl('bottom/warehouseA');
    }

    private getWarehouseTargetNode() {
        if (!this.isWarehouseEnabled()) {
            return null;
        }
        return this.getChildByUrl('bottom/warehouse');
    }

    private getNodeDragLayerRect(node: cc.Node, padding = 0) {
        if (!node || !cc.isValid(node)) {
            return null;
        }

        const worldRect = node.getBoundingBoxToWorld();
        if (!worldRect || worldRect.width <= 0 || worldRect.height <= 0) {
            return null;
        }

        const leftBottom = this.convertWorldToDragLayer(cc.v2(worldRect.x, worldRect.y));
        const rightTop = this.convertWorldToDragLayer(
            cc.v2(worldRect.x + worldRect.width, worldRect.y + worldRect.height),
        );
        const x = Math.min(leftBottom.x, rightTop.x);
        const y = Math.min(leftBottom.y, rightTop.y);
        const width = Math.abs(rightTop.x - leftBottom.x);
        const height = Math.abs(rightTop.y - leftBottom.y);
        return cc.rect(x - padding, y - padding, width + padding * 2, height + padding * 2);
    }

    private setWarehouseHotAreaActive(active: boolean) {
        const warehouseNode = this.getChildByUrl('bottom/warehouseA');
        if (warehouseNode) {
            const warehouseEnabled = this.dragSession?.input.warehouseEnabled ?? this.isWarehouseEnabled();
            warehouseNode.active = warehouseEnabled && active;
        }
    }

    /**
     * 用棋盘相邻格的实际坐标差，反推出“走一格”的参考距离。
     * 这样即使后续格子尺寸调整，固定速度的手感也能自动跟着布局走。
     */
    private getBoardCellReferenceDistance() {
        if (this.boardCellDistanceCache && this.boardCellDistanceCache > 0) {
            return this.boardCellDistanceCache;
        }

        const startPos = this.getBoardCellDragLayerPosition(0, 0);
        const sampleDistances = [
            [startPos, this.getBoardCellDragLayerPosition(1, 0)],
            [startPos, this.getBoardCellDragLayerPosition(0, 1)],
        ]
            .map(([fromPos, toPos]) => {
                if (!fromPos || !toPos) return 0;
                const deltaX = toPos.x - fromPos.x;
                const deltaY = toPos.y - fromPos.y;
                return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            })
            .filter(distance => distance > 0);

        this.boardCellDistanceCache =
            sampleDistances.length > 0
                ? sampleDistances.reduce((sum, distance) => sum + distance, 0) / sampleDistances.length
                : this.fallbackBoardCellDistance;
        return this.boardCellDistanceCache;
    }

    /** 按棋盘距离把 tween 时长线性映射到指定区间。 */
    private getDistanceBasedDuration(options: DistanceBasedDurationOptions) {
        const { startPos, targetPos, minDuration = this.moveMinDuration, maxDuration = this.moveMaxDuration } = options;
        if (!startPos || !targetPos) {
            return 0;
        }
        const deltaX = targetPos.x - startPos.x;
        const deltaY = targetPos.y - startPos.y;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        if (distance <= 0) {
            return 0;
        }

        const minDistance = this.getBoardCellReferenceDistance();
        const board = this.gameModel.getBoard();
        const maxX = Math.max(0, (board?.[0]?.length || 1) - 1);
        const maxY = Math.max(0, (board?.length || 1) - 1);
        const cornerA = this.getBoardCellDragLayerPosition(0, 0);
        const cornerB = this.getBoardCellDragLayerPosition(maxX, maxY);
        const maxDeltaX = cornerA && cornerB ? cornerB.x - cornerA.x : 0;
        const maxDeltaY = cornerA && cornerB ? cornerB.y - cornerA.y : 0;
        const maxDistance = Math.sqrt(maxDeltaX * maxDeltaX + maxDeltaY * maxDeltaY);
        if (minDistance <= 0 || maxDistance <= minDistance) {
            return minDuration;
        }

        const ratio = Math.min(1, Math.max(0, (distance - minDistance) / (maxDistance - minDistance)));
        return minDuration + (maxDuration - minDuration) * ratio;
    }

    private getBuildFlightDurationByDistance(options: DistanceBasedDurationOptions) {
        const {
            startPos,
            targetPos,
            minDuration = this.buildFlightDuration,
            maxDuration = this.buildFlightMaxDuration,
        } = options;
        return this.getDistanceBasedDuration({ startPos, targetPos, minDuration, maxDuration });
    }

    /** top 层通常还有子节点，调透明度时要整棵一起处理。 */
    private setTopNodeOpacity(topNode: cc.Node | undefined, opacity: number) {
        if (!topNode || !cc.isValid(topNode)) return;
        this.setNodeTreeOpacity(topNode, opacity);
        const effectRoot = topNode.getChildByName('effect');
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = opacity > 0;
        }
    }

    /** bottom 层结构相对简单，拖拽时整棵一起调透明度即可。 */
    private setBottomNodeOpacity(bottomNode: cc.Node | undefined, opacity: number) {
        if (!bottomNode || !cc.isValid(bottomNode)) return;
        this.setNodeTreeOpacity(bottomNode, opacity);
    }

    private setBottomNodeOpacityPreservingTaskBg(bottomNode: cc.Node | undefined, opacity: number) {
        if (!bottomNode || !cc.isValid(bottomNode)) return;
        bottomNode.opacity = 255;
        bottomNode.children.forEach(child => {
            if (child.name !== 'taskBg') {
                this.setNodeTreeOpacity(child, opacity);
            }
        });
    }

    private setNodeTreeOpacity(node: cc.Node | undefined, opacity: number) {
        if (!node || !cc.isValid(node)) return;
        node.opacity = opacity;
        node.children.forEach(child => {
            this.setNodeTreeOpacity(child, opacity);
        });
    }

    private updateSpecialDragBoardHints(selection: SelectedCell) {
        if (selection.itemId !== Items.shears && selection.itemId !== Items.universal) {
            return;
        }
        this.restoreSpecialDragTargetEffects();
        this.restoreSpecialDragDimmedPieces();
        const board = this.gameModel.getBoard();
        const sourcePiece = board?.[selection.coord.y]?.[selection.coord.x];
        if (!sourcePiece) {
            return;
        }
        if (!this.specialDragHintState.active) {
            this.setGeneratorEffectsSuppressed?.(true);
        }
        this.specialDragHintState.active = true;
        board.forEach((row, y) => {
            row?.forEach((piece, x) => {
                if (!piece || !piece.item || (x === selection.coord.x && y === selection.coord.y)) {
                    return;
                }
                const isShears = selection.itemId === Items.shears;
                const canUseTarget = isShears
                    ? this.canShowShearsPreview(sourcePiece, piece)
                    : this.canShowUniversalPreview(sourcePiece, piece);
                const effectName = isShears ? 'FX_jiandao' : 'FX_jiantou';
                if (canUseTarget) {
                    this.specialDragHintState.targets.push({
                        x,
                        y,
                        effectName,
                        keepUniversalEffect: piece.item === Items.universal,
                    });
                    GameBoardEffect.setUniversalGemTopEffectActive(this.getBoardTopEffectCellNode(x, y), true);
                    return;
                }
                if (isShears) {
                    GameBoardEffect.setUniversalGemTopEffectActive(this.getBoardTopEffectCellNode(x, y), false);
                }
                this.setBoardPieceOpacity(x, y, this.specialDragDimOpacity);
                this.specialDragHintState.dimmedKeys.add(this.getTransitionKey(x, y));
            });
        });
        this.startSpecialDragHintReplay();
    }

    /** 正式进入拖拽态：item/top 都只移动影子，正式棋盘节点始终留在固定格子内。 */
    private beginDirectDrag() {
        const session = this.dragSession;
        const selection = session?.selection;
        if (!session || !selection || !selection.itemNode.parent) return false;
        if (session.originItemParent) {
            return (
                !!session.itemDragRoot &&
                cc.isValid(session.itemDragRoot) &&
                session.itemDragRoot.parent === this.dragRuntimeLayer &&
                !!session.itemShadow &&
                cc.isValid(session.itemShadow) &&
                session.itemShadow.parent === session.itemDragRoot &&
                selection.itemNode.parent === session.originItemParent
            );
        }

        this.ensureDragLayer();
        this.ensureDragAnimationLayers();
        const dragRuntimeLayer = this.dragRuntimeLayer;
        if (!this.dragLayer || !dragRuntimeLayer || !cc.isValid(dragRuntimeLayer)) {
            this.resetFormalBoardItemPosition(selection.itemNode);
            return false;
        }
        GameBoardEffect.stopWarehouseLeaveEffect(selection.topNode);
        const buildTransitionKey = this.getTransitionKey(selection.coord.x, selection.coord.y);
        if (this.hasBuildTransitionForKey(buildTransitionKey)) {
            this.forceFinishBuildTransition(buildTransitionKey);
        }
        GameBoardEffect.finishLuckyCreateRevealEffect(selection.itemNode, selection.topNode, selection.bottomNode);
        const selectedPiece = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        const handoffPiece = this.takeConcurrentMovePieceVisual(Number(selectedPiece?.gitemid || 0));
        const handoffItemPos =
            handoffPiece?.itemNode && cc.isValid(handoffPiece.itemNode)
                ? this.getNodeDragLayerPosition(handoffPiece.itemNode)
                : undefined;
        const handoffTopPos =
            handoffPiece?.topNode && cc.isValid(handoffPiece.topNode)
                ? this.getNodeDragLayerPosition(handoffPiece.topNode)
                : handoffItemPos;
        if (handoffPiece) {
            this.destroyConcurrentMoveVisualNodes(
                [handoffPiece.itemNode, handoffPiece.topNode].filter((node): node is cc.Node => !!node),
            );
        }
        this.resetPieceAnimationNode(selection.itemNode);
        this.resetSelectedTopStateClickScale(selection);
        this.setSelectionSelectedActive(selection, false);
        const dragPos = handoffItemPos || this.getNodeDragLayerPosition(selection.itemNode);
        const topDragPos = handoffTopPos || this.getNodeDragLayerPosition(selection.topNode);
        session.originItemParent = selection.itemNode.parent;
        const itemDragRoot = new cc.Node('dragItemRoot');
        dragRuntimeLayer.addChild(itemDragRoot);
        itemDragRoot.setPosition(dragPos);
        itemDragRoot.zIndex = LayerZIndex.GameDragItem;
        session.itemDragRoot = itemDragRoot;
        session.itemShadow = GameBoardCellFactory.createPieceVisual(selection.itemNode, true);
        itemDragRoot.addChild(session.itemShadow);
        session.itemShadow.setPosition(0, 0);
        session.itemShadow.zIndex = LayerZIndex.GameDragShadow;
        session.itemShadow.active = true;
        this.disableVisualInput(session.itemShadow);
        this.resetPieceAnimationNode(session.itemShadow);
        this.setItemCellOpacity(session.itemShadow, 255);
        this.setItemCellOpacity(selection.itemNode, 0);
        this.setBottomNodeOpacity(selection.bottomNode, 0);
        if (topDragPos) {
            if (session.topShadow) {
                session.topShadow.destroy();
                session.topShadow = undefined;
            }
            session.topShadow = GameBoardCellFactory.createPieceVisual(selection.topNode, true);
            if (selection.itemId === Items.universal) {
                GameBoardEffect.setUniversalGemTopEffectActive(session.topShadow, false);
            }
            session.topShadow.parent = dragRuntimeLayer;
            session.topShadow.setPosition(topDragPos);
            session.topShadow.zIndex = LayerZIndex.GameDragTopShadow;
            this.setTopNodeOpacity(session.topShadow, 255);
            const sourceTopEffectNode = this.getBoardTopEffectCellNode(selection.coord.x, selection.coord.y);
            GameBoardEffect.transferActiveTopEffect(selection.topNode, session.topShadow, 'FX_fsqsg');
            GameBoardEffect.transferActiveTopEffect(selection.topNode, session.topShadow, 'FX_bingxuedaiji');
            GameBoardEffect.transferActiveTopEffect(sourceTopEffectNode, session.topShadow, 'FX_wannengbaoshi');
            GameBoardEffect.transferActiveTopEffect(selection.topNode, session.topShadow, 'FX_manjijbbs');
            this.setTopNodeOpacity(selection.topNode, 0);
        }
        if (selection.itemId === Items.shears || selection.itemId === Items.universal) {
            this.updateSpecialDragBoardHints(selection);
            this.refreshDragLayerVisibility();
            return true;
        }
        //移动时判断
        this.refreshDragLayerVisibility();
        return true;
    }

    /** 把棋盘坐标转成内部 key，方便不同过渡流程共用同一套索引。 */
    private getTransitionKey(x: number, y: number) {
        return `${y}-${x}`;
    }

    private clearMergePreviewEffect(playEnd = true) {
        this.getBoardEffect().clearMergePreviewEffect(playEnd);
    }

    private playMergePreviewEffect(x: number, y: number) {
        this.getBoardEffect().playMergePreviewEffect(x, y);
    }

    private clearShearsPreviewEffect(playEnd = true) {
        this.getBoardEffect().clearShearsPreviewEffect(playEnd);
    }

    private playShearsPreviewEffect(x: number, y: number) {
        this.getBoardEffect().playShearsPreviewEffect(x, y);
    }

    private clearUniversalPreviewEffect(playEnd = true) {
        this.getBoardEffect().clearUniversalPreviewEffect(playEnd);
    }

    private playUniversalPreviewEffect(x: number, y: number) {
        this.getBoardEffect().playUniversalPreviewEffect(x, y);
    }

    private clearDragHebingPreviewEffect(piece?: PieceJson) {
        if (piece?.item === Items.shears) {
            this.clearShearsPreviewEffect();
        } else if (piece?.item === Items.universal) {
            this.clearUniversalPreviewEffect();
        } else {
            this.clearMergePreviewEffect();
        }
    }

    private isCommonPiece(piece?: PieceJson) {
        const type = Number(piece?.type || 0);
        return type === ChessType.Common || type === ChessType.luck || type === ChessType.superLuck;
    }

    private getMergeUpdateItemId(itemId: number) {
        const update = Number(this.TbItem.get(itemId)?.update || 0);
        return update > 0 ? update : 0;
    }

    private getPredictedMergeItemId(source?: PieceJson, target?: PieceJson) {
        if (!source || !target) {
            return 0;
        }
        if (source.item === target.item) {
            return this.getMergeUpdateItemId(target.item);
        }
        if (this.gameCreateType !== 'mist') {
            return 0;
        }

        const sourceCate = Number(this.TbItem.get(source.item)?.cate || 0);
        const targetCate = Number(this.TbItem.get(target.item)?.cate || 0);
        if (targetCate === ItemCate.eaten && this.canMistFeedPiece(source)) {
            return this.getMergeUpdateItemId(source.item);
        }
        if (sourceCate === ItemCate.eaten && this.canMistFeedPiece(target)) {
            return this.getMergeUpdateItemId(target.item);
        }
        return 0;
    }

    private isMistCate11Like(cate: number) {
        return cate === ItemCate.eatGen || cate === ItemCate.eatChess;
    }

    private canMistFeedPiece(piece?: PieceJson) {
        if (!piece) {
            return false;
        }
        const cate = Number(this.TbItem.get(piece.item)?.cate || 0);
        return cate === ItemCate.eatChess || (cate === ItemCate.eatGen && Number(piece.num) === 0);
    }

    private isMistCate11And13Merge(oldPiece?: PieceJson, newPiece?: PieceJson) {
        if (this.gameCreateType !== 'mist' || !oldPiece || !newPiece) {
            return false;
        }
        const oldCate = Number(this.TbItem.get(oldPiece.item)?.cate || 0);
        const newCate = Number(this.TbItem.get(newPiece.item)?.cate || 0);
        return (
            (newCate === ItemCate.eaten && this.canMistFeedPiece(oldPiece)) ||
            (oldCate === ItemCate.eaten && this.canMistFeedPiece(newPiece))
        );
    }

    private findNearestMistFeedSelection(targetSelection: SelectedCell) {
        const board = this.gameModel.getBoard();
        const targetPiece = board?.[targetSelection.coord.y]?.[targetSelection.coord.x];
        if (!targetPiece) {
            return undefined;
        }

        let nearestCoord: BoardCoord | undefined;
        let nearestDistance = Number.POSITIVE_INFINITY;
        board.forEach((row, y) => {
            row?.forEach((piece, x) => {
                const isVisibleFeed =
                    Number(piece?.item || 0) === Items.MistFeed &&
                    Number(piece?.shade || 0) !== 1 &&
                    Number(piece?.mask || 0) === 0;
                if (!isVisibleFeed || !this.canShowMergePreview(piece, targetPiece)) {
                    return;
                }
                const deltaX = x - targetSelection.coord.x;
                const deltaY = y - targetSelection.coord.y;
                const distance = deltaX * deltaX + deltaY * deltaY;
                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestCoord = { x, y };
                }
            });
        });

        if (!nearestCoord) {
            return undefined;
        }
        const itemNode = this.getItemNodeByCoord(nearestCoord.x, nearestCoord.y);
        return itemNode && cc.isValid(itemNode) ? this.createSelectedCell(itemNode) : undefined;
    }

    private startMistAutoFeed(targetSelection: SelectedCell) {
        const sourceSelection = this.findNearestMistFeedSelection(targetSelection);
        const targetPos = this.getBoardCellDragLayerPosition(targetSelection.coord.x, targetSelection.coord.y);
        if (!sourceSelection || !targetPos) {
            return false;
        }

        const { x: oldX, y: oldY } = sourceSelection.coord;
        const { x: newX, y: newY } = targetSelection.coord;
        this.setSelectedCell(sourceSelection);
        this.createDragSession(sourceSelection);
        if (!this.beginDirectDrag() || !this.dragSession) {
            this.restoreDraggedNode();
            this.setSelectedCell(targetSelection);
            this.setSelectionSelectedActive(targetSelection, true);
            return false;
        }

        this.dragSession.phase = 'dropping';
        this.mistAutoFeedAnimating = true;
        const board = this.gameModel.getBoard();
        const submitted = this.submitQueuedBoardMerge({
            sourceX: oldX,
            sourceY: oldY,
            targetX: newX,
            targetY: newY,
            sourceGitemid: Number(board?.[oldY]?.[oldX]?.gitemid || 0),
            targetGitemid: Number(board?.[newY]?.[newX]?.gitemid || 0),
        });
        this.mistAutoFeedAnimating = false;
        if (!submitted) {
            this.restoreDraggedNode();
            this.setSelectedCell(targetSelection);
            this.setSelectionSelectedActive(targetSelection, true);
        }
        return submitted;
    }

    private isMistSameCate11Or13Item(piece?: PieceJson) {
        if (this.gameCreateType !== 'mist' || !piece) {
            return false;
        }
        const cate = Number(this.TbItem.get(piece.item)?.cate || 0);
        return this.isMistCate11Like(cate) || cate === ItemCate.eaten;
    }

    private getChestGeneratorMergeInventoryBlock(
        oldPiece?: PieceJson,
        newPiece?: PieceJson,
    ): 'source' | 'target' | undefined {
        if (this.gameCreateType !== 'normal' || !oldPiece || !newPiece) {
            return undefined;
        }
        const canAttemptMerge =
            oldPiece.item === newPiece.item &&
            !!this.getMergeUpdateItemId(newPiece.item) &&
            newPiece.mask !== 2 &&
            newPiece.shade !== 1 &&
            this.isCommonPiece(oldPiece) &&
            this.isCommonPiece(newPiece);
        if (!canAttemptMerge || Number(this.TbGeneratorData.get(Number(newPiece.item))?.type || 0) !== 4) {
            return undefined;
        }
        const maxNum = this.getGeneratorTtlAmount(Number(newPiece.item));
        const canMergeChest = (piece: PieceJson) => {
            const num = Number(piece.num || 0);
            const isUnopened = Number(piece.end_time || 0) === 0 && num === 0;
            return isUnopened || (maxNum > 0 && num === maxNum);
        };
        if (!canMergeChest(oldPiece)) {
            return 'source';
        }
        if (!canMergeChest(newPiece)) {
            return 'target';
        }
        return undefined;
    }

    private canShowMergePreview(oldPiece?: PieceJson, newPiece?: PieceJson) {
        if (!oldPiece || !newPiece) {
            return false;
        }
        const canSameItemMerge =
            oldPiece.item === newPiece.item &&
            !!this.getMergeUpdateItemId(newPiece.item) &&
            !this.isMistSameCate11Or13Item(newPiece);
        const canMistCateMerge = this.isMistCate11And13Merge(oldPiece, newPiece);
        const chestGeneratorInventoryBlock = this.getChestGeneratorMergeInventoryBlock(oldPiece, newPiece);
        const canMergeSource =
            this.isCommonPiece(oldPiece) ||
            (this.gameCreateType === 'normal' && Number(oldPiece.type) === ChessType.ice);
        const canMergeTarget =
            this.isCommonPiece(newPiece) ||
            (this.gameCreateType === 'normal' && Number(newPiece.type) === ChessType.ice);
        return (
            (canSameItemMerge || canMistCateMerge) &&
            !chestGeneratorInventoryBlock &&
            newPiece.mask !== 2 &&
            newPiece.shade !== 1 &&
            canMergeSource &&
            canMergeTarget
        );
    }

    private getPieceName(id: number): string {
        const item = this.TbItem.get(id);
        if (!item) return '';
        return this.mistDataModel?.getFogName(item) ?? item.name;
    }

    private showMaxLevelMergeTip(oldPiece: PieceJson, newPiece: PieceJson, target: BoardCoord) {
        const itemName = this.getPieceName(newPiece.item);
        if (
            oldPiece.item !== newPiece.item ||
            !itemName ||
            this.getMergeUpdateItemId(newPiece.item) ||
            this.isMistSameCate11Or13Item(newPiece)
        ) {
            return;
        }
        const isMergePiece = (piece: PieceJson) =>
            this.isCommonPiece(piece) || (this.gameCreateType === 'normal' && Number(piece.type) === ChessType.ice);
        if (!isMergePiece(oldPiece) || !isMergePiece(newPiece)) {
            return;
        }
        const tipNode = this.getBoardItemCellNode(target.x, target.y);
        if (tipNode && cc.isValid(tipNode)) {
            this.emitUI(UIControllerName.UIController_uiCommonGameTip, {
                text: `${itemName}已经到最高等级啦！`,
                node: tipNode,
            });
        }
    }

    private canShowShearsPreview(oldPiece?: PieceJson, newPiece?: PieceJson) {
        if (!oldPiece || !newPiece || oldPiece.item !== Items.shears) {
            return false;
        }
        if (!this.hasAvailableEmptyCell()) {
            return false;
        }
        const newTbItem = this.TbItem.get(newPiece.item);
        const newTbGen = this.TbGeneratorData.get(newPiece.item);
        return (
            (!newTbGen || newTbGen?.type !== 4) &&
            !!newTbItem?.level &&
            Number(newTbItem.level) > 1 &&
            newPiece.mask === 0 &&
            Number(newPiece.type || 0) !== ChessType.bubble &&
            Number(oldPiece.type || 0) !== ChessType.bubble
        );
    }

    private hasAvailableEmptyCell() {
        const board = this.gameModel.getBoard();
        return board.some((row, y) =>
            row?.some(
                (cell, x) =>
                    cell?.mask === 0 &&
                    cell.item === 0 &&
                    !GameUtil.findNearestEmptyPos.includes(`${x}-${y}`) &&
                    (this.gameCreateType !== 'mist' || !this.isPendingOrderBoardCoord({ x, y })),
            ),
        );
    }

    private canShowUniversalPreview(oldPiece?: PieceJson, newPiece?: PieceJson) {
        if (!oldPiece || !newPiece || oldPiece.item !== Items.universal) {
            return false;
        }
        const newTbItem = this.TbItem.get(newPiece.item);
        const nextTbItem = this.TbItem.get(newPiece.item + 1);
        return (
            !!nextTbItem &&
            !!newTbItem &&
            (newTbItem.cate === ItemCate.Chess || newTbItem.cate === ItemCate.SynthesisProp) &&
            newPiece.mask !== 2 &&
            Number(newPiece.type || 0) !== ChessType.bubble &&
            Number(oldPiece.type || 0) !== ChessType.bubble
        );
    }

    private clearMergeHintEffect() {
        this.mergeHintController?.clearEffect();
    }

    private stopMergeHintLoop() {
        this.mergeHintController?.stopLoop();
    }

    public scheduleNearestMergeHint(delay = MergeHintDelay.BoardChange) {
        this.mergeHintController?.scheduleNearestMergeHint(delay);
    }

    private onPlayNearestMergeHint(data?: number | { delay?: number }) {
        return this.mergeHintController?.handlePlayNearestMergeHint(data) || false;
    }

    public playNearestMergeHint() {
        return this.mergeHintController?.playNearestMergeHint() || false;
    }

    private getGeneratorIdleHintTargetPriority(
        generatorData: TBGenerator,
        targetChesses: TBChess[],
        sourceChesses: TBChess[] = [],
    ): number {
        const chessTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
        const outputGroups = [generatorData.chess1, generatorData.chess2, generatorData.chess4, generatorData.chess8];
        let priority = 0;
        for (const target of targetChesses) {
            let hasTargetOutput = false;
            let hasOtherOutput = false;
            for (const group of outputGroups) {
                for (const output of group || []) {
                    if (output.num <= 0) continue;
                    const chess = chessTable.get(output.id);
                    if (chess?.series === target.series && chess.subseries === target.subseries) {
                        hasTargetOutput = true;
                    } else {
                        hasOtherOutput = true;
                    }
                }
            }
            if (hasTargetOutput) priority = Math.max(priority, hasOtherOutput ? 1 : 2);
        }
        if (priority > 0) return priority;
        return sourceChesses.length > 0 && this.getGeneratorIdleHintTargetPriority(generatorData, sourceChesses) > 0
            ? 1
            : 0;
    }

    private getIdleHintSourceGeneratorChesses(targetChesses: TBChess[]): TBChess[] {
        if (targetChesses.length === 0) return [];
        const chessTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
        const sourceChesses: TBChess[] = [];
        this.TbGeneratorData.forEach(generator => {
            const chess = chessTable.get(generator.id);
            if (chess && this.getGeneratorIdleHintTargetPriority(generator, targetChesses) > 0) {
                sourceChesses.push(chess);
            }
        });
        return sourceChesses;
    }

    public canHintMistCell(x: number, y: number): boolean {
        return (
            !this.isPendingOrderBoardCoord({ x, y }) &&
            !this.isBoardTransitionInteractionLocked({ x, y }) &&
            !this.hasPendingBuildTransitionAt(x, y)
        );
    }

    public getOperableGeneratorHintNode(): cc.Node | undefined {
        const board = this.gameModel.getBoard();
        if (this.gameCreateType !== 'mist' && !this.hasAvailableEmptyCell()) {
            return undefined;
        }
        const targetChesses = this.gameCreateType === 'normal' ? getUIGameIdleOrderTargetChesses('all') : [];
        const visibleTargetChesses = this.gameCreateType === 'normal' ? getUIGameIdleOrderTargetChesses('visible') : [];
        const sourceChesses = this.getIdleHintSourceGeneratorChesses(targetChesses);
        const visibleSourceChesses = this.getIdleHintSourceGeneratorChesses(visibleTargetChesses);
        const candidatesBySeries = new Map<number, { node: cc.Node; priority: number; level: number }>();
        let bestNode: cc.Node | undefined;
        let bestPriority = -1;
        let bestLevel = -1;
        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                const itemId = Number(cell?.item || 0);
                const itemData = this.TbItem.get(itemId);
                const generatorData = this.TbGeneratorData.get(itemId);
                const generatorType = Number(generatorData?.type || 0);
                const isGenerator = itemData?.cate === ItemCate.Generator || itemData?.cate === ItemCate.eatGen;
                if (
                    !cell ||
                    !isGenerator ||
                    !generatorData ||
                    generatorType === 0 ||
                    generatorType === 6 ||
                    generatorType === 7
                ) {
                    continue;
                }
                if (
                    Number(cell.mask || 0) !== 0 ||
                    Number(cell.shade || 0) === 1 ||
                    Number(cell.type || 0) === ChessType.bubble ||
                    Number(cell.num || 0) <= 0 ||
                    (this.gameCreateType === 'mist'
                        ? !this.canHintMistCell(x, y)
                        : this.isPendingOrderBoardCoord({ x, y }))
                ) {
                    continue;
                }
                if (generatorType === 4 && Number(cell.end_time || 0) >= currentTime) {
                    continue;
                }
                if (
                    this.gameCreateType === 'mist' &&
                    (cell.shade ||
                        this.isMistNoClickGenerator(itemId) ||
                        this.isMistDigMaskCell(cell) ||
                        !generatorData.chess1.length)
                ) {
                    continue;
                }
                const itemNode = this.getItemNodeByCoord(x, y);
                if (itemNode && cc.isValid(itemNode) && itemNode.activeInHierarchy) {
                    if (this.gameCreateType === 'mist' && itemNode.opacity === 0) continue;
                    if (this.gameCreateType !== 'normal') return itemNode;
                    const visiblePriority = this.getGeneratorIdleHintTargetPriority(
                        generatorData,
                        visibleTargetChesses,
                        visibleSourceChesses,
                    );
                    const priority =
                        visiblePriority > 0
                            ? visiblePriority + 2
                            : this.getGeneratorIdleHintTargetPriority(generatorData, targetChesses, sourceChesses);
                    const level = Number(generatorData.level || 0);
                    const seriesKey = generatorData.series || -itemId;
                    const previous = candidatesBySeries.get(seriesKey);
                    // 同系列有库存就优先最高等级，普通生成器的库存恢复计时不影响选择。
                    if (!previous || level > previous.level) {
                        candidatesBySeries.set(seriesKey, { node: itemNode, priority, level });
                    }
                }
            }
        }
        candidatesBySeries.forEach(candidate => {
            if (
                candidate.priority > bestPriority ||
                (candidate.priority === bestPriority && candidate.level > bestLevel)
            ) {
                bestPriority = candidate.priority;
                bestLevel = candidate.level;
                bestNode = candidate.node;
            }
        });
        return bestNode;
    }

    public getHighestGeneratorHintNode(series: number) {
        const targetSeries = Number(series || 0);
        const board = this.gameModel.getBoard();
        if (!targetSeries) {
            return undefined;
        }

        let bestNode: cc.Node | undefined;
        let bestLevel = -1;
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                const itemId = Number(cell?.item || 0);
                const itemData = this.TbItem.get(itemId);
                const generatorData = this.TbGeneratorData.get(itemId);
                const isGenerator = itemData?.cate === ItemCate.Generator || itemData?.cate === ItemCate.eatGen;
                if (
                    !cell ||
                    !isGenerator ||
                    !generatorData ||
                    generatorData.series !== targetSeries ||
                    generatorData.chess1.length === 0
                ) {
                    continue;
                }
                if (
                    Number(cell.mask || 0) !== 0 ||
                    Number(cell.shade || 0) === 1 ||
                    Number(cell.type || 0) === ChessType.bubble ||
                    Number(cell.type || 0) === ChessType.ice ||
                    Number(cell.num || 0) <= 0
                ) {
                    continue;
                }

                const itemNode = this.getItemNodeByCoord(x, y);
                const generatorLevel = Number(generatorData.level || 0);
                if (itemNode && cc.isValid(itemNode) && itemNode.activeInHierarchy && generatorLevel > bestLevel) {
                    bestLevel = generatorLevel;
                    bestNode = itemNode;
                }
            }
        }
        return bestNode;
    }

    public clearIdleHint() {
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
    }

    public setIdleHintBlocked(owner: object, blocked: boolean) {
        this.mergeHintController?.setIdleHintBlocked(owner, blocked);
    }

    private updateMergePreviewEffect(options: MergePreviewEffectOptions) {
        const { oldX, oldY, currentX, currentY, isWarehouse } = options;
        const board = this.gameModel.getBoard();
        const oldPiece = board?.[oldY]?.[oldX];
        if (isWarehouse) {
            this.clearDragHebingPreviewEffect(oldPiece);
            return;
        }
        const xPosArr = this.gameModel.getXPosArr();
        const yPosArr = this.gameModel.getYPosArr();
        const newX = this.touchCoincide.findIntervalLinearX(xPosArr, currentX);
        const newY = this.touchCoincide.findIntervalLinearY(yPosArr, currentY);
        if (newX === -1 || newY === -1 || (newX === oldX && newY === oldY)) {
            this.clearDragHebingPreviewEffect(oldPiece);
            return;
        }
        if (
            this.isPendingOrderBoardCoord({ x: oldX, y: oldY }) ||
            this.isPendingOrderBoardCoord({ x: newX, y: newY }) ||
            this.isBoardTransitionInteractionLocked({ x: oldX, y: oldY }) ||
            this.isBoardTransitionInteractionLocked({ x: newX, y: newY })
        ) {
            this.clearDragHebingPreviewEffect(oldPiece);
            return;
        }
        const newPiece = board?.[newY]?.[newX];
        if (this.canShowMergePreview(oldPiece, newPiece)) {
            this.playMergePreviewEffect(newX, newY);
        } else if (this.canShowShearsPreview(oldPiece, newPiece)) {
            this.playShearsPreviewEffect(newX, newY);
        } else if (this.canShowUniversalPreview(oldPiece, newPiece)) {
            this.playUniversalPreviewEffect(newX, newY);
        } else {
            this.clearDragHebingPreviewEffect(oldPiece);
        }
    }

    public playMergeLevelEffect(x: number, y: number, itemId: number) {
        this.getBoardEffect().playMergeLevelEffect(x, y, itemId);
    }

    /** 棋子进入目标格时播放落点特效。 */
    private playPieceFlyInEffect(topNode?: cc.Node, onFinished?: () => void) {
        this.getBoardEffect().playPieceFlyInEffect(topNode, onFinished);
    }

    private applyLuckyPieceFlightVisual(itemNode?: cc.Node) {
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }
        const spriteFrame = this.node.getChildByName('luckyFlightIcon')?.getComponent(cc.Sprite)?.spriteFrame;
        const sprite = itemNode.getComponent(cc.Sprite);
        if (!sprite || !spriteFrame) {
            itemNode.active = false;
            return;
        }
        itemNode.active = true;
        itemNode.opacity = 255;
        sprite.spriteFrame = spriteFrame;
    }

    /** 从棋盘格读取 build 起点，供生成器等“非拖拽链路”复用。 */
    public queueBuildTransitionFromCell(data: QueueBuildTransitionFromCellOptions) {
        const sourceItemPos = this.getBoardCellDragLayerPosition(data.sourceX, data.sourceY);
        if (!sourceItemPos) return false;
        const sourceTopPos = this.getBoardCellTopDragLayerPosition(data.sourceX, data.sourceY) || sourceItemPos;
        this.enqueueBuildTransition({
            sourceItemPos,
            sourceTopPos,
            targetX: data.targetX,
            targetY: data.targetY,
            finishCallback: data.finishCallback,
            mergeItemId: data.mergeItemId,
            options: data.options,
        });
        return true;
    }

    /** 外部如果已经算好了飞行动画起点，可以直接把数据塞进来。 */
    public queueBuildTransition(data: QueueBuildTransitionOptions) {
        this.enqueueBuildTransition({
            sourceItemPos: data.sourceItemPos,
            sourceTopPos: data.sourceTopPos,
            targetX: data.targetX,
            targetY: data.targetY,
            finishCallback: data.finishCallback,
            options: data.options,
        });
    }

    /** 外部如果拿到的是世界坐标，也可以直接登记 build 飞行动画。 */
    public queueBuildTransitionFromWorld(data: QueueBuildTransitionFromWorldOptions) {
        const sourceItemPos = this.convertWorldToDragLayer(data.sourceWorldPos);
        const sourceTopPos = this.convertWorldToDragLayer(data.sourceTopWorldPos || data.sourceWorldPos);
        this.enqueueBuildTransition({
            sourceItemPos,
            sourceTopPos,
            targetX: data.targetX,
            targetY: data.targetY,
            finishCallback: data.finishCallback,
            options: data.options,
        });
    }

    /** 记录一次 build 飞行动画；同一目标格只保留最后一次，避免重复播放。 */
    private enqueueBuildTransition(data: EnqueueBuildTransitionOptions) {
        const key = this.getTransitionKey(data.targetX, data.targetY);
        const replacedTransition = this.pendingBuildTransitions.find(transition => transition.key === key);
        let queuedFinishCallback = data.finishCallback;
        let finishCallbackAfterRefresh = data.options?.finishCallbackAfterRefresh === true;
        let finishCallbackAfterReveal = data.options?.finishCallbackAfterReveal === true;
        if (replacedTransition?.finishCallback) {
            const replacedFinishCallback = replacedTransition.finishCallback;
            queuedFinishCallback = () => {
                replacedFinishCallback();
                data.finishCallback?.();
            };
            finishCallbackAfterRefresh =
                finishCallbackAfterRefresh || replacedTransition.finishCallbackAfterRefresh === true;
            finishCallbackAfterReveal =
                finishCallbackAfterReveal || replacedTransition.finishCallbackAfterReveal === true;
        }
        if (this.hasBuildTransitionForKey(key)) {
            this.forceFinishBuildTransition(key, undefined, false);
        }
        this.nextBuildRevealToken(key);
        this.pendingBuildTransitions = this.pendingBuildTransitions.filter(v => v.key !== key);
        this.pendingBuildTransitions.push({
            key,
            onArrived: data.options?.onArrived,
            targetX: data.targetX,
            targetY: data.targetY,
            sourceItemPos: cc.v2(data.sourceItemPos.x, data.sourceItemPos.y),
            sourceTopPos: cc.v2(data.sourceTopPos.x, data.sourceTopPos.y),
            finishCallback: queuedFinishCallback,
            mergeItemId: data.mergeItemId,
            trailEffect: data.options?.trailEffect === true,
            trailEffectPath: data.options?.trailEffectPath,
            flightMinDuration: data.options?.flightMinDuration,
            flightMaxDuration: data.options?.flightMaxDuration,
            centerSettleDuration: data.options?.centerSettleDuration,
            generatorPieceFlight: data.options?.generatorPieceFlight === true,
            generatorPieceFlightReadyAt: data.options?.generatorPieceFlightReadyAt,
            rewardPieceFlightScale: data.options?.rewardPieceFlightScale === true,
            pieceFlightProfile: data.options?.pieceFlightProfile,
            chestOrderPieceFlight: data.options?.chestOrderPieceFlight === true,
            taskOkVisible: data.options?.taskOkVisible,
            skipMergeLevelEffect: data.options?.skipMergeLevelEffect === true,
            mergeRevealRequestId: data.options?.mergeRevealRequestId,
            finishCallbackAfterRefresh,
            finishCallbackAfterReveal,
            luckyPieceFlight: data.options?.luckyPieceFlight === true,
            pieceEffectFlight: data.options?.pieceEffectFlight,
        });
        this.buildRevealNodes.delete(key);
        this.destroyBuildShadowNodes(key);
        this.runningBuildTransitionKeys.delete(key);
        this.refreshDragLayerVisibility();
    }

    /** 把 build 过程中暂时隐藏的正式节点重新显示出来。 */
    private hideBuildItemChildNodes(itemNode?: cc.Node) {
        if (!itemNode || !cc.isValid(itemNode)) {
            return undefined;
        }
        const states = itemNode.children.map((child: cc.Node) => ({
            name: child.name,
            node: child,
            active: child.active,
            opacity: child.opacity,
        }));
        itemNode.children.forEach((child: cc.Node) => {
            child.opacity = 0;
        });
        return states;
    }

    private restoreBuildItemChildNodes(
        itemNode?: cc.Node,
        states?: BuildItemStateNodeState[],
        preserveCurrentNames: string[] = [],
    ) {
        if (!itemNode || !cc.isValid(itemNode) || !states) {
            return;
        }
        states.forEach(state => {
            const child =
                state.node && cc.isValid(state.node) && state.node.parent === itemNode
                    ? state.node
                    : itemNode.getChildByName(state.name);
            if (!child || !cc.isValid(child)) {
                return;
            }
            if (preserveCurrentNames.indexOf(state.name) !== -1) {
                return;
            }
            child.active = state.active;
            child.opacity = state.opacity;
        });
    }

    private syncBoardItemStateToBuildReveal(
        key: string,
        itemNode?: cc.Node,
        itemStateNodes?: BuildItemStateNodeState[],
    ) {
        if (!itemNode || !cc.isValid(itemNode) || !itemStateNodes || !this.hasBuildTransitionForKey(key)) {
            return false;
        }
        const buildRevealNode = this.buildRevealNodes.get(key);
        if (!buildRevealNode || (buildRevealNode.item && buildRevealNode.item !== itemNode)) {
            return false;
        }
        buildRevealNode.item = itemNode;
        if (!buildRevealNode.itemStateNodes) {
            buildRevealNode.itemStateNodes = itemStateNodes;
        }
        this.buildRevealNodes.set(key, buildRevealNode);
        return true;
    }

    private revealBuildFormalNodes(keys?: Set<string>) {
        const revealKeys = keys ? Array.from(keys) : Array.from(this.buildRevealNodes.keys());
        revealKeys.forEach(key => {
            const entry = this.buildRevealNodes.get(key);
            const [yText, xText] = key.split('-');
            const x = Number(xText);
            const y = Number(yText);
            const boardItem = this.getItemNodeByCoord(x, y);
            const boardBottom = this.getBoardBottomCellNode(x, y);
            const boardTop = this.getBoardTopCellNode(x, y);
            const item = entry?.item && cc.isValid(entry.item) ? entry.item : boardItem;
            const bottom = entry?.bottom && cc.isValid(entry.bottom) ? entry.bottom : boardBottom;
            const top = entry?.top && cc.isValid(entry.top) ? entry.top : boardTop;

            if (item && cc.isValid(item)) {
                this.resetPieceAnimationNode(item);
                this.setItemCellOpacity(item, 255);
                this.restoreBuildItemChildNodes(item, entry?.itemStateNodes, ['taskOK']);
                const cell = this.gameModel.getBoard()?.[y]?.[x];
                if (Number(cell?.item || 0) !== 0) {
                    item.active = Number(cell?.mask || 0) !== 2;
                }
            }
            if (bottom && cc.isValid(bottom)) {
                this.setBottomNodeOpacity(bottom, 255);
            }
            if (top && cc.isValid(top)) {
                this.resetTopPieceVisual(top);
                this.setTopNodeOpacity(top, 255);
            }
        });
    }

    /** 清理 build 过渡态，避免下一次点击沿用上一次的飞行动画数据。 */
    private clearBuildTransition(completeCallbacks = false) {
        const transitions = this.pendingBuildTransitions.slice();
        const revealKeys = new Set<string>([
            ...transitions.map(transition => transition.key),
            ...Array.from(this.runningBuildTransitionKeys),
            ...Array.from(this.buildRevealNodes.keys()),
        ]);
        const releasedCoords = Array.from(revealKeys).map(key => {
            const [y, x] = key.split('-').map(Number);
            return { x, y };
        });
        this.revealBuildFormalNodes(revealKeys);
        this.pendingBuildTransitions = [];
        this.buildRevealNodes.clear();
        Array.from(this.buildShadowNodes.keys()).forEach(key => this.destroyBuildShadowNodes(key));
        this.buildShadowNodes.clear();
        this.buildRevealTokens.clear();
        this.runningBuildTransitionKeys.clear();
        if (completeCallbacks) {
            transitions.forEach(transition => {
                if (!transition.finishCallbackAfterRefresh) {
                    transition.finishCallback?.();
                }
            });
        }
        if (releasedCoords.length > 0) {
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
        }
        if (completeCallbacks) {
            transitions.forEach(transition => {
                if (transition.finishCallbackAfterRefresh) {
                    transition.finishCallback?.();
                }
            });
        }
        this.refreshDragLayerVisibility();
    }

    /** 当前是否存在等待 `gameChange()` 刷新完成后的 build 飞行动画。 */
    private hasPendingBuildTransition() {
        return this.pendingBuildTransitions.length > 0;
    }

    private hasRunningBuildTransition() {
        return this.runningBuildTransitionKeys.size > 0;
    }

    private destroyBuildShadowNodes(key: string) {
        const shadowNodes = this.buildShadowNodes.get(key);
        if (!shadowNodes) return;
        if (shadowNodes.flyInEffectAnchor) {
            this.stopBuildFlyInEffectAnchor(shadowNodes.flyInEffectAnchor, shadowNodes.flyInEffectPath);
            shadowNodes.flyInEffectAnchor = undefined;
            shadowNodes.flyInEffectPath = undefined;
        }
        if (shadowNodes.trail) {
            GameBoardEffect.putPooledPrefabEffect(shadowNodes.trail);
            shadowNodes.trail = undefined;
        }
        if (
            shadowNodes.itemEffectAnimation &&
            cc.isValid(shadowNodes.itemEffectAnimation) &&
            shadowNodes.itemEffectAnimationFinish
        ) {
            shadowNodes.itemEffectAnimation.off(
                cc.Animation.EventType.FINISHED,
                shadowNodes.itemEffectAnimationFinish,
                this,
            );
        }
        if (shadowNodes.itemEffectAnimationFallback) {
            this.unschedule(shadowNodes.itemEffectAnimationFallback);
        }
        shadowNodes.itemEffectAnimation = undefined;
        shadowNodes.itemEffectAnimationFinish = undefined;
        shadowNodes.itemEffectAnimationFallback = undefined;
        if (shadowNodes.pooledItemEffect) {
            GameBoardEffect.putPooledPrefabEffect(shadowNodes.pooledItemEffect);
            shadowNodes.pooledItemEffect = undefined;
        }
        if (shadowNodes.item) {
            cc.Tween.stopAllByTarget(shadowNodes.item);
            shadowNodes.item.destroy();
        }
        if (shadowNodes.top) {
            cc.Tween.stopAllByTarget(shadowNodes.top);
            shadowNodes.top.destroy();
        }
        this.buildShadowNodes.delete(key);
    }

    private stopBuildFlyInEffectAnchor(anchor?: cc.Node, effectPath = ArtPath['FX_feichu'].path) {
        if (!anchor || !cc.isValid(anchor)) {
            return;
        }
        GameBoardEffect.stopPooledPrefabAnimation(anchor.getChildByName('effect'), effectPath);
        anchor.destroy();
    }

    private playBuildFlyInEffectAtEdge(key: string, followNode?: cc.Node, effectPath = ArtPath['FX_feichu'].path) {
        const shadowNodes = this.buildShadowNodes.get(key);
        if (!shadowNodes || !followNode || !cc.isValid(followNode)) {
            return false;
        }
        if (shadowNodes.flyInEffectAnchor && cc.isValid(shadowNodes.flyInEffectAnchor)) {
            return true;
        }

        const anchor = new cc.Node('buildFlyInEffectAnchor');
        followNode.addChild(anchor);
        anchor.setPosition(0, 0);
        anchor.zIndex = LayerZIndex.GameEffectBase;
        const effectRoot = new cc.Node('effect');
        anchor.addChild(effectRoot);
        effectRoot.setPosition(0, 0);
        effectRoot.setContentSize(PieceWidth, PieceHigh);
        shadowNodes.flyInEffectAnchor = anchor;
        shadowNodes.flyInEffectPath = effectPath;
        const onFinished = () => {
            const currentShadowNodes = this.buildShadowNodes.get(key);
            if (currentShadowNodes?.flyInEffectAnchor === anchor) {
                currentShadowNodes.flyInEffectAnchor = undefined;
                currentShadowNodes.flyInEffectPath = undefined;
            }
            if (cc.isValid(anchor)) {
                anchor.destroy();
            }
        };
        if (effectPath === ArtPath['FX_feichu'].path) {
            this.playPieceFlyInEffect(anchor, onFinished);
        } else {
            GameBoardEffect.playPooledPrefabAnimation({
                owner: this,
                parent: effectRoot,
                prefabPath: effectPath,
                onFinished,
                fallbackDuration: 0.8,
            });
        }
        return true;
    }

    private handoffBuildFlyInEffect(key: string, targetX: number, targetY: number) {
        const shadowNodes = this.buildShadowNodes.get(key);
        const anchor = shadowNodes?.flyInEffectAnchor;
        if (!shadowNodes || !anchor || !cc.isValid(anchor)) {
            return;
        }
        const targetEffectNode = this.getBoardTopEffectCellNode(targetX, targetY);
        const targetParent =
            targetEffectNode && cc.isValid(targetEffectNode) ? targetEffectNode : this.buildTransitionLayer;
        if (!targetParent || !cc.isValid(targetParent)) {
            return;
        }

        const worldPos = anchor.convertToWorldSpaceAR(cc.Vec2.ZERO);
        anchor.removeFromParent(false);
        targetParent.addChild(anchor);
        anchor.setPosition(targetParent.convertToNodeSpaceAR(worldPos));
        anchor.zIndex = LayerZIndex.GameEffectBase;
        anchor.setSiblingIndex(targetParent.childrenCount - 1);
        shadowNodes.flyInEffectAnchor = undefined;
        shadowNodes.flyInEffectPath = undefined;
    }

    private hasBuildTransitionForKey(key: string) {
        return this.pendingBuildTransitions.some(v => v.key === key) || this.runningBuildTransitionKeys.has(key);
    }

    private nextBuildRevealToken(key: string) {
        const token = (this.buildRevealTokens.get(key) || 0) + 1;
        this.buildRevealTokens.set(key, token);
        return token;
    }

    private getBuildRevealToken(key: string) {
        return this.buildRevealTokens.get(key) || this.nextBuildRevealToken(key);
    }

    private forceFinishBuildTransition(key: string, token?: number, completeCallback = true) {
        if (token !== undefined && this.buildRevealTokens.get(key) !== token) {
            return;
        }

        const transition = this.pendingBuildTransitions.find(v => v.key === key);
        const [yText, xText] = key.split('-');
        this.revealBuildFormalNodes(new Set([key]));
        this.destroyBuildShadowNodes(key);
        this.buildRevealNodes.delete(key);
        this.runningBuildTransitionKeys.delete(key);
        this.pendingBuildTransitions = this.pendingBuildTransitions.filter(v => v.key !== key);
        this.nextBuildRevealToken(key);
        const releasedCoords = [{ x: Number(xText), y: Number(yText) }];
        if (transition?.finishCallbackAfterRefresh) {
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
            if (completeCallback) {
                transition.finishCallback?.();
            }
        } else {
            if (completeCallback) {
                transition?.finishCallback?.();
            }
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
        }
        this.refreshDragLayerVisibility();
    }

    private rerouteBuildTransitionForMoveConflict(options: RerouteBuildTransitionOptions) {
        const { targetX, targetY, sourceX, sourceY } = options;
        const fromKey = this.getTransitionKey(targetX, targetY);
        const toKey = this.getTransitionKey(sourceX, sourceY);
        if (fromKey === toKey) {
            return false;
        }
        const transition = this.pendingBuildTransitions.find(v => v.key === fromKey);
        if (!transition) {
            return false;
        }

        transition.flightVersion = (transition.flightVersion || 0) + 1;
        transition.useSwapMoveAnimation = true;

        const shadowNodes = this.buildShadowNodes.get(fromKey);
        if (shadowNodes?.item && cc.isValid(shadowNodes.item)) {
            transition.sourceItemPos = cc.v2(shadowNodes.item.x, shadowNodes.item.y);
        }
        if (shadowNodes?.top && cc.isValid(shadowNodes.top)) {
            transition.sourceTopPos = cc.v2(shadowNodes.top.x, shadowNodes.top.y);
        } else if (shadowNodes?.item && cc.isValid(shadowNodes.item)) {
            transition.sourceTopPos = cc.v2(shadowNodes.item.x, shadowNodes.item.y);
        }

        this.revealBuildFormalNodes(new Set([fromKey]));
        this.buildRevealNodes.delete(fromKey);

        this.destroyBuildShadowNodes(fromKey);
        this.runningBuildTransitionKeys.delete(fromKey);
        this.nextBuildRevealToken(fromKey);
        this.nextBuildRevealToken(toKey);

        transition.key = toKey;
        transition.targetX = sourceX;
        transition.targetY = sourceY;
        this.refreshDragLayerVisibility();
        return true;
    }

    private getBuildFlightControlPoint(startPos: cc.Vec2, targetPos: cc.Vec2) {
        const distance = startPos.sub(targetPos).mag();
        const arcHeight = Math.max(this.buildFlightArcMin, Math.min(this.buildFlightArcMax, distance * 0.25));
        const midX = (startPos.x + targetPos.x) / 2;
        const midY = (startPos.y + targetPos.y) / 2;
        return cc.v2(midX, midY + arcHeight);
    }

    public getBuildFlightEdgeStopPosition(startPos: cc.Vec2, targetPos: cc.Vec2): cc.Vec2 | undefined {
        const deltaX = targetPos.x - startPos.x;
        const deltaY = targetPos.y - startPos.y;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const halfCell = this.getBoardCellReferenceDistance() * this.buildFlightEdgeStopRatio;
        if (distance <= 0 || halfCell <= 0 || distance <= halfCell) {
            return undefined;
        }

        const unitX = deltaX / distance;
        const unitY = deltaY / distance;
        let edgeDistance = Number.POSITIVE_INFINITY;
        if (Math.abs(unitX) > 0.0001) {
            edgeDistance = Math.min(edgeDistance, halfCell / Math.abs(unitX));
        }
        if (Math.abs(unitY) > 0.0001) {
            edgeDistance = Math.min(edgeDistance, halfCell / Math.abs(unitY));
        }
        if (!isFinite(edgeDistance) || edgeDistance <= 0 || edgeDistance >= distance) {
            return undefined;
        }
        return cc.v2(targetPos.x - unitX * edgeDistance, targetPos.y - unitY * edgeDistance);
    }

    private isInsideBuildFlightTargetEdge(position: cc.Vec2, targetPos: cc.Vec2) {
        const halfCell = this.getBoardCellReferenceDistance() * this.buildFlightEdgeStopRatio;
        return (
            halfCell > 0 &&
            Math.abs(position.x - targetPos.x) <= halfCell &&
            Math.abs(position.y - targetPos.y) <= halfCell
        );
    }

    /** Find the first point where a quadratic flight enters the target cell edge. */
    private getQuadraticBezierEdgeProgress(startPos: cc.Vec2, controlPos: cc.Vec2, targetPos: cc.Vec2) {
        if (this.isInsideBuildFlightTargetEdge(startPos, targetPos)) {
            return undefined;
        }

        const sampleCount = 60;
        let previousRatio = 0;
        for (let i = 1; i <= sampleCount; i++) {
            const ratio = i / sampleCount;
            const position = this.getQuadraticBezierPoint({ startPos, controlPos, targetPos, ratio });
            if (!this.isInsideBuildFlightTargetEdge(position, targetPos)) {
                previousRatio = ratio;
                continue;
            }

            let low = previousRatio;
            let high = ratio;
            for (let j = 0; j < 12; j++) {
                const mid = (low + high) * 0.5;
                const midPosition = this.getQuadraticBezierPoint({ startPos, controlPos, targetPos, ratio: mid });
                if (this.isInsideBuildFlightTargetEdge(midPosition, targetPos)) {
                    high = mid;
                } else {
                    low = mid;
                }
            }
            return high;
        }

        return undefined;
    }

    /** Stop the active flight and reuse one edge-to-center settle animation for every piece source. */
    private playPieceEdgeToCenterTween(data: PieceEdgeToCenterTweenOptions) {
        const {
            node,
            targetPos,
            onComplete,
            duration = PieceAction.SEGMENT_DURATION,
            easing = 'linear',
            startDelay = 0,
        } = data;
        if (!node || !cc.isValid(node)) {
            onComplete();
            return 0;
        }

        const startPos = cc.v2(node.x, node.y);
        const scaleX = node.scaleX;
        const scaleY = node.scaleY;
        const deltaX = targetPos.x - startPos.x;
        const deltaY = targetPos.y - startPos.y;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const pieceAction = node.getComponent(PieceAction);
        if (pieceAction) {
            pieceAction.stop();
        }
        cc.Tween.stopAllByTarget(node);
        node.setPosition(startPos);
        node.setScale(scaleX, scaleY);

        if (distance <= 0.5 || duration <= 0) {
            node.setPosition(targetPos);
            onComplete();
            return 0;
        }

        let tween = cc.tween(node);
        if (startDelay > 0) {
            tween = tween.delay(startDelay);
        }
        tween
            .to(duration, { x: targetPos.x, y: targetPos.y }, { easing })
            .call(() => {
                if (cc.isValid(node)) {
                    node.setPosition(targetPos);
                    node.setScale(scaleX, scaleY);
                }
                onComplete();
            })
            .start();
        return startDelay + duration;
    }

    private getQuadraticBezierPoint(options: QuadraticBezierPointOptions) {
        const { startPos, controlPos, targetPos, ratio } = options;
        const oneMinusT = 1 - ratio;
        const x =
            oneMinusT * oneMinusT * startPos.x + 2 * oneMinusT * ratio * controlPos.x + ratio * ratio * targetPos.x;
        const y =
            oneMinusT * oneMinusT * startPos.y + 2 * oneMinusT * ratio * controlPos.y + ratio * ratio * targetPos.y;
        return cc.v2(x, y);
    }

    private getElasticInRatio(t: number) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        const c4 = (2 * Math.PI) / 3;
        return -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);
    }

    private getBuildFlightMoveRatio(t: number) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        const slowStartTime = Math.max(0, Math.min(1, this.buildFlightSlowTimeStartRatio));
        const slowDuration = 1 - slowStartTime;
        if (slowDuration <= 0) {
            return t;
        }

        // 前段匀速，最后 30% 做线性减速到 0；根据总路程反推匀速段速度，保证速度和位置都连续。
        const linearSpeed = 1 / (slowStartTime + slowDuration * 0.5);
        if (t <= slowStartTime) {
            return linearSpeed * t;
        }

        const slowRatio = (t - slowStartTime) / slowDuration;
        const slowDistance = linearSpeed * slowDuration * (slowRatio - slowRatio * slowRatio * 0.5);
        return Math.min(1, linearSpeed * slowStartTime + slowDistance);
    }

    private playBuildTrailVisuals(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const defaultClip = (anim as RuntimeAnimation).defaultClip;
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

    private playBuildTrailEffect(key: string, followNode?: cc.Node, effectPath = this.buildTrailEffectPath) {
        if (!followNode || !cc.isValid(followNode)) {
            return;
        }

        const trailNode = followNode as BuildTrailNode;
        const token = (trailNode.__buildTrailEffectToken || 0) + 1;
        trailNode.__buildTrailEffectToken = token;
        GameBoardEffect.getPooledPrefabEffect({ prefabPath: effectPath }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode)) {
                return;
            }

            const shadowNodes = this.buildShadowNodes.get(key);
            const isCurrentFollowNode = shadowNodes?.item === followNode || shadowNodes?.top === followNode;
            if (
                !shadowNodes ||
                !isCurrentFollowNode ||
                !this.runningBuildTransitionKeys.has(key) ||
                !cc.isValid(followNode) ||
                trailNode.__buildTrailEffectToken !== token
            ) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            if (shadowNodes.trail && cc.isValid(shadowNodes.trail) && shadowNodes.trail !== effectNode) {
                GameBoardEffect.putPooledPrefabEffect(shadowNodes.trail);
            }

            const effectParent =
                effectPath === ArtPath['FX_tongyongtw'].path ? followNode.getChildByName('effectP') : followNode;
            if (!effectParent || !cc.isValid(effectParent)) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectParent.addChild(effectNode);
            shadowNodes.trail = effectNode;
            effectNode.name = effectPath.split('/').pop() || 'buildTrailEffect';
            effectNode.active = true;
            effectNode.opacity = 255;
            effectNode.setPosition(0, 0);
            const effectScale = effectPath === ArtPath['FX_tongyongtw'].path ? 0.8 : 1;
            effectNode.setScale(effectScale, effectScale);
            effectNode.zIndex = LayerZIndex.GameEffectBase;
            effectNode.setSiblingIndex(0);
            this.playBuildTrailVisuals(effectNode);
        });
    }

    private playBuildFlightTween(data: BuildFlightTweenOptions) {
        const {
            node,
            targetPos,
            finishOneTween,
            duration = this.buildFlightDuration,
            centerSettleDuration = this.buildFlightCenterSettleDuration,
            onReachedEdge,
        } = data;
        if (!node || !cc.isValid(node)) return 0;
        const startPos = cc.v2(node.x, node.y);
        const edgeStopPos = this.getBuildFlightEdgeStopPosition(startPos, targetPos);
        const flightTargetPos = edgeStopPos || targetPos;
        const controlPos = this.getBuildFlightControlPoint(startPos, flightTargetPos);
        node.setScale(1, 1);
        const startScaleX = 1;
        const startScaleY = 1;
        const peakScaleRatio = 1 + this.buildFlightScaleBoost;
        const tweenTarget = node as cc.Node & { __buildFlightProgress?: number };
        if (duration <= 0) {
            node.setPosition(targetPos);
            node.setScale(1, 1);
            tweenTarget.__buildFlightProgress = 0;
            onReachedEdge?.();
            finishOneTween();
            return 0;
        }
        tweenTarget.__buildFlightProgress = 0;
        cc.Tween.stopAllByTarget(node);
        cc.tween(tweenTarget)
            .to(
                duration,
                { __buildFlightProgress: 1 },
                {
                    easing: 'linear',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        const pathRatio = this.getBuildFlightMoveRatio(nextRatio);
                        let scaleRatio = 1;
                        if (nextRatio <= this.buildFlightPopPhaseRatio) {
                            const popRatio = nextRatio / this.buildFlightPopPhaseRatio;
                            scaleRatio = 1 + this.buildFlightScaleBoost * this.getElasticInRatio(popRatio);
                        } else {
                            const settleRatio =
                                (nextRatio - this.buildFlightPopPhaseRatio) / (1 - this.buildFlightPopPhaseRatio);
                            scaleRatio = peakScaleRatio - (peakScaleRatio - 1) * settleRatio;
                        }
                        const pathPos = this.getQuadraticBezierPoint({
                            startPos,
                            controlPos,
                            targetPos: flightTargetPos,
                            ratio: pathRatio,
                        });
                        node.setPosition(pathPos);
                        node.scaleX = startScaleX * scaleRatio;
                        node.scaleY = startScaleY * scaleRatio;
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                if (!cc.isValid(node)) {
                    finishOneTween();
                    return;
                }
                node.setPosition(flightTargetPos);
                node.setScale(1, 1);
                tweenTarget.__buildFlightProgress = 0;
                onReachedEdge?.();
                if (edgeStopPos) {
                    this.playPieceEdgeToCenterTween({
                        node,
                        targetPos,
                        onComplete: finishOneTween,
                        duration: centerSettleDuration,
                        easing: 'linear',
                        startDelay: this.buildFlightEdgePauseDuration,
                    });
                    return;
                }
                finishOneTween();
            })
            .start();
        return duration + (edgeStopPos ? this.buildFlightEdgePauseDuration + centerSettleDuration : 0);
    }

    private playGeneratorPieceFlightTween(options: GeneratorPieceFlightOptions) {
        const {
            node,
            targetPos,
            finishOneTween,
            onReachedEdge,
            startDelay = 0,
            rewardPieceFlightScale = false,
            profile,
        } = options;
        if (!node || !cc.isValid(node)) return 0;
        const startPos = cc.v2(node.x, node.y);
        const edgeStopPos = this.getBuildFlightEdgeStopPosition(startPos, targetPos);
        const action = node.getComponent(PieceAction) || node.addComponent(PieceAction);
        if (edgeStopPos) {
            action.play({
                startPosition: startPos,
                endPosition: targetPos,
                onReachedD: () => {
                    if (!cc.isValid(node)) {
                        finishOneTween();
                        return;
                    }
                    node.setPosition(edgeStopPos);
                    onReachedEdge?.();
                    this.playPieceEdgeToCenterTween({ node, targetPos, onComplete: finishOneTween });
                },
                startDelay,
                settleStartPosition: edgeStopPos,
                rewardPieceFlightScale,
                profile,
            });
        } else {
            action.play({
                startPosition: startPos,
                endPosition: targetPos,
                onComplete: finishOneTween,
                onReachedD: onReachedEdge,
                startDelay,
                rewardPieceFlightScale,
                profile,
            });
        }
        return startDelay + PieceAction.getTotalDuration(profile);
    }

    private samplePieceEffectFlightFirstFrame(effectNode: cc.Node, clipName: string) {
        const animation = effectNode.getComponent(cc.Animation);
        animation?.stop();
        const state = animation?.play(clipName);
        if (!animation || !state) {
            return;
        }
        state.time = 0;
        const runtimeState = state as RuntimeAnimationState;
        if (typeof runtimeState.sample === 'function') {
            runtimeState.sample();
        } else if (typeof runtimeState._sample === 'function') {
            runtimeState._sample();
        }
        state.pause();
    }

    private playPieceEffectArrival(options: PieceEffectArrivalOptions) {
        const { key, effectNode, options: effectOptions, onFinished } = options;
        const shadowNodes = this.buildShadowNodes.get(key);
        const animation = effectNode.getComponent(cc.Animation);
        animation?.stop();
        const state = animation?.play(effectOptions.arriveClip);
        if (!shadowNodes || !animation || !state) {
            onFinished();
            return;
        }

        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            animation.off(cc.Animation.EventType.FINISHED, finish, this);
            this.unschedule(fallbackFinish);
            const currentShadowNodes = this.buildShadowNodes.get(key);
            if (currentShadowNodes === shadowNodes) {
                shadowNodes.itemEffectAnimation = undefined;
                shadowNodes.itemEffectAnimationFinish = undefined;
                shadowNodes.itemEffectAnimationFallback = undefined;
            }
            onFinished();
        };
        const fallbackFinish = finish;
        shadowNodes.itemEffectAnimation = animation;
        shadowNodes.itemEffectAnimationFinish = finish;
        shadowNodes.itemEffectAnimationFallback = fallbackFinish;
        animation.once(cc.Animation.EventType.FINISHED, finish, this);
        const runtimeState = state as RuntimeAnimationState;
        const stateDuration = Number(runtimeState.duration || 0);
        const stateSpeed = Math.abs(Number(runtimeState.speed || 1)) || 1;
        const duration = stateDuration > 0 ? stateDuration / stateSpeed : effectOptions.arriveFallbackDuration;
        this.scheduleOnce(fallbackFinish, duration + 0.05);
    }

    private playPieceEffectReveal(
        revealNode: cc.Node | undefined,
        options: PieceEffectFlightOptions,
        onFinished?: () => void,
    ) {
        if (!revealNode || !cc.isValid(revealNode) || GameBoardEffect.isEffectDisabled()) {
            if (revealNode && cc.isValid(revealNode)) {
                revealNode.setScale(1, 1);
            }
            onFinished?.();
            return;
        }
        cc.Tween.stopAllByTarget(revealNode);
        revealNode.setScale(options.revealStartScale, options.revealStartScale);
        SoundManager.Instance.PlaySound(SoundID.build);
        cc.tween(revealNode)
            .to(options.revealDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineOut' })
            .call(() => {
                if (cc.isValid(revealNode)) {
                    revealNode.setScale(1, 1);
                }
                onFinished?.();
            })
            .start();
    }

    private playChestOrderPieceFlightTween(options: ChestOrderPieceFlightTweenOptions) {
        const { node, targetPos, finishOneTween, onReachedEdge } = options;
        if (!node || !cc.isValid(node)) return 0;

        const startPos = cc.v2(node.x, node.y);
        const baseScaleX = node.scaleX;
        const baseScaleY = node.scaleY;
        const apexY = Math.max(startPos.y + this.chestOrderPieceRiseHeight, targetPos.y + 1);
        const controlY = apexY + Math.sqrt((apexY - startPos.y) * (apexY - targetPos.y));
        const controlPos = cc.v2((startPos.x + targetPos.x) * 0.5, controlY);
        const apexDenominator = 2 * controlY - startPos.y - targetPos.y;
        const apexRatio = apexDenominator > 0 ? (controlY - startPos.y) / apexDenominator : 0.5;
        const edgeProgress = this.getQuadraticBezierEdgeProgress(startPos, controlPos, targetPos);
        const flightEndProgress = edgeProgress ?? 1;
        const flightEndPos = this.getQuadraticBezierPoint({
            startPos,
            controlPos,
            targetPos,
            ratio: flightEndProgress,
        });
        const peakScaleRatio = apexRatio + Math.max(0, flightEndProgress - apexRatio) * 0.5;
        const tweenTarget = node as cc.Node & { __chestOrderPieceFlightProgress?: number };
        const updateFlight = (curveRatio: number) => {
            node.setPosition(this.getQuadraticBezierPoint({ startPos, controlPos, targetPos, ratio: curveRatio }));

            let scaleRatio = 1;
            if (curveRatio > apexRatio && peakScaleRatio > apexRatio && curveRatio <= peakScaleRatio) {
                scaleRatio =
                    1 + ((this.chestOrderPiecePeakScale - 1) * (curveRatio - apexRatio)) / (peakScaleRatio - apexRatio);
            } else if (curveRatio > peakScaleRatio && peakScaleRatio < flightEndProgress) {
                scaleRatio =
                    this.chestOrderPiecePeakScale +
                    ((1 - this.chestOrderPiecePeakScale) * (curveRatio - peakScaleRatio)) /
                        (flightEndProgress - peakScaleRatio);
            }
            node.setScale(baseScaleX * scaleRatio, baseScaleY * scaleRatio);
        };
        const updateFlightProgress = (...data: [number, number, number, number]) => {
            const [start, end, _current, ratio] = data;
            const curveRatio = start + (end - start) * ratio;
            updateFlight(curveRatio);
            return curveRatio;
        };

        tweenTarget.__chestOrderPieceFlightProgress = 0;
        cc.Tween.stopAllByTarget(node);
        node.setPosition(startPos);
        node.setScale(baseScaleX, baseScaleY);

        cc.tween(tweenTarget)
            .to(
                this.chestOrderPieceReachPeakDuration,
                { __chestOrderPieceFlightProgress: peakScaleRatio },
                {
                    easing: 'linear',
                    progress: updateFlightProgress,
                },
            )
            .to(
                this.chestOrderPiecePeakToEdgeDuration,
                { __chestOrderPieceFlightProgress: flightEndProgress },
                {
                    easing: 'linear',
                    progress: updateFlightProgress,
                },
            )
            .call(() => {
                if (!cc.isValid(node)) {
                    finishOneTween();
                    return;
                }
                node.setPosition(flightEndPos);
                node.setScale(baseScaleX, baseScaleY);
                tweenTarget.__chestOrderPieceFlightProgress = 0;
                onReachedEdge?.();
                if (edgeProgress !== undefined) {
                    this.playPieceEdgeToCenterTween({ node, targetPos, onComplete: finishOneTween });
                    return;
                }
                finishOneTween();
            })
            .start();

        return this.chestOrderPieceFlightDuration + (edgeProgress !== undefined ? PieceAction.SEGMENT_DURATION : 0);
    }

    private finalizeSingleBuildTransition(key: string, flyInEffectPlayed = false) {
        const transition = this.pendingBuildTransitions.find(v => v.key === key);
        const revealNodes = this.buildRevealNodes.get(key);
        const [yText, xText] = key.split('-');
        let finishCallbackDeferredToReveal = false;
        const effectsDisabled = GameBoardEffect.isEffectDisabled();
        const pieceEffectRevealNode = transition?.pieceEffectFlight
            ? revealNodes?.item?.parent || revealNodes?.item
            : undefined;
        const pieceEffectFlight = transition?.pieceEffectFlight;
        if (!effectsDisabled && pieceEffectRevealNode && pieceEffectFlight && cc.isValid(pieceEffectRevealNode)) {
            pieceEffectRevealNode.setScale(pieceEffectFlight.revealStartScale, pieceEffectFlight.revealStartScale);
        }
        if (!effectsDisabled && transition && flyInEffectPlayed) {
            this.handoffBuildFlyInEffect(key, transition.targetX, transition.targetY);
        }
        this.revealBuildFormalNodes(new Set([key]));
        if (
            !effectsDisabled &&
            !transition?.useSwapMoveAnimation &&
            revealNodes?.item &&
            cc.isValid(revealNodes.item)
        ) {
            if (transition?.mergeItemId) {
                finishCallbackDeferredToReveal = transition.finishCallbackAfterReveal === true;
                this.playMergeRevealTween(
                    revealNodes.item,
                    finishCallbackDeferredToReveal ? transition.finishCallback : undefined,
                );
                if (!transition.skipMergeLevelEffect) {
                    this.playMergeLevelEffect(transition.targetX, transition.targetY, transition.mergeItemId);
                }
            } else if (transition?.pieceEffectFlight) {
                finishCallbackDeferredToReveal = transition.finishCallbackAfterReveal === true;
                this.playPieceEffectReveal(
                    pieceEffectRevealNode,
                    transition.pieceEffectFlight,
                    finishCallbackDeferredToReveal ? transition.finishCallback : undefined,
                );
            } else if (!transition?.generatorPieceFlight) {
                finishCallbackDeferredToReveal = transition?.finishCallbackAfterReveal === true;
                this.playCreateRevealTween(
                    revealNodes.item,
                    finishCallbackDeferredToReveal ? transition?.finishCallback : undefined,
                );
            }
        }
        if (
            !effectsDisabled &&
            transition &&
            !transition.useSwapMoveAnimation &&
            !transition.pieceEffectFlight &&
            !flyInEffectPlayed
        ) {
            const targetEffectNode = this.getBoardTopEffectCellNode(transition.targetX, transition.targetY);
            const targetTopNode =
                targetEffectNode && cc.isValid(targetEffectNode)
                    ? targetEffectNode
                    : revealNodes?.top && cc.isValid(revealNodes.top)
                      ? revealNodes.top
                      : this.getBoardTopCellNode(transition.targetX, transition.targetY);
            this.playPieceFlyInEffect(targetTopNode);
        }
        this.destroyBuildShadowNodes(key);
        this.pendingBuildTransitions = this.pendingBuildTransitions.filter(v => v.key !== key);
        this.buildRevealNodes.delete(key);
        this.runningBuildTransitionKeys.delete(key);
        this.nextBuildRevealToken(key);
        const releasedCoords = [{ x: Number(xText), y: Number(yText) }];
        if (transition?.finishCallbackAfterRefresh) {
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
            if (!finishCallbackDeferredToReveal) {
                transition.finishCallback?.();
            }
        } else {
            if (!finishCallbackDeferredToReveal) {
                transition?.finishCallback?.();
            }
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
        }
        this.refreshDragLayerVisibility();
        this.tryStartPendingBuildTransitions();
    }

    private tryStartPendingBuildTransitions() {
        if (!this.hasPendingBuildTransition()) {
            this.refreshDragLayerVisibility();
            return;
        }

        this.ensureDragLayer();
        if (!this.dragLayer) {
            this.clearBuildTransition(true);
            return;
        }

        const waitingTransitions = this.pendingBuildTransitions.filter(
            transition => !this.runningBuildTransitionKeys.has(transition.key),
        );
        // 合成额外产物要等对应请求回包且新棋子开始显现，两者谁后到就由谁启动飞行。
        const startableTransitions = waitingTransitions.filter(transition => {
            if (transition.mergeRevealRequestId === undefined) {
                return true;
            }
            const mergeTransition = this.concurrentMergeTransitions.get(transition.mergeRevealRequestId);
            return !mergeTransition || (mergeTransition.responseReceived && mergeTransition.previewStarted);
        });
        if (GameBoardEffect.isEffectDisabled()) {
            startableTransitions.forEach(transition => this.forceFinishBuildTransition(transition.key));
            return;
        }
        const readyTransitions = startableTransitions
            .map(transition => {
                const revealNodes = this.buildRevealNodes.get(transition.key);
                const revealItem = revealNodes?.item;
                const revealTop = revealNodes?.top;
                const itemStateNodes = revealNodes?.itemStateNodes;
                const targetItemPos =
                    revealItem && cc.isValid(revealItem) ? this.getNodeDragLayerPosition(revealItem) : null;
                const targetTopPos =
                    revealTop && cc.isValid(revealTop) ? this.getNodeDragLayerPosition(revealTop) : targetItemPos;
                if (!targetItemPos) return null;
                return {
                    transition,
                    revealItem,
                    revealTop,
                    itemStateNodes,
                    targetItemPos,
                    targetTopPos,
                };
            })
            .filter(v => !!v);

        if (readyTransitions.length === 0) {
            startableTransitions.forEach(transition => {
                const revealNodes = this.buildRevealNodes.get(transition.key);
                if (!revealNodes || !revealNodes.item || !cc.isValid(revealNodes.item)) {
                    this.forceFinishBuildTransition(transition.key);
                }
            });
            this.refreshDragLayerVisibility();
            return;
        }

        readyTransitions.forEach(entry => {
            const { transition, revealItem, revealTop, itemStateNodes, targetItemPos, targetTopPos } = entry;
            if (transition.mergeItemId === undefined || transition.skipMergeLevelEffect) {
                this.getBoardEffect().clearMergeTimelineEffects(transition.targetX, transition.targetY);
            }
            const shadowNodes: BuildShadowNodes = {};
            const trailEffectPath =
                transition.trailEffectPath || (transition.trailEffect ? this.buildTrailEffectPath : undefined);
            const flightVersion = (transition.flightVersion || 0) + 1;
            transition.flightVersion = flightVersion;
            let tweenCount = 0;
            let maxDuration = 0;
            let finalized = false;
            let flyInEffectPlayed = false;
            let fallbackFinalize = () => {};
            const flyInEffectPath = transition.chestOrderPieceFlight
                ? ArtPath['FX_jianglifeiru'].path
                : ArtPath['FX_feichu'].path;
            const playFlyInEffectAtEdge = (followNode?: cc.Node) => {
                if (
                    flyInEffectPlayed ||
                    transition.useSwapMoveAnimation ||
                    transition.flightVersion !== flightVersion ||
                    this.pendingBuildTransitions.indexOf(transition) === -1
                ) {
                    return;
                }
                if (this.playBuildFlyInEffectAtEdge(transition.key, followNode, flyInEffectPath)) {
                    flyInEffectPlayed = true;
                }
            };
            const finishTransition = (arrived = false): void => {
                if (
                    finalized ||
                    transition.flightVersion !== flightVersion ||
                    this.pendingBuildTransitions.indexOf(transition) === -1
                ) {
                    return;
                }
                finalized = true;
                this.unschedule(fallbackFinalize);
                const arrivedItem = shadowNodes.item;
                const didArrive =
                    arrived &&
                    !transition.useSwapMoveAnimation &&
                    !!arrivedItem &&
                    cc.isValid(arrivedItem, true) &&
                    Math.abs(arrivedItem.x - targetItemPos.x) < 0.01 &&
                    Math.abs(arrivedItem.y - targetItemPos.y) < 0.01;
                this.finalizeSingleBuildTransition(transition.key, flyInEffectPlayed);
                if (
                    didArrive &&
                    cc.isValid(this.node, true) &&
                    this.node.activeInHierarchy &&
                    revealItem &&
                    cc.isValid(revealItem, true) &&
                    revealItem.activeInHierarchy
                ) {
                    transition.onArrived?.();
                }
            };
            fallbackFinalize = () => {
                finishTransition();
            };
            const finishOneTween = () => {
                if (finalized) {
                    return;
                }
                tweenCount--;
                if (tweenCount > 0) return;
                finishTransition(true);
            };
            const generatorPieceFlightDelay =
                transition.generatorPieceFlight && transition.generatorPieceFlightReadyAt
                    ? Math.max(0, (transition.generatorPieceFlightReadyAt - Date.now()) / 1000)
                    : 0;
            const moveNode = (node: cc.Node | undefined, targetPos: cc.Vec2, onReachedEdge?: () => void) => {
                if (!node || !cc.isValid(node)) return;
                const startPos = cc.v2(node.x, node.y);
                const duration = transition.useSwapMoveAnimation
                    ? this.getDistanceBasedDuration({ startPos, targetPos })
                    : transition.chestOrderPieceFlight
                      ? this.chestOrderPieceFlightDuration + PieceAction.SEGMENT_DURATION
                      : transition.generatorPieceFlight
                        ? generatorPieceFlightDelay + PieceAction.getTotalDuration(transition.pieceFlightProfile)
                        : this.getBuildFlightDurationByDistance({
                              startPos,
                              targetPos,
                              minDuration: transition.flightMinDuration,
                              maxDuration: transition.flightMaxDuration,
                          });
                if (duration <= 0) {
                    node.setPosition(targetPos);
                    node.setScale(1, 1);
                    onReachedEdge?.();
                    return;
                }
                tweenCount++;
                let tweenDuration = duration;
                if (transition.useSwapMoveAnimation) {
                    node.setScale(1, 1);
                    this.playExchangeMoveTween({ node, targetPos, duration, onFinished: finishOneTween });
                } else if (transition.chestOrderPieceFlight) {
                    tweenDuration = this.playChestOrderPieceFlightTween({
                        node,
                        targetPos,
                        finishOneTween,
                        onReachedEdge,
                    });
                } else if (transition.generatorPieceFlight) {
                    tweenDuration = this.playGeneratorPieceFlightTween({
                        node,
                        targetPos,
                        finishOneTween,
                        onReachedEdge,
                        startDelay: generatorPieceFlightDelay,
                        rewardPieceFlightScale: transition.rewardPieceFlightScale,
                        profile: transition.pieceFlightProfile,
                    });
                } else {
                    tweenDuration = this.playBuildFlightTween({
                        node,
                        targetPos,
                        finishOneTween,
                        duration,
                        centerSettleDuration: transition.centerSettleDuration,
                        onReachedEdge,
                    });
                }
                maxDuration = Math.max(maxDuration, tweenDuration);
            };

            this.destroyBuildShadowNodes(transition.key);
            this.runningBuildTransitionKeys.add(transition.key);
            const isMergeExtraPiece = transition.mergeRevealRequestId !== undefined;
            const transitionLayer = isMergeExtraPiece ? this.boardTransitionLayer : this.buildTransitionLayer;
            const itemZIndex = isMergeExtraPiece ? LayerZIndex.GameMergeExtraItem : LayerZIndex.GameDragItem;
            const topZIndex = isMergeExtraPiece ? LayerZIndex.GameMergeExtraTop : LayerZIndex.GameDragTopShadow;
            if (transition.pieceEffectFlight && transitionLayer && cc.isValid(transitionLayer)) {
                const effectAnchor = new cc.Node('pieceEffectFlight');
                transitionLayer.addChild(effectAnchor);
                this.disableVisualInput(effectAnchor);
                effectAnchor.setPosition(transition.sourceItemPos);
                effectAnchor.zIndex = itemZIndex;
                shadowNodes.item = effectAnchor;
                this.buildShadowNodes.set(transition.key, shadowNodes);
                const effectOptions = transition.pieceEffectFlight;
                GameBoardEffect.getPooledPrefabEffect({
                    prefabPath: effectOptions.prefabPath,
                    parent: effectAnchor,
                }).then(effectNode => {
                    const currentShadowNodes = this.buildShadowNodes.get(transition.key);
                    if (
                        !effectNode ||
                        !cc.isValid(effectNode) ||
                        !cc.isValid(this.node) ||
                        currentShadowNodes !== shadowNodes ||
                        transition.flightVersion !== flightVersion ||
                        this.pendingBuildTransitions.indexOf(transition) === -1
                    ) {
                        GameBoardEffect.putPooledPrefabEffect(effectNode);
                        finishTransition();
                        return;
                    }
                    shadowNodes.pooledItemEffect = effectNode;
                    GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, finishTransition);
                    effectNode.setPosition(0, 0);
                    effectNode.setScale(1, 1);
                    effectNode.opacity = 255;
                    effectNode.setSiblingIndex(effectAnchor.childrenCount - 1);
                    this.samplePieceEffectFlightFirstFrame(effectNode, effectOptions.arriveClip);
                    this.playGeneratorPieceFlightTween({
                        node: effectAnchor,
                        targetPos: targetItemPos,
                        finishOneTween: () =>
                            this.playPieceEffectArrival({
                                key: transition.key,
                                effectNode,
                                options: effectOptions,
                                onFinished: finishTransition,
                            }),
                        startDelay: generatorPieceFlightDelay,
                        rewardPieceFlightScale: true,
                        profile: transition.pieceFlightProfile,
                    });
                });
                return;
            }
            if (revealItem && cc.isValid(revealItem)) {
                const pieceItemRoot =
                    trailEffectPath === ArtPath['FX_tongyongtw'].path && revealItem.parent?.getChildByName('effectP')
                        ? revealItem.parent
                        : undefined;
                shadowNodes.item = cc.instantiate(pieceItemRoot || revealItem);
                transitionLayer?.addChild(shadowNodes.item);
                this.disableVisualInput(shadowNodes.item);
                shadowNodes.item.setPosition(transition.sourceItemPos);
                shadowNodes.item.opacity = 255;
                shadowNodes.item.zIndex = itemZIndex;
                const shadowItemVisual = pieceItemRoot
                    ? shadowNodes.item.children.find(v => v.name.includes('itemC') || v.name.includes('ItemC'))
                    : shadowNodes.item;
                if (shadowItemVisual && cc.isValid(shadowItemVisual)) {
                    shadowItemVisual.opacity = 255;
                    this.restoreBuildItemChildNodes(shadowItemVisual, itemStateNodes);
                    if (transition.luckyPieceFlight) {
                        this.applyLuckyPieceFlightVisual(shadowItemVisual);
                    }
                }
            }
            if (!transition.luckyPieceFlight && revealTop && cc.isValid(revealTop)) {
                shadowNodes.top = cc.instantiate(revealTop);
                transitionLayer?.addChild(shadowNodes.top);
                this.disableVisualInput(shadowNodes.top);
                const taskOkNode =
                    this.getTopItemIconNode(shadowNodes.top)?.getChildByName('taskOK') ||
                    shadowNodes.top.getChildByName('taskOK');
                if (transition.taskOkVisible !== undefined) {
                    this.setTaskOkNodeVisible(taskOkNode, transition.taskOkVisible);
                }
                shadowNodes.top.setPosition(transition.sourceTopPos);
                shadowNodes.top.zIndex = topZIndex;
                this.setTopNodeOpacity(shadowNodes.top, 255);
            }
            this.buildShadowNodes.set(transition.key, shadowNodes);
            if (trailEffectPath && !transition.useSwapMoveAnimation) {
                this.playBuildTrailEffect(transition.key, shadowNodes.item || shadowNodes.top, trailEffectPath);
            }
            moveNode(
                shadowNodes.item,
                targetItemPos,
                shadowNodes.item ? () => playFlyInEffectAtEdge(shadowNodes.item) : undefined,
            );
            moveNode(
                shadowNodes.top,
                targetTopPos || targetItemPos,
                !shadowNodes.item ? () => playFlyInEffectAtEdge(shadowNodes.top) : undefined,
            );
            if (tweenCount === 0) {
                finishTransition();
            } else {
                this.scheduleOnce(fallbackFinalize, maxDuration + 0.1);
            }
        });
        this.refreshDragLayerVisibility();
    }

    /** 拖拽期间优先使用 top 影子；没有影子时再退回真实 top 节点。 */
    private getActiveDragTopNode() {
        if (this.dragSession?.topShadow && cc.isValid(this.dragSession.topShadow)) {
            return this.dragSession.topShadow;
        }
        const sessionTopNode = this.dragSession?.selection.topNode;
        if (sessionTopNode && cc.isValid(sessionTopNode)) {
            return sessionTopNode;
        }
        if (this.currNodeTop && cc.isValid(this.currNodeTop)) {
            return this.currNodeTop;
        }
        return undefined;
    }

    private getActiveDragItemNode() {
        if (this.dragSession?.originItemParent) {
            if (this.dragSession.itemDragRoot && cc.isValid(this.dragSession.itemDragRoot)) {
                return this.dragSession.itemDragRoot;
            }
            return undefined;
        }
        const sessionItemNode = this.dragSession?.selection.itemNode;
        if (sessionItemNode && cc.isValid(sessionItemNode)) {
            return sessionItemNode;
        }
        if (this.currNode && cc.isValid(this.currNode)) {
            return this.currNode;
        }
        return undefined;
    }

    private getActiveDragItemPosition() {
        const activeItemNode = this.getActiveDragItemNode();
        return activeItemNode ? this.getNodeDragLayerPosition(activeItemNode) : undefined;
    }

    /** 复制当前拖拽节点，作为棋盘重刷前继续留在 `dragLayer` 里的影子。 */
    private createTransitionShadow() {
        const itemNode = this.dragSession?.itemShadow || this.dragSession?.selection.itemNode || this.currNode;
        if (!this.boardTransitionLayer || !itemNode || !cc.isValid(itemNode)) return;
        let activeTopNode = this.getActiveDragTopNode();
        const activeItemPos = this.getActiveDragItemPosition();
        if (!activeItemPos) return;
        this.resetTopPieceVisual(activeTopNode, true);
        if (this.transitionShadowItem) {
            this.transitionShadowItem.destroy();
            this.transitionShadowItem = undefined;
        }
        if (this.transitionShadowTop) {
            this.transitionShadowTop.destroy();
            this.transitionShadowTop = undefined;
        }
        this.transitionShadowItem = cc.instantiate(itemNode);
        this.transitionShadowItem.parent = this.boardTransitionLayer;
        this.transitionShadowItem.setPosition(activeItemPos);
        this.transitionShadowItem.zIndex = LayerZIndex.GameTransitionShadow;
        if (activeTopNode) {
            this.transitionShadowTop = cc.instantiate(activeTopNode);
            this.transitionShadowTop.parent = this.boardTransitionLayer;
            this.transitionShadowTop.setPosition(activeTopNode.getPosition());
            this.transitionShadowTop.zIndex = LayerZIndex.GameTransitionTopShadow;
            this.setTopNodeOpacity(this.transitionShadowTop, 255);
        }
        this.refreshDragLayerVisibility();
    }

    private createMergeTargetTransitionShadow(x: number, y: number) {
        this.destroyMergeTargetTransitionShadow();
        const targetNode = this.getItemNodeByCoord(x, y);
        const targetPos = this.getBoardCellDragLayerPosition(x, y);
        this.transitionMergeTargetShadowItem = this.cloneConcurrentMoveVisualNode({
            sourceNode: targetNode,
            parentNode: this.boardTransitionLayer,
            startPos: targetPos,
            zIndex: 1,
        });
    }

    private destroyMergeTargetTransitionShadow() {
        if (this.transitionMergeTargetShadowItem && cc.isValid(this.transitionMergeTargetShadowItem)) {
            cc.Tween.stopAllByTarget(this.transitionMergeTargetShadowItem);
            this.transitionMergeTargetShadowItem.destroy();
        }
        this.transitionMergeTargetShadowItem = undefined;
    }

    private stopMergeTimeline() {
        if (this.mergeTimelineDriver) {
            cc.Tween.stopAllByTarget(this.mergeTimelineDriver);
            this.mergeTimelineDriver = undefined;
        }
        this.mergeConvergeFinished = false;
        this.mergeRevealRequest = undefined;
        [this.transitionShadowItem, this.transitionShadowTop, this.transitionMergeTargetShadowItem].forEach(node => {
            if (node && cc.isValid(node)) {
                cc.Tween.stopAllByTarget(node);
            }
        });
        if (this.mergeTimelineResultItem) {
            this.finishMergeRevealTween(this.mergeTimelineResultItem);
            this.mergeTimelineResultItem = undefined;
        }
        const focusPos = this.transitionFocusPos;
        if (focusPos) {
            this.getBoardEffect().clearMergeTimelineEffects(focusPos.x, focusPos.y);
        }
    }

    private resetMergeMaskVisual(node: cc.Node | undefined) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        node.color = new cc.Color(255, 255, 255, 255);
        const maskHalfNode = node.getChildByName('maskHalf');
        if (maskHalfNode && cc.isValid(maskHalfNode)) {
            maskHalfNode.active = false;
        }
    }

    private playMergeOldPieceTween(node: cc.Node | undefined, targetPos: cc.Vec2 | null | undefined) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const endPos = targetPos || cc.v2(node.x, node.y);
        cc.Tween.stopAllByTarget(node);
        this.resetMergeMaskVisual(node);
        node.active = true;
        node.opacity = 255;
        cc.tween(node)
            .to(
                this.mergeConvergeDuration,
                {
                    x: endPos.x,
                    y: endPos.y,
                    scaleX: 0,
                    scaleY: 0,
                },
                { easing: 'sineInOut' },
            )
            .call(() => {
                if (cc.isValid(node)) {
                    node.active = false;
                }
            })
            .start();
    }

    private startMergeConvergeTimeline(token: number) {
        const focusPos = this.transitionFocusPos;
        if (!focusPos) {
            return false;
        }

        this.stopMergeTimeline();
        this.mergeConvergeFinished = false;
        const targetItemPos = this.getBoardCellDragLayerPosition(focusPos.x, focusPos.y);
        const targetTopPos = this.getBoardCellTopDragLayerPosition(focusPos.x, focusPos.y) || targetItemPos;
        this.playMergeOldPieceTween(this.transitionShadowItem, targetItemPos);
        this.playMergeOldPieceTween(this.transitionShadowTop, targetTopPos);
        this.playMergeOldPieceTween(this.transitionMergeTargetShadowItem, targetItemPos);

        const driver = { progress: 0 };
        this.mergeTimelineDriver = driver;
        const isCurrent = () => this.mergeTimelineDriver === driver && token === this.boardTransitionToken;

        cc.tween(driver)
            .delay(this.mergeConvergeDuration)
            .call(() => {
                if (!isCurrent()) return;
                this.mergeConvergeFinished = true;
                this.tryStartMergeRevealTimeline();
            })
            .start();
        return true;
    }

    private tryStartMergeRevealTimeline() {
        const request = this.mergeRevealRequest;
        const focusPos = this.transitionFocusPos;
        if (!this.mergeConvergeFinished || !request || !focusPos || request.token !== this.boardTransitionToken) {
            return;
        }

        this.mergeRevealRequest = undefined;
        const driver = { progress: 0 };
        this.mergeTimelineDriver = driver;
        const isCurrent = () => this.mergeTimelineDriver === driver && request.token === this.boardTransitionToken;
        const itemId = Number(this.gameModel.getBoard()?.[focusPos.y]?.[focusPos.x]?.item || 0);
        this.getBoardEffect().playMergeTimelineStars(focusPos.x, focusPos.y, itemId);
        this.revealBoardTransitionFormalNodes(PieceActionType.Merge, false, false);
        const focusKey = this.getTransitionKey(focusPos.x, focusPos.y);
        const resultItem = this.transitionRevealNodes.get(focusKey)?.item;
        this.mergeTimelineResultItem = resultItem;
        if (resultItem && cc.isValid(resultItem)) {
            this.playMergeRevealTween(resultItem);
        }
        this.refreshSelectedCellByCoord(focusPos.x, focusPos.y);
        this.setSelectedNodeActive({ x: focusPos.x, y: focusPos.y, active: true });

        cc.tween(driver)
            .delay(this.mergeRevealGrowDuration + this.mergeRevealSettleDuration)
            .call(() => {
                if (!isCurrent()) return;
                if (this.mergeTimelineResultItem) {
                    this.finishMergeRevealTween(this.mergeTimelineResultItem);
                    this.mergeTimelineResultItem = undefined;
                }
                this.getBoardEffect().clearMergeTimelineEffects(focusPos.x, focusPos.y);
                this.mergeTimelineDriver = undefined;
                request.onComplete();
            })
            .start();
    }

    private playMergeTimeline(token: number, onComplete: () => void) {
        if (!this.transitionFocusPos) {
            return false;
        }
        this.mergeRevealRequest = { token, onComplete };
        this.tryStartMergeRevealTimeline();
        return true;
    }

    /** 清理 move 交换时为“另一颗棋子”创建的影子。 */
    private clearSwapTransitionShadow() {
        if (this.transitionSwapShadowItem) {
            this.transitionSwapShadowItem.destroy();
            this.transitionSwapShadowItem = undefined;
        }
        if (this.transitionSwapShadowTop) {
            this.transitionSwapShadowTop.destroy();
            this.transitionSwapShadowTop = undefined;
        }
        this.refreshDragLayerVisibility();
    }

    /** 用正式节点做一个快照，表现“另一颗棋子被挤回去”的动画。 */
    private createSwapTransitionShadow(options: SwapTransitionShadowOptions) {
        const { itemNode, topNode, startItemPos, startTopPos } = options;
        if (!this.swapTransitionLayer || !startItemPos) return;
        this.clearSwapTransitionShadow();
        if (itemNode && cc.isValid(itemNode)) {
            this.transitionSwapShadowItem = cc.instantiate(itemNode);
            this.transitionSwapShadowItem.parent = this.swapTransitionLayer;
            this.transitionSwapShadowItem.setPosition(startItemPos);
            this.transitionSwapShadowItem.opacity = 255;
            this.transitionSwapShadowItem.zIndex = LayerZIndex.GameSwapShadow;
        }
        if (topNode && cc.isValid(topNode)) {
            this.resetTopPieceVisual(topNode, true);
            this.transitionSwapShadowTop = cc.instantiate(topNode);
            this.transitionSwapShadowTop.parent = this.swapTransitionLayer;
            this.transitionSwapShadowTop.setPosition(startTopPos || startItemPos);
            this.transitionSwapShadowTop.zIndex = LayerZIndex.GameSwapTopShadow;
            this.setTopNodeOpacity(this.transitionSwapShadowTop, 255);
        }
        this.refreshDragLayerVisibility();
    }

    /**
     * 进入“拖拽节点 -> 正式棋盘节点”的交接阶段。
     * 简单说就是：先让影子继续顶住画面，再把真实节点悄悄放回棋盘，等刷新完再露脸。
     */
    private disableVisualInput(node: cc.Node) {
        this.concurrentMoveTouchRuntimes.delete(node);
        const disableNodeInput = (current: cc.Node) => {
            if (current.name === this.getSelectedNodeName()) {
                cc.Tween.stopAllByTarget(current);
                current.setScale(1, 1);
                current.active = false;
            }
            current.getComponents(cc.Button).forEach(component => {
                component.enabled = false;
            });
            current.getComponents(cc.BlockInputEvents).forEach(component => {
                component.enabled = false;
            });
            current.off(cc.Node.EventType.TOUCH_START);
            current.off(cc.Node.EventType.TOUCH_MOVE);
            current.off(cc.Node.EventType.TOUCH_END);
            current.off(cc.Node.EventType.TOUCH_CANCEL);
            current.children.forEach(disableNodeInput);
        };
        disableNodeInput(node);
    }

    private getFormalItemNodeByGitemid(gitemid: number) {
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            for (let x = 0; x < row.length; x++) {
                if (Number(row[x]?.gitemid || 0) === gitemid) {
                    return this.getItemNodeByCoord(x, y);
                }
            }
        }
        return undefined;
    }

    /** 动画节点只负责接收触摸，实际拖拽仍交给当前棋盘数据对应的正式节点。 */
    private bindConcurrentMoveTouch(piece: ConcurrentMovePieceVisual) {
        const node = piece.itemNode;
        if (!node || !cc.isValid(node) || !piece.gitemid) {
            return;
        }
        const oldRuntime = this.concurrentMoveTouchRuntimes.get(node);
        if (oldRuntime) {
            oldRuntime.gitemid = piece.gitemid;
            oldRuntime.retired = false;
            return;
        }

        const runtime: ConcurrentMoveTouchRuntime = {
            node,
            gitemid: piece.gitemid,
            activeTouch: false,
            retired: false,
        };
        this.concurrentMoveTouchRuntimes.set(node, runtime);
        node.on(
            cc.Node.EventType.TOUCH_START,
            (event: cc.Event.EventTouch) => {
                const formalItemNode = this.getFormalItemNodeByGitemid(runtime.gitemid);
                if (!formalItemNode || !cc.isValid(formalItemNode)) {
                    return;
                }
                runtime.activeTouch = true;
                this.onTouchStart({
                    currentTarget: formalItemNode,
                    getID: event.getID ? event.getID.bind(event) : undefined,
                    getTouches: event.getTouches ? event.getTouches.bind(event) : undefined,
                    stopPropagation: event.stopPropagation ? event.stopPropagation.bind(event) : undefined,
                });
                if (!this.dragSession) {
                    runtime.activeTouch = false;
                }
            },
            this,
        );
        node.on(
            cc.Node.EventType.TOUCH_MOVE,
            (event: cc.Event.EventTouch) => {
                if (runtime.activeTouch) {
                    this.onTouchMove(event);
                }
            },
            this,
        );
        const finishTouch = (event: cc.Event.EventTouch) => {
            if (runtime.activeTouch) {
                this.onTouchEnd(event);
            }
            runtime.activeTouch = false;
            if (runtime.retired) {
                this.retireConcurrentMoveTouchRuntime(runtime, true);
            }
        };
        node.on(cc.Node.EventType.TOUCH_END, finishTouch, this);
        node.on(cc.Node.EventType.TOUCH_CANCEL, finishTouch, this);
    }

    private retireConcurrentMoveTouchRuntime(runtime: ConcurrentMoveTouchRuntime, force = false) {
        runtime.retired = true;
        cc.Tween.stopAllByTarget(runtime.node);
        if (runtime.activeTouch && !force) {
            runtime.node.opacity = 0;
            return;
        }
        this.concurrentMoveTouchRuntimes.delete(runtime.node);
        if (cc.isValid(runtime.node)) {
            runtime.node.targetOff(this);
            runtime.node.destroy();
        }
    }

    private clearConcurrentMoveTouchRuntimes(force = false) {
        Array.from(this.concurrentMoveTouchRuntimes.values()).forEach(runtime =>
            this.retireConcurrentMoveTouchRuntime(runtime, force),
        );
    }

    private cloneConcurrentMoveVisualNode(data: CloneConcurrentMoveVisualNodeOptions) {
        const { sourceNode, parentNode, startPos, zIndex, isTopNode = false } = data;
        if (!sourceNode || !cc.isValid(sourceNode) || !parentNode || !cc.isValid(parentNode) || !startPos) {
            return undefined;
        }
        const clone = GameBoardCellFactory.createPieceVisual(sourceNode);
        clone.parent = parentNode;
        clone.setPosition(startPos);
        clone.zIndex = zIndex;
        clone.active = true;
        this.disableVisualInput(clone);
        if (isTopNode) {
            clone.setScale(1, 1);
            this.resetTopPieceVisual(clone, true);
            GameBoardEffect.restartActiveTopEffects(clone, sourceNode);
        } else {
            this.resetPieceAnimationNode(clone);
            this.setItemCellOpacity(clone, 255);
        }
        return clone;
    }

    private reparentConcurrentMoveVisualNode(data: ReparentConcurrentMoveVisualNodeOptions) {
        const { node, parentNode, zIndex, isTopNode = false } = data;
        if (!node || !cc.isValid(node) || !parentNode || !cc.isValid(parentNode)) {
            return undefined;
        }
        const worldPos = node.parent ? this.getNodeWorldPosition(node) : undefined;
        if (node.parent !== parentNode) {
            node.removeFromParent(false);
            parentNode.addChild(node);
            if (worldPos) {
                const localPos = parentNode.convertToNodeSpaceAR(worldPos);
                node.setPosition(localPos);
            }
        }
        node.zIndex = zIndex;
        node.active = true;
        this.disableVisualInput(node);
        if (isTopNode) {
            node.setScale(1, 1);
            this.resetTopPieceVisual(node, true);
            GameBoardEffect.restartActiveTopEffects(node);
        } else {
            this.resetPieceAnimationNode(node);
        }
        return node;
    }

    private takeConcurrentMovePieceVisual(gitemid: number, allowLocalReturnHandoff = true) {
        if (!gitemid) {
            return undefined;
        }
        for (const [requestId, visual] of Array.from(this.concurrentMoveVisuals.entries())) {
            const pieceIndex = visual.pieces.findIndex(piece => piece.gitemid === gitemid);
            if (pieceIndex < 0) {
                continue;
            }
            if (!allowLocalReturnHandoff && requestId < 0) {
                this.finishConcurrentMoveVisual(requestId);
                continue;
            }
            const [piece] = visual.pieces.splice(pieceIndex, 1);
            const transferredNodes = new Set<cc.Node>();
            if (piece.itemNode && cc.isValid(piece.itemNode)) {
                transferredNodes.add(piece.itemNode);
            }
            if (piece.topNode && cc.isValid(piece.topNode)) {
                transferredNodes.add(piece.topNode);
            }
            // Keep this piece at its current visual position, then close the rest of the old swap animation.
            transferredNodes.forEach(node => {
                cc.Tween.stopAllByTarget(node);
                visual.activeTweenNodes.delete(node);
            });
            this.resetTopPieceVisual(piece.topNode, true);
            visual.nodes = visual.nodes.filter(node => !transferredNodes.has(node));
            visual.tweens = visual.tweens.filter(tween => !transferredNodes.has(tween.node));
            this.finishConcurrentMoveVisual(requestId);
            return piece;
        }
        return undefined;
    }

    private captureConcurrentMoveVisual(
        data: CaptureConcurrentMoveVisualOptions,
    ): ConcurrentMoveVisualDraft | undefined {
        const {
            sourceX,
            sourceY,
            targetX,
            targetY,
            hadOccupiedTarget,
            sourceGitemid,
            targetGitemid,
            skipOccupiedTargetVisual = false,
        } = data;
        this.ensureDragLayer();
        const sourceItemNode = this.dragSession?.itemShadow || this.dragSession?.selection.itemNode || this.currNode;
        if (!sourceItemNode || !cc.isValid(sourceItemNode) || !this.boardTransitionLayer) {
            return undefined;
        }

        const sourceBoardItemPos = this.getBoardCellDragLayerPosition(sourceX, sourceY);
        const targetBoardItemPos = this.getBoardCellDragLayerPosition(targetX, targetY);
        if (!sourceBoardItemPos || !targetBoardItemPos) {
            return undefined;
        }

        const sourceBoardTopPos = this.getBoardCellTopDragLayerPosition(sourceX, sourceY) || sourceBoardItemPos;
        const targetBoardTopPos = this.getBoardCellTopDragLayerPosition(targetX, targetY) || targetBoardItemPos;
        const nodes: cc.Node[] = [];
        const tweens: ConcurrentMoveTween[] = [];
        const pieces: ConcurrentMovePieceVisual[] = [];
        const appendPieceVisual = (pieceData: AppendConcurrentMovePieceVisualOptions) => {
            const {
                gitemid,
                sourceItemNode,
                sourceTopNode,
                parentNode,
                itemStartPos,
                topStartPos,
                itemTargetPos,
                topTargetPos,
                itemZIndex,
                topZIndex,
            } = pieceData;
            const reusedPiece = this.takeConcurrentMovePieceVisual(gitemid);
            const itemVisual =
                this.reparentConcurrentMoveVisualNode({
                    node: reusedPiece?.itemNode,
                    parentNode,
                    zIndex: itemZIndex,
                }) ||
                this.cloneConcurrentMoveVisualNode({
                    sourceNode: sourceItemNode,
                    parentNode,
                    startPos: itemStartPos,
                    zIndex: itemZIndex,
                });
            const topVisual =
                this.reparentConcurrentMoveVisualNode({
                    node: reusedPiece?.topNode,
                    parentNode,
                    zIndex: topZIndex,
                    isTopNode: true,
                }) ||
                this.cloneConcurrentMoveVisualNode({
                    sourceNode: sourceTopNode,
                    parentNode,
                    startPos: topStartPos,
                    zIndex: topZIndex,
                    isTopNode: true,
                });
            const itemDuration = itemVisual
                ? this.getDistanceBasedDuration({
                      startPos: cc.v2(itemVisual.x, itemVisual.y),
                      targetPos: itemTargetPos,
                  })
                : 0;
            const topDuration = topVisual
                ? this.getDistanceBasedDuration({
                      startPos: cc.v2(topVisual.x, topVisual.y),
                      targetPos: topTargetPos,
                  })
                : 0;
            const duration = Math.max(itemDuration, topDuration);
            if (itemVisual) {
                nodes.push(itemVisual);
                tweens.push({ node: itemVisual, targetPos: itemTargetPos, duration });
            }
            if (topVisual) {
                nodes.push(topVisual);
                tweens.push({ node: topVisual, targetPos: topTargetPos, duration });
            }
            if (itemVisual || topVisual) {
                pieces.push({ gitemid, itemNode: itemVisual, topNode: topVisual });
            }
        };

        const activeSourceTopNode = this.getActiveDragTopNode();
        const sourceItemStartPos = this.getActiveDragItemPosition();
        const sourceTopStartPos = activeSourceTopNode ? cc.v2(activeSourceTopNode.x, activeSourceTopNode.y) : undefined;
        appendPieceVisual({
            gitemid: sourceGitemid,
            sourceItemNode,
            sourceTopNode: activeSourceTopNode,
            parentNode: this.boardTransitionLayer,
            itemStartPos: sourceItemStartPos,
            topStartPos: sourceTopStartPos,
            itemTargetPos: targetBoardItemPos,
            topTargetPos: targetBoardTopPos,
            itemZIndex: 2,
            topZIndex: 3,
        });

        if (hadOccupiedTarget && !skipOccupiedTargetVisual && this.swapTransitionLayer) {
            appendPieceVisual({
                gitemid: targetGitemid,
                sourceItemNode: this.getItemNodeByCoord(targetX, targetY),
                sourceTopNode: this.getBoardTopCellNode(targetX, targetY),
                parentNode: this.swapTransitionLayer,
                itemStartPos: targetBoardItemPos,
                topStartPos: targetBoardTopPos,
                itemTargetPos: sourceBoardItemPos,
                topTargetPos: sourceBoardTopPos,
                itemZIndex: 0,
                topZIndex: 1,
            });
        }

        if (nodes.length === 0) {
            return undefined;
        }
        this.refreshDragLayerVisibility();
        return {
            source: { x: sourceX, y: sourceY },
            target: { x: targetX, y: targetY },
            nodes,
            tweens,
            pieces,
        };
    }

    private destroyConcurrentMoveVisualNodes(nodes: cc.Node[]) {
        nodes.forEach(node => {
            if (!node || !cc.isValid(node)) return;
            const touchRuntime = this.concurrentMoveTouchRuntimes.get(node);
            if (touchRuntime) {
                this.retireConcurrentMoveTouchRuntime(touchRuntime);
                return;
            }
            cc.Tween.stopAllByTarget(node);
            node.destroy();
        });
    }

    private setConcurrentMoveFormalCellOpacity(coord: BoardCoord, opacity: number, preserveTaskBg = false) {
        this.setItemCellOpacity(this.getBoardItemCellNode(coord.x, coord.y), opacity);
        const bottomNode = this.getBoardBottomCellNode(coord.x, coord.y);
        if (preserveTaskBg) {
            this.setBottomNodeOpacityPreservingTaskBg(bottomNode, opacity);
        } else {
            this.setBottomNodeOpacity(bottomNode, opacity);
        }
        this.setTopNodeOpacity(this.getBoardTopCellNode(coord.x, coord.y), opacity);
    }

    private holdConcurrentMoveFormalCell(coord: BoardCoord, preserveTaskBg = false) {
        const key = this.getTransitionKey(coord.x, coord.y);
        this.concurrentMoveHiddenCellCounts.set(key, (this.concurrentMoveHiddenCellCounts.get(key) || 0) + 1);
        this.setConcurrentMoveFormalCellOpacity(coord, 0, preserveTaskBg);
    }

    public isConcurrentMoveFormalCellHidden(x: number, y: number) {
        const dragCoord = this.dragSession?.selection.coord;
        const isActiveDragFormalCellHidden =
            !!this.dragSession?.originItemParent && dragCoord?.x === x && dragCoord?.y === y;
        return (
            isActiveDragFormalCellHidden ||
            (this.concurrentMoveHiddenCellCounts.get(this.getTransitionKey(x, y)) || 0) > 0
        );
    }

    private releaseConcurrentMoveFormalCell(coord: BoardCoord, preserveTaskBg = false) {
        const key = this.getTransitionKey(coord.x, coord.y);
        const count = this.concurrentMoveHiddenCellCounts.get(key) || 0;
        if (count > 1) {
            this.concurrentMoveHiddenCellCounts.set(key, count - 1);
            return;
        }
        this.concurrentMoveHiddenCellCounts.delete(key);
        if (this.transitionLockKeys.has(key)) {
            return;
        }
        if (this.hasBuildTransitionForKey(key)) {
            this.setConcurrentMoveFormalCellOpacity(coord, 0);
            return;
        }
        const activeDragCoord = this.dragSession?.selection.coord;
        if (this.dragSession?.originItemParent && activeDragCoord?.x === coord.x && activeDragCoord?.y === coord.y) {
            return;
        }
        this.setConcurrentMoveFormalCellOpacity(coord, 255, preserveTaskBg);
        if (this.specialDragHintState.dimmedKeys.has(key)) {
            this.setBoardPieceOpacity(coord.x, coord.y, this.specialDragDimOpacity);
        }
        this.refreshTaskMapAfterVisualRelease?.([coord]);
    }

    private scheduleConcurrentMoveFormalCellRefresh(coords: BoardCoord[]) {
        const coordMap = new Map<string, BoardCoord>();
        coords.forEach(coord => coordMap.set(this.getTransitionKey(coord.x, coord.y), coord));
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            const releasedCoords: BoardCoord[] = [];
            coordMap.forEach((coord, key) => {
                const activeDragCoord = this.dragSession?.selection.coord;
                const isActiveDragCell =
                    !!this.dragSession?.originItemParent &&
                    activeDragCoord?.x === coord.x &&
                    activeDragCoord?.y === coord.y;
                if (
                    (this.concurrentMoveHiddenCellCounts.get(key) || 0) > 0 ||
                    this.transitionLockKeys.has(key) ||
                    this.hasBuildTransitionForKey(key) ||
                    isActiveDragCell
                ) {
                    return;
                }
                this.setConcurrentMoveFormalCellOpacity(coord, 255);
                if (this.specialDragHintState.dimmedKeys.has(key)) {
                    this.setBoardPieceOpacity(coord.x, coord.y, this.specialDragDimOpacity);
                }
                releasedCoords.push(coord);
            });
            if (releasedCoords.length > 0) {
                this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
            }
        }, 0);
    }

    private finishConcurrentMoveVisual(requestId: number) {
        const visual = this.concurrentMoveVisuals.get(requestId);
        if (!visual) {
            return;
        }
        this.concurrentMoveVisuals.delete(requestId);
        if (visual.fallbackFinalize) {
            this.unschedule(visual.fallbackFinalize);
        }
        this.destroyConcurrentMoveVisualNodes(visual.nodes);
        this.releaseConcurrentMoveFormalCell(visual.source);
        this.releaseConcurrentMoveFormalCell(visual.target);
        // A handed-off touch can finish the old visual and start the next move in the same frame.
        // Re-apply the formal board state after that frame, unless another transition owns the cell.
        this.scheduleConcurrentMoveFormalCellRefresh([visual.source, visual.target]);
        this.refreshDragLayerVisibility();
    }

    private playExchangeMoveTween(options: ExchangeMoveTweenOptions) {
        const { node, targetPos, duration, onFinished } = options;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(
                duration,
                { x: targetPos.x, y: targetPos.y },
                {
                    easing: 'quadOut',
                },
            )
            .call(onFinished)
            .start();
    }

    private startConcurrentMoveVisual(draft: ConcurrentMoveVisualDraft, requestId: number, onFinished?: () => void) {
        const visual: ConcurrentMoveVisual = {
            ...draft,
            requestId,
            activeTweenNodes: new Set<cc.Node>(),
        };
        this.concurrentMoveVisuals.set(requestId, visual);
        this.holdConcurrentMoveFormalCell(visual.source);
        this.holdConcurrentMoveFormalCell(visual.target);
        visual.pieces.forEach(piece => this.bindConcurrentMoveTouch(piece));

        let maxDuration = 0;
        const finishVisual = () => {
            if (this.concurrentMoveVisuals.get(requestId) !== visual) {
                return;
            }
            this.finishConcurrentMoveVisual(requestId);
            onFinished?.();
        };
        visual.fallbackFinalize = finishVisual;
        const finishOneTween = (node: cc.Node) => {
            if (!visual.activeTweenNodes.delete(node)) {
                return;
            }
            if (visual.activeTweenNodes.size === 0) {
                finishVisual();
            }
        };
        visual.tweens.forEach(({ node, targetPos, duration }) => {
            if (!node || !cc.isValid(node)) return;
            if (duration <= 0) {
                node.setPosition(targetPos);
                return;
            }
            visual.activeTweenNodes.add(node);
            maxDuration = Math.max(maxDuration, duration);
            this.playExchangeMoveTween({ node, targetPos, duration, onFinished: () => finishOneTween(node) });
        });
        if (visual.activeTweenNodes.size === 0) {
            finishVisual();
        } else {
            this.scheduleOnce(finishVisual, maxDuration + 0.1);
        }
    }

    private clearConcurrentMoveVisuals() {
        const hiddenCoords = Array.from(this.concurrentMoveHiddenCellCounts.keys()).map(key => {
            const [y, x] = key.split('-').map(Number);
            return { x, y };
        });
        Array.from(this.concurrentMoveVisuals.keys()).forEach(requestId => this.finishConcurrentMoveVisual(requestId));
        const hadHiddenCells = this.concurrentMoveHiddenCellCounts.size > 0;
        this.concurrentMoveHiddenCellCounts.clear();
        if (hadHiddenCells) {
            this.refreshTaskMapAfterVisualRelease?.(hiddenCoords);
        }
    }

    private submitConcurrentBoardMove(data: SubmitConcurrentBoardMoveOptions) {
        const { sourceX, sourceY, targetX, targetY, hadOccupiedTarget, sourceGitemid, targetGitemid } = data;
        const shouldRetargetBuildTransition =
            hadOccupiedTarget && this.hasBuildTransitionForKey(this.getTransitionKey(targetX, targetY));
        const visualDraft = this.captureConcurrentMoveVisual({
            sourceX,
            sourceY,
            targetX,
            targetY,
            hadOccupiedTarget,
            sourceGitemid,
            targetGitemid,
            skipOccupiedTargetVisual: shouldRetargetBuildTransition,
        });
        this.restoreDraggedNode();
        this.setWarehouseHotAreaActive(false);
        this.isAnimatingDrop = false;
        let optimisticApplied = false;
        let visualStarted = false;
        const requestId = this.pieceCreate.pieveMove(
            { newX: targetX, newY: targetY, oldX: sourceX, oldY: sourceY },
            {
                onOptimisticApplied: optimisticRequestId => {
                    optimisticApplied = true;
                    if (shouldRetargetBuildTransition) {
                        this.rerouteBuildTransitionForMoveConflict({ targetX, targetY, sourceX, sourceY });
                    }
                    if (visualDraft) {
                        visualStarted = true;
                        this.startConcurrentMoveVisual(visualDraft, optimisticRequestId);
                    }
                    this.refreshSelectedCellByCoord(targetX, targetY);
                    this.refreshDragLayerVisibility();
                },
                onResolved: (resolvedRequestId, success) => {
                    if (success) {
                        return;
                    }
                    this.finishConcurrentMoveVisual(resolvedRequestId);
                    const [currentX, currentY] = this.gameModel.getCurrGamePos();
                    if (currentX !== targetX || currentY !== targetY) {
                        return;
                    }
                    this.setSelectedNodeActive({ x: targetX, y: targetY, active: false });
                    this.refreshSelectedCellByCoord(sourceX, sourceY);
                    this.setSelectedNodeActive({ x: sourceX, y: sourceY, active: true });
                    this.gameModel.setPrevGamePos(sourceX, sourceY);
                    this.gameModel.setCurrGamePos(sourceX, sourceY);
                },
            },
        );
        if (requestId === undefined || !optimisticApplied) {
            if (visualDraft && !visualStarted) {
                this.destroyConcurrentMoveVisualNodes(visualDraft.nodes);
            }
            this.refreshSelectedCellByCoord(sourceX, sourceY);
            this.gameModel.setCurrGamePos(sourceX, sourceY);
            this.refreshDragLayerVisibility();
            return;
        }
    }

    private playConcurrentReturn(callback?: () => void) {
        const selection = this.dragSession?.selection;
        if (!selection) {
            callback?.();
            return false;
        }
        const { x, y } = selection.coord;
        const piece = this.gameModel.getBoard()?.[y]?.[x];
        const visual = this.captureConcurrentMoveVisual({
            sourceX: x,
            sourceY: y,
            targetX: x,
            targetY: y,
            hadOccupiedTarget: false,
            sourceGitemid: Number(piece?.gitemid || 0),
            targetGitemid: 0,
            skipOccupiedTargetVisual: true,
        });
        if (!visual) {
            return false;
        }
        const itemVisual = visual.pieces[0]?.itemNode;
        const itemTween = itemVisual ? visual.tweens.find(tween => tween.node === itemVisual) : undefined;
        if (
            selection.selectedNode &&
            cc.isValid(selection.selectedNode) &&
            itemVisual &&
            cc.isValid(itemVisual) &&
            itemTween
        ) {
            const selectedVisual = cc.instantiate(selection.selectedNode);
            selectedVisual.parent = itemVisual.parent;
            selectedVisual.setPosition(itemVisual.getPosition());
            selectedVisual.zIndex = itemVisual.zIndex - 1;
            selectedVisual.active = true;
            selectedVisual.setScale(1, 1);
            this.setNodeTreeOpacity(selectedVisual, 255);
            this.disableVisualInput(selectedVisual);
            visual.nodes.push(selectedVisual);
            visual.tweens.push({
                node: selectedVisual,
                targetPos: cc.v2(itemTween.targetPos.x, itemTween.targetPos.y),
                duration: itemTween.duration,
            });
        }

        this.restoreDraggedNode();
        this.setWarehouseHotAreaActive(false);
        this.isAnimatingDrop = false;
        this.isInterruptibleReturn = false;
        this.setSelectedNodeActive({ x, y, active: false });
        this.startConcurrentMoveVisual(visual, this.localReturnVisualIdSeed--, () => {
            this.refreshSelectedCellByCoord(x, y);
            this.setSelectedNodeActive({ x, y, active: true });
        });
        callback?.();
        return true;
    }

    public _startQueuedMergeArrival(action: QueuedMergeAction, durationOverride?: number) {
        let remaining = 0;
        let maxDuration = 0;
        let finalized = false;
        const finishArrival = () => {
            if (finalized) {
                return;
            }
            finalized = true;
            if (action.fallbackFinalize) {
                this.unschedule(action.fallbackFinalize);
                action.fallbackFinalize = undefined;
            }
            action.ready = true;
            this.tryStartQueuedMergeAction();
        };
        const finishOne = () => {
            remaining--;
            if (remaining <= 0) {
                finishArrival();
            }
        };

        action.visual.tweens.forEach(tween => {
            if (!tween.node || !cc.isValid(tween.node)) {
                return;
            }
            const duration = durationOverride !== undefined ? durationOverride : tween.duration;
            if (duration <= 0) {
                tween.node.setPosition(tween.targetPos);
                return;
            }
            remaining++;
            maxDuration = Math.max(maxDuration, duration);
            this.playExchangeMoveTween({
                node: tween.node,
                targetPos: tween.targetPos,
                duration,
                onFinished: finishOne,
            });
        });
        if (remaining === 0) {
            finishArrival();
            return;
        }
        action.fallbackFinalize = finishArrival;
        this.scheduleOnce(finishArrival, maxDuration + 0.1);
    }

    private stopConcurrentMergeTransitionTweens(transition: ConcurrentMergeTransition) {
        if (transition.convergeDriver) {
            cc.Tween.stopAllByTarget(transition.convergeDriver);
            transition.convergeDriver = undefined;
        }
        transition.visual.nodes.forEach(node => {
            if (node && cc.isValid(node)) {
                cc.Tween.stopAllByTarget(node);
            }
        });
        if (transition.targetShadowItem && cc.isValid(transition.targetShadowItem)) {
            cc.Tween.stopAllByTarget(transition.targetShadowItem);
        }
        const taskBgNode = transition.taskBgTransition?.node;
        if (taskBgNode && cc.isValid(taskBgNode)) {
            cc.Tween.stopAllByTarget(taskBgNode);
        }
        const taskOkVisualNode = transition.taskOkTransition?.visualNode;
        if (taskOkVisualNode && cc.isValid(taskOkVisualNode)) {
            cc.Tween.stopAllByTarget(taskOkVisualNode);
        }
    }

    private createMergeTaskBgTransition(source: BoardCoord, target: BoardCoord, predictedItemId: number) {
        const taskBgNode = this.getTaskBgNode(target.x, target.y);
        if (!taskBgNode || !cc.isValid(taskBgNode) || !predictedItemId || !this.predictMergeTaskBgVisible) {
            return undefined;
        }
        return {
            coord: { ...target },
            wasVisible: taskBgNode.active && taskBgNode.opacity > 0,
            shouldVisible: this.predictMergeTaskBgVisible({
                sourceX: source.x,
                sourceY: source.y,
                targetX: target.x,
                targetY: target.y,
                resultItemId: predictedItemId,
            }),
            node: taskBgNode,
        } as MergeTaskBgTransition;
    }

    private createMergeTaskOkTransition(target: BoardCoord, predictedItemId: number) {
        const taskOkNode = this.getTaskOkNode(target.x, target.y);
        if (!taskOkNode || !cc.isValid(taskOkNode) || !predictedItemId || !this.predictTaskOkVisible) {
            return undefined;
        }
        const transition = {
            coord: { ...target },
            wasVisible: taskOkNode.active && taskOkNode.opacity > 0,
            shouldVisible: this.predictTaskOkVisible(predictedItemId),
            node: taskOkNode,
        } as MergeTaskOkTransition;
        this.setTaskOkNodeVisible(taskOkNode, false);
        return transition;
    }

    private playMergeTaskOkTransition(transition: ConcurrentMergeTransition) {
        const state = transition.taskOkTransition;
        const sourceNode = state ? this.getTaskOkNode(state.coord.x, state.coord.y) || state.node : undefined;
        if (!state || !sourceNode || !cc.isValid(sourceNode) || !state.shouldVisible || !this.boardTransitionLayer) {
            return;
        }

        state.node = sourceNode;
        this.setTaskOkNodeVisible(sourceNode, false);
        const sourceVisualRoot = sourceNode.parent?.name === 'itemIcon' ? sourceNode.parent : sourceNode;
        const worldPos = sourceVisualRoot.parent?.convertToWorldSpaceAR(sourceVisualRoot.getPosition());
        if (!worldPos) {
            return;
        }
        const visualNode = cc.instantiate(sourceVisualRoot);
        this.boardTransitionLayer.addChild(visualNode);
        visualNode.setPosition(this.boardTransitionLayer.convertToNodeSpaceAR(worldPos));
        visualNode.zIndex = LayerZIndex.GameTransitionTopShadow;
        this.disableVisualInput(visualNode);
        if (visualNode.name === 'itemIcon') {
            visualNode.children.forEach(child => {
                child.active = child.name === 'taskOK';
            });
        }
        this.setTaskOkNodeVisible(
            visualNode.name === 'taskOK' ? visualNode : visualNode.getChildByName('taskOK'),
            true,
        );
        visualNode.setScale(this.mergeRevealInitialScale, this.mergeRevealInitialScale);
        state.visualNode = visualNode;
        cc.tween(visualNode)
            .to(
                this.mergeRevealGrowDuration,
                { scaleX: this.mergeRevealPeakScale, scaleY: this.mergeRevealPeakScale },
                { easing: 'quadOut' },
            )
            .to(this.mergeRevealSettleDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineOut' })
            .start();
    }

    private finishMergeTaskOkTransition(transition: ConcurrentMergeTransition, visible: boolean) {
        const state = transition.taskOkTransition;
        if (!state) {
            return;
        }
        if (state.visualNode && cc.isValid(state.visualNode)) {
            cc.Tween.stopAllByTarget(state.visualNode);
            state.visualNode.destroy();
        }
        state.visualNode = undefined;
        const taskOkNode = this.getTaskOkNode(state.coord.x, state.coord.y) || state.node;
        this.setTaskOkNodeVisible(taskOkNode, visible);
    }

    private playMergeTaskBgTransition(transition: ConcurrentMergeTransition) {
        const state = transition.taskBgTransition;
        if (!state) {
            return;
        }
        const taskBgNode = this.getTaskBgNode(state.coord.x, state.coord.y) || state.node;
        if (!taskBgNode || !cc.isValid(taskBgNode)) {
            return;
        }
        state.node = taskBgNode;
        this.setBottomNodeOpacityPreservingTaskBg(
            this.getBoardBottomCellNode(state.coord.x, state.coord.y),
            transition.responseReceived ? 255 : 0,
        );
        cc.Tween.stopAllByTarget(taskBgNode);
        taskBgNode.active = state.wasVisible || state.shouldVisible;
        taskBgNode.opacity = state.wasVisible ? 255 : 0;
        if (state.wasVisible === state.shouldVisible) {
            return;
        }
        cc.tween(taskBgNode)
            .to(this.mergeRevealGrowDuration + this.mergeRevealSettleDuration, {
                opacity: state.shouldVisible ? 255 : 0,
            })
            .call(() => {
                if (!cc.isValid(taskBgNode)) {
                    return;
                }
                taskBgNode.active = state.shouldVisible;
                taskBgNode.opacity = state.shouldVisible ? 255 : 0;
            })
            .start();
    }

    private finishMergeTaskBgTransition(transition: ConcurrentMergeTransition, visible: boolean) {
        const state = transition.taskBgTransition;
        const taskBgNode = state ? this.getTaskBgNode(state.coord.x, state.coord.y) || state.node : undefined;
        if (!taskBgNode || !cc.isValid(taskBgNode)) {
            return;
        }
        cc.Tween.stopAllByTarget(taskBgNode);
        taskBgNode.active = visible;
        taskBgNode.opacity = visible ? 255 : 0;
    }

    public isMergeTaskBgTransitionActiveAt(x: number, y: number) {
        return Array.from(this.concurrentMergeTransitions.values()).some(transition => {
            const coord = transition.taskBgTransition?.coord;
            return coord?.x === x && coord?.y === y;
        });
    }

    public isMergeTaskOkTransitionActiveAt(x: number, y: number) {
        return Array.from(this.concurrentMergeTransitions.values()).some(transition => {
            const coord = transition.taskOkTransition?.coord;
            return coord?.x === x && coord?.y === y;
        });
    }

    private setConcurrentMergeResultSpriteSuppressed(transition: ConcurrentMergeTransition, suppressed: boolean) {
        const resultItem = transition.resultItem;
        if (!resultItem || !cc.isValid(resultItem)) {
            transition.resultSpriteSuppressed = false;
            return;
        }
        const sprite = resultItem.getComponent(cc.Sprite);
        if (sprite) {
            sprite.enabled = !suppressed;
        } else {
            resultItem.opacity = suppressed ? 0 : 255;
        }
        transition.resultSpriteSuppressed = suppressed;
    }

    private releaseConcurrentMergeFormalCells(transition: ConcurrentMergeTransition) {
        const coords = transition.heldCoords.splice(0);
        coords.forEach(coord => {
            const taskBgCoord = transition.taskBgTransition?.coord;
            const preserveTaskBg = taskBgCoord?.x === coord.x && taskBgCoord?.y === coord.y;
            this.releaseConcurrentMoveFormalCell(coord, preserveTaskBg);
        });
    }

    private playConcurrentMergeIceBreakEffect(transition: ConcurrentMergeTransition) {
        if (
            !transition.iceMerge ||
            GameBoardEffect.isPrefabEffectDisabled() ||
            !this.boardTransitionLayer ||
            !cc.isValid(this.boardTransitionLayer)
        ) {
            return;
        }
        const targetPos = this.getBoardCellDragLayerPosition(transition.target.x, transition.target.y);
        if (!targetPos) {
            return;
        }

        this.stopConcurrentMergeIceBreakEffect(transition);
        const anchor = new cc.Node('iceBreakEffectAnchor');
        this.boardTransitionLayer.addChild(anchor);
        anchor.setPosition(targetPos);
        anchor.zIndex = LayerZIndex.GameIceBreakEffect;
        const effectRoot = new cc.Node('effect');
        anchor.addChild(effectRoot);
        effectRoot.setPosition(0, 0);
        effectRoot.setContentSize(itemW, itemH);
        transition.iceBreakEffectAnchor = anchor;
        this.refreshDragLayerVisibility();

        const onFinished = () => {
            if (transition.iceBreakEffectAnchor === anchor) {
                transition.iceBreakEffectAnchor = undefined;
            }
            if (cc.isValid(anchor)) {
                anchor.removeFromParent(false);
                anchor.destroy();
            }
            this.refreshDragLayerVisibility();
        };
        void GameBoardEffect.playIceBreakTopEffect({
            owner: this,
            topNode: anchor,
            onFinished,
            canPlay: () =>
                cc.isValid(this.node, true) &&
                transition.iceBreakEffectAnchor === anchor &&
                (this.concurrentMergeTransitions.get(transition.requestId) === transition ||
                    transition.responseReceived),
        });
    }

    private stopConcurrentMergeIceBreakEffect(transition: ConcurrentMergeTransition) {
        const anchor = transition.iceBreakEffectAnchor;
        transition.iceBreakEffectAnchor = undefined;
        if (!anchor || !cc.isValid(anchor)) {
            return;
        }
        GameBoardEffect.stopPooledPrefabEffect(anchor.getChildByName('effect'), ArtPath['FX_bingkuaizhakai'].path);
        anchor.removeFromParent(false);
        anchor.destroy();
        this.refreshDragLayerVisibility();
    }

    private destroyConcurrentMergeTransitionVisuals(
        transition: ConcurrentMergeTransition,
        allowIceBreakEffectToFinish = transition.responseReceived,
    ) {
        this.stopConcurrentMergeTransitionTweens(transition);
        if (!allowIceBreakEffectToFinish) {
            this.stopConcurrentMergeIceBreakEffect(transition);
        }
        this.setConcurrentMergeResultSpriteSuppressed(transition, false);
        this.destroyConcurrentMoveVisualNodes(transition.visual.nodes);
        if (transition.targetShadowItem && cc.isValid(transition.targetShadowItem)) {
            transition.targetShadowItem.destroy();
        }
        transition.targetShadowItem = undefined;
        this.refreshDragLayerVisibility();
    }

    private finalizeConcurrentMergeTransition(transition: ConcurrentMergeTransition) {
        if (this.concurrentMergeTransitions.get(transition.requestId) !== transition) {
            return;
        }
        this.finishMergeTaskBgTransition(
            transition,
            transition.responseReceived
                ? transition.taskBgTransition?.shouldVisible === true
                : transition.taskBgTransition?.wasVisible === true,
        );
        this.finishMergeTaskOkTransition(
            transition,
            transition.responseReceived
                ? transition.taskOkTransition?.shouldVisible === true
                : transition.taskOkTransition?.wasVisible === true,
        );
        this.concurrentMergeTransitions.delete(transition.requestId);
        this.destroyConcurrentMergeTransitionVisuals(transition);
        this.releaseConcurrentMergeFormalCells(transition);
        this.refreshTaskMapAfterMergeTransitions([transition]);
        this.getBoardEffect().clearMergeTimelineEffects(transition.target.x, transition.target.y);
        if (transition.resultCoord) {
            this.getBoardEffect().clearMergeTimelineEffects(transition.resultCoord.x, transition.resultCoord.y);
        }
        this.tryStartPendingBuildTransitions();
        if (transition.responseReceived && transition.resultCoord) {
            const resultItemId = Number(
                transition.generatorUpgrade?.itemId ||
                    this.gameModel.getBoard()?.[transition.resultCoord.y]?.[transition.resultCoord.x]?.item ||
                    0,
            );
            if (resultItemId > 0) {
                this.emitUI(UIEventName.UIGame_BoardTransitionFinished, {
                    cate: PieceActionType.Merge,
                    itemId: resultItemId,
                    generatorUpgrade: transition.generatorUpgrade,
                });
            }
        }
    }

    private tryRevealConcurrentMergeTransition(transition: ConcurrentMergeTransition) {
        if (
            !transition.convergeFinished ||
            transition.previewStarted ||
            !transition.predictedItemId ||
            this.concurrentMergeTransitions.get(transition.requestId) !== transition
        ) {
            return;
        }

        const previewItem = transition.targetShadowItem;
        const itemData = this.TbItem.get(transition.predictedItemId);
        const atlasManager = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const spriteKey =
            this.gameCreateType === 'mist'
                ? Number(itemData?.res || transition.predictedItemId)
                : transition.predictedItemId;
        const spriteFrame = atlasManager?.getSpriteFrame(`${spriteKey}`, this.mistItemDocument ?? itemData?.document);
        if (!previewItem || !cc.isValid(previewItem) || !spriteFrame) {
            transition.previewFinished = true;
            if (transition.responseReceived) {
                this.finalizeConcurrentMergeTransition(transition);
            }
            return;
        }

        transition.previewStarted = true;
        const previewSprite = previewItem.getComponent(cc.Sprite);
        if (previewSprite) {
            previewSprite.spriteFrame = spriteFrame;
        }
        previewItem.name = `${transition.predictedItemId}-${transition.target.y}-${transition.target.x}-0-itemC`;
        previewItem.active = true;
        previewItem.opacity = 255;
        previewItem.setScale(this.mergeRevealInitialScale, this.mergeRevealInitialScale);
        if (transition.iceMerge) {
            previewItem.setContentSize(itemW, itemH);
        }
        this.playConcurrentMergeIceBreakEffect(transition);
        this.setItemCellOpacity(previewItem, 255);
        if (!GameBoardEffect.isPrefabEffectDisabled()) {
            this.getBoardEffect().playMergeTimelineStars(
                transition.target.x,
                transition.target.y,
                transition.predictedItemId,
            );
        }
        this.playMergeTaskBgTransition(transition);
        this.playMergeTaskOkTransition(transition);
        this.tryStartPendingBuildTransitions();

        const driver = { progress: 0 };
        transition.convergeDriver = driver;
        cc.tween(previewItem)
            .to(
                this.mergeRevealGrowDuration,
                { scaleX: this.mergeRevealPeakScale, scaleY: this.mergeRevealPeakScale },
                { easing: 'quadOut' },
            )
            .to(this.mergeRevealSettleDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineOut' })
            .call(() => {
                if (this.concurrentMergeTransitions.get(transition.requestId) !== transition) {
                    return;
                }
                transition.previewFinished = true;
                transition.convergeDriver = undefined;
                if (transition.responseReceived) {
                    this.finalizeConcurrentMergeTransition(transition);
                }
            })
            .start();
    }

    private startConcurrentMergeConverge(transition: ConcurrentMergeTransition) {
        const sourceVisual =
            transition.visual.pieces.find(piece => piece.gitemid === transition.sourceGitemid) ||
            transition.visual.pieces[0];
        transition.visual.pieces.forEach(piece =>
            this.setTaskOkNodeVisible(this.getTaskOkNodeFromNodes(piece.itemNode, piece.topNode), false),
        );
        const targetItemPos = this.getBoardCellDragLayerPosition(transition.target.x, transition.target.y);
        const targetTopPos =
            this.getBoardCellTopDragLayerPosition(transition.target.x, transition.target.y) || targetItemPos;
        this.playMergeOldPieceTween(sourceVisual?.itemNode, targetItemPos);
        this.playMergeOldPieceTween(sourceVisual?.topNode, targetTopPos);
        this.playMergeOldPieceTween(transition.targetShadowItem, targetItemPos);
        const driver = { progress: 0 };
        transition.convergeDriver = driver;
        cc.tween(driver)
            .delay(this.mergeConvergeDuration)
            .call(() => {
                if (this.concurrentMergeTransitions.get(transition.requestId) !== transition) {
                    return;
                }
                transition.convergeFinished = true;
                transition.convergeDriver = undefined;
                this.tryRevealConcurrentMergeTransition(transition);
            })
            .start();
    }

    public isIceMergeTransition(requestId?: number) {
        return requestId !== undefined && this.concurrentMergeTransitions.get(requestId)?.iceMerge === true;
    }

    public completeConcurrentMergeTransition(options: {
        requestId: number;
        resultX: number;
        resultY: number;
        generatorUpgrade?: GeneratorUpgradePopupData;
    }) {
        const { requestId, resultX, resultY, generatorUpgrade } = options;
        const transition = this.concurrentMergeTransitions.get(requestId);
        if (!transition) {
            return false;
        }
        if (transition.responseReceived) {
            return true;
        }
        transition.responseReceived = true;
        transition.generatorUpgrade = generatorUpgrade;
        transition.resultCoord = { x: resultX, y: resultY };
        transition.resultItem = this.getItemNodeByCoord(resultX, resultY);
        this.releaseConcurrentMergeFormalCells(transition);
        this.refreshSelectedCellByCoord(resultX, resultY);
        this.setSelectedNodeActive({ x: resultX, y: resultY, active: true });
        if (transition.previewStarted) {
            this.tryStartPendingBuildTransitions();
        }

        const resultMatchesPreview = resultX === transition.target.x && resultY === transition.target.y;
        const resultItemId = Number(this.gameModel.getBoard()?.[resultY]?.[resultX]?.item || 0);
        const resultMatchesPrediction = resultItemId === transition.predictedItemId;
        if (
            !resultMatchesPreview ||
            !resultMatchesPrediction ||
            transition.previewFinished ||
            !transition.predictedItemId
        ) {
            this.finalizeConcurrentMergeTransition(transition);
            return true;
        }

        this.setConcurrentMergeResultSpriteSuppressed(transition, true);
        return true;
    }

    private rollbackConcurrentMergeTransition(requestId: number) {
        const transition = this.concurrentMergeTransitions.get(requestId);
        if (!transition) {
            return;
        }
        this.finalizeConcurrentMergeTransition(transition);
    }

    private tryFinishConcurrentMergeTransitionAtCoord(coord: BoardCoord) {
        const transition = Array.from(this.concurrentMergeTransitions.values()).find(
            candidate =>
                candidate.resultCoord?.x === coord.x &&
                candidate.resultCoord?.y === coord.y &&
                candidate.responseReceived,
        );
        if (!transition) {
            return false;
        }
        this.finalizeConcurrentMergeTransition(transition);
        return true;
    }

    private tryFinishConcurrentMergeTransitionForTouchStart(currentTarget: cc.Node) {
        const meta = this.parseItemNodeMeta(currentTarget);
        if (!this.tryFinishConcurrentMergeTransitionAtCoord(meta.coord)) {
            return false;
        }
        this.finishMergeRevealTween(currentTarget);
        return true;
    }

    private clearConcurrentMergeTransitions() {
        const transitions = Array.from(this.concurrentMergeTransitions.values());
        transitions.forEach(transition => {
            this.finishMergeTaskBgTransition(
                transition,
                transition.responseReceived
                    ? transition.taskBgTransition?.shouldVisible === true
                    : transition.taskBgTransition?.wasVisible === true,
            );
            this.finishMergeTaskOkTransition(
                transition,
                transition.responseReceived
                    ? transition.taskOkTransition?.shouldVisible === true
                    : transition.taskOkTransition?.wasVisible === true,
            );
            this.destroyConcurrentMergeTransitionVisuals(transition, false);
            this.releaseConcurrentMergeFormalCells(transition);
            this.getBoardEffect().clearMergeTimelineEffects(transition.target.x, transition.target.y);
            if (transition.resultCoord) {
                this.getBoardEffect().clearMergeTimelineEffects(transition.resultCoord.x, transition.resultCoord.y);
            }
        });
        this.concurrentMergeTransitions.clear();
        this.refreshTaskMapAfterMergeTransitions(transitions);
    }

    private refreshTaskMapAfterMergeTransitions(transitions: ConcurrentMergeTransition[]) {
        if (!cc.isValid(this.node, true) || !this.refreshTaskMapAfterMerge || transitions.length === 0) {
            return;
        }
        const coords: BoardCoord[] = [];
        transitions.forEach(transition => {
            coords.push(transition.source, transition.target);
            if (transition.resultCoord) {
                coords.push(transition.resultCoord);
            }
        });
        // 回包可能已清空 heldCoords；动画解除占用后仍需按最新订单重算标记。
        this.refreshTaskMapAfterMerge(coords);
    }

    private submitQueuedBoardMerge(data: SubmitQueuedBoardMergeOptions) {
        const { sourceX, sourceY, targetX, targetY, sourceGitemid, targetGitemid } = data;
        this.ensureDragLayer();
        const visual = this.captureConcurrentMoveVisual({
            sourceX,
            sourceY,
            targetX,
            targetY,
            hadOccupiedTarget: true,
            sourceGitemid,
            targetGitemid,
            skipOccupiedTargetVisual: true,
        });
        const targetPos = this.getBoardCellDragLayerPosition(targetX, targetY);
        if (!visual || !targetPos || !this.boardTransitionLayer) {
            return false;
        }
        const targetShadowItem = this.cloneConcurrentMoveVisualNode({
            sourceNode: this.getItemNodeByCoord(targetX, targetY),
            parentNode: this.boardTransitionLayer,
            startPos: targetPos,
            zIndex: 1,
        });
        this.restoreDraggedNode();
        this.setWarehouseHotAreaActive(false);
        this.isAnimatingDrop = false;
        this.isInterruptibleReturn = false;
        const source = { x: sourceX, y: sourceY };
        const target = { x: targetX, y: targetY };
        const board = this.gameModel.getBoard();
        const predictedItemId = this.getPredictedMergeItemId(board?.[sourceY]?.[sourceX], board?.[targetY]?.[targetX]);
        const iceMerge =
            this.gameCreateType === 'normal' &&
            (Number(board?.[sourceY]?.[sourceX]?.type) === ChessType.ice ||
                Number(board?.[targetY]?.[targetX]?.type) === ChessType.ice);
        const taskBgTransition = this.createMergeTaskBgTransition(source, target, predictedItemId);
        const taskOkTransition = this.createMergeTaskOkTransition(target, predictedItemId);
        this.holdConcurrentMoveFormalCell(source);
        this.holdConcurrentMoveFormalCell(target, !!taskBgTransition);
        let transition: ConcurrentMergeTransition | undefined;
        const requestId = this.pieceCreate.pieveMove(
            { newX: targetX, newY: targetY, oldX: sourceX, oldY: sourceY },
            {
                onOptimisticApplied: resolvedRequestId => {
                    transition = {
                        requestId: resolvedRequestId,
                        source,
                        target,
                        sourceGitemid,
                        visual,
                        targetShadowItem,
                        heldCoords: [source, target],
                        predictedItemId,
                        iceMerge,
                        convergeFinished: false,
                        previewStarted: false,
                        previewFinished: false,
                        responseReceived: false,
                        resultSpriteSuppressed: false,
                        taskBgTransition,
                        taskOkTransition,
                    };
                    this.concurrentMergeTransitions.set(resolvedRequestId, transition);
                    this.startConcurrentMergeConverge(transition);
                },
                onResolved: (resolvedRequestId, success) => {
                    if (!success) {
                        this.rollbackConcurrentMergeTransition(resolvedRequestId);
                        return;
                    }
                    this.completeConcurrentMergeTransition({
                        requestId: resolvedRequestId,
                        resultX: targetX,
                        resultY: targetY,
                    });
                },
            },
        );
        if (requestId === undefined || !transition) {
            this.destroyConcurrentMoveVisualNodes(visual.nodes);
            if (targetShadowItem && cc.isValid(targetShadowItem)) {
                targetShadowItem.destroy();
            }
            this.setTaskOkNodeVisible(taskOkTransition?.node, taskOkTransition?.wasVisible === true);
            this.releaseConcurrentMoveFormalCell(source);
            this.releaseConcurrentMoveFormalCell(target);
            return false;
        }
        this.refreshDragLayerVisibility();
        return true;
    }

    private tryStartQueuedMergeAction() {
        if (this.activeMergeAction || this.hasPendingBoardTransition()) {
            return;
        }
        const action = this.queuedMergeActions[0];
        if (!action?.ready) {
            return;
        }
        this.queuedMergeActions.shift();
        this.activeMergeAction = action;
        this.isAnimatingDrop = true;
        this.boardTransitionToken++;
        this.clearMergeTransitionTouchProxy(true);
        this.clearMergeHintEffect();
        this.transitionLockKeys.clear();
        this.transitionRevealNodes.clear();
        this.transitionMoveContext = {
            sourceX: action.source.x,
            sourceY: action.source.y,
            targetX: action.target.x,
            targetY: action.target.y,
            hadOccupiedTarget: true,
        };
        this.transitionExpectedCate = PieceActionType.Merge;
        this.transitionFocusPos = { ...action.target };
        this.transitionLockKeys.add(this.getTransitionKey(action.source.x, action.source.y));
        this.transitionLockKeys.add(this.getTransitionKey(action.target.x, action.target.y));
        const sourceVisual =
            action.visual.pieces.find(piece => piece.gitemid === action.sourceGitemid) || action.visual.pieces[0];
        this.transitionShadowItem = sourceVisual?.itemNode;
        this.transitionShadowTop = sourceVisual?.topNode;
        this.transitionMergeTargetShadowItem = action.targetShadowItem;
        this.releaseConcurrentMoveFormalCell(action.source);
        this.releaseConcurrentMoveFormalCell(action.target);
        this.refreshDragLayerVisibility();
        this.startMergeConvergeTimeline(this.boardTransitionToken);
        this.pieceCreate.pieveMove({
            newX: action.target.x,
            newY: action.target.y,
            oldX: action.source.x,
            oldY: action.source.y,
        });
    }

    private clearQueuedMergeActions() {
        const actions = this.queuedMergeActions.splice(0);
        actions.forEach(action => {
            if (action.fallbackFinalize) {
                this.unschedule(action.fallbackFinalize);
            }
            this.destroyConcurrentMoveVisualNodes(action.visual.nodes);
            if (action.targetShadowItem && cc.isValid(action.targetShadowItem)) {
                action.targetShadowItem.destroy();
            }
            this.releaseConcurrentMoveFormalCell(action.source);
            this.releaseConcurrentMoveFormalCell(action.target);
        });
    }

    private beginBoardTransition(options: BeginBoardTransitionOptions) {
        const { lockCells, focusPos, moveContext, expectedCate } = options;
        this.boardTransitionToken++;
        this.clearMergeTransitionTouchProxy(true);
        this.clearMergeHintEffect();
        this.transitionLockKeys.clear();
        this.transitionRevealNodes.clear();
        this.transitionMoveContext = moveContext;
        this.transitionExpectedCate = expectedCate;
        this.clearSwapTransitionShadow();
        if (moveContext?.hadOccupiedTarget) {
            moveContext.buildRetargeted = this.rerouteBuildTransitionForMoveConflict({
                targetX: moveContext.targetX,
                targetY: moveContext.targetY,
                sourceX: moveContext.sourceX,
                sourceY: moveContext.sourceY,
            });
        }
        lockCells.forEach(({ x, y }) => {
            this.transitionLockKeys.add(this.getTransitionKey(x, y));
        });
        this.transitionFocusPos = focusPos;
        this.createTransitionShadow();
        if (expectedCate === PieceActionType.Merge && focusPos) {
            this.createMergeTargetTransitionShadow(focusPos.x, focusPos.y);
        } else {
            this.destroyMergeTargetTransitionShadow();
        }
        this.restoreDraggedNode(true);
        this.refreshDragLayerVisibility();
        this.setWarehouseHotAreaActive(false);
    }

    public isBoardBusy(): boolean {
        return (
            this.boardInteractionLocked ||
            !!this.dragSession ||
            this.isAnimatingDrop ||
            this.concurrentMoveVisuals.size > 0 ||
            this.concurrentMergeTransitions.size > 0 ||
            this.hasPendingBoardTransition() ||
            this.hasPendingBuildTransition() ||
            this.hasRunningBuildTransition()
        );
    }

    /** 当前是否还有等待 `gameChange()` 刷新完成的拖拽过渡。 */
    public hasPendingBoardTransition() {
        return this.transitionLockKeys.size > 0;
    }

    private rollbackActiveMergeAction() {
        const action = this.activeMergeAction;
        if (!action) {
            return false;
        }
        this.stopMergeTimeline();
        [this.transitionShadowItem, this.transitionShadowTop, this.transitionMergeTargetShadowItem].forEach(node => {
            if (!node || !cc.isValid(node)) {
                return;
            }
            node.active = true;
            node.opacity = 255;
            node.scaleX = 1;
            node.scaleY = 1;
        });
        const transitionToken = ++this.boardTransitionToken;
        const sourceItemPos = this.getBoardCellDragLayerPosition(action.source.x, action.source.y) || undefined;
        const sourceTopPos = this.getBoardCellTopDragLayerPosition(action.source.x, action.source.y) || sourceItemPos;
        this.resetTopPieceVisual(this.transitionShadowTop, true);
        const shadowNodes = [this.transitionShadowItem, this.transitionShadowTop].filter(
            (node): node is cc.Node => !!node && cc.isValid(node),
        );
        let remaining = 0;
        let maxDuration = 0;
        let finalized = false;
        let fallbackFinalize = () => {};
        const finalizeRollback = () => {
            if (finalized || transitionToken !== this.boardTransitionToken) {
                return;
            }
            finalized = true;
            this.unschedule(fallbackFinalize);
            shadowNodes.forEach(node => {
                if (cc.isValid(node)) {
                    node.destroy();
                }
            });
            this.transitionShadowItem = undefined;
            this.transitionShadowTop = undefined;
            this.destroyMergeTargetTransitionShadow();
            this.transitionRevealNodes.forEach(({ item, bottom, top, itemStateNodes }) => {
                if (item && cc.isValid(item)) {
                    this.setItemCellOpacity(item, 255);
                    this.restoreBuildItemChildNodes(item, itemStateNodes, ['taskOK']);
                }
                this.setBottomNodeOpacity(bottom, 255);
                this.setTopNodeOpacity(top, 255);
            });
            this.transitionLockKeys.clear();
            this.transitionRevealNodes.clear();
            this.transitionMoveContext = undefined;
            this.transitionExpectedCate = undefined;
            this.transitionFocusPos = undefined;
            this.setConcurrentMoveFormalCellOpacity(action.source, 255);
            this.setConcurrentMoveFormalCellOpacity(action.target, 255);
            this.activeMergeAction = undefined;
            this.isAnimatingDrop = false;
            this.refreshDragLayerVisibility();
            this.tryStartQueuedMergeAction();
        };
        const finishOne = () => {
            remaining--;
            if (remaining <= 0) {
                finalizeRollback();
            }
        };
        const moveNode = (node: cc.Node | undefined, targetPos?: cc.Vec2) => {
            if (!node || !cc.isValid(node) || !targetPos) {
                return;
            }
            const duration = this.getDistanceBasedDuration({ startPos: cc.v2(node.x, node.y), targetPos });
            if (duration <= 0) {
                node.setPosition(targetPos);
                return;
            }
            remaining++;
            maxDuration = Math.max(maxDuration, duration);
            this.playExchangeMoveTween({ node, targetPos, duration, onFinished: finishOne });
        };
        moveNode(this.transitionShadowItem, sourceItemPos);
        moveNode(this.transitionShadowTop, sourceTopPos);
        if (remaining === 0) {
            finalizeRollback();
        } else {
            fallbackFinalize = finalizeRollback;
            this.scheduleOnce(fallbackFinalize, maxDuration + 0.1);
        }
        return true;
    }

    public rollbackBoardTransition() {
        if (this.activeMergeAction) {
            this.isAnimatingDrop = false;
        }
        if (this.rollbackActiveMergeAction()) {
            return;
        }
        if (this.hasPendingBoardTransition()) {
            this.cancelWarehouseTransition();
            return;
        }
        this.isAnimatingDrop = false;
        this.setWarehouseHotAreaActive(false);
        this.refreshDragLayerVisibility();
    }

    /** 判断指定格子是否还在等待 build 飞行落地，避免正式节点过早播放出现动画。 */
    public hasPendingBuildTransitionAt(x: number, y: number) {
        const key = this.getTransitionKey(x, y);
        return this.pendingBuildTransitions.some(v => v.key === key) || this.runningBuildTransitionKeys.has(key);
    }

    public hasLuckyPieceFlightAt(x: number, y: number) {
        const key = this.getTransitionKey(x, y);
        return this.pendingBuildTransitions.some(v => v.key === key && v.luckyPieceFlight);
    }

    /**
     * 入仓请求如果没有真正成功，就撤销“吸附到仓库”的过渡表现。
     * 这里不要直接把原棋盘节点显示出来，而是让影子节点按“非法落点回原位”的节奏飞回原格。
     */
    public cancelWarehouseTransition(onFinished?: () => void) {
        const transitionToken = this.boardTransitionToken;
        const targetItemPos =
            this.currNode && cc.isValid(this.currNode) ? this.getNodeDragLayerPosition(this.currNode) : undefined;
        const targetTopPos =
            this.currNodeTop && cc.isValid(this.currNodeTop)
                ? this.getNodeDragLayerPosition(this.currNodeTop)
                : targetItemPos;
        const shadowItem =
            this.transitionShadowItem && cc.isValid(this.transitionShadowItem) ? this.transitionShadowItem : undefined;
        const shadowTop =
            this.transitionShadowTop && cc.isValid(this.transitionShadowTop) ? this.transitionShadowTop : undefined;
        const finalizeRollback = () => {
            this.transitionRevealNodes.forEach(({ item, bottom, top, itemStateNodes }) => {
                if (item && cc.isValid(item)) {
                    this.setItemCellOpacity(item, 255);
                    this.restoreBuildItemChildNodes(item, itemStateNodes, ['taskOK']);
                }
                if (bottom && cc.isValid(bottom)) {
                    this.setBottomNodeOpacity(bottom, 255);
                }
                if (top && cc.isValid(top)) {
                    this.setTopNodeOpacity(top, 255);
                }
            });

            if (this.transitionShadowItem && cc.isValid(this.transitionShadowItem)) {
                cc.Tween.stopAllByTarget(this.transitionShadowItem);
                this.transitionShadowItem.destroy();
            }
            this.transitionShadowItem = undefined;

            if (this.transitionShadowTop && cc.isValid(this.transitionShadowTop)) {
                cc.Tween.stopAllByTarget(this.transitionShadowTop);
                this.transitionShadowTop.destroy();
            }
            this.transitionShadowTop = undefined;

            this.destroyMergeTargetTransitionShadow();

            this.clearSwapTransitionShadow();
            this.transitionLockKeys.clear();
            this.transitionRevealNodes.clear();
            this.transitionMoveContext = undefined;
            this.transitionExpectedCate = undefined;
            this.transitionFocusPos = undefined;

            if (this.currNode && cc.isValid(this.currNode)) {
                this.setItemCellOpacity(this.currNode, 255);
                this.restoreBuildItemChildNodes(this.currNode, this.hiddenDragItemStateNodes);
                this.hiddenDragItemStateNodes = undefined;
            }
            if (this.currNodeBottom && cc.isValid(this.currNodeBottom)) {
                this.setBottomNodeOpacity(this.currNodeBottom, 255);
            }
            if (this.currNodeTop && cc.isValid(this.currNodeTop)) {
                this.setTopNodeOpacity(this.currNodeTop, 255);
            }

            this.isAnimatingDrop = false;
            this.setWarehouseHotAreaActive(false);
            this.restoreCurrentSelectedNode();
            this.refreshDragLayerVisibility();
            onFinished?.();
            this.tryStartQueuedMergeAction();
        };

        if ((!shadowItem && !shadowTop) || (!targetItemPos && !targetTopPos)) {
            finalizeRollback();
            return;
        }

        let tweenCount = 0;
        let maxDuration = 0;
        let finalized = false;
        let fallbackFinalize = () => {};
        const finishRollback = () => {
            if (finalized || transitionToken !== this.boardTransitionToken) {
                return;
            }
            finalized = true;
            this.unschedule(fallbackFinalize);
            finalizeRollback();
        };
        fallbackFinalize = () => {
            finishRollback();
        };
        const finishOneTween = () => {
            if (finalized) {
                return;
            }
            tweenCount--;
            if (tweenCount > 0) return;
            finishRollback();
        };
        const moveNode = (node: cc.Node | undefined, nextPos?: cc.Vec2) => {
            if (!node || !cc.isValid(node) || !nextPos) return;
            const startPos = cc.v2(node.x, node.y);
            const duration = this.getDistanceBasedDuration({ startPos, targetPos: nextPos });
            if (duration <= 0) {
                node.setPosition(nextPos);
                return;
            }
            tweenCount++;
            maxDuration = Math.max(maxDuration, duration);
            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .to(
                    duration,
                    { x: nextPos.x, y: nextPos.y },
                    {
                        easing: 'quadOut',
                    },
                )
                .call(finishOneTween)
                .start();
        };

        moveNode(shadowItem, targetItemPos || targetTopPos);
        moveNode(shadowTop, targetTopPos || targetItemPos);
        if (tweenCount === 0) {
            finishRollback();
        } else {
            this.scheduleOnce(fallbackFinalize, maxDuration + 0.1);
        }
    }

    /**
     * `GameCreate.gameChange()` 刷每个格子时会调到这里。
     * 命中过渡锁的格子先隐藏，等影子演完再把正式节点亮出来，避免闪屏。
     */
    public syncBoardTransitionCell(data: SyncTransitionCellOptions) {
        const { x, y, itemNode, bottomNode, topNode } = data;
        const key = this.getTransitionKey(x, y);
        if (this.isConcurrentMoveFormalCellHidden(x, y)) {
            this.setItemCellOpacity(itemNode, 0);
            if (this.isMergeTaskBgTransitionActiveAt(x, y)) {
                this.setBottomNodeOpacityPreservingTaskBg(bottomNode, 0);
            } else {
                this.setBottomNodeOpacity(bottomNode, 0);
            }
            this.setTopNodeOpacity(topNode, 0);
        }
        if (!this.transitionLockKeys.has(key)) return;

        const transitionNode = this.transitionRevealNodes.get(key) || {};
        let itemStateNodes = transitionNode.itemStateNodes;
        if (itemNode && cc.isValid(itemNode)) {
            if (transitionNode.item !== itemNode || !itemStateNodes) {
                itemStateNodes = this.hideBuildItemChildNodes(itemNode);
            }
            this.setItemCellOpacity(itemNode, 0);
            transitionNode.item = itemNode;
            transitionNode.itemStateNodes = itemStateNodes;
        }
        if (bottomNode && cc.isValid(bottomNode)) {
            this.setBottomNodeOpacity(bottomNode, 0);
            transitionNode.bottom = bottomNode;
        }
        if (topNode && cc.isValid(topNode)) {
            this.setTopNodeOpacity(topNode, 0);
            transitionNode.top = topNode;
        }
        this.transitionRevealNodes.set(key, transitionNode);
        if (
            this.transitionExpectedCate === PieceActionType.Merge &&
            this.transitionFocusPos?.x === x &&
            this.transitionFocusPos?.y === y &&
            itemNode
        ) {
            this.createMergeTransitionTouchProxy(itemNode);
        }
    }

    /** build 专用：目标格先别露脸，等飞行动画飞到位后再显示正式节点。 */
    public syncBuildTransitionCell(data: SyncTransitionCellOptions) {
        const { x, y, itemNode, bottomNode, topNode } = data;
        const key = this.getTransitionKey(x, y);
        const transition = this.pendingBuildTransitions.find(v => v.key === key);
        if (!transition) return;
        const token = this.getBuildRevealToken(key);
        const oldRevealNode = this.buildRevealNodes.get(key);
        const boardRevealNode = this.transitionRevealNodes.get(key);
        const boardItemStateNodes = boardRevealNode?.item === itemNode ? boardRevealNode?.itemStateNodes : undefined;
        const itemStateNodes =
            oldRevealNode?.itemStateNodes || boardItemStateNodes || this.hideBuildItemChildNodes(itemNode);
        if (itemNode && cc.isValid(itemNode)) {
            this.setItemCellOpacity(itemNode, 0);
        }
        if (bottomNode && cc.isValid(bottomNode)) {
            this.setBottomNodeOpacity(bottomNode, 0);
        }
        if (topNode && cc.isValid(topNode)) {
            this.setTopNodeOpacity(topNode, 0);
        }
        this.buildRevealNodes.set(key, { item: itemNode, bottom: bottomNode, top: topNode, itemStateNodes });
        const maxFlightDuration = Math.max(
            transition.flightMinDuration ?? this.buildFlightDuration,
            transition.flightMaxDuration ?? this.buildFlightMaxDuration,
        );
        const centerSettleDuration = transition.centerSettleDuration ?? this.buildFlightCenterSettleDuration;
        const pieceEffectDuration = transition.pieceEffectFlight
            ? transition.pieceEffectFlight.loadFallbackDuration +
              transition.pieceEffectFlight.arriveFallbackDuration +
              transition.pieceEffectFlight.revealDuration
            : 0;
        const fallbackDuration = Math.max(
            this.buildRevealFallbackDuration,
            maxFlightDuration +
                this.buildFlightEdgePauseDuration +
                centerSettleDuration +
                pieceEffectDuration +
                this.buildRevealFallbackBufferDuration,
        );
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.forceFinishBuildTransition(key, token);
        }, fallbackDuration);
    }

    /**
     * 创建成功后，让新增道具先缩小一下，再回到原始大小。
     * 只处理道具图标本体，避免影响棋盘上的遮罩、倒计时等附属节点。
     */
    public playCreateRevealTween(itemNode?: cc.Node, onFinished?: () => void) {
        if (!itemNode || !cc.isValid(itemNode)) {
            onFinished?.();
            return;
        }
        const animationNodes = this.getItemAnimationNodes(itemNode);
        if (GameBoardEffect.isEffectDisabled()) {
            animationNodes.forEach(node => this.resetPieceAnimationNode(node));
            onFinished?.();
            return;
        }
        if (animationNodes.length === 0) {
            onFinished?.();
            return;
        }
        let pendingCount = animationNodes.length;
        animationNodes.forEach(node => {
            this.resetPieceAnimationNode(node);
            cc.tween(node)
                .to(
                    0.08,
                    { scaleX: 0.72, scaleY: 0.72 },
                    {
                        easing: 'quadOut',
                    },
                )
                .to(
                    0.12,
                    { scaleX: 1, scaleY: 1 },
                    {
                        easing: 'sineOut',
                    },
                )
                .call(() => {
                    if (cc.isValid(node)) {
                        this.resetPieceAnimationNode(node);
                    }
                    pendingCount--;
                    if (pendingCount === 0) {
                        onFinished?.();
                    }
                })
                .start();
        });
    }

    /**
     * 合成成功后，让目标道具做一次“先缩小，再恢复正常”的出现动画。
     * 只处理道具图标本体，避免影响棋盘上的遮罩、倒计时等附属节点。
     */
    public playMergeRevealTween(itemNode?: cc.Node, onFinished?: () => void) {
        if (!itemNode) {
            onFinished?.();
            return;
        }
        const replacedRevealState = this.mergeRevealVisuals.get(itemNode);
        let queuedOnFinished = onFinished;
        if (replacedRevealState?.onFinished) {
            const replacedOnFinished = replacedRevealState.onFinished;
            queuedOnFinished = () => {
                replacedOnFinished();
                onFinished?.();
            };
        }
        if (replacedRevealState) {
            this.finishMergeRevealState({
                itemNode,
                revealState: replacedRevealState,
                revealFormalNode: true,
                completeCallback: false,
            });
        }
        if (!cc.isValid(itemNode)) {
            queuedOnFinished?.();
            return;
        }
        const parent = itemNode.parent;
        if (!parent || !cc.isValid(parent)) {
            queuedOnFinished?.();
            return;
        }

        const visualNode = cc.instantiate(itemNode);
        this.disableVisualInput(visualNode);
        parent.addChild(visualNode);
        visualNode.setPosition(itemNode.getPosition());
        visualNode.zIndex = itemNode.zIndex + 1;
        this.resetPieceAnimationNode(visualNode);
        visualNode.opacity = 255;
        this.resetPieceAnimationNode(itemNode);
        const itemSprite = itemNode.getComponent(cc.Sprite);
        if (itemSprite) {
            itemSprite.enabled = false;
        } else {
            itemNode.opacity = 0;
        }
        const revealState: MergeRevealVisualState = { visualNode, onFinished: queuedOnFinished };
        this.mergeRevealVisuals.set(itemNode, revealState);

        visualNode.setScale(this.mergeRevealInitialScale, this.mergeRevealInitialScale);
        cc.tween(visualNode)
            .to(
                this.mergeRevealGrowDuration,
                { scaleX: this.mergeRevealPeakScale, scaleY: this.mergeRevealPeakScale },
                {
                    easing: 'quadOut',
                },
            )
            .to(
                this.mergeRevealSettleDuration,
                { scaleX: 1, scaleY: 1 },
                {
                    easing: 'sineOut',
                },
            )
            .call(() => {
                if (this.mergeRevealVisuals.get(itemNode) === revealState) {
                    this.finishMergeRevealTween(itemNode);
                }
            })
            .start();
    }

    public finishMergeRevealTween(itemNode?: cc.Node) {
        if (!itemNode) {
            return false;
        }
        const revealState = this.mergeRevealVisuals.get(itemNode);
        if (!revealState) {
            return false;
        }
        return this.finishMergeRevealState({
            itemNode,
            revealState,
            revealFormalNode: true,
            completeCallback: true,
        });
    }

    private finishMergeRevealState(options: FinishMergeRevealStateOptions) {
        const { itemNode, revealState, revealFormalNode, completeCallback } = options;
        if (this.mergeRevealVisuals.get(itemNode) !== revealState) {
            return false;
        }
        this.mergeRevealVisuals.delete(itemNode);
        const { visualNode, onFinished } = revealState;
        if (visualNode && cc.isValid(visualNode)) {
            cc.Tween.stopAllByTarget(visualNode);
            visualNode.destroy();
        }
        if (revealFormalNode && cc.isValid(itemNode)) {
            this.resetPieceAnimationNode(itemNode);
            const itemSprite = itemNode.getComponent(cc.Sprite);
            if (itemSprite) {
                itemSprite.enabled = true;
            }
            itemNode.opacity = 255;
        }
        if (completeCallback) {
            onFinished?.();
        }
        return true;
    }

    private clearMergeRevealVisuals(revealFormalNodes = true, completeCallbacks = revealFormalNodes) {
        Array.from(this.mergeRevealVisuals.entries()).forEach(([itemNode, revealState]) => {
            this.finishMergeRevealState({
                itemNode,
                revealState,
                revealFormalNode: revealFormalNodes,
                completeCallback: completeCallbacks,
            });
        });
    }

    /** 销毁拖拽影子，并按当前棋盘坐标恢复正式节点的显示状态。 */
    private restoreDraggedNode(keepNodesHidden = false) {
        this.clearMergePreviewEffect(false);
        this.clearSpecialDragBoardHints();
        const session = this.dragSession;
        const coord = session?.selection.coord;
        const draggedItemNode = coord
            ? this.getItemNodeByCoord(coord.x, coord.y) || session?.selection.itemNode
            : this.currNode;
        const draggedBottomNode = coord
            ? this.getBoardBottomCellNode(coord.x, coord.y) || session?.selection.bottomNode
            : this.currNodeBottom;
        const draggedTopNode = coord
            ? this.getBoardTopCellNode(coord.x, coord.y) || session?.selection.topNode
            : this.currNodeTop;
        const draggedTopEffectNode = coord ? this.getBoardTopEffectCellNode(coord.x, coord.y) : undefined;
        const itemDragRoot = session?.itemDragRoot;
        if (draggedItemNode && cc.isValid(draggedItemNode)) {
            draggedItemNode.setPosition(0, 0);
            this.setItemCellOpacity(draggedItemNode, keepNodesHidden ? 0 : 255);
            if (keepNodesHidden) {
                this.hiddenDragItemStateNodes = this.hideBuildItemChildNodes(draggedItemNode);
            } else {
                this.restoreBuildItemChildNodes(draggedItemNode, this.hiddenDragItemStateNodes);
                this.hiddenDragItemStateNodes = undefined;
            }
        }
        this.resetFormalBoardItemPosition(draggedItemNode);
        if (draggedBottomNode && cc.isValid(draggedBottomNode)) {
            this.setBottomNodeOpacity(draggedBottomNode, keepNodesHidden ? 0 : 255);
        }
        if (session?.topShadow && cc.isValid(session.topShadow)) {
            GameBoardEffect.transferActiveTopEffect(session.topShadow, draggedTopNode, 'FX_fsqsg');
            GameBoardEffect.transferActiveTopEffect(session.topShadow, draggedTopNode, 'FX_bingxuedaiji');
            GameBoardEffect.transferActiveTopEffect(session.topShadow, draggedTopEffectNode, 'FX_wannengbaoshi');
            GameBoardEffect.transferActiveTopEffect(session.topShadow, draggedTopNode, 'FX_manjijbbs');
        }
        if (draggedTopNode && cc.isValid(draggedTopNode)) {
            this.setTopNodeOpacity(draggedTopNode, keepNodesHidden ? 0 : 255);
        }
        if (session) {
            session.originItemParent = undefined;
        }
        if (session?.topShadow && cc.isValid(session.topShadow)) {
            session.topShadow.destroy();
        }
        if (itemDragRoot && cc.isValid(itemDragRoot)) {
            cc.Tween.stopAllByTarget(itemDragRoot);
            itemDragRoot.destroy();
        }
        if (session) {
            session.itemDragRoot = undefined;
            session.itemShadow = undefined;
            session.topShadow = undefined;
        }
        this.refreshDragLayerVisibility();
        this.clearDragInputState(session);
        this.dragSession = undefined;
    }

    /**
     * 松手后先做一个短吸附动画，让手感更自然。
     * 动画跑完后，才真正进入 move / merge / warehouse 等业务逻辑。
     */
    private finishDirectDrag(data: FinishDirectDragOptions) {
        const {
            targetPos,
            topTargetPos,
            callback,
            shouldRestore = true,
            durationOverride,
            allowTouchInterrupt = false,
        } = data;
        const activeItemNode = this.getActiveDragItemNode();
        const draggedItemNode = this.dragSession?.selection.itemNode || this.currNode;
        if (!draggedItemNode || !cc.isValid(draggedItemNode) || !activeItemNode || !cc.isValid(activeItemNode)) {
            this.isAnimatingDrop = false;
            this.isInterruptibleReturn = false;
            this.restoreDraggedNode();
            this.setWarehouseHotAreaActive(false);
            callback?.();
            return;
        }

        const dropToken = ++this.dropAnimationToken;
        this.isAnimatingDrop = true;
        this.isInterruptibleReturn = allowTouchInterrupt;
        let activeTopNode = this.getActiveDragTopNode();
        const itemStartPos = activeItemNode.getPosition();
        const itemMoveDelta = cc.v2(targetPos.x - itemStartPos.x, targetPos.y - itemStartPos.y);
        const followTopTargetPos = activeTopNode
            ? cc.v2(activeTopNode.x + itemMoveDelta.x, activeTopNode.y + itemMoveDelta.y)
            : topTargetPos;
        const selection = this.dragSession?.selection;
        let tweenCount = 0;
        let maxDuration = 0;
        let finalized = false;
        let fallbackFinalize = () => {};
        const finalizeDrag = () => {
            if (finalized || dropToken !== this.dropAnimationToken) {
                return;
            }
            finalized = true;
            this.unschedule(fallbackFinalize);
            this.isInterruptibleReturn = false;
            if (shouldRestore) {
                this.restoreDraggedNode();
                this.setWarehouseHotAreaActive(false);
                this.isAnimatingDrop = false;
                if (selection) {
                    this.setSelectedNodeActive({ x: selection.coord.x, y: selection.coord.y, active: true });
                }
            }
            callback?.();
        };
        fallbackFinalize = () => {
            finalizeDrag();
        };
        const finishOneTween = () => {
            tweenCount--;
            if (tweenCount > 0) return;
            finalizeDrag();
        };
        const moveNode = (node: cc.Node | undefined, nextPos: cc.Vec2) => {
            if (!node || !cc.isValid(node)) return;
            const startPos = cc.v2(node.x, node.y);
            const duration =
                durationOverride !== undefined
                    ? durationOverride
                    : this.getDistanceBasedDuration({ startPos, targetPos: nextPos });
            if (duration <= 0) {
                node.setPosition(nextPos);
                return;
            }
            tweenCount++;
            maxDuration = Math.max(maxDuration, duration);
            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .to(
                    duration,
                    { x: nextPos.x, y: nextPos.y },
                    {
                        easing: 'quadOut',
                    },
                )
                .call(finishOneTween)
                .start();
        };

        moveNode(activeTopNode, followTopTargetPos);
        moveNode(activeItemNode, targetPos);
        if (tweenCount === 0) {
            finalizeDrag();
        } else {
            this.scheduleOnce(fallbackFinalize, maxDuration + 0.1);
        }
    }

    private finishInterruptibleReturn(callback?: () => void) {
        if (this.playConcurrentReturn(callback)) {
            return;
        }
        const originPos = this.getOriginDragLayerPosition();
        this.finishDirectDrag({
            targetPos: originPos,
            topTargetPos: originPos,
            callback,
            shouldRestore: true,
            allowTouchInterrupt: true,
        });
    }

    private tryInterruptReturnForTouchStart(currentTarget: cc.Node) {
        const session = this.dragSession;
        if (
            !this.isAnimatingDrop ||
            !this.isInterruptibleReturn ||
            session?.phase !== 'dropping' ||
            currentTarget !== session.selection.itemNode
        ) {
            return false;
        }

        const activeItemNode = this.getActiveDragItemNode();
        if (!activeItemNode || !cc.isValid(activeItemNode)) {
            return false;
        }

        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        this.dropAnimationToken++;
        cc.Tween.stopAllByTarget(activeItemNode);
        const activeTopNode = this.getActiveDragTopNode();
        if (activeTopNode && cc.isValid(activeTopNode)) {
            cc.Tween.stopAllByTarget(activeTopNode);
        }
        session.phase = 'pressed';
        session.currentPos = activeItemNode.getPosition();
        session.accumulatedDelta = cc.v2();
        this.isAnimatingDrop = false;
        this.isInterruptibleReturn = false;
        this.setWarehouseHotAreaActive(false);
        if (session.selection.itemId === Items.shears || session.selection.itemId === Items.universal) {
            this.updateSpecialDragBoardHints(session.selection);
        }
        return true;
    }

    /**
     * 某些删除或强制刷新场景会把当前拖拽流程硬打断。
     * 这里负责把 tween、影子节点、选中态一次性清干净，避免脏状态残留。
     */
    public clearDragArtifactsForDelete() {
        const activeMergeAction = this.activeMergeAction;
        const clickSelection = this.dragSession?.selection || this.selectedCell;
        const clickRecordKey = clickSelection ? this.getClickRecordKey(clickSelection) : undefined;
        this.activeTouchId = undefined;
        this.mistAutoFeedAnimating = false;
        this.boardTransitionToken++;
        this.dropAnimationToken++;
        this.isInterruptibleReturn = false;
        this.stopMergeTimeline();
        this.clearMergeTransitionTouchProxy(true);
        this.clearMergeRevealVisuals(true, false);
        this.clearConcurrentMergeTransitions();
        this.clearQueuedMergeActions();
        this.clearConcurrentMoveVisuals();
        const sessionItemNode = this.dragSession?.selection.itemNode || this.currNode;
        const sessionTopNode = this.dragSession?.selection.topNode || this.currNodeTop;
        if (sessionItemNode && cc.isValid(sessionItemNode)) {
            cc.Tween.stopAllByTarget(sessionItemNode);
        }
        if (this.dragSession?.itemDragRoot && cc.isValid(this.dragSession.itemDragRoot)) {
            cc.Tween.stopAllByTarget(this.dragSession.itemDragRoot);
        }
        if (sessionTopNode && cc.isValid(sessionTopNode)) {
            cc.Tween.stopAllByTarget(sessionTopNode);
        }
        if (this.dragSession?.topShadow && cc.isValid(this.dragSession.topShadow)) {
            cc.Tween.stopAllByTarget(this.dragSession.topShadow);
        }
        if (this.transitionShadowItem && cc.isValid(this.transitionShadowItem)) {
            cc.Tween.stopAllByTarget(this.transitionShadowItem);
            this.transitionShadowItem.destroy();
        }
        this.transitionShadowItem = undefined;
        if (this.transitionShadowTop && cc.isValid(this.transitionShadowTop)) {
            cc.Tween.stopAllByTarget(this.transitionShadowTop);
            this.transitionShadowTop.destroy();
        }
        this.transitionShadowTop = undefined;
        this.destroyMergeTargetTransitionShadow();
        if (this.transitionSwapShadowItem && cc.isValid(this.transitionSwapShadowItem)) {
            cc.Tween.stopAllByTarget(this.transitionSwapShadowItem);
        }
        if (this.transitionSwapShadowTop && cc.isValid(this.transitionSwapShadowTop)) {
            cc.Tween.stopAllByTarget(this.transitionSwapShadowTop);
        }
        this.clearSwapTransitionShadow();
        this.transitionRevealNodes.forEach(({ item, bottom, top, itemStateNodes }) => {
            if (item && cc.isValid(item)) {
                this.setItemCellOpacity(item, 255);
                this.restoreBuildItemChildNodes(item, itemStateNodes, ['taskOK']);
            }
            if (bottom && cc.isValid(bottom)) {
                this.setBottomNodeOpacity(bottom, 255);
            }
            if (top && cc.isValid(top)) {
                this.resetTopPieceVisual(top);
                this.setTopNodeOpacity(top, 255);
            }
        });
        const record = clickRecordKey ? this.clickRecords.get(clickRecordKey) : undefined;
        if (record?.timer) {
            clearTimeout(record.timer);
            record.timer = undefined;
        }
        if (record) {
            record.lastClickTime = 0;
        }
        this.transitionLockKeys.clear();
        this.transitionRevealNodes.clear();
        this.transitionMoveContext = undefined;
        this.transitionExpectedCate = undefined;
        this.transitionFocusPos = undefined;
        if (activeMergeAction) {
            this.setConcurrentMoveFormalCellOpacity(activeMergeAction.source, 255);
            this.setConcurrentMoveFormalCellOpacity(activeMergeAction.target, 255);
        }
        this.activeMergeAction = undefined;
        this.isAnimatingDrop = false;
        this.setWarehouseHotAreaActive(false);
        this.restoreDraggedNode();
        if (clickRecordKey) {
            this.clickRecords.delete(clickRecordKey);
        }
        this.setSelectedCell(undefined);
        this.refreshDragLayerVisibility();
    }

    public resetAfterRuntimeError(): void {
        const session = this.dragSession;
        let cleanupError: unknown;
        try {
            [
                () => this.unscheduleAllCallbacks(),
                () => this.stopMergeHintLoop(),
                () => this.clearMergeHintEffect(),
                () => this.stopMergeTimeline(),
                () => this.clearBuildTransition(),
                () => this.clearDragArtifactsForDelete(),
            ].forEach(cleanup => {
                try {
                    cleanup();
                } catch (error) {
                    if (!cleanupError) cleanupError = error;
                }
            });
        } finally {
            // Clear input ownership even when a damaged animation/node throws during cleanup.
            this.activeTouchId = undefined;
            this.dragSession = undefined;
            this.selectedCell = undefined;
            this.currNode = undefined;
            this.currNodeBottom = undefined;
            this.currNodeTop = undefined;
            this.dropAnimationToken++;
            this.boardTransitionToken++;
            this.isAnimatingDrop = false;
            this.isInterruptibleReturn = false;
            this.mistAutoFeedAnimating = false;
            this.transitionLockKeys.clear();
            this.concurrentMoveVisuals.clear();
            this.concurrentMoveHiddenCellCounts.clear();
            this.concurrentMoveTouchRuntimes.clear();
            this.concurrentMergeTransitions.clear();
            this.queuedMergeActions.length = 0;
            this.activeMergeAction = undefined;
            this.transitionRevealNodes.clear();
            this.transitionMoveContext = undefined;
            this.transitionExpectedCate = undefined;
            this.transitionFocusPos = undefined;
            this.pendingBuildTransitions.length = 0;
            this.runningBuildTransitionKeys.clear();
            this.buildRevealTokens.clear();
            this.buildRevealNodes.clear();
            this.buildShadowNodes.clear();
            this.clickRecords.forEach(record => {
                if (record.timer) clearTimeout(record.timer);
            });
            this.clickRecords.clear();
            [session?.itemDragRoot, session?.itemShadow, session?.topShadow].forEach(node => {
                try {
                    if (!node || !cc.isValid(node)) return;
                    node.active = false;
                    cc.Tween.stopAllByTarget(node);
                    node.destroy();
                } catch (error) {
                    console.error('[BoardRecovery] drag shadow cleanup failed', error);
                }
            });
            const dragLayer = this.dragLayer;
            this.dragLayer = undefined;
            this.dragRuntimeLayer = undefined;
            this.boardTransitionLayer = undefined;
            this.swapTransitionLayer = undefined;
            this.buildTransitionLayer = undefined;
            if (dragLayer && cc.isValid(dragLayer)) {
                dragLayer.active = false;
                dragLayer.removeFromParent(false);
                dragLayer.destroy();
            }
        }
        if (cleanupError) throw cleanupError;
    }

    public stopRuntimeArtifacts() {
        this.boardInteractionLocked = false;
        this.clickRecords.forEach(record => {
            if (record.timer) {
                clearTimeout(record.timer);
                record.timer = undefined;
            }
        });
        this.clickRecords.clear();
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        this.clearBuildTransition();
        this.clearDragArtifactsForDelete();
    }

    public stopVisualEffects() {
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        this.pendingBuildTransitions.slice().forEach(transition => {
            if (this.runningBuildTransitionKeys.has(transition.key) || this.buildRevealNodes.has(transition.key)) {
                this.forceFinishBuildTransition(transition.key);
            }
        });
        if (
            this.transitionExpectedCate !== PieceActionType.Merge &&
            this.hasPendingBoardTransition() &&
            this.transitionRevealNodes.size > 0
        ) {
            this.boardTransitionToken++;
            this.revealBoardTransitionFormalNodes(this.transitionExpectedCate, false, false);
            this.finalizeBoardTransition();
        }
        this.boardEffect?.clearAllTopEffectNodes();
    }

    public setBoardInteractionLocked(locked: boolean) {
        if (this.boardInteractionLocked === locked) {
            return;
        }
        this.boardInteractionLocked = locked;
        if (!locked) {
            return;
        }

        this.clickRecords.forEach(record => {
            if (record.timer) {
                clearTimeout(record.timer);
            }
        });
        this.clickRecords.clear();
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        const shouldClearDrag = (this.activeTouchId !== undefined || this.mistAutoFeedAnimating) && !!this.dragSession;
        this.mistAutoFeedAnimating = false;
        if (shouldClearDrag) {
            this.clearDragArtifactsForDelete();
        }
        this.activeTouchId = undefined;
    }

    /** 交单占用当前拖动格时，只取消这一轮输入，不打断其他棋子的过渡动画。 */
    public cancelDragForBoardCells(coords: BoardCoord[]) {
        const session = this.dragSession;
        if (
            !session ||
            !coords.some(coord => coord.x === session.selection.coord.x && coord.y === session.selection.coord.y)
        ) {
            return;
        }

        this.activeTouchId = undefined;
        this.dropAnimationToken++;
        this.isAnimatingDrop = false;
        this.isInterruptibleReturn = false;
        const clickRecordKey = this.getClickRecordKey(session.selection);
        const record = this.clickRecords.get(clickRecordKey);
        if (record?.timer) {
            clearTimeout(record.timer);
        }
        this.clickRecords.delete(clickRecordKey);
        [session.itemDragRoot, session.itemShadow, session.topShadow].forEach(node => {
            if (node && cc.isValid(node)) {
                cc.Tween.stopAllByTarget(node);
                // destroy 在帧末生效，先隐藏，避免交单飞行开始时还留有拖动复制节点。
                node.active = false;
            }
        });
        this.setWarehouseHotAreaActive(false);
        this.restoreDraggedNode();
        this.revokeSelect(false);
    }

    public clearDragArtifactsForDeletedCell(x: number, y: number) {
        const selectedCoord = this.selectedCell?.coord;
        const sessionCoord = this.dragSession?.selection.coord;
        const isSelectedCell = !!selectedCoord && selectedCoord.x === x && selectedCoord.y === y;
        const isSessionCell = !!sessionCoord && sessionCoord.x === x && sessionCoord.y === y;

        if (!isSelectedCell && !isSessionCell) {
            return;
        }

        this.clearDragArtifactsForDelete();
    }

    /**
     * `gameChange()` 全部刷新完成后收尾。
     * 这里会把影子动画结束掉、把正式节点显示出来，并把当前引用切到新的格子节点。
     */
    private revealBoardTransitionFormalNodes(cate?: number, playMergeRevealTween = true, playMergeLevelEffect = true) {
        if (GameBoardEffect.isEffectDisabled()) {
            playMergeLevelEffect = false;
        }
        const mergeFocusKey =
            cate === PieceActionType.Merge && this.transitionFocusPos
                ? this.getTransitionKey(this.transitionFocusPos.x, this.transitionFocusPos.y)
                : '';
        const releasedCoords: BoardCoord[] = [];
        this.transitionRevealNodes.forEach(({ item, bottom, top, itemStateNodes }, key) => {
            if (this.hasBuildTransitionForKey(key) && this.syncBoardItemStateToBuildReveal(key, item, itemStateNodes)) {
                return;
            }
            const [yText, xText] = key.split('-');
            const x = Number(xText);
            const y = Number(yText);
            releasedCoords.push({ x, y });
            if (item && cc.isValid(item)) {
                this.setItemCellOpacity(item, 255);
                this.restoreBuildItemChildNodes(item, itemStateNodes, ['taskOK']);
                const itemId = Number(this.gameModel.getBoard()?.[y]?.[x]?.item || 0);
                if (mergeFocusKey && key === mergeFocusKey) {
                    if (playMergeRevealTween) {
                        this.playMergeRevealTween(item);
                    } else {
                        this.resetPieceAnimationNode(item);
                    }
                    if (playMergeLevelEffect) {
                        this.playMergeLevelEffect(x, y, itemId);
                    }
                } else if (cate === PieceActionType.Create && itemId !== 0) {
                    this.playCreateRevealTween(item);
                }
            }
            if (bottom && cc.isValid(bottom)) {
                this.setBottomNodeOpacity(bottom, 255);
            }
            if (top && cc.isValid(top)) {
                this.resetTopPieceVisual(top);
                this.setTopNodeOpacity(top, 255);
            }
        });
        if (releasedCoords.length > 0) {
            this.refreshTaskMapAfterVisualRelease?.(releasedCoords);
        }
    }

    private finalizeBoardTransition() {
        this.stopMergeTimeline();
        const finishedMergeAction = this.activeMergeAction;
        const finishedCate = this.transitionExpectedCate;
        const focusPos = this.transitionFocusPos;
        const transitionBoard = this.gameModel.getBoard();
        const focusItemId = focusPos ? Number(transitionBoard?.[focusPos.y]?.[focusPos.x]?.item || 0) : 0;
        const finishedItemId = finishedCate === PieceActionType.Merge && focusPos ? focusItemId : 0;
        const shouldRestoreSelection = !!this.transitionFocusPos;
        if (this.transitionShadowItem) {
            this.transitionShadowItem.destroy();
            this.transitionShadowItem = undefined;
        }
        if (this.transitionShadowTop) {
            this.transitionShadowTop.destroy();
            this.transitionShadowTop = undefined;
        }
        this.destroyMergeTargetTransitionShadow();
        this.clearSwapTransitionShadow();
        this.transitionLockKeys.clear();
        this.transitionRevealNodes.clear();
        this.transitionMoveContext = undefined;
        this.transitionExpectedCate = undefined;
        this.hiddenDragItemStateNodes = undefined;
        if (shouldRestoreSelection) {
            this.restoreRecordedSelectedNode();
        }
        this.transitionFocusPos = undefined;
        this.isAnimatingDrop = false;
        this.clearMergeTransitionTouchProxy();
        if (finishedMergeAction && this.activeMergeAction === finishedMergeAction) {
            this.activeMergeAction = undefined;
        }
        this.refreshDragLayerVisibility();
        this.tryStartPendingBuildTransitions();
        this.tryStartQueuedMergeAction();
        if (finishedCate === PieceActionType.Merge && finishedItemId > 0) {
            this.emitUI(UIEventName.UIGame_BoardTransitionFinished, {
                cate: finishedCate,
                itemId: finishedItemId,
            });
        }
    }

    private tryFinishMergeTransitionForTouchStart(currentTarget: cc.Node) {
        const focusPos = this.transitionFocusPos;
        if (this.transitionExpectedCate !== PieceActionType.Merge || !focusPos) {
            return false;
        }
        const meta = this.parseItemNodeMeta(currentTarget);
        if (meta.coord.x !== focusPos.x || meta.coord.y !== focusPos.y) {
            return false;
        }
        const focusKey = this.getTransitionKey(focusPos.x, focusPos.y);
        const revealNode = this.transitionRevealNodes.get(focusKey)?.item;
        if (!revealNode || revealNode !== currentTarget || !cc.isValid(revealNode)) {
            return false;
        }

        this.boardTransitionToken++;
        this.revealBoardTransitionFormalNodes(PieceActionType.Merge, false, false);
        this.finalizeBoardTransition();
        return true;
    }

    private createMergeTransitionTouchProxy(itemNode: cc.Node) {
        const oldProxy = this.mergeTransitionTouchProxy;
        if (oldProxy?.itemNode === itemNode && oldProxy.node && cc.isValid(oldProxy.node)) {
            return;
        }
        this.clearMergeTransitionTouchProxy(true);
        const parent = itemNode.parent;
        if (!parent || !cc.isValid(parent)) {
            return;
        }

        const proxyNode = new cc.Node('mergeTransitionTouchProxy');
        proxyNode.width = Math.max(parent.width || 0, itemNode.width || 0, PieceWidth);
        proxyNode.height = Math.max(parent.height || 0, itemNode.height || 0, PieceHigh);
        proxyNode.setPosition(itemNode.getPosition());
        proxyNode.zIndex = LayerZIndex.GameProxy;
        parent.addChild(proxyNode);
        const runtime = { node: proxyNode, itemNode, activeTouch: false };
        this.mergeTransitionTouchProxy = runtime;
        proxyNode.on(
            cc.Node.EventType.TOUCH_START,
            (event: cc.Event.EventTouch) => {
                if (this.mergeTransitionTouchProxy !== runtime || !cc.isValid(itemNode)) {
                    return;
                }
                runtime.activeTouch = true;
                this.onTouchStart({
                    currentTarget: itemNode,
                    getID: event.getID ? event.getID.bind(event) : undefined,
                    getTouches: event.getTouches ? event.getTouches.bind(event) : undefined,
                    stopPropagation: event.stopPropagation ? event.stopPropagation.bind(event) : undefined,
                });
                if (!this.dragSession) {
                    runtime.activeTouch = false;
                    this.clearMergeTransitionTouchProxy(true);
                }
            },
            this,
        );
        proxyNode.on(
            cc.Node.EventType.TOUCH_MOVE,
            (event: cc.Event.EventTouch) => {
                this.onTouchMove(event);
            },
            this,
        );
        const finishTouch = (event: cc.Event.EventTouch) => {
            this.onTouchEnd(event);
            runtime.activeTouch = false;
            this.clearMergeTransitionTouchProxy(true);
        };
        proxyNode.on(cc.Node.EventType.TOUCH_END, finishTouch, this);
        proxyNode.on(cc.Node.EventType.TOUCH_CANCEL, finishTouch, this);
    }

    private clearMergeTransitionTouchProxy(force = false) {
        const runtime = this.mergeTransitionTouchProxy;
        if (!runtime || (!force && runtime.activeTouch)) {
            return;
        }
        this.mergeTransitionTouchProxy = undefined;
        if (runtime.node && cc.isValid(runtime.node)) {
            runtime.node.targetOff(this);
            runtime.node.destroy();
        }
    }

    public completeBoardTransition(cate?: number) {
        if (this.hasPendingBoardTransition()) {
            if (this.transitionExpectedCate !== undefined && cate !== this.transitionExpectedCate) {
                return;
            }
            if (cate === PieceActionType.Merge) {
                this.isAnimatingDrop = false;
            }
            if (GameBoardEffect.isEffectDisabled() && cate !== PieceActionType.Merge) {
                this.boardTransitionToken++;
                this.revealBoardTransitionFormalNodes(cate, false, false);
                this.finalizeBoardTransition();
                return;
            }
            const transitionToken = this.boardTransitionToken;
            const revealFormalNodes = () => this.revealBoardTransitionFormalNodes(cate);
            const finalizeTransition = () => this.finalizeBoardTransition();
            this.tryStartPendingBuildTransitions();
            const moveContext = cate === PieceActionType.Move ? this.transitionMoveContext : undefined;
            if (moveContext?.hadOccupiedTarget && !moveContext.buildRetargeted) {
                const sourceRevealNodes = this.transitionRevealNodes.get(
                    this.getTransitionKey(moveContext.sourceX, moveContext.sourceY),
                );
                const swapStartItemPos = this.getBoardCellDragLayerPosition(moveContext.targetX, moveContext.targetY);
                const swapEndItemPos = this.getBoardCellDragLayerPosition(moveContext.sourceX, moveContext.sourceY);
                const swapStartTopPos =
                    this.getBoardCellTopDragLayerPosition(moveContext.targetX, moveContext.targetY) || swapStartItemPos;

                if (
                    sourceRevealNodes?.item &&
                    cc.isValid(sourceRevealNodes.item) &&
                    swapStartItemPos &&
                    swapEndItemPos
                ) {
                    this.ensureDragLayer();
                    this.createSwapTransitionShadow({
                        itemNode: sourceRevealNodes.item,
                        topNode: sourceRevealNodes.top,
                        startItemPos: swapStartItemPos,
                        startTopPos: swapStartTopPos || swapStartItemPos,
                    });
                    this.restoreBuildItemChildNodes(this.transitionSwapShadowItem, sourceRevealNodes.itemStateNodes);
                    const swapMoveDelta = cc.v2(
                        swapEndItemPos.x - swapStartItemPos.x,
                        swapEndItemPos.y - swapStartItemPos.y,
                    );
                    const swapEndTopPos = this.transitionSwapShadowTop
                        ? cc.v2(
                              this.transitionSwapShadowTop.x + swapMoveDelta.x,
                              this.transitionSwapShadowTop.y + swapMoveDelta.y,
                          )
                        : swapEndItemPos;
                    let tweenCount = 0;
                    let maxDuration = 0;
                    let finalized = false;
                    let fallbackFinalize = () => {};
                    const finishSwapTransition = () => {
                        if (finalized || transitionToken !== this.boardTransitionToken) {
                            return;
                        }
                        finalized = true;
                        this.unschedule(fallbackFinalize);
                        revealFormalNodes();
                        finalizeTransition();
                    };
                    fallbackFinalize = () => {
                        finishSwapTransition();
                    };
                    const finishOneTween = () => {
                        if (finalized) {
                            return;
                        }
                        tweenCount--;
                        if (tweenCount > 0) return;
                        finishSwapTransition();
                    };
                    const moveNode = (node: cc.Node | undefined, targetPos?: cc.Vec2) => {
                        if (!node || !cc.isValid(node) || !targetPos) return;
                        const startPos = cc.v2(node.x, node.y);
                        const duration = this.getDistanceBasedDuration({ startPos, targetPos });
                        if (duration <= 0) {
                            node.setPosition(targetPos);
                            return;
                        }
                        tweenCount++;
                        maxDuration = Math.max(maxDuration, duration);
                        cc.Tween.stopAllByTarget(node);
                        cc.tween(node)
                            .to(
                                duration,
                                { x: targetPos.x, y: targetPos.y },
                                {
                                    easing: 'quadOut',
                                },
                            )
                            .call(finishOneTween)
                            .start();
                    };
                    moveNode(this.transitionSwapShadowItem, swapEndItemPos);
                    moveNode(this.transitionSwapShadowTop, swapEndTopPos || swapEndItemPos);
                    if (tweenCount > 0) {
                        this.scheduleOnce(fallbackFinalize, maxDuration + 0.1);
                        return;
                    }
                }
            }
            if (cate === PieceActionType.Merge && this.playMergeTimeline(transitionToken, finalizeTransition)) {
                return;
            }
            revealFormalNodes();
            finalizeTransition();
            return;
        }

        this.tryStartPendingBuildTransitions();
    }

    /**
     * 按下时先做三件事：
     * - 记住当前点中的是哪个格子
     * - 记录点击时间，用来区分单击和双击
     * - 先创建一份拖拽现场，后面看位移够不够再决定是否真拖
     */
    private handleTouchStart(event: { currentTarget: cc.Node }) {
        if (this.tryInterruptReturnForTouchStart(event.currentTarget)) return;
        if (this.dragSession) return;
        this.tryFinishConcurrentMergeTransitionForTouchStart(event.currentTarget);
        const finishedMergeTransition = this.tryFinishMergeTransitionForTouchStart(event.currentTarget);
        if (this.isAnimatingDrop && !finishedMergeTransition) return;
        this.finishMergeRevealTween(event.currentTarget);
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        this.resetFormalBoardItemPosition(event.currentTarget);
        const selection = this.createSelectedCell(event.currentTarget);
        if (!selection) {
            return;
        }
        const buildTransitionKey = this.getTransitionKey(selection.coord.x, selection.coord.y);
        if (this.hasBuildTransitionForKey(buildTransitionKey)) {
            this.forceFinishBuildTransition(buildTransitionKey);
        }
        if (
            this.isBoardTransitionInteractionLocked(selection.coord) &&
            !this.canHandoffConcurrentMoveAt(selection.coord)
        ) {
            return;
        }
        if (this.isPendingOrderBoardCoord(selection.coord)) {
            return;
        }
        const currentCell = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        if (this.gameCreateType === 'normal' && currentCell?.item) {
            const model = this.gameModel as GameDataModel;
            if (
                model.isFactoryItemPending(currentCell.item) &&
                ServiceLocator.get<IJsonService>(ServiceName.Json).isFactoryMaterial(currentCell.item)
            ) return;
        }
        if (this.isGuideBoardPieceLocked(Number(currentCell?.gitemid || 0))) {
            return;
        }
        if (!this.canGuideTouchStart(selection.coord)) {
            return;
        }
        if (this.gameCreateType === 'mist' && Number(currentCell?.shade || 0) === 1) {
            return;
        }
        const isMistInfoMask = this.isMistInfoMaskCell(selection);
        if (selection.itemId === 0 && !isMistInfoMask) {
            return;
        }
        if (isMistInfoMask) {
            this.createDragSession(selection);
            return;
        }
        this.setSelectedCell(selection);
        if (this.gameCreateType === 'normal' && currentCell?.mask === 1) {
            // 半遮罩仅允许查看信息，不创建拖拽现场或记录双击操作。
            this.setSelectionSelectedActive(selection, true);
            this.gameModel.setPrevGamePos(selection.coord.x, selection.coord.y);
            this.gameModel.setCurrGamePos(selection.coord.x, selection.coord.y);
            this.emitUI(UIEventName.UIGame_setBottomDetail, {
                itemId: selection.itemId,
                guid: selection.guid,
                source: 'touchStart',
            });
            return;
        }
        const [prevX, prevY] = this.gameModel.getPrevGamePos();
        const [selectedX, selectedY] = this.gameModel.getCurrGamePos();
        const wasSelected = selectedX === selection.coord.x && selectedY === selection.coord.y;
        const clickRecordKey = this.getClickRecordKey(selection);
        const record = this.clickRecords.get(clickRecordKey) || { lastClickTime: 0, timer: undefined };
        const currentTime = Date.now();
        const canGuideClick = this.canGuideClick(selection.coord);
        if (canGuideClick) {
            this.playSelectedPieceClickScale(selection);
        }
        const isDoubleClick = currentTime - record.lastClickTime < this.doubleClickInterval;
        const isMistFeedDoubleClick =
            !isMistInfoMask && canGuideClick && this.canDoubleClickMistFeed(selection) && isDoubleClick;
        if (isMistFeedDoubleClick) {
            record.lastClickTime = 0;
            if (record.timer) {
                clearTimeout(record.timer);
                record.timer = undefined;
            }
            this.clickRecords.set(clickRecordKey, record);
            this.startMistAutoFeed(selection);
            return;
        }
        const isFactoryMaterial = canGuideClick && this.canCollectFactoryGenerator(selection, currentCell);
        const isUnselectedGeneratorDoubleClick =
            !isFactoryMaterial &&
            !isMistInfoMask &&
            canGuideClick &&
            isDoubleClick &&
            record.startedUnselected === true &&
            this.canDoubleClickGeneratorBuild(selection);
        if (isUnselectedGeneratorDoubleClick) {
            record.lastClickTime = 0;
            record.startedUnselected = false;
            if (record.timer) {
                clearTimeout(record.timer);
                record.timer = undefined;
            }
            this.clickRecords.set(clickRecordKey, record);
            this.playUnlockingChestSpeedHint(selection);
            this.processSingleClick(selection);
            return;
        }
        if (isFactoryMaterial) {
            // 工厂材料只看按下前是否已选中，连续两次点击无需匹配双击时间窗。
            if (record.timer) clearTimeout(record.timer);
            this.clickRecords.delete(clickRecordKey);
        } else if (!isMistInfoMask && canGuideClick && this.canDoubleClickQuickSell(selection) && isDoubleClick) {
            // 快捷卖出仍在第二次按下时触发。
            this.emitQuickSell(selection);
            record.lastClickTime = 0;
            if (record.timer) {
                clearTimeout(record.timer);
                record.timer = undefined;
            }
            this.clickRecords.set(clickRecordKey, record);
        } else {
            this.clickRecords.set(clickRecordKey, {
                lastClickTime: canGuideClick ? currentTime : 0,
                timer: undefined,
                startedUnselected: canGuideClick && !wasSelected,
            });
        }
        if (prevX !== -1 && prevY !== -1) {
            this.setSelectedNodeActive({ x: prevX, y: prevY, active: false });
        }
        // 这里只是先准备拖拽现场；如果后面位移不够，就还是按点击处理。
        this.createDragSession(selection, isFactoryMaterial && wasSelected);
        this.emitUI(UIEventName.UIGame_setBottomDetail, {
            itemId: selection.itemId,
            guid: selection.guid,
            source: 'touchStart',
        });
        const selectedNode = selection.selectedNode;
        if (selectedNode) {
            this.setSelectionSelectedActive(selection, true, false);
            this.showMistEatTip(selection);
        }
        this.gameModel.setPrevGamePos(selection.coord.x, selection.coord.y);
    }

    public onTouchStart(event: TouchEventLike) {
        if (this.boardInteractionLocked || this.mistAutoFeedAnimating || this.shouldIgnoreTouch(event)) {
            this.consumeTouch(event);
            return;
        }
        if (!event.currentTarget) return;
        let itemNode = event.currentTarget;
        if (this.gameCreateType === 'normal' && itemNode.name === 'maskHalf') {
            const topCell = itemNode.parent;
            const x = Number(topCell?.name.replace('piece', '')) - 1;
            const y = Number(topCell?.parent?.name.replace('group', ''));
            const resolvedItemNode = this.getItemNodeByCoord(x, y);
            if (!resolvedItemNode) return;
            itemNode = resolvedItemNode;
        }
        this.clearPendingTouchMove();
        this.activeTouchId = this.getTouchId(event);
        this.handleTouchStart({ currentTarget: itemNode });
        if (!this.dragSession) {
            this.activeTouchId = undefined;
        } else {
            this.prepareDragInputState(this.dragSession);
        }
    }

    private clampGuideDragPosition(position: cc.Vec2, itemNode: cc.Node) {
        const bounds = this.getActiveGuideInteractionRule()?.dragWorldBounds;
        if (!bounds || !itemNode.parent) {
            return position;
        }
        const visualNode = this.dragSession?.itemShadow || itemNode;
        const width = visualNode.width || PieceWidth;
        const height = visualNode.height || PieceHigh;
        const left = -width * visualNode.anchorX;
        const bottom = -height * visualNode.anchorY;
        const corners = [
            cc.v2(left, bottom),
            cc.v2(left + width, bottom),
            cc.v2(left, bottom + height),
            cc.v2(left + width, bottom + height),
        ].map(point => visualNode.convertToWorldSpaceAR(point));
        const origin = itemNode.convertToWorldSpaceAR(cc.v2());
        const minX = bounds.left + origin.x - Math.min(...corners.map(point => point.x));
        const maxX = bounds.right + origin.x - Math.max(...corners.map(point => point.x));
        const minY = bounds.bottom + origin.y - Math.min(...corners.map(point => point.y));
        const maxY = bounds.top + origin.y - Math.max(...corners.map(point => point.y));
        const worldPosition = itemNode.parent.convertToWorldSpaceAR(position);
        worldPosition.x = minX <= maxX ? Math.max(minX, Math.min(maxX, worldPosition.x)) : (minX + maxX) / 2;
        worldPosition.y = minY <= maxY ? Math.max(minY, Math.min(maxY, worldPosition.y)) : (minY + maxY) / 2;
        return itemNode.parent.convertToNodeSpaceAR(worldPosition);
    }

    /**
     * 移动阶段先判断有没有真的拖起来。
     * 只有累计位移超过阈值，才会把节点挪到 `dragLayer`，避免点按抖动被误判成拖拽。
     */
    private handleTouchMove(delta: cc.Vec2, pointerWorldPos?: cc.Vec2) {
        const session = this.dragSession;
        if (!session || !cc.isValid(session.selection.itemNode) || !cc.isValid(session.selection.topNode)) return;
        if (this.isMistInfoMaskCell(session.selection)) return;
        if (!this.canGuideDragStart(session.selection.coord)) return;
        let activeTopNode = this.getActiveDragTopNode();
        const scale = session.input.designScale > 0 ? session.input.designScale : 1;
        const moveDelta = cc.v2(delta.x / scale, delta.y / scale);
        let appliedDelta = moveDelta;
        if (session.phase !== 'dragging') {
            // 先累计一段位移，防止用户只是轻微抖了一下手指。
            session.accumulatedDelta.x += moveDelta.x;
            session.accumulatedDelta.y += moveDelta.y;
            const dragDistance = Math.sqrt(
                session.accumulatedDelta.x * session.accumulatedDelta.x +
                    session.accumulatedDelta.y * session.accumulatedDelta.y,
            );
            if (dragDistance < this.dragStartThreshold) {
                return;
            }
            if (!this.beginDirectDrag()) {
                session.accumulatedDelta = cc.v2();
                return;
            }
            session.phase = 'dragging';
            session.collectFactoryOnClick = false;
            // 有绝对指针坐标时会在下方直接吸附中心；内部兼容事件才补累计位移。
            appliedDelta = cc.v2(session.accumulatedDelta.x, session.accumulatedDelta.y);
            session.accumulatedDelta = cc.v2();
        } else {
            if (!this.beginDirectDrag()) {
                return;
            }
        }
        activeTopNode = this.getActiveDragTopNode();
        const activeItemNode = this.getActiveDragItemNode();
        if (!activeItemNode) {
            return;
        }
        const currentPos = activeItemNode.getPosition();
        const currentTopPos = activeTopNode?.getPosition() || currentPos;
        const pointerPos =
            pointerWorldPos && activeItemNode.parent
                ? activeItemNode.parent.convertToNodeSpaceAR(pointerWorldPos)
                : undefined;
        const nextPos = this.clampGuideDragPosition(
            pointerPos || cc.v2(currentPos.x + appliedDelta.x, currentPos.y + appliedDelta.y),
            activeItemNode,
        );
        const newPosX = nextPos.x;
        const newPosY = nextPos.y;
        const moveX = newPosX - currentPos.x;
        const moveY = newPosY - currentPos.y;
        const newTopPosX = currentTopPos.x + moveX;
        const newTopPosY = currentTopPos.y + moveY;
        activeItemNode.setPosition(newPosX, newPosY);
        activeTopNode?.setPosition(newTopPosX, newTopPosY);
        session.currentPos = cc.v2(newPosX, newPosY);
        const isWarehouse = this.isGowarehouse(newPosX, newPosY);
        this.setWarehouseHotAreaActive(isWarehouse);
        const { x: oldX, y: oldY } = session.selection.coord;
        this.updateMergePreviewEffect({ oldX, oldY, currentX: newPosX, currentY: newPosY, isWarehouse });
        const currentPosX = this.gameModel.getCurrGamePos()[0];
        const currentPosY = this.gameModel.getCurrGamePos()[1];
        if (oldX !== -1 && oldY !== -1 && (currentPosX !== oldX || currentPosY !== oldY)) {
            this.gameModel.setCurrGamePos(oldX, oldY);
        }
    }

    public onTouchMove(event: TouchEventLike) {
        if (this.boardInteractionLocked || this.mistAutoFeedAnimating || this.shouldIgnoreTouch(event)) {
            this.consumeTouch(event);
            return;
        }
        if (!event.getDelta && !event.getLocation) return;
        this.queueTouchMove(event);
    }

    /**
     * 松手时分两大类：
     * - 真拖拽：判断是进仓库、落到别的格子，还是无效拖拽回原位
     * - 普通点击：已选中的工厂材料和迷雾气泡道具松手即收取，合成道具快捷卖出保留双击窗口
     */
    private handleTouchEnd(event?: TouchEventLike) {
        const session = this.dragSession;
        if (!session) return;
        if (!cc.isValid(session.selection.itemNode) || !cc.isValid(session.selection.topNode)) {
            this.isAnimatingDrop = false;
            this.setWarehouseHotAreaActive(false);
            this.restoreDraggedNode();
            return;
        }
        const selection = session.selection;
        const { x: oldX, y: oldY } = selection.coord;
        const xPosArr = this.gameModel.getXPosArr();
        const yPosArr = this.gameModel.getYPosArr();
        if (session.phase === 'dragging') {
            // 真拖拽：根据松手时的位置判断最终去向。
            session.phase = 'dropping';
            if (selection.itemId === Items.shears) {
                this.clearShearsPreviewEffect(false);
            } else if (selection.itemId === Items.universal) {
                this.clearUniversalPreviewEffect(false);
            } else {
                this.clearMergePreviewEffect(false);
            }
            if (selection.itemId === Items.shears || selection.itemId === Items.universal) {
                this.clearSpecialDragBoardHints();
            }

            //判断剪刀和合成取消所有特效
            if (selection.itemId === Items.shears || selection.itemId === Items.universal) {
                this.getBoardEffect().clearAllTopEffectNodes();
            }

            const newX = this.touchCoincide.findIntervalLinearX(xPosArr, session.currentPos.x);
            const newY = this.touchCoincide.findIntervalLinearY(yPosArr, session.currentPos.y);
            const isWarehouse = this.isGowarehouse(session.currentPos.x, session.currentPos.y);
            if (!isWarehouse && newX >= 0 && newY >= 0) {
                this.tryFinishConcurrentMergeTransitionAtCoord({ x: newX, y: newY });
            }
            if (
                this.isPendingOrderBoardCoord(selection.coord) ||
                this.isBoardTransitionInteractionLocked(selection.coord) ||
                (!isWarehouse &&
                    (this.isPendingOrderBoardCoord({ x: newX, y: newY }) ||
                        this.isBoardTransitionInteractionLocked({ x: newX, y: newY })))
            ) {
                this.finishInterruptibleReturn(() => {
                    this.gameModel.setCurrGamePos(oldX, oldY);
                });
                return;
            }
            const board = this.gameModel.getBoard();
            const newPiece = board?.[newY]?.[newX];
            const oldPiece = board?.[oldY]?.[oldX];
            const isDifferentBoardCell = newX !== -1 && newY !== -1 && (newX !== oldX || newY !== oldY);
            const chestGeneratorInventoryBlock = isDifferentBoardCell
                ? this.getChestGeneratorMergeInventoryBlock(oldPiece, newPiece)
                : undefined;
            if (chestGeneratorInventoryBlock) {
                this.playNotBuildSound();
                const tipNode =
                    chestGeneratorInventoryBlock === 'source'
                        ? selection.itemNode
                        : this.getBoardItemCellNode(newX, newY);
                if (tipNode && cc.isValid(tipNode)) {
                    this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '不能合成', node: tipNode });
                }
                this.finishInterruptibleReturn(() => {
                    this.gameModel.setCurrGamePos(oldX, oldY);
                });
                return;
            }
            const canMergeTarget = this.canShowMergePreview(oldPiece, newPiece);
            const canShearsTarget = this.canShowShearsPreview(oldPiece, newPiece);
            const canUniversalTarget = this.canShowUniversalPreview(oldPiece, newPiece);
            const canMoveTarget =
                oldPiece?.mask === 0 &&
                Number(oldPiece?.shade || 0) === 0 &&
                newPiece?.mask === 0 &&
                Number(newPiece?.shade || 0) === 0;
            if (
                !this.canGuideDrop({
                    oldCoord: selection.coord,
                    newCoord: { x: newX, y: newY },
                    canMergeTarget,
                    isWarehouse,
                })
            ) {
                this.finishInterruptibleReturn(() => {
                    this.gameModel.setCurrGamePos(oldX, oldY);
                });
            } else if (isWarehouse) {
                // 工厂材料沿用仓库吸附，结束后改由工厂收取流程持有源格。
                const collectFactory = this.canCollectFactoryGenerator(selection, oldPiece, true);
                const warehousePos = this.getWarehouseDragLayerPosition();
                this.finishDirectDrag({
                    targetPos: warehousePos,
                    topTargetPos: warehousePos,
                    callback: () => {
                        if (collectFactory) {
                            this.requestCollectFactoryGenerator(session, true);
                            return;
                        }
                        this.beginBoardTransition({
                            lockCells: [{ x: oldX, y: oldY }],
                            expectedCate: PieceActionType.Del,
                        });
                        this.emitUI(UIEventName.UIGame_gowarehouse);
                    },
                    shouldRestore: collectFactory,
                });
            } else if (
                isDifferentBoardCell &&
                newPiece &&
                oldPiece &&
                (canMoveTarget || canMergeTarget || canShearsTarget || canUniversalTarget)
            ) {
                // 合法落点：先飞到目标格，再交给原有 move/merge 流程处理。
                if (canShearsTarget || canUniversalTarget) {
                    this.finishInterruptibleReturn(() => {
                        this.gameModel.setCurrGamePos(oldX, oldY);
                    });
                    this.pieceCreate.pieveMove({ newX, newY, oldX, oldY });
                } else if (!canMergeTarget) {
                    this.showMaxLevelMergeTip(oldPiece, newPiece, { x: newX, y: newY });
                    this.submitConcurrentBoardMove({
                        sourceX: oldX,
                        sourceY: oldY,
                        targetX: newX,
                        targetY: newY,
                        hadOccupiedTarget: (newPiece?.item ?? 0) !== 0,
                        sourceGitemid: Number(oldPiece.gitemid || 0),
                        targetGitemid: Number(newPiece.gitemid || 0),
                    });
                } else {
                    if (cc.isValid(this.node, true) && this.node.activeInHierarchy) {
                        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
                    }
                    if (
                        !this.submitQueuedBoardMerge({
                            sourceX: oldX,
                            sourceY: oldY,
                            targetX: newX,
                            targetY: newY,
                            sourceGitemid: Number(oldPiece.gitemid || 0),
                            targetGitemid: Number(newPiece.gitemid || 0),
                            durationOverride: 0,
                        })
                    ) {
                        this.finishInterruptibleReturn(() => {
                            this.gameModel.setCurrGamePos(oldX, oldY);
                        });
                    }
                }
            } else {
                // 非法落点：回原位。
                if (
                    newPiece?.mask === 1 &&
                    Number(newPiece.shade || 0) !== 1 &&
                    !canMergeTarget &&
                    !canShearsTarget &&
                    !canUniversalTarget
                ) {
                    const itemName = this.getPieceName(Number(newPiece.item || 0));
                    const tipNode = this.getBoardItemCellNode(newX, newY);
                    if (itemName && tipNode && cc.isValid(tipNode)) {
                        this.emitUI(UIControllerName.UIController_uiCommonGameTip, {
                            text: `需要${itemName}才能合成哦！`,
                            node: tipNode,
                        });
                    }
                }
                this.finishInterruptibleReturn(() => {
                    this.gameModel.setCurrGamePos(oldX, oldY);
                });
            }
        } else {
            // 没有拖够阈值，按点击处理。
            this.restoreDraggedNode();
            if (!this.canGuideClick(selection.coord)) {
                this.clearGuideBlockedClick(selection);
                return;
            }
            if (this.isMistInfoMaskCell(selection)) {
                this.processSingleClick(selection);
                return;
            }
            this.setSelectionSelectedActive(selection, true);
            this.playUnlockingChestSpeedHint(selection);
            const prevPos = this.gameModel.getCurrGamePos();
            if (prevPos[0] === oldX && prevPos[1] === oldY) {
                if (session.collectFactoryOnClick) {
                    if (event?.type !== cc.Node.EventType.TOUCH_CANCEL) {
                        this.requestCollectFactoryGenerator(session);
                    }
                    return;
                }
                // 双击的第二次松手也走这里，避免在按下时把拖动误判为兑换。
                if (this.gameCreateType === 'mist' && this.TbItem.get(selection.itemId)?.cate === ItemCate.BubbleProp) {
                    if (event?.type !== cc.Node.EventType.TOUCH_CANCEL) {
                        this.requestMistBubbleProp(session);
                    }
                    return;
                }
                const clickRecordKey = this.getClickRecordKey(selection);
                const record = this.clickRecords.get(clickRecordKey);
                if (!record) return;
                if (record.timer) {
                    clearTimeout(record.timer);
                }
                // 单击要等双击时间窗结束后再触发，避免双击时先误触发一次单击。
                if (!this.canWaitForDoubleClick(selection)) {
                    record.lastClickTime = 0;
                    record.timer = undefined;
                    this.clickRecords.set(clickRecordKey, record);
                    this.processSingleClick(selection);
                    this.gameModel.setCurrGamePos(oldX, oldY);
                    return;
                }
                record.timer = setTimeout(() => {
                    const currentSelection = this.selectedCell;
                    if (!currentSelection || this.getClickRecordKey(currentSelection) !== clickRecordKey) {
                        record.timer = undefined;
                        return;
                    }
                    this.processSingleClick(selection);
                    record.timer = undefined;
                }, this.doubleClickInterval);
            }
            this.gameModel.setCurrGamePos(oldX, oldY);
        }
        const revokeNode = this.getChildByUrl('bottom/revoke');
        if (revokeNode) {
            revokeNode.active = false;
        }
    }

    public onTouchEnd(event?: TouchEventLike) {
        if (this.boardInteractionLocked || this.mistAutoFeedAnimating) {
            if (event) {
                this.consumeTouch(event);
            }
            this.clearDragInputState();
            this.activeTouchId = undefined;
            return;
        }
        if (event && this.shouldIgnoreTouch(event)) {
            this.consumeTouch(event);
            return;
        }
        if (event) {
            this.queueTouchMove(event, false);
        }
        this.flushPendingTouchMove();
        this.handleTouchEnd(event);
        this.clearDragInputState();
        this.activeTouchId = undefined;
        this.mergeHintController?.scheduleAfterUserOperation();
    }

    private shouldIgnoreTouch(event: TouchEventLike): boolean {
        const touchId = this.getTouchId(event);
        if (this.activeTouchId !== undefined) {
            return touchId !== undefined && touchId !== this.activeTouchId;
        }
        return event.getTouches ? event.getTouches().length >= 2 : false;
    }

    private getTouchId(event: TouchEventLike): number | undefined {
        return event.getID ? event.getID() : undefined;
    }

    private consumeTouch(event: TouchEventLike): void {
        event.stopPropagation?.();
    }

    /**
     * 判断当前位置有没有进入“放进仓库”的热区。
     * 热区跟随 `bottom/warehouse` 的实际布局位置，避免底部适配后还用旧坐标。
     */
    private isGowarehouse(newPosParentX: number, newPosParentY: number) {
        const input = this.dragSession?.input;
        const warehouseEnabled = input ? input.warehouseEnabled : this.isWarehouseEnabled();
        if (!warehouseEnabled) {
            return false;
        }
        const warehouseNode = input ? null : this.getWarehouseTargetNode();
        const warehouseRect =
            input?.warehouseRect || (warehouseNode ? this.getNodeDragLayerRect(warehouseNode, 20) : null);
        if (!warehouseRect) {
            return false;
        }
        return (
            newPosParentX >= warehouseRect.x &&
            newPosParentX <= warehouseRect.x + warehouseRect.width &&
            newPosParentY >= warehouseRect.y &&
            newPosParentY <= warehouseRect.y + warehouseRect.height
        );
    }

    /** 只传递松手时验证过的实例，不走普通仓库的 putin。 */
    private requestCollectFactoryGenerator(session: DragSession, fromWarehouseDrop = false): void {
        const { selection, sourceGitemid } = session;
        const { coord, itemId, guid } = selection;
        const { x, y } = coord;
        const piece = this.gameModel.getBoard()?.[y]?.[x];
        if (
            piece?.gitemid !== sourceGitemid ||
            !this.canCollectFactoryGenerator(selection, piece, fromWarehouseDrop) ||
            this.isPendingOrderBoardCoord(coord) ||
            this.isBoardTransitionInteractionLocked(coord) ||
            this.isGuideBoardPieceLocked(sourceGitemid)
        ) {
            return;
        }
        const request: FactoryCollectRequest = { x, y, guid, gitemid: sourceGitemid, itemId };
        if (fromWarehouseDrop) request.fromWarehouseDrop = true;
        this.emitUI(UIEventName.UIGame_requestCollectFactoryGenerator, request);
    }

    /** 点击时飞向仓库，拖入时已到达。原格由请求方在动画和回包都完成后释放。 */
    public playFactoryCollectFlight(coord: FactoryCollectRequest, onArrived: () => void): (() => void) | undefined {
        if (coord.fromWarehouseDrop) {
            this.holdConcurrentMoveFormalCell(coord);
            onArrived();
            return () => {
                if (cc.isValid(this.node, true)) this.releaseConcurrentMoveFormalCell(coord);
            };
        }
        const target = this.getWarehouseTargetNode();
        const source = this.getItemNodeByCoord(coord.x, coord.y);
        if (!cc.isValid(target, true) || !target.parent || !cc.isValid(source, true) || !source.parent) return;

        const startPos = this.getNodeDragLayerPosition(source);
        const targetPos = this.getNodeDragLayerPosition(target);
        const shadow = this.cloneConcurrentMoveVisualNode({
            sourceNode: source,
            parentNode: this.boardTransitionLayer,
            startPos,
            zIndex: LayerZIndex.GameTransitionShadow,
        });
        if (!shadow) return;

        const duration = this.getDistanceBasedDuration({ startPos, targetPos, minDuration: 0.28, maxDuration: 0.5 });
        const control = this.getBuildFlightControlPoint(startPos, targetPos);
        this.holdConcurrentMoveFormalCell(coord);
        this.refreshDragLayerVisibility();
        cc.tween(shadow)
            .parallel(
                cc.tween().bezierTo(duration, control, control, targetPos),
                cc.tween().to(duration, { scaleX: 0.35, scaleY: 0.35 }, { easing: 'quadIn' }),
            )
            .call(() => {
                shadow.active = false;
                onArrived();
            })
            .start();
        return () => {
            if (cc.isValid(shadow, true)) {
                cc.Tween.stopAllByTarget(shadow);
                shadow.active = false;
                shadow.removeFromParent(false);
                shadow.destroy();
            }
            if (!cc.isValid(this.node, true)) return;
            this.releaseConcurrentMoveFormalCell(coord);
            this.refreshDragLayerVisibility();
        };
    }

    private requestMistBubbleProp(session: DragSession): void {
        const { selection, sourceGitemid } = session;
        const { coord, itemId, guid } = selection;
        const piece = this.gameModel.getBoard()?.[coord.y]?.[coord.x];
        if (
            !piece ||
            piece.guid !== guid ||
            piece.item !== itemId ||
            sourceGitemid <= 0 ||
            piece.gitemid !== sourceGitemid ||
            piece.mask !== 0 ||
            piece.shade ||
            this.isPendingOrderBoardCoord(coord) ||
            this.isBoardTransitionInteractionLocked(coord) ||
            this.isGuideBoardPieceLocked(sourceGitemid)
        ) {
            return;
        }
        this.requestBoardItemSale(coord);
    }

    /** 双击后尝试快捷卖出，但只对 cate=4 的道具生效。 */
    private emitQuickSell(selection: SelectedCell) {
        const board = this.gameModel.getBoard();
        const item = board?.[selection.coord.y]?.[selection.coord.x]?.item;
        if (!item) {
            this.playNotBuildSound();
            return;
        }
        const itemData = this.TbItem.get(Number(item));
        if (!itemData || itemData.cate !== ItemCate.SynthesisProp) {
            if (!this.canSingleClickTriggerAction(selection)) {
                this.playNotBuildSound();
            }
            return;
        }
        this.requestBoardItemSale(selection.coord);
    }

    private requestBoardItemSale(coord: BoardCoord): void {
        const request: QuickSellRequest = { x: coord.x, y: coord.y, showRevoke: false };
        this.emitUI(UIEventName.UIGame_requestSellBoardItem, request);
    }

    /**
     * 单击生成器时，尝试往最近空位吐一个新道具。 真实单击
     * 这里只负责发请求，并把飞行动画需要的起点坐标一并带出去。
     */
    public triggerGeneratorBuild(itemNode: cc.Node, guideTriggerId = 0) {
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }

        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
        this.resetFormalBoardItemPosition(itemNode);
        const selection = this.createSelectedCell(itemNode);
        if (selection) {
            this.playSelectedPieceClickScale(selection);
            this.setSelectionSelectedActive(selection, true);
            this.processSingleClick(selection, guideTriggerId);
        }
    }

    private playUnlockingChestSpeedHint(selection: SelectedCell) {
        if (this.gameCreateType === 'mist' || this.getActiveGuideInteractionRule()?.selectionOnly) {
            return;
        }
        const cell = this.gameModel.getBoard()?.[selection.coord.y]?.[selection.coord.x];
        if (cell?.type !== ChessType.Common || this.TbGeneratorData.get(Number(cell.item))?.type !== 4) {
            return;
        }
        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        if (cell.num !== this.getGeneratorTtlAmount(Number(cell.item)) || cell.end_time <= currentTime) {
            return;
        }
        this.emitUI(UIEventName.UIGame_playBtnNodeEffect, { name: 'speed', type: 'scale', scale: 1.02 });
    }

    private processSingleClick(selection: SelectedCell, guideTriggerId = 0) {
        if (this.boardInteractionLocked || this.getActiveGuideInteractionRule()?.selectionOnly) {
            return;
        }
        const board = this.gameModel.getBoard();
        const currentCell = board?.[selection.coord.y]?.[selection.coord.x];

        if (!currentCell) {
            return;
        }

        // 判断是否是迷雾可挖遮罩。
        if (this.isMistDigMaskCell(currentCell)) {
            this.emitUI(UIEventName.UIMistGame_fogboarddig, currentCell.gitemid);
            return;
        }

        const itemData = this.TbItem.get(Number(selection.itemId));
        const genData = this.TbGeneratorData.get(Number(selection.itemId));

        if (selection.itemId === 0 || !itemData) {
            return;
        }

        const isBubbleCell = this.gameCreateType !== 'mist' && currentCell.type === ChessType.bubble;
        if (
            itemData.cate !== ItemCate.Generator &&
            itemData.cate !== ItemCate.Sand &&
            itemData.cate !== ItemCate.eatGen &&
            !isBubbleCell
        ) {
            return;
        }
        if (this.isMistNoClickGenerator(selection.itemId)) {
            this.playNotBuildSound();
            return;
        }

        const diff = this.gameModel.playerManager.getDiffTime();
        const useChargeAndUnlockState = this.gameCreateType !== 'mist';
        if (
            useChargeAndUnlockState &&
            currentCell.num === 0 &&
            currentCell.end_time >= new Date().getTime() / 1000 + diff
        ) {
            this.playNotBuildSound();
            const curNode = this.getBoardItemCellNode(selection.coord.x, selection.coord.y);
            this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '充能中', node: curNode });
            this.emitUI(UIEventName.UIGame_playBtnNodeEffect, { name: 'speed', type: 'scale', scale: 1.02 });
            return;
        }

        if (isBubbleCell) {
            this.emitUI(UIEventName.UIGame_onBuyClick);
            return;
        }

        if (useChargeAndUnlockState && genData && genData.type === 4) {
            //宝箱
            const currentTime = new Date().getTime() / 1000 + diff;
            const hasOtherUnlockingBox = board.some((row, y) =>
                row.some((cell, x) => {
                    if (!cell || (x === selection.coord.x && y === selection.coord.y)) {
                        return false;
                    }

                    const boxGenData = this.TbGeneratorData.get(Number(cell.item));
                    if (boxGenData?.type !== 4) {
                        return false;
                    }

                    const maxNum = this.getGeneratorTtlAmount(Number(cell.item));
                    const isNormalPiece =
                        cell.type === ChessType.Common ||
                        cell.type === ChessType.luck ||
                        cell.type === ChessType.superLuck;

                    return isNormalPiece && cell.num === maxNum && cell.end_time >= currentTime;
                }),
            );
            if (currentCell.num === 0 && currentCell.end_time === 0) {
                if (hasOtherUnlockingBox) {
                    this.playNotBuildSound();
                    const curNode = this.getBoardItemCellNode(selection.coord.x, selection.coord.y);
                    this.emitUI(UIControllerName.UIController_uiCommonGameTip, {
                        text: '同一时间只能解锁一个箱子',
                        node: curNode,
                    });
                    return;
                }

                this.emitUI(UIEventName.UIGame_onOpenClick);
                return;
            }

            if (currentCell.end_time >= new Date().getTime() / 1000 + diff) {
                this.playNotBuildSound();
                const curNode = this.getBoardItemCellNode(selection.coord.x, selection.coord.y);
                this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '解锁中', node: curNode });
                return;
            }
        }

        // 判断是三选一宝箱
        if (genData && (genData.type === 6 || genData.type === 7)) {
            this.emitUI(UIEventName.UIGame_boxOpen, {
                itemId: selection.itemId,
                sourceX: selection.coord.x,
                sourceY: selection.coord.y,
            });
        } else {
            if (currentCell.num === 0 || (this.gameCreateType === 'mist' && genData?.type === 0)) {
                this.playNotBuildSound();
                return;
            }
            if (this.gameCreateType !== 'mist' && itemData.cate === ItemCate.Sand) {
                this.emitUI(UIEventName.UIGame_requestBuildGenerator, {
                    sourceX: selection.coord.x,
                    sourceY: selection.coord.y,
                    targetX: selection.coord.x,
                    targetY: selection.coord.y,
                    itemId: selection.itemId,
                    sourceGuid: selection.guid,
                    sourceItemPos: this.getNodeDragLayerPosition(selection.itemNode),
                    sourceTopPos: this.getNodeDragLayerPosition(selection.topNode),
                    generatorPieceFlightReadyAt: selection.generatorPieceFlightReadyAt,
                    guideTriggerId: guideTriggerId || undefined,
                } as BuildGeneratorRequest);
                return;
            }
            const surroundingCoords = GameUtil.findNearestEmpty({
                startX: selection.coord.x,
                startY: selection.coord.y,
                board,
                num: 1,
                skipEmptyPos: (x, y) => this.isPendingOrderBoardCoord({ x, y }),
            });
            const target = Array.isArray(surroundingCoords) ? undefined : surroundingCoords;
            if (!target && this.gameCreateType !== 'mist') {
                this.playNotBuildSound();
                const curNode = this.getBoardItemCellNode(selection.coord.x, selection.coord.y);
                this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '棋盘已满', node: curNode });
                return;
            }

            // 迷雾和挖矿满盘时由服务端放入背包，不预占棋盘格。
            if (target) {
                const reservedKey = `${target.x}-${target.y}`;
                if (!GameUtil.findNearestEmptyPos.includes(reservedKey)) {
                    GameUtil.findNearestEmptyPos.push(reservedKey);
                }
            }
            this.emitUI(UIEventName.UIGame_requestBuildGenerator, {
                sourceX: selection.coord.x,
                sourceY: selection.coord.y,
                targetX: target?.x ?? -1,
                targetY: target?.y ?? -1,
                itemId: selection.itemId,
                sourceGuid: selection.guid,
                sourceItemPos: this.getNodeDragLayerPosition(selection.itemNode),
                sourceTopPos: this.getNodeDragLayerPosition(selection.topNode),
                generatorPieceFlightReadyAt: selection.generatorPieceFlightReadyAt,
                guideTriggerId: guideTriggerId || undefined,
            } as BuildGeneratorRequest);
        }
    }

    onDisable() {
        this.boardEffect?.clearAllTopEffectNodes();
        this.clearMergePreviewEffect(false);
        this.clearSpecialDragBoardHints();
        this.stopMergeHintLoop();
        this.clearMergeHintEffect();
    }

    /**
     * 控制当前选中框是否显示。
     * 取消选中时清理真实节点和历史记录，避免坐标已重置时漏关或被后续过渡恢复。
     */
    revokeSelect(isShow: boolean) {
        if (!isShow) {
            this.clearFormalSelectedNodes();
            this.setSelectionSelectedActive(this.selectedCell, false);
            this.setSelectedCell(undefined);
            this.gameModel.setPrevGamePos(-1, -1);
            this.gameModel.setCurrGamePos(-1, -1);
            this.emitUI(UIEventName.UIGame_setBottomDetail);
            return;
        }

        if (this.gameModel.getCurrGamePos()[0] !== -1 && this.gameModel.getCurrGamePos()[1] !== -1) {
            const yPos = this.gameModel.getCurrGamePos()[1];
            const xPos = this.gameModel.getCurrGamePos()[0];
            this.setSelectedNodeActive({ x: xPos, y: yPos, active: isShow });
        }
    }
}
