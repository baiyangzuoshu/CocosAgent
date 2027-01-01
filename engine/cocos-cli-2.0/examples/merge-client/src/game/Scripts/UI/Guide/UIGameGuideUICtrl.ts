import { UIManager } from '../../../FrameWork/manager/UIManager';
import { EventManager } from '../../../FrameWork/manager/EventManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import type OrderWork from '../../Game/orderWork';
import {
    ServiceName,
    ChessType,
    GuideTriggerCartBagID,
    GuideTriggerCartMergeID,
    GuideTriggerAnimalCoinMergeID,
    GuideTriggerAirDetailID,
    GuideTriggerBubbleID,
    GuideTriggerDailyTaskID,
    GuideTriggerFireDetailID,
    GuideTriggerFoodGeneratorID,
    GuideTriggerFoodMergeID,
    GuideTriggerGiftBagID,
    GuideTriggerGiftOpenID,
    GuideTriggerGiftSpeedID,
    GuideTriggerGiftGeneratorID,
    GuideTriggerGeneratorDetailID,
    GuideTriggerGeneratorUpgradeIDs,
    GuideTriggerGeneratorUpgrade2ID,
    GuideTriggerOrderFireRewardID,
    GuideTriggerOrderItemDetailID,
    GuideTriggerOrderListActionID,
    GuideTriggerOrderNoticeID,
    GuideTriggerRealPersonPkGameID,
    GuideTriggerMaxEnergyID,
    GuideTriggerWarehouseID,
    GuideTriggerFactoryID,
    GuideTriggerIceID,
    GuideTriggerSlothOrderAvatarIDs,
    GuideTriggerSlothOrderID,
    GuideTriggerSlothOrderActivityID,
    GuideTriggerSpeedBoost4ID,
    GuideTriggerSpeedDetailID,
    ItemCate,
    LayerZIndex,
    LevelLock,
    MergeHintDelay,
    ModelName,
    OrderTypeAvatar,
    PieceHigh,
    PieceWidth,
    UIEventNameM,
    UIGameGuideTable,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { type GameGuideInteractionRule, type UIGameGuideTableType } from '../../Config/Constant';
import { refreshGuideBubbleLayout } from '../../Guide/GuideBubbleLayout';
import { GuidePortrait } from '../../Guide/GuidePortrait';
import GuideTapGuard from '../../Guide/GuideTapGuard';
import GeneratorUpgradeConfirmGuide from '../../Guide/GeneratorUpgradeConfirmGuide';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { type GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import {
    getOrderContentEntryActive,
    getOrderViewportChildActive,
    restoreOrderViewportClone,
    setOrderViewportChildActive,
} from '../../Game/activityWork';
import GameUtil from '../../Game/GameUtil';
import type { TBChess, TBGenerator } from '../../Config/JsonTypes';
import { TBGuide } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import { type PieceJson } from '../../Config/types';
import UIFeedBackUICtrl, { type UIFeedBackData } from '../Game/UIFeedBackUICtrl';
import UIFireChooseTipUICtrl from '../Game/UIFireChooseTipUICtrl';
import UISpeedDetailUICtrl from '../Game/UISpeedDetailUICtrl';
import UISpeedGuideUICtrl from '../Game/UISpeedGuideUICtrl';
import UITaskDetailUICtrl from '../Game/UITaskDetailUICtrl';
import UIUtil from '../Util/UIUtil';
import TriggerWarehouse from '../../Guide/TriggerGuide/TriggerWarehouse';
import TriggerFactory from '../../Guide/TriggerGuide/TriggerFactory';
import TriggerFireDetail from '../../Guide/TriggerGuide/TriggerFireDetail';
import TriggerOrderFireReward from '../../Guide/TriggerGuide/TriggerOrderFireReward';
import TriggerActivityOrder from '../../Guide/TriggerGuide/TriggerActivityOrder';
import TriggerOrderItemDetail from '../../Guide/TriggerGuide/TriggerOrderItemDetail';
import TriggerOrderNotice from '../../Guide/TriggerGuide/TriggerOrderNotice';
import { GuideActivityOrderActions } from '../../Config/Constant';

type BoardCellCoord = { y: number; x: number };
type GuideBoardCandidate = { coord: BoardCellCoord; itemId: number; cell: PieceJson };
type SoftGuideTargetResult = {
    completed: boolean;
    action: 'none' | 'merge' | 'generator';
    cells: BoardCellCoord[];
};
type GuideOrderProxyOptions = {
    maskName: 'maskB' | 'maskNull';
    orderGuid?: number;
};
type RefreshGuideCloneTransformOptions = {
    originalNode: cc.Node;
    cloneNode: cc.Node;
    container: cc.Node;
    targetWorldPos?: cc.Vec2;
    preserveWorldScale?: boolean;
};
type GuideOrderRuntimeNode = cc.Node & {
    __orderGuid?: number;
    __orderAvatar?: number;
    __orderAvatarReady?: Promise<void>;
    __orderCanComplete?: boolean;
    __orderAppearPending?: boolean;
    __orderAppearTimelinePlaying?: boolean;
    __orderCompleteAvatarAnimationPlaying?: boolean;
};

type GuideAirDetailRuntimeNode = cc.Node & {
    __airDetailInitialFinished?: boolean;
};
type GuideMaskOptions = {
    maskCells?: BoardCellCoord[];
    handCells?: BoardCellCoord[];
    clickCells?: BoardCellCoord[];
    dragCells?: BoardCellCoord[];
    offset?: cc.Vec2;
    mergeOnly?: boolean;
    guideTriggerId?: number;
};
type GuideOverlayData = {
    pos: string;
    desc: string;
};
type MergeHintNodeState = {
    node: cc.Node;
    x: number;
    y: number;
    opacity: number;
};

type MergeHintPairState = {
    kind?: 'halfMask';
    first: BoardCellCoord;
    second: BoardCellCoord;
    firstOffset: cc.Vec2;
    secondOffset: cc.Vec2;
};

type MergeHintScheduleOptions = {
    delay?: number;
};

type GuideMergeRequestEventData = {
    requestId: number;
    guideId: number;
    isTrigger?: boolean;
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    success?: boolean;
};

type PendingGuideMergeRequest = {
    requestId: number;
    guideId: number;
    isTrigger: boolean;
    dragCells: BoardCellCoord[];
};

type GuideTargetWaitState = {
    token: number;
    attempt: number;
    loadErrorAttempts: number;
    startedAt: number;
    readyTimeoutMs: number;
    suspendInteraction: boolean;
    closeOnTimeout: boolean;
    guideId: number;
    guideTriggerId: number;
    guideTriggerStep: number;
    tryReady: (attempt: number) => boolean;
    onTimeout?: () => void;
    retryCallback?: () => void;
};

type GuideTargetWaitOptions = {
    suspendInteraction?: boolean;
    closeOnTimeout?: boolean;
    onTimeout?: () => void;
    readyTimeoutMs?: number;
};

export type UIGameIdleHintTarget = 'feedback' | 'order' | 'lineTask' | 'generator';
type UIGameIdleHintStep = 'halfMask' | UIGameIdleHintTarget | 'merge';

export type UIGameHighestGeneratorHint = {
    itemId: number;
    series: number;
};

type UIGameGeneratorHintProvider = {
    clearIdleHint: () => void;
    getHighestGeneratorHintNode: (targetSeries: number) => cc.Node | undefined;
};

function isUIGameIdleHintNodeInView(targetNode: cc.Node, viewNode: cc.Node): boolean {
    const left = -targetNode.anchorX * targetNode.width;
    const bottom = -targetNode.anchorY * targetNode.height;
    const viewLeft = -viewNode.anchorX * viewNode.width;
    const viewBottom = -viewNode.anchorY * viewNode.height;
    const tolerance = 1;
    return [
        cc.v2(left, bottom),
        cc.v2(left + targetNode.width, bottom),
        cc.v2(left, bottom + targetNode.height),
        cc.v2(left + targetNode.width, bottom + targetNode.height),
    ].every(corner => {
        const point = viewNode.convertToNodeSpaceAR(targetNode.convertToWorldSpaceAR(corner));
        return (
            point.x >= viewLeft - tolerance &&
            point.x <= viewLeft + viewNode.width + tolerance &&
            point.y >= viewBottom - tolerance &&
            point.y <= viewBottom + viewNode.height + tolerance
        );
    });
}

function getUIGameIdleHintTargetNode(target: UIGameIdleHintTarget) {
    const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
    if (target === 'feedback') {
        const feedbackNode = gameView
            ?.getChildByName('topRight')
            ?.getChildByName('feed')
            ?.getChildByName('feedbackMax');
        if (
            !feedbackNode ||
            !cc.isValid(feedbackNode) ||
            !feedbackNode.activeInHierarchy ||
            feedbackNode.opacity === 0
        ) {
            return undefined;
        }
        const button = feedbackNode.getComponent(cc.Button);
        return !button || (button.enabled && button.interactable) ? feedbackNode : undefined;
    }
    const scrollNode = gameView?.getChildByName('orderScroll');
    const viewNode = scrollNode?.getChildByName('view');
    const contentNode = viewNode?.getChildByName('content');
    const leftGroupNode = contentNode?.getChildByName('leftGroup');
    if (target === 'lineTask') {
        const lineTaskNode = leftGroupNode?.getChildByName('LineTask');
        const scrollView = scrollNode?.getComponent(cc.ScrollView);
        return lineTaskNode &&
            cc.isValid(lineTaskNode) &&
            lineTaskNode.activeInHierarchy &&
            getOrderContentEntryActive(leftGroupNode) &&
            scrollView &&
            Math.abs(scrollView.getScrollOffset().x) <= 1 &&
            viewNode &&
            isUIGameIdleHintNodeInView(lineTaskNode, viewNode)
            ? lineTaskNode
            : undefined;
    }
    if (target === 'generator') {
        const provider = gameView
            ?.getComponents(cc.Component)
            .find(
                component =>
                    typeof (component as { getOperableGeneratorHintNode?: unknown }).getOperableGeneratorHintNode ===
                    'function',
            ) as unknown as { getOperableGeneratorHintNode: () => cc.Node | undefined } | undefined;
        const generatorNode = provider?.getOperableGeneratorHintNode();
        return generatorNode && cc.isValid(generatorNode) && generatorNode.activeInHierarchy
            ? generatorNode
            : undefined;
    }

    const orderGroup = contentNode?.getChildByName('orderGroup');
    if (!orderGroup || !cc.isValid(orderGroup) || !orderGroup.activeInHierarchy) {
        return undefined;
    }
    const orderNode = orderGroup.children.find(node => cc.isValid(node) && node.activeInHierarchy);
    if (!orderNode || !viewNode || !isUIGameIdleHintNodeInView(orderNode, viewNode)) return undefined;
    const buttonNode = orderNode.getChildByName('button');
    if (
        !buttonNode ||
        !cc.isValid(buttonNode) ||
        !buttonNode.activeInHierarchy ||
        !getOrderViewportChildActive(buttonNode)
    ) {
        return undefined;
    }
    const button = buttonNode.getComponent(cc.Button);
    return !button || (button.enabled && button.interactable) ? buttonNode : undefined;
}

function getUIGameGeneratorHintProvider(): UIGameGeneratorHintProvider | undefined {
    const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
    return gameView
        ?.getComponents(cc.Component)
        .find(
            component =>
                typeof (component as { getHighestGeneratorHintNode?: unknown }).getHighestGeneratorHintNode ===
                    'function' && typeof (component as { clearIdleHint?: unknown }).clearIdleHint === 'function',
        ) as unknown as UIGameGeneratorHintProvider | undefined;
}

function getUIGameHighestGeneratorHintNode(series: number) {
    const provider = getUIGameGeneratorHintProvider();
    const generatorNode = provider?.getHighestGeneratorHintNode(series);
    return generatorNode && cc.isValid(generatorNode) && generatorNode.activeInHierarchy ? generatorNode : undefined;
}

export function getUIGameIdleOrderTargetChesses(scope: 'first' | 'all' | 'visible' = 'first'): TBChess[] {
    const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
    const provider = gameView
        ?.getComponents(cc.Component)
        .find(
            component =>
                typeof (component as { getIdleHintOrderTargetItemIds?: unknown }).getIdleHintOrderTargetItemIds ===
                'function',
        ) as unknown as { getIdleHintOrderTargetItemIds: (scope: 'first' | 'all' | 'visible') => number[] } | undefined;
    const chessTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
    return (provider?.getIdleHintOrderTargetItemIds(scope) || [])
        .map(itemId => chessTable.get(itemId))
        .filter((chess): chess is TBChess => !!chess);
}

/** Shared target-item rule: merge the highest available level below the target in its chain. */
function getGuideTargetMergeLevel(chess: TBChess | undefined, targetChess: TBChess): number {
    return chess && chess.subseries === targetChess.subseries && chess.level < targetChess.level ? chess.level : -1;
}

export type MistClickHint = {
    show: () => boolean;
    hide: () => void;
};

type UIGameMergeHintHost = {
    owner: cc.Component;
    gameCreateType: 'normal' | 'mist';
    mistClickHint?: MistClickHint;
    getBoard: () => PieceJson[][] | undefined;
    isPendingOrderBoardCoord: (coord: BoardCellCoord) => boolean;
    getBoardCellPosition: (x: number, y: number) => cc.Vec2 | null;
    getItemNode: (x: number, y: number) => cc.Node | undefined;
    getTopItemIconNode: (x: number, y: number) => cc.Node | undefined;
    canMergeHintPair: (first: PieceJson, second: PieceJson) => boolean;
    isBusy: () => boolean;
    requestIdleTargetHint: (target: UIGameIdleHintTarget) => void;
};

/** 棋盘空闲时的可合成棋子提示，由 TouchMove 持有，生命周期不依赖引导弹层。 */
export class UIGameMergeHintController {
    private get mergeHintLoopInterval(): number {
        return this.host.gameCreateType === 'normal' && Number(PlayerManager.getInstance().level || 0) < 4
            ? 1
            : MergeHintDelay.BoardChange;
    }
    private readonly uiStateCheckInterval = 0.2;
    private readonly mergeHintNodeStates = new Map<string, MergeHintNodeState>();
    private readonly idleHintBlockers = new Set<object>();
    private readonly idleHintSteps: readonly UIGameIdleHintStep[] = [
        'halfMask',
        'feedback',
        'order',
        'lineTask',
        'merge',
        'generator',
    ];
    private idleHintStepIndex = 0;
    private idleHintCycleCount = 0;
    private pendingIdleHintTarget?: UIGameIdleHintTarget;
    private readonly runIdleHint: () => boolean;
    private currentMergeHintPair?: MergeHintPairState;
    private halfMaskHintPending = false;
    private waitingForOnlyGameUIView = false;
    private mergeHintDismissRoot?: cc.Node;
    private readonly playIdleHintCallback = () => this.runIdleHint();
    private readonly playNearestMergeHintCallback = () => this.playNearestMergeHint();
    private readonly replayCurrentMergeHintCallback = () => this.replayCurrentMergeHint();
    private readonly waitForOnlyGameUIViewCallback = () => this.waitForOnlyGameUIView();
    private readonly dismissMergeHintOnTouchCallback = () => this.dismissMergeHintOnTouch();

    constructor(private readonly host: UIGameMergeHintHost) {
        EventManager.getInstance().on(UIEventName.UIView_Opened, this.onUIViewOpened, this);
        EventManager.getInstance().on(UIEventName.refreshGuide, this.ensureOnlyGameUIView, this);
        this.runIdleHint = () => {
            this.host.owner.unschedule(this.playIdleHintCallback);
            this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
            if (!this.ensureOnlyGameUIView()) {
                return false;
            }
            if (this.host.isBusy()) {
                this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
                return false;
            }
            return this.playIdleHintSteps();
        };
    }

    private shouldPlayMergeHintOnly() {
        const guideOffLevel = Number(ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.guideoff || 0);
        const playerLevel = Number(PlayerManager.getInstance().level || 0);
        return this.host.gameCreateType === 'mist' && guideOffLevel > 0 && playerLevel > guideOffLevel;
    }

    public scheduleNearestMergeHint(delay = MergeHintDelay.BoardChange) {
        this.stopLoop();
        this.clearEffect();
        this.halfMaskHintPending =
            this.host.gameCreateType === 'normal' && this.idleHintStepIndex === 0 && this.idleHintCycleCount < 5;
        const effectiveDelay =
            delay === MergeHintDelay.BoardChange
                ? this.mergeHintLoopInterval
                : Math.max(this.mergeHintLoopInterval, Number(delay) || 0);
        if (!cc.isValid(this.host.owner.node)) {
            return;
        }
        const uiReady = this.isIdleHintUIViewReady();
        if (uiReady) {
            if (this.halfMaskHintPending && this.tryPlayHalfMaskMergeHint()) {
                this.recordIdleHintDisplay(0);
            } else {
                this.host.owner.scheduleOnce(this.playIdleHintCallback, effectiveDelay);
            }
        } else {
            this.waitingForOnlyGameUIView = true;
        }
        this.scheduleGameUIViewCheck();
    }

    public scheduleAfterUserOperation() {
        this.idleHintStepIndex = 0;
        this.idleHintCycleCount = 0;
        this.scheduleNearestMergeHint(this.mergeHintLoopInterval);
    }

    public handlePlayNearestMergeHint(data?: number | MergeHintScheduleOptions) {
        if (typeof data === 'number') {
            this.scheduleNearestMergeHint(data);
            return false;
        }
        if (data && typeof data.delay === 'number') {
            this.scheduleNearestMergeHint(data.delay);
            return false;
        }
        this.scheduleNearestMergeHint();
        return false;
    }

    public stopLoop() {
        this.host.owner.unschedule(this.playIdleHintCallback);
        this.host.owner.unschedule(this.playNearestMergeHintCallback);
        this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
        this.host.owner.unschedule(this.waitForOnlyGameUIViewCallback);
        this.waitingForOnlyGameUIView = false;
        this.currentMergeHintPair = undefined;
        this.halfMaskHintPending = false;
        this.pendingIdleHintTarget = undefined;
    }

    public clearEffect() {
        this.host.mistClickHint?.hide();
        this.pendingIdleHintTarget = undefined;
        if (this.currentMergeHintPair?.kind === 'halfMask') {
            this.currentMergeHintPair = undefined;
            this.halfMaskHintPending = true;
        }
        UIGameGuideUICtrl.cancelIdleTargetHint();
        this.hideGameEffectClick();
        this.unbindMergeHintDismissTouch();
        if (this.mergeHintNodeStates.size === 0) {
            return;
        }
        this.mergeHintNodeStates.forEach(state => {
            if (state.node && cc.isValid(state.node)) {
                cc.Tween.stopAllByTarget(state.node);
                state.node.x = state.x;
                state.node.y = state.y;
                this.resetFormalBoardItemPosition(state.node);
                state.node.setScale(1, 1);
                state.node.opacity = state.opacity;
            }
        });
        this.mergeHintNodeStates.clear();
    }

    public dispose() {
        EventManager.getInstance().off(UIEventName.UIView_Opened, this.onUIViewOpened, this);
        EventManager.getInstance().off(UIEventName.refreshGuide, this.ensureOnlyGameUIView, this);
        this.idleHintBlockers.clear();
        this.stopLoop();
        this.clearEffect();
    }

    public setIdleHintBlocked(owner: object, blocked: boolean) {
        if (blocked) {
            if (this.idleHintBlockers.has(owner)) {
                return;
            }
            this.idleHintBlockers.add(owner);
            this.ensureOnlyGameUIView();
        } else if (this.idleHintBlockers.delete(owner) && cc.isValid(this.host.owner.node, true)) {
            this.scheduleNearestMergeHint();
        }
    }

    private onUIViewOpened(data: { pathName: string }) {
        // 自身空闲提示弹层尚未 initData，不能在挂载时取消它的异步请求。
        if (data.pathName === UIName.UIGameGuide) {
            return;
        }
        this.ensureOnlyGameUIView();
    }

    private playIdleHintSteps() {
        this.host.owner.unschedule(this.playIdleHintCallback);
        if (this.host.isBusy()) {
            this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
            return false;
        }
        if (this.host.gameCreateType === 'normal') {
            const stepCount = this.idleHintSteps.length;
            const startIndex = (this.idleHintStepIndex + (this.idleHintCycleCount >= 5 ? 1 : 0)) % stepCount;
            for (let offset = 0; offset < stepCount; offset++) {
                const index = (startIndex + offset) % stepCount;
                if (!this.tryPlayIdleHintStep(this.idleHintSteps[index])) continue;
                if (this.idleHintStepIndex !== index) this.idleHintCycleCount = 0;
                this.idleHintStepIndex = index;
                if (!this.pendingIdleHintTarget) this.recordIdleHintDisplay(index);
                this.scheduleGameUIViewCheck();
                return true;
            }
            this.clearEffect();
            this.currentMergeHintPair = undefined;
            this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
            return false;
        }

        return this.playNearestMergeHint();
    }

    private tryPlayIdleHintStep(step: UIGameIdleHintStep): boolean {
        if (step === 'halfMask') {
            this.halfMaskHintPending = true;
            return this.tryPlayHalfMaskMergeHint();
        }
        if (step === 'merge') return this.playNearestMergeHintPair() === true;
        const targetNode = getUIGameIdleHintTargetNode(step);
        if (!targetNode) return false;
        if (step === 'generator') {
            this.clearEffect();
            this.currentMergeHintPair = undefined;
            return this.showGameEffectClickAtNode(targetNode, () => this.recordIdleHintCycle(5));
        }
        if (this.currentMergeHintPair || this.getGameEffectClickNode()?.active) {
            this.clearEffect();
            this.currentMergeHintPair = undefined;
        }
        return this.showIdleTargetHint(step);
    }

    private recordIdleHintDisplay(index: number) {
        this.pendingIdleHintTarget = undefined;
        if (this.idleHintStepIndex !== index) this.idleHintCycleCount = 0;
        this.idleHintStepIndex = index;
        this.bindMergeHintDismissTouch();
        const guideCtrl = UIManager.Instance.GetUIView(UIName.UIGameGuide)?.getComponent(UIGameGuideUICtrl);
        if (guideCtrl?.isIdleTargetHintMode()) {
            guideCtrl.setIdleTargetHintCycleCallback(() => this.recordIdleHintCycle(index));
        }
    }

    private recordIdleHintCycle(index: number) {
        if (
            this.host.gameCreateType !== 'normal' ||
            this.idleHintStepIndex !== index ||
            this.pendingIdleHintTarget ||
            !cc.isValid(this.host.owner.node, true) ||
            !this.ensureOnlyGameUIView() ||
            this.host.isBusy()
        )
            return;
        this.idleHintCycleCount = Math.min(5, this.idleHintCycleCount + 1);
        if (this.idleHintCycleCount >= 5) {
            // 完整动画回调后再切换，避免在正在执行的 Tween 内停止自身。
            this.scheduleMergeHintReplay(0);
        }
    }

    private ensureOnlyGameUIView() {
        if (this.isIdleHintUIViewReady()) {
            return true;
        }

        this.host.owner.unschedule(this.playIdleHintCallback);
        this.host.owner.unschedule(this.playNearestMergeHintCallback);
        this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
        this.waitingForOnlyGameUIView = true;
        this.clearEffect();
        this.scheduleGameUIViewCheck();
        return false;
    }

    private getGameViewName(): string {
        if (this.host.gameCreateType === 'normal') {
            return UIName.UIGame;
        }
        if (UIManager.Instance.GetUIView(UIName.UIGameMist2) === this.host.owner.node) {
            return UIName.UIGameMist2;
        }
        return UIManager.Instance.GetUIView(UIName.UIGameMining) === this.host.owner.node
            ? UIName.UIGameMining
            : UIName.UIGameMist;
    }

    private isOnlyGameUIView() {
        return UIUtil.isOnlyUIView(this.getGameViewName());
    }

    private isIdleHintUIViewReady() {
        if (this.idleHintBlockers.size > 0 || UIManager.Instance?.hasPendingPopup()) {
            return false;
        }
        if (this.host.gameCreateType === 'normal') {
            const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
            if (!guideModel?.isLinearGuideCompleted() || guideModel.hasPendingGuideTrigger()) return false;
        }
        if (this.isOnlyGameUIView()) {
            return true;
        }

        const gameViewName = this.getGameViewName();
        const guideView = UIManager.Instance?.GetUIView(UIName.UIGameGuide);
        const guideCtrl = guideView && cc.isValid(guideView) ? guideView.getComponent(UIGameGuideUICtrl) : undefined;
        return !!guideCtrl?.isIdleTargetHintMode() && UIUtil.isOnlyUIView([gameViewName, UIName.UIGameGuide]);
    }

    private scheduleGameUIViewCheck() {
        if (!cc.isValid(this.host.owner.node)) {
            return;
        }
        if (this.host.gameCreateType === 'normal' || this.host.mistClickHint) {
            if (!cc.director.getScheduler().isScheduled(this.waitForOnlyGameUIViewCallback, this.host.owner)) {
                this.host.owner.schedule(this.waitForOnlyGameUIViewCallback, this.uiStateCheckInterval);
            }
            return;
        }
        this.host.owner.unschedule(this.waitForOnlyGameUIViewCallback);
        this.host.owner.scheduleOnce(this.waitForOnlyGameUIViewCallback, this.uiStateCheckInterval);
    }

    private waitForOnlyGameUIView() {
        if (!cc.isValid(this.host.owner.node)) {
            this.host.owner.unschedule(this.waitForOnlyGameUIViewCallback);
            return;
        }

        if (!this.isIdleHintUIViewReady()) {
            if (!this.waitingForOnlyGameUIView) {
                this.host.owner.unschedule(this.playIdleHintCallback);
                this.host.owner.unschedule(this.playNearestMergeHintCallback);
                this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
                this.waitingForOnlyGameUIView = true;
                this.clearEffect();
            }
            this.scheduleGameUIViewCheck();
            return;
        }

        if (this.waitingForOnlyGameUIView) {
            this.scheduleNearestMergeHint();
            return;
        }
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const guideCtrl = guideView?.getComponent(UIGameGuideUICtrl);
        if (this.pendingIdleHintTarget && !getUIGameIdleHintTargetNode(this.pendingIdleHintTarget)) {
            this.scheduleNearestMergeHint();
            return;
        }
        if (
            this.pendingIdleHintTarget &&
            guideCtrl?.isIdleTargetHintMode(this.pendingIdleHintTarget) &&
            guideCtrl.isIdleTargetHintValid() &&
            !this.host.isBusy()
        ) {
            this.recordIdleHintDisplay(this.idleHintStepIndex);
        }
        if (guideCtrl?.isIdleTargetHintMode() && !guideCtrl.isIdleTargetHintValid()) {
            this.scheduleNearestMergeHint();
            return;
        }
        const previousPair = this.currentMergeHintPair;
        const hadHalfMaskHint = previousPair?.kind === 'halfMask';
        if (
            hadHalfMaskHint ||
            (this.halfMaskHintPending && this.idleHintStepIndex === 0 && this.idleHintCycleCount < 5)
        ) {
            const played = this.tryPlayHalfMaskMergeHint();
            if (played && this.currentMergeHintPair !== previousPair) {
                this.recordIdleHintDisplay(0);
            }
            if (
                !played &&
                !this.halfMaskHintPending &&
                !cc.director.getScheduler().isScheduled(this.playIdleHintCallback, this.host.owner)
            ) {
                this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
            }
        }
        this.scheduleGameUIViewCheck();
    }

    private showIdleTargetHint(target: UIGameIdleHintTarget) {
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (guideView && cc.isValid(guideView)) {
            const guideCtrl = guideView.getComponent(UIGameGuideUICtrl);
            if (!guideCtrl || !guideCtrl.isIdleTargetHintMode()) {
                return false;
            }
            this.pendingIdleHintTarget = undefined;
            return guideCtrl.refreshIdleTargetHint(target);
        }

        if (this.pendingIdleHintTarget === target) return true;
        this.pendingIdleHintTarget = target;
        this.bindMergeHintDismissTouch();
        UIGameGuideUICtrl.requestIdleTargetHint(target);
        this.host.requestIdleTargetHint(target);
        return true;
    }

    public playNearestMergeHint() {
        if (this.host.gameCreateType === 'normal') return this.runIdleHint();
        this.host.owner.unschedule(this.playIdleHintCallback);
        this.host.owner.unschedule(this.playNearestMergeHintCallback);
        this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
        if (!this.ensureOnlyGameUIView()) {
            return false;
        }
        if (this.tryPlayHalfMaskMergeHint()) {
            return true;
        }
        if (this.host.isBusy()) {
            this.host.owner.scheduleOnce(this.playNearestMergeHintCallback, this.mergeHintLoopInterval);
            return false;
        }
        const played = this.playNearestMergeHintPair();
        if (played === undefined) {
            this.currentMergeHintPair = undefined;
            this.clearEffect();
            // 迷雾和挖宝只在没有合成对时提示点击，目标暂不可用则等下一轮 CD。
            if (this.host.mistClickHint) {
                if (this.host.mistClickHint.show()) return true;
                this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
                return false;
            }
            if (this.shouldPlayMergeHintOnly()) {
                this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
                return false;
            }
            return this.showGeneratorIdleHint();
        }
        if (!played) {
            this.host.owner.scheduleOnce(this.playNearestMergeHintCallback, this.mergeHintLoopInterval);
        }
        return played;
    }

    private playNearestMergeHintPair(): boolean | undefined {
        const pair = this.findNearestMergeHintPair();
        if (!pair) return undefined;
        this.currentMergeHintPair = {
            first: pair.first,
            second: pair.second,
            firstOffset: this.getMergeHintOffset(pair.firstPos, pair.secondPos),
            secondOffset: this.getMergeHintOffset(pair.secondPos, pair.firstPos),
        };
        return this.playCurrentMergeHintPair(this.currentMergeHintPair);
    }

    private showGeneratorIdleHint() {
        const generatorNode = getUIGameIdleHintTargetNode('generator');
        if (!generatorNode || !this.showGameEffectClickAtNode(generatorNode)) {
            this.host.owner.scheduleOnce(this.playIdleHintCallback, this.mergeHintLoopInterval);
            return false;
        }
        return true;
    }

    private getGameEffectClickNode() {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const clickNode = gameView?.getChildByName('effect')?.getChildByName('click');
        return clickNode && cc.isValid(clickNode) ? clickNode : undefined;
    }

    private showGameEffectClickAtNode(targetNode: cc.Node, onCycleFinished?: () => void) {
        const clickNode = this.getGameEffectClickNode();
        const effectNode = clickNode?.parent;
        if (!clickNode || !effectNode || !cc.isValid(effectNode) || !cc.isValid(targetNode)) {
            return false;
        }

        const worldPos = targetNode.convertToWorldSpaceAR(cc.v2());
        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        clickNode.setPosition(effectNode.convertToNodeSpaceAR(worldPos));
        clickNode.active = true;

        const shouzhi = clickNode.getChildByName('shouzhi');
        UIUtil.playShouzhiScaleTween(shouzhi, onCycleFinished);

        const lightQuan = clickNode.getChildByName('cxxb_tx_lightquan');
        UIUtil.stopShouzhiLightQuanTween(lightQuan);
        UIUtil.playShouzhiLightQuanTween(lightQuan);
        return true;
    }

    private hideGameEffectClick() {
        const clickNode = this.getGameEffectClickNode();
        if (!clickNode) {
            return;
        }

        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        const shouzhi = clickNode.getChildByName('shouzhi');
        UIUtil.stopShouzhiScaleTween(shouzhi);
        UIUtil.stopShouzhiLightQuanTween(clickNode.getChildByName('cxxb_tx_lightquan'));
        clickNode.active = false;
    }

    private canPlayMergeHintPiece(piece?: PieceJson): piece is PieceJson {
        return (
            !!piece &&
            Number(piece.item || 0) > 0 &&
            piece.mask === 0 &&
            piece.shade !== 1 &&
            Number(piece.type || 0) !== ChessType.bubble
        );
    }

    private canPlayMergeHintPair(first?: PieceJson, second?: PieceJson) {
        if (!this.canPlayMergeHintPiece(first) || !this.canPlayMergeHintPiece(second)) {
            return false;
        }
        if (this.host.gameCreateType === 'normal') {
            const generatorTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData();
            if (
                [first, second].some(piece => {
                    const generator = generatorTable.get(piece.item);
                    return generator?.type === 2 && generator.level >= 6;
                })
            ) {
                return false;
            }
        }
        return this.host.canMergeHintPair(first, second);
    }

    private canPlayHalfMaskMergeHintPair(first: BoardCellCoord, second: BoardCellCoord) {
        const board = this.host.getBoard();
        const source = board?.[first.y]?.[first.x];
        const target = board?.[second.y]?.[second.x];
        return (
            this.canPlayMergeHintPiece(source) &&
            !!target &&
            target.mask === 1 &&
            target.shade !== 1 &&
            Number(target.type || 0) !== ChessType.bubble &&
            source.item === target.item &&
            !this.host.isPendingOrderBoardCoord(first) &&
            !this.host.isPendingOrderBoardCoord(second) &&
            this.host.canMergeHintPair(source, target)
        );
    }

    private getHalfMaskHintItemNode(coord: BoardCellCoord) {
        const node = this.host.getItemNode(coord.x, coord.y);
        return node && cc.isValid(node, true) && node.activeInHierarchy && node.opacity > 0 ? node : undefined;
    }

    private findHalfMaskMergeHintPair() {
        const sources: BoardCellCoord[] = [];
        const targets: BoardCellCoord[] = [];
        this.host.getBoard()?.forEach((row, y) =>
            row?.forEach((piece, x) => {
                if (piece?.mask === 1 && Number(piece.item || 0) > 0) targets.push({ x, y });
                if (this.canPlayMergeHintPiece(piece)) sources.push({ x, y });
            }),
        );
        let pendingPair: MergeHintPairState | undefined;
        for (const second of targets) {
            for (const first of sources) {
                if (!this.canPlayHalfMaskMergeHintPair(first, second)) continue;
                const pair: MergeHintPairState = {
                    kind: 'halfMask',
                    first,
                    second,
                    firstOffset: cc.v2(),
                    secondOffset: cc.v2(),
                };
                if (this.getHalfMaskHintItemNode(first) && this.getHalfMaskHintItemNode(second)) return pair;
                pendingPair = pendingPair || pair;
            }
        }
        return pendingPair;
    }

    private tryPlayHalfMaskMergeHint() {
        if (this.host.gameCreateType !== 'normal' || !cc.isValid(this.host.owner.node, true)) return false;
        const currentPair = this.currentMergeHintPair?.kind === 'halfMask' ? this.currentMergeHintPair : undefined;
        if (!this.halfMaskHintPending && !currentPair) return false;
        if (!this.isIdleHintUIViewReady() || this.host.isBusy()) {
            if (currentPair) this.clearEffect();
            return false;
        }
        if (
            currentPair &&
            this.canPlayHalfMaskMergeHintPair(currentPair.first, currentPair.second) &&
            this.getHalfMaskHintItemNode(currentPair.first) &&
            this.getHalfMaskHintItemNode(currentPair.second) &&
            this.getGameEffectClickNode()?.activeInHierarchy
        ) {
            return true;
        }
        if (currentPair) this.clearEffect();
        const pair = this.findHalfMaskMergeHintPair();
        this.halfMaskHintPending = !!pair;
        if (!pair) return false;
        const sourceNode = this.getHalfMaskHintItemNode(pair.first);
        const targetNode = this.getHalfMaskHintItemNode(pair.second);
        if (!sourceNode || !targetNode) return false;
        const clickNode = this.getGameEffectClickNode();
        const effectNode = clickNode?.parent;
        if (!clickNode || !effectNode || !cc.isValid(effectNode, true)) return false;
        const startPos = effectNode.convertToNodeSpaceAR(sourceNode.convertToWorldSpaceAR(cc.v2()));
        const endPos = effectNode.convertToNodeSpaceAR(targetNode.convertToWorldSpaceAR(cc.v2()));
        this.stopLoop();
        this.clearEffect();
        this.showGameEffectClickAtNode(sourceNode);
        const lightQuan = clickNode.getChildByName('cxxb_tx_lightquan');
        UIUtil.stopShouzhiLightQuanTween(lightQuan);
        if (lightQuan) lightQuan.active = false;
        cc.tween(clickNode)
            .repeatForever(
                cc
                    .tween()
                    .set({ x: startPos.x, y: startPos.y })
                    .delay(0.6)
                    .to(0.8, { x: endPos.x, y: endPos.y }, { easing: 'sineInOut' })
                    .call(() => this.recordIdleHintCycle(0))
                    .delay(1.05),
            )
            .start();
        this.currentMergeHintPair = pair;
        this.bindMergeHintDismissTouch();
        this.scheduleGameUIViewCheck();
        return true;
    }

    private findNearestMergeHintPair() {
        const board = this.host.getBoard();
        if (!board || board.length === 0) {
            return undefined;
        }
        const targetChesses = this.host.gameCreateType === 'normal' ? getUIGameIdleOrderTargetChesses() : [];
        const chessTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
        const itemTable = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
        const pieces: { coord: BoardCellCoord; piece: PieceJson; pos: cc.Vec2 }[] = [];
        board.forEach((row, y) => {
            row?.forEach((piece, x) => {
                const coord = { x, y };
                if (this.host.isPendingOrderBoardCoord(coord) || !this.canPlayMergeHintPiece(piece)) {
                    return;
                }
                const pos = this.host.getBoardCellPosition(x, y) || cc.v2(x * PieceWidth, -y * PieceHigh);
                pieces.push({ coord, piece, pos });
            });
        });

        let nearest:
            | {
                  first: BoardCellCoord;
                  second: BoardCellCoord;
                  firstPos: cc.Vec2;
                  secondPos: cc.Vec2;
                  distanceSq: number;
                  targetLevel: number;
                  priority: number;
              }
            | undefined;
        for (let i = 0; i < pieces.length; i++) {
            for (let j = i + 1; j < pieces.length; j++) {
                const first = pieces[i];
                const second = pieces[j];
                if (!this.canPlayMergeHintPair(first.piece, second.piece)) {
                    continue;
                }
                const itemId = Number(first.piece.item);
                const chess = chessTable.get(itemId);
                const targetLevel =
                    first.piece.item === second.piece.item
                        ? targetChesses.reduce(
                              (level, target) =>
                                  Math.max(
                                      level,
                                      chess?.series === target.series ? getGuideTargetMergeLevel(chess, target) : -1,
                                  ),
                              -1,
                          )
                        : -1;
                const isGenerator = itemTable.get(itemId)?.cate === ItemCate.Generator;
                const priority =
                    this.host.gameCreateType === 'normal' ? (isGenerator ? 2 : targetLevel >= 0 ? 1 : 0) : 0;
                const dx = second.pos.x - first.pos.x;
                const dy = second.pos.y - first.pos.y;
                const distanceSq = dx * dx + dy * dy;
                if (
                    !nearest ||
                    priority > nearest.priority ||
                    (priority === nearest.priority && targetLevel > nearest.targetLevel) ||
                    (priority === nearest.priority &&
                        targetLevel === nearest.targetLevel &&
                        distanceSq < nearest.distanceSq)
                ) {
                    nearest = {
                        first: first.coord,
                        second: second.coord,
                        firstPos: first.pos,
                        secondPos: second.pos,
                        distanceSq,
                        targetLevel,
                        priority,
                    };
                }
            }
        }
        return nearest;
    }

    private getMergeHintOffset(fromPos: cc.Vec2, toPos: cc.Vec2) {
        const dx = toPos.x - fromPos.x;
        const dy = toPos.y - fromPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance <= 0) {
            return cc.v2();
        }
        const offset = 10;
        return cc.v2((dx / distance) * offset, (dy / distance) * offset);
    }

    private scheduleMergeHintReplay(delay = this.mergeHintLoopInterval) {
        this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
        if ((this.host.gameCreateType === 'mist' && !this.currentMergeHintPair) || !cc.isValid(this.host.owner.node)) {
            return;
        }
        this.host.owner.scheduleOnce(this.replayCurrentMergeHintCallback, delay);
    }

    private replayCurrentMergeHint() {
        this.host.owner.unschedule(this.replayCurrentMergeHintCallback);
        if (this.host.gameCreateType === 'normal') {
            this.runIdleHint();
            return;
        }
        if (!this.currentMergeHintPair) {
            return;
        }
        if (!this.ensureOnlyGameUIView()) {
            return;
        }
        if (this.host.isBusy()) {
            this.scheduleMergeHintReplay(this.mergeHintLoopInterval);
            return;
        }
        if (!this.playCurrentMergeHintPair(this.currentMergeHintPair)) {
            this.playNearestMergeHint();
        }
    }

    private playCurrentMergeHintPair(pair: MergeHintPairState) {
        this.clearEffect();
        const firstNode = this.host.getItemNode(pair.first.x, pair.first.y);
        const secondNode = this.host.getItemNode(pair.second.x, pair.second.y);
        if (!firstNode || !secondNode || !cc.isValid(firstNode) || !cc.isValid(secondNode)) {
            return false;
        }
        const firstKey = this.getTransitionKey(pair.first.x, pair.first.y);
        const secondKey = this.getTransitionKey(pair.second.x, pair.second.y);
        this.playMergeHintNodeEffect(firstKey, firstNode, {
            offset: pair.firstOffset,
            onCycleFinished: this.host.gameCreateType === 'normal' ? () => this.recordIdleHintCycle(4) : undefined,
        });
        this.playMergeHintNodeEffect(secondKey, secondNode, { offset: pair.secondOffset });
        this.playMergeHintNodeEffect(`${firstKey}:itemIcon`, this.host.getTopItemIconNode(pair.first.x, pair.first.y), {
            offset: pair.firstOffset,
        });
        this.playMergeHintNodeEffect(
            `${secondKey}:itemIcon`,
            this.host.getTopItemIconNode(pair.second.x, pair.second.y),
            { offset: pair.secondOffset },
        );
        this.bindMergeHintDismissTouch();
        if (this.host.gameCreateType === 'mist') this.scheduleMergeHintReplay();
        return true;
    }

    private playMergeHintNodeEffect(
        key: string,
        node: cc.Node | undefined,
        options: { offset: cc.Vec2; onCycleFinished?: () => void },
    ) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        if (this.isTopItemIconNode(node)) {
            this.resetTopItemIconTransform(node);
            return;
        }
        this.resetFormalBoardItemPosition(node);
        const baseX = node.x;
        const baseY = node.y;
        const parent = node.parent;
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        const opacity = node.opacity > 0 ? node.opacity : 255;
        node.opacity = opacity;
        node.setScale(1, 1);
        const state: MergeHintNodeState = {
            node,
            x: baseX,
            y: baseY,
            opacity,
        };
        this.mergeHintNodeStates.set(key, state);
        const { offset, onCycleFinished } = options;
        const smallHintLoop = cc
            .tween()
            .to(
                0.24,
                {
                    x: baseX + offset.x,
                    y: baseY + offset.y,
                    scaleX: 1.16,
                    scaleY: 1.16,
                },
                { easing: 'sineInOut' },
            )
            .delay(0.2)
            .to(
                0.24,
                {
                    x: baseX,
                    y: baseY,
                    scaleX: 1,
                    scaleY: 1,
                },
                { easing: 'sineInOut' },
            )
            .delay(0.06);
        const cycle = cc.tween().repeat(3, smallHintLoop).delay(1.2);
        if (onCycleFinished) cycle.call(onCycleFinished);
        cc.tween(node).repeatForever(cycle).start();
    }

    private bindMergeHintDismissTouch() {
        const root = UIManager.Instance?.uiRoot;
        if (!root || !cc.isValid(root) || this.mergeHintDismissRoot === root) {
            return;
        }
        this.unbindMergeHintDismissTouch();
        root.on(cc.Node.EventType.TOUCH_START, this.dismissMergeHintOnTouchCallback, this, true);
        this.mergeHintDismissRoot = root;
    }

    private unbindMergeHintDismissTouch() {
        const root = this.mergeHintDismissRoot;
        if (root && cc.isValid(root)) {
            root.off(cc.Node.EventType.TOUCH_START, this.dismissMergeHintOnTouchCallback, this, true);
        }
        this.mergeHintDismissRoot = undefined;
    }

    private dismissMergeHintOnTouch() {
        this.idleHintStepIndex = 0;
        this.idleHintCycleCount = 0;
        if (this.currentMergeHintPair?.kind === 'halfMask') {
            this.stopLoop();
            this.clearEffect();
            this.halfMaskHintPending = true;
            this.waitingForOnlyGameUIView = true;
            this.scheduleGameUIViewCheck();
            return;
        }
        if (this.host.gameCreateType === 'mist' && this.mergeHintNodeStates.size === 0) {
            return;
        }
        this.scheduleNearestMergeHint(this.mergeHintLoopInterval);
    }

    private getTransitionKey(x: number, y: number) {
        return `${y}-${x}`;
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
        cc.Tween.stopAllByTarget(node);
        node.setPosition(0, 0);
        node.setContentSize(0, 0);
        node.setScale(1, 1);
        node.opacity = 255;
    }
}

