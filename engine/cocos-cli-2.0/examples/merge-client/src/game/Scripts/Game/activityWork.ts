import HttpManager from '../../FrameWork/manager/HttpManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { ArtPath } from '../Config/ArtPath';
import {
    ServiceName,
    BundleName,
    HapticStyle,
    ItemCate,
    Items,
    ModelName,
    NetRequestCode,
    OrderTypeAvatar,
    PieceActionType,
    SoundID,
    UIEventNameM,
    UIGameGuideTable,
    itemH,
    itemW,
} from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type ActivityDataModel from '../DataModel/ActivityDataModel';
import { BakingContestMatchState } from '../DataModel/BakingContestTypes';
import BakingScoreBanner from './BakingScoreBanner';
import type TreasureDriftDataModel from '../DataModel/TreasureDriftDataModel';
import type GameDataModel from '../DataModel/GameDataModel';
import NetConfig from '../Config/NetConfig';
import type { Item, TBItem } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import { PlistConfig } from '../Config/PlistConfig';
import type {
    activityItemData,
    enterResponse,
    ErrorResponse,
    DriftScoreFlight,
    GameActivityEntryData,
    mapData,
    PieceJson,
    PieceJsonPos,
    ShopBuyToBoardSuccessData,
} from '../Config/types';
import UIUtil from '../UI/Util/UIUtil';
import UITapDismiss from '../UI/Util/UITapDismiss';
import UIFeedEffectUICtrl from '../UI/Game/UIFeedEffectUICtrl';
import GameBoardEffect from './GameBoardEffect';
import GameUtil from './GameUtil';
import PieceAction from './PieceAction';
import type TouchMove from './TouchMove';
import type { BuildTransitionOptions } from './TouchMove';
import TimeoutManager from '../../FrameWork/manager/TimeoutManager';

type ActivityAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
    sample?: () => void;
    _sample?: () => void;
};

type ActivityOrderNode = cc.Node & {
    __orderGuid?: number;
};
type AutoGeneratorReservedEmptyPosOptions = {
    x: number;
    y: number;
    board: PieceJson[][];
    exceptOrderGuid?: number;
};

type ShowMapCreateData = {
    newX: number;
    newY: number;
    item: number;
    guid: number;
    gitemid: number;
    num: number;
    state: number;
    end_time: number;
    type: number;
};

type SequentialShowMapCreateEntry = {
    x: number;
    y: number;
    map: mapData;
    piece: PieceJsonPos;
    dataXY: ShowMapCreateData;
};

type SequentialShowMapCreateMode = 'pieceCreate' | 'gameChange';

type EmitShowMapCreateEntryOptions = {
    entry: SequentialShowMapCreateEntry;
    mode: SequentialShowMapCreateMode;
    gameChangeAuto?: boolean;
    userOperation?: boolean;
    skipOrderRefresh?: boolean;
};

type SequentialShowMapCreateOptions = {
    entries: SequentialShowMapCreateEntry[];
    sourceNode?: cc.Node;
    sourceWorldPos?: cc.Vec2;
    sourceCell?: { x: number; y: number };
    trailEffect?: boolean;
    emitMode?: SequentialShowMapCreateMode;
    gameChangeAuto?: boolean;
    userOperation?: boolean;
    skipOrderRefresh?: boolean;
    fallbackDuration?: number;
    noTransitionDelay?: number;
    sequentialStartInterval?: number;
    buildTransitionOptions?: BuildTransitionOptions;
    onEachStarted?: (entry: SequentialShowMapCreateEntry) => void;
    onEachFinished?: (entry: SequentialShowMapCreateEntry, presented?: boolean) => void;
    onAllStarted?: () => void;
    onFinished?: () => void;
};

type SequentialBagRewardOptions = {
    showBag?: mapData[] | mapData | null;
    sourceWorldPos?: cc.Vec2;
    renderParent?: cc.Node;
    renderZIndex?: number;
    onAllStarted?: () => void;
    onFinished?: () => void;
    effectPath?: string;
    trailEffectPath?: string;
    sequentialStartInterval?: number;
    flightDuration?: number;
    flightPeakScaleMultiplier?: number;
    flightSpeed?: number;
    flightStartSpeed?: number;
    flightArcHeight?: number;
    skipPopScale?: boolean;
    skipScatter?: boolean;
    flightStartScaleRatio?: number;
};
type OrderBagRewardsOptions = {
    showBag?: mapData[] | mapData | null;
    sourceWorldPos?: cc.Vec2;
    onFinished?: () => void;
    onAllStarted?: () => void;
};

type AirdropRewardsSequentialOptions = {
    entries: SequentialShowMapCreateEntry[];
    showBagRewards: mapData[];
    stage: number;
    dynamicSourceNode?: cc.Node;
    sourceWorldPos?: cc.Vec2;
    onFinished?: () => void;
};

type AirdropBirdEffectConfig = {
    path: string;
    clip?: string;
    loopClip?: string;
    leaveClip?: string;
};

type AirdropBirdEffectRuntime = {
    sourceNode?: cc.Node;
    effectNode?: cc.Node;
    maskNode?: cc.Node;
    token?: number;
    config: AirdropBirdEffectConfig;
};

type AirdropRewardRevealNode = cc.Node & {
    __airdropRewardRevealTween?: cc.Tween;
    __airdropRewardRevealFinish?: () => void;
};

type OrderContentViewportNode = cc.Node & {
    __orderContentBusinessActive?: boolean;
    __orderContentViewportCulled?: boolean;
};

type OrderViewportNode = cc.Node & {
    __orderViewportCulled?: boolean;
};

type FireStageRewardRefreshState = {
    stage: number;
    detailCloseRequested: boolean;
    detailNode?: cc.Node;
    rewardDataReady: boolean;
    orderRefreshPending: boolean;
    skipEffect: boolean;
    playing: boolean;
};

type CoinRaceEntryCharacterAnimationOptions = {
    name: string;
    characterNode: cc.Node;
    loadToken: number;
    hiddenChildren: { node: cc.Node; active: boolean }[];
};

type RefreshFireEntryStateOptions = {
    fireNode: cc.Node;
    curNum: number;
    fireTag: number;
    tbDelivery: Item[];
};

type OrderViewportChildNode = cc.Node & {
    __orderViewportBusinessActive?: boolean;
};

type FiveStarOrderTimeNode = cc.Node & {
    __fiveStarOrderTimeBaseY?: number;
};

const OrderContentViewportStateChangedEvent = '__orderContentViewportStateChanged';

type DriftScoreSourceOptions = {
    response: object;
    kind: DriftScoreFlight['kind'];
    sourceNode?: cc.Node;
    worldPos?: { x: number; y: number };
};

export function getOrderContentEntryActive(node?: cc.Node) {
    if (!node || !cc.isValid(node)) {
        return false;
    }
    const viewportNode = node as OrderContentViewportNode;
    return viewportNode.__orderContentBusinessActive ?? node.active;
}

export function setOrderContentEntryActive(node: cc.Node | undefined, active: boolean) {
    if (!node || !cc.isValid(node)) {
        return;
    }

    const viewportNode = node as OrderContentViewportNode;
    const previousActive = getOrderContentEntryActive(node);
    viewportNode.__orderContentBusinessActive = active;
    node.active = active && viewportNode.__orderContentViewportCulled !== true;
    if (previousActive !== active && node.parent && cc.isValid(node.parent)) {
        node.parent.emit(OrderContentViewportStateChangedEvent);
    }
}

export function getOrderViewportChildActive(node?: cc.Node) {
    if (!node || !cc.isValid(node)) {
        return false;
    }
    const viewportNode = node as OrderViewportChildNode;
    return viewportNode.__orderViewportBusinessActive ?? node.active;
}

export function isOrderViewportNodeCulled(orderNode?: cc.Node) {
    return !!orderNode && cc.isValid(orderNode) && (orderNode as OrderViewportNode).__orderViewportCulled === true;
}

export function setOrderViewportChildActive(node: cc.Node | undefined, active: boolean) {
    if (!node || !cc.isValid(node)) {
        return;
    }

    const viewportNode = node as OrderViewportChildNode;
    viewportNode.__orderViewportBusinessActive = active;
    const orderNode = node.parent as OrderViewportNode | null;
    node.active = active && orderNode?.__orderViewportCulled !== true;
}

export function restoreOrderViewportNode(orderNode: cc.Node | undefined) {
    if (!orderNode || !cc.isValid(orderNode)) {
        return;
    }

    const viewportNode = orderNode as OrderViewportNode;
    viewportNode.__orderViewportCulled = false;
    orderNode.children.forEach(child => {
        const businessActive = getOrderViewportChildActive(child);
        (child as OrderViewportChildNode).__orderViewportBusinessActive = businessActive;
        child.active = businessActive;
    });
}

export function setOrderViewportNodeCulled(orderNode: cc.Node | undefined, culled: boolean) {
    if (!orderNode || !cc.isValid(orderNode)) {
        return;
    }

    const viewportNode = orderNode as OrderViewportNode;
    if (viewportNode.__orderViewportCulled === culled) {
        return;
    }
    viewportNode.__orderViewportCulled = culled;
    orderNode.children.forEach(child => {
        const businessActive = getOrderViewportChildActive(child);
        (child as OrderViewportChildNode).__orderViewportBusinessActive = businessActive;
        child.active = !culled && businessActive;
    });
}

export function restoreOrderViewportClone(originalNode: cc.Node, cloneNode: cc.Node) {
    if (
        !originalNode ||
        !cloneNode ||
        !cc.isValid(originalNode) ||
        !cc.isValid(cloneNode) ||
        (originalNode as OrderViewportNode).__orderViewportCulled === undefined
    ) {
        return;
    }

    (cloneNode as OrderViewportNode).__orderViewportCulled = false;
    originalNode.children.forEach((originalChild, index) => {
        const cloneChild = cloneNode.getChildByName(originalChild.name) || cloneNode.children[index];
        if (cloneChild && cc.isValid(cloneChild)) {
            const businessActive = getOrderViewportChildActive(originalChild);
            (cloneChild as OrderViewportChildNode).__orderViewportBusinessActive = businessActive;
            cloneChild.active = businessActive;
        }
    });
}

export default abstract class ActivityWork extends UIComponent {
    private static readonly RealPersonPkRankEffectPaths = [
        '',
        ArtPath['FX_sdjs2_qizhi1'].path,
        ArtPath['FX_sdjs2_qizhi2'].path,
        ArtPath['FX_sdjs2_qizhi3'].path,
        ArtPath['FX_sdjs2_qizhi4'].path,
        ArtPath['FX_sdjs2_qizhi5'].path,
    ];
    private static readonly BoardLockKeyAirdrop = 'airdrop';
    private static readonly BoardLockKeyFeedbackReward = 'feedbackreward';
    private static readonly SequentialRewardBuildTransitionOptions: BuildTransitionOptions = {
        generatorPieceFlight: true,
        rewardPieceFlightScale: true,
    };
    private static readonly SequentialRewardStartInterval = 0.2;
    private static readonly AirdropArriveEffectSpeed = 1.6;
    private static readonly AirdropCenterEffectOffsetY = 300;
    private static readonly AirdropRewardRevealStartScale = 0.5;
    private static readonly AirdropRewardRevealDuration = 0.7;
    private static readonly AirdropBagRewardStartDelay = 0.5;
    private static readonly AirdropBagRewardFlightDuration = 0.28;
    protected readonly orderBagRewardFlightSpeed = 700;
    protected readonly orderBagRewardFlightStartSpeed = 2000;
    protected readonly orderBagRewardFlightArcHeight = 40;
    protected readonly orderBagRewardFlightPeakScale = 1.5;
    private readonly airEntryEffectPath = ArtPath['FX_tongyongxzg'].path;
    private readonly feedbackEffectPath = ArtPath['FX_szhmxd1_1'].path;
    private readonly feedbackMaxEffectPath = ArtPath['FX_szhmxd1_2'].path;
    private readonly carnivalEntryEffectPath = ArtPath['FX_khhdrk'].path;
    private readonly fireEntryEffectPath = ArtPath['FX_dssg_rukou'].path;

    protected touchMove!: TouchMove;
    protected TimeoutManager = TimeoutManager.getInstance();
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
    private mistDefaultIcon?: { frame: cc.SpriteFrame; size: cc.Size };
    private coinRaceEntryCharacterNode?: cc.Node;
    private coinRaceEntryCharacterLoadToken: number = 0;
    private coinRaceEntryCharacterLoading = false;
    private coinRaceEntryCharacterPendingAppear = false;
    private coinRaceEntryCharacterAppearing = false;
    private coinRaceEntryCharacterShown = false;
    private coinRaceEntryRank = 0;
    private coinRaceEntryRankToken = 0;
    private airEntryEffectNode?: cc.Node;
    private airEntryEffectLoading = false;
    private airEntryEffectToken = 0;
    private airdropBirdEffectToken = 0;
    private airdropBirdMaskNode?: cc.Node;
    private airdropInputLocked = false;
    private airdropLuckyGiftEffectNode?: cc.Node;
    private airdropLuckyGiftEffectToken = 0;
    private airdropOrderScrollHorizontalEnabled?: boolean;
    private lastAirdropRewardWorldPos?: cc.Vec2;
    private airFinishPopupEndTime = 0;
    private airFinishExpiredShown = false;
    private airFinishRewardShown = false;
    private feedbackEffectNode?: cc.Node;
    private feedbackEffectLoading = false;
    private feedbackEffectToken = 0;
    private feedbackMaxEffectNode?: cc.Node;
    private feedbackMaxEffectLoading = false;
    private feedbackMaxEffectToken = 0;
    private carnivalEntryEffectNode?: cc.Node;
    private carnivalEntryEffectLoading = false;
    private carnivalEntryEffectToken = 0;
    private cardEntryEffectNode?: cc.Node;
    private cardEntryEffectLoading = false;
    private cardEntryEffectToken = 0;
    private realPersonPkRankEffectNode?: cc.Node;
    private realPersonPkRankEffectLoading = false;
    private realPersonPkRankEffectToken = 0;
    private realPersonPkRankEffectRank = 0;
    private realPersonPkEntryVisible = false;
    private realPersonPkEntryVisibleInitialized = false;
    private realPersonPkEntryHasStart = false;
    private matchPairsEntryVisible = false;
    private matchPairsEntryVisibleInitialized = false;
    private activityEffectModeReady = false;
    private readonly orderViewportRefresh = { layout: false, visibility: false };
    private orderViewportRects = new WeakMap<cc.Node, { local: cc.Rect; world: cc.Rect }>();
    private readonly orderViewportWorldMatrix = new cc.Mat4();
    private heatfireFirstDetailShown = false;
    private pendingOrderFireDetailMode?: 'first' | 'stage';
    private fireStageRewardRefreshState?: FireStageRewardRefreshState;
    private fireEntryEffectState: { node?: cc.Node; loading: boolean; token: number } = { loading: false, token: 0 };
    private fireEntryIconAnimState?: { node: cc.Node; y: number; angle: number; scaleX: number; scaleY: number };
    private readonly boardLockKeys = new Set<string>();
    private readonly scoreFlySourceCleanups = new Set<() => void>();
    private lastDriftCollectSoundAt = Number.NEGATIVE_INFINITY;
    protected abstract orderShow(name?: string): Promise<void>;
    protected abstract scheduleActivityOrderRefresh(): void;
    protected abstract scheduleChangeTaskMap(): void;
    protected abstract playOrderCompleteButtonEffect(buttonNode?: cc.Node): void;
    protected abstract stopOrderCompleteButtonEffect(buttonNode?: cc.Node): void;
    abstract loadOrder(options?: {
        name?: string;
        silentAvatarAppear?: boolean;
        refreshPendingMatches?: boolean;
        userOperation?: boolean;
    }): void;
    abstract setBag(): void;
    abstract setBottomDetail(data?: { itemId: number; guid: number }): void;
    abstract _httpFailed(response: ErrorResponse): void;

    onLoad() {
        super.onLoad();
        this.clearBoardLock();
        this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Drift'), false);
        this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/bakingEntryPk'), false);
        this.bindOrderContentViewport();
        this.addUIEventListener(UIEventName.UIGame_flushOrderViewport, this.flushOrderViewport, this);
        this.addUIEventListener(UIEventName.UIGame_driftScoreFlight, this.playDriftScoreFlight, this);
        this.addUIEventListener(
            UIEventName.UIGame_fireDetailCloseRequested,
            this.onFireStageDetailCloseRequested,
            this,
        );
        this.requestOrderContentViewportLayoutRefresh();
    }

    protected setOrderContentEntryActive(node: cc.Node | undefined, active: boolean) {
        setOrderContentEntryActive(node, active);
    }

    protected getOrderContentEntryActive(node?: cc.Node) {
        return getOrderContentEntryActive(node);
    }