const GuideTriggerActivityId = 13; //好评如潮活动id
const GuideTriggerDailyTaskRewardItemId = 10008;
const GuideTriggerBubbleHandOffsetY = -55;
const GuideTargetLoadErrorMaxAttempts = 3;
const GuideTargetLoadErrorRetryInterval = 1;
const GuideTargetReadyTimeoutMs = 2000;

export type UIGameGuideOpenData = {
    id: number;
    guideTable: UIGameGuideTableType | number;
    clientGuideId?: number;
    guideTriggerCount?: number;
    targetGitemid?: number;
    targetGuid?: number;
    bubbleTargetReady?: boolean;
    idleTargetHint?: UIGameIdleHintTarget;
    highestGeneratorHint?: UIGameHighestGeneratorHint;
    generatorUpgradeConfirm?: boolean;
};

export default class UIGameGuideUICtrl extends UIComponent {
    private generatorUpgradeConfirmGuide?: GeneratorUpgradeConfirmGuide;
    /** 保留确认手势对应的新手步骤或触发引导来源。 */
    private generatorUpgradeConfirmContext?: { guideId: number; guideTriggerId: number };
    private static idleTargetHintRequested?: UIGameIdleHintTarget;
    private guide = 0;
    private guideTrigger = 0;
    private guidePortrait = new GuidePortrait();
    private guideTriggerCount = 0;
    private guideTargetWaitToken = 0;
    private guideTargetWaitState?: GuideTargetWaitState;
    private tbGuide = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuide();
    private tbGuidetrigger = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTrigger();
    private tbChess = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
    private tbGeneratorList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorDataList();
    private tbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private currentGuideHandCells: BoardCellCoord[] = [];
    private currentGuideMergeCells: BoardCellCoord[] = [];
    private pendingGuideMergeRequest?: PendingGuideMergeRequest;
    private maskTypeBlockers: cc.Node[] = [];
    private shouzhiClickBaseStates = new Map<
        cc.Node,
        { x: number; y: number; scaleX: number; scaleY: number; opacity: number }
    >();
    private guideOrderProxyNode?: cc.Node;
    private guideOrderOriginalButton?: cc.Node;
    private guideOrderProxyOrderGuid = 0;
    private guideOrderProxyClickLocked = false;
    private guideOrderWaitBlocker?: cc.Node;
    private guideBagProxyNode?: cc.Node;
    private guideBagOriginalNode?: cc.Node;
    private guideBoardItemProxyNode?: cc.Node;
    private guideBoardItemOriginalNode?: cc.Node;
    private guideTriggerMaxEnergyReported = false;
    private guideTriggerCoinTargetCoord?: BoardCellCoord;
    private guideTriggerCoinCloseCallback?: () => void;
    private guideBoardItemMaskTargetNode?: cc.Node;
    private guideSpeedProxyNode?: cc.Node;
    private guideSpeedOriginalNode?: cc.Node;
    private guideSpeedProxyClickLocked = false;
    private guideTriggerFeedNode?: cc.Node;
    private guideTriggerFeedClickNode?: cc.Node;
    private guideTriggerOrderNode?: cc.Node;
    private guideTriggerOrderIconGuid = 0;
    private guideTriggerOrderIconLocked = false;
    private guideTriggerAirDetailNodes: cc.Node[] = [];
    private readonly guideTriggerBubbleState: {
        targetGitemid: number;
        targetGuid: number;
        readyGitemid: number;
        nodes: cc.Node[];
        targetItemNode?: cc.Node;
        clickLocked: boolean;
        speedTimeNode?: cc.Node;
        speedTimeWasActive?: boolean;
    } = {
        targetGitemid: 0,
        targetGuid: 0,
        readyGitemid: 0,
        nodes: [],
        clickLocked: false,
    };
    private readonly guideTriggerBoardDetailState: {
        targetGitemid: number;
        targetGuid: number;
        targetItemId: number;
        nodes: cc.Node[];
        targetItemNode?: cc.Node;
        clickLocked: boolean;
        originalDetailClickNode?: cc.Node;
    } = {
        targetGitemid: 0,
        targetGuid: 0,
        targetItemId: 0,
        nodes: [],
        clickLocked: false,
    };
    private readonly guideTriggerSpeedState: {
        node?: cc.Node;
        clickLocked: boolean;
        detailOpened: boolean;
        completionStage: 'idle' | 'guideSubmitting' | 'guideCompleted' | 'speedSubmitting';
    } = {
        clickLocked: false,
        detailOpened: false,
        completionStage: 'idle',
    };
    private readonly guideTriggerTaskDetailState: {
        node?: cc.Node;
        originalNode?: cc.Node;
        loadingPending: boolean;
    } = { loadingPending: false };
    private idleTargetHint?: UIGameIdleHintTarget;
    private clientGuide?: { id: number; target?: cc.Node; inputRoot?: cc.Node };
    private readonly guideTriggerFeedbackState: {
        maskActive: boolean;
        skinClicked: boolean;
        animating: boolean;
        token: number;
        reported: boolean;
        rewardsHidden: boolean;
        popupNode?: cc.Node;
    } = { maskActive: false, skinClicked: false, animating: false, token: 0, reported: false, rewardsHidden: false };
    private idleTargetHintNode?: cc.Node;
    private idleTargetHintCycleCallback?: () => void;
    private leftGroupGuideClickFollow?: { nodes: cc.Node[]; refreshPosition: () => void };
    private highestGeneratorHint?: UIGameHighestGeneratorHint;
    private readonly closeHighestGeneratorHintAfterAnimation = () => this.closeHighestGeneratorHint();
    private readonly closeHighestGeneratorHintOnOperation = () => this.closeHighestGeneratorHint();

    public static requestIdleTargetHint(target: UIGameIdleHintTarget) {
        UIGameGuideUICtrl.idleTargetHintRequested = target;
    }

    public static cancelIdleTargetHint() {
        UIGameGuideUICtrl.idleTargetHintRequested = undefined;
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        guideView?.getComponent(UIGameGuideUICtrl)?.closeIdleTargetHint();
    }

    onLoad() {
        super.onLoad();
        const guideScale = this.isPcGame() ? 0.8 : 1;
        this.getChildByUrl('overlay').setScale(guideScale);
        this.getChildByUrl('click').setScale(guideScale);
        this.addUIEventListener(UIEventName.refreshGuide, this.onRefreshGuide, this);
        this.addUIEventListener(UIEventName.GuideActionsChanged, this.onGuideActionsChanged, this);
        this.addUIEventListener(UIEventName.UIGameGuide_MergeRequestStarted, this.onGuideMergeRequestStarted, this);
        this.addUIEventListener(UIEventName.UIGameGuide_MergeRequestFinished, this.onGuideMergeRequestFinished, this);
        this.addUIEventListener(UIEventName.UIGame_orderRewardFailed, this.onGuideOrderRewardFailed, this);
        this.addUIEventListener(UIEventName.UIGameGuide_GuideTriggerNext, this.onGuideTriggerNext, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerRequestFinished, this);
        this.addUIEventListener(UIEventName.UIGame_setSpeedBack, this.onGuideTriggerSpeedChanged, this);
        this.addUIEventListener(UIEventName.UIGame_setSpeedFailed, this.onGuideTriggerSpeedFailed, this);
        this.addUIEventListener(UIEventName.UIGameGuide_BubbleTargetReady, this.onGuideTriggerBubbleTargetReady, this);
        this.addUIEventListener(
            UIEventName.UIGameGuide_AirDetailTargetReady,
            this.onGuideTriggerAirDetailTargetReady,
            this,
        );
        this.addUIEventListener(UIEventName.UIGame_setBottomDetail, this.onGuideTriggerBoardPiecePressed, this);
        this.addUIEventListener(UIEventName.UIGame_timeOutShow, this.onGameTimerUpdated, this);
        this.addUIEventListener(UIEventName.UIGame_orderRenderFinished, this.onOrderRenderFinished, this);
        this.addUIEventListener(UIEventNameM.GAMECHANGE, this.onGameBoardChanged, this);
    }

    protected onDestroy(): void {
        this.clearClientGuide();
        this.idleTargetHintCycleCallback = undefined;
        this.clearGuideTriggerFeedbackTransition();
        this.clearLeftGroupGuideClickFollow();
        this.generatorUpgradeConfirmGuide?.clear();
        this.generatorUpgradeConfirmGuide = undefined;
        this.generatorUpgradeConfirmContext = undefined;
        this.guidePortrait.dispose();
        const shouldResumeIdleHint = !!this.highestGeneratorHint;
        this.unbindHighestGeneratorHintOperation();
        this.unschedule(this.closeHighestGeneratorHintAfterAnimation);
        this.cancelGuideTargetWait();
        this.currentGuideHandCells = [];
        this.currentGuideMergeCells = [];
        this.pendingGuideMergeRequest = undefined;
        this.clearActivityOrderGuidePresentation();
        this.clearOrderItemDetailGuidePresentation();
        this.clearOrderNoticePresentation();
        this.getComponent(TriggerWarehouse)?.clearStep();
        this.getComponent(TriggerFactory)?.clearStep();
        this.getComponent(TriggerFireDetail)?.clearStep();
        this.getComponent(TriggerOrderFireReward)?.clearStep();
        if (this.idleTargetHint) {
            UIGameGuideUICtrl.idleTargetHintRequested = undefined;
            this.idleTargetHint = undefined;
            this.idleTargetHintNode = undefined;
        }
        this.highestGeneratorHint = undefined;
        this.finishGuideTriggerTaskDetailLoading();
        this.setFeedBackGuideTriggering(false);
        this.clearGuideTriggerFeedNode();
        this.clearGuideTriggerOrderNode();
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerBubbleNodes(true);
        this.clearGuideTriggerBoardDetailNodes(true);
        this.clearGuideTriggerSpeedTarget();
        this.destroyGuideTriggerSpeedGuide();
        this.destroyGuideTriggerSpeedDetail();
        this.clearGuideTriggerTaskDetailNode();
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideTriggerCoinInteraction();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.hideMaskTypeBlockers();
        this.emitUI(UIEventName.UIGameGuide_Closed);
        if (shouldResumeIdleHint) {
            this.resumeIdleHintAfterHighestGeneratorHint();
        }
        super.onDestroy();
    }

    initData(data?: UIGameGuideOpenData) {
        this.clearClientGuide();
        const isFeedbackTrigger =
            Number(data?.id) === 1 &&
            (data?.guideTable === UIGameGuideTable.TBGuideTrigger || Number(data?.guideTable) === 1);
        if (isFeedbackTrigger) {
            this.node.zIndex = LayerZIndex.TopOverlay;
            if (this.guideTrigger !== 1) this.guideTriggerFeedbackState.reported = false;
            this.guideTriggerFeedbackState.token++;
            this.guideTriggerFeedbackState.skinClicked = false;
            this.guideTriggerFeedbackState.animating = false;
            this.setGuideTriggerFeedbackTransitionMask(true);
            this.setGuideTriggerFeedbackRewardsHidden(Number(data?.guideTriggerCount || 0) < 2);
        } else {
            this.clearGuideTriggerFeedbackTransition();
        }
        this.clearLeftGroupGuideClickFollow();
        this.generatorUpgradeConfirmGuide?.clear();
        this.generatorUpgradeConfirmGuide = undefined;
        this.generatorUpgradeConfirmContext = undefined;
        this.cancelGuideTargetWait();
        this.clearActivityOrderGuidePresentation();
        this.clearOrderItemDetailGuidePresentation();
        this.getComponent(TriggerWarehouse)?.clearStep();
        this.getComponent(TriggerFactory)?.clearStep();
        this.getComponent(TriggerFireDetail)?.clearStep();
        this.getComponent(TriggerOrderFireReward)?.clearStep();
        if (!data) {
            this.destroyGuideView();
            return;
        }
        if (data.clientGuideId) {
            this.showClientGuide(data.clientGuideId);
            return;
        }
        if (data.generatorUpgradeConfirm) {
            this.showGeneratorUpgradeConfirm(data);
            return;
        }
        if (data.highestGeneratorHint) {
            this.refreshHighestGeneratorHint(data.highestGeneratorHint);
            return;
        }
        if (data.idleTargetHint) {
            if (UIGameGuideUICtrl.idleTargetHintRequested !== data.idleTargetHint) {
                this.destroyGuideView();
                return;
            }
            this.refreshIdleTargetHint(data.idleTargetHint);
            return;
        }
        UIGameGuideUICtrl.idleTargetHintRequested = undefined;
        this.idleTargetHint = undefined;
        this.idleTargetHintNode = undefined;
        this.idleTargetHintCycleCallback = undefined;
        this.highestGeneratorHint = undefined;
        const guide = Number(data.id || 0);
        if (guide !== GuideTriggerMaxEnergyID || this.guideTrigger !== GuideTriggerMaxEnergyID) {
            this.guideTriggerMaxEnergyReported = false;
        }
        const isGuideTriggerTable =
            data.guideTable === UIGameGuideTable.TBGuideTrigger || Number(data.guideTable) === 1;
        const isTbGuideTable = data.guideTable === UIGameGuideTable.TBGuide || Number(data.guideTable) === 0;
        const waitsForTaskDetail =
            isGuideTriggerTable &&
            guide === GuideTriggerDailyTaskID &&
            Math.max(0, Number(data.guideTriggerCount || 0)) === 0;
        if (!waitsForTaskDetail) {
            this.finishGuideTriggerTaskDetailLoading();
        }
        this.guideTriggerTaskDetailState.loadingPending = waitsForTaskDetail;

        if (isGuideTriggerTable) {
            const playerManager = PlayerManager.getInstance();
            if (!this.isGuideTriggerUnlocked(guide)) {
                this.destroyGuideView();
                return;
            }

            const hasGuideTrigger = playerManager.guideTrigger.some(id => Number(id) === guide);
            const continuesLocallyTriggeredIceGuide =
                guide === GuideTriggerIceID &&
                this.guideTrigger === guide &&
                Math.max(0, Number(data.guideTriggerCount || 0)) > 0;
            const continuesCompletedCoinGuide =
                guide === GuideTriggerAnimalCoinMergeID &&
                this.guideTrigger === guide &&
                Math.max(0, Number(data.guideTriggerCount || 0)) === 1;
            const continuesCompletedOrderFireGuide =
                guide === GuideTriggerOrderFireRewardID &&
                this.guideTrigger === guide &&
                Math.max(0, Number(data.guideTriggerCount || 0)) === 1;
            if (
                !hasGuideTrigger &&
                !continuesLocallyTriggeredIceGuide &&
                !continuesCompletedCoinGuide &&
                !continuesCompletedOrderFireGuide &&
                !(
                    guide === 1 &&
                    this.guideTrigger === 1 &&
                    Number(data.guideTriggerCount) === 3 &&
                    this.guideTriggerFeedbackState.reported
                )
            ) {
                this.destroyGuideView();
                return;
            }

            this.guideTrigger = guide;
            this.guideTriggerCount = Math.max(0, Number(data.guideTriggerCount || 0));
            if (guide === GuideTriggerBubbleID && Number(data.targetGitemid || 0) > 0) {
                const targetGitemid = Number(data.targetGitemid);
                this.guideTriggerBubbleState.targetGitemid = targetGitemid;
                this.guideTriggerBubbleState.targetGuid = Number(
                    data.targetGuid || this.guideTriggerBubbleState.targetGuid || 0,
                );
                if (data.bubbleTargetReady !== false) {
                    this.guideTriggerBubbleState.readyGitemid = targetGitemid;
                } else if (this.guideTriggerBubbleState.readyGitemid !== targetGitemid) {
                    this.guideTriggerBubbleState.readyGitemid = 0;
                }
            } else if (
                (guide === GuideTriggerIceID || guide === GuideTriggerGeneratorDetailID) &&
                Number(data.targetGitemid || 0) > 0
            ) {
                this.guideTriggerBoardDetailState.targetGitemid = Number(data.targetGitemid);
                this.guideTriggerBoardDetailState.targetGuid = Number(
                    data.targetGuid || this.guideTriggerBoardDetailState.targetGuid || 0,
                );
                this.guideTriggerBoardDetailState.targetItemId =
                    guide === GuideTriggerGeneratorDetailID
                        ? Number(this.guideModel.getGuideTriggerStepData(guide, 1)?.value || 0)
                        : 0;
                if (!this.hasGuideTriggerBoardDetailTargetInBoard()) {
                    this.destroyGuideView();
                    return;
                }
            } else if (
                guide !== GuideTriggerBubbleID &&
                guide !== GuideTriggerIceID &&
                guide !== GuideTriggerGeneratorDetailID
            ) {
                this.guideTriggerBubbleState.targetGitemid = 0;
                this.guideTriggerBubbleState.targetGuid = 0;
                this.guideTriggerBubbleState.readyGitemid = 0;
                this.guideTriggerBoardDetailState.targetGitemid = 0;
                this.guideTriggerBoardDetailState.targetGuid = 0;
                this.guideTriggerBoardDetailState.targetItemId = 0;
            }
            const guideData = this.tbGuidetrigger.get(guide);
            const guideTriggerData = guideData?.guidetrigger?.[this.guideTriggerCount];
            if (
                !guideTriggerData ||
                !this.isSupportedGameGuideTriggerStep(
                    guide,
                    this.guideTriggerCount,
                    Number(guideTriggerData.prefab || 0),
                )
            ) {
                this.destroyGuideView();
                return;
            }

            this.setFeedBackGuideTriggering(true);
            if (waitsForTaskDetail || guide === GuideTriggerOrderNoticeID || guide === GuideTriggerMaxEnergyID) {
                this.hideOverlay();
            } else {
                this.refreshOverlay(guideTriggerData);
            }
            this.refreshGuideTriggerAction();
            return;
        }

        if (isTbGuideTable) {
            this.guideTrigger = 0;
            this.guideTriggerCount = 0;
            this.setFeedBackGuideTriggering(false);
            this.guide = guide;
            const guideData = this.tbGuide.get(guide);
            if (!guideData || Number(guideData.prefab || 0) !== 1) {
                this.destroyGuideView();
                return;
            }
            if (Number(guideData.cate || 0) === 6) {
                const targetItemId = Number(guideData.value || 0);
                if (!targetItemId) {
                    this.destroyGuideView();
                    return;
                }
            }

            this.refreshOverlay(guideData);
            this.refreshGuideAction();
            return;
        }

        this.destroyGuideView();
    }

    private isGuideTriggerUnlocked(guideTriggerId: number): boolean {
        const playerLevel = Number(PlayerManager.getInstance().level || 0);
        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        if (guideTriggerId === 1) {
            const activityLevel = Number(jsonService.getTbActivityData(GuideTriggerActivityId)?.level);
            return playerLevel >= (isNaN(activityLevel) ? 3 : activityLevel);
        }
        if (guideTriggerId === GuideTriggerDailyTaskID) {
            return jsonService.isModelOpen(playerLevel, LevelLock.task);
        }
        if (guideTriggerId === GuideTriggerSlothOrderID) {
            return playerLevel >= (jsonService.getTbActivityData(GuideTriggerSlothOrderActivityID)?.level ?? Infinity);
        }
        if (guideTriggerId === GuideTriggerSpeedDetailID) {
            return playerLevel >= (jsonService.getTbSpeed().get(2)?.level ?? Infinity);
        }
        if (guideTriggerId === GuideTriggerSpeedBoost4ID) {
            return playerLevel >= (jsonService.getTbSpeed().get(4)?.level ?? Infinity);
        }
        if (guideTriggerId === GuideTriggerWarehouseID) {
            return this.guideModel.isWarehouseGuideUnlocked();
        }
        if (guideTriggerId === GuideTriggerFactoryID) {
            return this.gameModel.factoryOpen;
        }
        return true;
    }

    private isSupportedGameGuideTriggerStep(guideTriggerId: number, guideTriggerCount: number, prefab: number) {
        return (
            (guideTriggerId === 1 && guideTriggerCount >= 0 && guideTriggerCount <= 3) ||
            (guideTriggerId === GuideTriggerWarehouseID && guideTriggerCount <= 2) ||
            (guideTriggerId === GuideTriggerFireDetailID && guideTriggerCount <= 1) ||
            (guideTriggerId === GuideTriggerOrderFireRewardID && guideTriggerCount <= 1) ||
            prefab === 1 ||
            guideTriggerId === GuideTriggerDailyTaskID ||
            guideTriggerId === GuideTriggerSlothOrderID ||
            guideTriggerId === GuideTriggerAirDetailID ||
            guideTriggerId === GuideTriggerSpeedDetailID ||
            guideTriggerId === GuideTriggerSpeedBoost4ID ||
            ((guideTriggerId === GuideTriggerBubbleID ||
                guideTriggerId === GuideTriggerIceID ||
                guideTriggerId === GuideTriggerGeneratorDetailID) &&
                guideTriggerCount <= 1)
        );
    }