    protected queueDriftScoreFlight(options: DriftScoreSourceOptions): void {
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) return;
        let worldPos = options.worldPos;
        const source = options.sourceNode;
        if (!worldPos && source && cc.isValid(source, true)) {
            worldPos = source.convertToWorldSpaceAR(
                cc.v2((0.5 - source.anchorX) * source.width, (0.5 - source.anchorY) * source.height),
            );
        }
        if (!worldPos) {
            console.warn(`[Drift][flight-skip] 缺少飞行起点 kind=${options.kind}`);
            return;
        }
        const model = DataManager.getInstance().getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        model?.queueScoreFlight({ response: options.response, kind: options.kind, worldPos });
    }

    private playDriftScoreFlight(data: DriftScoreFlight): void {
        const model = DataManager.getInstance().getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        const entry = this.getChildByUrl('orderScroll/view/content/Drift');
        const destNode = entry?.getChildByName('bj_icon_maisui_s');
        const spriteFrame = destNode?.getComponent(cc.Sprite)?.spriteFrame;
        if (
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            model?.season !== data.planId ||
            !this.getOrderContentEntryActive(entry) ||
            !destNode ||
            !cc.isValid(destNode, true) ||
            !spriteFrame ||
            data.score <= 0 ||
            GameBoardEffect.isEffectDisabled()
        )
            return;
        let arrived = false;
        this.playActivityScoreFlight({
            ...data,
            destNode,
            spriteFrame,
            onArrived: () => {
                if (arrived) return;
                arrived = true;
                if (
                    !cc.isValid(this.node, true) ||
                    !this.node.activeInHierarchy ||
                    !cc.isValid(destNode, true) ||
                    !destNode.activeInHierarchy ||
                    !this.getOrderContentEntryActive(entry) ||
                    model?.season !== data.planId ||
                    DataManager.getInstance().getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData) !== model
                )
                    return;
                // 同屏快速到达只保留一次轻收集提示，不新增计时器或阻塞棋盘。
                const now = Date.now();
                if (now - this.lastDriftCollectSoundAt < 120) return;
                this.lastDriftCollectSoundAt = now;
                SoundManager.Instance.PlaySound(SoundID.shouqian);
            },
        });
    }

    protected playActivityScoreFlight(data: {
        worldPos: { x: number; y: number };
        kind: 'order' | 'board';
        score: number;
        destNode: cc.Node;
        spriteFrame: cc.SpriteFrame;
        onArrived?: () => void;
    }): void {
        // 推送可能晚于订单离场；用保存的世界坐标，避免异步加载后再访问旧订单/棋子。
        const sourceNode = new cc.Node('ActivityScoreSource');
        sourceNode.parent = this.node;
        sourceNode.setPosition(this.node.convertToNodeSpaceAR(cc.v2(data.worldPos.x, data.worldPos.y)));
        const cleanup = () => {
            if (!this.scoreFlySourceCleanups.delete(cleanup)) return;
            this.unschedule(cleanup);
            if (cc.isValid(sourceNode, true)) sourceNode.destroy();
        };
        this.scoreFlySourceCleanups.add(cleanup);
        this.scheduleOnce(cleanup, 10);
        this.emitUI(UIControllerName.UIController_uiCommonGameIcon, {
            text: data.score.toString(),
            node: sourceNode,
            destNode: data.destNode,
            spriteFrame: data.spriteFrame,
            iconSize: 80,
            ...(data.kind === 'order'
                ? {
                      holdDuration: 0.22,
                      flightDuration: 0.75,
                      flightArcHeight: this.orderBagRewardFlightArcHeight,
                      flightPeakScaleMultiplier: this.orderBagRewardFlightPeakScale,
                  }
                : {}),
            onArrived: () => {
                if (this.scoreFlySourceCleanups.has(cleanup)) data.onArrived?.();
            },
            onFinished: cleanup,
        });
    }

    protected refreshOrderContentLeftGroupActive() {
        const leftGroup = this.getChildByUrl('orderScroll/view/content/leftGroup');
        if (!leftGroup || !cc.isValid(leftGroup)) {
            return false;
        }

        const active = leftGroup.children.some(child => cc.isValid(child) && child.active);
        this.setOrderContentEntryActive(leftGroup, active);
        return active;
    }

    protected requestOrderContentViewportLayoutRefresh() {
        this.orderViewportRefresh.layout = true;
    }

    private flushOrderViewport(gameNode: cc.Node) {
        if (gameNode === this.node && cc.isValid(this.node)) {
            this.refreshOrderContentViewportVisibility();
        }
    }

    protected requestOrderContentViewportVisibilityRefresh() {
        this.orderViewportRefresh.visibility = true;
    }

    protected onEnable() {
        this.requestOrderContentViewportLayoutRefresh();
    }

    protected lateUpdate() {
        if (this.orderViewportRefresh.layout) {
            this.refreshOrderContentViewportLayout();
        } else if (this.orderViewportRefresh.visibility) {
            this.refreshOrderContentViewportVisibility();
        }
    }

    protected refreshOrderViewportVisibility(_viewRect: cc.Rect) {}

    private getOrderContentViewportEntries(content: cc.Node) {
        return content.children.filter(child => child.name !== 'orderGroup');
    }

    private ensureOrderContentViewportState(node: cc.Node) {
        const viewportNode = node as OrderContentViewportNode;
        if (viewportNode.__orderContentBusinessActive === undefined) {
            viewportNode.__orderContentBusinessActive = node.active;
        }
        return viewportNode;
    }

    protected getNodeSelfWorldRect(node: cc.Node) {
        let bounds = this.orderViewportRects.get(node);
        if (!bounds) {
            bounds = { local: new cc.Rect(), world: new cc.Rect() };
            this.orderViewportRects.set(node, bounds);
        }
        const local = bounds.local;
        local.x = -node.anchorX * node.width;
        local.y = -node.anchorY * node.height;
        local.width = node.width;
        local.height = node.height;
        node.getWorldMatrix(this.orderViewportWorldMatrix);
        local.transformMat4(bounds.world, this.orderViewportWorldMatrix);
        return bounds.world;
    }

    protected isViewportRectIntersecting(viewRect: cc.Rect, nodeRect: cc.Rect) {
        return (
            nodeRect.x + nodeRect.width >= viewRect.x &&
            nodeRect.x <= viewRect.x + viewRect.width &&
            nodeRect.y + nodeRect.height >= viewRect.y &&
            nodeRect.y <= viewRect.y + viewRect.height
        );
    }

    protected refreshOrderContentViewportVisibility() {
        if (this.orderViewportRefresh.layout) {
            this.refreshOrderContentViewportLayout();
            return;
        }
        this.orderViewportRefresh.visibility = false;
        const viewNode = this.getChildByUrl('orderScroll/view');
        const content = this.getChildByUrl('orderScroll/view/content');
        if (!viewNode || !content || !cc.isValid(viewNode) || !cc.isValid(content)) {
            return;
        }

        const contentLayout = content.getComponent(cc.Layout);
        if (contentLayout?.enabled) {
            return;
        }

        const viewRect = this.getNodeSelfWorldRect(viewNode);
        this.getOrderContentViewportEntries(content).forEach(node => {
            if (!cc.isValid(node)) {
                return;
            }
            const viewportNode = this.ensureOrderContentViewportState(node);
            const businessActive = viewportNode.__orderContentBusinessActive === true;
            const visible =
                businessActive && this.isViewportRectIntersecting(viewRect, this.getNodeSelfWorldRect(node));
            viewportNode.__orderContentViewportCulled = businessActive && !visible;
            if (node.active !== visible) node.active = visible;
        });
        this.refreshOrderViewportVisibility(viewRect);
    }

    private refreshOrderContentViewportLayout() {
        this.orderViewportRefresh.layout = false;
        if (!cc.isValid(this.node)) {
            return;
        }

        const content = this.getChildByUrl('orderScroll/view/content');
        if (!content || !cc.isValid(content)) {
            return;
        }

        this.getOrderContentViewportEntries(content).forEach(node => {
            if (!cc.isValid(node)) {
                return;
            }
            const viewportNode = this.ensureOrderContentViewportState(node);
            viewportNode.__orderContentViewportCulled = false;
            node.active = viewportNode.__orderContentBusinessActive === true;
        });
        // 恢复棋盘时先更新订单组宽度，再排列外层活动入口，避免使用隐藏前的宽度。
        const orderGroup = content.getChildByName('orderGroup');
        if (orderGroup && cc.isValid(orderGroup)) {
            orderGroup.getComponent(cc.Layout)?.updateLayout();
        }
        const layout = content.getComponent(cc.Layout);
        if (layout) {
            layout.enabled = true;
            layout.updateLayout();
            layout.enabled = false;
        }
        this.refreshOrderContentViewportVisibility();
    }

    private onOrderContentViewportStateChanged() {
        this.requestOrderContentViewportLayoutRefresh();
    }

    private bindOrderContentViewport() {
        const orderScroll = this.getChildByUrl('orderScroll');
        const viewNode = this.getChildByUrl('orderScroll/view');
        const content = this.getChildByUrl('orderScroll/view/content');
        orderScroll?.on('scrolling', this.requestOrderContentViewportVisibilityRefresh, this);
        orderScroll?.on('scroll-ended', this.requestOrderContentViewportVisibilityRefresh, this);
        viewNode?.on('size-changed', this.requestOrderContentViewportVisibilityRefresh, this);
        content?.on('position-changed', this.requestOrderContentViewportVisibilityRefresh, this);
        content?.on(OrderContentViewportStateChangedEvent, this.onOrderContentViewportStateChanged, this);
    }

    private unbindOrderContentViewport() {
        const orderScroll = this.getChildByUrl('orderScroll');
        const viewNode = this.getChildByUrl('orderScroll/view');
        const content = this.getChildByUrl('orderScroll/view/content');
        orderScroll?.off('scrolling', this.requestOrderContentViewportVisibilityRefresh, this);
        orderScroll?.off('scroll-ended', this.requestOrderContentViewportVisibilityRefresh, this);
        viewNode?.off('size-changed', this.requestOrderContentViewportVisibilityRefresh, this);
        content?.off('position-changed', this.requestOrderContentViewportVisibilityRefresh, this);
        content?.off(OrderContentViewportStateChangedEvent, this.onOrderContentViewportStateChanged, this);
    }

    private restoreOrderContentViewportLayout() {
        const content = this.getChildByUrl('orderScroll/view/content');
        if (!content || !cc.isValid(content)) {
            return;
        }

        this.getOrderContentViewportEntries(content).forEach(node => {
            if (!cc.isValid(node)) {
                return;
            }
            const viewportNode = this.ensureOrderContentViewportState(node);
            viewportNode.__orderContentViewportCulled = false;
            node.active = viewportNode.__orderContentBusinessActive === true;
        });
        const layout = content.getComponent(cc.Layout);
        if (layout) {
            layout.enabled = true;
            layout.updateLayout();
        }
    }

    private getBoardLockNode() {
        return this.getChildByUrl('Root/boardLock');
    }

    private setBoardLockVisible(active: boolean) {
        const boardLock = this.getBoardLockNode();
        if (!boardLock || !cc.isValid(boardLock)) {
            return;
        }

        boardLock.active = active;
        if (active && boardLock.parent && cc.isValid(boardLock.parent)) {
            boardLock.setSiblingIndex(boardLock.parent.children.length - 1);
        }
    }

    protected lockBoard(key: string) {
        if (!key) {
            return;
        }

        this.boardLockKeys.add(key);
        this.setBoardLockVisible(true);
    }

    protected unlockBoard(key: string) {
        if (key) {
            this.boardLockKeys.delete(key);
        }
        if (this.boardLockKeys.size <= 0) {
            this.setBoardLockVisible(false);
        }
    }

    protected clearBoardLock() {
        this.boardLockKeys.clear();
        this.setBoardLockVisible(false);
    }

    protected isPendingOrderBoardCell(x: number, y: number, exceptOrderGuid?: number) {
        return this.gameModel.isPendingBoardActionCell(x, y, exceptOrderGuid);
    }

    protected isRealPersonPkEntryVisible() {
        if (this.realPersonPkEntryVisibleInitialized) {
            return this.realPersonPkEntryVisible;
        }
        const entryData = this.activityModel.getEntryData(ActivityType.RealPersonPk);
        return entryData ? !!entryData.visible : this.realPersonPkEntryVisible;
    }

    protected isMatchPairsEntryVisible() {
        if (this.matchPairsEntryVisibleInitialized) {
            return this.matchPairsEntryVisible;
        }
        const entryData = this.activityModel.getEntryData(ActivityType.MatchPairs);
        return entryData ? !!entryData.visible : this.matchPairsEntryVisible;
    }

    protected isAutoGeneratorReservedEmptyPos(options: AutoGeneratorReservedEmptyPosOptions) {
        const { x, y, board, exceptOrderGuid } = options;
        if (this.isPendingOrderBoardCell(x, y, exceptOrderGuid)) {
            return true;
        }

        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        return GameUtil.isAroundAutoGenerator({
            x,
            y,
            board,
            isAutoGeneratorCell: cell => {
                const generator = this.gameModel.TbGeneratorData.get(Number(cell.item || 0));
                if (generator?.type !== 2) {
                    return false;
                }
                if (Number(cell.num || 0) > 0) {
                    return true;
                }

                const endTime = Number(cell.end_time || 0);
                return endTime <= 0 || endTime - currentTime <= 5;
            },
        });
    }

    protected async prepareSmileOrderFeedEffect(): Promise<cc.Node | undefined> {
        return undefined;
    }

    protected beginSmileOrderFeedRewardPresentation() {}

    protected cancelSmileOrderFeedRewardPresentation() {}

    // 子类订单模块可覆写：反馈奖励棋子落盘后播放笑脸订单后续特效。
    protected playSmileOrderFeedEffect(onFinished?: () => void, preparedEffect?: cc.Node) {
        if (preparedEffect && cc.isValid(preparedEffect)) {
            preparedEffect.destroy();
        }
        if (onFinished) {
            onFinished();
        }
    }

    protected getFeedbackMaxRewardWorldPosition() {
        const rewardNode =
            this.getChildByUrl('topRight/feed/feedbackMax/1') || this.getChildByUrl('topRight/feed/feedbackMax');
        if (!rewardNode || !cc.isValid(rewardNode)) {
            return undefined;
        }
        const worldPos = rewardNode.parent
            ? rewardNode.parent.convertToWorldSpaceAR(rewardNode.getPosition())
            : rewardNode.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    private getFeedbackBagRewardFlyContext() {
        const feedNode = this.getChildByUrl('topRight/feed');
        if (!feedNode || !cc.isValid(feedNode)) {
            return undefined;
        }
        const leftCenter = cc.v2(-feedNode.width * feedNode.anchorX, feedNode.height * (0.5 - feedNode.anchorY));
        const worldPos = feedNode.convertToWorldSpaceAR(leftCenter);
        return { feedNode, worldPos: cc.v2(worldPos.x, worldPos.y) };
    }

    protected onDestroy(): void {
        const driftModel = DataManager.getInstance().getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        driftModel?.cancelBoardFlights();
        Array.from(this.scoreFlySourceCleanups).forEach(cleanup => cleanup());
        this.setAirdropInputLocked(false);
        this.orderViewportRefresh.layout = false;
        this.orderViewportRefresh.visibility = false;
        this.orderViewportRects = new WeakMap();
        this.unbindOrderContentViewport();
        this.restoreOrderContentViewportLayout();
        this.unlockAirdropOrderScroll();
        this.clearBoardLock();
        this.clearAirdropLuckyGiftEffect();
        this.clearAirEntryEffect();
        this.clearFeedbackEffects();
        this.clearCarnivalEntryEffect();
        this.clearCardEntryEffect();
        this.stopFireEntryIconAnim();
        this.clearFireEntryEffect();
        this.pendingOrderFireDetailMode = undefined;
        this.fireStageRewardRefreshState = undefined;
        this.clearRealPersonPkRankEffect();
        this.clearCoinRaceRankNodes();
        this.stopOrderCompleteButtonEffect(this.getChildByUrl('orderScroll/view/content/CoinRace/button'));
        this.destroyCoinRaceEntryCharacter();
        super.onDestroy();
    }

    protected syncActivityEffectMode(disabled: boolean, prefabDisabled = disabled) {
        this.refreshCoinRaceCompleteButtonEffect();
        if (prefabDisabled) {
            this.clearAirdropLuckyGiftEffect();
            this.clearFeedbackEffects();
            this.clearCarnivalEntryEffect();
            this.clearCardEntryEffect();
            this.clearFireEntryEffect();
        }
        if (disabled) {
            this.finishActiveAirdropRewardReveals();
            this.stopFireEntryIconAnim();
            return;
        }
        if (!this.activityEffectModeReady) {
            return;
        }

        if (!prefabDisabled) {
            this.playAirEntryEffect();
            this.playFeedbackEffect(false);
            this.playFeedbackEffect(true);
            this.playCarnivalEntryEffect();
            this.playCardEntryEffect();
            if (this.realPersonPkRankEffectRank > 0) {
                this.updateRealPersonPkRankEffect(this.realPersonPkEntryVisible, this.realPersonPkRankEffectRank);
            }
        }
        this.refreshFireNodeIcon();
    }

    private finishActiveAirdropRewardReveals() {
        const itemsRoot = this.getChildByUrl('Root/Board/items');
        if (!itemsRoot || !cc.isValid(itemsRoot)) {
            return;
        }
        const visit = (node: cc.Node) => {
            const finish = (node as AirdropRewardRevealNode).__airdropRewardRevealFinish;
            if (finish) {
                finish();
            }
            node.children.forEach(visit);
        };
        visit(itemsRoot);
    }

    protected syncBoardMapsFromResponse(maps?: mapData[] | null, showMaps?: mapData[] | null) {
        const changes: mapData[] = [];
        if (maps && maps.length > 0) {
            changes.push(...this.gameModel.normalizeMapDataPatchList(maps));
        }
        if (showMaps && showMaps.length > 0) {
            changes.push(...this.gameModel.normalizeMapDataPatchList(showMaps));
        }
        if (changes.length <= 0) {
            return;
        }

        let nextMaps = (this.gameModel.maps || []).slice();
        changes.forEach((item: mapData) => {
            const itemId = Number(item?.['id'] || 0);
            const gitemid = Number(item?.['gitemid'] || 0);
            const guid = Number(item?.['guid'] || 0);
            if (!gitemid && !guid) {
                return;
            }

            const itemData: TBItem | undefined = itemId > 0 ? this.gameModel.TbItem.get(itemId) : undefined;
            if (itemData?.cate === ItemCate.Prop) {
                return;
            }

            let mapIndex = nextMaps.findIndex((v: mapData) => gitemid > 0 && Number(v['gitemid'] || 0) === gitemid);
            if (mapIndex === -1 && guid > 0) {
                mapIndex = nextMaps.findIndex((v: mapData) => Number(v['guid'] || 0) === guid);
            }

            if (itemId <= 0 || guid <= 0) {
                if (mapIndex !== -1) {
                    nextMaps.splice(mapIndex, 1);
                }
                return;
            }

            if (mapIndex === -1) {
                nextMaps.push({ ...item });
                mapIndex = nextMaps.length - 1;
            } else {
                nextMaps[mapIndex] = { ...nextMaps[mapIndex], ...item };
            }

            const mergedItem = nextMaps[mapIndex];
            const mergedGitemid = Number(mergedItem['gitemid'] || 0);
            const mergedGuid = Number(mergedItem['guid'] || 0);
            nextMaps = nextMaps.filter((v: mapData, index: number) => {
                if (index === mapIndex) {
                    return true;
                }
                const sameGitemid = mergedGitemid > 0 && Number(v['gitemid'] || 0) === mergedGitemid;
                const sameGuid = mergedGuid > 0 && Number(v['guid'] || 0) === mergedGuid;
                return !sameGitemid && !sameGuid;
            });
        });
        this.gameModel.setMaps(nextMaps);
    }

    protected getShowMapCreateEntries(showMaps?: mapData[] | null): SequentialShowMapCreateEntry[] {
        const entries: SequentialShowMapCreateEntry[] = [];
        if (!showMaps || showMaps.length <= 0) {
            return entries;
        }

        showMaps.forEach((v: mapData) => {
            const itemData: TBItem | undefined = this.gameModel.TbItem.get(v['id']);
            const boardPos = this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-');
            const y = Number(boardPos?.[0]);
            const x = Number(boardPos?.[1]);
            if (isNaN(x) || isNaN(y) || itemData?.cate === ItemCate.Prop) {
                return;
            }

            const piece: PieceJsonPos = {
                y,
                x,
                item: v['id'],
                mask: this.gameModel.getBoard()[y]?.[x]?.mask ?? 0,
                guid: v['guid'],
                gitemid: v['gitemid'],
                num: v['num'],
                state: v['state'],
                end_time: v['end_time'],
                type: v['type'] ?? 0,
            };

            entries.push({
                x,
                y,
                map: v,
                piece,
                dataXY: {
                    newX: x,
                    newY: y,
                    item: v['id'],
                    guid: v['guid'] ?? 0,
                    gitemid: v['gitemid'] ?? 0,
                    num: v['num'],
                    state: v['state'],
                    end_time: v['end_time'],
                    type: v['type'] ?? 0,
                },
            });
        });

        return entries;
    }

    private emitShowMapCreateEntry(options: EmitShowMapCreateEntryOptions) {
        const { entry, mode, gameChangeAuto, userOperation = false, skipOrderRefresh = false } = options;
        if (mode === 'gameChange') {
            this.emitUI(UIEventNameM.GAMECHANGE, {
                data: [entry.piece],
                cate: PieceActionType.Create,
                auto: gameChangeAuto,
                userOperation,
                skipOrderRefresh,
            });
            return;
        }

        this.emitUI(UIEventName.PieceCreate_pieveAdd, { ...entry.dataXY, userOperation });
    }

    protected playShowMapCreateEntriesSequentially(options: SequentialShowMapCreateOptions) {
        const entries = options.entries || [];
        if (entries.length <= 0) {
            options.onAllStarted?.();
            if (options.onFinished) {
                options.onFinished();
            }
            return;
        }

        if (GameBoardEffect.isEffectDisabled()) {
            const emitMode = options.emitMode || 'pieceCreate';
            entries.forEach(entry => {
                this.emitShowMapCreateEntry({
                    entry,
                    mode: emitMode,
                    gameChangeAuto: options.gameChangeAuto,
                    userOperation: options.userOperation === true,
                    skipOrderRefresh: options.skipOrderRefresh === true,
                });
                options.onEachFinished?.(entry);
            });
            options.onAllStarted?.();
            options.onFinished?.();
            return;
        }

        const emitMode = options.emitMode || 'pieceCreate';
        const fallbackDuration = options.fallbackDuration ?? 0.8;
        const noTransitionDelay = options.noTransitionDelay ?? 0.05;
        const buildTransitionOptions = {
            ...ActivityWork.SequentialRewardBuildTransitionOptions,
            ...(options.buildTransitionOptions || {}),
        };
        const startInterval = this.getSequentialRewardStartInterval(options.sequentialStartInterval);
        let startedCount = 0;
        let allStartedCalled = false;
        let finishedCount = 0;
        let finishCalled = false;

        const markStarted = () => {
            startedCount++;
            if (allStartedCalled || startedCount < entries.length) {
                return;
            }
            allStartedCalled = true;
            options.onAllStarted?.();
        };

        const tryFinishAll = () => {
            if (finishCalled || finishedCount < entries.length) {
                return;
            }
            finishCalled = true;
            if (options.onFinished) {
                options.onFinished();
            }
        };

        const playEntry = (entry: SequentialShowMapCreateEntry) => {
            if (!cc.isValid(this.node)) {
                return;
            }

            if (!entry) {
                tryFinishAll();
                return;
            }

            let finished = false;
            let fallbackFinish = () => {};
            const finishOne = (presented = false) => {
                if (finished) {
                    return;
                }
                finished = true;
                this.unschedule(fallbackFinish);
                if (options.onEachFinished) {
                    options.onEachFinished(entry, presented);
                }
                finishedCount++;
                tryFinishAll();
            };
            fallbackFinish = () => finishOne();

            let queuedTransition = false;
            if (this.touchMove) {
                const sourceWorldPos = this.getActivityNodeWorldPosition(options.sourceNode) || options.sourceWorldPos;
                const transitionOptions = { ...buildTransitionOptions, trailEffect: options.trailEffect === true };
                if (sourceWorldPos) {
                    this.touchMove.queueBuildTransitionFromWorld({
                        sourceWorldPos,
                        targetX: entry.x,
                        targetY: entry.y,
                        finishCallback: () => finishOne(true),
                        options: transitionOptions,
                    });
                    queuedTransition = true;
                } else if (options.sourceCell) {
                    queuedTransition =
                        this.touchMove.queueBuildTransitionFromCell({
                            sourceX: options.sourceCell.x,
                            sourceY: options.sourceCell.y,
                            targetX: entry.x,
                            targetY: entry.y,
                            finishCallback: () => finishOne(true),
                            options: transitionOptions,
                        }) === true;
                }
            }

            if (queuedTransition) {
                this.scheduleOnce(fallbackFinish, fallbackDuration);
            } else {
                this.scheduleOnce(() => finishOne(), noTransitionDelay);
            }

            try {
                this.emitShowMapCreateEntry({
                    entry,
                    mode: emitMode,
                    gameChangeAuto: options.gameChangeAuto,
                    userOperation: options.userOperation === true,
                    skipOrderRefresh: options.skipOrderRefresh === true,
                });
                if (queuedTransition && !finished) options.onEachStarted?.(entry);
                markStarted();
            } catch (error) {
                finishOne();
                throw error;
            }
        };

        entries.forEach((entry, entryIndex) => {
            if (entryIndex === 0) {
                return;
            }
            this.scheduleOnce(() => playEntry(entry), startInterval * entryIndex);
        });
        playEntry(entries[0]);
    }

    private getSequentialRewardStartInterval(value?: number) {
        const interval = value === undefined ? ActivityWork.SequentialRewardStartInterval : Number(value);
        return Math.max(0, isNaN(interval) ? ActivityWork.SequentialRewardStartInterval : interval);
    }

    protected getBoardCellWorldPosition(x: number, y: number) {
        const cellNode = this.getActivityBoardItemCellNode(x, y);
        if (!cellNode || !cc.isValid(cellNode)) {
            return undefined;
        }

        const worldPos = cellNode.parent
            ? cellNode.parent.convertToWorldSpaceAR(cellNode.getPosition())
            : cellNode.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    protected getActivityNodeWorldPosition(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return undefined;
        }

        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    protected getActivityBoardItemCellNode(x: number, y: number) {
        const itemRoot = this.getChildByUrl('Root/Board/items');
        const group = itemRoot?.getChildByName(`group${y}`);
        const itemCell = group?.getChildByName(`piece${x + 1}`) || group?.children[x];
        return itemCell && cc.isValid(itemCell) ? itemCell : undefined;
    }

    protected getActivityBoardTopEffectCellNode(x: number, y: number) {
        const topEffectRoot = this.getChildByUrl('Root/Board/topEffect');
        const group = topEffectRoot?.getChildByName(`group${y}`);
        const effectCell = group?.getChildByName(`piece${x + 1}`) || group?.children[x];
        return effectCell && cc.isValid(effectCell) ? effectCell : undefined;
    }

    private createRewardFlySourceNode(sourceWorldPos?: cc.Vec2, parent?: cc.Node) {
        const sourceParent = parent && cc.isValid(parent) ? parent : this.node;
        if (!sourceWorldPos || !sourceParent || !cc.isValid(sourceParent)) {
            return undefined;
        }

        const sourceNode = new cc.Node('showBagFlySource');
        sourceParent.addChild(sourceNode);
        const sourcePos = sourceParent.convertToNodeSpaceAR(sourceWorldPos);
        sourceNode.setPosition(sourcePos);
        sourceNode.setContentSize(1, 1);
        sourceNode.opacity = 0;
        sourceNode.active = true;
        return sourceNode;
    }

    private createShowBagCopyNode(itemId: number) {
        const atlasManager = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        if (!atlasManager || !itemId) {
            return undefined;
        }

        const itemData = this.gameModel.TbItem.get(itemId);
        const spriteFrame = atlasManager.getSpriteFrame(`${itemId}`, itemData?.document);
        if (!spriteFrame) {
            return undefined;
        }

        const copyNode = new cc.Node(`show_bag_${itemId}`);
        const sprite = copyNode.addComponent(cc.Sprite);
        sprite.spriteFrame = spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        copyNode.setContentSize(itemW, itemH);
        copyNode.active = true;
        copyNode.opacity = 255;
        copyNode.setScale(1, 1);
        return copyNode;
    }

    protected normalizeShowBagRewards(showBag?: mapData[] | mapData | null): mapData[] {
        if (!showBag) {
            return [];
        }

        const list = Array.isArray(showBag) ? showBag : [showBag];
        return list.filter(item => !!item);
    }

    protected hasShowBagRewards(showBag?: mapData[] | mapData | null) {
        return this.normalizeShowBagRewards(showBag).length > 0;
    }

    protected playShowBagRewardsSequentially(options: SequentialBagRewardOptions) {
        const {
            showBag,
            sourceWorldPos,
            renderParent,
            renderZIndex,
            onAllStarted,
            onFinished,
            effectPath,
            trailEffectPath,
            sequentialStartInterval,
            flightDuration,
            flightPeakScaleMultiplier,
            flightSpeed,
            flightStartSpeed,
            flightArcHeight,
            skipPopScale,
            skipScatter,
            flightStartScaleRatio,
        } = options;
        let allStarted = false;
        let finished = false;
        let fallbackFinish = () => {};
        const markAllStarted = () => {
            if (allStarted) {
                return;
            }
            allStarted = true;
            onAllStarted?.();
        };
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            this.unschedule(fallbackFinish);
            markAllStarted();
            if (onFinished) {
                onFinished();
            }
        };
        const showBagList = this.normalizeShowBagRewards(showBag);
        if (showBagList.length <= 0) {
            finish();
            return;
        }
        if (GameBoardEffect.isEffectDisabled()) {
            finish();
            return;
        }

        const bagNode = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag');
        const sourceNode = this.createRewardFlySourceNode(
            sourceWorldPos || this.getActivityNodeWorldPosition(this.node),
        );
        if (!bagNode || !cc.isValid(bagNode) || !sourceNode) {
            if (sourceNode && cc.isValid(sourceNode)) {
                sourceNode.destroy();
            }
            finish();
            return;
        }

        const copyNodes: cc.Node[] = [];
        const effects: {
            destNode: cc.Node;
            copyNode?: cc.Node;
            EffectPath?: string;
            trailEffectPath?: string;
            flightDuration?: number;
            exactFlightDuration?: boolean;
            flightPeakScaleMultiplier?: number;
            flightSpeed?: number;
            flightStartSpeed?: number;
            flightArcHeight?: number;
            skipPopScale?: boolean;
            skipScatter?: boolean;
            flightStartScaleRatio?: number;
            num: number;
        }[] = [];
        if (effectPath) {
            showBagList.forEach(() => {
                effects.push({
                    destNode: bagNode,
                    EffectPath: effectPath,
                    trailEffectPath,
                    flightDuration,
                    exactFlightDuration: flightDuration !== undefined,
                    flightPeakScaleMultiplier,
                    flightSpeed,
                    flightStartSpeed,
                    flightArcHeight,
                    skipPopScale,
                    skipScatter,
                    flightStartScaleRatio,
                    num: 1,
                });
            });
        } else {
            showBagList.forEach((item: mapData) => {
                const itemId = Number(item?.['id'] || 0);
                const copyNode = this.createShowBagCopyNode(itemId);
                if (!copyNode) {
                    return;
                }

                copyNodes.push(copyNode);
                effects.push({
                    destNode: bagNode,
                    copyNode,
                    flightDuration,
                    exactFlightDuration: flightDuration !== undefined,
                    flightPeakScaleMultiplier,
                    flightSpeed,
                    flightStartSpeed,
                    flightArcHeight,
                    skipPopScale,
                    skipScatter,
                    flightStartScaleRatio,
                    num: 1,
                });
            });
        }

        const clearTempNodes = () => {
            copyNodes.forEach(node => {
                if (cc.isValid(node)) {
                    node.destroy();
                }
            });
            if (cc.isValid(sourceNode)) {
                sourceNode.destroy();
            }
        };
        if (effects.length <= 0) {
            clearTempNodes();
            finish();
            return;
        }

        fallbackFinish = () => {
            clearTempNodes();
            finish();
        };
        const fallbackDuration = Math.max(
            2,
            showBagList.length * this.getSequentialRewardStartInterval(sequentialStartInterval) + 1.5,
        );
        this.scheduleOnce(fallbackFinish, fallbackDuration);
        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            renderParent,
            renderZIndex,
            effects,
            sequential: true,
            sequentialInterval: this.getSequentialRewardStartInterval(sequentialStartInterval),
            onAllStarted: markAllStarted,
            onFinished: () => {
                clearTempNodes();
                finish();
            },
        });
    }

    protected playOrderBagRewardsSequentially(options: OrderBagRewardsOptions = {}) {
        const { showBag, sourceWorldPos, onFinished, onAllStarted } = options;
        this.playShowBagRewardsSequentially({
            showBag,
            sourceWorldPos,
            onAllStarted,
            onFinished,
            flightPeakScaleMultiplier: this.orderBagRewardFlightPeakScale,
            flightSpeed: this.orderBagRewardFlightSpeed,
            flightStartSpeed: this.orderBagRewardFlightStartSpeed,
            flightArcHeight: this.orderBagRewardFlightArcHeight,
        });
    }

    private playFeedbackBagRewardsSequentially(
        showBag?: mapData[] | mapData | null,
        fallbackSourceWorldPos?: cc.Vec2,
        onFinished?: () => void,
    ) {
        const context = this.getFeedbackBagRewardFlyContext();
        this.playShowBagRewardsSequentially({
            showBag,
            sourceWorldPos: context?.worldPos || fallbackSourceWorldPos,
            renderParent: context?.feedNode,
            renderZIndex: -1,
            onFinished,
            flightPeakScaleMultiplier: 1,
            flightSpeed: this.orderBagRewardFlightSpeed,
            flightStartSpeed: this.orderBagRewardFlightStartSpeed,
            flightArcHeight: this.orderBagRewardFlightArcHeight,
            skipPopScale: true,
            skipScatter: true,
            flightStartScaleRatio: 0.3,
        });
    }

    private getAirdropRewardStage(data: enterResponse) {
        const currentStage = Number(this.gameModel.airTag || 1);
        const responseStage = Number(data['air_tag'] || 0);
        return Math.max(1, Math.min(3, responseStage > 0 ? responseStage : currentStage));
    }

    private getAirdropStageCount() {
        return this.gameModel.TbAirList.length;
    }

    private isAirdropAllStagesFinished(airTag = this.gameModel.airTag) {
        const stageCount = this.getAirdropStageCount();
        return stageCount > 0 && Number(airTag || 0) > stageCount;
    }

    private resetAirFinishPopupState(airEndTime: number) {
        if (airEndTime && airEndTime !== this.airFinishPopupEndTime) {
            this.airFinishPopupEndTime = airEndTime;
            this.airFinishExpiredShown = false;
            this.airFinishRewardShown = false;
        }
    }

    private showAirFinishExpiredIfNeeded() {
        if (this.airFinishExpiredShown || this.isAirdropAllStagesFinished()) {
            return;
        }
        this.airFinishExpiredShown = true;
        this.emitUI(UIControllerName.UIAirFinish, { textType: 1 });
    }

    private showAirFinishRewardIfNeeded() {
        if (this.airFinishRewardShown) {
            return;
        }
        this.airFinishRewardShown = true;
        this.emitUI(UIControllerName.UIAirFinish, { textType: 2 });
    }

    private getAirdropRewardWorldPosition() {
        const airNode = this.getChildByUrl('orderScroll/view/content/Air');
        const airWorldPos = this.getActivityNodeWorldPosition(airNode);
        if (airWorldPos) {
            this.lastAirdropRewardWorldPos = cc.v2(airWorldPos.x, airWorldPos.y);
            return airWorldPos;
        }

        if (this.lastAirdropRewardWorldPos) {
            return cc.v2(this.lastAirdropRewardWorldPos.x, this.lastAirdropRewardWorldPos.y);
        }

        const fallbackWorldPos =
            this.getBoardCellWorldPosition(0, 0) ||
            this.getActivityNodeWorldPosition(this.getChildByUrl('orderScroll/view/content')) ||
            this.getActivityNodeWorldPosition(this.node);
        if (fallbackWorldPos) {
            this.lastAirdropRewardWorldPos = cc.v2(fallbackWorldPos.x, fallbackWorldPos.y);
        }
        return fallbackWorldPos;
    }

    private getAirdropBirdEffectConfig(stage: number): AirdropBirdEffectConfig {
        const configs = [
            ArtPath['FX_dayanlan'],
            ArtPath['FX_dayanhuang'],
            ArtPath['FX_dayanhong'],
        ] as AirdropBirdEffectConfig[];
        return configs[Math.max(0, Math.min(configs.length - 1, stage - 1))];
    }

    private getAirdropBirdEffectRoot() {
        const effectRoot = this.getChildByUrl('effect');
        if (effectRoot && cc.isValid(effectRoot)) {
            return effectRoot;
        }
        return cc.isValid(this.node) ? this.node : undefined;
    }

    private getAirdropBirdMaskNode(effectRoot?: cc.Node) {
        const maskNode = this.getChildByUrl('effect/mask') || effectRoot?.getChildByName('mask');
        return maskNode && cc.isValid(maskNode) ? maskNode : undefined;
    }

    private showAirdropBirdMask(effectRoot?: cc.Node) {
        this.setAirdropInputLocked(true);
        const maskNode = this.getAirdropBirdMaskNode(effectRoot);
        if (!maskNode || !cc.isValid(maskNode)) {
            return undefined;
        }

        maskNode.active = true;
        maskNode.opacity = 255;
        if (maskNode.parent && cc.isValid(maskNode.parent)) {
            maskNode.setSiblingIndex(maskNode.parent.children.length - 1);
        }
        return maskNode;
    }

    private hideAirdropBirdMask(maskNode?: cc.Node) {
        const targetMaskNode = maskNode || this.airdropBirdMaskNode;
        if (targetMaskNode && cc.isValid(targetMaskNode)) {
            targetMaskNode.active = false;
        }
        if (!maskNode || maskNode === this.airdropBirdMaskNode) {
            this.airdropBirdMaskNode = undefined;
            this.setAirdropInputLocked(false);
        }
    }

    private setAirdropInputLocked(locked: boolean): void {
        if (this.airdropInputLocked === locked) {
            return;
        }
        this.airdropInputLocked = locked;
        this.emitUI(UIEventName.UIRoot_setAnimationInputLock, { owner: this.node, locked });
    }

    private lockAirdropOrderScroll() {
        const orderScroll = this.getChildByUrl('orderScroll');
        if (!orderScroll || !cc.isValid(orderScroll, true)) {
            return;
        }

        const scrollView = orderScroll.getComponent(cc.ScrollView);
        if (!scrollView) {
            return;
        }

        if (this.airdropOrderScrollHorizontalEnabled === undefined) {
            this.airdropOrderScrollHorizontalEnabled = scrollView.horizontal;
        }
        scrollView.stopAutoScroll();
        scrollView.horizontal = false;
    }

    private unlockAirdropOrderScroll() {
        const horizontalEnabled = this.airdropOrderScrollHorizontalEnabled;
        this.airdropOrderScrollHorizontalEnabled = undefined;
        if (horizontalEnabled === undefined) {
            return;
        }

        const orderScroll = this.getChildByUrl('orderScroll');
        if (!orderScroll || !cc.isValid(orderScroll, true)) {
            return;
        }

        const scrollView = orderScroll.getComponent(cc.ScrollView);
        if (scrollView) {
            scrollView.horizontal = horizontalEnabled;
        }
    }

    private getScreenCenterWorldPosition(centerNode?: cc.Node) {
        if (centerNode && cc.isValid(centerNode)) {
            const worldPos = centerNode.convertToWorldSpaceAR(cc.v2(0, 0));
            return cc.v2(worldPos.x, worldPos.y);
        }
        const canvasNode = cc.find('Canvas');
        if (canvasNode && cc.isValid(canvasNode)) {
            const worldPos = canvasNode.convertToWorldSpaceAR(cc.v2(0, 0));
            return cc.v2(worldPos.x, worldPos.y);
        }
        return this.getActivityNodeWorldPosition(this.node);
    }

    private getAirdropBirdRewardSourceNode(runtime?: AirdropBirdEffectRuntime) {
        const effectNode = runtime?.effectNode;
        if (effectNode && cc.isValid(effectNode)) {
            const bodyNode = effectNode.getChildByName('shenti');
            return bodyNode && cc.isValid(bodyNode) ? bodyNode : effectNode;
        }

        const sourceNode = runtime?.sourceNode;
        return sourceNode && cc.isValid(sourceNode) ? sourceNode : undefined;
    }

    private getAirdropBirdEffectWorldPosition(runtime?: AirdropBirdEffectRuntime) {
        return this.getActivityNodeWorldPosition(this.getAirdropBirdRewardSourceNode(runtime));
    }

    private playAirdropBirdCenterEffect(runtime?: AirdropBirdEffectRuntime) {
        const effectRoot = this.getAirdropBirdEffectRoot();
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }

        this.clearAirdropLuckyGiftEffect();
        const token = ++this.airdropLuckyGiftEffectToken;
        const birdToken = runtime?.token;
        const centerWorldPos = this.getScreenCenterWorldPosition(effectRoot);
        const centerPos = centerWorldPos ? effectRoot.convertToNodeSpaceAR(centerWorldPos) : cc.v2(0, 0);
        GameBoardEffect.getPooledPrefabEffect({
            prefabPath: ArtPath['FX_xylw'].path,
            parent: effectRoot,
        }).then(effectNode => {
            const canShow =
                token === this.airdropLuckyGiftEffectToken &&
                (!birdToken || birdToken === this.airdropBirdEffectToken) &&
                cc.isValid(this.node) &&
                cc.isValid(effectRoot);
            if (!effectNode || !cc.isValid(effectNode) || !canShow) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            this.airdropLuckyGiftEffectNode = effectNode;
            const anim = effectNode.getComponent(cc.Animation);
            if (anim) {
                anim.stop();
            }
            effectNode.active = true;
            effectNode.opacity = 255;
            effectNode.setPosition(centerPos.x, centerPos.y + ActivityWork.AirdropCenterEffectOffsetY);
            effectNode.setScale(1, 1);
            effectNode.setSiblingIndex(effectRoot.children.length - 1);

            const textNode = effectNode.getChildByName('zi');
            if (textNode && cc.isValid(textNode)) {
                cc.Tween.stopAllByTarget(textNode);
                textNode.active = true;
                textNode.opacity = 255;
                textNode.setPosition(0, 0);
                textNode.setScale(1, 1);
            }
        });
    }

    private clearAirdropLuckyGiftEffect() {
        this.airdropLuckyGiftEffectToken++;
        const effectNode = this.airdropLuckyGiftEffectNode;
        this.airdropLuckyGiftEffectNode = undefined;
        if (effectNode && cc.isValid(effectNode)) {
            GameBoardEffect.putPooledPrefabEffect(effectNode);
        }
    }

    private cleanupAirdropBirdEffect(
        runtime?: AirdropBirdEffectRuntime,
        invalidateToken = true,
        clearLuckyGiftEffect = true,
    ) {
        const shouldHideMask = runtime ? !runtime.token || runtime.token === this.airdropBirdEffectToken : true;
        if (shouldHideMask && clearLuckyGiftEffect) {
            this.clearAirdropLuckyGiftEffect();
        }
        if (invalidateToken) {
            this.airdropBirdEffectToken++;
        }
        if (runtime?.effectNode && cc.isValid(runtime.effectNode)) {
            GameBoardEffect.putPooledPrefabEffect(runtime.effectNode);
        }
        if (shouldHideMask) {
            this.hideAirdropBirdMask(runtime?.maskNode);
        }
        if (runtime?.sourceNode && cc.isValid(runtime.sourceNode)) {
            cc.Tween.stopAllByTarget(runtime.sourceNode);
            runtime.sourceNode.destroy();
        }
    }

    private playAirdropBirdEnter(
        stage: number,
        sourceWorldPos: cc.Vec2 | undefined,
        onFinished: (runtime?: AirdropBirdEffectRuntime) => void,
    ) {
        const effectRoot = this.getAirdropBirdEffectRoot();
        const maskNode = this.showAirdropBirdMask(effectRoot);
        this.airdropBirdMaskNode = maskNode;
        const sourceNode = this.createRewardFlySourceNode(
            this.getScreenCenterWorldPosition(effectRoot) ||
                sourceWorldPos ||
                this.getActivityNodeWorldPosition(this.node),
            effectRoot,
        );
        if (!sourceNode) {
            this.hideAirdropBirdMask(maskNode);
            onFinished();
            return;
        }
        sourceNode.opacity = 255;

        const config = this.getAirdropBirdEffectConfig(stage);
        const token = ++this.airdropBirdEffectToken;
        const runtime: AirdropBirdEffectRuntime = { sourceNode, maskNode, config, token };
        const canAttach = () =>
            token === this.airdropBirdEffectToken && cc.isValid(this.node) && cc.isValid(sourceNode);
        GameBoardEffect.showPooledPrefabEffect({
            parent: sourceNode,
            prefabPath: config.path,
            clipName: config.clip || '',
            restart: true,
            canAttach,
        }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode) || !canAttach()) {
                if (effectNode && cc.isValid(effectNode)) {
                    GameBoardEffect.putPooledPrefabEffect(effectNode);
                }
                this.cleanupAirdropBirdEffect(runtime, false);
                onFinished();
                return;
            }

            effectNode.setPosition(0, 0);
            effectNode.setScale(-1, 1);
            effectNode.opacity = 255;
            effectNode.setSiblingIndex(sourceNode.children.length - 1);

            runtime.effectNode = effectNode;
            if (!GameBoardEffect.isPrefabEffectDisabled()) {
                SoundManager.Instance.PlaySound(SoundID.airdropEnterD);
            }
            this.playAirdropBirdCenterEffect(runtime);
            const anim = effectNode.getComponent(cc.Animation);
            let finished = false;
            let fallbackFinish = () => {};
            let normalFinish = () => {};
            const finish = (forceStopped = false) => {
                if (finished) {
                    return;
                }
                finished = true;
                this.unschedule(fallbackFinish);
                if (anim) {
                    anim.off('finished', normalFinish, this);
                }
                GameBoardEffect.setPooledPrefabForceStopCallback(effectNode);
                if (forceStopped) {
                    runtime.effectNode = undefined;
                }
                if (!canAttach()) {
                    this.cleanupAirdropBirdEffect(runtime, false);
                    onFinished();
                    return;
                }
                if (!forceStopped && anim && config.loopClip && anim.getAnimationState(config.loopClip)) {
                    anim.play(config.loopClip);
                }
                onFinished(runtime);
            };
            normalFinish = () => finish(false);
            GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, () => finish(true));

            fallbackFinish = normalFinish;
            const state = anim && config.clip ? anim.getAnimationState(config.clip) : undefined;
            const duration = Number((state as ActivityAnimationState)?.duration || 0);
            if (anim) {
                anim.once('finished', normalFinish, this);
            }
            this.scheduleOnce(fallbackFinish, (duration > 0 ? duration : 0.7) + 0.1);
        });
    }

    private playAirdropBirdLeave(runtime: AirdropBirdEffectRuntime | undefined, onFinished: () => void) {
        if (
            !runtime ||
            !runtime.sourceNode ||
            !cc.isValid(runtime.sourceNode) ||
            !runtime.effectNode ||
            !cc.isValid(runtime.effectNode)
        ) {
            this.cleanupAirdropBirdEffect(runtime);
            onFinished();
            return;
        }

        const sourceNode = runtime.sourceNode;
        const effectNode = runtime.effectNode;
        const anim = effectNode.getComponent(cc.Animation);
        const leaveClip = runtime.config.leaveClip || 'dayanfeizou';
        let finished = false;
        let fallbackFinish = () => {};
        let normalFinish = () => {};
        const finish = (forceStopped = false) => {
            if (finished) {
                return;
            }
            finished = true;
            this.unschedule(fallbackFinish);
            if (anim) {
                anim.off('finished', normalFinish, this);
            }
            GameBoardEffect.setPooledPrefabForceStopCallback(effectNode);
            if (forceStopped) {
                runtime.effectNode = undefined;
            }
            onFinished();
        };
        normalFinish = () => finish(false);
        GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, () => finish(true));

        cc.Tween.stopAllByTarget(sourceNode);
        effectNode.setScale(-1, 1);
        // 父节点固定在入场位置，离场轨迹仅由动画自身控制。
        if (anim && anim.getAnimationState(leaveClip)) {
            const state = anim.play(leaveClip);
            const duration = Math.max(0.35, Number((state as ActivityAnimationState)?.duration || 0.55));
            anim.once('finished', normalFinish, this);
            fallbackFinish = normalFinish;
            this.scheduleOnce(fallbackFinish, duration + 0.12);
            return;
        }

        finish();
    }

    private getAirdropShowBagRewards(data: enterResponse): mapData[] {
        const showBagList = this.normalizeShowBagRewards(data['show_bag']);
        if (showBagList.length > 0) {
            return showBagList;
        }
        let bagId = 0;
        let bagCount = 0;
        if (typeof data['bag_count'] === 'number' && typeof data['bag_id'] === 'number') {
            bagId = Number(data['bag_id'] || 0);
            bagCount = Number(data['bag_count'] || 0);
        } else {
            bagId = this.gameModel.bagId || 0;
            bagCount = this.gameModel.bagNum || 0;
        }

        if (bagId <= 0 || bagCount <= 0) {
            return [];
        }

        return [
            {
                'id': bagId,
                'num': 1,
                'guid': 0,
                'gitemid': 0,
                'end_time': 0,
                'state': 0,
                'index': 0,
                'type': 0,
            },
        ];
    }

    private getAirdropFlightEffectPath(stage: number) {
        const paths = [
            ArtPath['FX_hnbj_faguangbg1'].path,
            ArtPath['FX_hnbj_faguangbg2'].path,
            ArtPath['FX_hnbj_faguangbg3'].path,
        ];
        return paths[Math.max(0, Math.min(paths.length - 1, stage - 1))];
    }

    private getAirdropArriveEffectPath(stage: number) {
        const paths = [
            ArtPath['FX_hnbj_baguodk1'].path,
            ArtPath['FX_hnbj_baguodk2'].path,
            ArtPath['FX_hnbj_baguodk3'].path,
        ];
        return paths[Math.max(0, Math.min(paths.length - 1, stage - 1))];
    }

    private playAirdropArriveEffect(entry: SequentialShowMapCreateEntry, stage: number, done?: () => void) {
        const effectParent =
            this.getActivityBoardTopEffectCellNode(entry.x, entry.y) ||
            this.getActivityBoardItemCellNode(entry.x, entry.y);
        if (!effectParent || !cc.isValid(effectParent)) {
            done?.();
            return;
        }

        let finished = false;
        let fallbackFinish = () => {};
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            this.unschedule(fallbackFinish);
            done?.();
        };
        fallbackFinish = finish;
        this.scheduleOnce(fallbackFinish, 0.8);
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectParent,
            prefabPath: this.getAirdropArriveEffectPath(stage),
            onFinished: finish,
            fallbackDuration: 0.35,
            speed: ActivityWork.AirdropArriveEffectSpeed,
        });
    }

    private playAirdropRewardArrivePresentation(entry: SequentialShowMapCreateEntry, stage: number, done?: () => void) {
        const itemCell = this.getActivityBoardItemCellNode(entry.x, entry.y);
        const itemNode = itemCell?.children.find(node => node.name.includes('itemC') || node.name.includes('ItemC'));
        const revealNode =
            itemCell && cc.isValid(itemCell) && itemNode && cc.isValid(itemNode)
                ? (itemCell as AirdropRewardRevealNode)
                : undefined;
        let pendingParts = revealNode ? 2 : 1;
        let finished = false;
        const finishPart = () => {
            if (finished) {
                return;
            }
            pendingParts--;
            if (pendingParts > 0) {
                return;
            }
            finished = true;
            done?.();
        };

        if (revealNode) {
            revealNode.__airdropRewardRevealTween?.stop();
            revealNode.setScale(ActivityWork.AirdropRewardRevealStartScale, ActivityWork.AirdropRewardRevealStartScale);
            let revealFinished = false;
            const finishReveal = () => {
                if (revealFinished) {
                    return;
                }
                revealFinished = true;
                revealNode.__airdropRewardRevealTween?.stop();
                revealNode.__airdropRewardRevealTween = undefined;
                revealNode.__airdropRewardRevealFinish = undefined;
                if (cc.isValid(revealNode)) {
                    revealNode.setScale(1, 1);
                }
                finishPart();
            };
            revealNode.__airdropRewardRevealFinish = finishReveal;
            const revealTween = cc
                .tween(revealNode)
                .to(ActivityWork.AirdropRewardRevealDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineOut' })
                .call(finishReveal);
            revealNode.__airdropRewardRevealTween = revealTween;
            if (GameBoardEffect.isEffectDisabled()) {
                finishReveal();
            } else {
                SoundManager.Instance.PlaySound(SoundID.build);
                revealTween.start();
            }
        }
        this.playAirdropArriveEffect(entry, stage, finishPart);
    }

    private playAirdropRewardsSequentially(options: AirdropRewardsSequentialOptions) {
        const { entries, showBagRewards, stage, dynamicSourceNode, sourceWorldPos, onFinished } = options;
        const finish = () => {
            if (onFinished) {
                onFinished();
            }
        };
        const showBagList = this.normalizeShowBagRewards(showBagRewards);
        if (entries.length <= 0 && showBagList.length <= 0) {
            finish();
            return;
        }

        const sourceNode = dynamicSourceNode && cc.isValid(dynamicSourceNode) ? dynamicSourceNode : undefined;
        const getSourceWorldPos = () => this.getActivityNodeWorldPosition(sourceNode) || sourceWorldPos;
        const boardRewardStartInterval = this.getSequentialRewardStartInterval();
        let arriveEffectFinishedCount = 0;
        let bagRewardStarted = false;
        let bagRewardFinished = showBagList.length <= 0;
        const tryFinishRewardPresentation = () => {
            if (!bagRewardFinished || arriveEffectFinishedCount < entries.length) {
                return;
            }
            finish();
        };
        const playBagRewards = () => {
            if (bagRewardStarted || bagRewardFinished) {
                return;
            }
            bagRewardStarted = true;
            this.playShowBagRewardsSequentially({
                showBag: showBagList,
                sourceWorldPos: getSourceWorldPos(),
                onFinished: () => {
                    bagRewardFinished = true;
                    tryFinishRewardPresentation();
                },
                effectPath: this.getAirdropFlightEffectPath(stage),
                trailEffectPath: ArtPath['FX_wuzituowei'].path,
                flightDuration: ActivityWork.AirdropBagRewardFlightDuration,
            });
        };
        if (entries.length <= 0) {
            playBagRewards();
            return;
        }

        this.playShowMapCreateEntriesSequentially({
            entries,
            sourceNode,
            sourceWorldPos,
            trailEffect: true,
            emitMode: 'gameChange',
            userOperation: true,
            sequentialStartInterval: boardRewardStartInterval,
            buildTransitionOptions: {
                trailEffectPath: this.getAirdropFlightEffectPath(stage),
                finishCallbackAfterRefresh: true,
            },
            onEachFinished: entry => {
                this.scheduleChangeTaskMap();
                this.playAirdropRewardArrivePresentation(entry, stage, () => {
                    arriveEffectFinishedCount++;
                    tryFinishRewardPresentation();
                });
            },
        });
        if (showBagList.length > 0) {
            const lastBoardRewardStartDelay = Math.max(0, entries.length - 1) * boardRewardStartInterval;
            this.scheduleOnce(playBagRewards, lastBoardRewardStartDelay + ActivityWork.AirdropBagRewardStartDelay);
        }
    }

    start() {
        this.activityEffectModeReady = true;
        //设置活动入口数据
        const coinRaceEntry = this.activityModel.getEntryData(ActivityType.CoinRace);
        const realPersonPkEntry = this.activityModel.getEntryData(ActivityType.RealPersonPk);
        const driftEntry = this.activityModel.getEntryData(ActivityType.TreasureDrift);
        const bakingEntry = this.activityModel.getEntryData(ActivityType.BakingContest);
        const matchPairsEntry = this.activityModel.getEntryData(ActivityType.MatchPairs);
        const SeasonEntry = this.activityModel.getEntryData(ActivityType.Season);
        const mistEntry = this.activityModel.getEntryData(this.mistEntryActivityId);
        this.addUIEventListener(UIEventName.UIActivity_gameEntryUpdate, this._gameEntryUpdate, this);
        this.addUIEventListener(UIEventName.UIGame_activityTimeOutShow, this._activityTimeOutShow, this);
        if (coinRaceEntry) {
            this._gameEntryUpdate(coinRaceEntry);
        }
        if (realPersonPkEntry) {
            this._gameEntryUpdate(realPersonPkEntry);
        }
        if (driftEntry) {
            this._gameEntryUpdate(driftEntry);
        }
        if (bakingEntry) this._gameEntryUpdate(bakingEntry);
        if (matchPairsEntry) {
            this._gameEntryUpdate(matchPairsEntry);
        }

        if (SeasonEntry) {
            this._gameEntryUpdate(SeasonEntry);
        }
        if (mistEntry) {
            this._gameEntryUpdate(mistEntry);
        }
    }

    public get mistEntryActivityId(): number {
        return this.activityModel.isActivityOpen(ActivityType.MistBoard2)
            ? ActivityType.MistBoard2
            : ActivityType.MistBoard;
    }

    private async updateMistEntryIcon(entry: cc.Node, activityId: number): Promise<void> {
        const icon = entry.getChildByName('bj_icon_b1')?.getComponent(cc.Sprite);
        if (!icon) return;
        if (activityId !== ActivityType.MistBoard2) {
            if (this.mistDefaultIcon && icon.spriteFrame !== this.mistDefaultIcon.frame) {
                icon.spriteFrame = this.mistDefaultIcon.frame;
                icon.node.setContentSize(this.mistDefaultIcon.size);
            }
            return;
        }

        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const document = PlistConfig.activityIcons.name;
        if (!atlas.getSpriteAtlas(document)) {
            const loaded = await atlas.loadSpriteAtlasByDocument(document);
            if (!loaded || !cc.isValid(this.node, true) || !cc.isValid(icon, true)) return;
            if (this.mistEntryActivityId !== activityId) return;
        }
        const frame = atlas.getSpriteFrame('icon_mwqp_1', document);
        if (!frame || icon.spriteFrame === frame) return;
        if (!this.mistDefaultIcon) {
            this.mistDefaultIcon = { frame: icon.spriteFrame, size: icon.node.getContentSize() };
        }
        icon.spriteFrame = frame;
        icon.node.setContentSize(frame.getOriginalSize());
    }

    protected refreshCoinRaceEntryFromModel() {
        const coinRaceEntry = this.activityModel.getEntryData(ActivityType.CoinRace);
        if (coinRaceEntry) {
            this._gameEntryUpdate(coinRaceEntry);
        }
    }

    private refreshCoinRaceCompleteButtonEffect(): void {
        const entryNode = this.getChildByUrl('orderScroll/view/content/CoinRace');
        const buttonNode = entryNode?.getChildByName('button');
        if (buttonNode?.active && this.getOrderContentEntryActive(entryNode)) {
            this.playOrderCompleteButtonEffect(buttonNode);
        } else {
            this.stopOrderCompleteButtonEffect(buttonNode);
        }
    }

    _gameEntryUpdate(update: GameActivityEntryData) {
        // 两个活动共享 10010，库存变化时两边都会推送，入口只使用当前活动的数据。
        const isMist = update.activityId === ActivityType.MistBoard || update.activityId === ActivityType.MistBoard2;
        const activityId = isMist ? this.mistEntryActivityId : update.activityId;
        const entryData = activityId === update.activityId ? update : this.activityModel.getEntryData(activityId);
        if (!entryData) return;
        const type = entryData.activityId;
        if (type === ActivityType.BakingContest) {
            console.log('[烘焙活动] 局内入口数据', entryData);
            const entry = this.getChildByUrl('orderScroll/view/content/bakingEntryPk');
            this.setOrderContentEntryActive(entry, entryData.visible);
            this.setRedJumpAnimation(
                'orderScroll/view/content/bakingEntryPk/tip',
                entryData.visible && (entryData.hint ?? 0) > 0,
            );
            const state = entryData.bakingContest?.matchState ?? BakingContestMatchState.Unknown;
            const showScores = state >= BakingContestMatchState.Ready && state <= BakingContestMatchState.ResultPending;
            const players = entryData.bakingContest?.players ?? [];
            const opponentScore = players.reduce((sum, player) => (player.team === 1 ? sum + player.score : sum), 0);
            if (entryData.visible) {
                const banner = this.node.getComponent(BakingScoreBanner) || this.node.addComponent(BakingScoreBanner);
                banner.updateScore({
                    own: entryData.progress,
                    opponent: opponentScore,
                    target: entryData.max,
                    round: entryData.bakingContest?.round ?? 0,
                    endTime: entryData.end_time ?? 0,
                    matchId: entryData.bakingContest?.matchId ?? '',
                    showBanner: entryData.bakingContest?.showBanner === true,
                });
            } else {
                this.node.getComponent(BakingScoreBanner)?.reset();
            }
            let iconName = 'jn_icon_fg3';
            if (showScores) {
                iconName = entryData.progress >= opponentScore ? 'jn_icon_fg1' : 'jn_icon_fg2';
            }
            for (const name of ['jn_icon_fg1', 'jn_icon_fg2', 'jn_icon_fg3']) {
                const icon = entry?.getChildByName(name);
                if (icon) icon.active = name === iconName;
            }
            const numBg = entry?.getChildByName('NumBg');
            if (numBg) numBg.getChildByName('num').active = showScores;
            const timeLabel = numBg?.getChildByName('time');
            if (timeLabel) {
                timeLabel.active = true;
                const remaining = (entryData.end_time || 0) - this.gameModel.playerManager.getCurrentServerTime();
                UIUtil.setLabelString(timeLabel, util.formatTimeZ(Math.max(0, Math.ceil(remaining)), false));
            }
            if (!entryData.end_time) {
                const timerId = this.gameModel.playerManager.getActivityTimerId(ActivityType.base + type);
                this.gameModel.playerManager.clearIdTimestamp([timerId]);
            }
            const text = entry?.getChildByName('text');
            if (text) {
                let caption = '';
                if (state === BakingContestMatchState.Unknown || state === BakingContestMatchState.Unmatched)
                    caption = '等待组队';
                else if (
                    state === BakingContestMatchState.PartnerReady ||
                    state === BakingContestMatchState.ResultConfirmed
                )
                    caption = '匹配对手';
                text.active = caption.length > 0;
                if (text.active) UIUtil.setLabelString(text, caption);
            }
            const label = numBg?.getChildByName('num');
            if (label) UIUtil.setLabelString(label, `${Math.min(entryData.progress, entryData.max)}/${entryData.max}`);
            const bar = entry?.getChildByName('rk_jdt_on')?.getComponent(cc.Sprite);
            if (bar)
                bar.fillRange = entryData.max > 0 ? Math.min(1, Math.max(0, entryData.progress / entryData.max)) : 0;
        }
        if (type === ActivityType.TreasureDrift) {
            this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Drift'), entryData.visible);
            this.getChildByUrl('orderScroll/view/content/Drift/NumBg/num').getComponent(cc.Label).string =
                `${entryData.progress}/${entryData.max}`;
            this.getChildByUrl('orderScroll/view/content/Drift/rk_jdt_on').getComponent(cc.Sprite).fillRange =
                entryData.max > 0 ? Math.max(0, Math.min(1, entryData.progress / entryData.max)) : 0;
            if (entryData.end_time) {
                const time = entryData.end_time - this.gameModel.playerManager.getCurrentServerTime();
                this.getChildByUrl('orderScroll/view/content/Drift/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.max(0, Math.ceil(time)), false);
            }
        }
        if (type === ActivityType.CoinRace) {
            this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/CoinRace'), entryData.visible);
            this.updateCoinRaceEntryCharacter(entryData.visible);
            this.updateCoinRaceRank(entryData.visible, entryData.rank);

            this.getChildByUrl('orderScroll/view/content/CoinRace/NumBg/num').getComponent(cc.Label).string =
                `${entryData.progress}/${entryData.max} `;
            this.getChildByUrl('orderScroll/view/content/CoinRace/rk_jdt_on').getComponent(cc.Sprite).fillRange =
                entryData.progress / entryData.max;
            this.getChildByUrl('orderScroll/view/content/CoinRace/button').active = entryData.progress >= entryData.max;
            this.refreshCoinRaceCompleteButtonEffect();
            if (entryData.end_time) {
                const systemTime = this.gameModel.playerManager.getCurrentServerTime();
                const time = entryData.end_time - systemTime;
                this.getChildByUrl('orderScroll/view/content/CoinRace/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.ceil(time), false);
            }
        }

        if (type === ActivityType.RealPersonPk) {
            const oldVisible = this.realPersonPkEntryVisible;
            const oldHasStart = this.realPersonPkEntryHasStart;
            this.realPersonPkEntryVisible = !!entryData.visible;
            this.realPersonPkEntryHasStart = !!entryData.hasStart;
            this.realPersonPkEntryVisibleInitialized = true;
            this.setOrderContentEntryActive(
                this.getChildByUrl('orderScroll/view/content/RealPersonPk'),
                entryData.visible,
            );
            this.getChildByUrl('orderScroll/view/content/RealPersonPk/NumBg/num').active = entryData.hasStart || false;
            this.getChildByUrl('orderScroll/view/content/RealPersonPk/text').active = !entryData.hasStart;
            this.setRedJumpAnimation(
                'orderScroll/view/content/RealPersonPk/tip',
                !!(entryData.visible && entryData.hint && entryData.hint > 0),
            );
            const fill = entryData.progress / entryData.max;
            this.getChildByUrl('orderScroll/view/content/RealPersonPk/NumBg/num').getComponent(cc.Label).string =
                `${entryData.progress}/${entryData.max}`;
            this.getChildByUrl('orderScroll/view/content/RealPersonPk/rk_jdt_on').getComponent(cc.Sprite).fillRange =
                fill;
            this.updateRealPersonPkRankEffect(entryData.visible, entryData.rank);
            if (entryData.end_time) {
                const systemTime = this.gameModel.playerManager.getCurrentServerTime();
                const time = entryData.end_time - systemTime;
                this.getChildByUrl('orderScroll/view/content/RealPersonPk/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.ceil(time), false);
            }
            if (oldVisible !== this.realPersonPkEntryVisible || oldHasStart !== this.realPersonPkEntryHasStart) {
                this.loadOrder();
            }
        }
        if (type === ActivityType.MatchPairs) {
            const oldVisible = this.matchPairsEntryVisible;
            // 首次进局已有订单查询，仅在局内新开启时补拉已有订单的对对碰券。
            const justOpened = this.matchPairsEntryVisibleInitialized && !oldVisible && entryData.visible;
            this.matchPairsEntryVisible = !!entryData.visible;
            this.matchPairsEntryVisibleInitialized = true;
            this.setOrderContentEntryActive(
                this.getChildByUrl('orderScroll/view/content/MatchPairs'),
                entryData.visible,
            );
            const active = entryData.hint && entryData.hint > 0;
            this.setRedJumpAnimation('orderScroll/view/content/MatchPairs/tip', !!(entryData.visible && active));
            if (entryData.end_time) {
                const systemTime = this.gameModel.playerManager.getCurrentServerTime();
                const time = entryData.end_time - systemTime;
                this.getChildByUrl('orderScroll/view/content/MatchPairs/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.ceil(time), false);
            }
            if (oldVisible !== this.matchPairsEntryVisible) {
                this.loadOrder();
            }
            if (justOpened) {
                this.scheduleActivityOrderRefresh();
            }
        }
        if (type === ActivityType.Season) {
            this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Season'), entryData.visible);
            this.setRedJumpAnimation('orderScroll/view/content/Season/tip', entryData.progress > 0);
            if (entryData.end_time) {
                const systemTime = this.gameModel.playerManager.getCurrentServerTime();
                const time = entryData.end_time - systemTime;
                this.getChildByUrl('orderScroll/view/content/Season/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.ceil(time), false);
            }
        }

        if (isMist) {
            const entry = this.getChildByUrl('orderScroll/view/content/mwqp');
            this.setOrderContentEntryActive(entry, entryData.visible);
            void this.updateMistEntryIcon(entry, type);

            this.getChildByUrl('orderScroll/view/content/mwqp/NumBg').active = entryData.progress > 0;
            this.getChildByUrl('orderScroll/view/content/mwqp/NumBg/num').getComponent(cc.Label).string =
                entryData.progress.toString();
            if (entryData.end_time) {
                const systemTime = this.gameModel.playerManager.getCurrentServerTime();
                const time = entryData.end_time - systemTime;
                this.getChildByUrl('orderScroll/view/content/mwqp/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.ceil(time), false);
            }
        }
        if (entryData.end_time) {
            this.gameModel.playerManager.setIdTimestamp(
                [
                    {
                        timestamp: entryData.end_time,
                        id: this.gameModel.playerManager.getActivityTimerId(ActivityType.base + type),
                    },
                ],
                UIEventName.UIGame_activityTimeOutShow,
            );
        }
    }

    private getRealPersonPkRankEffectPath(rank: number) {
        const rankIndex = Math.floor(Number(rank) || 0);
        return ActivityWork.RealPersonPkRankEffectPaths[rankIndex] || '';
    }

    private updateRealPersonPkRankEffect(visible: boolean, rank: number) {
        const rankIndex = Math.floor(Number(rank) || 0);
        const effectPath = this.getRealPersonPkRankEffectPath(rankIndex);
        if (!visible || !effectPath) {
            this.clearRealPersonPkRankEffect();
            return;
        }
        const effectRoot = this.getChildByUrl('orderScroll/view/content/RealPersonPk/effect');
        const entryNode = this.getChildByUrl('orderScroll/view/content/RealPersonPk');
        if (
            !effectRoot ||
            !cc.isValid(effectRoot) ||
            !entryNode ||
            !cc.isValid(entryNode) ||
            !this.getOrderContentEntryActive(entryNode)
        ) {
            this.clearRealPersonPkRankEffect();
            return;
        }

        effectRoot.active = true;
        if (
            this.realPersonPkRankEffectNode &&
            cc.isValid(this.realPersonPkRankEffectNode) &&
            this.realPersonPkRankEffectNode.active &&
            this.realPersonPkRankEffectRank === rankIndex
        ) {
            return;
        }
        if (this.realPersonPkRankEffectLoading && this.realPersonPkRankEffectRank === rankIndex) {
            return;
        }

        this.clearRealPersonPkRankEffect();
        effectRoot.active = true;
        this.realPersonPkRankEffectRank = rankIndex;
        this.realPersonPkRankEffectLoading = true;
        const token = ++this.realPersonPkRankEffectToken;
        const canAttach = () => {
            return (
                token === this.realPersonPkRankEffectToken &&
                cc.isValid(this.node, true) &&
                cc.isValid(effectRoot, true) &&
                cc.isValid(entryNode, true) &&
                this.getOrderContentEntryActive(entryNode) &&
                this.realPersonPkRankEffectRank === rankIndex
            );
        };

        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: effectPath,
            restart: true,
            canAttach,
            retainInAllModes: true,
        }).then(effectNode => {
            if (token === this.realPersonPkRankEffectToken) {
                this.realPersonPkRankEffectLoading = false;
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.realPersonPkRankEffectNode = effectNode;
        });
    }

    private clearRealPersonPkRankEffect() {
        this.realPersonPkRankEffectToken++;
        this.realPersonPkRankEffectLoading = false;
        this.realPersonPkRankEffectRank = 0;
        GameBoardEffect.putPooledPrefabEffect(this.realPersonPkRankEffectNode);
        this.realPersonPkRankEffectNode = undefined;

        const effectRoot = this.getChildByUrl('orderScroll/view/content/RealPersonPk/effect');
        ActivityWork.RealPersonPkRankEffectPaths.forEach(effectPath => {
            if (effectPath) {
                GameBoardEffect.stopPooledPrefabEffect(effectRoot, effectPath);
            }
        });
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = false;
        }
    }

    private getCoinRaceRankNode(rank: number) {
        const rankIndex = Math.floor(Number(rank) || 0);
        if (rankIndex < 1 || rankIndex > 5) {
            return undefined;
        }

        return this.getChildByUrl(`orderScroll/view/content/CoinRace/common_icon_box_fs0${rankIndex}`);
    }

    private forEachCoinRaceRankNode(callback: (node: cc.Node, rank: number) => void) {
        for (let rank = 1; rank <= 5; rank++) {
            const rankNode = this.getCoinRaceRankNode(rank);
            if (rankNode && cc.isValid(rankNode)) {
                callback(rankNode, rank);
            }
        }
    }

    private hideCoinRaceRankNode(rankNode: cc.Node) {
        cc.Tween.stopAllByTarget(rankNode);
        rankNode.active = false;
        rankNode.scale = 1;
    }

    private clearCoinRaceRankNodes() {
        this.coinRaceEntryRankToken++;
        this.coinRaceEntryRank = 0;
        this.forEachCoinRaceRankNode(rankNode => {
            this.hideCoinRaceRankNode(rankNode);
        });
    }

    private updateCoinRaceRank(visible: boolean, rank: number) {
        const rankIndex = Math.floor(Number(rank) || 0);
        const rankNode = this.getCoinRaceRankNode(rankIndex);
        if (!visible || !rankNode || !cc.isValid(rankNode)) {
            this.clearCoinRaceRankNodes();
            return;
        }

        if (this.coinRaceEntryRank === rankIndex && rankNode.active) {
            return;
        }

        const oldRank = this.coinRaceEntryRank;
        const oldRankNode = this.getCoinRaceRankNode(oldRank);
        const token = ++this.coinRaceEntryRankToken;

        this.forEachCoinRaceRankNode((node, nodeRank) => {
            if (nodeRank !== rankIndex && nodeRank !== oldRank) {
                this.hideCoinRaceRankNode(node);
            }
        });

        if (oldRankNode && cc.isValid(oldRankNode) && oldRankNode !== rankNode && oldRankNode.active) {
            cc.Tween.stopAllByTarget(oldRankNode);
            oldRankNode.scale = 1;
            cc.tween(oldRankNode)
                .to(0.3, { scale: 0 })
                .call(() => {
                    if (token === this.coinRaceEntryRankToken && cc.isValid(oldRankNode)) {
                        oldRankNode.active = false;
                        oldRankNode.scale = 1;
                    }
                })
                .start();
        } else if (oldRankNode && oldRankNode !== rankNode) {
            this.hideCoinRaceRankNode(oldRankNode);
        }

        cc.Tween.stopAllByTarget(rankNode);
        rankNode.active = true;
        rankNode.scale = 0;
        if (rankNode.parent && cc.isValid(rankNode.parent)) {
            rankNode.setSiblingIndex(rankNode.parent.children.length - 1);
        }
        cc.tween(rankNode).to(0.2, { scale: 1.1 }).to(0.1, { scale: 1 }).start();

        this.coinRaceEntryRank = rankIndex;
    }

    private updateCoinRaceEntryCharacter(visible: boolean) {
        const bgNode = this.getChildByUrl('orderScroll/view/content/CoinRace/Bg');
        if (!visible || !bgNode || !cc.isValid(bgNode)) {
            this.destroyCoinRaceEntryCharacter();
            return;
        }
        if (
            this.coinRaceEntryCharacterNode &&
            cc.isValid(this.coinRaceEntryCharacterNode) &&
            this.coinRaceEntryCharacterNode.parent === bgNode
        ) {
            if (!this.coinRaceEntryCharacterNode.active || !this.coinRaceEntryCharacterShown) {
                this.coinRaceEntryCharacterPendingAppear = true;
                this.playCoinRaceEntryCharacterAppear();
            }
            return;
        }
        this.coinRaceEntryCharacterPendingAppear = true;
        if (this.coinRaceEntryCharacterLoading) {
            return;
        }
        this.initCoinRaceEntryCharacter(bgNode);
    }

    private async initCoinRaceEntryCharacter(bgNode: cc.Node) {
        const loadToken = ++this.coinRaceEntryCharacterLoadToken;
        this.coinRaceEntryCharacterLoading = true;
        let characterPrefab: cc.Prefab | undefined;
        try {
            characterPrefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                ArtPath['CoinRaceCharacter'].path,
                cc.Prefab,
            )) as cc.Prefab;
        } catch {
            characterPrefab = undefined;
        }
        if (loadToken === this.coinRaceEntryCharacterLoadToken) {
            this.coinRaceEntryCharacterLoading = false;
        }
        if (
            !characterPrefab ||
            !cc.isValid(this.node) ||
            !cc.isValid(bgNode) ||
            loadToken !== this.coinRaceEntryCharacterLoadToken
        ) {
            return;
        }

        const shouldPlayAfterLoad = this.coinRaceEntryCharacterPendingAppear;
        this.clearCoinRaceEntryCharacter();
        const characterNode = cc.instantiate(characterPrefab);
        characterNode.name = 'coinRaceJiaose5';
        characterNode.setPosition(0, 0);
        characterNode.active = false;
        bgNode.addChild(characterNode);
        this.coinRaceEntryCharacterNode = characterNode;
        this.coinRaceEntryCharacterShown = false;
        this.coinRaceEntryCharacterPendingAppear = true;
        this.playCoinRaceEntryCharacterAppear(shouldPlayAfterLoad ? 'chuxian' : 'loop');
    }

    private isCoinRaceEntryCharacterCurrent(characterNode: cc.Node, loadToken: number) {
        return cc.isValid(this.node) && cc.isValid(characterNode) && loadToken === this.coinRaceEntryCharacterLoadToken;
    }

    protected playCoinRaceEntryCharacterAppear(name: string = 'chuxian') {
        const characterNode = this.coinRaceEntryCharacterNode;
        if (!characterNode || !cc.isValid(characterNode)) {
            this.coinRaceEntryCharacterPendingAppear = true;
            this.refreshCoinRaceEntryFromModel();
            return;
        }
        if (this.coinRaceEntryCharacterShown && characterNode.active) {
            this.ensureCoinRaceEntryCharacterVisible(characterNode);
            return;
        }
        if (this.coinRaceEntryCharacterAppearing) {
            return;
        }

        this.coinRaceEntryCharacterAppearing = true;
        this.coinRaceEntryCharacterPendingAppear = false;
        const loadToken = this.coinRaceEntryCharacterLoadToken;
        const hiddenChildren = this.hideCoinRaceEntryCharacterChildren(characterNode);
        characterNode.active = true;
        this.playCoinRaceEntryCharacterAnimationAfterFirstFrame({ name, characterNode, loadToken, hiddenChildren });
    }

    private clearCoinRaceEntryCharacter() {
        this.coinRaceEntryCharacterPendingAppear = false;
        this.coinRaceEntryCharacterAppearing = false;
        this.coinRaceEntryCharacterShown = false;
        if (this.coinRaceEntryCharacterNode && cc.isValid(this.coinRaceEntryCharacterNode)) {
            const anim = this.coinRaceEntryCharacterNode.getComponent(cc.Animation);
            if (anim) {
                anim.stop();
            }
            this.coinRaceEntryCharacterNode.destroy();
        }
        this.coinRaceEntryCharacterNode = undefined;
    }

    private destroyCoinRaceEntryCharacter() {
        this.coinRaceEntryCharacterLoadToken++;
        this.coinRaceEntryCharacterLoading = false;
        this.clearCoinRaceEntryCharacter();
    }

    private playCoinRaceEntryCharacterLoop() {
        const node = this.coinRaceEntryCharacterNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        const anim = node.getComponent(cc.Animation);
        if (!anim || !anim.getAnimationState('loop')) {
            return;
        }

        const loopState = anim.play('loop');
        loopState.wrapMode = cc.WrapMode.Loop;
    }

    private hideCoinRaceEntryCharacterChildren(characterNode: cc.Node) {
        const states: { node: cc.Node; active: boolean }[] = [];
        characterNode.children.forEach(child => {
            states.push({ node: child, active: child.active });
            child.active = false;
        });
        return states;
    }

    private showCoinRaceEntryCharacterChildren(states: { node: cc.Node; active: boolean }[]) {
        states.forEach(state => {
            if (cc.isValid(state.node)) {
                state.node.active = state.active;
            }
        });
    }

    private ensureCoinRaceEntryCharacterVisible(characterNode: cc.Node) {
        characterNode.active = true;
        const bodyNode = characterNode.getChildByName('shenti');
        if (bodyNode && cc.isValid(bodyNode)) {
            bodyNode.active = true;
        }
    }

    private sampleCoinRaceEntryAnimationFirstFrame(state?: cc.AnimationState) {
        if (!state) {
            return false;
        }
        const runtimeState = state as ActivityAnimationState;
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

    private playCoinRaceEntryCharacterAnimationAfterFirstFrame(options: CoinRaceEntryCharacterAnimationOptions) {
        const { name, characterNode, loadToken, hiddenChildren } = options;
        const anim = characterNode.getComponent(cc.Animation);
        const animName = name || 'loop';
        const showChildren = () => {
            if (!this.isCoinRaceEntryCharacterCurrent(characterNode, loadToken)) {
                return;
            }
            this.showCoinRaceEntryCharacterChildren(hiddenChildren);
            this.ensureCoinRaceEntryCharacterVisible(characterNode);
            this.coinRaceEntryCharacterAppearing = false;
            this.coinRaceEntryCharacterShown = true;
        };

        if (!anim || !anim.getAnimationState(animName)) {
            showChildren();
            this.playCoinRaceEntryCharacterLoop();
            return;
        }

        const state = anim.play(animName);
        if (this.sampleCoinRaceEntryAnimationFirstFrame(state)) {
            showChildren();
        } else {
            this.scheduleOnce(showChildren, 0);
        }

        if (animName !== 'loop') {
            anim.once(
                'finished',
                () => {
                    if (!this.isCoinRaceEntryCharacterCurrent(characterNode, loadToken)) {
                        return;
                    }
                    const loopState = anim.play('loop');
                    loopState.wrapMode = cc.WrapMode.Loop;
                },
                this,
            );
        }
    }

    //活动倒计时回调
    private _activityTimeOutShow(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        timestampIds.slice().forEach((element: string) => {
            const time = Math.ceil(data.remaining);
            if (
                element ===
                this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.BakingContest)
            ) {
                const label = this.getChildByUrl('orderScroll/view/content/bakingEntryPk/NumBg/time');
                UIUtil.setLabelString(label, util.formatTimeZ(Math.max(0, time), false));
            }
            // 漂流宝藏
            if (
                element ===
                this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.TreasureDrift)
            ) {
                this.getChildByUrl('orderScroll/view/content/Drift/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(Math.max(0, time), false);
            }
            //真人pk
            if (
                element ===
                this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.RealPersonPk)
            ) {
                this.getChildByUrl('orderScroll/view/content/RealPersonPk/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }
            //对对碰
            if (
                element === this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.MatchPairs)
            ) {
                this.getChildByUrl('orderScroll/view/content/MatchPairs/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }

            //金币竞赛
            if (
                element === this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.CoinRace)
            ) {
                this.getChildByUrl('orderScroll/view/content/CoinRace/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }

            if (element === this.gameModel.playerManager.getActivityTimerId(ActivityType.base + ActivityType.Season)) {
                this.getChildByUrl('orderScroll/view/content/Season/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }
            if (element === this.gameModel.playerManager.getActivityTimerId(ActivityType.base + this.mistEntryActivityId)) {
                this.getChildByUrl('orderScroll/view/content/mwqp/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }

            if (time === 0) {
                this.gameModel.playerManager.clearIdTimestamp([element]);
            }
        });
    }
    protected setActivityEnterInfo(data: enterResponse) {
        this.gameModel.setGood_feedback(data['good_feedback']);
        this.resetAirFinishPopupState(data['air_end_time']);
        this.gameModel.setAirTime(data['air_end_time']);
        this.gameModel.setSuperTimes(data['super_times']);
        this.gameModel.setHeatfireTimes(data['heatfire_end_time']);
        this.gameModel.setHeatfireCount(data['heatfire_count']);
        this.gameModel.setHeatfireTag(data['heatfire_tag']);
        this.gameModel.setHeatfireFirstTag(data['heatfire_first_tag']);
        this.gameModel.setFiveStarTag(data['fivestar_tag']);
        this.gameModel.setFiveStarTimes(data['fivestar_end_time']);
        this.gameModel.setCarnivalTag(data['carnival_tag']);
        this.gameModel.setCarnivalTimes(data['carnival_end_time']);
        this.gameModel.setCardCarnivalTag(data['card_carnival_tag']);
        this.gameModel.setCardCarnivalTimes(data['card_carnival_end_time']);
        const saleBubbleTime: activityItemData = this.activityModel.getActivityDataMap(
            ActivityType.GiftBubble,
        ) as activityItemData;
        if (saleBubbleTime) {
            this.gameModel.setSaleBubbleEndTime(saleBubbleTime['end_time']);
            this.gameModel.setSaleBubbleStartTime(saleBubbleTime['start_time']);
        }

        const airtTag = data['air_tag'] + 1;
        this.gameModel.setAirTag(airtTag);
        this.gameModel.setAirNum(data['air_drop']);
        if (airtTag <= this.gameModel.TbAirList.length) {
            const tagNum = this.gameModel.TbAir.get(airtTag)?.point;
            const num = this.gameModel.airNum;
            if (tagNum && num >= tagNum) {
                this.emitUI(UIEventName.UIGame_rewardAirDrop);
            }
        }
    }

    protected refreshActivityEnterInfo() {
        this.setSaleBubble();
        this.setAir();
        this.setAirTime();
        this.setFeedBack();
        this.setFire();
        this.setFireTime();
        this.setFiveStar();
        this.setFiveStarTime();
        this.setCarnival();
        this.setCarnivalTime();
        this.setCardCarnival();
        this.setCardCarnivalTime();
    }

    rewardAirDrop() {
        if (this.boardLockKeys.has(ActivityWork.BoardLockKeyAirdrop)) {
            return;
        }

        const board = this.gameModel.getBoard();
        const findItem = GameUtil.findNearestEmpty({
            startX: 0,
            startY: 0,
            board,
            num: 63,
            skipEmptyPos: (x, y, board) => this.isAutoGeneratorReservedEmptyPos({ x, y, board }),
        });
        let dest: number[] = [];
        if (findItem) {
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
        }
        this.lockBoard(ActivityWork.BoardLockKeyAirdrop);
        this.gameModel?.netAirdrop(dest.toString());
    }

    // 设置空投时间回调
    setAir() {
        const airTime = this.gameModel.airTime;
        const airtTag = this.gameModel.airTag;
        if (airTime && airtTag <= this.gameModel.TbAirList.length) {
            if (this.getAirRemainingTime(airTime) <= 0) {
                this.closeExpiredAir();
                return;
            }
            const num = this.gameModel.airNum;
            const tagNum = this.gameModel.TbAir.get(airtTag)?.point || 1;
            const previousPoint = this.gameModel.TbAir.get(airtTag - 1)?.point || 0;
            this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Air'), true);
            this.updateAirEntryIcon(airtTag);
            this.playAirEntryEffect();
            // this.setRedJumpAnimation("orderScroll/view/content/Air/tip", true);
            this.getChildByUrl('orderScroll/view/content/Air/NumBg/num').getComponent(cc.Label).string =
                `${num - previousPoint}/${tagNum - previousPoint}`;
            this.getChildByUrl('orderScroll/view/content/Air/rk_jdt_on').getComponent(cc.Sprite).fillRange =
                (num - previousPoint) / (tagNum - previousPoint);
        } else {
            this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Air'), false);
            this.clearAirEntryEffect();
            this.setRedJumpAnimation('orderScroll/view/content/Air/tip', false);
        }
    }

    private updateAirEntryIcon(airTag: number) {
        const iconIndex = Math.max(1, Math.min(3, 4 - Math.max(1, airTag)));
        for (let i = 1; i <= 3; i++) {
            const iconNode = this.getChildByUrl(`orderScroll/view/content/Air/bj_icon_b${i}`);
            if (iconNode && cc.isValid(iconNode)) {
                iconNode.active = i === iconIndex;
            }
        }
    }

    private playAirEntryEffect() {
        if (this.airEntryEffectNode && cc.isValid(this.airEntryEffectNode) && this.airEntryEffectNode.active) {
            return;
        }
        if (this.airEntryEffectLoading) {
            return;
        }
        const effectRoot = this.getChildByUrl('orderScroll/view/content/Air/effect');
        const airNode = this.getChildByUrl('orderScroll/view/content/Air');
        if (
            !effectRoot ||
            !cc.isValid(effectRoot) ||
            !airNode ||
            !cc.isValid(airNode) ||
            !this.getOrderContentEntryActive(airNode)
        ) {
            return;
        }
        this.airEntryEffectLoading = true;
        const token = ++this.airEntryEffectToken;
        const canAttach = () =>
            token === this.airEntryEffectToken &&
            cc.isValid(this.node, true) &&
            cc.isValid(effectRoot, true) &&
            cc.isValid(airNode, true) &&
            this.getOrderContentEntryActive(airNode);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: this.airEntryEffectPath,
            restart: false,
            canAttach,
            retainInAllModes: true,
        }).then(effectNode => {
            if (token === this.airEntryEffectToken) {
                this.airEntryEffectLoading = false;
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            effectRoot.active = true;
            this.airEntryEffectNode = effectNode;
        });
    }

    private clearAirEntryEffect() {
        this.airEntryEffectToken++;
        this.airEntryEffectLoading = false;
        GameBoardEffect.putPooledPrefabEffect(this.airEntryEffectNode);
        this.airEntryEffectNode = undefined;
        GameBoardEffect.stopPooledPrefabEffect(
            this.getChildByUrl('orderScroll/view/content/Air/effect'),
            this.airEntryEffectPath,
        );
    }

    private getAirRemainingTime(airTime: number) {
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        return airTime - currentTime;
    }

    private closeExpiredAir() {
        const airTimerId = this.gameModel.playerManager.getItemTimerId(Items.Air);
        this.gameModel.playerManager.clearIdTimestamp([airTimerId]);
        this.gameModel.setAirNum(0);
        this.gameModel.setAirTime(0);
        localStorage.setItem('airNum', '0');
        this.emitUI(UIEventName.UIGame_closeAir);
        this.showAirFinishExpiredIfNeeded();
    }

    // 设置空投时间回调
    setAirTime() {
        const airTime = this.gameModel.airTime;
        const airtTag = this.gameModel.airTag;
        if (airTime && airtTag <= this.gameModel.TbAirList.length) {
            const nowTime = this.getAirRemainingTime(airTime);
            if (nowTime <= 0) {
                this.closeExpiredAir();
                return;
            }
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: airTime, id: this.gameModel.playerManager.getItemTimerId(Items.Air) }],
                UIEventName.UIGame_airTime,
            );
            this.getChildByUrl('orderScroll/view/content/Air/NumBg/time').getComponent(cc.Label).string =
                util.formatTimeZ(nowTime, false);
        }
    }

    //空投倒计时回调
    _airTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const airTimerId = this.gameModel.playerManager.getItemTimerId(Items.Air);
        timestampIds.slice().forEach((element: string) => {
            if (element === airTimerId) {
                const time = Math.ceil(data.remaining);

                if (time <= 0) {
                    this.closeExpiredAir();
                    return;
                }
                this.getChildByUrl('orderScroll/view/content/Air/NumBg/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
            }
        });
    }

    closeAir() {
        this.setOrderContentEntryActive(this.getChildByUrl('orderScroll/view/content/Air'), false);
        this.clearAirEntryEffect();
        this.setRedJumpAnimation('orderScroll/view/content/Air/tip', false);
    }

    private setRedJumpAnimation(path: string, active: boolean) {
        const redTip = this.getChildByUrl(path);
        if (!redTip || !cc.isValid(redTip)) {
            return;
        }

        redTip.active = active;
        if (active) {
            UIUtil.playRedJumpAnimation(redTip, 1);
        } else {
            UIUtil.stopRedJumpAnimation(redTip);
        }
    }

    // 设置空投奖励回调
    protected _onAirdropFailed(_response?: ErrorResponse) {
        this.unlockAirdropOrderScroll();
        this.unlockBoard(ActivityWork.BoardLockKeyAirdrop);
    }

    _setAirdrop(data: enterResponse) {
        const rewardStage = this.getAirdropRewardStage(data);
        const shouldShowAirFinishAfterReward =
            this.getAirdropStageCount() > 0 && rewardStage >= this.getAirdropStageCount();
        const airdropRewardWorldPos = this.getAirdropRewardWorldPosition();
        const airdropShowBagRewards = this.getAirdropShowBagRewards(data);
        if (data['air_tag'] !== null) {
            this.gameModel.setAirTag(data['air_tag'] + 1);
        }
        if (data['air_drop'] !== null) {
            this.gameModel.setAirNum(data['air_drop']);
        }

        if (data['good_feedback'] != null) {
            this.gameModel.setGood_feedback(data['good_feedback']);
        }
        let needRefreshOrder = false;
        if (data['menus']) {
            this.gameModel.setOrderData(data['menus']);
            needRefreshOrder = true;
        }
        if (typeof data['bag_count'] === 'number' && typeof data['bag_id'] === 'number') {
            this.gameModel.setBagNum(data['bag_count']);
            this.gameModel.setBagId(data['bag_id']);
            this.setBag();
        }
        this.emitUI(UIEventName.UIGame_setAir);
        this.emitUI(UIEventName.UIGame_setAirTime);
        const rewardEntries = this.getShowMapCreateEntries(data['show_maps']);
        let airdropFinished = false;
        let airdropBirdRuntime: AirdropBirdEffectRuntime | undefined;
        let rewardFlyFinished = false;
        let birdLeaveFinished = false;
        let birdLeaveStarted = false;
        let fallbackFinishAirdropReward = () => {};
        const finishAirdropReward = () => {
            if (airdropFinished) {
                return;
            }
            airdropFinished = true;
            this.unschedule(fallbackFinishAirdropReward);
            this.unlockAirdropOrderScroll();
            this.cleanupAirdropBirdEffect(airdropBirdRuntime, true, !birdLeaveFinished);
            airdropBirdRuntime = undefined;
            if (!cc.isValid(this.node)) {
                return;
            }
            if (needRefreshOrder) {
                this.loadOrder();
            }
            this.unlockBoard(ActivityWork.BoardLockKeyAirdrop);
            if (shouldShowAirFinishAfterReward) {
                this.showAirFinishRewardIfNeeded();
            }
        };
        const tryFinishAirdropReward = () => {
            if (!rewardFlyFinished || !birdLeaveFinished) {
                return;
            }
            finishAirdropReward();
        };
        const finishRewardFly = () => {
            rewardFlyFinished = true;
            tryFinishAirdropReward();
        };
        const finishBirdLeave = () => {
            birdLeaveFinished = true;
            this.hideAirdropBirdMask(airdropBirdRuntime?.maskNode);
            this.unlockAirdropOrderScroll();
            tryFinishAirdropReward();
        };
        const startBirdLeave = () => {
            if (birdLeaveStarted || airdropFinished || !cc.isValid(this.node)) {
                return;
            }
            birdLeaveStarted = true;
            if (
                airdropBirdRuntime?.effectNode &&
                cc.isValid(airdropBirdRuntime.effectNode) &&
                !GameBoardEffect.isPrefabEffectDisabled()
            ) {
                SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
            }
            this.clearAirdropLuckyGiftEffect();
            playRewardFly();
            this.playAirdropBirdLeave(airdropBirdRuntime, finishBirdLeave);
        };
        const getRewardFlySourceWorldPos = () => {
            return this.getAirdropBirdEffectWorldPosition(airdropBirdRuntime) || airdropRewardWorldPos;
        };
        const getRewardFlySourceNode = () => {
            return this.getAirdropBirdRewardSourceNode(airdropBirdRuntime);
        };
        fallbackFinishAirdropReward = finishAirdropReward;
        this.scheduleOnce(
            fallbackFinishAirdropReward,
            Math.max(4, rewardEntries.length * 1.1 + airdropShowBagRewards.length * 0.35 + 3.2),
        );
        this.syncBoardMapsFromResponse(data['maps'], data['show_maps']);
        const playRewardFly = () => {
            if (airdropFinished || !cc.isValid(this.node)) {
                finishAirdropReward();
                return;
            }
            if (rewardEntries.length > 0) {
                needRefreshOrder = true;
            }
            this.playAirdropRewardsSequentially({
                entries: rewardEntries,
                showBagRewards: airdropShowBagRewards,
                stage: rewardStage,
                dynamicSourceNode: getRewardFlySourceNode(),
                sourceWorldPos: getRewardFlySourceWorldPos(),
                onFinished: finishRewardFly,
            });
        };
        if (rewardEntries.length > 0 || airdropShowBagRewards.length > 0) {
            this.lockAirdropOrderScroll();
            this.playAirdropBirdEnter(rewardStage, airdropRewardWorldPos, runtime => {
                airdropBirdRuntime = runtime;
                startBirdLeave();
            });
            return;
        }
        finishAirdropReward();
    }

    setFiveStar() {
        const fiveTime = this.gameModel.fiveStarTimes;
        const fiveTag = this.gameModel.fiveStarTag;
        if (fiveTag === 0 && fiveTime > 0) {
            this.emitUI(UIControllerName.UIFiveStarDetail);
        }
    }

    setFiveStarTime() {
        const fiveTime = this.gameModel.fiveStarTimes;
        if (fiveTime && fiveTime > 0) {
            const diffTime = this.gameModel.playerManager.getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            const nowTime = fiveTime - currentTime;
            this.getChildByUrl('topRight/fire/time').getComponent(cc.Label).string = util.formatTime(nowTime, true);
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: fiveTime, id: this.gameModel.playerManager.getItemTimerId(Items.FiveStar) }],
                UIEventName.UIGame_fiveTime,
            );
        }
    }

    setCarnival() {
        const remainingTime = this.getCarnivalRemainingTime();
        const carnivalTag = this.gameModel.carnivalTag;
        this.refreshCarnivalEntry(remainingTime);
        if (carnivalTag === 0 && remainingTime > 0) {
            this.emitUI(UIControllerName.UICarnivalGame);
        }
    }

    setCardCarnival() {
        const remainingTime = this.getCardCarnivalRemainingTime();
        const cardCarnivalTag = this.gameModel.cardCarnivalTag;
        this.refreshCardCarnivalEntry(remainingTime);
        if (cardCarnivalTag === 0 && remainingTime > 0) {
            this.emitUI(UIControllerName.UIWalletFrenzyGame);
        }
    }

    setCarnivalTime() {
        const carnivalTime = this.gameModel.carnivalTimes;
        const remainingTime = this.getCarnivalRemainingTime();
        const carnivalTimerId = this.gameModel.playerManager.getItemTimerId(Items.Carnival);
        this.refreshCarnivalEntry(remainingTime);
        if (carnivalTime && remainingTime > 0) {
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: carnivalTime, id: this.gameModel.playerManager.getItemTimerId(Items.Carnival) }],
                UIEventName.UIGame_carnivalTime,
            );
        } else {
            this.gameModel.playerManager.clearIdTimestamp([carnivalTimerId]);
            this.gameModel.setCarnivalTimes(0);
        }
    }

    setCardCarnivalTime() {
        const cardCarnivalTime = this.gameModel.cardCarnivalTimes;
        const remainingTime = this.getCardCarnivalRemainingTime();
        const cardCarnivalTimerId = this.gameModel.playerManager.getItemTimerId(Items.CardCarnival);
        this.refreshCardCarnivalEntry(remainingTime);
        if (cardCarnivalTime && remainingTime > 0) {
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: cardCarnivalTime, id: cardCarnivalTimerId }],
                UIEventName.UIGame_cardCarnivalTime,
            );
        } else {
            this.gameModel.playerManager.clearIdTimestamp([cardCarnivalTimerId]);
            this.gameModel.setCardCarnivalTimes(0);
        }
    }

    // 能量狂欢顶部入口倒计时
    private getCarnivalRemainingTime() {
        const carnivalTime = Number(this.gameModel.carnivalTimes);
        if (isNaN(carnivalTime) || carnivalTime <= 0) {
            return 0;
        }
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        return Math.max(0, carnivalTime - currentTime);
    }

    private getCardCarnivalRemainingTime() {
        const cardCarnivalTime = Number(this.gameModel.cardCarnivalTimes);
        if (isNaN(cardCarnivalTime) || cardCarnivalTime <= 0) {
            return 0;
        }
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        return Math.max(0, cardCarnivalTime - currentTime);
    }

    private refreshCarnivalEntry(remainingTime: number) {
        const carnivalNode = this.getChildByUrl('topRight/carnival');
        if (!carnivalNode || !cc.isValid(carnivalNode)) {
            return;
        }
        const active = remainingTime > 0;
        carnivalNode.active = active;
        if (!active) {
            this.clearCarnivalEntryEffect();
            return;
        }
        this.playCarnivalEntryEffect();
        const timeNode = this.getChildByUrl('topRight/carnival/time');
        const timeLabel = timeNode?.getComponent(cc.Label);
        if (timeLabel) {
            timeLabel.string = util.formatTime(Math.ceil(remainingTime), false);
        }
    }

    private refreshCardCarnivalEntry(remainingTime: number) {
        const cardNode = this.getChildByUrl('topRight/WalletFrenzy');
        if (!cardNode || !cc.isValid(cardNode)) {
            return;
        }
        const active = remainingTime > 0;
        cardNode.active = active;
        if (!active) {
            this.clearCardEntryEffect();
            return;
        }
        this.playCardEntryEffect();
        const timeNode = this.getChildByUrl('topRight/WalletFrenzy/time');
        const timeLabel = timeNode?.getComponent(cc.Label);
        if (timeLabel) {
            timeLabel.string = util.formatTime(Math.ceil(remainingTime), false);
        }
    }
    private playCarnivalEntryEffect() {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            return;
        }
        if (
            this.carnivalEntryEffectNode &&
            cc.isValid(this.carnivalEntryEffectNode) &&
            this.carnivalEntryEffectNode.active
        ) {
            return;
        }
        if (this.carnivalEntryEffectLoading) {
            return;
        }
        const effectRoot = this.getChildByUrl('topRight/carnival/effect');
        const carnivalNode = this.getChildByUrl('topRight/carnival');
        if (
            !effectRoot ||
            !cc.isValid(effectRoot) ||
            !carnivalNode ||
            !cc.isValid(carnivalNode) ||
            !carnivalNode.active
        ) {
            return;
        }
        this.carnivalEntryEffectLoading = true;
        const token = ++this.carnivalEntryEffectToken;
        const canAttach = () =>
            !GameBoardEffect.isPrefabEffectDisabled() &&
            token === this.carnivalEntryEffectToken &&
            cc.isValid(this.node) &&
            cc.isValid(effectRoot) &&
            cc.isValid(carnivalNode) &&
            carnivalNode.active;
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: this.carnivalEntryEffectPath,
            restart: false,
            canAttach,
        }).then(effectNode => {
            if (token === this.carnivalEntryEffectToken) {
                this.carnivalEntryEffectLoading = false;
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.carnivalEntryEffectNode = effectNode;
        });
    }

    private clearCarnivalEntryEffect() {
        this.carnivalEntryEffectToken++;
        this.carnivalEntryEffectLoading = false;
        GameBoardEffect.putPooledPrefabEffect(this.carnivalEntryEffectNode);
        this.carnivalEntryEffectNode = undefined;
        GameBoardEffect.stopPooledPrefabEffect(
            this.getChildByUrl('topRight/carnival/effect'),
            this.carnivalEntryEffectPath,
        );
    }

    private playCardEntryEffect() {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            return;
        }
        if (this.cardEntryEffectNode && cc.isValid(this.cardEntryEffectNode) && this.cardEntryEffectNode.active) {
            return;
        }
        if (this.cardEntryEffectLoading) {
            return;
        }
        const effectRoot = this.getChildByUrl('topRight/WalletFrenzy/effect');
        const cardNode = this.getChildByUrl('topRight/WalletFrenzy');
        if (!effectRoot || !cc.isValid(effectRoot) || !cardNode || !cc.isValid(cardNode) || !cardNode.active) {
            return;
        }
        this.cardEntryEffectLoading = true;
        const token = ++this.cardEntryEffectToken;
        const canAttach = () =>
            !GameBoardEffect.isPrefabEffectDisabled() &&
            token === this.cardEntryEffectToken &&
            cc.isValid(this.node) &&
            cc.isValid(effectRoot) &&
            cc.isValid(cardNode) &&
            cardNode.active;
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: this.carnivalEntryEffectPath,
            restart: false,
            canAttach,
        }).then(effectNode => {
            if (token === this.cardEntryEffectToken) {
                this.cardEntryEffectLoading = false;
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.cardEntryEffectNode = effectNode;
        });
    }

    private clearCardEntryEffect() {
        this.cardEntryEffectToken++;
        this.cardEntryEffectLoading = false;
        GameBoardEffect.putPooledPrefabEffect(this.cardEntryEffectNode);
        this.cardEntryEffectNode = undefined;
        GameBoardEffect.stopPooledPrefabEffect(
            this.getChildByUrl('topRight/WalletFrenzy/effect'),
            this.carnivalEntryEffectPath,
        );
    }

    protected _carnivalTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        const carnivalTimerId = this.gameModel.playerManager.getItemTimerId(Items.Carnival);
        const time = Math.max(0, Math.ceil(data.remaining));
        if (!timestampIds) {
            this.refreshCarnivalEntry(time);
            return;
        }
        timestampIds.slice().forEach((element: string) => {
            if (element === carnivalTimerId) {
                this.refreshCarnivalEntry(time);
                if (time === 0) {
                    this.scheduleOnce(() => {
                        this.gameModel.playerManager.clearIdTimestamp([carnivalTimerId]);
                        this.gameModel.setCarnivalTimes(0);
                        void this.orderShow();
                    }, 0);
                }
            }
        });
    }
    protected _cardCarnivalTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        const CardCarnivalTimerId = this.gameModel.playerManager.getItemTimerId(Items.CardCarnival);
        const time = Math.max(0, Math.ceil(data.remaining));
        if (!timestampIds) {
            this.refreshCardCarnivalEntry(time);
            return;
        }
        timestampIds.slice().forEach((element: string) => {
            if (element === CardCarnivalTimerId) {
                this.refreshCardCarnivalEntry(time);
                if (time === 0) {
                    this.scheduleOnce(() => {
                        this.gameModel.playerManager.clearIdTimestamp([CardCarnivalTimerId]);
                        this.gameModel.setCardCarnivalTimes(0);
                        this.orderShow();
                    }, 0);
                }
            }
        });
    }

    //浣熊 五星卡订单倒计时回调
    _fiveTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const fiveStarTimerId = this.gameModel.playerManager.getItemTimerId(Items.FiveStar);
        timestampIds.slice().forEach((element: string) => {
            if (element === fiveStarTimerId) {
                const time = Math.ceil(data.remaining);
                if (this.gameModel.fiveStarNode && cc.isValid(this.gameModel.fiveStarNode)) {
                    this.gameModel.fiveStarNode.getComponent(cc.Label).string = util.formatTime(time, true);
                }

                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([
                        this.gameModel.playerManager.getItemTimerId(Items.FiveStar),
                    ]);
                    this.gameModel.setFiveStarTag(0);
                    this.gameModel.setFiveStarTimes(0);
                    this.gameModel.fiveStarNode = undefined;
                    this.loadOrder();
                    this.gameModel.netEnterInfo();
                }
            }
        });
    }

    private playFeedbackEffect(isMax: boolean) {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            return;
        }
        const effectRootPath = isMax ? 'topRight/feed/feedbackMax/effect' : 'topRight/feed/feedback/effect';
        const feedbackPath = isMax ? 'topRight/feed/feedbackMax' : 'topRight/feed/feedback';
        const effectPath = isMax ? this.feedbackMaxEffectPath : this.feedbackEffectPath;
        const currentNode = isMax ? this.feedbackMaxEffectNode : this.feedbackEffectNode;
        const loading = isMax ? this.feedbackMaxEffectLoading : this.feedbackEffectLoading;
        if (currentNode && cc.isValid(currentNode) && currentNode.active) {
            return;
        }
        if (loading) {
            return;
        }
        const effectRoot = this.getChildByUrl(effectRootPath);
        const feedbackNode = this.getChildByUrl(feedbackPath);
        if (
            !effectRoot ||
            !cc.isValid(effectRoot) ||
            !feedbackNode ||
            !cc.isValid(feedbackNode) ||
            !feedbackNode.active
        ) {
            return;
        }

        if (isMax) {
            this.feedbackMaxEffectLoading = true;
        } else {
            this.feedbackEffectLoading = true;
        }
        const token = isMax ? ++this.feedbackMaxEffectToken : ++this.feedbackEffectToken;
        const canAttach = () => {
            const currentToken = isMax ? this.feedbackMaxEffectToken : this.feedbackEffectToken;
            return (
                !GameBoardEffect.isPrefabEffectDisabled() &&
                token === currentToken &&
                cc.isValid(this.node) &&
                cc.isValid(effectRoot) &&
                cc.isValid(feedbackNode) &&
                feedbackNode.active
            );
        };
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: effectPath,
            restart: false,
            canAttach,
        }).then(effectNode => {
            const currentToken = isMax ? this.feedbackMaxEffectToken : this.feedbackEffectToken;
            if (token === currentToken) {
                if (isMax) {
                    this.feedbackMaxEffectLoading = false;
                } else {
                    this.feedbackEffectLoading = false;
                }
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            if (isMax) {
                this.feedbackMaxEffectNode = effectNode;
            } else {
                this.feedbackEffectNode = effectNode;
            }
        });
    }

    private clearFeedbackEffect() {
        this.feedbackEffectToken++;
        this.feedbackEffectLoading = false;
        GameBoardEffect.putPooledPrefabEffect(this.feedbackEffectNode);
        this.feedbackEffectNode = undefined;
        GameBoardEffect.stopPooledPrefabEffect(
            this.getChildByUrl('topRight/feed/feedback/effect'),
            this.feedbackEffectPath,
        );
    }

    private clearFeedbackMaxEffect() {
        this.feedbackMaxEffectToken++;
        this.feedbackMaxEffectLoading = false;
        GameBoardEffect.putPooledPrefabEffect(this.feedbackMaxEffectNode);
        this.feedbackMaxEffectNode = undefined;
        GameBoardEffect.stopPooledPrefabEffect(
            this.getChildByUrl('topRight/feed/feedbackMax/effect'),
            this.feedbackMaxEffectPath,
        );
    }

    private clearFeedbackEffects() {
        this.clearFeedbackEffect();
        this.clearFeedbackMaxEffect();
    }

    setFeedBack() {
        const maxNum = this.gameModel.maxfeedback;
        const curNum = Math.min(this.gameModel.good_feedback, maxNum);
        const feedbackMaxNode = this.getChildByUrl('topRight/feed/feedbackMax');
        const feedbackNode = this.getChildByUrl('topRight/feed/feedback');
        const feedNumNode = this.getChildByUrl('topRight/feed/feedNum');
        if (maxNum === 0) {
            feedbackMaxNode.active = false;
            feedbackNode.active = false;
            feedNumNode.active = false;
            this.clearFeedbackEffects();
            return;
        }

        feedNumNode.active = true;
        feedNumNode.getComponent(cc.Label).string = `${curNum}/${maxNum}`;
        if (curNum > 0 && curNum >= maxNum) {
            feedbackMaxNode.active = true;
            feedbackNode.active = false;
            this.clearFeedbackEffect();
            this.playFeedbackEffect(true);
            this.emitUI(UIControllerName.UIGameGuide, { id: 2, guideTable: UIGameGuideTable.TBGuideTrigger });
            const tipMaxNode = this.getChildByUrl('topRight/feed/feedbackMax/tipMax');
            tipMaxNode.active = true;
            UITapDismiss.bind(
                tipMaxNode,
                () => {
                    tipMaxNode.active = false;
                },
                true,
            );
            this.getChildByUrl('topRight/feed/feedback/tipHalf').active = false;
            this.getChildByUrl('topRight/feed/feedback/tip').active = false;
            this.scheduleOnce(() => {
                this.getChildByUrl('topRight/feed/feedbackMax/tipMax').active = false;
            }, 3);
        } else {
            feedbackMaxNode.active = false;
            feedbackNode.active = true;
            this.clearFeedbackMaxEffect();
            this.playFeedbackEffect(false);
            this.getChildByUrl('topRight/feed/feedbackMax/tipMax').active = false;
            this.getChildByUrl('topRight/feed/feedback/74').getComponent(cc.Sprite).fillRange = -curNum / maxNum;
            if (curNum / maxNum >= 0.5 && curNum / maxNum < 0.8) {
                const tipHalfNode = this.getChildByUrl('topRight/feed/feedback/tipHalf');
                tipHalfNode.active = true;
                UITapDismiss.bind(
                    tipHalfNode,
                    () => {
                        tipHalfNode.active = false;
                    },
                    true,
                );
                this.scheduleOnce(() => {
                    this.getChildByUrl('topRight/feed/feedback/tipHalf').active = false;
                }, 3);
            }
            if (curNum / maxNum >= 0.8) {
                const tipNode = this.getChildByUrl('topRight/feed/feedback/tip');
                tipNode.active = true;
                UITapDismiss.bind(
                    tipNode,
                    () => {
                        tipNode.active = false;
                    },
                    true,
                );
                this.scheduleOnce(() => {
                    this.getChildByUrl('topRight/feed/feedback/tip').active = false;
                }, 3);
            }
        }
    }

    setFire(deferDetailUntilOrderAnimation = false) {
        const curNum = this.gameModel.heatfireCount;
        const fireTime = this.gameModel.heatfireTimes;
        const myLevel = this.gameModel.playerManager.level;
        const fireTag = this.gameModel.heatfireTag;
        const fireNode = this.getChildByUrl('topRight/fire');

        const tbDelivery = this.gameModel.TbLevel.get(myLevel)?.delivery || [];
        const tagNum = tbDelivery[fireTag]?.id;
        const maxNum = tbDelivery[2]?.id || 0;
        if (curNum === 0) {
            localStorage.setItem('fireNum', '0');
        }
        if (!maxNum || maxNum === 0 || fireTime === 0) {
            this.stopFireEntryIconAnim();
            fireNode.active = false;
            this.clearFireEntryEffect();
            return;
        }
        fireNode.active = true;
        this.refreshFireEntryState({ fireNode, curNum, fireTag, tbDelivery });
        this.refreshFireEntryEffect(fireNode);
        const shouldDeferDetail = deferDetailUntilOrderAnimation || !!this.pendingOrderFireDetailMode;
        if (this.gameModel.heatfireFirstTag === 0 && !this.heatfireFirstDetailShown) {
            this.heatfireFirstDetailShown = true;
            if (shouldDeferDetail) {
                this.pendingOrderFireDetailMode = 'first';
                return;
            }
            this.showFireDetail('first');
            return;
        }
        if (tagNum && curNum >= tagNum) {
            if (shouldDeferDetail) {
                if (!this.pendingOrderFireDetailMode) {
                    this.pendingOrderFireDetailMode = 'stage';
                }
                return;
            }
            this.showFireDetail('stage');
        }
    }

    private showFireDetail(mode: 'first' | 'stage') {
        if (mode === 'first') {
            this.emitUI(UIControllerName.UIFireDetail, { forceShowBg: true, skipCloseEffect: true });
            return;
        }
        if (!this.beginFireStageRewardRefresh()) {
            return;
        }
        this.emitUI(UIControllerName.UIFireDetail, { deferCloseForStageEffect: true });
    }

    private beginFireStageRewardRefresh() {
        if (this.fireStageRewardRefreshState) {
            return false;
        }
        const stage = Math.min(Math.max(Math.floor(Number(this.gameModel.heatfireTag || 0)) + 1, 1), 3);
        this.fireStageRewardRefreshState = {
            stage,
            detailCloseRequested: false,
            rewardDataReady: false,
            orderRefreshPending: false,
            skipEffect: false,
            playing: false,
        };
        this.hideFireStageRewardNodes();
        return true;
    }

    protected notifyFireStageOrderRefreshRequested() {
        const state = this.fireStageRewardRefreshState;
        if (state && !state.playing) {
            state.orderRefreshPending = true;
        }
    }

    private onFireStageDetailCloseRequested(data?: { detailNode?: cc.Node }) {
        const state = this.fireStageRewardRefreshState;
        if (!state) {
            return;
        }
        state.detailCloseRequested = true;
        state.detailNode = data?.detailNode;
        this.tryPlayFireStageRewardRefresh();
    }

    protected prepareFireStageRewardNodeRefresh(data?: { failed?: boolean; stage?: number }) {
        const state = this.fireStageRewardRefreshState;
        if (!state) {
            return;
        }
        const stage = Math.min(Math.max(Math.floor(Number(data?.stage ?? this.gameModel.heatfireTag ?? 0)), 0), 3);
        if (data?.failed || stage < state.stage) {
            state.rewardDataReady = true;
            state.skipEffect = true;
            this.tryPlayFireStageRewardRefresh();
            return;
        }
        state.stage = stage;
        state.rewardDataReady = true;
    }

    protected completeFireStageRewardNodeRefresh() {
        if (!this.fireStageRewardRefreshState) {
            return;
        }
        this.hideFireStageRewardNodes();
        this.tryPlayFireStageRewardRefresh();
    }

    protected notifyFireStageOrderRenderReady() {
        const state = this.fireStageRewardRefreshState;
        if (!state) {
            return;
        }
        state.orderRefreshPending = false;
        this.hideFireStageRewardNodes();
        this.tryPlayFireStageRewardRefresh();
    }

    private getFireStageRewardNodes() {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return [] as cc.Node[];
        }
        return content.children
            .map(orderNode => {
                const orderGuid = Number((orderNode as ActivityOrderNode).__orderGuid || 0);
                const orderData = this.gameModel.orderData.find(order => Number(order['guid']) === orderGuid);
                if (!Array.isArray(orderData?.['chess_reward']) || orderData['chess_reward'].length <= 0) {
                    return undefined;
                }
                const rewardFire = orderNode.getChildByName('rewardNode')?.getChildByName('rewardFire');
                return rewardFire;
            })
            .filter(rewardFire => !!rewardFire && cc.isValid(rewardFire)) as cc.Node[];
    }

    private hideFireStageRewardNodes() {
        const content = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!content || !cc.isValid(content)) {
            return;
        }
        content.children.forEach(orderNode => {
            const rewardFire = orderNode.getChildByName('rewardNode')?.getChildByName('rewardFire');
            if (rewardFire && cc.isValid(rewardFire)) {
                rewardFire.active = false;
            }
        });
    }

    private revealFireStageRewardNode(rewardFire: cc.Node) {
        if (!rewardFire || !cc.isValid(rewardFire)) {
            return;
        }
        const orderNode = rewardFire.parent?.parent;
        const orderGuid = Number((orderNode as ActivityOrderNode | undefined)?.__orderGuid || 0);
        const orderData = this.gameModel.orderData.find(order => Number(order['guid']) === orderGuid);
        const chessReward = orderData?.['chess_reward'];
        rewardFire.active = true;
        if (orderNode && cc.isValid(orderNode) && Array.isArray(chessReward) && chessReward.length > 0) {
            this.bindFireRewardNode(orderNode, chessReward, orderGuid);
            return;
        }

        this.updateHeatfireIcon(rewardFire);
    }

    private finishFireStageRewardRefresh(state: FireStageRewardRefreshState) {
        if (this.fireStageRewardRefreshState !== state) {
            return;
        }
        this.fireStageRewardRefreshState = undefined;
        this.getFireStageRewardNodes().forEach(rewardFire => this.revealFireStageRewardNode(rewardFire));
        this.emitUI(UIEventName.UIGame_fireStageRewardRefreshFinished, { detailNode: state.detailNode });
    }

    private tryPlayFireStageRewardRefresh() {
        const state = this.fireStageRewardRefreshState;
        if (
            !state ||
            state.playing ||
            !state.detailCloseRequested ||
            !state.rewardDataReady ||
            state.orderRefreshPending ||
            !cc.isValid(this.node)
        ) {
            return;
        }

        const effectParent = state.detailNode;
        if (state.skipEffect || !effectParent || !cc.isValid(effectParent)) {
            this.finishFireStageRewardRefresh(state);
            return;
        }

        const targets = this.getFireStageRewardNodes();
        if (targets.length <= 0) {
            this.finishFireStageRewardRefresh(state);
            return;
        }

        const stageIndex = Math.min(Math.max(state.stage, 1), 3) - 1;
        const flyEffect = [ArtPath['FX_dssg_waimai1'], ArtPath['FX_dssg_waimai2'], ArtPath['FX_dssg_waimai3']][
            stageIndex
        ];
        const mainEffect = [ArtPath['FX_dssg_waimai1da'], ArtPath['FX_dssg_waimai2da'], ArtPath['FX_dssg_waimai3da']][
            stageIndex
        ];
        const followupEffect = [
            ArtPath['FX_dssg_waimai1le'],
            ArtPath['FX_dssg_waimai2le'],
            ArtPath['FX_dssg_waimai3le'],
        ][stageIndex];
        state.playing = true;
        void UIFeedEffectUICtrl.play(effectParent, {
            targets,
            flyEffectPath: flyEffect.path,
            flyEffectClip: flyEffect.clip,
            flyTrailEffectPath: ArtPath['FX_wuzituowei'].path,
            mainEffectPath: mainEffect.path,
            mainEffectClip: mainEffect.clip,
            mainFollowupEffect: followupEffect,
            targetHitEffectPath: ArtPath['FX_dssg_shandiang'].path,
            targetHitEffectClip: ArtPath['FX_dssg_shandiang'].clip,
            maskFromStart: true,
            startPos: cc.v2(0, 0),
            rotateFlyToTarget: false,
            flyBelowMainEffect: true,
            playFlyAnimation: false,
            hideFlyImmediatelyOnArrival: true,
            onTargetArrived: target => {
                if (this.fireStageRewardRefreshState === state) {
                    this.revealFireStageRewardNode(target);
                }
            },
            onFinished: () => this.finishFireStageRewardRefresh(state),
        });
    }

    protected flushPendingOrderFireDetail() {
        const mode = this.pendingOrderFireDetailMode;
        this.pendingOrderFireDetailMode = undefined;
        if (!mode || !cc.isValid(this.node)) {
            return;
        }

        const fireTime = this.gameModel.heatfireTimes;
        const tbDelivery = this.gameModel.TbLevel.get(this.gameModel.playerManager.level)?.delivery || [];
        if (!fireTime || !Number(tbDelivery[2]?.id || 0)) {
            return;
        }
        if (mode === 'first') {
            if (this.gameModel.heatfireFirstTag === 0) {
                this.showFireDetail(mode);
            }
            return;
        }

        const tagNum = Number(tbDelivery[this.gameModel.heatfireTag]?.id || 0);
        if (tagNum > 0 && this.gameModel.heatfireCount >= tagNum) {
            this.showFireDetail(mode);
        }
    }

    protected hasPendingOrderFireDetail(): boolean {
        return !!this.pendingOrderFireDetailMode;
    }

    protected refreshFireNodeIcon() {
        const fireNode = this.getChildByUrl('topRight/fire');
        const myLevel = this.gameModel.playerManager.level;
        const tbDelivery = this.gameModel.TbLevel.get(myLevel)?.delivery || [];
        this.refreshFireEntryState({
            fireNode,
            curNum: this.gameModel.heatfireCount,
            fireTag: this.gameModel.heatfireTag,
            tbDelivery,
        });
        this.refreshFireEntryEffect(fireNode);
    }

    private getFireReachedStage(curNum: number, fireTag: number, tbDelivery: Item[]) {
        const tagNum = Number(tbDelivery[fireTag]?.id || 0);
        return Math.min(3, Math.max(0, fireTag + (tagNum > 0 && curNum >= tagNum ? 1 : 0)));
    }

    private getFireEntryProgress(curNum: number, reachedStage: number, tbDelivery: Item[]) {
        if (reachedStage >= 3) {
            return 1;
        }
        const stageMaxValues = [0, 1, 2].map(index => Number(tbDelivery[index]?.id || 0));
        const stageStart = reachedStage > 0 ? stageMaxValues[reachedStage - 1] : 0;
        const stageMax = stageMaxValues[reachedStage] - stageStart;
        if (stageMax <= 0) {
            return 0;
        }
        const progress = Math.max(0, Math.min((curNum - stageStart) / stageMax, 1));
        return -progress;
    }

    private refreshFireEntryState(options: RefreshFireEntryStateOptions) {
        const { fireNode, curNum, fireTag, tbDelivery } = options;
        if (!fireNode || !cc.isValid(fireNode)) {
            return;
        }
        const reachedStage = this.getFireReachedStage(curNum, fireTag, tbDelivery);
        const iconIndex = Math.min(3, Math.max(1, reachedStage));
        const iconNode = fireNode.getChildByName(`icon${iconIndex}`);
        this.updateHeatfireIcon(fireNode, iconNode);
        this.refreshFireEntryIconAnim(
            iconNode,
            fireNode.active && this.gameModel.heatfireTimes > 0 && reachedStage > 0,
        );

        const progressNode = fireNode.getChildByName('74');
        const progressSprite = progressNode?.getComponent(cc.Sprite);
        if (progressSprite) {
            progressSprite.fillRange = this.getFireEntryProgress(curNum, reachedStage, tbDelivery);
        }
    }

    private refreshFireEntryIconAnim(iconNode: cc.Node | null, shouldShake: boolean) {
        shouldShake = shouldShake && !GameBoardEffect.isEffectDisabled();
        if (!iconNode || !cc.isValid(iconNode) || !shouldShake) {
            this.stopFireEntryIconAnim();
            return;
        }
        if (this.fireEntryIconAnimState?.node === iconNode) {
            return;
        }

        this.stopFireEntryIconAnim();
        const state = {
            node: iconNode,
            y: iconNode.y,
            angle: iconNode.angle,
            scaleX: iconNode.scaleX,
            scaleY: iconNode.scaleY,
        };
        this.fireEntryIconAnimState = state;
        cc.tween(iconNode)
            .to(
                0.12,
                { y: state.y + 10, angle: state.angle - 10, scaleX: state.scaleX * 1.05, scaleY: state.scaleY * 1.05 },
                { easing: 'sineOut' },
            )
            .to(
                0.12,
                { y: state.y + 10, angle: state.angle + 10, scaleX: state.scaleX * 1.05, scaleY: state.scaleY * 1.05 },
                { easing: 'sineInOut' },
            )
            .to(
                0.12,
                { y: state.y, angle: state.angle, scaleX: state.scaleX, scaleY: state.scaleY },
                { easing: 'sineIn' },
            )
            .delay(0.3)
            .union()
            .repeatForever()
            .start();
    }

    private stopFireEntryIconAnim() {
        const state = this.fireEntryIconAnimState;
        this.fireEntryIconAnimState = undefined;
        if (!state?.node || !cc.isValid(state.node)) {
            return;
        }
        cc.Tween.stopAllByTarget(state.node);
        state.node.y = state.y;
        state.node.angle = state.angle;
        state.node.scaleX = state.scaleX;
        state.node.scaleY = state.scaleY;
    }

    private shouldShowFireEntryEffect(fireNode?: cc.Node | null) {
        return (
            !GameBoardEffect.isPrefabEffectDisabled() &&
            !!fireNode &&
            cc.isValid(fireNode) &&
            fireNode.active &&
            Number(this.gameModel.heatfireTimes || 0) > 0 &&
            Number(this.gameModel.heatfireTag || 0) >= 1
        );
    }

    private refreshFireEntryEffect(fireNode?: cc.Node | null) {
        if (!this.shouldShowFireEntryEffect(fireNode)) {
            this.clearFireEntryEffect();
            return;
        }
        const effectRoot = fireNode?.getChildByName('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        const state = this.fireEntryEffectState;
        if ((state.node && cc.isValid(state.node) && state.node.active) || state.loading) {
            return;
        }

        state.loading = true;
        const token = ++state.token;
        const canAttach = () => {
            return (
                token === state.token &&
                cc.isValid(this.node) &&
                cc.isValid(effectRoot) &&
                this.shouldShowFireEntryEffect(fireNode)
            );
        };
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: this.fireEntryEffectPath,
            restart: false,
            canAttach,
        }).then(effectNode => {
            if (token === state.token) {
                state.loading = false;
            }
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
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            state.node = effectNode;
        });
    }

    private clearFireEntryEffect() {
        const state = this.fireEntryEffectState;
        state.token++;
        state.loading = false;
        GameBoardEffect.putPooledPrefabEffect(state.node);
        state.node = undefined;
        GameBoardEffect.stopPooledPrefabEffect(this.getChildByUrl('topRight/fire/effect'), this.fireEntryEffectPath);
    }

    // 设置火焰时间回调
    setFireTime() {
        const fireTime = this.gameModel.heatfireTimes;
        if (fireTime && fireTime > 0) {
            const diffTime = this.gameModel.playerManager.getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            const nowTime = fireTime - currentTime;
            this.getChildByUrl('topRight/fire/time').getComponent(cc.Label).string = util.formatTimeZ(nowTime, false);
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: fireTime, id: this.gameModel.playerManager.getItemTimerId(Items.Fire) }],
                UIEventName.UIGame_fireTime,
            );
        }
    }

    //火焰订单倒计时回调
    _fireTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const fireTimerId = this.gameModel.playerManager.getItemTimerId(Items.Fire);
        timestampIds.slice().forEach((element: string) => {
            if (element === fireTimerId) {
                const time = Math.ceil(data.remaining);

                this.getChildByUrl('topRight/fire/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([fireTimerId]);

                    this.gameModel.setHeatfireCount(0);
                    this.gameModel.setHeatfireTimes(0);
                    localStorage.setItem('fireNum', '0');
                    this.stopFireEntryIconAnim();
                    this.clearFireEntryEffect();
                    this.emitUI(UIEventName.UIGame_closeFire);
                }
            }
        });
    }

    setSaleBubble() {
        const saleBubbleEndTime = Number(this.gameModel.saleBubbleEndTime);
        const saleBubbleStartTime = Number(this.gameModel.saleBubbleStartTime);
        if (
            isNaN(saleBubbleEndTime) ||
            isNaN(saleBubbleStartTime) ||
            saleBubbleEndTime <= 0 ||
            saleBubbleStartTime <= 0
        ) {
            this.gameModel.setIsSale(false);
            return;
        }
        const diffTime = this.gameModel.playerManager.getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        if (saleBubbleStartTime <= currentTime && currentTime < saleBubbleEndTime) {
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: saleBubbleEndTime, id: this.gameModel.playerManager.getItemTimerId(Items.SaleBubble) }],
                UIEventName.UIGame_setSaleBubbleTime,
            );
            this.gameModel.setIsSale(true);
        }
    }

    _setSaleBubbleTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const saleBubbleTimerId = this.gameModel.playerManager.getItemTimerId(Items.SaleBubble);
        timestampIds.slice().forEach((element: string) => {
            if (element === saleBubbleTimerId) {
                const time = Math.ceil(data.remaining);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([saleBubbleTimerId]);
                    this.gameModel.setIsSale(false);
                    const itemsNode = this.getChildByUrl('Root/Board/items');
                    if (itemsNode && cc.isValid(itemsNode)) {
                        itemsNode.children.forEach((group: cc.Node) => {
                            group.children.forEach((node: cc.Node) => {
                                const itemNode = node.children.find(
                                    v => v.name.includes('itemC') || v.name.includes('ItemC'),
                                );
                                const saleNode = itemNode?.getChildByName('bubble')?.getChildByName('sale');
                                if (saleNode) {
                                    saleNode.active = false;
                                }
                            });
                        });
                    }
                    const oldNumNode = this.getChildByUrl('bottom/btnNode/speed/oldNum');
                    if (oldNumNode) {
                        oldNumNode.active = false;
                    }
                    const currPos = this.gameModel.getCurrGamePos();
                    if (currPos[0] >= 0 && currPos[1] >= 0) {
                        const curItem = this.gameModel.getBoard()[currPos[1]][currPos[0]];
                        const d = {
                            itemId: curItem.item,
                            guid: curItem.guid,
                        };
                        this.setBottomDetail(d);
                    }
                }
            }
        });
    }

    protected onShopBuyToBoardSuccess(data: ShopBuyToBoardSuccessData): void {
        if (!cc.isValid(this.node, true) || this.gameModel.boardRecovering || data.guid === 0) return;
        const maps = this.gameModel.normalizeMapDataList(data.response['maps']);
        const showMaps = this.gameModel.normalizeMapDataList(data.response['show_maps']);
        // 当前协议只有 maps；以后补充 show_maps 时优先使用展示列表。
        const rewards = showMaps.length > 0 ? showMaps : maps;
        if (
            maps.length !== 1 ||
            rewards.length !== 1 ||
            maps[0]['guid'] !== data.guid ||
            rewards[0]['guid'] !== data.guid ||
            !Number.isSafeInteger(maps[0]['gitemid']) ||
            maps[0]['gitemid'] <= 0 ||
            rewards[0]['gitemid'] !== maps[0]['gitemid'] ||
            rewards[0]['id'] !== maps[0]['id'] ||
            !this.gameModel.TbItem.has(maps[0]['id'])
        ) {
            throw new Error('购买棋子回包的落盘数据异常');
        }
        const entries = this.getShowMapCreateEntries(rewards);
        if (entries.length !== 1 || !this.gameModel.getBoard()[entries[0].y]?.[entries[0].x]) {
            throw new Error('购买棋子的目标格子不存在');
        }
        this.syncBoardMapsFromResponse(maps, showMaps);
        this.playShowMapCreateEntriesSequentially({
            entries,
            sourceWorldPos: cc.v2(data.sourceWorldPos.x, data.sourceWorldPos.y),
            trailEffect: true,
            emitMode: 'gameChange',
            userOperation: true,
            buildTransitionOptions: {
                pieceFlightProfile: PieceAction.FAST_TO_PEAK_PROFILE,
            },
        });
    }

    async UIFeedBackReward() {
        const board = this.gameModel.getBoard();
        const findItem = GameUtil.findNearestEmpty({
            startX: 0,
            startY: 0,
            board,
            num: 63,
            skipEmptyPos: (x, y, board) => this.isAutoGeneratorReservedEmptyPos({ x, y, board }),
        });
        let dest: number[] = [];
        if (findItem) {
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
        }

        this.lockBoard(ActivityWork.BoardLockKeyFeedbackReward);
        HttpManager.Instance.request<enterResponse, { dests: string }>(
            {
                msgId: NetRequestCode.feedbackreward,
                param: { 'dests': dest.toString() },
            },
            this._onfeedBackSuccess.bind(this),
            response => {
                this.cancelSmileOrderFeedRewardPresentation();
                this.unlockBoard(ActivityWork.BoardLockKeyFeedbackReward);
                this._httpFailed(response);
            },
        );
    }

    async _onfeedBackSuccess(data: enterResponse) {
        this.gameModel.applyFeedbackRewardProgress(data);
        let needRefreshOrder = false;
        if (data['menus']) {
            this.gameModel.setOrderData(data['menus']);
            needRefreshOrder = true;
        }
        if (typeof data['bag_count'] === 'number' && typeof data['bag_id'] === 'number') {
            this.gameModel.setBagNum(data['bag_count']);
            this.gameModel.setBagId(data['bag_id']);
            this.setBag();
        }

        const feedbackRewardWorldPos = this.getFeedbackMaxRewardWorldPosition();
        const feedbackFlyFallbackWorldPos = feedbackRewardWorldPos || this.getBoardCellWorldPosition(0, 0);
        const rewardEntries = this.getShowMapCreateEntries(data['show_maps']);
        this.syncBoardMapsFromResponse(data['maps'], data['show_maps']);
        const preparedEffect =
            rewardEntries.length > 0 || this.hasShowBagRewards(data['show_bag'])
                ? await this.prepareSmileOrderFeedEffect()
                : undefined;
        if (!cc.isValid(this.node)) {
            if (preparedEffect && cc.isValid(preparedEffect)) {
                preparedEffect.destroy();
            }
            return;
        }
        const finishFeedbackReward = (playSmileEffect: boolean) => {
            if (!cc.isValid(this.node, true)) {
                return;
            }
            if (needRefreshOrder) {
                this.loadOrder();
            }
            if (playSmileEffect) {
                this.playSmileOrderFeedEffect(undefined, preparedEffect);
            } else {
                this.cancelSmileOrderFeedRewardPresentation();
            }
            this.unlockBoard(ActivityWork.BoardLockKeyFeedbackReward);
        };
        const playShowBagThenFinish = (playSmileEffect: boolean) => {
            this.playFeedbackBagRewardsSequentially(data['show_bag'], feedbackFlyFallbackWorldPos, () => {
                if (!cc.isValid(this.node, true)) {
                    return;
                }
                if (playSmileEffect && !GameBoardEffect.isPrefabEffectDisabled()) {
                    // 奖励全部落地/入包后留出观看时间，再开始点赞动画。
                    this.scheduleOnce(() => finishFeedbackReward(playSmileEffect), 0.5);
                    return;
                }
                finishFeedbackReward(playSmileEffect);
            });
        };
        if (rewardEntries.length > 0) {
            needRefreshOrder = true;
            this.playShowMapCreateEntriesSequentially({
                entries: rewardEntries,
                sourceWorldPos: feedbackRewardWorldPos,
                sourceCell: feedbackRewardWorldPos ? undefined : { x: 0, y: 0 },
                trailEffect: !!feedbackRewardWorldPos,
                emitMode: 'gameChange',
                userOperation: true,
                skipOrderRefresh: true,
                buildTransitionOptions: {
                    pieceFlightProfile: PieceAction.FAST_TO_PEAK_PROFILE,
                },
                onEachStarted: () => {
                    if (
                        cc.isValid(this.node, true) &&
                        this.node.activeInHierarchy &&
                        !GameBoardEffect.isEffectDisabled()
                    ) {
                        DataManager.getInstance().playVibrateShort(HapticStyle.Light);
                    }
                },
                onEachFinished: (_entry, presented) => {
                    if (presented && cc.isValid(this.node) && !GameBoardEffect.isEffectDisabled()) {
                        SoundManager.Instance.PlaySound(SoundID.residentLandB);
                        if (cc.isValid(this.node, true) && this.node.activeInHierarchy) {
                            DataManager.getInstance().playVibrateShort(HapticStyle.Light);
                        }
                    }
                },
                onFinished: () => {
                    playShowBagThenFinish(true);
                },
            });
            return;
        }

        if (this.hasShowBagRewards(data['show_bag'])) {
            playShowBagThenFinish(true);
            return;
        }
        finishFeedbackReward(false);
    }

    protected setFireRewardNode(orderNode: cc.Node, chessReward: number[] | undefined, orderGuid: number) {
        if (chessReward && chessReward.length > 0) {
            const rewardFire = orderNode.getChildByName('rewardNode').getChildByName('rewardFire');
            rewardFire.active = !this.fireStageRewardRefreshState;
            this.bindFireRewardNode(orderNode, chessReward, orderGuid);
        }
    }

    private bindFireRewardNode(orderNode: cc.Node, chessReward: number[], orderGuid: number) {
        const rewardFire = orderNode.getChildByName('rewardNode').getChildByName('rewardFire');
        const iconNode = this.getHeatfireIcon(rewardFire);
        this.updateHeatfireIcon(rewardFire, iconNode);
        iconNode?.on('click', this.onClickFireChoose.bind(this, iconNode, chessReward, orderGuid), this);
    }

    protected resetFireRewardNode(rewardNode: cc.Node) {
        const rewardFire = rewardNode.getChildByName('rewardFire');
        rewardFire.active = false;
        rewardFire.children.forEach(icon => {
            icon.active = icon.name === 'icon1';
            icon.targetOff(this);
        });
    }

    protected getFireRewardWorldPosition(rewardNode?: cc.Node) {
        const rewardFire = rewardNode?.getChildByName('rewardFire');
        const rewardFireIcon = this.getHeatfireIcon(rewardFire);
        if (rewardFire?.active && rewardFireIcon) {
            return this.getActivityNodeWorldPosition(rewardFireIcon);
        }
    }

    private updateHeatfireIcon(root?: cc.Node | null, heatfireIcon?: cc.Node | null) {
        const iconNode = heatfireIcon || this.getHeatfireIcon(root);
        root?.children.forEach(icon => {
            if (!this.isHeatfireIcon(icon)) {
                return;
            }
            icon.active = icon === iconNode;
            icon.targetOff(this);
        });
    }

    private getHeatfireIcon(root?: cc.Node | null) {
        const heatfireTag = Math.min(Math.max(Math.floor(this.gameModel.heatfireTag || 1), 1), 3);
        const iconName = `icon${heatfireTag}`;
        return root?.getChildByName(iconName) || root?.getChildByName('icon1');
    }

    private isHeatfireIcon(node: cc.Node) {
        return node.name === 'icon1' || node.name === 'icon2' || node.name === 'icon3';
    }

    protected updateFiveStarOrderAvatar(orderNode: cc.Node, avatar: number) {
        const timeNode = orderNode.getChildByName('time');
        if (timeNode) {
            setOrderViewportChildActive(timeNode, false);
        }
        this.updateFiveStarOrderTimePosition(orderNode);
        if (avatar !== OrderTypeAvatar.FIve) {
            return;
        }

        const diffTime = this.gameModel.playerManager.getDiffTime();
        const endTime = this.gameModel.fiveStarTimes;
        const currentTime = Date.now() / 1000 + diffTime;
        const nowTime = endTime - currentTime;
        if (nowTime <= 0 && endTime !== 0) {
            this.gameModel?.netEnterInfo();
            return;
        }
        if (!timeNode) {
            return;
        }
        setOrderViewportChildActive(timeNode, true);
        this.updateFiveStarOrderTimePosition(orderNode);
        this.gameModel.fiveStarNode = timeNode.getChildByName('time');
        this.gameModel.fiveStarNode.getComponent(cc.Label).string = util.formatTimeZ(Number(nowTime), false);
    }

    protected updateFiveStarOrderTimePosition(orderNode: cc.Node) {
        const timeNode = orderNode.getChildByName('time') as FiveStarOrderTimeNode | undefined;
        if (!timeNode || !cc.isValid(timeNode)) {
            return;
        }

        const baseY = timeNode.__fiveStarOrderTimeBaseY ?? timeNode.y;
        timeNode.__fiveStarOrderTimeBaseY = baseY;
        const buttonVisible = getOrderViewportChildActive(orderNode.getChildByName('button'));
        timeNode.y = baseY - (getOrderViewportChildActive(timeNode) && buttonVisible ? 50 : 0);
    }

    protected setSaleBubbleNodeState(bubbleNode: cc.Node, itemId: number) {
        const netBubble = this.getSaleBubbleDiscountNum(itemId);
        const saleNode = bubbleNode?.getChildByName('sale');
        if (!saleNode) {
            return;
        }
        if (this.gameModel.isSale && netBubble) {
            saleNode.active = true;
        } else {
            saleNode.active = false;
        }
    }

    protected getSaleBubbleBuyNum(itemId: number) {
        const netBubble = this.getSaleBubbleDiscountNum(itemId);
        if (this.gameModel.isSale && netBubble) {
            return netBubble;
        }
        return this.getSaleBubblePriceNum(itemId);
    }

    protected setSaleBubbleBottomOldNum(itemId: number, isBubble: boolean) {
        const oldNumNode = this.getChildByUrl('bottom/btnNode/speed/oldNum');
        if (!isBubble) {
            if (oldNumNode) {
                oldNumNode.active = false;
            }
            return undefined;
        }

        const netBubble = this.getSaleBubbleDiscountNum(itemId);
        if (this.gameModel.isSale && netBubble) {
            if (oldNumNode) {
                oldNumNode.active = true;
            }
            const oldNum = this.getSaleBubblePriceNum(itemId);
            const oldNumLabel = oldNumNode?.getComponent(cc.Label);
            if (oldNum && oldNumLabel) {
                oldNumLabel.string = oldNum.toString();
            }
            return netBubble;
        }
        if (oldNumNode) {
            oldNumNode.active = false;
        }
        return this.getSaleBubblePriceNum(itemId);
    }

    private getSaleBubbleDiscountNum(itemId: number) {
        return NetConfig.getInstance().getBubbleById(itemId)?.['discount']?.[0]?.['Num'];
    }

    private getSaleBubblePriceNum(itemId: number) {
        return NetConfig.getInstance().getBubbleById(itemId)?.['price']?.[0]?.['Num'];
    }

    private onClickFireChoose(node: cc.Node, arr: number[], orderGuid: number) {
        const data = {
            arr,
            node,
            orderGuid,
        };
        this.emitUI(UIControllerName.UIFireChooseTip, data);
    }
}