    private destroyGuideView() {
        this.clearClientGuide();
        this.clearGuideTriggerFeedbackTransition();
        this.generatorUpgradeConfirmGuide?.clear();
        this.generatorUpgradeConfirmGuide = undefined;
        this.generatorUpgradeConfirmContext = undefined;
        const shouldResumeIdleHint = !!this.highestGeneratorHint;
        this.unbindHighestGeneratorHintOperation();
        this.unschedule(this.closeHighestGeneratorHintAfterAnimation);
        this.cancelGuideTargetWait();
        this.currentGuideHandCells = [];
        this.currentGuideMergeCells = [];
        this.pendingGuideMergeRequest = undefined;
        this.clearActivityOrderGuidePresentation();
        this.clearOrderItemDetailGuidePresentation();
        this.clearOrderNoticePresentation();
        this.getComponent(TriggerWarehouse)?.clearStep();
        this.getComponent(TriggerFactory)?.clearStep();
        this.getComponent(TriggerFireDetail)?.clearStep();
        this.getComponent(TriggerOrderFireReward)?.clearStep();
        if (this.idleTargetHint) {
            UIGameGuideUICtrl.idleTargetHintRequested = undefined;
            this.idleTargetHint = undefined;
            this.idleTargetHintNode = undefined;
            this.idleTargetHintCycleCallback = undefined;
        }
        this.highestGeneratorHint = undefined;
        this.finishGuideTriggerTaskDetailLoading();
        this.setFeedBackGuideTriggering(false);
        this.clearGuideTriggerFeedNode();
        this.clearGuideTriggerOrderNode();
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerBubbleNodes(true);
        this.clearGuideTriggerBoardDetailNodes(true);
        this.clearGuideTriggerSpeedTarget();
        this.destroyGuideTriggerSpeedGuide();
        this.destroyGuideTriggerSpeedDetail();
        this.clearGuideTriggerTaskDetailNode();
        this.hideOverlay();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideShouzhiGuide();
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideTriggerCoinInteraction();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.guideOrderProxyClickLocked = false;
        this.guideModel.clearGuideInteractionRule();
        if (shouldResumeIdleHint) {
            this.resumeIdleHintAfterHighestGeneratorHint();
        }
        UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
    }

    private waitForGuideTarget(tryReady: (attempt: number) => boolean, options: GuideTargetWaitOptions = {}): void {
        this.cancelGuideTargetWait();
        const state: GuideTargetWaitState = {
            token: ++this.guideTargetWaitToken,
            attempt: 0,
            loadErrorAttempts: 0,
            startedAt: Date.now(),
            readyTimeoutMs: options.readyTimeoutMs ?? (this.isOrderCloneGuideStep() ? 3500 : GuideTargetReadyTimeoutMs),
            suspendInteraction: options.suspendInteraction !== false,
            closeOnTimeout: options.closeOnTimeout !== false,
            guideId: this.guide,
            guideTriggerId: this.guideTrigger,
            guideTriggerStep: this.guideTriggerCount,
            tryReady,
            onTimeout: options.onTimeout,
        };
        this.guideTargetWaitState = state;
        this.runGuideTargetWait(state);
    }

    private runGuideTargetWait(state: GuideTargetWaitState): void {
        if (!this.isGuideTargetWaitCurrent(state)) {
            return;
        }

        state.attempt++;
        if (state.suspendInteraction) {
            this.suspendGuideTargetInteraction();
        }
        let ready = false;
        let loadError = false;
        try {
            ready = state.tryReady(state.attempt);
        } catch {
            loadError = true;
            state.loadErrorAttempts++;
        }

        if (!this.isGuideTargetWaitCurrent(state)) {
            return;
        }
        if (ready) {
            this.guideTargetWaitState = undefined;
            if (this.isOrderCloneGuideStep()) {
                const data = this.guideTrigger
                    ? this.tbGuidetrigger.get(this.guideTrigger)?.guidetrigger?.[this.guideTriggerCount]
                    : this.tbGuide.get(this.guide);
                if (data) this.refreshOverlay(data);
            }
            if (state.suspendInteraction) {
                this.restoreGuideTargetInteraction();
            }
            if (state.guideTriggerId === 1) {
                this.setGuideTriggerFeedbackTransitionMask(false);
                if (state.guideTriggerStep === 3 && !this.guideTriggerFeedbackState.reported) {
                    this.guideTriggerFeedbackState.reported = true;
                    this.guideModel.netGuideTrigger(1);
                }
            }
            return;
        }
        if (state.suspendInteraction) {
            this.suspendGuideTargetInteraction();
        }
        if (this.isOrderCloneGuideStep()) {
            this.hideOverlay();
            ['mask', 'maskB', 'maskType', 'maskNull'].forEach(name => this.hideGuideMask(name));
            this.hideShouzhiGuide();
        }
        if (
            (loadError && state.loadErrorAttempts >= GuideTargetLoadErrorMaxAttempts) ||
            (!loadError && Date.now() - state.startedAt >= state.readyTimeoutMs)
        ) {
            this.guideTargetWaitState = undefined;
            if (state.onTimeout) {
                state.onTimeout();
                return;
            }
            if (state.closeOnTimeout) {
                this.closeGuideAfterTargetLoadFailure();
            }
            return;
        }

        this.scheduleGuideTargetRetry(state, loadError ? GuideTargetLoadErrorRetryInterval : 0);
    }

    private scheduleGuideTargetRetry(state: GuideTargetWaitState, delay: number): void {
        const retryCallback = () => {
            if (state.retryCallback !== retryCallback) {
                return;
            }
            state.retryCallback = undefined;
            this.runGuideTargetWait(state);
        };
        state.retryCallback = retryCallback;
        this.scheduleOnce(retryCallback, delay);
    }

    private suspendGuideTargetInteraction(): void {
        this.hideShouzhiGuide();
        ['mask', 'maskB', 'maskType', 'maskNull'].forEach(maskName => {
            this.getChildByUrl(maskName)?.targetOff(this);
        });
    }

    private restoreGuideTargetInteraction(): void {
        const maskNode = this.getChildByUrl('maskB');
        if (maskNode?.active) {
            this.refreshGuideMaskClick('maskB', maskNode);
        }
    }

    private isGuideTargetWaitCurrent(state: GuideTargetWaitState): boolean {
        return (
            this.guideTargetWaitState === state &&
            state.token === this.guideTargetWaitToken &&
            cc.isValid(this.node) &&
            this.guide === state.guideId &&
            this.guideTrigger === state.guideTriggerId &&
            this.guideTriggerCount === state.guideTriggerStep
        );
    }

    private cancelGuideTargetWait(): void {
        const state = this.guideTargetWaitState;
        this.guideTargetWaitState = undefined;
        this.guideTargetWaitToken++;
        if (state?.retryCallback) {
            this.unschedule(state.retryCallback);
            state.retryCallback = undefined;
        }
    }

    private closeGuideAfterTargetLoadFailure(): void {
        const guideTriggerId = this.guideTrigger;
        this.cancelGuideTargetWait();
        if (guideTriggerId === GuideTriggerAnimalCoinMergeID && this.guideTriggerCount === 1) {
            this.destroyGuideView();
            return;
        }
        if (guideTriggerId > 0) {
            const action = this.guideModel.buildGuideAction(guideTriggerId);
            this.guideModel.disableGuideTriggerForCurrentSession(guideTriggerId);
            this.destroyGuideView();
            this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: guideTriggerId });
            if (guideTriggerId !== 1 && guideTriggerId !== GuideTriggerFactoryID) {
                this.guideModel.netGuideTrigger(guideTriggerId, action);
            }
            return;
        }

        if (this.guide > 0) {
            this.guideModel.disableLinearGuideForCurrentSession();
        }
        this.destroyGuideView();
    }

    private clearActivityOrderGuidePresentation() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameNode && cc.isValid(gameNode, true)) {
            gameNode.getComponent(TriggerActivityOrder)?.clearPresentation(this.node);
        }
    }

    private clearOrderItemDetailGuidePresentation() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameNode && cc.isValid(gameNode, true)) {
            gameNode.getComponent(TriggerOrderItemDetail)?.clearPresentation(this.node);
        }
    }

    private clearOrderNoticePresentation() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameNode && cc.isValid(gameNode, true)) {
            gameNode.getComponent(TriggerOrderNotice)?.clearPresentation(this.node);
        }
    }

    private refreshGuideTriggerAction() {
        if (this.requiresAvailableGuideBoardCell() && !this.hasAvailableGuideBoardCell()) {
            this.destroyGuideView();
            return;
        }
        this.clearActivityOrderGuidePresentation();
        this.clearOrderItemDetailGuidePresentation();
        this.clearOrderNoticePresentation();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideShouzhiGuide();
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideTriggerCoinInteraction();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.clearGuideTriggerFeedNode();
        const preserveSlothOrderClone =
            this.guideTrigger === GuideTriggerSlothOrderID &&
            this.guideTriggerCount > 0 &&
            !!this.guideTriggerOrderNode &&
            cc.isValid(this.guideTriggerOrderNode);
        if (!preserveSlothOrderClone) {
            this.clearGuideTriggerOrderNode();
        }
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerBubbleNodes(this.guideTrigger !== GuideTriggerBubbleID);
        this.clearGuideTriggerBoardDetailNodes(
            this.guideTrigger !== GuideTriggerIceID && this.guideTrigger !== GuideTriggerGeneratorDetailID,
        );
        this.clearGuideTriggerSpeedTarget();
        this.clearGuideTriggerTaskDetailNode();
        this.guideOrderProxyClickLocked = false;
        this.guideModel.clearGuideInteractionRule();
        if (this.guideTrigger === GuideTriggerOrderNoticeID) {
            const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
            const flow = gameNode?.getComponent(TriggerOrderNotice);
            if (!flow || this.guideTriggerCount !== 0) {
                this.destroyGuideView();
                return;
            }
            this.node.zIndex = LayerZIndex.TopOverlay;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
            this.hideOverlay();
            this.waitForGuideTarget(
                () =>
                    UIUtil.isOnlyUIView([UIName.UIGame, UIName.UIGameGuide]) &&
                    flow.show({
                        root: this.node,
                        showMask: () => {
                            this.showGuideMask('maskB');
                            const guideData = this.guideModel.getGuideTriggerStepData(GuideTriggerOrderNoticeID, 1);
                            if (guideData) this.refreshOverlay(guideData);
                        },
                        isEntryActive: getOrderContentEntryActive,
                        isChildActive: getOrderViewportChildActive,
                        centerTarget: node => this.prepareGuideOrderItemDetailTarget(node),
                        cloneTarget: node => {
                            const clone = this.cloneNodeToGuideContainer(node, {
                                refreshLayout: false,
                                preserveWorldScale: true,
                            });
                            if (clone) {
                                this.setGuideOrderProxyInteractable(clone, false, true);
                            }
                            return clone;
                        },
                        close: () => this.destroyGuideView(),
                    }),
                {
                    onTimeout: () => {
                        this.destroyGuideView();
                        this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: GuideTriggerOrderNoticeID });
                    },
                },
            );
            return;
        }
        if (GuideActivityOrderActions[this.guideTrigger]) {
            const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
            const flow = gameNode?.getComponent(TriggerActivityOrder);
            if (!flow || this.guideTriggerCount !== 0) {
                this.destroyGuideView();
                return;
            }
            this.node.zIndex = LayerZIndex.TopOverlay;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
            this.waitForGuideTarget(() =>
                flow.show(this.guideTrigger, {
                    root: this.node,
                    showMask: () => this.showGuideMask('maskB'),
                    centerTarget: node => {
                        if (this.guideTrigger === GuideTriggerOrderListActionID) {
                            const firstOrder = node.children.find(
                                child =>
                                    cc.isValid(child) &&
                                    getOrderContentEntryActive(child) &&
                                    this.getGuideOrderNodeGuid(child) > 0,
                            );
                            if (firstOrder) {
                                this.prepareGuideOrderFireRewardTarget(firstOrder);
                            }
                        } else {
                            this.prepareGuideOrderFireRewardTarget(node);
                        }
                    },
                    cloneTarget: node => {
                        const clone = this.cloneNodeToGuideContainer(node, {
                            refreshLayout: false,
                            preserveWorldScale: true,
                        });
                        if (clone) {
                            this.setGuideOrderProxyInteractable(clone, false, true);
                        }
                        return clone;
                    },
                    close: () => this.destroyGuideView(),
                }),
            );
            return;
        }
        if (this.guideTrigger === GuideTriggerOrderItemDetailID) {
            const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
            const flow = gameNode?.getComponent(TriggerOrderItemDetail);
            if (!flow || this.guideTriggerCount !== 0) {
                this.destroyGuideView();
                return;
            }
            this.node.zIndex = LayerZIndex.TopOverlay;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
            this.waitForGuideTarget(() =>
                flow.show({
                    root: this.node,
                    showMask: () => this.showGuideMask('maskB'),
                    centerTarget: node => this.prepareGuideOrderItemDetailTarget(node),
                    cloneTarget: node => {
                        const clone = this.cloneNodeToGuideContainer(node, {
                            refreshLayout: false,
                            preserveWorldScale: true,
                        });
                        if (clone) {
                            this.setGuideOrderProxyInteractable(clone, false, true);
                        }
                        return clone;
                    },
                    showClick: node => this.showGuideClickAtNode(node),
                    close: () => this.destroyGuideView(),
                }),
            );
            return;
        }
        if (this.guideTrigger === GuideTriggerOrderFireRewardID) {
            this.node.zIndex = LayerZIndex.TopOverlay;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
            const orderFireRewardGuide =
                this.getComponent(TriggerOrderFireReward) || this.addComponent(TriggerOrderFireReward);
            this.waitForGuideTarget(() =>
                orderFireRewardGuide.showStep({
                    getStep: () => (this.guideTrigger === GuideTriggerOrderFireRewardID ? this.guideTriggerCount : -1),
                    showMask: () => {
                        this.showGuideMask('maskB');
                        return this.getChildByUrl('maskB');
                    },
                    centerOrder: node => this.prepareGuideOrderFireRewardTarget(node),
                    cloneTarget: (node, options) => {
                        const clone = this.cloneNodeToGuideContainer(node, {
                            preserveWorldScale: options?.preserveWorldScale,
                        });
                        if (clone) {
                            this.setGuideOrderProxyInteractable(clone, false, true);
                        }
                        return clone;
                    },
                    playHand: node => this.playShouzhiAtNode(node),
                    hideHand: () => this.hideShouzhiGuide(),
                    closePopup: node => {
                        const popup = UIManager.Instance.GetUIView(UIName.UIFireChooseTip);
                        if (!node || popup === node) {
                            const ctrl = popup?.getComponent(UIFireChooseTipUICtrl);
                            if (ctrl) {
                                ctrl.closeWithAnimation();
                            } else {
                                UIManager.Instance.DestroyUIView(UIName.UIFireChooseTip);
                            }
                        }
                    },
                    close: () => this.destroyGuideView(),
                }),
            );
            return;
        }
        if (this.guideTrigger === GuideTriggerFireDetailID || this.guideTrigger === GuideTriggerFactoryID) {
            this.node.zIndex = LayerZIndex.TopOverlay;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
            const triggerId = this.guideTrigger;
            const isFactory = triggerId === GuideTriggerFactoryID;
            const flow = isFactory
                ? this.getComponent(TriggerFactory) || this.addComponent(TriggerFactory)
                : this.getComponent(TriggerFireDetail) || this.addComponent(TriggerFireDetail);
            this.waitForGuideTarget(() =>
                flow.showStep({
                    getStep: () => (this.guideTrigger === triggerId ? this.guideTriggerCount : -1),
                    showMask: name => {
                        if (name === 'maskNull') {
                            this.showGuideMaskNull();
                            return this.getMaskTypeInnerNode('maskNull');
                        }
                        this.showGuideMask('maskB');
                        return this.getChildByUrl('maskB');
                    },
                    cloneTarget: node => {
                        const clone = this.cloneNodeToGuideContainer(node);
                        if (clone) {
                            this.setGuideOrderProxyInteractable(clone, false, true);
                        }
                        return clone;
                    },
                    playHand: node => this.playShouzhiAtNode(node),
                    hideHand: () => this.hideShouzhiGuide(),
                    close: () => this.destroyGuideView(),
                }),
            );
            return;
        }
        if (this.guideTrigger === GuideTriggerWarehouseID) {
            const warehouseGuide = this.getComponent(TriggerWarehouse) || this.addComponent(TriggerWarehouse);
            this.waitForGuideTarget(() =>
                warehouseGuide.showStep({
                    getStep: () => (this.guideTrigger === GuideTriggerWarehouseID ? this.guideTriggerCount : -1),
                    showMask: () => {
                        this.showGuideMask('maskB');
                        return this.getChildByUrl('maskB');
                    },
                    showCutout: nodes => this.showGuideNodeCutout(nodes),
                    cloneTarget: node => {
                        const clone = this.cloneNodeToGuideContainer(node);
                        if (clone) {
                            this.setGuideOrderProxyInteractable(clone, false, true);
                        }
                        return clone;
                    },
                    playHand: (source, destination) => {
                        if (!destination) {
                            this.playShouzhiAtNode(source);
                            return;
                        }
                        const start = this.node.convertToNodeSpaceAR(source.convertToWorldSpaceAR(cc.v2(0, 0)));
                        const end = this.node.convertToNodeSpaceAR(destination.convertToWorldSpaceAR(cc.v2(0, 0)));
                        this.playShouzhiBetweenPositions(start, end);
                    },
                    hideHand: () => this.hideShouzhiGuide(),
                    targetLoadFailed: () => this.closeGuideAfterTargetLoadFailure(),
                    close: () => this.destroyGuideView(),
                }),
            );
            return;
        }
        const caseString = `${this.guideTrigger}_${this.guideTriggerCount}`;
        switch (caseString) {
            case '1_0':
                this.showGuideTriggerFeed(true, true);
                break;
            case '1_1':
                this.openGuideTriggerFeedBackUI();
                this.showGuideMaskNull();
                this.showGuideTriggerFeedBackIntro();
                break;
            case '1_2':
                this.showGuideTriggerFirstOrder();
                break;
            case '1_3':
                this.showGuideTriggerFeed(false, false);
                break;
            case '2_0':
                this.showGuideTriggerFeed(true, true);
                break;
            case '2_1':
                this.showGuideTriggerUseBtn();
                break;
            case '12_0':
                if (!this.openGuideTriggerTaskDetailUI()) {
                    return;
                }
                this.showGuideTriggerTaskDetail();
                break;
            case '12_1':
                this.showGuideTriggerTaskDetail();
                break;
            case '12_2':
                this.showGuideTriggerTaskDetail();
                break;
            case '15_0':
                this.showGuideTriggerSlothOrder();
                break;
            case '15_1':
                this.showGuideTriggerSlothOrder();
                break;
            case '15_2':
                this.showGuideTriggerSlothOrder();
                break;
            case '16_0':
            case '16_1':
                this.showGuideTriggerAirDetail();
                break;
            case '17_0':
                this.openGuideTriggerSpeedGuide();
                break;
            case '17_1':
                this.showGuideTriggerSpeedTarget();
                break;
            case '17_2':
                this.showGuideTriggerSpeedDetail();
                break;
            case '17_3':
                this.showGuideTriggerSpeedFourthStep();
                break;
            case '17_4':
                this.showGuideTriggerSpeedFinish();
                break;
            case '18_0':
                this.openGuideTriggerSpeedBoost4Guide();
                break;
            case '19_0':
                this.showGuideTriggerBubble();
                break;
            case '19_1':
                this.showGuideTriggerBubbleSpeed();
                break;
            case '20_0':
            case '22_0':
                this.showGuideTriggerBoardDetail();
                break;
            case '20_1':
            case '22_1':
                this.showGuideTriggerBoardDetailItemTitle();
                break;
            case '31_0':
                this.showGuideBagProxy();
                break;
            case '32_0':
                this.showGuideTriggerItemMerge(false);
                break;
            case '33_0':
                this.showGuideBoardItemProxy();
                break;
            case '34_0':
                this.showGuideTriggerItemMerge(true);
                break;
            case '35_0':
                this.showGuideBagProxy();
                break;
            case '36_0':
                this.showGuideBoardItemMask();
                break;
            case '36_1':
                this.showGuideOpenProxy();
                break;
            case '37_0':
                this.showGuideSpeedProxy();
                break;
            case '38_0':
                this.showGuideBoardItemProxy();
                break;
            case '39_0':
                this.showGuideTriggerItemMerge(true);
                break;
            case '39_1':
                this.showGuideTriggerCoinResult();
                break;
            case '44_0':
                this.showGuideTriggerMaxEnergy();
                break;
        }
    }

    private openGuideTriggerSpeedGuide() {
        this.emitUI(UIControllerName.UISpeedGuide, { guideTriggerId: GuideTriggerSpeedDetailID });
    }

    private openGuideTriggerSpeedBoost4Guide() {
        this.hideOverlay();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideShouzhiGuide();
        this.emitUI(UIControllerName.UISpeedGuide, { guideTriggerId: GuideTriggerSpeedBoost4ID });
    }

    private showGuideTriggerSpeedDetail() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.guideModel.clearGuideInteractionRule();
        this.guideTriggerSpeedState.detailOpened = true;
        this.emitUI(UIControllerName.UISpeedDetail, {
            speed: 1,
            enableBtnClose: false,
            guidePreview: true,
        });
        this.waitForGuideTarget(() => this.tryShowGuideTriggerSpeedDetailTarget());
    }

    private showGuideTriggerSpeedFourthStep() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.showGuideMaskNull();
        this.hideShouzhiGuide();
        const innerMask = this.getMaskTypeInnerNode('maskNull');
        if (!innerMask) {
            return;
        }
        innerMask.targetOff(this);
        innerMask.on('click', this.onGuideTriggerSpeedNextStepClick, this);
        this.guideTriggerSpeedState.clickLocked = false;
    }

    private tryShowGuideTriggerSpeedDetailTarget(): boolean {
        if (this.guideTrigger !== GuideTriggerSpeedDetailID || this.guideTriggerCount !== 2) {
            return true;
        }

        const detailNode = UIManager.Instance.GetUIView(UIName.UISpeedDetail);
        const detailCtrl = detailNode?.getComponent(UISpeedDetailUICtrl);
        const targetNode = this.getNodeByPath(detailNode, 'bg/btnGroup');
        const isReady = detailCtrl?.isGuideTargetReady() === true;
        if (
            !detailNode ||
            !cc.isValid(detailNode) ||
            !targetNode ||
            !cc.isValid(targetNode) ||
            !targetNode.activeInHierarchy ||
            !isReady
        ) {
            return false;
        }

        this.guideTriggerSpeedState.clickLocked = false;
        this.showGuideClickAtNode(targetNode);
        return true;
    }

    private onGuideTriggerSpeedChanged() {
        if (
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 4 ||
            this.guideTriggerSpeedState.completionStage !== 'speedSubmitting' ||
            Number(this.gameModel.playerManager.time) !== 2
        ) {
            return;
        }
        this.finishGuideTriggerSpeed();
    }

    private onGuideTriggerSpeedFailed() {
        if (
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 4 ||
            this.guideTriggerSpeedState.completionStage !== 'speedSubmitting'
        ) {
            return;
        }
        this.guideTriggerSpeedState.completionStage = 'guideCompleted';
        this.guideTriggerSpeedState.clickLocked = false;
    }

    private onGuideTriggerSpeedNextStepClick() {
        if (
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 3 ||
            this.guideTriggerSpeedState.clickLocked
        ) {
            return;
        }
        if (!GuideTapGuard.tryBegin()) return;
        this.guideTriggerSpeedState.clickLocked = true;
        this.initData({
            id: GuideTriggerSpeedDetailID,
            guideTable: UIGameGuideTable.TBGuideTrigger,
            guideTriggerCount: 4,
        });
    }

    private showGuideTriggerSpeedFinish() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.showGuideMaskNull();
        this.hideShouzhiGuide();
        const innerMask = this.getMaskTypeInnerNode('maskNull');
        if (!innerMask) {
            return;
        }
        innerMask.targetOff(this);
        innerMask.on('click', this.onGuideTriggerSpeedFinishClick, this);
        this.guideTriggerSpeedState.clickLocked = false;
    }

    private onGuideTriggerSpeedFinishClick() {
        if (
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 4 ||
            this.guideTriggerSpeedState.clickLocked
        ) {
            return;
        }
        if (!GuideTapGuard.tryBegin()) return;
        this.guideTriggerSpeedState.clickLocked = true;
        if (this.guideTriggerSpeedState.completionStage === 'guideCompleted') {
            this.requestGuideTriggerSpeed();
            return;
        }
        if (this.guideTriggerSpeedState.completionStage !== 'idle') {
            return;
        }
        this.guideTriggerSpeedState.completionStage = 'guideSubmitting';
        if (!this.guideModel.netGuideTrigger(GuideTriggerSpeedDetailID)) {
            this.guideTriggerSpeedState.completionStage = 'idle';
            this.guideTriggerSpeedState.clickLocked = false;
        }
    }

    private onGuideTriggerRequestFinished(result?: GuideTriggerRequestResult) {
        const guideTriggerId = Number(result?.id || 0);
        if (guideTriggerId === GuideTriggerAnimalCoinMergeID && this.guideTrigger === guideTriggerId) {
            if (result?.success && this.guideTriggerCount === 0) {
                this.initData({
                    id: guideTriggerId,
                    guideTable: UIGameGuideTable.TBGuideTrigger,
                    guideTriggerCount: 1,
                });
            }
            return;
        }
        if (
            [
                GuideTriggerCartBagID,
                GuideTriggerCartMergeID,
                GuideTriggerFoodGeneratorID,
                GuideTriggerFoodMergeID,
                GuideTriggerGiftBagID,
                GuideTriggerGiftOpenID,
                GuideTriggerGiftSpeedID,
                GuideTriggerGiftGeneratorID,
            ].includes(guideTriggerId) &&
            this.guideTrigger === guideTriggerId
        ) {
            if (result?.success) {
                this.guideTrigger = 0;
                this.guideTriggerCount = 0;
                this.destroyGuideView();
            }
            return;
        }
        if (
            guideTriggerId === GuideTriggerSpeedBoost4ID &&
            this.guideTrigger === GuideTriggerSpeedBoost4ID &&
            this.guideTriggerCount === 0
        ) {
            if (!result?.success) {
                this.setGuideTriggerSpeedGuideClosePending(false);
                return;
            }
            this.guideTrigger = 0;
            this.guideTriggerCount = 0;
            this.destroyGuideView();
            return;
        }
        if (
            guideTriggerId !== GuideTriggerSpeedDetailID ||
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 4 ||
            this.guideTriggerSpeedState.completionStage !== 'guideSubmitting'
        ) {
            return;
        }
        if (!result?.success) {
            this.guideTriggerSpeedState.completionStage = 'idle';
            this.guideTriggerSpeedState.clickLocked = false;
            return;
        }
        this.guideTriggerSpeedState.completionStage = 'guideCompleted';
        this.requestGuideTriggerSpeed();
    }

    private requestGuideTriggerSpeed() {
        const detailNode = UIManager.Instance.GetUIView(UIName.UISpeedDetail);
        const detailCtrl = detailNode?.getComponent(UISpeedDetailUICtrl);
        if (!detailCtrl) {
            this.guideTriggerSpeedState.clickLocked = false;
            return;
        }
        this.guideTriggerSpeedState.completionStage = 'speedSubmitting';
        detailCtrl.requestSpeed(2);
    }

    private finishGuideTriggerSpeed() {
        const detailNode = UIManager.Instance.GetUIView(UIName.UISpeedDetail);
        const detailCtrl = detailNode?.getComponent(UISpeedDetailUICtrl);
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.guideTriggerSpeedState.completionStage = 'idle';
        this.guideTriggerSpeedState.detailOpened = false;
        if (detailCtrl) {
            detailCtrl.closeFromGuide();
        } else if (detailNode && cc.isValid(detailNode)) {
            UIManager.Instance.DestroyUIView(UIName.UISpeedDetail);
        }
        this.destroyGuideView();
    }

    private showGuideTriggerSpeedTarget() {
        this.destroyGuideTriggerSpeedGuide();
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        this.waitForGuideTarget(() => this.tryShowGuideTriggerSpeedTarget());
    }

    private tryShowGuideTriggerSpeedTarget(): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const targetNode = this.getNodeByPath(gameNode, 'topRight/time/1');
        if (!targetNode || !cc.isValid(targetNode) || !targetNode.activeInHierarchy) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(targetNode);
        if (!cloneNode) {
            return false;
        }

        this.setGuideOrderProxyInteractable(cloneNode, false);
        const button = cloneNode.getComponent(cc.Button) || cloneNode.addComponent(cc.Button);
        button.transition = cc.Button.Transition.NONE;
        button.clickEvents = [];
        button.enabled = true;
        button.interactable = true;
        cloneNode.targetOff(this);
        cloneNode.on('click', this.onGuideTriggerSpeedTargetClick, this);
        this.guideTriggerSpeedState.node = cloneNode;
        this.guideTriggerSpeedState.clickLocked = false;
        this.showGuideClickAtNode(cloneNode);
        return true;
    }

    private onGuideTriggerSpeedTargetClick() {
        if (
            this.guideTrigger !== GuideTriggerSpeedDetailID ||
            this.guideTriggerCount !== 1 ||
            this.guideTriggerSpeedState.clickLocked
        ) {
            return;
        }
        this.guideTriggerSpeedState.clickLocked = true;
        this.initData({
            id: GuideTriggerSpeedDetailID,
            guideTable: UIGameGuideTable.TBGuideTrigger,
            guideTriggerCount: 2,
        });
    }

    private showGuideTriggerAirDetail() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        if (this.guideTriggerCount !== 1) {
            return;
        }
        this.waitForGuideTarget(() => this.tryShowGuideTriggerAirDetail(), {
            suspendInteraction: false,
            closeOnTimeout: false,
        });
    }

    private onGuideTriggerAirDetailTargetReady(airDetailNode: cc.Node) {
        if (
            !cc.isValid(this.node, true) ||
            this.guideTrigger !== GuideTriggerAirDetailID ||
            this.guideTriggerCount !== 1 ||
            this.guideTriggerAirDetailNodes.length > 0 ||
            UIManager.Instance.GetUIView(UIName.UIAirDetail) !== airDetailNode
        ) {
            return;
        }
        this.showGuideTriggerAirDetail();
    }

    private tryShowGuideTriggerAirDetail(): boolean {
        this.clearGuideTriggerAirDetailNodes();
        const airDetailNode = UIManager.Instance.GetUIView(UIName.UIAirDetail);
        const targetPaths = ['bg/bj_icon_maisui_l', 'bg/bj_icon_b3'];
        const targetNodes: cc.Node[] = [];
        for (const path of targetPaths) {
            const targetNode = this.getNodeByPath(airDetailNode, path);
            if (!targetNode || !cc.isValid(targetNode) || !targetNode.activeInHierarchy) {
                return false;
            }
            targetNodes.push(targetNode);
        }
        if (!(targetNodes[1] as GuideAirDetailRuntimeNode).__airDetailInitialFinished) {
            return false;
        }

        for (const targetNode of targetNodes) {
            const cloneNode = this.cloneNodeToGuideContainer(targetNode, { preserveWorldScale: true });
            if (!cloneNode) {
                this.clearGuideTriggerAirDetailNodes();
                return false;
            }
            const redTipNode = cloneNode.getChildByName('common_icon_gth_red');
            if (redTipNode && cc.isValid(redTipNode)) {
                redTipNode.removeFromParent();
                redTipNode.destroy();
            }
            this.setGuideOrderProxyInteractable(cloneNode, false);
            this.guideTriggerAirDetailNodes.push(cloneNode);
        }
        return true;
    }

    private showGuideTriggerBubble() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideTriggerBubbleSpeedTime();
        this.waitForGuideTarget(() => this.tryShowGuideTriggerBubble());
    }

    private tryShowGuideTriggerBubble(): boolean {
        if (this.guideTrigger !== GuideTriggerBubbleID || this.guideTriggerCount !== 0) {
            return true;
        }
        if (this.guideTriggerBubbleState.targetItemNode && cc.isValid(this.guideTriggerBubbleState.targetItemNode)) {
            return true;
        }

        const target = this.findGuideTriggerBubbleTarget();
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        if (!target || !itemNode) {
            return false;
        }

        return this.showGuideTriggerBubbleTarget();
    }

    private showGuideTriggerBubbleTarget(): boolean {
        if (this.guideTrigger !== GuideTriggerBubbleID || this.guideTriggerCount !== 0) {
            return true;
        }

        const target = this.findGuideTriggerBubbleTarget();
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        const topItemIcon = target ? this.getBoardTopItemIconNode(target.coord) : undefined;
        if (!target || !itemNode) {
            return false;
        }

        this.gameModel.setCurrGamePos(-1, -1);
        this.guideTriggerBubbleState.targetItemNode = itemNode;
        const guideTriggerData = this.tbGuidetrigger.get(this.guideTrigger)?.guidetrigger?.[this.guideTriggerCount];
        if (guideTriggerData) {
            this.refreshOverlay(guideTriggerData);
        }
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('maskB');
        this.showGuideMask('maskType', {
            maskCells: [target.coord, target.coord],
            clickCells: [target.coord],
            dragCells: [],
        });
        this.showGuideClickAtNode(
            topItemIcon?.getChildByName('bubble') || itemNode,
            cc.v2(0, GuideTriggerBubbleHandOffsetY),
        );
        return true;
    }

    private onGuideTriggerBubbleTargetReady(data?: { targetGitemid?: number; targetGuid?: number }) {
        const targetGitemid = Number(data?.targetGitemid || 0);
        if (!targetGitemid) {
            return;
        }

        this.guideTriggerBubbleState.readyGitemid = targetGitemid;
        if (Number(data?.targetGuid || 0) > 0) {
            this.guideTriggerBubbleState.targetGuid = Number(data?.targetGuid);
        }
    }

    private showGuideTriggerBubbleSpeed() {
        this.showGuideTriggerBubbleSpeedMask();
        this.hideGuideTriggerBubbleSpeedTime();
        this.waitForGuideTarget(() => this.tryShowGuideTriggerBubbleSpeed());
    }

    private tryShowGuideTriggerBubbleSpeed(): boolean {
        if (this.guideTrigger !== GuideTriggerBubbleID || this.guideTriggerCount !== 1) {
            return true;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const speedNode = this.getNodeByPath(gameNode, 'bottom/btnNode/speed');
        this.hideGuideTriggerBubbleSpeedTime();
        if (!speedNode || !cc.isValid(speedNode) || !speedNode.activeInHierarchy) {
            return false;
        }

        return this.cloneGuideTriggerBubbleSpeed();
    }

    private cloneGuideTriggerBubbleSpeed(): boolean {
        if (this.guideTrigger !== GuideTriggerBubbleID || this.guideTriggerCount !== 1) {
            return true;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const speedNode = this.getNodeByPath(gameNode, 'bottom/btnNode/speed');
        this.hideGuideTriggerBubbleSpeedTime();
        if (!speedNode || !cc.isValid(speedNode) || !speedNode.activeInHierarchy) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(speedNode);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerBubbleState.nodes.push(cloneNode);
        this.setGuideOrderProxyInteractable(cloneNode, false);
        const timeNode = cloneNode.getChildByName('time');
        if (timeNode) {
            timeNode.active = false;
        }
        const numNode = cloneNode.getChildByName('num');
        if (numNode) {
            numNode.active = true;
            UIUtil.setLabelString(numNode, '免费');
        }
        const button = cloneNode.getComponent(cc.Button) || cloneNode.addComponent(cc.Button);
        button.transition = cc.Button.Transition.NONE;
        button.clickEvents = [];
        button.enabled = true;
        button.interactable = true;
        cloneNode.targetOff(this);
        cloneNode.on('click', this.onGuideTriggerBubbleSpeedClick, this);
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideTriggerBubbleSpeedMask();
        this.showGuideClickAtNode(cloneNode);
        return true;
    }

    private showGuideTriggerBubbleSpeedMask() {
        const target = this.findGuideTriggerBubbleTarget();
        this.showGuideMask('maskB', {
            clickCells: target ? [target.coord] : [],
            dragCells: [],
        });
    }

    private onGuideTriggerBubbleSpeedClick() {
        if (
            this.guideTrigger !== GuideTriggerBubbleID ||
            this.guideTriggerCount !== 1 ||
            this.guideTriggerBubbleState.clickLocked
        ) {
            return;
        }

        const targetGitemid = Number(this.guideTriggerBubbleState.targetGitemid || 0);
        if (!targetGitemid) {
            this.destroyGuideView();
            return;
        }

        this.guideTriggerBubbleState.clickLocked = true;
        this.emitUI(UIEventName.UIGame_buySkinHttp, targetGitemid.toString());
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.destroyGuideView();
    }

    private hideGuideTriggerBubbleSpeedTime() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const timeNode = this.getNodeByPath(gameNode, 'bottom/btnNode/speed/time');
        if (!timeNode || !cc.isValid(timeNode)) {
            return;
        }

        const state = this.guideTriggerBubbleState;
        if (state.speedTimeNode !== timeNode) {
            if (state.speedTimeNode && cc.isValid(state.speedTimeNode) && state.speedTimeWasActive !== undefined) {
                state.speedTimeNode.active = state.speedTimeWasActive;
            }
            state.speedTimeNode = timeNode;
            state.speedTimeWasActive = timeNode.active;
        }
        timeNode.active = false;
    }

    private findGuideTriggerBubbleTarget() {
        return this.findGuideTriggerBoardPieceTarget(
            ChessType.bubble,
            this.guideTriggerBubbleState.targetGitemid,
            this.guideTriggerBubbleState.targetGuid,
        );
    }

    private findGuideTriggerBoardPieceTarget(type: number, targetGitemid: number, targetGuid: number) {
        const board = this.gameModel.getBoard();
        if (targetGuid > 0) {
            const pos = this.gameModel.TbBoardData.get(targetGuid)?.pos;
            if (!pos) {
                return undefined;
            }
            const y = Number(pos.split('-')[0]);
            const x = Number(pos.split('-')[1]);
            const cell = board[y]?.[x];
            if (!cell || Number(cell.item || 0) <= 0 || Number(cell.type) !== type) {
                return undefined;
            }
            if (targetGitemid > 0 && Number(cell.gitemid || 0) !== targetGitemid) {
                return undefined;
            }
            return { coord: { y, x }, cell };
        }

        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (!cell || Number(cell.item || 0) <= 0 || Number(cell.type) !== type) {
                    continue;
                }
                if (targetGitemid > 0 && Number(cell.gitemid || 0) !== targetGitemid) {
                    continue;
                }
                return { coord: { y, x }, cell };
            }
        }
        return undefined;
    }

    private showGuideTriggerBoardDetail() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.waitForGuideTarget(() => this.tryShowGuideTriggerBoardDetail());
    }

    private tryShowGuideTriggerBoardDetail(): boolean {
        if (!this.isGuideTriggerBoardDetailStep(0)) {
            return true;
        }
        if (
            this.guideTriggerBoardDetailState.targetItemNode &&
            cc.isValid(this.guideTriggerBoardDetailState.targetItemNode)
        ) {
            return true;
        }

        const target = this.findGuideTriggerBoardDetailTarget();
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        if (!target || !itemNode) {
            return false;
        }

        return this.showGuideTriggerBoardDetailTarget();
    }

    private showGuideTriggerBoardDetailTarget(): boolean {
        if (!this.isGuideTriggerBoardDetailStep(0)) {
            return true;
        }

        const target = this.findGuideTriggerBoardDetailTarget();
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        const topItemIcon = target ? this.getBoardTopItemIconNode(target.coord) : undefined;
        if (!target || !itemNode) {
            return false;
        }

        this.gameModel.setCurrGamePos(-1, -1);
        this.guideTriggerBoardDetailState.targetItemNode = itemNode;
        const guideTriggerData = this.tbGuidetrigger.get(this.guideTrigger)?.guidetrigger?.[this.guideTriggerCount];
        if (guideTriggerData) {
            this.refreshOverlay(guideTriggerData);
        }
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.hideGuideMask('maskB');
        this.showGuideMask('maskType', {
            maskCells: [target.coord, target.coord],
            clickCells: [target.coord],
            dragCells: [],
        });
        const handTarget =
            this.guideTrigger === GuideTriggerIceID ? topItemIcon?.getChildByName('ice') || itemNode : itemNode;
        this.showGuideClickAtNode(handTarget);
        if (this.guideTrigger === GuideTriggerIceID) {
            this.guideModel.completeGuideTriggerLocally(GuideTriggerIceID);
        }
        return true;
    }

    private showGuideTriggerBoardDetailItemTitle() {
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideTriggerBoardDetailItemTitleMask();
        this.waitForGuideTarget(() => this.tryShowGuideTriggerBoardDetailItemTitle());
    }

    private tryShowGuideTriggerBoardDetailItemTitle(): boolean {
        if (!this.isGuideTriggerBoardDetailStep(1)) {
            return true;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const itemTitleNode = this.getNodeByPath(gameNode, 'bottom/itemTitle');
        const originalTipNode = itemTitleNode?.getChildByName('tip');
        const isGeneratorDetail = this.guideTrigger === GuideTriggerGeneratorDetailID;
        const target = this.findGuideTriggerBoardDetailTarget();
        const targetItemData = target ? this.gameModel.TbItem.get(Number(target.cell.item || 0)) : undefined;
        const targetItemName = String(targetItemData?.name || '');
        if (
            !itemTitleNode ||
            !cc.isValid(itemTitleNode) ||
            !itemTitleNode.activeInHierarchy ||
            !originalTipNode ||
            !cc.isValid(originalTipNode) ||
            !targetItemName ||
            !this.refreshGuideTriggerBoardDetailItemTitleLayout(itemTitleNode, targetItemName)
        ) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(
            itemTitleNode,
            isGeneratorDetail ? { refreshLayout: false, preserveWorldScale: true } : {},
        );
        const cloneTipNode = cloneNode?.getChildByName('tip');
        if (!cloneNode || !cloneTipNode) {
            cloneNode?.destroy();
            return false;
        }

        this.guideTriggerBoardDetailState.nodes.push(cloneNode);
        this.guideTriggerBoardDetailState.originalDetailClickNode = originalTipNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        if (isGeneratorDetail) {
            this.setGuideOrderButtonOpen(cloneNode);
            cloneNode.targetOff(this);
            cloneNode.on('click', this.onGuideTriggerBoardDetailTipClick, this);
        }
        this.setGuideOrderButtonOpen(cloneTipNode);
        cloneTipNode.targetOff(this);
        cloneTipNode.on('click', this.onGuideTriggerBoardDetailTipClick, this);
        this.showGuideTriggerBoardDetailItemTitleMask();
        this.showGuideClickAtNode(cloneTipNode);
        return true;
    }

    private refreshGuideTriggerBoardDetailItemTitleLayout(itemTitleNode: cc.Node, targetItemName: string) {
        const nameNode = itemTitleNode.getChildByName('name');
        const nameLabel = nameNode?.getComponent(cc.Label);
        const layout = itemTitleNode.getComponent(cc.Layout);
        if (!nameNode || !nameLabel || nameLabel.string !== targetItemName || !layout?.enabled) {
            return false;
        }

        const renderLabel = nameLabel as cc.Label & {
            _forceUpdateRenderData?: (force?: boolean) => void;
            _updateRenderData?: (force?: boolean) => void;
            updateRenderData?: (force?: boolean) => void;
        };
        if (renderLabel._forceUpdateRenderData) {
            renderLabel._forceUpdateRenderData(true);
        } else if (renderLabel._updateRenderData) {
            renderLabel._updateRenderData(true);
        } else if (renderLabel.updateRenderData) {
            renderLabel.updateRenderData(true);
        }
        layout.updateLayout();
        return nameNode.width > 0;
    }

    private showGuideTriggerBoardDetailItemTitleMask() {
        const target = this.findGuideTriggerBoardDetailTarget();
        this.showGuideMask('maskB', {
            clickCells: target ? [target.coord] : [],
            dragCells: [],
        });
    }

    private onGuideTriggerBoardDetailTipClick() {
        if (!this.isGuideTriggerBoardDetailStep(1) || this.guideTriggerBoardDetailState.clickLocked) {
            return;
        }

        const originalClickNode = this.guideTriggerBoardDetailState.originalDetailClickNode;
        if (!originalClickNode || !cc.isValid(originalClickNode)) {
            this.clearGuideTriggerBoardDetailNodes(false);
            this.showGuideTriggerBoardDetailItemTitle();
            return;
        }

        const guideTriggerId = this.guideTrigger;
        this.guideTriggerBoardDetailState.clickLocked = true;
        this.guideModel.netGuideTrigger(guideTriggerId);
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.destroyGuideView();
        originalClickNode.emit('click', originalClickNode.getComponent(cc.Button));
    }

    private isGuideTriggerBoardDetailStep(step: number) {
        return (
            (this.guideTrigger === GuideTriggerIceID || this.guideTrigger === GuideTriggerGeneratorDetailID) &&
            this.guideTriggerCount === step
        );
    }

    private findGuideTriggerBoardDetailTarget() {
        const state = this.guideTriggerBoardDetailState;
        if (this.guideTrigger === GuideTriggerIceID) {
            return this.findGuideTriggerBoardPieceTarget(ChessType.ice, state.targetGitemid, state.targetGuid);
        }
        if (this.guideTrigger === GuideTriggerGeneratorDetailID) {
            return this.findGuideTriggerBoardItemTarget(state.targetItemId, state.targetGitemid, state.targetGuid);
        }
        return undefined;
    }

    private findGuideTriggerBoardItemTarget(itemId: number, targetGitemid: number, targetGuid: number) {
        if (!itemId) {
            return undefined;
        }
        const board = this.gameModel.getBoard();
        if (targetGuid > 0) {
            const pos = this.gameModel.TbBoardData.get(targetGuid)?.pos;
            if (!pos) {
                return undefined;
            }
            const y = Number(pos.split('-')[0]);
            const x = Number(pos.split('-')[1]);
            const cell = board[y]?.[x];
            if (!this.isVisibleGuideTriggerBoardItemTarget(cell, itemId, targetGitemid)) {
                return undefined;
            }
            return { coord: { y, x }, cell };
        }

        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (this.isVisibleGuideTriggerBoardItemTarget(cell, itemId, targetGitemid)) {
                    return { coord: { y, x }, cell };
                }
            }
        }
        return undefined;
    }

    private isVisibleGuideTriggerBoardItemTarget(cell: PieceJson | undefined, itemId: number, targetGitemid: number) {
        return (
            !!cell &&
            Number(cell.item || 0) === itemId &&
            Number(cell.gitemid || 0) > 0 &&
            Number(cell.guid || 0) > 0 &&
            Number(cell.mask || 0) === 0 &&
            Number(cell.shade || 0) !== 1 &&
            (targetGitemid <= 0 || Number(cell.gitemid || 0) === targetGitemid)
        );
    }

    private hasGuideTriggerBoardDetailTargetInBoard() {
        const target = this.findGuideTriggerBoardDetailTarget();
        if (!target) {
            return false;
        }
        if (this.guideTrigger !== GuideTriggerGeneratorDetailID) {
            return true;
        }
        const itemNode = this.getBoardItemNode(target.coord);
        return !!itemNode && cc.isValid(itemNode) && itemNode.activeInHierarchy;
    }

    private onGuideTriggerBoardPiecePressed(data?: { itemId?: number; guid?: number; source?: string }) {
        if (data?.source !== 'touchStart') {
            return;
        }

        if (
            this.guideTrigger === GuideTriggerBubbleID &&
            this.guideTriggerCount === 0 &&
            !this.guideTriggerBubbleState.clickLocked
        ) {
            const target = this.findGuideTriggerBubbleTarget();
            if (
                !target ||
                Number(data.guid || 0) !== Number(target.cell.guid || 0) ||
                Number(data.itemId || 0) !== Number(target.cell.item || 0)
            ) {
                return;
            }
            this.guideTriggerBubbleState.clickLocked = true;
            this.initData({
                id: GuideTriggerBubbleID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
                targetGitemid: this.guideTriggerBubbleState.targetGitemid,
                targetGuid: this.guideTriggerBubbleState.targetGuid,
            });
            return;
        }

        if (this.isGuideTriggerBoardDetailStep(0) && !this.guideTriggerBoardDetailState.clickLocked) {
            const target = this.findGuideTriggerBoardDetailTarget();
            if (
                !target ||
                Number(data.guid || 0) !== Number(target.cell.guid || 0) ||
                Number(data.itemId || 0) !== Number(target.cell.item || 0)
            ) {
                return;
            }
            const guideTriggerId = this.guideTrigger;
            this.guideTriggerBoardDetailState.clickLocked = true;
            this.initData({
                id: guideTriggerId,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
                targetGitemid: this.guideTriggerBoardDetailState.targetGitemid,
                targetGuid: this.guideTriggerBoardDetailState.targetGuid,
            });
        }
    }

    private onGameTimerUpdated(data?: { deadline?: number; remaining?: number }) {
        if (this.guideTrigger !== GuideTriggerIceID || Number(data?.remaining || 0) > 0) {
            return;
        }

        const deadline = Number(data?.deadline || 0);
        const targetGitemid = Number(this.guideTriggerBoardDetailState.targetGitemid || 0);
        const timerId = PlayerManager.getInstance().getGitemTimerId(targetGitemid);
        const timerIds = PlayerManager.getInstance().idTimestamp[deadline];
        if (targetGitemid > 0 && timerIds?.includes(timerId)) {
            this.destroyGuideView();
        }
    }

    private onGuideTriggerNext(data?: { id?: number; expectedStep?: number; sourceNode?: cc.Node }) {
        const requestedGuideTriggerId = Number(data?.id || this.guideTrigger);
        if (
            requestedGuideTriggerId !== this.guideTrigger ||
            (data?.expectedStep !== undefined && data.expectedStep !== this.guideTriggerCount)
        ) {
            return;
        }
        if (
            (this.guideTrigger === GuideTriggerWarehouseID || this.guideTrigger === GuideTriggerFactoryID) &&
            this.guideTriggerCount < 2
        ) {
            this.initData({
                id: this.guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: this.guideTriggerCount + 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerFireDetailID && this.guideTriggerCount === 0) {
            this.initData({
                id: GuideTriggerFireDetailID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerOrderFireRewardID && this.guideTriggerCount === 0) {
            this.initData({
                id: GuideTriggerOrderFireRewardID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerSpeedBoost4ID && this.guideTriggerCount === 0) {
            if (!this.guideModel.netGuideTrigger(GuideTriggerSpeedBoost4ID)) {
                this.setGuideTriggerSpeedGuideClosePending(false);
            }
            return;
        }
        if (this.guideTrigger === GuideTriggerSpeedDetailID && this.guideTriggerCount === 0) {
            this.initData({
                id: GuideTriggerSpeedDetailID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerSpeedDetailID && this.guideTriggerCount === 2) {
            this.initData({
                id: GuideTriggerSpeedDetailID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 3,
            });
            return;
        }
        if (this.guideTrigger === 1 && this.guideTriggerCount === 1) {
            if (
                !data?.sourceNode ||
                !this.guideTriggerFeedbackState.skinClicked ||
                data.sourceNode !== this.guideTriggerFeedbackState.popupNode ||
                this.guideTriggerFeedbackState.animating
            )
                return;
            this.playGuideTriggerFeedbackAnimation();
            return;
        }

        if (this.guideTrigger === 2 && this.guideTriggerCount === 1) {
            this.guideModel.netGuideTrigger(this.guideTrigger);
            this.guideTrigger = 0;
            this.guideTriggerCount = 0;
            this.destroyGuideView();
        }
    }

    private showGuideTriggerFeedBackIntro() {
        this.waitForGuideTarget(() => this.tryShowGuideTriggerFeedBackIntro());
    }

    private setGuideTriggerFeedbackTransitionMask(isActive: boolean): void {
        const state = this.guideTriggerFeedbackState;
        if (!state || state.maskActive === isActive) return;
        state.maskActive = isActive;
        this.emitUI(UIEventName.UIGame_showMask, isActive);
    }

    private clearGuideTriggerFeedbackTransition(): void {
        const state = this.guideTriggerFeedbackState;
        if (!state) return;
        state.token++;
        state.animating = false;
        state.skinClicked = false;
        this.setGuideTriggerFeedbackRewardsHidden(false);
        this.setGuideTriggerFeedbackTransitionMask(false);
        const popup = state.popupNode;
        state.popupNode = undefined;
        if (popup && UIManager.Instance.GetUIView(UIName.UIFeedBack) === popup) {
            UIManager.Instance.DestroyUIView(UIName.UIFeedBack);
        }
    }

    private setGuideTriggerFeedbackRewardsHidden(isHidden: boolean): void {
        const state = this.guideTriggerFeedbackState;
        if (!state || state.rewardsHidden === isHidden) return;
        state.rewardsHidden = isHidden;
        this.emitUI(UIEventName.UIGame_setGuideSmileOrderRewardsHidden, isHidden);
    }

    private advanceGuideTriggerFeedback(step: number): void {
        try {
            this.initData({ id: 1, guideTable: UIGameGuideTable.TBGuideTrigger, guideTriggerCount: step });
        } catch {
            this.closeGuideAfterTargetLoadFailure();
        }
    }

    private playGuideTriggerFeedbackAnimation(): void {
        const state = this.guideTriggerFeedbackState;
        state.animating = true;
        const token = ++state.token;
        this.setGuideTriggerFeedbackTransitionMask(true);
        this.clearGuideTriggerFeedNode();
        this.hideShouzhiGuide();
        this.hideOverlay();
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskNull');
        try {
            const firstOrder = this.getFirstGuideOrderNode();
            if (firstOrder) this.prepareGuideOrderItemDetailTarget(firstOrder);
        } catch {
            this.closeGuideAfterTargetLoadFailure();
            return;
        }
        this.emitUI(UIEventName.UIGame_playGuideSmileOrderFeed, {
            onFinished: () => {
                if (
                    !cc.isValid(this.node, true) ||
                    this.guideTrigger !== 1 ||
                    this.guideTriggerCount !== 1 ||
                    state.token !== token ||
                    !state.animating
                )
                    return;
                state.animating = false;
                this.advanceGuideTriggerFeedback(2);
            },
        });
    }

    private showGuideTriggerUseBtn() {
        this.openGuideTriggerFeedBackUI();
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.waitForGuideTarget(() => this.tryShowGuideTriggerUseBtn());
    }

    private openGuideTriggerFeedBackUI() {
        const token = this.guideTriggerFeedbackState.token;
        const isFeedbackTrigger = this.guideTrigger === 1;
        const isCurrent = () =>
            cc.isValid(this.node, true) &&
            this.guideTrigger === 1 &&
            this.guideTriggerCount === 1 &&
            this.guideTriggerFeedbackState.token === token;
        const data = {
            guideTriggering: true,
            guideTriggerID: this.guideTrigger,
            isCurrent: isFeedbackTrigger ? isCurrent : undefined,
            onOpenFailed: isFeedbackTrigger
                ? () => {
                      if (isCurrent()) this.closeGuideAfterTargetLoadFailure();
                  }
                : undefined,
        };
        const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
        if (feedBackNode && cc.isValid(feedBackNode)) {
            feedBackNode.getComponent(UIFeedBackUICtrl)?.initData(data);
            return;
        }

        if (isFeedbackTrigger) this.emitGameFeedFeedbackClick(data);
        else this.emitUI(UIControllerName.UIFeedBack, data);
    }

    private openGuideTriggerTaskDetailUI() {
        if (
            !ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
                Number(PlayerManager.getInstance().level || 0),
                LevelLock.task,
            )
        ) {
            this.finishGuideTriggerTaskDetailLoading();
            this.destroyGuideView();
            return false;
        }

        const taskDetailNode = UIManager.Instance.GetUIView(UIName.UITaskDetail);
        if (taskDetailNode && cc.isValid(taskDetailNode)) {
            return true;
        }

        this.cancelGuideTargetWait();
        const token = this.guideTargetWaitToken;
        this.suspendGuideTargetInteraction();
        this.emitUI(UIControllerName.UITaskDetail, {
            onOpenSettled: (opened: boolean): void => {
                if (
                    !cc.isValid(this.node, true) ||
                    token !== this.guideTargetWaitToken ||
                    this.guideTrigger !== GuideTriggerDailyTaskID ||
                    this.guideTriggerCount !== 0
                ) {
                    return;
                }
                if (!opened) {
                    this.closeGuideAfterTargetLoadFailure();
                    return;
                }
                this.showGuideTriggerTaskDetail();
            },
        });
        return false;
    }

    private tryShowGuideTriggerFeedBackIntro(): boolean {
        const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
        const skinBtn = this.getNodeByPath(feedBackNode, 'bg/layout/skinBtn');
        if (!this.isGuideTriggerFeedBackTargetReady(feedBackNode, skinBtn)) {
            return false;
        }

        this.setFeedBackGuideTriggering(true);
        this.guideTriggerFeedbackState.popupNode = feedBackNode;
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMaskNull();
        const clone = skinBtn && this.cloneNodeToGuideContainer(skinBtn, { preserveWorldScale: true });
        if (!clone) {
            return false;
        }
        this.guideTriggerFeedNode = clone;
        this.setGuideOrderProxyInteractable(clone, false);
        this.setGuideOrderButtonOpen(clone);
        clone.targetOff(this);
        clone.on('click', this.onGuideTriggerFeedBackIntroClick, this);
        this.showGuideClickAtNode(clone);
        return true;
    }

    private tryShowGuideTriggerUseBtn(): boolean {
        const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
        const useBtn = this.getNodeByPath(feedBackNode, 'bg/layout/useBtn');
        if (feedBackNode && cc.isValid(feedBackNode)) {
            this.setFeedBackGuideTriggering(true);
        }
        if (!useBtn || !this.isGuideTriggerFeedBackTargetReady(feedBackNode, useBtn)) {
            return false;
        }

        this.setFeedBackGuideTriggering(true);
        this.node.zIndex = LayerZIndex.TopOverlay;
        const cloneNode = this.cloneNodeToGuideContainer(useBtn, { preserveWorldScale: true });
        if (!cloneNode) {
            return false;
        }
        this.guideTriggerFeedNode = cloneNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        this.setGuideOrderButtonOpen(cloneNode);
        cloneNode.targetOff(this);
        cloneNode.on('click', this.onGuideTriggerUseBtnClick, this);
        this.showGuideClickAtNode(cloneNode);
        return true;
    }

    private onGuideTriggerUseBtnClick() {
        if (this.guideTrigger !== 2 || this.guideTriggerCount !== 1) {
            return;
        }
        const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
        const useBtn = this.getNodeByPath(feedBackNode, 'bg/layout/useBtn');
        if (!useBtn || !this.isGuideTriggerFeedBackTargetReady(feedBackNode, useBtn)) {
            this.clearGuideTriggerFeedNode();
            this.showGuideTriggerUseBtn();
            return;
        }
        useBtn.emit('click', useBtn.getComponent(cc.Button));
    }

    private showGuideTriggerTaskDetail() {
        this.waitForGuideTarget(() => this.tryShowGuideTriggerTaskDetail());
    }

    private tryShowGuideTriggerTaskDetail(): boolean {
        if (
            this.guideTrigger !== GuideTriggerDailyTaskID ||
            (this.guideTriggerCount !== 0 && this.guideTriggerCount !== 1 && this.guideTriggerCount !== 2)
        ) {
            this.finishGuideTriggerTaskDetailLoading();
            return true;
        }
        if (this.guideTriggerCount === 2 && !this.showGuideTriggerTaskDetailWaitMask()) {
            return false;
        }

        const taskDetailNode = UIManager.Instance.GetUIView(UIName.UITaskDetail);
        const taskDetailCtrl = taskDetailNode?.getComponent(UITaskDetailUICtrl);
        const targetPath = this.guideTriggerCount === 0 ? 'bottomBg' : 'bg/Sprite/mrrw_07';
        const targetNode =
            this.guideTriggerCount === 2
                ? taskDetailCtrl?.getGuideTipRewardItemNode(GuideTriggerDailyTaskRewardItemId)
                : this.getNodeByPath(taskDetailNode, targetPath);
        const isReady = taskDetailCtrl?.isGuideTargetReady() === true;
        if (
            !taskDetailNode ||
            !cc.isValid(taskDetailNode) ||
            !targetNode ||
            !cc.isValid(targetNode) ||
            !targetNode.activeInHierarchy ||
            !isReady
        ) {
            return false;
        }

        if (this.guideTriggerCount === 2) {
            return this.showGuideTriggerTaskDetailRewardItemTarget(targetNode);
        }
        if (this.guideTriggerCount === 1) {
            return this.showGuideTriggerTaskDetailRewardTarget(targetNode);
        }
        return this.showGuideTriggerTaskDetailBottomTarget(targetNode);
    }

    private showGuideTriggerTaskDetailWaitMask() {
        const maskNode = this.getChildByUrl('maskB');
        if (!maskNode || !cc.isValid(maskNode)) {
            return false;
        }

        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        if (!maskNode.active) {
            return false;
        }
        maskNode.targetOff(this);
        return true;
    }

    private showGuideTriggerTaskDetailBottomTarget(bottomBg: cc.Node): boolean {
        const maskNode = this.getChildByUrl('maskB');
        if (!maskNode || !cc.isValid(maskNode)) {
            return false;
        }
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        if (!maskNode.active) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(bottomBg);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerTaskDetailState.node = cloneNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        const guideTriggerData = this.tbGuidetrigger.get(this.guideTrigger)?.guidetrigger?.[this.guideTriggerCount];
        if (guideTriggerData) {
            this.refreshOverlay(guideTriggerData);
        }
        this.finishGuideTriggerTaskDetailLoading();
        return true;
    }

    private showGuideTriggerTaskDetailRewardTarget(rewardNode: cc.Node): boolean {
        const maskNode = this.getChildByUrl('maskB');
        if (!maskNode || !cc.isValid(maskNode)) {
            return false;
        }

        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        if (!maskNode.active) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(rewardNode);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerTaskDetailState.node = cloneNode;
        this.guideTriggerTaskDetailState.originalNode = rewardNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        this.setGuideOrderButtonOpen(cloneNode);
        cloneNode.off('click');
        cloneNode.on('click', this.onGuideTriggerTaskDetailRewardClick, this);
        this.showGuideClickAtNode(cloneNode);
        return true;
    }

    private showGuideTriggerTaskDetailRewardItemTarget(rewardItemNode: cc.Node): boolean {
        const maskNode = this.getChildByUrl('maskB');
        if (!maskNode || !cc.isValid(maskNode)) {
            return false;
        }

        this.node.zIndex = LayerZIndex.TopOverlay;
        this.showGuideMask('maskB');
        if (!maskNode.active) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(rewardItemNode);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerTaskDetailState.node = cloneNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        return true;
    }

    private onGuideTriggerTaskDetailRewardClick() {
        if (this.guideTrigger !== GuideTriggerDailyTaskID || this.guideTriggerCount !== 1) {
            return;
        }

        const originalNode = this.guideTriggerTaskDetailState.originalNode;
        if (!originalNode || !cc.isValid(originalNode) || !originalNode.activeInHierarchy) {
            this.clearGuideTriggerTaskDetailNode();
            this.showGuideTriggerTaskDetail();
            return;
        }

        originalNode.emit('click', originalNode.getComponent(cc.Button));
        this.initData({
            id: GuideTriggerDailyTaskID,
            guideTable: UIGameGuideTable.TBGuideTrigger,
            guideTriggerCount: 2,
        });
    }

    private finishGuideTriggerTaskDetailLoading() {
        if (!this.guideTriggerTaskDetailState.loadingPending) {
            return;
        }
        this.guideTriggerTaskDetailState.loadingPending = false;
        this.emitUI(UIEventName.UIGame_setEntryGuideLoading, false);
    }

    private showGuideTriggerFeed(clickable = false, showClick = false) {
        this.showGuideMask('maskB');
        this.waitForGuideTarget(() => this.tryShowGuideTriggerFeed({ clickable, showClick }));
    }

    private tryShowGuideTriggerFeed(options: { clickable: boolean; showClick: boolean }): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const feedNode = this.getNodeByPath(gameNode, 'topRight/feed');
        if (!feedNode || !cc.isValid(feedNode) || !feedNode.activeInHierarchy) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(feedNode);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerFeedNode = cloneNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        if (options.clickable) {
            this.setGuideTriggerFeedClickable(cloneNode);
        }
        if (options.showClick) {
            this.showGuideClickAtNode(cloneNode);
        }
        return true;
    }

    private clearGuideTriggerFeedNode() {
        this.getMaskTypeInnerNode('maskNull')?.off('click', this.onGuideTriggerFeedBackIntroClick, this);
        this.clearGuideTriggerFeedClickNode();
        if (this.guideTriggerFeedNode && cc.isValid(this.guideTriggerFeedNode)) {
            this.guideTriggerFeedNode.targetOff(this);
            this.guideTriggerFeedNode.destroy();
        }
        this.guideTriggerFeedNode = undefined;
    }

    private setGuideTriggerFeedClickable(feedNode: cc.Node) {
        this.clearGuideTriggerFeedClickNode();
        const clickNode = new cc.Node('guideTriggerFeedClick');
        clickNode.parent = this.node;
        clickNode.anchorX = feedNode.anchorX;
        clickNode.anchorY = feedNode.anchorY;
        clickNode.width = Math.max(
            feedNode.width,
            feedNode.getChildByName('feedback')?.width || 0,
            feedNode.getChildByName('feedbackMax')?.width || 0,
            60,
        );
        clickNode.height = Math.max(
            feedNode.height,
            feedNode.getChildByName('feedback')?.height || 0,
            feedNode.getChildByName('feedbackMax')?.height || 0,
            60,
        );

        const worldPos = feedNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const guidePos = this.node.convertToNodeSpaceAR(worldPos);
        clickNode.setPosition(guidePos.x, guidePos.y);

        const feedScale = this.getNodeWorldScale(feedNode);
        const guideScale = this.getNodeWorldScale(this.node);
        clickNode.setScale(
            guideScale.x === 0 ? 1 : feedScale.x / guideScale.x,
            guideScale.y === 0 ? 1 : feedScale.y / guideScale.y,
        );
        clickNode.opacity = 0;
        clickNode.zIndex = LayerZIndex.GuideClickBlock;
        clickNode.setSiblingIndex(this.node.childrenCount - 1);
        clickNode.addComponent(cc.BlockInputEvents);
        const button = clickNode.addComponent(cc.Button);
        button.transition = cc.Button.Transition.NONE;
        clickNode.on('click', this.onGuideTriggerFeedClick, this);
        this.guideTriggerFeedClickNode = clickNode;
    }

    private clearGuideTriggerFeedClickNode() {
        if (this.guideTriggerFeedClickNode && cc.isValid(this.guideTriggerFeedClickNode)) {
            this.guideTriggerFeedClickNode.targetOff(this);
            this.guideTriggerFeedClickNode.destroy();
        }
        this.guideTriggerFeedClickNode = undefined;
    }

    private onGuideTriggerFeedClick() {
        if (!this.isGuideTriggerFeedClickStep()) {
            return;
        }

        if (this.guideTrigger === 1) {
            if (this.guideTriggerFeedbackState.maskActive) return;
            this.advanceGuideTriggerFeedback(1);
            return;
        }
        const guideTrigger = this.guideTrigger;
        this.emitGameFeedFeedbackClick();

        if (guideTrigger === 2 && this.guideTriggerCount === 0) {
            this.initData({
                id: guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }

        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.destroyGuideView();
    }

    private isGuideTriggerFeedClickStep() {
        return (
            (this.guideTrigger === 1 && this.guideTriggerCount === 0) ||
            (this.guideTrigger === 2 && this.guideTriggerCount === 0)
        );
    }

    private emitGameFeedFeedbackClick(data?: UIFeedBackData) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const feedbackNode =
            this.guideTrigger === 2 && this.guideTriggerCount === 0
                ? this.getNodeByPath(gameNode, 'topRight/feed/feedbackMax')
                : this.getNodeByPath(gameNode, 'topRight/feed/feedback');
        if (!feedbackNode || !cc.isValid(feedbackNode)) {
            return;
        }

        feedbackNode.emit('click', feedbackNode.getComponent(cc.Button), data);
    }

    private showGuideTriggerFirstOrder() {
        this.showGuideMask('maskB');
        this.waitForGuideTarget(() => this.tryShowGuideTriggerFirstOrder());
    }

    private tryShowGuideTriggerFirstOrder(): boolean {
        const orderNode = this.getFirstGuideOrderNode();
        if (!orderNode) {
            return false;
        }

        this.refreshGuideTargetLayout(orderNode);
        this.scrollOrderTargetIntoView(orderNode);
        const cloneNode = this.cloneNodeToGuideContainer(orderNode);
        if (!cloneNode) {
            return false;
        }

        this.guideTriggerOrderNode = cloneNode;
        this.showGuideMask('maskB');
        this.refreshGuideOrderProxyVisual(cloneNode);
        this.setGuideOrderProxyInteractable(cloneNode, false, true);
        return true;
    }

    private showGuideTriggerSlothOrder() {
        if (
            this.guideTrigger !== GuideTriggerSlothOrderID ||
            this.guideTriggerCount < 0 ||
            this.guideTriggerCount > 2
        ) {
            return;
        }

        const guideTriggerData = this.tbGuidetrigger.get(this.guideTrigger)?.guidetrigger?.[this.guideTriggerCount];
        if (!guideTriggerData) {
            this.destroyGuideView();
            return;
        }
        this.hideOverlay();
        this.waitForGuideTriggerSlothOrderClone();
    }

    private waitForGuideTriggerSlothOrderClone(): void {
        const guideStep = this.guideTriggerCount;
        this.waitForGuideTarget(() => this.tryShowGuideTriggerSlothOrder(), {
            suspendInteraction: false,
            closeOnTimeout: false,
            onTimeout: () => {
                if (
                    guideStep === 2 &&
                    this.guideTrigger === GuideTriggerSlothOrderID &&
                    this.guideTriggerCount === guideStep &&
                    (!this.guideTriggerOrderNode || !cc.isValid(this.guideTriggerOrderNode))
                ) {
                    this.completeGuideTriggerSlothOrder(false);
                }
            },
        });
    }

    private tryShowGuideTriggerSlothOrder(): boolean {
        if (
            this.guideTrigger !== GuideTriggerSlothOrderID ||
            this.guideTriggerCount < 0 ||
            this.guideTriggerCount > 2
        ) {
            return true;
        }

        if (
            (!this.guideTriggerOrderNode || !cc.isValid(this.guideTriggerOrderNode, true)) &&
            this.isSlothOrderGuidePresentationBlocked()
        ) {
            // 动画等待不占用目标缺失的超时窗口，也不能因此上报引导完成。
            if (this.guideTargetWaitState) {
                this.guideTargetWaitState.startedAt = Date.now();
            }
            return false;
        }

        const cloneNode = this.getOrCreateGuideTriggerSlothOrderClone();
        if (!cloneNode) {
            this.hideShouzhiGuide();
            return false;
        }

        this.setGuideOrderProxyInteractable(cloneNode, false, true);
        this.showGuideMask('maskB');
        cloneNode.targetOff(this);

        if (this.guideTriggerCount !== 2) {
            return true;
        }

        const button = cloneNode.getComponent(cc.Button) || cloneNode.addComponent(cc.Button);
        button.enabled = true;
        button.interactable = true;
        cloneNode.on('click', this.onGuideTriggerSlothOrderClick, this);
        this.showGuideClickAtNode(cloneNode);
        return true;
    }

    private isSlothOrderGuidePresentationBlocked(): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderWork = gameNode
            ?.getComponents(cc.Component)
            .find(
                (component): component is OrderWork =>
                    typeof (component as { isSmileOrderFeedPresentationActive?: unknown })
                        .isSmileOrderFeedPresentationActive === 'function',
            );
        return (
            orderWork?.isSmileOrderFeedPresentationActive() === true ||
            orderWork?.isOrderCompletionPresentationActive() === true
        );
    }

    private onOrderRenderFinished(): void {
        if (this.guide > 0 && this.guideModel.getPendingActionGuide()) {
            this.destroyGuideView();
            return;
        }
        if (this.guide === 10 && !this.guideTriggerOrderNode && !this.guideTargetWaitState) {
            this.showGuideTriggerOrderIconIntro();
            return;
        }
        if (
            this.guideTrigger !== GuideTriggerSlothOrderID ||
            this.guideTriggerCount < 0 ||
            this.guideTriggerCount > 2 ||
            (this.guideTriggerOrderNode && cc.isValid(this.guideTriggerOrderNode))
        ) {
            return;
        }

        this.waitForGuideTriggerSlothOrderClone();
    }

    private getOrCreateGuideTriggerSlothOrderClone() {
        if (this.guideTriggerOrderNode && cc.isValid(this.guideTriggerOrderNode)) {
            return this.guideTriggerOrderNode;
        }

        const orderNode = this.getGuideTriggerSlothOrderNode(0, false);
        if (!orderNode) {
            return undefined;
        }

        this.refreshGuideTargetLayout(orderNode);
        this.scrollOrderTargetIntoView(orderNode);
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameNode && cc.isValid(gameNode)) {
            this.emit(UIEventName.UIGame_flushOrderViewport, gameNode);
        }
        this.refreshGuideTargetLayout(orderNode);
        if (!this.isGuideOrderContentReady(orderNode)) {
            return undefined;
        }
        const cloneNode = this.cloneNodeToGuideContainer(orderNode, { refreshLayout: false });
        if (!cloneNode) {
            return undefined;
        }

        this.guideTriggerOrderNode = cloneNode;
        this.refreshGuideOrderProxyVisual(cloneNode);
        return cloneNode;
    }

    private onGuideTriggerSlothOrderClick() {
        if (this.guideTrigger !== GuideTriggerSlothOrderID || this.guideTriggerCount !== 2) {
            return;
        }

        this.completeGuideTriggerSlothOrder(true);
    }

    private completeGuideTriggerSlothOrder(openOrderDetail: boolean): void {
        const cloneNode = this.guideTriggerOrderNode;
        const orderGuid = cloneNode && cc.isValid(cloneNode) ? this.getGuideOrderNodeGuid(cloneNode) : 0;
        const originalOrderNode = this.getGuideTriggerSlothOrderNode(orderGuid, false);
        const originalAvatarNode = originalOrderNode ? this.getOrderAvatarNode(originalOrderNode) : undefined;
        const cloneButton = cloneNode?.getComponent(cc.Button);
        if (cloneButton) {
            cloneButton.interactable = false;
        }
        cloneNode?.targetOff(this);

        this.guideModel.netGuideTrigger(GuideTriggerSlothOrderID);
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.destroyGuideView();

        if (openOrderDetail && originalAvatarNode && cc.isValid(originalAvatarNode)) {
            originalAvatarNode.emit('click', originalAvatarNode.getComponent(cc.Button));
        }
    }

    private clearGuideTriggerOrderNode() {
        if (this.guideTriggerOrderNode && cc.isValid(this.guideTriggerOrderNode)) {
            this.guideTriggerOrderNode.destroy();
        }
        this.guideTriggerOrderNode = undefined;
        this.guideTriggerOrderIconGuid = 0;
        this.guideTriggerOrderIconLocked = false;
    }

    private getGuideTriggerOrderIconTarget(requestedGuid = 0) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getNodeByPath(gameNode, 'orderScroll/view/content/orderGroup');
        const orderNode = orderGroup?.children.find(
            node =>
                cc.isValid(node) &&
                getOrderContentEntryActive(node) &&
                Number((node as GuideOrderRuntimeNode).__orderGuid || this.getGuideOrderNodeGuid(node)) > 0 &&
                (!requestedGuid ||
                    Number((node as GuideOrderRuntimeNode).__orderGuid || this.getGuideOrderNodeGuid(node)) ===
                        requestedGuid),
        );
        const orderGuid = orderNode
            ? Number((orderNode as GuideOrderRuntimeNode).__orderGuid || this.getGuideOrderNodeGuid(orderNode))
            : 0;
        return orderNode ? { orderGuid, orderNode } : undefined;
    }

    private showGuideTriggerOrderIconIntro() {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        // The avatar's appearance fallback can take 2.5s after the order render has finished.
        this.waitForGuideTarget(attempt => this.tryShowGuideTriggerOrderIconIntro(attempt), {
            readyTimeoutMs: 3500,
            suspendInteraction: false,
            closeOnTimeout: false,
        });
    }

    private tryShowGuideTriggerOrderIconIntro(attempt: number): boolean {
        const target = this.getGuideTriggerOrderIconTarget();
        if (!target?.orderNode) {
            if (attempt === 1) {
                this.emitUI(UIEventName.UIGame_refreshOrder);
            }
            return false;
        }
        this.prepareGuideOrderItemDetailTarget(target.orderNode);
        const readyTarget = this.getGuideTriggerOrderIconTarget();
        const orderNode = readyTarget?.orderNode;
        const spriteNode = orderNode?.getChildByName('Sprite');
        const iconGroup = spriteNode?.getChildByName('iconGroup');
        const icon1 = iconGroup?.getChildByName('icon1');
        const ready =
            !!orderNode?.active &&
            getOrderViewportChildActive(spriteNode) &&
            !!iconGroup?.active &&
            !!icon1?.active &&
            !this.isOrderAvatarTransitionPlaying(orderNode) &&
            Math.abs(iconGroup.scaleX - 1) <= 0.001 &&
            Math.abs(iconGroup.scaleY - 1) <= 0.001;
        if (!ready) {
            return false;
        }
        const clone = this.cloneNodeToGuideContainer(iconGroup, { refreshLayout: false, preserveWorldScale: true });
        if (!clone) {
            return false;
        }
        this.guideTriggerOrderNode = clone;
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.guideTriggerOrderIconGuid = readyTarget?.orderGuid || target.orderGuid;
        this.setGuideOrderProxyInteractable(clone, false, true);
        clone.children.forEach(icon => {
            if (!icon.active || !/^icon\d+$/.test(icon.name)) {
                return;
            }
            const button = icon.getComponent(cc.Button) || icon.addComponent(cc.Button);
            icon.off('click');
            button.clickEvents = [];
            button.enabled = true;
            button.interactable = true;
            icon.on('click', () => this.onLinearOrderIconClick(icon.name), this);
        });
        this.playShouzhiAtNode(clone);
        return true;
    }

    private onLinearOrderIconClick(iconName: string) {
        if (this.guide !== 10 || this.guideTriggerOrderIconLocked) {
            return;
        }
        const target = this.getGuideTriggerOrderIconTarget(this.guideTriggerOrderIconGuid);
        const sourceIcon = target?.orderNode
            ?.getChildByName('Sprite')
            ?.getChildByName('iconGroup')
            ?.getChildByName(iconName);
        if (!sourceIcon || !cc.isValid(sourceIcon, true) || !sourceIcon.active) {
            this.clearGuideTriggerOrderNode();
            this.showGuideTriggerOrderIconIntro();
            return;
        }
        this.completeLinearOrderIconGuide(sourceIcon);
    }

    private completeLinearOrderIconGuide(sourceIcon?: cc.Node) {
        if (this.guide !== 10 || this.guideTriggerOrderIconLocked) {
            return;
        }
        this.guideTriggerOrderIconLocked = true;
        this.cancelGuideTargetWait();
        this.hideShouzhiGuide();
        if (this.guideTriggerOrderNode) {
            this.guideTriggerOrderNode.active = false;
        }
        this.guideModel.netGuild('10');
        if (sourceIcon && cc.isValid(sourceIcon, true)) {
            sourceIcon.emit('click', sourceIcon.getComponent(cc.Button));
        }
    }

    private clearGuideTriggerTaskDetailNode() {
        const taskDetailNode = this.guideTriggerTaskDetailState.node;
        if (taskDetailNode && cc.isValid(taskDetailNode)) {
            taskDetailNode.targetOff(this);
            taskDetailNode.destroy();
        }
        this.guideTriggerTaskDetailState.node = undefined;
        this.guideTriggerTaskDetailState.originalNode = undefined;
    }

    private clearGuideTriggerAirDetailNodes() {
        this.guideTriggerAirDetailNodes.forEach(node => {
            if (node && cc.isValid(node)) {
                node.targetOff(this);
                node.destroy();
            }
        });
        this.guideTriggerAirDetailNodes.length = 0;
    }

    private clearGuideTriggerBubbleNodes(resetTarget = false) {
        this.guideTriggerBubbleState.targetItemNode = undefined;
        this.guideTriggerBubbleState.nodes.forEach(node => {
            if (node && cc.isValid(node)) {
                node.targetOff(this);
                node.destroy();
            }
        });
        this.guideTriggerBubbleState.nodes.length = 0;
        this.guideTriggerBubbleState.clickLocked = false;
        if (resetTarget) {
            const speedTimeNode = this.guideTriggerBubbleState.speedTimeNode;
            if (
                speedTimeNode &&
                cc.isValid(speedTimeNode) &&
                this.guideTriggerBubbleState.speedTimeWasActive !== undefined
            ) {
                speedTimeNode.active = this.guideTriggerBubbleState.speedTimeWasActive;
            }
            this.guideTriggerBubbleState.speedTimeNode = undefined;
            this.guideTriggerBubbleState.speedTimeWasActive = undefined;
            this.guideTriggerBubbleState.targetGitemid = 0;
            this.guideTriggerBubbleState.targetGuid = 0;
            this.guideTriggerBubbleState.readyGitemid = 0;
        }
    }

    private clearGuideTriggerBoardDetailNodes(resetTarget = false) {
        this.guideTriggerBoardDetailState.targetItemNode = undefined;
        this.guideTriggerBoardDetailState.nodes.forEach(node => {
            if (node && cc.isValid(node)) {
                node.targetOff(this);
                node.destroy();
            }
        });
        this.guideTriggerBoardDetailState.nodes.length = 0;
        this.guideTriggerBoardDetailState.clickLocked = false;
        this.guideTriggerBoardDetailState.originalDetailClickNode = undefined;
        if (resetTarget) {
            this.guideTriggerBoardDetailState.targetGitemid = 0;
            this.guideTriggerBoardDetailState.targetGuid = 0;
            this.guideTriggerBoardDetailState.targetItemId = 0;
        }
    }

    private clearGuideTriggerSpeedTarget() {
        const innerMask = this.getMaskTypeInnerNode('maskNull');
        innerMask?.off('click', this.onGuideTriggerSpeedNextStepClick, this);
        innerMask?.off('click', this.onGuideTriggerSpeedFinishClick, this);
        const cloneNode = this.guideTriggerSpeedState.node;
        if (cloneNode && cc.isValid(cloneNode)) {
            cloneNode.targetOff(this);
            cloneNode.destroy();
        }
        this.guideTriggerSpeedState.node = undefined;
        this.guideTriggerSpeedState.clickLocked = false;
        this.guideTriggerSpeedState.completionStage = 'idle';
    }

    private destroyGuideTriggerSpeedGuide() {
        const guideNode = UIManager.Instance.GetUIView(UIName.UISpeedGuide);
        if (guideNode && cc.isValid(guideNode)) {
            UIManager.Instance.DestroyUIView(UIName.UISpeedGuide);
        }
    }

    private setGuideTriggerSpeedGuideClosePending(pending: boolean) {
        const guideNode = UIManager.Instance.GetUIView(UIName.UISpeedGuide);
        guideNode?.getComponent(UISpeedGuideUICtrl)?.setClosePending(pending);
    }

    private destroyGuideTriggerSpeedDetail() {
        if (!this.guideTriggerSpeedState.detailOpened) {
            return;
        }
        this.guideTriggerSpeedState.detailOpened = false;
        const detailNode = UIManager.Instance.GetUIView(UIName.UISpeedDetail);
        if (detailNode && cc.isValid(detailNode)) {
            UIManager.Instance.DestroyUIView(UIName.UISpeedDetail);
        }
    }

    private setFeedBackGuideTriggering(isGuideTriggering: boolean) {
        const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
        const feedBackCtrl = feedBackNode?.getComponent(UIFeedBackUICtrl);
        if (feedBackCtrl) {
            feedBackCtrl.setGuideTriggering(isGuideTriggering);
        }
    }

    private isGuideTriggerFeedBackTargetReady(feedBackNode?: cc.Node, targetNode?: cc.Node | null) {
        if (!feedBackNode || !cc.isValid(feedBackNode) || !targetNode || !cc.isValid(targetNode)) {
            return false;
        }
        if (!feedBackNode.activeInHierarchy || !targetNode.activeInHierarchy) {
            return false;
        }

        return feedBackNode.getComponent(UIFeedBackUICtrl)?.isGuideTargetReady() === true;
    }

    private prepareGuideOrderFireRewardTarget(orderNode: cc.Node) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!gameNode || !cc.isValid(gameNode) || !cc.isValid(orderNode)) {
            return;
        }

        this.refreshGuideOrderFireRewardLayout(orderNode);
        this.emit(UIEventName.UIGame_flushOrderViewport, gameNode);
        this.scrollOrderTargetIntoView(orderNode);
        this.emit(UIEventName.UIGame_flushOrderViewport, gameNode);
        this.refreshGuideOrderFireRewardLayout(orderNode);
    }

    private prepareGuideOrderItemDetailTarget(orderNode: cc.Node) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!gameNode || !cc.isValid(gameNode) || !cc.isValid(orderNode)) {
            return;
        }

        this.refreshGuideOrderItemDetailLayout(orderNode);
        this.emit(UIEventName.UIGame_flushOrderViewport, gameNode);
        this.scrollOrderTargetIntoView(orderNode);
        this.emit(UIEventName.UIGame_flushOrderViewport, gameNode);
        this.refreshGuideOrderItemDetailLayout(orderNode);
    }

    private refreshGuideOrderFireRewardLayout(orderNode: cc.Node) {
        const rewardNode = orderNode.getChildByName('rewardNode');
        const rewardGroup = rewardNode?.getChildByName('rewardGroup');
        rewardGroup?.getComponent(cc.Layout)?.updateLayout();
        rewardNode?.getComponent(cc.Layout)?.updateLayout();
        this.refreshGuideTargetLayout(orderNode);
    }

    private refreshGuideOrderItemDetailLayout(orderNode: cc.Node) {
        const iconGroup = orderNode.getChildByName('Sprite')?.getChildByName('iconGroup');
        iconGroup?.getComponent(cc.Layout)?.updateLayout();
        this.refreshGuideTargetLayout(orderNode);
        iconGroup?.getComponent(cc.Layout)?.updateLayout();
    }

    private refreshGuideTargetLayout(targetNode: cc.Node) {
        const layouts: cc.Layout[] = [];
        let parent = targetNode.parent;
        while (parent && cc.isValid(parent) && !(parent instanceof cc.Scene)) {
            const layout = parent.getComponent(cc.Layout);
            if (layout?.enabled) {
                layouts.push(layout);
            }
            parent = parent.parent;
        }
        for (let i = layouts.length - 1; i >= 0; i--) {
            layouts[i].updateLayout();
        }
    }

    public isIdleTargetHintMode(target?: UIGameIdleHintTarget) {
        return !!this.idleTargetHint && (!target || this.idleTargetHint === target);
    }

    public isIdleTargetHintValid() {
        return (
            !!this.idleTargetHint &&
            !!this.idleTargetHintNode &&
            cc.isValid(this.idleTargetHintNode) &&
            getUIGameIdleHintTargetNode(this.idleTargetHint) === this.idleTargetHintNode
        );
    }

    public isHighestGeneratorHintMode() {
        return !!this.highestGeneratorHint;
    }

    public isClientGuideMode(): boolean {
        return !!this.clientGuide;
    }

    private showClientGuide(id: number): void {
        if (this.guideModel.getPendingClientGuide() !== id) {
            this.destroyGuideView();
            return;
        }
        this.resetGuidePresentationForRuntimeHint();
        this.clientGuide = { id };
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.waitForGuideTarget(
            attempt => {
                if (!UIUtil.isOnlyUIView([UIName.UIGame, UIName.UIGameGuide])) return false;
                const game = UIManager.Instance.GetUIView(UIName.UIGame);
                const flow = game?.getComponent(TriggerOrderItemDetail);
                const target = flow?.getTarget(id);
                if (!flow || !target) {
                    if (attempt === 1) this.emitUI(UIEventName.UIGame_refreshOrder);
                    return false;
                }
                this.prepareGuideOrderItemDetailTarget(target.orderNode);
                const readyTarget = flow.getTarget(id);
                const inputRoot = UIManager.Instance.node;
                if (this.clientGuide?.id !== id || !readyTarget || !inputRoot || !cc.isValid(inputRoot)) return false;
                const button = readyTarget.orderNode.getChildByName('button');
                if (!button || !cc.isValid(button, true)) return false;
                this.clientGuide.target = readyTarget.orderNode;
                this.showClientGuideHand();
                if (!this.getGuideClickNode()?.activeInHierarchy) return false;
                this.clientGuide.inputRoot = inputRoot;
                inputRoot.on(cc.Node.EventType.TOUCH_START, this.closeClientGuideOnTouch, this, true);
                PlayerManager.getInstance().removeGuideClient(this.clientGuide.id);
                this.schedule(this.refreshClientGuideVisibility, 0.1);
                return true;
            },
            {
                suspendInteraction: false,
                onTimeout: () => this.destroyGuideView(),
            },
        );
    }

    private showClientGuideHand(): void {
        const order = this.clientGuide?.target;
        if (!order || !cc.isValid(order, true) || !order.activeInHierarchy) return;
        const target = order.getChildByName('button');
        if (!target || !cc.isValid(target, true)) return;
        const centerOffset = cc.v2((0.5 - target.anchorX) * target.width, (0.5 - target.anchorY) * target.height);
        const center = this.node.convertToNodeSpaceAR(target.convertToWorldSpaceAR(centerOffset));
        const origin = this.node.convertToNodeSpaceAR(target.convertToWorldSpaceAR(cc.v2()));
        this.showGuideClickAtNode(target, cc.v2(center.x - origin.x, center.y - origin.y));
    }

    private refreshClientGuideVisibility(): void {
        const target = this.clientGuide?.target;
        const game = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!game?.activeInHierarchy || !target || !cc.isValid(target, true)) {
            this.destroyGuideView();
            return;
        }
        if (!UIUtil.isOnlyUIView([UIName.UIGame, UIName.UIGameGuide]) || !target.activeInHierarchy) {
            this.hideShouzhiGuide();
        } else if (!this.getGuideClickNode()?.active) {
            this.showClientGuideHand();
        }
    }

    private closeClientGuideOnTouch(): void {
        if (this.clientGuide?.target) this.destroyGuideView();
    }

    private clearClientGuide(): void {
        const inputRoot = this.clientGuide?.inputRoot;
        if (inputRoot && cc.isValid(inputRoot)) {
            inputRoot.off(cc.Node.EventType.TOUCH_START, this.closeClientGuideOnTouch, this, true);
        }
        this.unschedule(this.refreshClientGuideVisibility);
        this.clientGuide = undefined;
    }

    public isGeneratorUpgradeConfirmMode(): boolean {
        return !!this.generatorUpgradeConfirmGuide;
    }

    public getGeneratorUpgradeConfirmContext(): { guideId: number; guideTriggerId: number } | undefined {
        if (!this.isGeneratorUpgradeConfirmMode() || !this.generatorUpgradeConfirmContext) return undefined;
        return { ...this.generatorUpgradeConfirmContext };
    }

    private showGeneratorUpgradeConfirm(data: UIGameGuideOpenData): void {
        const guideId = Number(data.id) || 0;
        const isGuideTriggerTable =
            data.guideTable === UIGameGuideTable.TBGuideTrigger || Number(data.guideTable) === 1;
        this.generatorUpgradeConfirmContext = isGuideTriggerTable
            ? { guideId: 0, guideTriggerId: guideId }
            : { guideId, guideTriggerId: 0 };
        this.unbindHighestGeneratorHintOperation();
        this.highestGeneratorHint = undefined;
        this.resetGuidePresentationForRuntimeHint();
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.generatorUpgradeConfirmGuide = new GeneratorUpgradeConfirmGuide(this);
        if (isGuideTriggerTable && GuideTriggerGeneratorUpgradeIDs.includes(guideId)) {
            this.hideOverlay();
        } else {
            this.refreshOverlay({
                desc: '恭喜你，合出了第一个<color=#2994E7>商店棋子：简易餐车</color>，可以为动物们提供<color=#2994E7>美食</color>。',
                pos: '0,500',
            });
        }

        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.waitForGuideTarget(() => this.generatorUpgradeConfirmGuide?.show() === true, {
            suspendInteraction: false,
            onTimeout: () => this.destroyGuideView(),
        });
    }

    public showGeneratorUpgradeConfirmTarget(target: cc.Node): cc.Node | undefined {
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        const clone = this.cloneNodeToGuideContainer(target, { preserveWorldScale: true });
        if (!clone) return undefined;
        this.setGuideOrderProxyInteractable(clone, false);
        this.setGuideOrderButtonOpen(clone);
        clone.getComponent(cc.Button).clickEvents = [];
        if (this.generatorUpgradeConfirmContext?.guideTriggerId !== GuideTriggerGeneratorUpgrade2ID) {
            this.showGuideClickAtNode(clone);
        }
        return clone;
    }

    private refreshHighestGeneratorHint(hint: UIGameHighestGeneratorHint) {
        const targetNode = getUIGameHighestGeneratorHintNode(Number(hint.series || 0));
        if (!targetNode) {
            this.destroyGuideView();
            return false;
        }

        getUIGameGeneratorHintProvider()?.clearIdleHint();
        this.resetGuidePresentationForRuntimeHint();
        this.highestGeneratorHint = {
            itemId: Number(hint.itemId || 0),
            series: Number(hint.series || 0),
        };
        this.refreshGuideTargetLayout(targetNode);
        this.showGuideClickAtNode(targetNode);
        this.bindHighestGeneratorHintOperation();
        this.scheduleOnce(this.closeHighestGeneratorHintAfterAnimation, 3.6);
        return true;
    }

    private resetGuidePresentationForRuntimeHint() {
        this.unscheduleAllCallbacks();
        this.cancelGuideTargetWait();
        UIGameGuideUICtrl.idleTargetHintRequested = undefined;
        this.idleTargetHint = undefined;
        this.idleTargetHintNode = undefined;
        this.idleTargetHintCycleCallback = undefined;
        this.currentGuideHandCells = [];
        this.currentGuideMergeCells = [];
        this.pendingGuideMergeRequest = undefined;
        this.clearActivityOrderGuidePresentation();
        this.clearOrderItemDetailGuidePresentation();
        this.getComponent(TriggerWarehouse)?.clearStep();
        this.getComponent(TriggerFactory)?.clearStep();
        this.getComponent(TriggerFireDetail)?.clearStep();
        this.getComponent(TriggerOrderFireReward)?.clearStep();
        this.finishGuideTriggerTaskDetailLoading();
        this.setFeedBackGuideTriggering(false);
        this.clearGuideTriggerFeedNode();
        this.clearGuideTriggerOrderNode();
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerBubbleNodes(true);
        this.clearGuideTriggerBoardDetailNodes(true);
        this.clearGuideTriggerSpeedTarget();
        this.destroyGuideTriggerSpeedGuide();
        this.destroyGuideTriggerSpeedDetail();
        this.clearGuideTriggerTaskDetailNode();
        this.hideOverlay();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideShouzhiGuide();
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideTriggerCoinInteraction();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.guideOrderProxyClickLocked = false;
        this.guideModel.clearGuideInteractionRule();
        this.guide = 0;
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
    }

    private bindHighestGeneratorHintOperation() {
        const uiRoot = UIManager.Instance.uiRoot;
        if (!uiRoot || !cc.isValid(uiRoot)) {
            return;
        }
        uiRoot.off(cc.Node.EventType.TOUCH_START, this.closeHighestGeneratorHintOnOperation, this, true);
        uiRoot.on(cc.Node.EventType.TOUCH_START, this.closeHighestGeneratorHintOnOperation, this, true);
    }

    private unbindHighestGeneratorHintOperation() {
        const uiRoot = UIManager.Instance?.uiRoot;
        if (!uiRoot || !cc.isValid(uiRoot)) {
            return;
        }
        uiRoot.off(cc.Node.EventType.TOUCH_START, this.closeHighestGeneratorHintOnOperation, this, true);
    }

    private closeHighestGeneratorHint() {
        if (!this.highestGeneratorHint) {
            return;
        }
        this.unbindHighestGeneratorHintOperation();
        this.unschedule(this.closeHighestGeneratorHintAfterAnimation);
        this.highestGeneratorHint = undefined;
        this.hideShouzhiGuide();
        this.resumeIdleHintAfterHighestGeneratorHint();
        UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
    }

    private resumeIdleHintAfterHighestGeneratorHint() {
        this.emitUI(UIEventName.UIGame_playNearestMergeHint, { delay: MergeHintDelay.BoardChange });
    }

    public refreshIdleTargetHint(target: UIGameIdleHintTarget) {
        this.idleTargetHintCycleCallback = undefined;
        this.cancelGuideTargetWait();
        this.clearActivityOrderGuidePresentation();
        const targetNode = getUIGameIdleHintTargetNode(target);
        if (!targetNode) {
            if (this.idleTargetHint) {
                this.closeIdleTargetHint();
            } else {
                UIGameGuideUICtrl.idleTargetHintRequested = undefined;
                this.destroyGuideView();
            }
            return false;
        }

        this.getComponent(TriggerWarehouse)?.clearStep();
        this.getComponent(TriggerFactory)?.clearStep();
        UIGameGuideUICtrl.idleTargetHintRequested = target;
        this.getComponent(TriggerFireDetail)?.clearStep();
        this.getComponent(TriggerOrderFireReward)?.clearStep();
        this.idleTargetHint = target;
        this.idleTargetHintNode = targetNode;
        this.guide = 0;
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.finishGuideTriggerTaskDetailLoading();
        this.setFeedBackGuideTriggering(false);
        this.clearGuideTriggerFeedNode();
        this.clearGuideTriggerOrderNode();
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerSpeedTarget();
        this.destroyGuideTriggerSpeedGuide();
        this.destroyGuideTriggerSpeedDetail();
        this.clearGuideTriggerTaskDetailNode();
        this.hideOverlay();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.guideOrderProxyClickLocked = false;
        this.guideModel.clearGuideInteractionRule();
        this.refreshGuideTargetLayout(targetNode);
        this.showGuideClickAtNode(targetNode);
        return true;
    }

    private scrollOrderTargetIntoView(targetNode: cc.Node) {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderScrollNode = this.getNodeByPath(gameView, 'orderScroll');
        const viewNode = this.getNodeByPath(orderScrollNode, 'view');
        const scrollView = orderScrollNode?.getComponent(cc.ScrollView);
        if (!viewNode || !cc.isValid(viewNode) || !scrollView) {
            return;
        }

        scrollView.stopAutoScroll();
        const currentOffset = scrollView.getScrollOffset();
        const maxOffset = scrollView.getMaxScrollOffset();
        const targetWorldPos = targetNode.convertToWorldSpaceAR(cc.v2());
        const targetViewPos = viewNode.convertToNodeSpaceAR(targetWorldPos);
        const targetOffsetX = Math.max(0, Math.min(maxOffset.x, -currentOffset.x + targetViewPos.x));

        scrollView.scrollToOffset(cc.v2(targetOffsetX, 0), 0);
    }

    private closeIdleTargetHint() {
        if (!this.idleTargetHint) {
            return;
        }
        UIGameGuideUICtrl.idleTargetHintRequested = undefined;
        this.idleTargetHint = undefined;
        this.idleTargetHintNode = undefined;
        this.hideShouzhiGuide();
        UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
    }

    public setIdleTargetHintCycleCallback(callback: () => void) {
        if (this.idleTargetHint) this.idleTargetHintCycleCallback = callback;
    }

    private showGuideClickAtNode(targetNode: cc.Node, offset?: cc.Vec2) {
        this.clearLeftGroupGuideClickFollow();
        const clickNode = this.getChildByUrl('click');
        if (!clickNode || !cc.isValid(targetNode)) {
            return;
        }

        const worldPos = targetNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const guidePos = this.node.convertToNodeSpaceAR(worldPos);
        this.setGuideClickVisuals(clickNode, true);
        clickNode.zIndex = LayerZIndex.GuideClick;
        clickNode.setSiblingIndex(this.node.childrenCount - 1);
        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        clickNode.setPosition(guidePos.x + (offset?.x || 0), guidePos.y + (offset?.y || 0));
        clickNode.active = true;
        this.followLeftGroupGuideClick(targetNode, offset);

        const shouzhi = this.getGuideClickShouzhiNode(clickNode);
        const lightQuan = this.getGuideClickLightQuanNode(clickNode);
        this.stopShouzhiClickScaleTween(shouzhi);
        UIUtil.stopShouzhiLightQuanTween(lightQuan);
        UIUtil.playShouzhiLightQuanTween(lightQuan);
        this.playShouzhiClickScaleTween(shouzhi);
    }

    private followLeftGroupGuideClick(targetNode: cc.Node, offset?: cc.Vec2) {
        if (targetNode.parent?.name !== 'leftGroup' && !this.idleTargetHint && !this.clientGuide) {
            return;
        }
        const offsetX = offset?.x || 0;
        const offsetY = offset?.y || 0;
        const refreshPosition = () => {
            if (!cc.isValid(this.node) || !cc.isValid(targetNode)) {
                this.clearLeftGroupGuideClickFollow();
                return;
            }
            const clickNode = this.getGuideClickNode();
            if (!clickNode?.active) {
                return;
            }
            const worldPos = targetNode.convertToWorldSpaceAR(cc.v2());
            const guidePos = this.node.convertToNodeSpaceAR(worldPos);
            clickNode.setPosition(guidePos.x + offsetX, guidePos.y + offsetY);
        };
        const nodes: cc.Node[] = [];
        // Layout changes the target position after siblings are shown, hidden or reordered.
        // Ancestor movement also covers leftGroup layout and orderScroll scrolling.
        let node = targetNode;
        while (node && cc.isValid(node) && !(node instanceof cc.Scene)) {
            nodes.push(node);
            node.on('position-changed', refreshPosition, this);
            node.on('scale-changed', refreshPosition, this);
            node = node.parent;
        }
        this.leftGroupGuideClickFollow = { nodes, refreshPosition };
    }

    private clearLeftGroupGuideClickFollow() {
        const follow = this.leftGroupGuideClickFollow;
        this.leftGroupGuideClickFollow = undefined;
        follow?.nodes.forEach(node => {
            if (cc.isValid(node)) {
                node.off('position-changed', follow.refreshPosition, this);
                node.off('scale-changed', follow.refreshPosition, this);
            }
        });
    }

    private refreshGuideAction() {
        this.currentGuideHandCells = [];
        this.currentGuideMergeCells = [];
        this.clearGuideTriggerAirDetailNodes();
        this.clearGuideTriggerSpeedTarget();
        this.destroyGuideTriggerSpeedGuide();
        this.destroyGuideTriggerSpeedDetail();
        this.hideGuideMask('mask');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideShouzhiGuide();
        this.clearGuideBagProxy();
        this.clearGuideBoardItemProxy();
        this.clearGuideBoardItemMask();
        this.clearGuideSpeedProxy();
        this.clearGuideOrderProxy();
        this.guideOrderProxyClickLocked = false;
        this.guideModel.clearGuideInteractionRule();
        const guideData = this.tbGuide.get(this.guide);
        if (this.guide >= 12 && this.refreshConfigGuideAction(guideData)) {
            return;
        }

        switch (this.guide) {
            case 1:
                this.showGuideMask('maskB');
                break;
            case 2:
                const guide2Cells = [
                    { y: 3, x: 1 },
                    { y: 4, x: 1 },
                ];
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: guide2Cells,
                        handCells: guide2Cells,
                        offset: cc.v2(0, 5),
                        mergeOnly: true,
                    }),
                );
                break;
            case 3:
                const guide3Cells = [
                    { y: 4, x: 1 },
                    { y: 4, x: 2 },
                ];
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: guide3Cells,
                        handCells: guide3Cells,
                        offset: cc.v2(0, 5),
                        mergeOnly: true,
                    }),
                );
                break;
            case 4:
                const guide4Cells = [
                    { y: 4, x: 2 },
                    { y: 4, x: 3 },
                ];
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: guide4Cells,
                        handCells: guide4Cells,
                        dragCells: guide4Cells,
                        mergeOnly: true,
                    }),
                );
                break;
            case 6:
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: [
                            { y: 3, x: 1 },
                            { y: 5, x: 3 },
                        ],
                        handCells: [{ y: 4, x: 3 }],
                        clickCells: [{ y: 4, x: 3 }],
                        dragCells: [],
                    }),
                );
                break;
            case 7:
                const guide7Cells = [
                    { y: 4, x: 1 },
                    { y: 4, x: 2 },
                ];
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: guide7Cells,
                        handCells: guide7Cells,
                        mergeOnly: true,
                    }),
                );
                break;
            case 8:
                const guide8Cells = [
                    { y: 4, x: 2 },
                    { y: 3, x: 2 },
                ];
                this.waitForGuideTarget(() =>
                    this.tryShowGuideMask('maskType', {
                        maskCells: guide8Cells,
                        handCells: guide8Cells,
                        mergeOnly: true,
                    }),
                );
                break;
            case 9:
                this.showGuideOrderProxy();
                break;
            case 10:
                this.showGuideTriggerOrderIconIntro();
                break;
            case 11:
                this.waitForGuideTarget(() => this.refreshGuideTargetItemSoftGuide(this.tbGuide.get(this.guide)));
                break;
        }
    }

    private refreshConfigGuideAction(guideData?: TBGuide) {
        if (!guideData) {
            return false;
        }

        if (Number(guideData.cate) === 1) {
            this.waitForGuideTarget(() => this.refreshGuideTargetItemSoftGuide(guideData));
            return true;
        }

        if (Number(guideData.cate) === 2) {
            this.showGuideOrderProxy({
                maskName: 'maskNull',
                orderGuid: Number(guideData.value || 0),
            });
            return true;
        }

        if (Number(guideData.cate) === 5) {
            this.waitForGuideTarget(() => this.showGuideTargetItemMerge(guideData));
            return true;
        }

        if (Number(guideData.cate) === 6) {
            this.showGuideBoardItemMask();
            return true;
        }

        return false;
    }

    private tryShowGuideMask(maskName: string, options: GuideMaskOptions): boolean {
        const targetCells = [...(options.maskCells || []), ...(options.handCells || [])];
        if (targetCells.some(cell => !this.getBoardCellGuidePos(cell))) {
            return false;
        }

        this.showGuideMask(maskName, options);
        return true;
    }

    private showGuideMask(maskName: string, options: GuideMaskOptions = {}) {
        const maskNode = this.getChildByUrl(maskName);
        if (!maskNode) {
            return;
        }

        const maskCells = options.maskCells || [];
        const handCells = options.handCells || maskCells;
        const offset = options.offset || cc.v2(0, 0);
        if (options.mergeOnly && handCells.length >= 2) {
            this.currentGuideMergeCells = handCells.map(cell => ({ x: cell.x, y: cell.y }));
        }

        maskNode.active = true;
        this.refreshGuideMaskClick(maskName, maskNode);
        if (!this.isMaskTypeNode(maskName)) {
            this.refreshGuideInteractionRule(options, handCells);
            this.playShouzhiGuide(...handCells);
            return;
        }
        this.setMaskTypeInnerBlockEnabled(maskName, false);
        const startCoord = maskCells[0];
        const endCoord = maskCells[1];
        if (!startCoord || !endCoord) {
            maskNode.active = false;
            this.setMaskTypeInnerBlockEnabled(maskName, true);
            return;
        }
        const bounds = this.getBoardMaskBounds(startCoord, endCoord);
        if (!bounds) {
            maskNode.active = false;
            this.setMaskTypeInnerBlockEnabled(maskName, true);
            return;
        }
        maskNode.width = bounds.width;
        maskNode.height = bounds.height;
        maskNode.setPosition(
            bounds.x + bounds.width * maskNode.anchorX + offset.x,
            bounds.y + bounds.height * maskNode.anchorY + offset.y,
        );
        this.refreshGuideInteractionRule(options, handCells, maskNode);
        this.refreshMaskTypeBlockers(maskNode);
        this.playShouzhiGuide(...handCells);
    }

    private showGuideNodeCutout(nodes: cc.Node[]): boolean {
        const maskNode = this.getChildByUrl('maskType');
        if (!maskNode || nodes.length === 0) {
            return false;
        }
        let left = Infinity;
        let right = -Infinity;
        let bottom = Infinity;
        let top = -Infinity;
        nodes.forEach(node => {
            const minX = -node.width * node.anchorX;
            const minY = -node.height * node.anchorY;
            [
                cc.v2(minX, minY),
                cc.v2(minX + node.width, minY),
                cc.v2(minX, minY + node.height),
                cc.v2(minX + node.width, minY + node.height),
            ].forEach(corner => {
                const position = this.node.convertToNodeSpaceAR(node.convertToWorldSpaceAR(corner));
                left = Math.min(left, position.x);
                right = Math.max(right, position.x);
                bottom = Math.min(bottom, position.y);
                top = Math.max(top, position.y);
            });
        });
        maskNode.active = true;
        maskNode.targetOff(this);
        maskNode.width = right - left;
        maskNode.height = top - bottom;
        maskNode.setPosition(left + maskNode.width * maskNode.anchorX, bottom + maskNode.height * maskNode.anchorY);
        this.setMaskTypeInnerBlockEnabled('maskType', false);
        this.refreshMaskTypeBlockers(maskNode);
        return true;
    }

    private refreshGuideInteractionRule(options: GuideMaskOptions, handCells: BoardCellCoord[], maskNode?: cc.Node) {
        let dragWorldBounds: GameGuideInteractionRule['dragWorldBounds'];
        const isLinearMerge = !this.guideTrigger && [2, 3, 4, 7, 8].includes(this.guide);
        const isTriggerMerge =
            this.guideTriggerCount === 0 &&
            [GuideTriggerCartMergeID, GuideTriggerFoodMergeID, GuideTriggerAnimalCoinMergeID].includes(
                this.guideTrigger,
            );
        if (maskNode && options.mergeOnly && (isLinearMerge || isTriggerMerge)) {
            const left = -maskNode.width * maskNode.anchorX;
            const bottom = -maskNode.height * maskNode.anchorY;
            const corners = [
                cc.v2(left, bottom),
                cc.v2(left + maskNode.width, bottom),
                cc.v2(left, bottom + maskNode.height),
                cc.v2(left + maskNode.width, bottom + maskNode.height),
            ].map(point => maskNode.convertToWorldSpaceAR(point));
            dragWorldBounds = {
                left: Math.min(...corners.map(point => point.x)),
                right: Math.max(...corners.map(point => point.x)),
                bottom: Math.min(...corners.map(point => point.y)),
                top: Math.max(...corners.map(point => point.y)),
            };
        }
        this.guideModel.setGuideInteractionRule({
            clickCells: options.clickCells || [],
            dragCells: options.dragCells || handCells,
            dragWorldBounds,
            mergeOnly: options.mergeOnly,
            guideTriggerId: options.guideTriggerId,
        });
    }

    private hideGuideMask(maskName: string) {
        const maskNode = this.getChildByUrl(maskName);
        if (maskNode) {
            maskNode.active = false;
            maskNode.targetOff(this);
        }
        if (this.isMaskTypeNode(maskName)) {
            this.hideMaskTypeBlockers();
            this.setMaskTypeInnerBlockEnabled(maskName, true);
        }
    }

    private isMaskTypeNode(maskName: string) {
        return maskName.indexOf('maskType') === 0 || maskName === 'maskNull';
    }

    private refreshGuideMaskClick(maskName: string, maskNode: cc.Node) {
        maskNode.targetOff(this);
        if (maskName === 'maskB' && this.guideTrigger !== GuideTriggerFactoryID) {
            maskNode.on('click', this.onMaskBClick, this);
        }
    }

    private onGuideTriggerFeedBackIntroClick() {
        if (this.guideTrigger === 1 && this.guideTriggerCount === 1) {
            const state = this.guideTriggerFeedbackState;
            if (state.skinClicked || state.maskActive || state.animating) return;
            const feedBackNode = UIManager.Instance.GetUIView(UIName.UIFeedBack);
            const skinBtn = this.getNodeByPath(feedBackNode, 'bg/layout/skinBtn');
            if (!skinBtn || !this.isGuideTriggerFeedBackTargetReady(feedBackNode, skinBtn)) {
                this.setGuideTriggerFeedbackTransitionMask(true);
                this.clearGuideTriggerFeedNode();
                this.showGuideTriggerFeedBackIntro();
                return;
            }
            state.skinClicked = true;
            this.setGuideTriggerFeedbackTransitionMask(true);
            this.hideShouzhiGuide();
            skinBtn.emit('click', skinBtn.getComponent(cc.Button));
        }
    }

    private onMaskBClick() {
        if (this.isGeneratorUpgradeConfirmMode()) return;
        if (this.guideTrigger === 1 && this.guideTriggerFeedbackState.maskActive) return;
        if (this.guideTrigger === GuideTriggerMaxEnergyID) {
            this.onGuideTriggerMaxEnergyClick();
            return;
        }
        if (!GuideTapGuard.tryBegin()) return;
        if (this.guide === 10) {
            this.completeLinearOrderIconGuide();
            return;
        }
        if (this.guideTrigger === GuideTriggerAnimalCoinMergeID && this.guideTriggerCount === 1) {
            this.destroyGuideView();
            return;
        }
        if (this.guideTrigger === GuideTriggerAirDetailID && this.guideTriggerCount === 0) {
            this.initData({
                id: this.guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerAirDetailID && this.guideTriggerCount === 1) {
            this.guideModel.netGuideTrigger(GuideTriggerAirDetailID);
            this.guideTrigger = 0;
            this.guideTriggerCount = 0;
            this.destroyGuideView();
            return;
        }
        if (this.guideTrigger === GuideTriggerSlothOrderID && this.guideTriggerCount === 0) {
            this.initData({
                id: this.guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerSlothOrderID && this.guideTriggerCount === 1) {
            this.initData({
                id: this.guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 2,
            });
            return;
        }
        if (
            this.guideTrigger === GuideTriggerSlothOrderID &&
            this.guideTriggerCount === 2 &&
            (!this.guideTriggerOrderNode || !cc.isValid(this.guideTriggerOrderNode))
        ) {
            this.completeGuideTriggerSlothOrder(false);
            return;
        }
        if (this.guideTrigger === GuideTriggerDailyTaskID && this.guideTriggerCount === 0) {
            this.initData({
                id: this.guideTrigger,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guideTrigger === GuideTriggerDailyTaskID && this.guideTriggerCount === 2) {
            this.guideModel.netGuideTrigger(GuideTriggerDailyTaskID);
            this.guideTrigger = 0;
            this.guideTriggerCount = 0;
            this.destroyGuideView();
            return;
        }
        if (this.guideTrigger === 1 && this.guideTriggerCount === 2) {
            this.advanceGuideTriggerFeedback(3);
            return;
        }
        if (this.guideTrigger === 1 && this.guideTriggerCount === 3) {
            this.destroyGuideView();
            return;
        }
        if (this.guideTrigger > 0) {
            return;
        }

        if (
            this.guide === 9 ||
            this.isGuideBagProxyGuide() ||
            this.isGuideBoardItemProxyGuide() ||
            this.isGuideOpenProxyGuide() ||
            this.isGuideSpeedProxyGuide()
        ) {
            return;
        }
        this.guideModel.netGuild(this.guide.toString());
    }

    private refreshGuideTargetItemSoftGuide(guideData?: TBGuide): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }
        const result = this.resolveGuideTargetItemSoftGuide(guideData);
        this.currentGuideHandCells = result.cells.map(cell => ({ x: cell.x, y: cell.y }));
        this.currentGuideMergeCells =
            result.action === 'merge' ? result.cells.map(cell => ({ x: cell.x, y: cell.y })) : [];
        if (result.completed) {
            this.completeGuideTargetItemSoftGuide();
            return true;
        }

        if (result.cells.length > 0) {
            if (result.cells.some(cell => !this.getBoardCellGuidePos(cell))) {
                return false;
            }
            this.playShouzhiGuide(...result.cells);
            return true;
        }

        this.hideShouzhiGuide();
        return true;
    }

    private completeGuideTargetItemSoftGuide() {
        this.currentGuideHandCells = [];
        this.currentGuideMergeCells = [];
        this.hideShouzhiGuide();
        this.guideModel.netGuild(this.guide.toString());
    }

    private showGuideTriggerItemMerge(requireHalfMask: boolean) {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.waitForGuideTarget(() => this.tryShowGuideTriggerItemMerge(requireHalfMask));
    }

    private tryShowGuideTriggerItemMerge(requireHalfMask: boolean): boolean {
        const guideTriggerId = this.guideTrigger;
        if (
            guideTriggerId !== GuideTriggerCartMergeID &&
            guideTriggerId !== GuideTriggerFoodMergeID &&
            guideTriggerId !== GuideTriggerAnimalCoinMergeID
        ) {
            return true;
        }
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }

        const targetItemId = Number(this.guideModel.getGuideTriggerStepData(guideTriggerId, 1)?.value || 0);
        const candidates = this.getGuideBoardCandidates(true).filter(
            candidate =>
                candidate.itemId === targetItemId &&
                Number(candidate.cell.gitemid || 0) > 0 &&
                Number(candidate.cell.guid || 0) > 0 &&
                Number(candidate.cell.shade || 0) !== 1,
        );
        const clearCells = candidates.filter(candidate => Number(candidate.cell.mask) === 0);
        const halfMaskCells = candidates.filter(candidate => Number(candidate.cell.mask) === 1);
        const targetCells = requireHalfMask
            ? [clearCells[0]?.coord, halfMaskCells[0]?.coord]
            : [clearCells[0]?.coord, clearCells[1]?.coord];
        if (!targetItemId || targetCells.some(coord => !coord)) {
            return false;
        }

        const readyCells = targetCells as BoardCellCoord[];
        if (readyCells.some(cell => !this.getBoardCellGuidePos(cell))) {
            return false;
        }
        this.hideGuideMask('maskB');
        this.showGuideMask('maskType', {
            maskCells: readyCells,
            handCells: readyCells,
            offset: cc.v2(0, 5),
            mergeOnly: true,
            guideTriggerId,
        });
        return true;
    }

    private showGuideTargetItemMerge(guideData?: TBGuide): boolean {
        if (Number(guideData?.cate || 0) !== 5) {
            return true;
        }
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }

        const targetItemId = Number(guideData?.value || 0);
        const candidates = this.getGuideBoardCandidates(true).filter(candidate => candidate.itemId === targetItemId);
        const clearCells = candidates.filter(candidate => Number(candidate.cell.mask) === 0);
        const halfMaskCell = candidates.find(candidate => Number(candidate.cell.mask) === 1);
        const targetCells =
            clearCells.length >= 2
                ? clearCells.slice(0, 2).map(candidate => candidate.coord)
                : [clearCells[0]?.coord, halfMaskCell?.coord].filter((coord): coord is BoardCellCoord => !!coord);
        if (targetCells.length < 2) {
            return true;
        }
        if (targetCells.some(cell => !this.getBoardCellGuidePos(cell))) {
            return false;
        }

        this.showGuideMask('maskType', {
            maskCells: targetCells,
            handCells: targetCells,
            offset: cc.v2(0, 5),
            mergeOnly: true,
        });
        return true;
    }

    private resolveGuideTargetItemSoftGuide(guideData?: TBGuide): SoftGuideTargetResult {
        const targetItemId = Number(guideData?.value || 0);
        const rawNeed = Number(guideData?.need || 0);
        const targetNeed = rawNeed === 0 ? 1 : rawNeed;
        const targetChess = this.tbChess.get(targetItemId);
        if (!targetItemId || targetNeed <= 0 || !targetChess) {
            return { completed: false, action: 'none', cells: [] };
        }

        const availableCandidates = this.getGuideBoardCandidates();
        const targetCount = availableCandidates.filter(candidate => candidate.itemId === targetItemId).length;
        if (targetCount >= targetNeed) {
            return { completed: true, action: 'none', cells: [] };
        }

        const mergePair = this.findGuideTargetMergePair(targetChess, this.getGuideBoardCandidates(true));
        if (mergePair) {
            return { completed: false, action: 'merge', cells: [mergePair[0].coord, mergePair[1].coord] };
        }

        const generator = this.findGuideTargetGenerator(targetChess.series, availableCandidates);
        if (generator) {
            return { completed: false, action: 'generator', cells: [generator.coord] };
        }

        return { completed: false, action: 'none', cells: [] };
    }

    private getGuideBoardCandidates(includeCoveredMergeTarget = false) {
        const board = this.gameModel.getBoard();
        const candidates: GuideBoardCandidate[] = [];
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }

            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                const itemId = Number(cell?.item || 0);
                const mask = Number(cell?.mask);
                const canUseMask = mask === 0 || (includeCoveredMergeTarget && mask === 1);
                if (!cell || !itemId || !canUseMask || Number(cell.type) !== ChessType.Common) {
                    continue;
                }

                candidates.push({ coord: { y, x }, itemId, cell });
            }
        }
        return candidates;
    }

    private findGuideTargetMergePair(targetChess: TBChess, candidates: GuideBoardCandidate[]) {
        const candidateMap = new Map<number, { chess: TBChess; cells: GuideBoardCandidate[] }>();
        candidates.forEach(candidate => {
            const chess = this.tbChess.get(candidate.itemId);
            if (!chess || getGuideTargetMergeLevel(chess, targetChess) < 0) {
                return;
            }

            const itemGroup = candidateMap.get(candidate.itemId) || {
                chess,
                cells: [] as GuideBoardCandidate[],
            };
            itemGroup.cells.push(candidate);
            candidateMap.set(candidate.itemId, itemGroup);
        });

        let bestPair: GuideBoardCandidate[] | undefined;
        let bestLevel = -1;
        candidateMap.forEach(itemGroup => {
            const pair = this.getGuideTargetMergePairCells(itemGroup.cells);
            if (!pair || itemGroup.chess.level < bestLevel) {
                return;
            }

            bestLevel = itemGroup.chess.level;
            bestPair = pair;
        });

        return bestPair;
    }

    private getGuideTargetMergePairCells(cells: GuideBoardCandidate[]) {
        const clearCells = cells.filter(candidate => Number(candidate.cell.mask) === 0);
        if (clearCells.length <= 0) {
            return undefined;
        }

        if (clearCells.length >= 2) {
            return clearCells.slice(0, 2);
        }

        const coveredCell = cells.find(candidate => Number(candidate.cell.mask) === 1);
        if (!coveredCell) {
            return undefined;
        }

        return [clearCells[0], coveredCell];
    }

    private findGuideTargetGenerator(series: number, candidates: GuideBoardCandidate[]) {
        const generatorMap = new Map<number, TBGenerator>();
        this.tbGeneratorList.forEach(generator => {
            if (generator.series === series) {
                generatorMap.set(generator.id, generator);
            }
        });

        let bestGenerator: GuideBoardCandidate | undefined;
        let bestLevel = -1;
        candidates.forEach(candidate => {
            const generator = generatorMap.get(candidate.itemId);
            const itemData = this.tbItem.get(candidate.itemId);
            if (!generator || itemData?.cate !== 2 || generator.level < bestLevel) {
                return;
            }

            bestLevel = generator.level;
            bestGenerator = candidate;
        });

        return bestGenerator;
    }

    private showGuideBagProxy() {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.clearGuideBagProxy();
        this.waitForGuideTarget(() => this.tryShowGuideBagProxy());
    }

    private isGuideBagProxyGuide() {
        return this.guideTrigger === GuideTriggerCartBagID || this.guideTrigger === GuideTriggerGiftBagID;
    }

    private getGuideBagProxyTargetId() {
        if (!this.isGuideBagProxyGuide()) {
            return 0;
        }
        return Number(this.guideModel.getGuideTriggerStepData(this.guideTrigger, 1)?.value || 0);
    }

    private tryShowGuideBagProxy(): boolean {
        if (!this.isGuideBagProxyGuide()) {
            return true;
        }
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderScroll = this.getNodeByPath(gameNode, 'orderScroll');
        const bagNode = this.getNodeByPath(gameNode, 'orderScroll/view/content/leftGroup/Bag');
        if (
            !orderScroll ||
            !cc.isValid(orderScroll) ||
            Math.abs(orderScroll.x) > 0.001 ||
            !bagNode ||
            !cc.isValid(bagNode)
        ) {
            return false;
        }

        const targetItemId = this.getGuideBagProxyTargetId();
        const hasBagData =
            targetItemId > 0 &&
            this.gameModel.bagNum > 0 &&
            this.gameModel.bagId === targetItemId &&
            this.gameModel.playerManager.cardNum <= 0;
        const bagIconSprite = bagNode.getChildByName('icon')?.getComponent(cc.Sprite);
        const leftGroupNode = bagNode.parent;
        if (
            !bagNode.active ||
            !getOrderContentEntryActive(leftGroupNode) ||
            !hasBagData ||
            !bagIconSprite?.spriteFrame
        ) {
            return false;
        }

        this.refreshGuideTargetLayout(bagNode);
        this.scrollOrderTargetIntoView(bagNode);
        const cloneNode = this.cloneNodeToGuideContainer(bagNode, { refreshLayout: false });
        if (!cloneNode) {
            return false;
        }

        this.guideBagProxyNode = cloneNode;
        this.guideBagOriginalNode = bagNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);
        this.setGuideOrderButtonOpen(cloneNode);
        UIUtil.playRedJumpAnimation(cloneNode.getChildByName('NumBg'), 1);
        cloneNode.targetOff(this);
        cloneNode.on('click', this.onGuideBagProxyClick, this);
        this.playShouzhiAtNode(cloneNode);
        return true;
    }

    private onGuideBagProxyClick() {
        const originalNode = this.guideBagOriginalNode;
        if (!originalNode || !cc.isValid(originalNode)) {
            this.showGuideBagProxy();
            return;
        }

        originalNode.emit('click', originalNode.getComponent(cc.Button));
    }

    private clearGuideBagProxy() {
        if (this.guideBagProxyNode && cc.isValid(this.guideBagProxyNode)) {
            UIUtil.stopRedJumpAnimation(this.guideBagProxyNode.getChildByName('NumBg'));
            this.guideBagProxyNode.targetOff(this);
            this.guideBagProxyNode.destroy();
        }
        this.guideBagProxyNode = undefined;
        this.guideBagOriginalNode = undefined;
    }

    private showGuideBoardItemMask() {
        this.clearGuideBoardItemProxy();
        this.clearGuideBoardItemMask();
        this.waitForGuideTarget(() => this.tryShowGuideBoardItemMask());
    }

    private isGuideBoardItemMaskGuide() {
        return (
            (this.guideTrigger === GuideTriggerGiftOpenID && this.guideTriggerCount === 0) ||
            Number(this.tbGuide.get(this.guide)?.cate || 0) === 6
        );
    }

    private getGuideBoardItemMaskTargetId() {
        if (this.guideTrigger === GuideTriggerGiftOpenID && this.guideTriggerCount === 0) {
            return Number(
                this.guideModel.getGuideTriggerStepData(GuideTriggerGiftOpenID, this.guideTriggerCount + 1)?.value || 0,
            );
        }
        const guideData = this.tbGuide.get(this.guide);
        if (Number(guideData?.cate || 0) !== 6) {
            return 0;
        }
        return Number(guideData?.value || 0);
    }

    private isGameBoardUiCreated(gameNode?: cc.Node) {
        const gameCreate = gameNode
            ?.getComponents(cc.Component)
            .find(
                component => typeof (component as { isBoardUiCreated?: unknown }).isBoardUiCreated === 'function',
            ) as unknown as { isBoardUiCreated: () => boolean } | undefined;
        return !!gameCreate?.isBoardUiCreated();
    }

    private tryShowGuideBoardItemMask(): boolean {
        if (!this.isGuideBoardItemMaskGuide()) {
            return true;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }

        const targetItemId = this.getGuideBoardItemMaskTargetId();
        if (!targetItemId) {
            this.destroyGuideView();
            return true;
        }

        const target = this.findGuideBoardItemMaskTarget(targetItemId);
        if (!target) {
            return false;
        }
        const itemNode = this.getBoardItemNode(target.coord);
        if (!itemNode || !cc.isValid(itemNode)) {
            return false;
        }

        this.showGuideMask('maskType', {
            maskCells: [target.coord, target.coord],
            handCells: [target.coord],
            clickCells: [target.coord],
            dragCells: [],
        });
        const innerMask = this.getMaskTypeInnerNode('maskType');
        if (innerMask) {
            innerMask.targetOff(this);
        }
        this.guideBoardItemMaskTargetNode = itemNode;
        itemNode.targetOff(this);
        if ((this.guideTrigger === GuideTriggerGiftOpenID && this.guideTriggerCount === 0) || this.guide === 30) {
            itemNode.on(cc.Node.EventType.TOUCH_START, this.onGuideBoardItemMaskTouchStart, this);
        } else {
            itemNode.on('click', this.onGuideBoardItemMaskClick, this);
            itemNode.on(cc.Node.EventType.TOUCH_END, this.onGuideBoardItemMaskTouchEnd, this);
        }
        return true;
    }

    private findGuideBoardItemMaskTarget(targetItemId: number) {
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }

            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                const isGiftOpenTarget =
                    this.guideTrigger === GuideTriggerGiftOpenID &&
                    this.guideTriggerCount === 0 &&
                    Number(cell?.gitemid || 0) > 0 &&
                    Number(cell?.guid || 0) > 0 &&
                    Number(cell?.shade || 0) !== 1 &&
                    Number(cell?.type) === ChessType.Common &&
                    Number(cell?.num || 0) === 0;
                if (
                    !cell ||
                    Number(cell.item || 0) !== targetItemId ||
                    Number(cell.mask) !== 0 ||
                    (this.guideTrigger === GuideTriggerGiftOpenID && !isGiftOpenTarget)
                ) {
                    continue;
                }

                return { coord: { y, x }, itemId: targetItemId, cell } as GuideBoardCandidate;
            }
        }

        return undefined;
    }

    private selectGuideBoardItemMaskTarget() {
        const targetItemId = this.getGuideBoardItemMaskTargetId();
        const target = targetItemId ? this.findGuideBoardItemMaskTarget(targetItemId) : undefined;
        if (!target) {
            return false;
        }

        this.gameModel.setPrevGamePos(target.coord.x, target.coord.y);
        this.gameModel.setCurrGamePos(target.coord.x, target.coord.y);
        this.emitUI(UIEventName.UIGame_setBottomDetail, {
            itemId: target.itemId,
            guid: target.cell.guid,
        });
        return true;
    }

    private onGuideBoardItemMaskClick() {
        if (!this.selectGuideBoardItemMaskTarget()) {
            return;
        }
        this.guideModel.netGuild(this.guide.toString());
    }

    private onGuideBoardItemMaskTouchEnd(event?: cc.Event.EventTouch) {
        event?.stopPropagation();
        this.onGuideBoardItemMaskClick();
    }

    private onGuideBoardItemMaskTouchStart(event?: cc.Event.EventTouch) {
        event?.stopPropagation();
        if (this.guideTrigger === GuideTriggerGiftOpenID && this.guideTriggerCount === 0) {
            this.guideBoardItemMaskTargetNode?.targetOff(this);
            if (!this.selectGuideBoardItemMaskTarget()) {
                this.showGuideBoardItemMask();
                return;
            }
            this.initData({
                id: GuideTriggerGiftOpenID,
                guideTable: UIGameGuideTable.TBGuideTrigger,
                guideTriggerCount: 1,
            });
            return;
        }
        if (this.guide !== 30) {
            return;
        }

        this.guideBoardItemMaskTargetNode?.targetOff(this);
        this.onGuideBoardItemMaskClick();
    }

    private clearGuideBoardItemMask() {
        const maskType = this.getChildByUrl('maskType');
        if (maskType) {
            maskType.targetOff(this);
        }
        const innerMask = this.getMaskTypeInnerNode('maskType');
        if (innerMask) {
            innerMask.targetOff(this);
        }
        if (this.guideBoardItemMaskTargetNode && cc.isValid(this.guideBoardItemMaskTargetNode)) {
            this.guideBoardItemMaskTargetNode.targetOff(this);
        }
        this.guideBoardItemMaskTargetNode = undefined;
    }

    private showGuideBoardItemProxy() {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.clearGuideBoardItemProxy();
        this.waitForGuideTarget(() => this.tryShowGuideBoardItemProxy());
    }

    private isGuideBoardItemProxyGuide() {
        return (
            this.guideTriggerCount === 0 &&
            (this.guideTrigger === GuideTriggerFoodGeneratorID || this.guideTrigger === GuideTriggerGiftGeneratorID)
        );
    }

    private getGuideBoardItemProxyTargetId() {
        if (this.guideTrigger === GuideTriggerFoodGeneratorID) {
            return this.guideModel.getGuideTriggerGeneratorItemId(GuideTriggerFoodGeneratorID, 1);
        }
        if (this.guideTrigger === GuideTriggerGiftGeneratorID) {
            return Number(this.guideModel.getGuideTriggerStepData(GuideTriggerGiftGeneratorID, 1)?.value || 0);
        }
        return 0;
    }

    private tryShowGuideBoardItemProxy(): boolean {
        if (!this.isGuideBoardItemProxyGuide()) {
            return true;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }

        const targetItemId = this.getGuideBoardItemProxyTargetId();
        if (!targetItemId) {
            return false;
        }

        const target = this.getGuideBoardCandidates().find(
            candidate =>
                candidate.itemId === targetItemId &&
                Number(candidate.cell.gitemid || 0) > 0 &&
                Number(candidate.cell.guid || 0) > 0 &&
                Number(candidate.cell.shade || 0) !== 1 &&
                (this.guideTrigger !== GuideTriggerGiftGeneratorID ||
                    (Number(candidate.cell.num || 0) > 0 &&
                        Number(candidate.cell.end_time || 0) < this.gameModel.playerManager.getCurrentServerTime())),
        );
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        const cellNode = target ? this.getBoardBottomCellNode(target.coord) : undefined;
        if (!itemNode || !cc.isValid(itemNode) || !cellNode || !cc.isValid(cellNode)) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(itemNode, {
            refreshLayout: false,
            worldPos: cellNode.convertToWorldSpaceAR(cc.v2(0, 0)),
            // 礼物箱静止时局部缩放为 1，取父格子的变换可避开加速动画的瞬时缩放。
            transformSource: this.guideTrigger === GuideTriggerGiftGeneratorID ? itemNode.parent : itemNode,
        });
        if (!cloneNode) {
            return false;
        }

        this.guideBoardItemProxyNode = cloneNode;
        this.guideBoardItemOriginalNode = itemNode;
        const cloneSprite = cloneNode.getComponent(cc.Sprite);
        if (cloneSprite) {
            cloneSprite.enabled = true;
        }
        this.setGuideOrderProxyInteractable(cloneNode, false);
        cloneNode.targetOff(this);
        cloneNode.on(cc.Node.EventType.TOUCH_START, this.onGuideBoardItemProxyTouchStart, this);
        cloneNode.on(cc.Node.EventType.TOUCH_END, this.onGuideBoardItemProxyClick, this);
        cloneNode.on(cc.Node.EventType.TOUCH_CANCEL, this.onGuideBoardItemProxyTouchCancel, this);
        this.playShouzhiAtNode(cloneNode);
        return true;
    }

    private onGuideBoardItemProxyTouchStart(event?: cc.Event.EventTouch) {
        event?.stopPropagation();
    }

    private onGuideBoardItemProxyTouchCancel(event?: cc.Event.EventTouch) {
        event?.stopPropagation();
    }

    private onGuideBoardItemProxyClick(event?: cc.Event.EventTouch) {
        event?.stopPropagation();
        const originalNode = this.guideBoardItemOriginalNode;
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const touchMove = gameNode
            ?.getComponents(cc.Component)
            .find(
                component =>
                    typeof (component as { triggerGeneratorBuild?: unknown }).triggerGeneratorBuild === 'function',
            ) as unknown as { triggerGeneratorBuild: (node: cc.Node, guideTriggerId?: number) => void } | undefined;
        if (!originalNode || !cc.isValid(originalNode) || !touchMove) {
            this.showGuideBoardItemProxy();
            return;
        }

        touchMove.triggerGeneratorBuild(originalNode, this.isGuideBoardItemProxyGuide() ? this.guideTrigger : 0);
    }

    private onGameBoardChanged() {
        if (this.guideTrigger === GuideTriggerMaxEnergyID) {
            const targetItemId = Number(this.tbGuidetrigger.get(GuideTriggerMaxEnergyID)?.guidetrigger[0]?.value || 0);
            const target = this.findGuideTriggerBoardItemTarget(targetItemId, 0, 0);
            if (!target) {
                this.destroyGuideView();
                this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: GuideTriggerMaxEnergyID });
            } else if (this.getBoardItemNode(target.coord) !== this.guideBoardItemOriginalNode) {
                this.showGuideTriggerMaxEnergy();
            }
            return;
        }
        if (this.isHighestGeneratorHintMode()) {
            this.closeHighestGeneratorHint();
            return;
        }
        if (this.requiresAvailableGuideBoardCell() && !this.hasAvailableGuideBoardCell()) {
            this.destroyGuideView();
            return;
        }

        if (
            this.isGuideBoardItemProxyGuide() &&
            (!this.guideBoardItemProxyNode || !cc.isValid(this.guideBoardItemProxyNode))
        ) {
            this.showGuideBoardItemProxy();
        }

        if (this.isGuideBoardItemMaskGuide()) {
            this.showGuideBoardItemMask();
        }
    }

    private showGuideTriggerMaxEnergy() {
        this.clearGuideBoardItemProxy();
        this.hideOverlay();
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.waitForGuideTarget(() => this.tryShowGuideTriggerMaxEnergy(), {
            onTimeout: () => {
                this.destroyGuideView();
                this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: GuideTriggerMaxEnergyID });
            },
        });
    }

    private tryShowGuideTriggerMaxEnergy(): boolean {
        if (this.guideTrigger !== GuideTriggerMaxEnergyID || this.guideTriggerCount !== 0) return true;
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) return false;
        const step = this.tbGuidetrigger.get(GuideTriggerMaxEnergyID)?.guidetrigger[0];
        const target = this.findGuideTriggerBoardItemTarget(Number(step?.value || 0), 0, 0);
        const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
        const cellNode = target ? this.getBoardBottomCellNode(target.coord) : undefined;
        if (
            !step ||
            !itemNode ||
            !cc.isValid(itemNode) ||
            !itemNode.activeInHierarchy ||
            itemNode.opacity === 0 ||
            !cellNode ||
            !cc.isValid(cellNode)
        )
            return false;

        this.clearGuideBoardItemProxy();
        const clone = this.cloneNodeToGuideContainer(itemNode, {
            refreshLayout: false,
            preserveWorldScale: true,
            worldPos: cellNode.convertToWorldSpaceAR(cc.v2(0, 0)),
        });
        if (!clone) return false;
        this.guideBoardItemProxyNode = clone;
        this.guideBoardItemOriginalNode = itemNode;
        const sprite = clone.getComponent(cc.Sprite);
        if (sprite) sprite.enabled = true;
        this.setGuideOrderProxyInteractable(clone, false);
        this.refreshOverlay(step);
        this.playShouzhiAtNode(clone);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onGuideTriggerMaxEnergyClick, this, true);
        if (!this.guideTriggerMaxEnergyReported && this.guideModel.hasGuideTrigger(GuideTriggerMaxEnergyID)) {
            this.guideTriggerMaxEnergyReported = true;
            this.guideModel.netGuideTrigger(GuideTriggerMaxEnergyID);
        }
        return true;
    }

    private onGuideTriggerMaxEnergyClick(event?: cc.Event.EventTouch) {
        if (
            this.guideTrigger !== GuideTriggerMaxEnergyID ||
            this.guideTriggerCount !== 0 ||
            !this.guideBoardItemProxyNode ||
            !cc.isValid(this.guideBoardItemProxyNode)
        )
            return;
        event?.stopPropagation();
        if (!GuideTapGuard.tryBegin()) return;
        this.guideTrigger = 0;
        this.guideTriggerCount = 0;
        this.destroyGuideView();
    }

    private positionGuideOverlayAboveTarget(target: cc.Node) {
        const overlay = this.getChildByUrl('overlay');
        if (!overlay?.active || !overlay.parent) return;
        overlay.setPosition(0, 0);
        const bounds = overlay.getBoundingBoxToWorld();
        const lower = overlay.parent.convertToNodeSpaceAR(cc.v2(bounds.x, bounds.y));
        const upper = overlay.parent.convertToNodeSpaceAR(cc.v2(bounds.x + bounds.width, bounds.y + bounds.height));
        const targetTop = overlay.parent.convertToNodeSpaceAR(
            target.convertToWorldSpaceAR(cc.v2(0, target.height * (1 - target.anchorY))),
        );
        const visibleSize = cc.view.getVisibleSize();
        const halfWidth = visibleSize.width * 0.5;
        const halfHeight = visibleSize.height * 0.5;
        const margin = 16;
        const centeredX = -(lower.x + upper.x) * 0.5;
        const x = Math.max(-halfWidth + margin - lower.x, Math.min(halfWidth - margin - upper.x, centeredX));
        const y = Math.max(
            -halfHeight + margin - lower.y,
            Math.min(halfHeight - margin - upper.y, targetTop.y + 24 - lower.y),
        );
        overlay.setPosition(x, y);
    }

    private showGuideTriggerCoinResult() {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.waitForGuideTarget(() => {
            const targetItemId = Number(
                this.guideModel.getGuideTriggerStepData(GuideTriggerAnimalCoinMergeID, 2)?.value || 0,
            );
            const target = this.getGuideBoardCandidates(true).find(
                candidate =>
                    candidate.itemId === targetItemId &&
                    Number(candidate.cell.gitemid || 0) > 0 &&
                    Number(candidate.cell.guid || 0) > 0 &&
                    Number(candidate.cell.shade || 0) !== 1,
            );
            const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
            const cellNode = target ? this.getBoardBottomCellNode(target.coord) : undefined;
            if (!target || !targetItemId || !itemNode || !cc.isValid(itemNode) || !cellNode || !cc.isValid(cellNode)) {
                return false;
            }
            const cloneNode = this.cloneNodeToGuideContainer(itemNode, {
                refreshLayout: false,
                worldPos: cellNode.convertToWorldSpaceAR(cc.v2(0, 0)),
            });
            if (!cloneNode) {
                return false;
            }
            this.guideBoardItemProxyNode = cloneNode;
            const cloneSprite = cloneNode.getComponent(cc.Sprite);
            if (cloneSprite) {
                cloneSprite.enabled = true;
            }
            this.setGuideOrderProxyInteractable(cloneNode, false);
            cloneNode.targetOff(this);
            this.guideTriggerCoinTargetCoord = target.coord;
            cloneNode.on(cc.Node.EventType.TOUCH_START, this.onGuideTriggerCoinCloneTouchStart, this);
            cloneNode.on(cc.Node.EventType.TOUCH_END, this.onGuideTriggerCoinCloneTouchEnd, this);
            cloneNode.on(cc.Node.EventType.TOUCH_CANCEL, this.onGuideTriggerCoinCloneTouchStart, this);
            this.playShouzhiAtNode(cloneNode);
            return true;
        });
    }

    private onGuideTriggerCoinCloneTouchStart(event: cc.Event.EventTouch) {
        event.stopPropagation();
    }

    private onGuideTriggerCoinCloneTouchEnd(event: cc.Event.EventTouch) {
        event.stopPropagation();
        if (this.guideTrigger !== GuideTriggerAnimalCoinMergeID || this.guideTriggerCount !== 1) {
            return;
        }
        const coord = this.guideTriggerCoinTargetCoord;
        if (!coord) {
            this.destroyGuideView();
            return;
        }
        if (this.guideTriggerCoinCloseCallback) {
            this.unschedule(this.guideTriggerCoinCloseCallback);
            this.guideTriggerCoinCloseCallback = undefined;
            const targetItemId = Number(
                this.guideModel.getGuideTriggerStepData(GuideTriggerAnimalCoinMergeID, 2)?.value || 0,
            );
            if (targetItemId > 0 && Number(this.gameModel.getBoard()[coord.y]?.[coord.x]?.item || 0) === targetItemId) {
                this.emitUI(UIEventName.UIGame_requestSellBoardItem, {
                    x: coord.x,
                    y: coord.y,
                    showRevoke: false,
                });
            }
            this.destroyGuideView();
            return;
        }
        const close = () => {
            this.guideTriggerCoinCloseCallback = undefined;
            this.destroyGuideView();
        };
        this.guideTriggerCoinCloseCallback = close;
        this.scheduleOnce(close, 0.4);
    }

    private clearGuideTriggerCoinInteraction() {
        this.guideTriggerCoinTargetCoord = undefined;
        if (this.guideTriggerCoinCloseCallback) {
            this.unschedule(this.guideTriggerCoinCloseCallback);
            this.guideTriggerCoinCloseCallback = undefined;
        }
    }

    private requiresAvailableGuideBoardCell() {
        return this.isGuideBagProxyGuide() || this.isGuideBoardItemProxyGuide();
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

    private clearGuideBoardItemProxy() {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onGuideTriggerMaxEnergyClick, this, true);
        if (this.guideBoardItemProxyNode && cc.isValid(this.guideBoardItemProxyNode)) {
            this.guideBoardItemProxyNode.targetOff(this);
            this.guideBoardItemProxyNode.destroy();
        }
        this.guideBoardItemProxyNode = undefined;
        this.guideBoardItemOriginalNode = undefined;
    }

    private showGuideSpeedProxy() {
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
        this.clearGuideSpeedProxy();
        this.waitForGuideTarget(() => this.tryShowGuideSpeedProxy());
    }

    private showGuideOpenProxy() {
        this.showGuideMask('maskB', {
            clickCells: [{ y: -1, x: -1 }],
            dragCells: [{ y: -1, x: -1 }],
        });
        this.clearGuideSpeedProxy();
        this.waitForGuideTarget(() => this.tryShowGuideOpenProxy());
    }

    private isGuideOpenProxyGuide() {
        return this.guideTrigger === GuideTriggerGiftOpenID && this.guideTriggerCount === 1;
    }

    private isGuideSpeedProxyGuide() {
        return this.guideTrigger === GuideTriggerGiftSpeedID && this.guideTriggerCount === 0;
    }

    private getGuideChestTargetItemId() {
        if (!this.isGuideOpenProxyGuide() && !this.isGuideSpeedProxyGuide()) {
            return 0;
        }
        return Number(
            this.guideModel.getGuideTriggerStepData(this.guideTrigger, this.guideTriggerCount + 1)?.value || 0,
        );
    }

    private isGuideChestTargetCandidate(candidate: GuideBoardCandidate) {
        if (
            Number(candidate.cell.gitemid || 0) <= 0 ||
            Number(candidate.cell.guid || 0) <= 0 ||
            Number(candidate.cell.shade || 0) === 1
        ) {
            return false;
        }
        if (this.isGuideOpenProxyGuide()) {
            return Number(candidate.cell.num || 0) === 0;
        }
        if (!this.isGuideSpeedProxyGuide()) {
            return false;
        }

        const generator = this.gameModel.TbGeneratorData.get(candidate.itemId);
        return (
            generator?.type === 4 &&
            Number(candidate.cell.num || 0) === Number(generator.ttl_amount || 0) &&
            Number(candidate.cell.end_time || 0) > this.gameModel.playerManager.getCurrentServerTime()
        );
    }

    private trySelectGuideSpeedTarget() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!this.isGameBoardUiCreated(gameNode)) {
            return false;
        }

        const targetItemId = this.getGuideChestTargetItemId();
        const target = targetItemId
            ? this.getGuideBoardCandidates().find(
                  candidate => candidate.itemId === targetItemId && this.isGuideChestTargetCandidate(candidate),
              )
            : undefined;
        if (!target) {
            return false;
        }

        this.gameModel.setPrevGamePos(target.coord.x, target.coord.y);
        this.gameModel.setCurrGamePos(target.coord.x, target.coord.y);
        this.emitUI(UIEventName.UIGame_revokeSelect, true);
        this.emitUI(UIEventName.UIGame_setBottomDetail, {
            itemId: target.itemId,
            guid: target.cell.guid,
        });
        return true;
    }

    private tryShowGuideOpenProxy(): boolean {
        if (!this.isGuideOpenProxyGuide()) {
            this.clearGuideSpeedProxy();
            return true;
        }

        if (!this.trySelectGuideSpeedTarget()) {
            return false;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const btnNode = this.getNodeByPath(gameNode, 'bottom/btnNode');
        const openNode = this.getNodeByPath(gameNode, 'bottom/btnNode/open');
        if (!btnNode || !cc.isValid(btnNode) || !openNode || !cc.isValid(openNode) || !openNode.activeInHierarchy) {
            return false;
        }

        const cloneNode = this.cloneNodeToGuideContainer(btnNode);
        if (!cloneNode) {
            return false;
        }

        const cloneOpenNode = cloneNode.getChildByName('open');
        if (!cloneOpenNode) {
            cloneNode.destroy();
            return false;
        }

        this.guideSpeedProxyNode = cloneNode;
        this.guideSpeedOriginalNode = openNode;
        this.setGuideOrderProxyInteractable(cloneNode, false);

        this.setGuideOrderButtonOpen(cloneOpenNode);
        cloneOpenNode.off('click');
        cloneOpenNode.on('click', this.onGuideOpenProxyClick, this);
        this.refreshGuideOpenProxyText();
        this.schedule(this.refreshGuideOpenProxyText, 0.2);
        this.scheduleOnce(this.refreshGuideOpenProxyPosition, 0);
        this.scheduleOnce(this.refreshGuideOpenProxyPosition, 0.1);
        return true;
    }

    private tryShowGuideSpeedProxy(): boolean {
        if (!this.isGuideSpeedProxyGuide()) {
            this.clearGuideSpeedProxy();
            return true;
        }

        if (!this.trySelectGuideSpeedTarget()) {
            return false;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const speedNode = this.getNodeByPath(gameNode, 'bottom/btnNode/speed');
        if (!speedNode || !cc.isValid(speedNode) || !speedNode.activeInHierarchy) {
            return false;
        }

        const cloneSpeedNode = this.cloneNodeToGuideContainer(speedNode);
        if (!cloneSpeedNode) {
            return false;
        }

        this.guideSpeedProxyNode = cloneSpeedNode;
        this.guideSpeedOriginalNode = speedNode;
        this.setGuideOrderProxyInteractable(cloneSpeedNode, false);
        this.setGuideOrderButtonOpen(cloneSpeedNode);
        cloneSpeedNode.off('click');
        cloneSpeedNode.on('click', this.onGuideSpeedProxyClick, this);
        this.refreshGuideSpeedProxyText();
        this.schedule(this.refreshGuideSpeedProxyText, 0.2);
        this.scheduleOnce(this.refreshGuideSpeedProxyPosition, 0);
        this.scheduleOnce(this.refreshGuideSpeedProxyPosition, 0.1);
        return true;
    }

    private refreshGuideOpenProxyText() {
        if (!this.guideSpeedProxyNode || !cc.isValid(this.guideSpeedProxyNode)) {
            return;
        }

        const cloneOpenNode = this.guideSpeedProxyNode.getChildByName('open');
        const originalOpenNode = this.guideSpeedOriginalNode;
        if (!cloneOpenNode || !cc.isValid(cloneOpenNode) || !originalOpenNode || !cc.isValid(originalOpenNode)) {
            return;
        }

        const originalTimeLabel = originalOpenNode.getChildByName('time')?.getComponent(cc.Label);
        const cloneTimeLabel = cloneOpenNode.getChildByName('time')?.getComponent(cc.Label);
        if (originalTimeLabel && cloneTimeLabel) {
            cloneTimeLabel.string = originalTimeLabel.string;
        }
    }

    private refreshGuideSpeedProxyText() {
        if (!this.guideSpeedProxyNode || !cc.isValid(this.guideSpeedProxyNode)) {
            return;
        }

        const cloneSpeedNode = this.guideSpeedProxyNode;
        const originalSpeedNode = this.guideSpeedOriginalNode;
        if (!cloneSpeedNode || !cc.isValid(cloneSpeedNode) || !originalSpeedNode || !cc.isValid(originalSpeedNode)) {
            return;
        }

        const cloneNumLabel = cloneSpeedNode.getChildByName('num')?.getComponent(cc.Label);
        if (cloneNumLabel) {
            cloneNumLabel.string = '免费';
        }

        const originalTimeLabel = originalSpeedNode.getChildByName('time')?.getComponent(cc.Label);
        const cloneTimeLabel = cloneSpeedNode.getChildByName('time')?.getComponent(cc.Label);
        if (originalTimeLabel && cloneTimeLabel) {
            cloneTimeLabel.string = originalTimeLabel.string;
        }
    }

    private refreshGuideOpenProxyPosition() {
        if (!this.guideSpeedProxyNode || !cc.isValid(this.guideSpeedProxyNode)) {
            return;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const btnNode = this.getNodeByPath(gameNode, 'bottom/btnNode');
        const cloneOpenNode = this.guideSpeedProxyNode.getChildByName('open');
        if (!btnNode || !cc.isValid(btnNode) || !cloneOpenNode || !cc.isValid(cloneOpenNode)) {
            return;
        }

        this.refreshGuideTargetLayout(btnNode);
        this.refreshGuideCloneTransform({
            originalNode: btnNode,
            cloneNode: this.guideSpeedProxyNode,
            container: this.getGuideCloneContainer(),
        });
        this.playShouzhiAtNode(cloneOpenNode, cc.v2(-1, 4));
    }

    private refreshGuideSpeedProxyPosition() {
        if (!this.guideSpeedProxyNode || !cc.isValid(this.guideSpeedProxyNode)) {
            return;
        }

        const cloneSpeedNode = this.guideSpeedProxyNode;
        const originalSpeedNode = this.guideSpeedOriginalNode;
        if (!originalSpeedNode || !cc.isValid(originalSpeedNode)) {
            return;
        }

        this.refreshGuideTargetLayout(originalSpeedNode);
        this.refreshGuideCloneTransform({
            originalNode: originalSpeedNode,
            cloneNode: cloneSpeedNode,
            container: this.getGuideCloneContainer(),
        });
        this.playShouzhiAtNode(cloneSpeedNode, cc.v2(-1, 4));
    }

    private onGuideSpeedProxyClick() {
        if (this.guideSpeedProxyClickLocked) {
            return;
        }

        if (!this.trySelectGuideSpeedTarget()) {
            this.showGuideSpeedProxy();
            return;
        }

        if (!this.guideSpeedOriginalNode || !cc.isValid(this.guideSpeedOriginalNode)) {
            this.showGuideSpeedProxy();
            return;
        }

        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        const item = this.gameModel.board[curY]?.[curX];
        if (!item || !item.item || !item.guid || !item.gitemid) {
            this.showGuideSpeedProxy();
            return;
        }

        this.guideSpeedProxyClickLocked = true;
        this.unschedule(this.unlockGuideSpeedProxyClick);
        this.scheduleOnce(this.unlockGuideSpeedProxyClick, 1);
        this.gameModel.buyGid = item.gitemid;
        this.emitUI(UIEventName.UIGame_buildCdSkinHttp, {
            name: `${item.item}-${item.guid}`,
            status: '',
            free: true,
            guideTriggerId: GuideTriggerGiftSpeedID,
        });
    }

    private unlockGuideSpeedProxyClick() {
        this.guideSpeedProxyClickLocked = false;
    }

    private onGuideOpenProxyClick() {
        if (!this.trySelectGuideSpeedTarget()) {
            this.showGuideOpenProxy();
            return;
        }

        const originalNode = this.guideSpeedOriginalNode;
        if (!originalNode || !cc.isValid(originalNode)) {
            this.showGuideOpenProxy();
            return;
        }

        originalNode.emit('click', originalNode.getComponent(cc.Button));
    }

    private clearGuideSpeedProxy() {
        this.unschedule(this.unlockGuideSpeedProxyClick);
        this.guideSpeedProxyClickLocked = false;
        this.unschedule(this.refreshGuideOpenProxyText);
        this.unschedule(this.refreshGuideSpeedProxyText);
        this.unschedule(this.refreshGuideOpenProxyPosition);
        this.unschedule(this.refreshGuideSpeedProxyPosition);
        if (this.guideSpeedProxyNode && cc.isValid(this.guideSpeedProxyNode)) {
            this.guideSpeedProxyNode.targetOff(this);
            this.guideSpeedProxyNode.destroy();
        }
        this.guideSpeedProxyNode = undefined;
        this.guideSpeedOriginalNode = undefined;
    }

    private showGuideOrderProxy(options?: GuideOrderProxyOptions) {
        const orderOptions = options || this.getCurrentGuideOrderProxyOptions();
        this.waitForGuideTarget(attempt => this.tryShowGuideOrderProxy(orderOptions, attempt));
    }

    private tryShowGuideOrderProxy(orderOptions: GuideOrderProxyOptions, attempt: number): boolean {
        if (this.guideOrderProxyClickLocked) {
            return true;
        }

        this.clearGuideOrderProxy();

        const orderNode = this.getCompletedOrderNode(orderOptions.orderGuid);
        const originalButton = orderNode?.getChildByName('button');
        if (!orderNode || !originalButton || !cc.isValid(originalButton)) {
            this.hideGuideMask(orderOptions.maskName);
            this.guideModel.clearGuideInteractionRule();
            if (attempt === 1) {
                this.emitUI(UIEventName.UIGame_refreshOrder);
            }
            return false;
        }
        if (this.isOrderAvatarTransitionPlaying(orderNode)) {
            this.hideGuideMask('maskB');
            this.hideGuideMask('maskNull');
            this.showGuideOrderWaitBlocker();
            this.hideShouzhiGuide();
            return false;
        }
        this.refreshGuideTargetLayout(orderNode);
        this.scrollOrderTargetIntoView(orderNode);
        this.setGuideOrderButtonOpen(originalButton);

        const cloneNode = this.cloneNodeToGuideContainer(orderNode, { refreshLayout: false });
        if (!cloneNode) {
            return false;
        }
        this.guideOrderProxyNode = cloneNode;
        this.guideOrderOriginalButton = originalButton;
        this.guideOrderProxyOrderGuid = this.getGuideOrderNodeGuid(orderNode);

        this.showGuideOrderProxyMask(orderOptions.maskName);
        this.refreshGuideOrderProxyVisual(cloneNode);
        this.refreshGuideOrderProxyButton(cloneNode);
        return true;
    }

    private getCurrentGuideOrderProxyOptions(): GuideOrderProxyOptions {
        const guideData = this.tbGuide.get(this.guide);
        if (this.guide >= 12 && Number(guideData?.cate || 0) === 2) {
            return {
                maskName: 'maskNull',
                orderGuid: Number(guideData?.value || 0),
            };
        }

        return { maskName: 'maskB' };
    }

    private showGuideOrderProxyMask(maskName: 'maskB' | 'maskNull') {
        if (maskName === 'maskNull') {
            this.hideGuideMask('maskB');
            this.showGuideMaskNull();
            return;
        }

        this.hideGuideMask('maskNull');
        this.showGuideMask('maskB', { clickCells: [], dragCells: [] });
    }

    private showGuideMaskNull() {
        const maskNode = this.getChildByUrl('maskNull');
        if (!maskNode) {
            return;
        }

        maskNode.active = true;
        maskNode.targetOff(this);
        maskNode.width = 0;
        maskNode.height = 0;
        maskNode.setPosition(0, 0);
        this.setMaskTypeInnerBlockEnabled('maskNull', true);
        this.hideMaskTypeBlockers();
        this.guideModel.setGuideInteractionRule({
            clickCells: [{ y: -1, x: -1 }],
            dragCells: [{ y: -1, x: -1 }],
        });
    }

    private getGuideCloneContainer() {
        let container = this.node.getChildByName('newNode') || this.getChildByUrl('newNode');
        if (!container) {
            container = new cc.Node('newNode');
            container.parent = this.node;
            container.anchorX = 0.5;
            container.anchorY = 0.5;
            container.width = this.node.width;
            container.height = this.node.height;
            container.setPosition(0, 0);
        }
        return container;
    }

    private cloneNodeToGuideContainer(
        originalNode: cc.Node,
        options: {
            refreshLayout?: boolean;
            worldPos?: cc.Vec2;
            preserveWorldScale?: boolean;
            transformSource?: cc.Node;
        } = {},
    ) {
        if (!originalNode || !cc.isValid(originalNode)) {
            return undefined;
        }
        if (!this.isOrderCloneTargetReady(originalNode)) {
            return undefined;
        }

        if (options.refreshLayout !== false) {
            this.refreshGuideTargetLayout(originalNode);
        }
        const container = this.getGuideCloneContainer();
        container.active = true;
        container.zIndex = LayerZIndex.GuideContainer;
        container.setSiblingIndex(this.node.childrenCount - 1);

        const cloneNode = cc.instantiate(originalNode);
        cloneNode.parent = container;
        cloneNode.active = true;
        cloneNode.opacity = 255;
        cloneNode.zIndex = LayerZIndex.GuideContainer;
        cloneNode.setSiblingIndex(container.childrenCount - 1);
        restoreOrderViewportClone(originalNode, cloneNode);
        this.refreshGuideCloneTransform({
            originalNode: options.transformSource ?? originalNode,
            cloneNode,
            container,
            targetWorldPos: options.worldPos,
            preserveWorldScale: options.preserveWorldScale,
        });
        return cloneNode;
    }

    private isOrderCloneGuideStep(): boolean {
        if (this.guideTrigger) {
            return (
                (this.guideTrigger === 1 && this.guideTriggerCount === 2) ||
                this.guideTrigger === GuideTriggerSlothOrderID ||
                this.guideTrigger === GuideTriggerOrderFireRewardID ||
                this.guideTrigger === GuideTriggerOrderItemDetailID ||
                this.guideTrigger === GuideTriggerOrderNoticeID ||
                !!GuideActivityOrderActions[this.guideTrigger]
            );
        }
        return (
            this.guide === 9 ||
            this.guide === 10 ||
            (this.guide >= 12 && Number(this.tbGuide.get(this.guide)?.cate || 0) === 2)
        );
    }

    private isOrderCloneTargetReady(target: cc.Node): boolean {
        if (target.name === 'orderGroup') {
            const orders = target.children.filter(
                node =>
                    getOrderContentEntryActive(node) && Number((node as GuideOrderRuntimeNode).__orderGuid || 0) > 0,
            );
            return orders.length > 0 && orders.every(node => this.isGuideOrderPresentationReady(node));
        }
        let node: cc.Node | null = target;
        while (node && cc.isValid(node)) {
            if (node.parent?.name === 'orderGroup') {
                return this.isGuideOrderPresentationReady(node);
            }
            node = node.parent;
        }
        return true;
    }

    private isGuideOrderPresentationReady(order: cc.Node): boolean {
        let ancestor: cc.Node | null = order;
        while (ancestor) {
            if (!cc.isValid(ancestor, true)) return false;
            if (ancestor instanceof cc.Scene) break;
            if (!ancestor.active || ancestor.opacity <= 0) return false;
            ancestor = ancestor.parent;
        }
        const avatar = this.getOrderAvatarNode(order);
        if (
            !avatar ||
            !cc.isValid(avatar, true) ||
            !avatar.active ||
            avatar.opacity <= 0 ||
            !avatar.children.some(node => cc.isValid(node, true) && node.active && node.opacity > 0)
        ) {
            return false;
        }
        if (
            !getOrderContentEntryActive(order) ||
            !this.isOrderAvatarReady(order) ||
            !this.isGuideOrderContentReady(order)
        ) {
            return false;
        }
        const icons = order.getChildByName('Sprite')?.getChildByName('iconGroup');
        const visibleIcons = icons?.children.filter(node => node.active && /^icon\d+$/.test(node.name)) || [];
        return visibleIcons.length > 0 && visibleIcons.every(node => !!node.getComponent(cc.Sprite)?.spriteFrame);
    }

    private getFirstGuideOrderNode() {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getNodeByPath(gameNode, 'orderScroll/view/content/orderGroup');
        if (!orderGroup) {
            return undefined;
        }

        const first = orderGroup.children.find(
            orderNode => cc.isValid(orderNode) && getOrderContentEntryActive(orderNode),
        );
        return first && this.isOrderAvatarReady(first) && !this.isOrderAvatarTransitionPlaying(first)
            ? first
            : undefined;
    }

    private getGuideTriggerSlothOrderNode(orderGuid = 0, requirePresentationReady = true) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getNodeByPath(gameNode, 'orderScroll/view/content/orderGroup');
        if (!orderGroup) {
            return undefined;
        }

        return orderGroup.children.find(orderNode => {
            const avatar = Number((orderNode as GuideOrderRuntimeNode).__orderAvatar);
            return (
                cc.isValid(orderNode) &&
                orderNode.activeInHierarchy &&
                (!orderGuid || this.getGuideOrderNodeGuid(orderNode) === orderGuid) &&
                GuideTriggerSlothOrderAvatarIDs.indexOf(avatar) >= 0 &&
                this.isOrderAvatarReady(orderNode) &&
                (!requirePresentationReady || this.isGuideOrderContentReady(orderNode))
            );
        });
    }

    private isGuideOrderContentReady(orderNode: cc.Node) {
        if (this.isOrderAvatarTransitionPlaying(orderNode)) {
            return false;
        }

        const spriteNode = orderNode.getChildByName('Sprite');
        const contentNodes = [spriteNode?.getChildByName('table'), spriteNode?.getChildByName('iconGroup')];
        return (
            !!spriteNode &&
            getOrderViewportChildActive(spriteNode) &&
            contentNodes.every(
                node =>
                    !!node &&
                    cc.isValid(node) &&
                    node.active &&
                    Math.abs(node.scaleX - 1) <= 0.001 &&
                    Math.abs(node.scaleY - 1) <= 0.001,
            )
        );
    }

    private getCompletedOrderNode(orderGuid?: number) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getNodeByPath(gameNode, 'orderScroll/view/content/orderGroup');
        if (!orderGroup) {
            return undefined;
        }

        return orderGroup.children.find(orderNode => {
            if (orderGuid && this.getGuideOrderNodeGuid(orderNode) !== orderGuid) {
                return false;
            }
            if (
                !cc.isValid(orderNode) ||
                !orderNode.activeInHierarchy ||
                (orderNode as GuideOrderRuntimeNode).__orderCanComplete !== true
            ) {
                return false;
            }

            const buttonNode = orderNode.getChildByName('button');
            if (!buttonNode || !getOrderViewportChildActive(buttonNode)) {
                return false;
            }

            const button = buttonNode.getComponent(cc.Button);
            if (button && button.interactable === false) {
                this.setGuideOrderButtonOpen(buttonNode);
            }
            return this.isOrderAvatarReady(orderNode);
        });
    }

    private getGuideOrderNodeGuid(orderNode: cc.Node) {
        const orderGuid = (orderNode as GuideOrderRuntimeNode).__orderGuid;
        if (typeof orderGuid === 'number') {
            return orderGuid;
        }

        const parsedGuid = parseInt(orderNode.name.split('-')[0], 10);
        return isNaN(parsedGuid) ? 0 : parsedGuid;
    }

    private isOrderAvatarReady(orderNode: cc.Node) {
        if ((orderNode as GuideOrderRuntimeNode).__orderAvatarReady) {
            return false;
        }

        const avatarNode = this.getOrderAvatarNode(orderNode);
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return false;
        }

        const avatar = Number((orderNode as GuideOrderRuntimeNode).__orderAvatar);
        if (
            avatar === OrderTypeAvatar.Wood ||
            avatar === OrderTypeAvatar.Gem ||
            avatar === OrderTypeAvatar.Copper ||
            avatar === OrderTypeAvatar.Silver
        ) {
            return true;
        }
        return avatarNode.children.length > 0;
    }

    private isOrderAvatarTransitionPlaying(orderNode: cc.Node) {
        const avatarNode = this.getOrderAvatarNode(orderNode);
        if (!avatarNode || !cc.isValid(avatarNode)) {
            return false;
        }

        return (
            (avatarNode as GuideOrderRuntimeNode).__orderAppearPending === true ||
            (avatarNode as GuideOrderRuntimeNode).__orderAppearTimelinePlaying === true ||
            (avatarNode as GuideOrderRuntimeNode).__orderCompleteAvatarAnimationPlaying === true
        );
    }

    private getOrderAvatarNode(orderNode: cc.Node) {
        return orderNode.getChildByName('Sprite')?.children?.[0];
    }

    private getNodeByPath(root: cc.Node | undefined | null, path: string) {
        if (!root) {
            return undefined;
        }

        let node: cc.Node | undefined | null = root;
        const names = path.split('/');
        for (const name of names) {
            if (!node || !cc.isValid(node)) {
                return undefined;
            }
            node = node.getChildByName(name);
        }
        return node || undefined;
    }

    private refreshGuideCloneTransform(data: RefreshGuideCloneTransformOptions): void {
        const { originalNode, cloneNode, container, targetWorldPos, preserveWorldScale = true } = data;
        const worldPos = targetWorldPos || originalNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const guidePos = container.convertToNodeSpaceAR(worldPos);
        cloneNode.setPosition(guidePos.x, guidePos.y);
        if (preserveWorldScale) {
            const originalWorldScale = this.getNodeWorldScale(originalNode);
            const containerWorldScale = this.getNodeWorldScale(container);
            cloneNode.setScale(
                containerWorldScale.x ? originalWorldScale.x / containerWorldScale.x : originalNode.scaleX,
                containerWorldScale.y ? originalWorldScale.y / containerWorldScale.y : originalNode.scaleY,
            );
            return;
        }
        cloneNode.setScale(1, 1);
    }

    private getNodeWorldScale(node: cc.Node) {
        let scaleX = 1;
        let scaleY = 1;
        let curNode: cc.Node | null = node;
        while (curNode && cc.isValid(curNode)) {
            scaleX *= curNode.scaleX;
            scaleY *= curNode.scaleY;
            curNode = curNode.parent;
        }
        return cc.v2(scaleX, scaleY);
    }

    private refreshGuideOrderProxyVisual(cloneNode: cc.Node) {
        const avatarNode = this.getOrderAvatarNode(cloneNode);
        if (avatarNode && cc.isValid(avatarNode)) {
            avatarNode.active = true;
            (avatarNode as GuideOrderRuntimeNode).__orderAppearPending = false;
            const avatarRoot = avatarNode.children?.[0];
            if (avatarRoot && cc.isValid(avatarRoot)) {
                avatarRoot.active = true;
                const anim = avatarRoot.getComponent(cc.Animation);
                if (anim) {
                    anim.play('loop');
                }
            }
        }

        const spriteNode = cloneNode.getChildByName('Sprite');
        ['table', 'iconGroup'].forEach(nodeName => {
            const contentNode = spriteNode?.getChildByName(nodeName);
            if (contentNode && cc.isValid(contentNode)) {
                contentNode.active = true;
                contentNode.setScale(1);
            }
        });
    }

    private refreshGuideOrderProxyButton(cloneNode: cc.Node) {
        this.setGuideOrderProxyInteractable(cloneNode, false);
        const cloneButton = cloneNode.getChildByName('button');
        if (!cloneButton) {
            return;
        }

        this.setGuideOrderButtonOpen(cloneButton);
        cloneButton.targetOff(this);
        cloneButton.on('click', this.onGuideOrderProxyButtonClick, this);
        this.playShouzhiAtNode(cloneButton);
    }

    private setGuideOrderButtonOpen(buttonNode: cc.Node, forceActive: boolean = true) {
        if (!buttonNode || !cc.isValid(buttonNode)) {
            return;
        }

        if (forceActive) {
            setOrderViewportChildActive(buttonNode, true);
        }
        const button = buttonNode.getComponent(cc.Button);
        if (button) {
            button.enabled = true;
            button.interactable = true;
        }

        buttonNode.children.forEach(child => this.setGuideOrderButtonOpen(child, false));
    }

    private setGuideOrderProxyInteractable(node: cc.Node, enabled: boolean, preserveButtonVisual: boolean = false) {
        const button = node.getComponent(cc.Button);
        if (button) {
            button.enabled = enabled;
            if (!preserveButtonVisual || enabled) {
                button.interactable = enabled;
            }
        }

        const blockInput = node.getComponent(cc.BlockInputEvents);
        if (blockInput) {
            blockInput.enabled = enabled;
        }

        node.children.forEach(child => this.setGuideOrderProxyInteractable(child, enabled, preserveButtonVisual));
    }

    private onGuideOrderProxyButtonClick() {
        const originalButton = this.guideOrderOriginalButton;
        if (!originalButton || !cc.isValid(originalButton)) {
            this.clearGuideOrderProxy();
            this.showGuideOrderProxy();
            return;
        }

        this.guideOrderProxyClickLocked = true;
        this.hideShouzhiGuide();
        this.destroyGuideOrderProxyNode();
        this.emitUI(UIEventName.UIGame_onOrderRewardClick, { node: originalButton });
    }

    private onGuideOrderRewardFailed(data?: { orderGuid?: number }) {
        if (
            data?.orderGuid &&
            this.guideOrderProxyOrderGuid &&
            Number(data.orderGuid) !== this.guideOrderProxyOrderGuid
        ) {
            return;
        }

        this.guideOrderProxyClickLocked = false;
        const cloneButton = this.guideOrderProxyNode?.getChildByName('button');
        if (cloneButton && cc.isValid(cloneButton)) {
            this.setGuideOrderButtonOpen(cloneButton);
            cloneButton.targetOff(this);
            cloneButton.on('click', this.onGuideOrderProxyButtonClick, this);
            this.playShouzhiAtNode(cloneButton);
            return;
        }

        this.showGuideOrderProxy();
    }

    private clearGuideOrderProxy() {
        this.hideGuideOrderWaitBlocker();
        this.destroyGuideOrderProxyNode();
        this.guideOrderOriginalButton = undefined;
        this.guideOrderProxyOrderGuid = 0;
    }

    private showGuideOrderWaitBlocker() {
        this.hideGuideOrderWaitBlocker();
        const blocker = new cc.Node('guideOrderWaitBlocker');
        blocker.parent = this.node;
        blocker.width = 10000;
        blocker.height = 10000;
        blocker.setPosition(0, 0);
        blocker.zIndex = LayerZIndex.Popup;
        blocker.addComponent(cc.BlockInputEvents);
        this.guideOrderWaitBlocker = blocker;
        this.guideModel.setGuideInteractionRule({ clickCells: [], dragCells: [] });
    }

    private hideGuideOrderWaitBlocker() {
        if (this.guideOrderWaitBlocker && cc.isValid(this.guideOrderWaitBlocker)) {
            this.guideOrderWaitBlocker.destroy();
        }
        this.guideOrderWaitBlocker = undefined;
    }

    private destroyGuideOrderProxyNode() {
        if (this.guideOrderProxyNode && cc.isValid(this.guideOrderProxyNode)) {
            this.guideOrderProxyNode.active = false;
            this.guideOrderProxyNode.destroy();
        }
        this.guideOrderProxyNode = undefined;
    }

    private getGuideClickNode() {
        return this.getChildByUrl('click') || this.getChildByUrl('shouzhi');
    }

    private getGuideClickLightQuanNode(clickNode?: cc.Node | null) {
        if (!clickNode) {
            return undefined;
        }
        return (
            clickNode.getChildByName('cxxb_tx_lightquan') ||
            clickNode.getChildByName('shouzhi')?.getChildByName('cxxb_tx_lightquan')
        );
    }

    private getGuideClickShouzhiNode(clickNode?: cc.Node | null) {
        if (!clickNode) {
            return undefined;
        }
        return clickNode.getChildByName('shouzhi') || clickNode;
    }

    private setGuideClickVisuals(clickNode: cc.Node, showLightQuan: boolean): void {
        const shouzhi = this.getGuideClickShouzhiNode(clickNode);
        if (shouzhi && shouzhi !== clickNode) {
            shouzhi.active = true;
        }

        const lightQuan = this.getGuideClickLightQuanNode(clickNode);
        if (lightQuan) {
            lightQuan.active = showLightQuan;
        }
    }

    private playShouzhiAtNode(targetNode: cc.Node, offset = cc.v2()) {
        const clickNode = this.getGuideClickNode();
        if (!clickNode || !cc.isValid(targetNode)) {
            return;
        }

        const worldPos = targetNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const guidePos = this.node.convertToNodeSpaceAR(worldPos);
        this.setGuideClickVisuals(clickNode, true);
        clickNode.zIndex = LayerZIndex.GuideClick;
        clickNode.setSiblingIndex(this.node.childrenCount - 1);
        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        clickNode.setPosition(guidePos.x + offset.x, guidePos.y + offset.y);
        clickNode.active = true;
        const shouzhi = this.getGuideClickShouzhiNode(clickNode);
        const lightQuan = this.getGuideClickLightQuanNode(clickNode);
        this.stopShouzhiClickScaleTween(shouzhi);
        UIUtil.stopShouzhiLightQuanTween(lightQuan);
        UIUtil.playShouzhiLightQuanTween(lightQuan);
        this.playShouzhiClickScaleTween(shouzhi);
    }

    private onGuideActionsChanged(): void {
        if (this.isGeneratorUpgradeConfirmMode()) return;
        if ((this.guide > 0 || this.idleTargetHint) && this.guideModel.getPendingActionGuide()) {
            this.destroyGuideView();
        }
    }

    private onRefreshGuide() {
        if (this.isGeneratorUpgradeConfirmMode() || this.isClientGuideMode()) return;
        const nextGuide = parseInt(String(this.guideModel.getGuideValue()), 10) || 0;
        if (this.pendingGuideMergeRequest && this.pendingGuideMergeRequest.guideId !== nextGuide) {
            this.pendingGuideMergeRequest = undefined;
        }
        // These trigger presentations remain visible until their own close flow finishes.
        if (
            this.guideTrigger === 1 ||
            this.guideTrigger === GuideTriggerOrderListActionID ||
            this.guideTrigger === GuideTriggerMaxEnergyID
        ) {
            return;
        }
        if (this.guide > 0 && this.guideModel.getPendingActionGuide()) {
            this.destroyGuideView();
            return;
        }
        if (
            nextGuide === 0 ||
            nextGuide >= ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue()
        ) {
            this.guideModel.clearGuideInteractionRule();
            UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
            return;
        }

        const nextGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(nextGuide);
        if (!nextGuideData || Number(nextGuideData.prefab || 0) !== 1) {
            this.destroyGuideView();
            return;
        }

        this.initData({ id: nextGuide, guideTable: UIGameGuideTable.TBGuide });
    }

    private onGuideMergeRequestStarted(data?: GuideMergeRequestEventData) {
        const requestId = Number(data?.requestId || 0);
        const guideId = Number(data?.guideId || 0);
        const isTrigger = data?.isTrigger === true;
        const activeGuideId = isTrigger ? this.guideTrigger : this.guide;
        if (!data || !requestId || !guideId || activeGuideId !== guideId || !this.isCurrentGuideMergeRequest(data)) {
            return;
        }

        this.pendingGuideMergeRequest = {
            requestId,
            guideId,
            isTrigger,
            dragCells: this.currentGuideMergeCells.map(cell => ({ x: cell.x, y: cell.y })),
        };
        this.hideShouzhiGuide();
    }

    private isCurrentGuideMergeRequest(data: GuideMergeRequestEventData) {
        const source = { x: Number(data.sourceX), y: Number(data.sourceY) };
        const target = { x: Number(data.targetX), y: Number(data.targetY) };
        const first = this.currentGuideMergeCells[0];
        const second = this.currentGuideMergeCells[1];
        if (!first || !second) {
            return false;
        }

        return (
            (source.x === first.x && source.y === first.y && target.x === second.x && target.y === second.y) ||
            (source.x === second.x && source.y === second.y && target.x === first.x && target.y === first.y)
        );
    }

    private onGuideMergeRequestFinished(data?: GuideMergeRequestEventData) {
        const pending = this.pendingGuideMergeRequest;
        if (
            !pending ||
            pending.requestId !== Number(data?.requestId || 0) ||
            pending.guideId !== Number(data?.guideId || 0)
        ) {
            return;
        }

        this.pendingGuideMergeRequest = undefined;
        const activeGuideId = pending.isTrigger ? this.guideTrigger : this.guide;
        const guideStillActive = pending.isTrigger
            ? this.guideModel.hasGuideTrigger(pending.guideId)
            : Number(this.guideModel.getGuideValue()) === pending.guideId;
        if (activeGuideId !== pending.guideId || !guideStillActive) {
            return;
        }

        if (data?.success === false) {
            this.currentGuideMergeCells = pending.dragCells.map(cell => ({ x: cell.x, y: cell.y }));
        }
        if (pending.isTrigger && data?.success !== false) {
            if (pending.guideId === GuideTriggerAnimalCoinMergeID && this.guideTriggerCount === 0) {
                this.initData({
                    id: pending.guideId,
                    guideTable: UIGameGuideTable.TBGuideTrigger,
                    guideTriggerCount: 1,
                });
            }
            return;
        }
        const nextCells = data?.success === false ? pending.dragCells : this.currentGuideHandCells;
        if (nextCells.length > 0) {
            this.playShouzhiGuide(...nextCells);
        }
    }

    private getBoardMaskBounds(startCoord: BoardCellCoord, endCoord: BoardCellCoord): cc.Rect | undefined {
        let left = Infinity;
        let right = -Infinity;
        let bottom = Infinity;
        let top = -Infinity;
        for (const coord of [startCoord, endCoord]) {
            // 底层格子不参与棋子缩放动画，以其实际四角计算适配后的格子范围。
            const cell = this.getBoardBottomCellNode(coord);
            if (!cell || !cc.isValid(cell) || cell.width <= 0 || cell.height <= 0) {
                return undefined;
            }
            const minX = -cell.width * cell.anchorX;
            const minY = -cell.height * cell.anchorY;
            for (const corner of [
                cc.v2(minX, minY),
                cc.v2(minX + cell.width, minY),
                cc.v2(minX, minY + cell.height),
                cc.v2(minX + cell.width, minY + cell.height),
            ]) {
                const point = this.node.convertToNodeSpaceAR(cell.convertToWorldSpaceAR(corner));
                left = Math.min(left, point.x);
                right = Math.max(right, point.x);
                bottom = Math.min(bottom, point.y);
                top = Math.max(top, point.y);
            }
        }
        return cc.rect(left, bottom, right - left, top - bottom);
    }

    private getBoardCellGuidePos(coord: BoardCellCoord) {
        const cell = this.getBoardItemNode(coord) || this.getBoardBottomCellNode(coord);
        if (!cell || !cc.isValid(cell)) {
            return undefined;
        }

        const worldPos = cell.convertToWorldSpaceAR(cc.v2(0, 0));
        return this.node.convertToNodeSpaceAR(worldPos);
    }

    private getBoardBottomCellNode(coord: BoardCellCoord) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const group = gameNode
            ?.getChildByName('Root')
            ?.getChildByName('Board')
            ?.getChildByName('bottom')
            ?.getChildByName(`group${coord.y}`);
        return group?.getChildByName(`piece${coord.x + 1}`) || group?.children[coord.x];
    }

    private getBoardItemNode(coord: BoardCellCoord) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const group = gameNode
            ?.getChildByName('Root')
            ?.getChildByName('Board')
            ?.getChildByName('items')
            ?.getChildByName(`group${coord.y}`);
        const cellNode = group?.getChildByName(`piece${coord.x + 1}`) || group?.children[coord.x];
        return cellNode?.children.find(child => child.name.indexOf('itemC') >= 0 || child.name.indexOf('ItemC') >= 0);
    }

    private getBoardTopItemIconNode(coord: BoardCellCoord) {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const group = gameNode
            ?.getChildByName('Root')
            ?.getChildByName('Board')
            ?.getChildByName('top')
            ?.getChildByName(`group${coord.y}`);
        const cellNode = group?.getChildByName(`piece${coord.x + 1}`) || group?.children[coord.x];
        return cellNode?.getChildByName('itemIcon');
    }

    public _getBoardBubbleNode(coord: BoardCellCoord) {
        const itemNode = this.getBoardItemNode(coord);
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const group = gameNode
            ?.getChildByName('Root')
            ?.getChildByName('Board')
            ?.getChildByName('top')
            ?.getChildByName(`group${coord.y}`);
        const cellNode = group?.getChildByName(`piece${coord.x + 1}`) || group?.children[coord.x];
        const topItemIcon = cellNode?.getChildByName('itemIcon');
        return (
            itemNode?.getChildByName('bubble') ||
            topItemIcon?.getChildByName('bubble') ||
            cellNode?.getChildByName('bubble')
        );
    }

    private setMaskTypeInnerBlockEnabled(maskName: string, enabled: boolean) {
        const innerMask = this.getMaskTypeInnerNode(maskName);
        if (!innerMask) {
            return;
        }

        innerMask.active = true;
        const blockInput = innerMask?.getComponent(cc.BlockInputEvents);
        if (blockInput) {
            blockInput.enabled = enabled;
        }
        const button = innerMask.getComponent(cc.Button);
        if (button) {
            button.enabled = enabled;
        }
    }

    private getMaskTypeInnerNode(maskName: string) {
        return this.getChildByUrl(`${maskName}/maskB`) || this.getChildByUrl(`${maskName}/mask`);
    }

    private refreshMaskTypeBlockers(maskType: cc.Node) {
        this.ensureMaskTypeBlockers();
        const blockRange = 5000;
        const center = maskType.getPosition();
        const left = center.x - maskType.width * maskType.anchorX;
        const right = left + maskType.width;
        const bottom = center.y - maskType.height * maskType.anchorY;
        const top = bottom + maskType.height;
        const rects = [
            { x: (-blockRange + left) / 2, y: 0, width: left + blockRange, height: blockRange * 2 },
            { x: (right + blockRange) / 2, y: 0, width: blockRange - right, height: blockRange * 2 },
            { x: center.x, y: (top + blockRange) / 2, width: maskType.width, height: blockRange - top },
            { x: center.x, y: (-blockRange + bottom) / 2, width: maskType.width, height: bottom + blockRange },
        ];

        this.maskTypeBlockers.forEach((blocker, index) => {
            const rect = rects[index];
            blocker.active = rect.width > 0 && rect.height > 0;
            blocker.width = Math.max(0, rect.width);
            blocker.height = Math.max(0, rect.height);
            blocker.setPosition(rect.x, rect.y);
        });
    }

    private ensureMaskTypeBlockers() {
        if (this.maskTypeBlockers.length === 4 && this.maskTypeBlockers.every(node => cc.isValid(node))) {
            return;
        }

        this.hideMaskTypeBlockers();
        this.maskTypeBlockers = [];
        for (let i = 0; i < 4; i++) {
            const blocker = new cc.Node(`guide2Blocker${i}`);
            blocker.parent = this.node;
            blocker.anchorX = 0.5;
            blocker.anchorY = 0.5;
            blocker.opacity = 0;
            blocker.addComponent(cc.BlockInputEvents);
            this.maskTypeBlockers.push(blocker);
        }
    }

    private hideMaskTypeBlockers() {
        this.maskTypeBlockers.forEach(blocker => {
            if (cc.isValid(blocker)) {
                blocker.destroy();
            }
        });
        this.maskTypeBlockers = [];
    }

    private playShouzhiGuide(...coords: BoardCellCoord[]) {
        this.currentGuideHandCells = coords.map(cell => ({ x: cell.x, y: cell.y }));
        if (this.pendingGuideMergeRequest?.guideId === this.guide) {
            this.hideShouzhiGuide();
            return;
        }
        if (coords.length === 0) {
            return;
        }
        const startPos = this.getBoardCellGuidePos(coords[0]);
        if (!startPos) {
            this.hideShouzhiGuide();
            return;
        }
        this.playShouzhiBetweenPositions(
            startPos,
            coords.length > 1 ? this.getBoardCellGuidePos(coords[1]) : undefined,
        );
    }

    private playShouzhiBetweenPositions(startPos: cc.Vec2, endPos?: cc.Vec2) {
        const clickNode = this.getGuideClickNode();
        if (!clickNode) {
            return;
        }
        clickNode.zIndex = LayerZIndex.GuideClick;
        clickNode.setSiblingIndex(this.node.childrenCount - 1);
        this.setGuideClickVisuals(clickNode, !endPos);
        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        const shouzhi = this.getGuideClickShouzhiNode(clickNode);
        const lightQuan = this.getGuideClickLightQuanNode(clickNode);
        this.stopShouzhiClickScaleTween(shouzhi);
        UIUtil.stopShouzhiLightQuanTween(lightQuan);
        clickNode.setPosition(startPos.x, startPos.y);
        clickNode.active = true;

        if (endPos) {
            cc.tween(clickNode)
                .repeatForever(
                    cc
                        .tween()
                        .set({ x: startPos.x, y: startPos.y })
                        .call(() => {
                            this.playShouzhiClickScaleOnce(shouzhi, false);
                        })
                        .delay(0.6)
                        .to(0.8, { x: endPos.x, y: endPos.y }, { easing: 'sineInOut' })
                        .call(() => {
                            this.playShouzhiClickScaleOnce(shouzhi, true);
                        })
                        .delay(0.6)
                        .delay(0.45),
                )
                .start();
            return;
        }

        UIUtil.playShouzhiLightQuanTween(lightQuan);
        this.playShouzhiClickScaleTween(shouzhi);
    }

    private hideShouzhiGuide() {
        this.idleTargetHintCycleCallback = undefined;
        this.clearLeftGroupGuideClickFollow();
        const clickNode = this.getGuideClickNode();
        if (!clickNode) {
            return;
        }

        clickNode.stopAllActions();
        cc.Tween.stopAllByTarget(clickNode);
        this.stopShouzhiClickScaleTween(this.getGuideClickShouzhiNode(clickNode));
        UIUtil.stopShouzhiLightQuanTween(this.getGuideClickLightQuanNode(clickNode));
        clickNode.active = false;
    }

    private playShouzhiClickScaleTween(shouzhi?: cc.Node | null) {
        UIUtil.playShouzhiScaleTween(
            shouzhi,
            this.idleTargetHint
                ? () => {
                      if (this.isIdleTargetHintValid()) this.idleTargetHintCycleCallback?.();
                  }
                : undefined,
        );
    }

    private playShouzhiClickScaleOnce(shouzhi?: cc.Node | null, fadeOut = false) {
        if (!shouzhi || !cc.isValid(shouzhi)) {
            return;
        }

        const baseState = this.getShouzhiClickBaseState(shouzhi);
        const moveOffsetY = 18;
        cc.Tween.stopAllByTarget(shouzhi);
        if (fadeOut) {
            shouzhi.opacity = 255;
            shouzhi.setPosition(baseState.x, baseState.y);
            shouzhi.setScale(baseState.scaleX, baseState.scaleY);
            cc.tween(shouzhi)
                .to(
                    0.32,
                    {
                        opacity: 0,
                        x: baseState.x,
                        y: baseState.y - moveOffsetY,
                        scaleX: baseState.scaleX * 0.8,
                        scaleY: baseState.scaleY * 0.8,
                    },
                    { easing: 'sineIn' },
                )
                .start();
            return;
        }

        shouzhi.opacity = 0;
        shouzhi.setPosition(baseState.x, baseState.y);
        shouzhi.setScale(baseState.scaleX * 1.2, baseState.scaleY * 1.2);
        cc.tween(shouzhi)
            .to(
                0.32,
                {
                    opacity: baseState.opacity,
                    x: baseState.x,
                    y: baseState.y,
                    scaleX: baseState.scaleX,
                    scaleY: baseState.scaleY,
                },
                { easing: 'sineOut' },
            )
            .start();
    }

    private stopShouzhiClickScaleTween(shouzhi?: cc.Node | null) {
        if (!shouzhi || !cc.isValid(shouzhi)) {
            return;
        }

        shouzhi.stopAllActions();
        cc.Tween.stopAllByTarget(shouzhi);
        const baseState = this.getShouzhiClickBaseState(shouzhi);
        shouzhi.opacity = baseState.opacity;
        shouzhi.setPosition(baseState.x, baseState.y);
        shouzhi.setScale(baseState.scaleX, baseState.scaleY);
    }

    private getShouzhiClickBaseState(shouzhi: cc.Node) {
        let baseState = this.shouzhiClickBaseStates.get(shouzhi);
        if (!baseState) {
            baseState = {
                x: shouzhi.x,
                y: shouzhi.y,
                scaleX: shouzhi.scaleX,
                scaleY: shouzhi.scaleY,
                opacity: shouzhi.opacity,
            };
            this.shouzhiClickBaseStates.set(shouzhi, baseState);
        }
        return baseState;
    }

    private isPcGame(): boolean {
        return util.isAppPCGame() || SDKAdapter.getInstance().isMiniPCGame();
    }

    private refreshOverlay(guideData: GuideOverlayData) {
        void this.guidePortrait.refresh(
            this.getChildByUrl('overlay/icon_xinshou3/icon_xinshou1'),
            guideData instanceof TBGuide ? undefined : this.tbGuidetrigger.get(this.guideTrigger)?.image,
        );
        const overlay = this.getChildByUrl('overlay');
        const overlayContent = this.getChildByUrl('overlay/icon_xinshou3');
        if (!overlay) {
            return;
        }

        const desc = guideData.desc || '';
        if (desc === '') {
            if (overlayContent) {
                overlayContent.active = false;
            }
            overlay.active = false;
            return;
        }

        overlay.active = true;
        if (overlayContent) {
            overlayContent.active = true;
        }
        const labelNode = this.getChildByUrl('overlay/icon_xinshou3/cxxb_pic_xsyd_dhqp/Label');
        const bubbleNode = this.getChildByUrl('overlay/icon_xinshou3/cxxb_pic_xsyd_dhqp');
        if (labelNode && bubbleNode) {
            refreshGuideBubbleLayout(labelNode, bubbleNode, desc);
        }

        if (this.guideTrigger === GuideTriggerMaxEnergyID) {
            if (this.guideBoardItemProxyNode && cc.isValid(this.guideBoardItemProxyNode)) {
                this.positionGuideOverlayAboveTarget(this.guideBoardItemProxyNode);
            }
            return;
        }
        if (this.guideTrigger === GuideTriggerGeneratorDetailID && this.guideTriggerCount === 0) {
            const target = this.findGuideTriggerBoardDetailTarget();
            const itemNode = target ? this.getBoardItemNode(target.coord) : undefined;
            if (itemNode) {
                this.positionGuideOverlayAboveTarget(itemNode);
                return;
            }
        }
        const pos = this.parseGuidePos(guideData.pos);
        if (this.isPcGame()) {
            if (this.guideTrigger === GuideTriggerFireDetailID && this.guideTriggerCount === 0) {
                pos.y += 80;
            } else if (
                (this.guideTrigger === 1 || this.guideTrigger === GuideTriggerSlothOrderID) &&
                this.guideTriggerCount === 2
            ) {
                pos.y -= 30;
            } else if (
                (this.guideTrigger === 1 && (this.guideTriggerCount === 0 || this.guideTriggerCount === 3)) ||
                (this.guideTrigger === GuideTriggerSpeedDetailID && this.guideTriggerCount === 1) ||
                this.guideTrigger === GuideTriggerRealPersonPkGameID
            ) {
                pos.y -= 50;
            }
        }
        overlay.setPosition(pos.x, pos.y);
    }

    private hideOverlay() {
        this.guidePortrait.clear();
        const overlay = this.getChildByUrl('overlay');
        const overlayContent = this.getChildByUrl('overlay/icon_xinshou3');
        if (overlay) {
            overlay.active = false;
        }
        if (overlayContent) {
            overlayContent.active = false;
        }
    }

    private parseGuidePos(pos: string) {
        const posList = (pos || '').split(',');
        const x = Number(posList[0]);
        const y = Number(posList[1]);
        return cc.v2(isNaN(x) ? 0 : x, isNaN(y) ? 0 : y);
    }

    // update (dt) {}
}
