import { UIComponent } from '../../FrameWork/ui/UIComponent';
import ErrorMessage from '../ErrorMessage';
import HttpManager from '../../FrameWork/manager/HttpManager';
import LegacyApiAdapter from '../DataModel/Api/LegacyApiAdapter';
import { NetManager } from '../Net/NetManager';
import { ClientEvent } from '../Config/types';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    HapticStyle,
    ItemCate,
    Items,
    LayerZIndex,
    MergeHintDelay,
    ModelName,
    NetRequestCode,
    PieceActionType,
    PieceHigh,
    PieceWidth,
    SoundID,
    Tasks,
    UIEventNameM,
    itemH,
    itemW,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ActivityType, UIName } from '../Config/UIName';
import { PlistConfig } from '../Config/PlistConfig';
import type GameMistDataModel from '../DataModel/GameMistDataModel';
import type { default as MistDataModel, MistQuickMergeResult } from '../DataModel/MistDataModel';
import type MistPackDataModel from '../DataModel/MistPackDataModel';
import PieceAction from './PieceAction';
import type { TBBoard, TBFogItem, TBItem } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import DataManager from '../Manager/DataManager';
import MainAsset from '../Main/MainAsset';
import type {
    BoardBuildTransition,
    BuildGeneratorRequest,
    buildRequest,
    CommonRewardFlyData,
    ErrorResponse,
    itemsData,
    mapData,
    openRequest,
    PendingBuildRequest,
    PendingMistSellRequest,
    PendingSandRequest,
    PieceJson,
    PieceJsonPos,
    PlayTestRequest,
    QuickSellRequest,
    mistBroadResponse,
    successResponse,
} from '../Config/types';
import MistBoardShift from './MistBoardShift';
import { getMistDataModel } from '../UI/Mist/MistUIRoute';
import PieceCreate from './PieceCreate';
import TouchMove from './TouchMove';
import GameUtil from './GameUtil';
import GameBoardEffect from './GameBoardEffect';
import GameBoardEffectPool from './GameBoardEffectPool';
import GameBoardCellFactory from './GameBoardCellFactory';
import UIUtil from '../UI/Util/UIUtil';
import GameBoardCreateQueue from './GameBoardCreateQueue';
import { ArtPath } from '../Config/ArtPath';
import TimeoutManager from '../../FrameWork/manager/TimeoutManager';

type QuickMergeRun = {
    renderConfirmed?: () => void;
    layer: cc.Node;
    season: number;
    trails: Set<cc.Node>;
    flightSpeed?: number;
    loading?: cc.Node;
    nozzleEffect?: { parent: cc.Node; path: string; detachEnd?: () => void };
    machine?: { node: cc.Node; y: number; angle: number; scaleX: number; scaleY: number };
};

type QuickMergeFlight = { icon: cc.Node; position: cc.Vec2 };

type ItemNumberRollState = { value: number; target: number; callback?: (dt: number) => void };
type MistFogBagFlyRequest = {
    itemIds?: number[] | null;
    sourceX?: number;
    sourceY?: number;
    useLastBoardCell?: boolean;
    sourceWorldPositions?: Array<cc.Vec2 | undefined>;
    bagNum?: number;
    bagId?: number;
};
type MistCollectionProducedItem = {
    itemId: number;
    x: number;
    y: number;
    mask: number;
    shade: number;
};

type MistHalfMaskGeneratorVisibleOptions = {
    topNode: cc.Node | undefined;
    bottomNode: cc.Node | undefined;
    cell: { item: number; num: number; gitemid: number; shade?: number };
    itemNode?: cc.Node;
};

type RefreshMistMaskOptions = {
    bottomMask: cc.Node | undefined;
    maskNum: cc.Node | undefined;
    cell: { item: number; mask: number; num: number };
    shadeMask?: cc.Node;
    forceShowProgress?: boolean;
};

type MoveMistBoardDownOptions = {
    rowCount: number;
    insertRows: PieceJson[][];
    animDuration?: number;
    onFinished?: () => void;
    finalBoard?: PieceJson[][];
};

type ShiftMistBoardDownOptions = {
    rowCount: number;
    insertRows: PieceJson[][];
    animDuration?: number;
    onFinished?: () => void;
};

type ReserveMistDigResponseTargetsOptions = {
    sourceGitemid: number;
    localBoardGitemids: Set<number>;
    data: mistBroadResponse;
    targetKeys: Set<string>;
};

type FogboarddigSuccessOptions = {
    sourceGitemid: number;
    localBoardGitemids: Set<number>;
    digSourcePos: { x: number; y: number } | undefined;
    reservedTargetKeys: Set<string>;
    data: mistBroadResponse;
};

type ApplyFogboarddigSuccessOptions = {
    sourceGitemid: number;
    localBoardGitemids: Set<number>;
    digSourcePos: { x: number; y: number } | undefined;
    data: mistBroadResponse;
};

type MistPointProgressTweenOptions = {
    localStoragePoint: number;
    point: number;
    rewardPoint: number;
    tierStartPoint: number;
    tierId: number;
    isMaxLevel: boolean;
};

/**
 * 迷雾棋盘控制器。
 *
 * 这里负责迷雾玩法的棋盘数据初始化、棋子视图刷新、棋盘下移表现以及各类棋盘操作的服务端同步。
 * 棋子节点的具体创建/增删由 PieceCreate 承担，拖拽和过渡动画由 TouchMove 承担。
 */
export default class GameMistCreate extends UIComponent {
    gameMistModel: GameMistDataModel = DataManager.getInstance().getModel(ModelName.GameMistData) as GameMistDataModel;
    private mistDataModel!: MistDataModel;
    public get isMist2(): boolean {
        return this.mistDataModel.activityId === ActivityType.MistBoard2;
    }
    private get mistItemDocument(): string | undefined {
        return this.isMist2 ? PlistConfig.synitem4_1.name : undefined;
    }
    protected TimeoutManager = TimeoutManager.getInstance();
    protected touchMove!: TouchMove;
    private pieceCreate!: PieceCreate;
    private mistBoardShift!: MistBoardShift;
    private gameChangeListenerAdded = false;
    private quickMergeRun?: QuickMergeRun;
    private mistBoardDownCheckScheduled = false;
    private mistPointProgressTweenState: { ratio: number } | null = null;
    private mistPointLocalStorageKey = 'mistPoint';
    private mistRuntimeStopped = false;
    private openReady = false;
    private openReadyCallbacks: Array<() => void> = [];
    private mistSeasonEndPromptShown = false;
    private mistBoardRefreshing = false;
    private mistBoardRefreshPending = false;
    private mistBoardRequestVersion = 0;
    private mistBoardRefreshRetryCallback?: () => void;
    private readonly sandRequestOwner = {};
    private pendingMistDigGitemids = new Set<number>();
    private pendingMistDigFlyTransitionKeys = new Set<string>();
    private mistMaskRefreshVersion = 0;
    private mistBoardShiftInteractionLocked = false;
    private mistBoardShadeCheckRequesting = false;
    private readonly mistIdleDigHintDelay = 5;
    private mistClickFinger?: cc.Node;
    private mistClickHintVersion = 0;
    private readonly mistBoardMaxIndex = 192;
    private readonly itemNumberRollDuration = 0.6;
    private readonly rewardFlyMaxIconCount = 15;
    private readonly mistPointFlyIconCount = 7;
    private readonly mistPointFlySequentialInterval = 0.08;
    private readonly mistFogBagFlySequentialInterval = 0.1;
    private itemNumberRollStates: Record<string, ItemNumberRollState> = {};
    private activeTopHideRewardFlights = 0;
    private topHideHideCallback?: () => void;
    private lastMistOperationTime = 0;
    private pendingMistCollectionItems: MistCollectionProducedItem[] = [];
    private flushingPendingMistCollectionItems = false;
    private collectionButtonBaseScale = 1;
    private mistSoundTimes: Record<string, number> = {};

    onLoad() {
        super.onLoad();
        this.mistDataModel = getMistDataModel(this.node);
        this.collectionButtonBaseScale = this.getChildByUrl('btnCollection').scaleX;
        this.mistBoardShift = new MistBoardShift({
            gameModel: this.gameMistModel,
            getTouchMove: () => this.touchMove,
            scheduleOnce: (callback: Function, delay?: number) => this.scheduleOnce(callback, delay),
            getChildByUrl: (url: string) => this.getChildByUrl(url),
            refreshBoardCells: () => this.refreshMistBoardCells(),
            getBoardGuidByCoord: (x: number, y: number) => this.getBoardGuidByCoord(x, y),
            changeTaskMap: () => this.changeTaskMap(),
            playShiftSmokeEffect: () => this.playMistBoardShiftSmokeEffect(),
            isReversed: () => this.gameMistModel.boardRowsReversed,
        });
        this.resetMistRuntimeData();

        this.pieceCreate = this.addComponent(PieceCreate);
        this.pieceCreate.init(this.gameMistModel, 'mist');
        this.addUIEventListener(UIEventName.UIGame_requestSellBoardItem, this.onTouchSellRequest, this);
        this.addUIEventListener(UIEventName.UIGame_requestBuildGenerator, this.onTouchBuildRequest, this);
        this.addUIEventListener(UIEventName.UIGame_onOpenClick, this.onOpenClick, this);
        this.addUIEventListener(UIEventName.UIGame_sellSkinHttp, this.sellSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_boxOpen, this.boxOpen, this);
        this.addUIEventListener(UIEventName.UIGame_boxOpenSkinHttp, this.boxOpenSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_setMistBag, this.setBag, this);
        this.addUIEventListener(UIEventName.UIGame_setItems, this.setMistTopHideItems, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onGameEffectModeChanged, this);
        this.addUIEventListener(UIEventName.UIMistGame_setBoardIndex, this.setBoardIndex, this);
        this.addUIEventListener(UIEventName.UIMistGame_fogboarddig, this.httpFogboarddig, this);
        this.addUIEventListener(UIEventName.UIMistGame_playFogBagFly, this.playMistFogBagFly, this);
        this.addUIEventListener(UIEventName.UIMistGame_setMainUI, this.setMainUI, this);
        this.addUIEventListener(
            UIEventName.UIMistCollectionUICtrl_refreshUI,
            this.flushPendingMistCollectionUnlocks,
            this,
        );
        this.addUIEventListener(UIEventName.UIGame_MistTimeOutShow, this._MistTimeOutShow, this);
        this.addUIEventListener(UIEventName.UIMistGame_requestRefresh, this.refreshBoardFromServer, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.onSocketReconnected, this);
        this.addUIEventListener(UIEventName.UIGame_setItems + Items.Shovel, this.setShovel, this);
        this.bindMistIdleOperationListener();
        cc.game.on(cc.game.EVENT_HIDE, this.suspendMistBoard, this);
        cc.game.on(cc.game.EVENT_SHOW, this.resumeMistBoard, this);
        this.setMistTopHideItems();
        this.setMistTopHideVisible(false);
        this.onGameEffectModeChanged({
            mode: this.gameMistModel.playerManager.gettexiao(),
            clearEffectResources: !this.gameMistModel.playerManager.isRuntimeTexiaoActive(),
        });

        this.refreshBoardFromServer();
    }

    protected onEnable(): void {
        this.resumeMistInteraction();
    }

    private resumeMistInteraction(): void {
        if (this.mistBoardRefreshPending && !this.mistBoardRefreshing) {
            this.refreshBoardFromServer();
        } else if (this.openReady && !this.mistRuntimeStopped && this.isMistClickHintBoard) {
            this.scheduleNearestMergeHint();
        }
    }

    protected onDisable(): void {
        this.suspendMistBoard();
    }

    private suspendMistBoard(): void {
        this.touchMove?.clearIdleHint();
        const run = this.quickMergeRun;
        if (!run) return;
        if (run.renderConfirmed && run.season === this.mistDataModel.season) {
            try {
                run.renderConfirmed();
            } finally {
                this.clearQuickMerge();
            }
            return;
        }
        this.gameMistModel.boardRecovering = true;
        this.clearQuickMerge();
        this.mistBoardRefreshPending = true;
    }

    private resumeMistBoard(): void {
        if (this.mistRuntimeStopped || !this.node.activeInHierarchy) return;
        this.resumeMistInteraction();
        if (!this.gameMistModel.boardRecovering && this.openReady) this.scheduleCheckMistBoardDown();
    }

    private onSocketReconnected(): void {
        this.mistDataModel.closeQuickMergeBoard();
        this.mistBoardRequestVersion++;
        this.mistBoardRefreshing = false;
        this.getComponent(GameBoardCreateQueue)?.cancel();
        this.refreshBoardFromServer();
    }

    private canPlayMistSound(): boolean {
        return !this.mistRuntimeStopped && cc.isValid(this.node, true) && this.node.activeInHierarchy;
    }

    private playMistSound(soundId: string): void {
        if (!this.canPlayMistSound()) return;
        const now = Date.now();
        if (now - (this.mistSoundTimes[soundId] || 0) < 120) return;
        this.mistSoundTimes[soundId] = now;
        void SoundManager.Instance.PlaySound(soundId);
    }

    setEndTime(): void {
        const endTime = this.gameMistModel.mistEndTime;
        const currentTime = this.gameMistModel.playerManager.getCurrentServerTime();
        if (endTime > 0 && endTime <= currentTime) {
            this.showMistSeasonEnded();
            return;
        }
        if (endTime > currentTime) {
            const remaining = endTime - currentTime;
            this.getChildByUrl('top/time').getComponent(cc.Label).string = util.formatTimeZ(remaining, false);
            this.gameMistModel.playerManager.setIdTimestamp(
                [{ timestamp: endTime, id: this.gameMistModel.playerManager.getItemTimerId(Items.Shovel) }],
                UIEventName.UIGame_MistTimeOutShow,
            );
        }
    }
    //活动倒计时回调
    private _MistTimeOutShow(data: { deadline: number; remaining: number }): void {
        if (
            this.mistRuntimeStopped ||
            !cc.isValid(this.node, true) ||
            data.deadline !== this.gameMistModel.mistEndTime
        ) {
            return;
        }
        const timeData = this.gameMistModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const shovelTimerId = this.gameMistModel.playerManager.getItemTimerId(Items.Shovel);
        timestampIds.slice().forEach((element: string) => {
            if (element === shovelTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('top/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameMistModel.playerManager.clearIdTimestamp([shovelTimerId]);
                    this.showMistSeasonEnded();
                }
            }
        });
    }

    private showMistSeasonEnded(): void {
        if (this.mistSeasonEndPromptShown || this.mistRuntimeStopped || !cc.isValid(this.node, true)) {
            return;
        }
        this.mistSeasonEndPromptShown = true;
        this.stopMistRuntime();
        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            text: '活动已结束！',
            showCancelButton: false,
            confirmCallBack: UIEventName.UIMistGame_closeGameMistCreate,
        });
    }

    // 离开迷雾棋盘时停止计时器、延迟回调和表现层动画。
    public stopMistRuntime() {
        if (this.mistRuntimeStopped) {
            return;
        }
        this.mistRuntimeStopped = true;
        cc.game.off(cc.game.EVENT_HIDE, this.suspendMistBoard, this);
        cc.game.off(cc.game.EVENT_SHOW, this.resumeMistBoard, this);
        this.mistDataModel.closeQuickMergeBoard();
        if (this.quickMergeRun) this.clearQuickMerge();
        this.finishOpenWait();
        this.mistBoardRequestVersion++;
        this.mistBoardRefreshing = false;
        this.mistBoardRefreshPending = false;
        this.mistBoardRefreshRetryCallback = undefined;
        this.gameMistModel.boardRecovering = false;
        this.getComponent(GameBoardCreateQueue)?.cancel();
        this.unscheduleAllCallbacks();
        this.mistBoardDownCheckScheduled = false;
        this.pendingMistDigFlyTransitionKeys.clear();
        this.mistBoardShadeCheckRequesting = false;
        this.setMistBoardShiftInteractionLocked(false);
        this.gameMistModel.playerManager.clearIdTimestamp([
            this.gameMistModel.playerManager.getItemTimerId(Items.Shovel),
        ]);
        if (this.touchMove && cc.isValid(this.touchMove.node)) {
            this.touchMove.stopRuntimeArtifacts();
        }
        this.mistBoardShift?.stop();
        this.unbindMistIdleOperationListener();
        if (this.mistPointProgressTweenState) {
            cc.Tween.stopAllByTarget(this.mistPointProgressTweenState);
            this.mistPointProgressTweenState = null;
        }
        GameUtil.findNearestEmptyPos.length = 0;
        this.pendingMistDigGitemids.clear();
        this.pendingMistCollectionItems = [];
        this.flushingPendingMistCollectionItems = false;
        this.gameMistModel.pendingBuildRequests.clear();
        this.gameMistModel.pendingBagRequests.clear();
        this.gameMistModel.pendingSellRequest = undefined;
        this.clearOwnedSandRequests();
        this.gameMistModel.pendingSellShowRevoke = false;
        this.activeTopHideRewardFlights = 0;
        this.topHideHideCallback = undefined;
        this.setMistTopHideVisible(false);
        Object.keys(this.itemNumberRollStates).forEach(path => {
            this.itemNumberRollStates[path].callback = undefined;
        });
        this.itemNumberRollStates = {};
    }

    protected onDestroy(): void {
        this.stopMistRuntime();
        super.onDestroy();
    }

    private clearOwnedSandRequests() {
        this.gameMistModel.pendingSandRequests.forEach((request, gitemid) => {
            if (request.owner === this.sandRequestOwner) {
                this.gameMistModel.pendingSandRequests.delete(gitemid);
            }
        });
    }

    // 迷雾棋盘使用独立的数据模型，进入前先清空运行态，避免上一次棋盘残留。
    private resetMistRuntimeData(): void {
        this.mistRuntimeStopped = false;
        this.mistSeasonEndPromptShown = false;
        this.gameMistModel.boardRecovering = false;
        this.gameMistModel.setBoard([]);
        this.gameMistModel.setMaps([]);
        this.gameMistModel.setCurrGamePos(-1, -1);
        this.gameMistModel.setPrevGamePos(-1, -1);
        this.gameMistModel.gameChangeArr = new Map();
        this.gameMistModel.pendingBuildRequests.clear();
        this.gameMistModel.pendingBagRequests.clear();
        this.gameMistModel.pendingSellRequest = undefined;
        this.clearOwnedSandRequests();
        this.gameMistModel.buildRequestIdSeed = 0;
        this.gameMistModel.pendingSellShowRevoke = false;
        this.gameMistModel.itemId = 0;
        this.gameMistModel.boxOpenPos = [-1, -1];
        this.mistBoardDownCheckScheduled = false;
        this.pendingMistDigGitemids.clear();
        this.pendingMistDigFlyTransitionKeys.clear();
        this.mistMaskRefreshVersion++;
        this.pendingMistCollectionItems = [];
        this.flushingPendingMistCollectionItems = false;
        this.mistBoardShiftInteractionLocked = false;
        this.mistBoardShadeCheckRequesting = false;
        this.lastMistOperationTime = 0;
        this.mistBoardShift?.reset();
    }

    // 拉取进入棋盘所需的服务端地图数据，成功后再根据配置表组装二维棋盘。
    private requestMistEnterGame(version: number): void {
        if (!this.isMistBoardRefreshCurrent(version)) return;
        if (!this.node.activeInHierarchy) {
            this.mistBoardRefreshing = false;
            return;
        }
        try {
            GameUtil.findNearestEmptyPos.length = 0;
            this.gameMistModel.pendingBuildRequests.clear();
            this.gameMistModel.pendingBagRequests.clear();
            this.clearOwnedSandRequests();
            this.gameMistModel.pendingSellRequest = undefined;
            this.pendingMistDigGitemids.clear();
            this.pendingMistDigFlyTransitionKeys.clear();
            this.pendingMistCollectionItems = [];
            this.mistMaskRefreshVersion++;
            this.gameMistModel.gameChangeArr = new Map();
            this.pieceCreate.clearPendingMoveRequests();
            this.touchMove?.stopRuntimeArtifacts();
            this.mistBoardShadeCheckRequesting = false;
            this.setMistBoardShiftInteractionLocked(false);
            HttpManager.Instance.request<mistBroadResponse, {}>(
                { msgId: NetRequestCode.fogboardinfo, param: {} },
                (data: mistBroadResponse) => {
                    if (!this.isMistBoardRefreshCurrent(version)) return;
                    if (!this.node.activeInHierarchy) {
                        this.mistBoardRefreshing = false;
                        return;
                    }
                    void this._setboardEnter(data).catch((error: unknown) => {
                        console.error('[GameMistCreate] board snapshot failed', error);
                        this.onMistBoardSnapshotFailed(version, {
                            'msgId': NetRequestCode.fogboardinfo,
                            'msg': '迷雾棋盘数据同步异常，正在刷新',
                        });
                    });
                },
                (error: ErrorResponse) => this.onMistBoardSnapshotFailed(version, error),
            );
        } catch (error) {
            console.error('[GameMistCreate] board query failed', error);
            this.onMistBoardSnapshotFailed(version, {
                'msgId': NetRequestCode.fogboardinfo,
                'msg': '迷雾棋盘刷新失败，请重试',
            });
        }
    }

    private isMistBoardRefreshCurrent(version: number): boolean {
        return !this.mistRuntimeStopped && cc.isValid(this.node, true) && version === this.mistBoardRequestVersion;
    }

    private onMistBoardSnapshotFailed(version: number, response: ErrorResponse): void {
        if (!this.isMistBoardRefreshCurrent(version)) return;
        this.mistBoardRequestVersion++;
        this.mistBoardRefreshing = false;
        this.getComponent(GameBoardCreateQueue)?.cancel();
        response['msgId'] = NetRequestCode.fogboardinfo;
        this._httpFailed(response);
    }

    private scheduleMistBoardRefreshRetry(): void {
        if (this.mistBoardRefreshRetryCallback || this.mistRuntimeStopped || !this.node.activeInHierarchy) return;
        const callback = (): void => {
            this.mistBoardRefreshRetryCallback = undefined;
            this.refreshBoardFromServer();
        };
        this.mistBoardRefreshRetryCallback = callback;
        this.scheduleOnce(callback, 1);
    }

    private async _setboardEnter(data: mistBroadResponse): Promise<void> {
        const requestVersion = this.mistBoardRequestVersion;
        if (this.mistRuntimeStopped || !cc.isValid(this.node, true)) {
            return;
        }
        const mistModel = this.mistDataModel;
        // 必须在保存本次 end_time 前判断上次棋盘的赛季是否到期。
        const previousEndTime = this.gameMistModel.mistEndTime;
        if (previousEndTime > 0 && previousEndTime <= this.gameMistModel.playerManager.getCurrentServerTime()) {
            mistModel.netFoghandbookInfo(true);
        }
        mistModel.applyQuickMergeSnapshot(data);
        if (mistModel.quickMergeInfo) {
            void GameBoardEffectPool.preload(ArtPath['FX_xichenqi_xi'].path).catch(() => undefined);
        }
        mistModel.netGetTbConf();
        if (data['fog_maps']) {
            this.gameMistModel.setMaps(this.getActiveFogMaps(data['fog_maps']));
        }
        this.gameMistModel.setEndTime(data['end_time']);
        this.gameMistModel.setReward(data['reward']);
        this.gameMistModel.setPoint(data['point']);
        if (data['board_index'] !== undefined && data['board_index'] !== null) {
            this.gameMistModel.setBoardIndex(data['board_index']);
        }

        const bagData = {
            bagNum: data['fog_bag_count'],
            bagId: data['fog_bag_id'],
        };
        this.setEndTime();
        if (this.mistRuntimeStopped) {
            return;
        }
        await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadItems4SpriteAtlas(this.isMist2);
        if (
            this.mistRuntimeStopped ||
            !cc.isValid(this.node, true) ||
            requestVersion !== this.mistBoardRequestVersion
        ) {
            return;
        }
        await this.setBoard();
        if (!this.isMistBoardRefreshCurrent(requestVersion)) return;
        this.setBag(bagData);
        this.scheduleOnce(() => {
            if (!this.isMistBoardRefreshCurrent(requestVersion)) return;
            try {
                this.showMistBoard();
            } catch (error) {
                console.error('[GameMistCreate] board display failed', error);
                this.onMistBoardSnapshotFailed(requestVersion, {
                    'msgId': NetRequestCode.fogboardinfo,
                    'msg': '迷雾棋盘显示异常，正在刷新',
                });
            }
        }, 0);
        if (data['entered'] === 1) {
            this.emitUI(UIControllerName.UIController_UIMistRule);
        }
    }

    private refreshBoardFromServer(): void {
        if (this.mistRuntimeStopped || !cc.isValid(this.node, true)) return;
        this.mistBoardRefreshPending = true;
        this.gameMistModel.boardRecovering = true;
        if (this.quickMergeRun) this.clearQuickMerge();
        this.touchMove?.setBoardInteractionLocked(true);
        const loading = this.getChildByUrl('loading');
        if (loading) loading.active = true;
        if (this.mistBoardRefreshing || !this.node.activeInHierarchy) return;
        if (NetManager.getInstance().getBinUrl() && !NetManager.getInstance().isBusinessReady()) {
            this.scheduleMistBoardRefreshRetry();
            return;
        }
        if (this.mistBoardRefreshRetryCallback) {
            this.unschedule(this.mistBoardRefreshRetryCallback);
            this.mistBoardRefreshRetryCallback = undefined;
        }
        this.mistBoardRefreshing = true;
        this.touchMove?.clearDragArtifactsForDelete();
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        const version = ++this.mistBoardRequestVersion;
        const pending = LegacyApiAdapter.getInstance().waitForPendingBoardRequests();
        if (pending) {
            void pending.then(() => this.requestMistEnterGame(version));
        } else {
            this.requestMistEnterGame(version);
        }
    }

    // 将 tbboard 的固定格子配置和服务端 maps 数据合并成 PieceJson 二维数组。
    async setBoard(): Promise<void> {
        const requestVersion = this.mistBoardRequestVersion;
        const board = this.buildMistBoardByFogMaps(this.gameMistModel.maps);

        if (!this.gameChangeListenerAdded) {
            this.addUIEventListener(UIEventNameM.GAMECHANGE, this.gameChange, this);
            this.gameChangeListenerAdded = true;
        }
        if (!this.touchMove) {
            this.touchMove = this.addComponent(TouchMove);
        }
        this.touchMove.init({
            gameModel: this.gameMistModel,
            gameCreateType: 'mist',
            mistDataModel: this.mistDataModel,
            mistItemDocument: this.mistItemDocument,
            mistClickHint: this.isMistClickHintBoard
                ? {
                      show: () => this.tryShowMistClickHint(),
                      hide: () => this.hideMistClickHint(),
                  }
                : undefined,
        });
        this.touchMove.setBoardInteractionLocked(
            this.gameMistModel.boardRecovering || this.mistBoardShiftInteractionLocked,
        );
        this.gameMistModel.setBoard(board);
        const completed = await this.gameCreate();
        if (this.mistRuntimeStopped || !cc.isValid(this.node, true) || requestVersion !== this.mistBoardRequestVersion)
            return;
        if (!completed) throw new Error('迷雾棋盘创建未完成');
    }

    public waitForOpenReady(): Promise<void> {
        if (this.openReady || this.mistRuntimeStopped) return Promise.resolve();
        return new Promise<void>(resolve => this.openReadyCallbacks.push(resolve));
    }

    private finishOpenWait(): void {
        const callbacks = this.openReadyCallbacks.splice(0);
        callbacks.forEach(callback => callback());
    }

    // 棋盘创建完成后隐藏 loading，真正显示 Board 节点。
    private showMistBoard() {
        if (this.mistRuntimeStopped || !cc.isValid(this.node, true)) return;
        this.mistBoardRefreshing = false;
        this.mistBoardRefreshPending = false;
        this.gameMistModel.boardRecovering = false;
        this.setMistBoardShiftInteractionLocked(this.mistBoardShiftInteractionLocked);
        const boardNode = this.getChildByUrl('Root/Board');
        if (boardNode) {
            boardNode.active = true;
        }
        const loadingNode = this.getChildByUrl('loading');
        if (loadingNode) {
            loadingNode.active = false;
        }
        this.scheduleCheckMistBoardDown();
        this.scheduleNearestMergeHint();
        this.resetMistIdleDigHintTimer();
        this.openReady = true;
        this.finishOpenWait();
    }

    private scheduleNearestMergeHint(delay = MergeHintDelay.BoardChange) {
        this.touchMove?.scheduleNearestMergeHint(delay);
    }

    private bindMistIdleOperationListener() {
        this.node.on(cc.Node.EventType.TOUCH_START, this.onMistUserOperation, this, true);
        this.node.on(cc.Node.EventType.TOUCH_MOVE, this.onMistUserOperation, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onMistUserOperation, this, true);
        this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onMistUserOperation, this, true);
    }

    private unbindMistIdleOperationListener() {
        if (!this.node || !cc.isValid(this.node)) {
            return;
        }
        this.node.off(cc.Node.EventType.TOUCH_START, this.onMistUserOperation, this, true);
        this.node.off(cc.Node.EventType.TOUCH_MOVE, this.onMistUserOperation, this, true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onMistUserOperation, this, true);
        this.node.off(cc.Node.EventType.TOUCH_CANCEL, this.onMistUserOperation, this, true);
    }

    private get isMistClickHintBoard(): boolean {
        return UIManager.Instance.GetUIView(this.isMist2 ? UIName.UIGameMist2 : UIName.UIGameMist) === this.node;
    }

    private onMistUserOperation(event: cc.Event.EventTouch) {
        this.resetMistIdleDigHintTimer();
        if (event.type === cc.Node.EventType.TOUCH_MOVE || !this.isMistClickHintBoard) return;
        // 包括未落在棋子上的触摸，松手或取消后再开始完整的空闲计时。
        if (event.type === cc.Node.EventType.TOUCH_START) {
            this.touchMove?.clearIdleHint();
        } else {
            this.scheduleNearestMergeHint();
        }
    }

    private resetMistIdleDigHintTimer() {
        if (this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }
        this.lastMistOperationTime = Date.now();
        this.unschedule(this.playMistIdleDigHint);
        this.scheduleOnce(this.playMistIdleDigHint, this.mistIdleDigHintDelay);
    }

    private scheduleNextMistIdleDigHint(delay = this.mistIdleDigHintDelay) {
        if (this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }
        this.unschedule(this.playMistIdleDigHint);
        this.scheduleOnce(this.playMistIdleDigHint, Math.max(0, delay));
    }

    private playMistIdleDigHint() {
        if (this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }
        const idleTime = (Date.now() - this.lastMistOperationTime) / 1000;
        if (idleTime < this.mistIdleDigHintDelay) {
            this.scheduleNextMistIdleDigHint(this.mistIdleDigHintDelay - idleTime);
            return;
        }
        if (!this.quickMergeRun) this.playMistDigHintEffects();
        this.scheduleNextMistIdleDigHint();
    }

    private playMistDigHintEffects() {
        const board = this.gameMistModel.getBoard();
        if (!board.length || this.gameMistModel.playerManager.getItemNum(Items.Shovel) <= 0) {
            return;
        }
        if (this.touchMove?.hasPendingBoardTransition()) {
            return;
        }

        board.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (!this.canCallMistFogboarddig(cell)) {
                    return;
                }
                GameBoardEffect.playMistDigHintEffect(this, this.getBoardTopCellNode(y, x));
            });
        });
    }

    private isMistDigHalfMaskGeneratorCell(cell?: { item: number; num: number }) {
        if (!cell || !this.isMistHalfMaskGenerator(cell.item)) {
            return false;
        }
        const maxNum = this.getFogGeneratorTtlAmount(cell.item);
        return maxNum > 0 && Number(cell.num || 0) <= maxNum;
    }

    private canCallMistFogboarddig(cell?: PieceJson) {
        return (
            !!cell &&
            Number(cell.gitemid || 0) > 0 &&
            Number(cell.num || 0) > 0 &&
            Number(cell.shade || 0) !== 1 &&
            (Number(cell.mask || 0) === 2 || this.isMistDigHalfMaskGeneratorCell(cell))
        );
    }

    // 操作失败后统一补查棋盘；查询本身失败则延后重试，不重发原操作。
    _httpFailed(response: ErrorResponse) {
        ErrorMessage.reportBoardError(response, { scene: 'UIGameMist' });
        console.error('stageOp failed=', response);
        this.gameMistModel.overOder = 0;
        this.gameMistModel.pendingSellShowRevoke = false;
        if (response['msgId'] === NetRequestCode.fogboardinfo) {
            this.scheduleMistBoardRefreshRetry();
        } else {
            this.refreshBoardFromServer();
        }
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
    }

    // 正式 top 格子始终保留在固定行列，拖拽只移动影子节点。
    private getBoardTopCellNode(y: number, x: number) {
        const topRoot = this.getChildByUrl('Root/Board/top');
        const group = GameBoardCellFactory.getRowGroup(topRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    public _getBoardTopCellChild(y: number, x: number, childName: string) {
        const topNode = this.getBoardTopCellNode(y, x);
        if (this.isPieceItemStateNode(childName)) {
            return this.getPieceStateNodeFromNodes(this.getBoardItemIconNode(y, x), topNode, childName);
        }
        return topNode?.getChildByName(childName) || undefined;
    }

    private getBoardItemCellNode(y: number, x: number) {
        const itemRoot = this.getChildByUrl('Root/Board/items');
        const group = GameBoardCellFactory.getRowGroup(itemRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getBoardItemIconNode(y: number, x: number) {
        return this.getBoardItemCellNode(y, x)?.children.find(
            v => v.name.includes('itemC') || v.name.includes('ItemC'),
        );
    }

    private getTopItemIconNode(topNode: cc.Node | undefined) {
        return topNode?.getChildByName('itemIcon') || undefined;
    }

    private refreshMistEatState(topNode: cc.Node | undefined, itemId: number, num: number) {
        const eatNode = this.getTopItemIconNode(topNode)?.getChildByName('eat');
        if (!eatNode || !cc.isValid(eatNode)) {
            return;
        }

        const cate = Number(this.gameMistModel.TbItem.get(Number(itemId || 0))?.cate || 0);
        const visible = cate === ItemCate.eatChess || (cate === ItemCate.eatGen && Number(num) === 0);
        const wasVisible = eatNode.active;
        eatNode.active = visible;
        const tipNode = eatNode.getChildByName('tip');
        if (tipNode && (!visible || !wasVisible)) {
            cc.Tween.stopAllByTarget(tipNode);
            tipNode.active = false;
        }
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

    private hidePiecePowerStateNodes(itemNode?: cc.Node, topNode?: cc.Node) {
        [1, 2, 4, 8].forEach(speed => {
            const node = this.getPieceStateNodeFromNodes(itemNode, topNode, `power${speed}`);
            if (node && cc.isValid(node)) {
                node.active = false;
            }
        });
    }

    private scheduleSandSuccessBoardEffects(center: { x: number; y: number }) {
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            SoundManager.Instance.PlaySound(SoundID.sandUse);
            GameBoardEffect.playSandSuccessBoardEffects(this, {
                center,
                board: this.gameMistModel.getBoard(),
                getTopNode: (y: number, x: number) => this.getBoardTopCellNode(y, x),
                getItemNode: (y: number, x: number) => this.getBoardItemIconNode(y, x),
            });
        }, 0);
    }

    private setRandomMistMaskVisible(topNode: cc.Node | undefined, visible: boolean) {
        const maskNode = topNode?.getChildByName('maskMist');
        const maskNode2 = topNode?.getChildByName('maskMist2');
        const nodes: cc.Node[] = [];
        if (maskNode) {
            nodes.push(maskNode);
        }
        if (maskNode2) {
            nodes.push(maskNode2);
        }
        if (nodes.length === 0) {
            return undefined;
        }

        nodes.forEach(node => this.syncMistFullMask(node));
        if (!visible) {
            nodes.forEach(node => (node.active = false));
            return undefined;
        }

        const selectedNode = nodes.find(node => node.active) || nodes[Math.floor(Math.random() * nodes.length)];
        nodes.forEach(node => (node.active = node === selectedNode));
        return selectedNode;
    }

    private isMistHalfMaskGenerator(itemId: number) {
        const tbItem = this.gameMistModel.TbItem.get(itemId);
        if (tbItem?.cate !== ItemCate.Generator) {
            return false;
        }
        return this.gameMistModel.TbGeneratorData.get(itemId)?.type === 12;
    }

    private isMistHalfMaskGeneratorFull(cell: { item: number; num: number }) {
        if (!this.isMistHalfMaskGenerator(cell.item)) {
            return false;
        }
        const maxNum = this.getFogGeneratorTtlAmount(cell.item);
        return maxNum > 0 && Number(cell.num || 0) === maxNum;
    }

    private isMistHalfMaskGeneratorDamaged(cell: { item: number; num: number }) {
        if (!this.isMistHalfMaskGenerator(cell.item)) {
            return false;
        }
        const maxNum = this.getFogGeneratorTtlAmount(cell.item);
        return maxNum > 0 && Number(cell.num || 0) < maxNum;
    }

    private getMistDisplayMask(cell: { item: number; mask: number; num: number }) {
        return this.isMistHalfMaskGeneratorDamaged(cell) ? 2 : Number(cell.mask || 0);
    }

    private getMistBottomMaskNode(bottomNode: cc.Node | undefined) {
        return bottomNode?.getChildByName('bottomMask');
    }

    private getMistBottomGeneratorMaskNode(bottomNode: cc.Node | undefined) {
        return bottomNode?.getChildByName('bottomMaskx') || bottomNode?.getChildByName('bottomMask');
    }

    private setMistMaskHalfVisible(topNode: cc.Node | undefined, visible: boolean) {
        const maskHalfNode = topNode?.getChildByName('maskHalfMIst');
        if (!maskHalfNode) {
            return;
        }
        this.syncMistFullMask(maskHalfNode);
        maskHalfNode.active = visible;
    }

    private bindMistHalfMaskGeneratorTouch(maskHalfGenNode: cc.Node, itemNode: cc.Node | undefined) {
        if (!itemNode) {
            return;
        }
        maskHalfGenNode.on(
            cc.Node.EventType.TOUCH_START,
            () => {
                if (cc.isValid(itemNode)) {
                    this.touchMove.onTouchStart({ currentTarget: itemNode });
                }
            },
            this,
        );
        maskHalfGenNode.on(cc.Node.EventType.TOUCH_MOVE, this.touchMove.onTouchMove, this.touchMove);
        maskHalfGenNode.on(cc.Node.EventType.TOUCH_END, this.touchMove.onTouchEnd, this.touchMove);
        maskHalfGenNode.on(cc.Node.EventType.TOUCH_CANCEL, this.touchMove.onTouchEnd, this.touchMove);
    }

    private setMistHalfMaskGeneratorVisible(options: MistHalfMaskGeneratorVisibleOptions) {
        const { topNode, bottomNode, cell, itemNode } = options;
        const maskHalfGenNode = topNode?.getChildByName('maskHalfMistGen');
        if (maskHalfGenNode) {
            this.syncMistFullMask(maskHalfGenNode);
            maskHalfGenNode.targetOff(this);
            maskHalfGenNode.targetOff(this.touchMove);
            const visible = Number(cell.shade || 0) !== 1 && this.isMistHalfMaskGeneratorFull(cell);
            maskHalfGenNode.active = visible;
            if (visible) {
                this.bindMistHalfMaskGeneratorTouch(maskHalfGenNode, itemNode);
                const maskHalfNode = topNode?.getChildByName('maskHalfMIst');
                if (maskHalfNode) {
                    maskHalfNode.active = false;
                }
            }
        }

        const bottomMaskxNode = bottomNode?.getChildByName('bottomMaskx');
        if (bottomMaskxNode) {
            this.syncMistFullMask(bottomMaskxNode, true);
            bottomMaskxNode.active = Number(cell.shade || 0) !== 1 && this.isMistHalfMaskGeneratorFull(cell);
            if (bottomMaskxNode.active) {
                bottomMaskxNode.opacity = 255;
            }
            return;
        }

        const bottomMaskNode = this.getMistBottomGeneratorMaskNode(bottomNode);
        if (bottomMaskNode && Number(cell.shade || 0) !== 1 && this.isMistHalfMaskGeneratorFull(cell)) {
            this.syncMistFullMask(bottomMaskNode, true);
            bottomMaskNode.active = true;
            bottomMaskNode.opacity = 255;
        }
    }

    // 正式 bottom 格子始终保留在固定行列，拖拽只调整显示状态。
    private getBoardBottomCellNode(y: number, x: number) {
        const bottomRoot = this.getChildByUrl('Root/Board/bottom');
        const group = GameBoardCellFactory.getRowGroup(bottomRoot, y);
        return GameBoardCellFactory.getPieceCell(group, x);
    }

    private getFogGeneratorTtlAmount(itemId: number) {
        const ttlAmount = this.gameMistModel.TbGeneratorData.get(itemId)?.ttl_amount;
        if (Array.isArray(ttlAmount)) {
            return Number(ttlAmount[0] || 0);
        }
        return Number(ttlAmount || 0);
    }

    private shouldShowMistMaxNode(itemId: number) {
        const tbItem = this.gameMistModel.TbItem.get(itemId);
        const fogGenerator = this.gameMistModel.TbGeneratorData.get(itemId);
        return !!(itemId && tbItem && !tbItem.update && fogGenerator?.type !== 10 && fogGenerator?.type !== 1);
    }

    private getFogMapBoardGuid(item: mapData) {
        return Number(item['guid'] || item['board_id'] || 0);
    }

    private isDeletedFogMap(item: mapData) {
        return (
            Number(item['gitemid'] || 0) > 0 &&
            item['guid'] !== undefined &&
            item['guid'] !== null &&
            Number(item['guid']) === 0
        );
    }

    private normalizeFogMaps(fogMaps: unknown) {
        return this.gameMistModel.normalizeMapDataPatchList(fogMaps);
    }

    private getActiveFogMaps(fogMaps: unknown) {
        return this.normalizeFogMaps(fogMaps).filter(item => !this.isDeletedFogMap(item));
    }

    private hideMistUnusedCellState(topNode?: cc.Node, clearItemState = false, itemNode?: cc.Node) {
        if ((!topNode || !cc.isValid(topNode)) && (!itemNode || !cc.isValid(itemNode))) {
            return;
        }
        const stateNames = ['bubble', 'ice', 'time', 'timeIce', 'openBefore', 'openOf'];
        if (clearItemState) {
            stateNames.push('max', 'taskOK');
        }
        stateNames.forEach(name => {
            const node = this.getPieceStateNodeFromNodes(itemNode, topNode, name);
            if (node) {
                node.active = false;
            }
        });

        this.hidePiecePowerStateNodes(itemNode, topNode);

        if (clearItemState) {
            if (topNode) {
                GameBoardEffect.clearDynamicTopEffects(topNode);
            }
        }
    }

    private syncMistFullMask(maskNode: cc.Node | undefined, alignFromBottomLayer = false) {
        if (!maskNode) {
            return;
        }
        maskNode.width = PieceWidth;
        maskNode.height = PieceHigh;
        maskNode.x = 0;
        if (!alignFromBottomLayer) {
            maskNode.y = 0;
            return;
        }

        const bottomRoot = this.getChildByUrl('Root/Board/bottom');
        const topRoot = this.getChildByUrl('Root/Board/top');
        maskNode.y = bottomRoot && topRoot ? topRoot.y - bottomRoot.y : 0;
    }

    private refreshMistMask(options: RefreshMistMaskOptions) {
        const { bottomMask, maskNum, cell, shadeMask, forceShowProgress = false } = options;
        this.syncMistFullMask(shadeMask);

        const isMaskCell = cell.mask === 2;
        if (bottomMask) {
            this.syncMistFullMask(bottomMask, true);
            bottomMask.active = isMaskCell;
        }

        const maxNum = this.getFogGeneratorTtlAmount(cell.item);
        const generatorType = this.gameMistModel.TbGeneratorData.get(cell.item)?.type;
        const showProgress =
            generatorType !== 1 && (forceShowProgress || (isMaskCell && maxNum > 0 && Number(cell.num || 0) < maxNum));
        if (!maskNum) {
            return;
        }
        maskNum.active = showProgress;

        const progressOff = maskNum.getChildByName('stgh_jdt_off');
        const progressOn = maskNum.getChildByName('stgh_jdt_on');
        const line2 = maskNum.getChildByName('stgh_jdt_line2');
        const line3 = maskNum.getChildByName('stgh_jdt_line3');

        if (progressOff) {
            progressOff.active = showProgress;
        }
        if (progressOn) {
            progressOn.active = showProgress;
            const progressSprite = progressOn.getComponent(cc.Sprite);
            if (progressSprite) {
                progressSprite.fillRange =
                    maxNum > 0 ? Math.max(0, Math.min(Number(cell.num || 0) / maxNum, 1)) : forceShowProgress ? 1 : 0;
            }
        }
        if (line2) {
            line2.active = showProgress && maxNum === 2;
        }
        if (line3) {
            line3.active = showProgress && maxNum === 3;
        }
    }

    private getItemSpriteFrame(item?: TBItem): cc.SpriteFrame | undefined {
        if (!item || !item.res) {
            return undefined;
        }
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            `${item.res}`,
            this.mistItemDocument ?? item.document,
        );
    }

    private getMistSeriesLowestLevelSpriteFrame(itemId: number): cc.SpriteFrame | undefined {
        const selectedItem = this.gameMistModel.TbItem.get(Number(itemId || 0));
        if (!selectedItem) {
            return undefined;
        }

        let lowestLevelItem = selectedItem;
        this.gameMistModel.TbItem.forEach(item => {
            if (Number(item.series || 0) !== Number(selectedItem.series || 0)) {
                return;
            }
            const itemLevel = Number(item.level || 0);
            const lowestLevel = Number(lowestLevelItem.level || 0);
            if (
                itemLevel < lowestLevel ||
                (itemLevel === lowestLevel && Number(item.id || 0) < Number(lowestLevelItem.id || 0))
            ) {
                lowestLevelItem = item;
            }
        });
        return this.getItemSpriteFrame(lowestLevelItem);
    }

    private createMistPointFlyIconCopyNode(spriteFrame?: cc.SpriteFrame) {
        if (!spriteFrame) {
            return undefined;
        }

        const copyNode = new cc.Node('mistPointFlyIcon');
        const sprite = copyNode.addComponent(cc.Sprite);
        sprite.spriteFrame = spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        copyNode.setContentSize(67, 75);
        copyNode.active = true;
        copyNode.opacity = 255;
        copyNode.setScale(1, 1);
        return copyNode;
    }

    private createMistFogBagFlyIconCopyNode(itemId: number) {
        const spriteFrame = this.getItemSpriteFrame(this.gameMistModel.TbItem.get(itemId));
        if (!spriteFrame) {
            return undefined;
        }

        const copyNode = new cc.Node(`mistFogBagFly_${itemId}`);
        const sprite = copyNode.addComponent(cc.Sprite);
        sprite.spriteFrame = spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        copyNode.setContentSize(itemW, itemH);
        copyNode.active = true;
        copyNode.opacity = 255;
        copyNode.setScale(1, 1);
        return copyNode;
    }

    private createMistCollectionUnlockIcon(itemId: number) {
        const spriteFrame = this.getItemSpriteFrame(this.gameMistModel.TbItem.get(itemId));
        if (!spriteFrame) {
            return undefined;
        }

        const cloneNode = new cc.Node(`mistCollectionUnlock_${itemId}`);
        const sprite = cloneNode.addComponent(cc.Sprite);
        sprite.spriteFrame = spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        cloneNode.setContentSize(itemW, itemH);
        cloneNode.active = true;
        cloneNode.opacity = 255;
        cloneNode.angle = 0;
        cloneNode.setScale(1, 1);
        cloneNode.zIndex = LayerZIndex.Max;
        return cloneNode;
    }

    private handleMistCollectionProducedItems(items: MistCollectionProducedItem[]) {
        if (!this.getChildByUrl('btnCollection')) {
            return;
        }
        const producedItems = items.filter(
            item => item.itemId > 0 && item.x >= 0 && item.y >= 0 && item.mask === 0 && item.shade === 0,
        );
        if (producedItems.length <= 0 || this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }
        if (!this.mistDataModel.isCollectionItemStateReady()) {
            this.pendingMistCollectionItems.push(...producedItems);
            return;
        }

        producedItems.forEach(item => this.playMistCollectionUnlock(item));
    }

    private handleMistCollectionFogMaps(fogMaps: mapData[]) {
        const producedItems = fogMaps
            .filter(item => Number(item['id'] || 0) > 0 && Number(item['mask']) === 0 && Number(item['shade']) === 0)
            .map(item => {
                const pos = this.getBoardPosByFogMap(item);
                if (!pos) {
                    return undefined;
                }
                return {
                    itemId: Number(item['id']),
                    x: pos.x,
                    y: pos.y,
                    mask: Number(item['mask']),
                    shade: Number(item['shade']),
                };
            })
            .filter((item: MistCollectionProducedItem | undefined): item is MistCollectionProducedItem => !!item);
        this.handleMistCollectionProducedItems(producedItems);
    }

    private flushPendingMistCollectionUnlocks() {
        if (
            this.flushingPendingMistCollectionItems ||
            !this.mistDataModel.isCollectionItemStateReady() ||
            this.pendingMistCollectionItems.length <= 0
        ) {
            return;
        }

        this.flushingPendingMistCollectionItems = true;
        const pendingItems = this.pendingMistCollectionItems.splice(0);
        pendingItems.forEach(item => this.playMistCollectionUnlock(item));
        this.flushingPendingMistCollectionItems = false;
    }

    private playMistCollectionUnlock(item: MistCollectionProducedItem) {
        if (item.mask !== 0 || item.shade !== 0 || !this.mistDataModel.isUnownedCollectionItem(item.itemId)) {
            return;
        }

        if (GameBoardEffect.isEffectDisabled()) {
            if (this.mistDataModel.consumeUnownedCollectionItem(item.itemId)) {
                this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
                this.mistDataModel.netFoghandbookInfo();
            }
            return;
        }

        const sourceNode = this.getBoardItemCellNode(item.y, item.x);
        const collectionButton = this.getChildByUrl('btnCollection');
        const cloneNode = this.createMistCollectionUnlockIcon(item.itemId);
        if (
            !sourceNode ||
            !cc.isValid(sourceNode) ||
            !collectionButton ||
            !cc.isValid(collectionButton) ||
            !cloneNode
        ) {
            return;
        }

        const sourceWorldPos = sourceNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetWorldPos = collectionButton.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetPos = this.node.convertToNodeSpaceAR(targetWorldPos);
        this.node.addChild(cloneNode);
        cloneNode.setPosition(this.node.convertToNodeSpaceAR(sourceWorldPos));
        if (!this.mistDataModel.consumeUnownedCollectionItem(item.itemId)) {
            cloneNode.destroy();
            return;
        }
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
        this.mistDataModel.netFoghandbookInfo();

        const shakeTween = cc
            .tween()
            .to(0.08, { angle: -10 })
            .to(0.08, { angle: 10 })
            .to(0.08, { angle: -10 })
            .to(0.08, { angle: 10 })
            .to(0.08, { angle: 0 });
        const scaleTween = cc.tween().to(0.2, { scaleX: 1.2, scaleY: 1.2 }).to(0.2, { scaleX: 1, scaleY: 1 });
        cc.tween(cloneNode)
            .parallel(shakeTween, scaleTween)
            .to(0.45, { x: targetPos.x, y: targetPos.y }, { easing: 'sineInOut' })
            .call(() => {
                if (cc.isValid(cloneNode)) {
                    cloneNode.destroy();
                }
                this.playMistCollectionButtonPulse(collectionButton);
                this.playMistSound(SoundID.cardReveal);
            })
            .start();
    }

    private playMistCollectionButtonPulse(collectionButton: cc.Node) {
        if (!cc.isValid(collectionButton)) {
            return;
        }
        const baseScale = this.collectionButtonBaseScale;
        cc.Tween.stopAllByTarget(collectionButton);
        collectionButton.setScale(baseScale, baseScale);
        if (GameBoardEffect.isEffectDisabled()) {
            return;
        }
        cc.tween(collectionButton)
            .to(0.15, { scaleX: baseScale * 1.4, scaleY: baseScale * 1.4 })
            .to(0.18, { scaleX: baseScale, scaleY: baseScale })
            .start();
    }

    private clearMistCollectionUnlockVisuals() {
        this.node.children
            .filter(child => child.name.indexOf('mistCollectionUnlock_') === 0)
            .forEach(child => {
                cc.Tween.stopAllByTarget(child);
                child.destroy();
            });
        const collectionButton = this.getChildByUrl('btnCollection');
        if (collectionButton && cc.isValid(collectionButton)) {
            cc.Tween.stopAllByTarget(collectionButton);
            collectionButton.setScale(this.collectionButtonBaseScale, this.collectionButtonBaseScale);
        }
    }

    private getMistBoardCellWorldPosition(x: number, y: number) {
        const cellNode = this.getBoardItemCellNode(y, x);
        if (!cellNode || !cc.isValid(cellNode)) {
            return undefined;
        }
        const worldPos = cellNode.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(worldPos.x, worldPos.y);
    }

    private getMistLastBoardCellWorldPosition() {
        const board = this.gameMistModel.getBoard();
        for (let offset = 0; offset < board.length; offset++) {
            const y = this.gameMistModel.boardRowsReversed ? offset : board.length - 1 - offset;
            const row = board[y];
            for (let x = (row?.length || 0) - 1; x >= 0; x--) {
                const worldPos = this.getMistBoardCellWorldPosition(x, y);
                if (worldPos) {
                    return worldPos;
                }
            }
        }
        return undefined;
    }

    private collectMistBoardDownFogBagSourceWorldPositions(itemIds: number[], rowCount: number) {
        const board = this.gameMistModel.getBoard();
        const count = Math.min(board.length, Math.max(0, rowCount));
        const startY = this.gameMistModel.boardRowsReversed ? 0 : board.length - count;
        const candidates: { itemId: number; worldPos: cc.Vec2 }[] = [];
        for (let y = startY; y < startY + count; y++) {
            const row = board[y];
            for (let x = 0; x < (row?.length || 0); x++) {
                const itemId = Number(row[x]?.item || 0);
                const worldPos = itemId > 0 ? this.getMistBoardCellWorldPosition(x, y) : undefined;
                if (itemId > 0 && worldPos) {
                    candidates.push({ itemId, worldPos });
                }
            }
        }

        return itemIds.map(itemId => {
            const candidateIndex = candidates.findIndex(candidate => candidate.itemId === itemId);
            if (candidateIndex < 0) {
                return undefined;
            }
            const candidate = candidates.splice(candidateIndex, 1)[0];
            return cc.v2(candidate.worldPos.x, candidate.worldPos.y);
        });
    }

    private createMistFogBagFlySourceNode(worldPos: cc.Vec2) {
        const sourceNode = new cc.Node('mistFogBagFlySource');
        this.node.addChild(sourceNode);
        sourceNode.setPosition(this.node.convertToNodeSpaceAR(worldPos));
        sourceNode.setContentSize(1, 1);
        sourceNode.active = true;
        sourceNode.opacity = 0;
        return sourceNode;
    }

    private playMistFogBagFly(data: MistFogBagFlyRequest) {
        if (typeof data?.bagNum === 'number' && typeof data?.bagId === 'number') {
            this.setBag({ bagNum: data.bagNum, bagId: data.bagId });
        } else {
            this.setBag();
        }
        const itemIds = (Array.isArray(data?.itemIds) ? data.itemIds : []).map(Number).filter(itemId => itemId > 0);
        if (itemIds.length <= 0 || this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }

        const bagNode = this.getChildByUrl('Bag');
        const sourceWorldPositions = Array.isArray(data.sourceWorldPositions) ? data.sourceWorldPositions : [];
        const sourceWorldPos = data.useLastBoardCell
            ? this.getMistLastBoardCellWorldPosition()
            : data.sourceX !== undefined && data.sourceY !== undefined
              ? this.getMistBoardCellWorldPosition(data.sourceX, data.sourceY)
              : undefined;
        const firstItemSourceWorldPos = sourceWorldPositions.find(
            position => !!position && isFinite(position.x) && isFinite(position.y),
        );
        const fallbackSourceWorldPos =
            sourceWorldPos || firstItemSourceWorldPos || this.getMistLastBoardCellWorldPosition();
        if (!bagNode || !cc.isValid(bagNode) || !fallbackSourceWorldPos) {
            return;
        }

        const sourceNode = this.createMistFogBagFlySourceNode(fallbackSourceWorldPos);
        const sourceNodes: cc.Node[] = [sourceNode];
        const copyNodes: cc.Node[] = [];
        let bagArriveSoundPlayed = false;
        const effects = itemIds.reduce(
            (result, itemId, index) => {
                const copyNode = this.createMistFogBagFlyIconCopyNode(itemId);
                if (!copyNode) {
                    return result;
                }
                const itemSourceWorldPos = sourceWorldPositions[index];
                const itemSourceNode = itemSourceWorldPos
                    ? this.createMistFogBagFlySourceNode(itemSourceWorldPos)
                    : sourceNode;
                if (itemSourceNode !== sourceNode) {
                    sourceNodes.push(itemSourceNode);
                }
                copyNodes.push(copyNode);
                result.push({
                    destNode: bagNode,
                    sourceNode: itemSourceNode,
                    copyNode,
                    num: 1,
                    onArrived: () => {
                        if (
                            !this.canPlayMistSound() ||
                            !cc.isValid(sourceNode, true) ||
                            !cc.isValid(bagNode, true) ||
                            !bagNode.activeInHierarchy
                        ) {
                            return;
                        }
                        this.playMistRewardArriveMergeEffect(bagNode);
                        if (!bagArriveSoundPlayed) {
                            bagArriveSoundPlayed = true;
                            this.playMistSound(SoundID.shouqian);
                        }
                    },
                });
                return result;
            },
            [] as { destNode: cc.Node; sourceNode: cc.Node; copyNode: cc.Node; num: number; onArrived: () => void }[],
        );
        const clearTempNodes = () => {
            copyNodes.forEach(node => {
                if (cc.isValid(node)) {
                    node.destroy();
                }
            });
            sourceNodes.forEach(node => {
                if (cc.isValid(node)) {
                    node.destroy();
                }
            });
        };
        if (effects.length <= 0) {
            clearTempNodes();
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            effects,
            sequential: true,
            sequentialInterval: this.mistFogBagFlySequentialInterval,
            onFinished: clearTempNodes,
        });
    }

    private getMistBubbleProp(itemId: number): TBItem | undefined {
        const item = this.gameMistModel.TbItem.get(itemId);
        return item?.cate === ItemCate.BubbleProp ? item : undefined;
    }

    private refreshMistSpecialPieceEffect(topNode: cc.Node | undefined, itemId: number) {
        GameBoardEffect.setMistSpecialPieceEffectActive(topNode, itemId > 0 && !!this.getMistBubbleProp(itemId));
    }

    private shouldShowMistGeneratorEffect(cell: { item: number; num: number; mask: number }) {
        const generator = this.gameMistModel.TbGeneratorData.get(Number(cell.item || 0));
        if (!generator || generator.chess1.length === 0 || Number(cell.num || 0) <= 0 || Number(cell.mask || 0) !== 0) {
            return false;
        }
        const generatorType = Number(generator.type || 0);
        return generatorType !== 0 && generatorType !== 1 && generatorType !== 9;
    }

    private refreshMistGeneratorEffect(
        topNode: cc.Node | undefined,
        cell: { item: number; num: number; mask: number },
    ) {
        GameBoardEffect.setGeneratorTopEffectActive(topNode, this.shouldShowMistGeneratorEffect(cell));
    }

    private onGameEffectModeChanged(data?: {
        mode?: number;
        disabled?: boolean;
        prefabDisabled?: boolean;
        clearEffectResources?: boolean;
    }) {
        const mode = data?.mode ?? this.gameMistModel.playerManager.gettexiao();
        const disabled = data?.disabled ?? mode === 2;
        const prefabDisabled = data?.prefabDisabled ?? mode !== 0;
        GameBoardEffect.setEffectMode(mode, data?.clearEffectResources ?? true);
        const topEffectRoot = this.getChildByUrl('Root/Board/topEffect');
        if (prefabDisabled && topEffectRoot && cc.isValid(topEffectRoot)) {
            topEffectRoot.active = false;
        }
        if (disabled) {
            this.touchMove?.stopVisualEffects();
            this.clearMistCollectionUnlockVisuals();
            return;
        }

        if (prefabDisabled) {
            return;
        }

        if (topEffectRoot && cc.isValid(topEffectRoot)) {
            topEffectRoot.active = true;
        }
        void GameBoardEffect.restoreTopEffectCells(topEffectRoot).then(restored => {
            if (!restored || GameBoardEffect.isPrefabEffectDisabled() || !cc.isValid(this.node)) {
                return;
            }
            this.gameMistModel.getBoard().forEach((row, y) => {
                row?.forEach((cell, x) => {
                    const topNode = this.getBoardTopCellNode(y, x);
                    this.refreshMistSpecialPieceEffect(topNode, Number(cell?.item || 0));
                    this.refreshMistGeneratorEffect(topNode, cell);
                });
            });
        });
    }

    // 返回拷贝，避免外部直接改到内部缓存。
    public getMistShiftOutRows() {
        return this.mistBoardShift.getShiftOutRows();
    }

    public clearMistShiftOutRows() {
        this.mistBoardShift.clearShiftOutRows();
    }

    public moveMistBoardDown(options: MoveMistBoardDownOptions) {
        const { rowCount, insertRows, animDuration = 0.25, onFinished, finalBoard } = options;
        return this.mistBoardShift.moveBoardDown({ rowCount, insertRows, animDuration, onFinished, finalBoard });
    }

    // 迷雾推进核心：顶部插入新行，旧棋盘整体下压，底部被挤出的行缓存到 mistShiftOutRows。
    public shiftMistBoardDown(options: ShiftMistBoardDownOptions) {
        const { rowCount, insertRows, animDuration = 0.25, onFinished } = options;
        return this.mistBoardShift.shiftBoardDown({ rowCount, insertRows, animDuration, onFinished });
    }

    private getMistBoardTopWorldPos() {
        const topRoot = this.getChildByUrl('Root/Board/top');
        const reversed = this.gameMistModel.boardRowsReversed;
        const firstRow = GameBoardCellFactory.getRowGroup(
            topRoot,
            reversed ? this.gameMistModel.getBoard().length - 1 : 0,
        );
        if (firstRow && cc.isValid(firstRow)) {
            let minX = Number.POSITIVE_INFINITY;
            let maxX = Number.NEGATIVE_INFINITY;
            let edgeY = reversed ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
            firstRow.children.forEach(cell => {
                if (!cell || !cc.isValid(cell)) {
                    return;
                }
                const rect = cell.getBoundingBoxToWorld();
                minX = Math.min(minX, rect.x);
                maxX = Math.max(maxX, rect.x + rect.width);
                edgeY = reversed ? Math.min(edgeY, rect.y) : Math.max(edgeY, rect.y + rect.height);
            });
            if (isFinite(minX) && isFinite(maxX) && isFinite(edgeY)) {
                return cc.v2((minX + maxX) / 2, edgeY);
            }
        }

        const boardNode = this.getChildByUrl('Root/Board');
        if (!boardNode || !cc.isValid(boardNode)) {
            return undefined;
        }
        const rect = boardNode.getBoundingBoxToWorld();
        return cc.v2(rect.x + rect.width / 2, reversed ? rect.y : rect.y + rect.height);
    }

    private playMistBoardShiftSmokeEffect() {
        const effectRoot = this.getChildByUrl('effect');
        const topWorldPos = this.getMistBoardTopWorldPos();
        if (!effectRoot || !cc.isValid(effectRoot) || !topWorldPos) {
            return;
        }
        const localPos = effectRoot.convertToNodeSpaceAR(topWorldPos);
        localPos.y += this.gameMistModel.boardRowsReversed ? 10 : -10;
        GameBoardEffect.playMistBoardShiftSmokeEffect({
            owner: this,
            effectRoot,
            localPos,
            reverseY: this.gameMistModel.boardRowsReversed,
        });
        this.playMistSound(SoundID.goHouse);
    }

    private isMistPointTierChanged(oldPoint: number, newPoint: number) {
        if (newPoint <= oldPoint) {
            return false;
        }
        let changed = false;
        this.gameMistModel.jsonService.getTbFogReward().forEach(reward => {
            const tierPoint = Number(reward?.ttl_point || reward?.point || 0);
            if (tierPoint > 0 && oldPoint < tierPoint && newPoint >= tierPoint) {
                changed = true;
            }
        });
        return changed;
    }

    private playMistPointTierEffect(onFinished?: () => void) {
        const effectRoot = this.getChildByUrl('effect');
        const maskNode = effectRoot?.getChildByName('mask');
        if (maskNode && cc.isValid(maskNode)) {
            maskNode.active = true;
        }
        GameBoardEffect.playMistPointTierEffect(this, effectRoot, {
            canPlay: () => this.canPlayMistSound(),
            onStarted: () => this.playMistSound(SoundID.coinRaceBoxShort),
            onFinished: () => {
                if (maskNode && cc.isValid(maskNode)) {
                    maskNode.active = false;
                }
                if (onFinished) {
                    onFinished();
                }
            },
        });
    }

    // board 数据已经整体替换时，逐格刷新现有节点，不重新创建整盘节点。
    private refreshMistBoardCells() {
        this.gameMistModel.board.forEach((row, y) => {
            row.forEach((cell, x) => {
                this.refreshMistBoardCellView(x, y, cell);
            });
        });
    }

    // 刷新单格的棋子图、迷雾遮罩和进度状态。
    private refreshMistBoardCellView(x: number, y: number, cell: PieceJson) {
        const itemNode = this.getBoardItemCellNode(y, x);
        const childNode: cc.Node | undefined = itemNode?.children.find(
            v => v.name.includes('itemC') || v.name.includes('ItemC'),
        );
        const topNode = this.getBoardTopCellNode(y, x);
        const topItemIcon = this.getTopItemIconNode(topNode);
        const bottomNode = this.getBoardBottomCellNode(y, x);
        if (itemNode && cc.isValid(itemNode)) {
            itemNode.opacity = 255;
        }
        if (topNode && cc.isValid(topNode)) {
            topNode.opacity = 255;
        }
        if (topItemIcon && cc.isValid(topItemIcon)) {
            cc.Tween.stopAllByTarget(topItemIcon);
            topItemIcon.active = true;
            topItemIcon.opacity = 255;
            topItemIcon.setScale(1, 1);
        }

        if (childNode) {
            cc.Tween.stopAllByTarget(childNode);
            childNode.opacity = 255;
            childNode.setScale(1, 1);
            childNode.name = `${cell.item}-${y}-${x}-0-itemC`;
            const TBitem = this.gameMistModel.TbItem.get(cell.item);
            const maxNode = this.getPieceStateNodeFromNodes(childNode, topNode, 'max');
            if (maxNode) {
                maxNode.active = this.shouldShowMistMaxNode(cell.item);
                maxNode.opacity = 255;
            }

            const sprite = childNode.getComponent(cc.Sprite);
            const spriteFrame = this.getItemSpriteFrame(TBitem);
            if (sprite && spriteFrame) {
                sprite.spriteFrame = spriteFrame;
                childNode.active = true;
            } else {
                childNode.active = false;
            }

            childNode.width = itemW;
            childNode.height = itemH;
        }

        this.hideMistUnusedCellState(topNode, cell.item === 0, childNode);
        this.refreshMistSpecialPieceEffect(topNode, cell.item);
        this.refreshMistGeneratorEffect(topNode, cell);
        this.refreshMistEatState(topNode, cell.item, cell.num);

        const displayMask = this.getMistDisplayMask(cell);
        const maskNode = this.setRandomMistMaskVisible(topNode, cell.shade === 1);
        const maskBottom = this.getMistBottomMaskNode(bottomNode);
        const maskNum = topNode?.getChildByName('maskNum');
        this.setMistMaskHalfVisible(topNode, displayMask === 1);
        // if (maskEmtyNode) {
        //     maskEmtyNode.active = cell.mask === 2;
        // }
        this.refreshMistMask({
            bottomMask: maskBottom,
            maskNum,
            cell: { ...cell, mask: displayMask },
            shadeMask: maskNode,
        });
        this.setMistHalfMaskGeneratorVisible({ topNode, bottomNode, cell, itemNode: childNode });
    }

    // 首次创建棋盘四层节点：bottom 底板、items 棋子、top 状态层、topEffect 特效层。
    private async gameCreate(): Promise<boolean> {
        const requestVersion = this.mistBoardRequestVersion;
        this.getChildByUrl('Root/Board').active = false;
        this.getChildByUrl('Root/Board/bottom').destroyAllChildren();
        this.getChildByUrl('Root/Board/items').destroyAllChildren();
        this.getChildByUrl('Root/Board/top').destroyAllChildren();
        this.getChildByUrl('Root/Board/topEffect')?.destroyAllChildren();
        this.gameMistModel.yPosArr.length = 0;
        this.gameMistModel.xPosArr.length = 0;

        this.gameMistModel.yPosArr.push(0);
        this.gameMistModel.xPosArr.push(0);
        const createTasks: Array<() => Promise<void>> = [];
        this.gameMistModel.board.forEach((v, i) => {
            const rowGroups = GameBoardCellFactory.createRowGroups(this, i);
            if (!rowGroups) return;

            this.gameMistModel.yPosArr.push((i + 1) * PieceHigh);
            v.forEach((vv: PieceJson, ii) => {
                if (i === 0) {
                    this.gameMistModel.xPosArr.push((ii + 1) * PieceWidth);
                }
                createTasks.push(async () => {
                    const itemNewNode = await GameBoardCellFactory.createPieceItemCell({
                        mist2: this.isMist2,
                        parentGroup: rowGroups.items,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (!itemNewNode || !this.isMistBoardRefreshCurrent(requestVersion)) return;
                    const clickEvent = itemNewNode.getChildByName('itemC') || itemNewNode.getChildByName('ItemC');
                    if (!clickEvent) return;
                    clickEvent.name = `${vv.item}-${i}-${ii}-0-itemC`;
                    const spriteFrame = this.getItemSpriteFrame(this.gameMistModel.TbItem.get(vv.item));
                    if (spriteFrame) {
                        clickEvent.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                    }

                    clickEvent.on(cc.Node.EventType.TOUCH_START, this.touchMove.onTouchStart, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_MOVE, this.touchMove.onTouchMove, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_END, this.touchMove.onTouchEnd, this.touchMove);
                    clickEvent.on(cc.Node.EventType.TOUCH_CANCEL, this.touchMove.onTouchEnd, this.touchMove);

                    const bottomNode = await GameBoardCellFactory.createPieceBottomCell({
                        mist2: this.isMist2,
                        parentGroup: rowGroups.bottom,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (!bottomNode || !this.isMistBoardRefreshCurrent(requestVersion)) return;
                    const displayMask = this.getMistDisplayMask(vv);
                    const bottomMask = this.getMistBottomMaskNode(bottomNode);
                    if (bottomMask) {
                        this.syncMistFullMask(bottomMask, true);
                        bottomMask.active = displayMask === 2;
                    }
                    const topNode = await GameBoardCellFactory.createMistPieceTopCell({
                        mist2: this.isMist2,
                        parentGroup: rowGroups.top,
                        index: ii,
                        syncSiblingIndex: true,
                        rowIndex: i,
                    });
                    if (!topNode || !this.isMistBoardRefreshCurrent(requestVersion)) return;
                    const topItemIcon = this.getTopItemIconNode(topNode);
                    if (topItemIcon) {
                        topItemIcon.active = true;
                        topItemIcon.opacity = 255;
                        topItemIcon.setScale(1, 1);
                    }
                    const maxNode = this.getPieceStateNodeFromNodes(clickEvent, topNode, 'max');
                    if (maxNode) {
                        maxNode.active = this.shouldShowMistMaxNode(vv.item);
                    }
                    const maskNode = this.setRandomMistMaskVisible(topNode, vv.shade === 1);
                    this.setMistMaskHalfVisible(topNode, displayMask === 1);
                    //topNode.getChildByName("maskEmty").active = vv.mask === 2;
                    this.refreshMistMask({
                        bottomMask: this.getMistBottomMaskNode(bottomNode),
                        maskNum: topNode.getChildByName('maskNum'),
                        cell: { ...vv, mask: displayMask },
                        shadeMask: maskNode,
                    });
                    this.setMistHalfMaskGeneratorVisible({ topNode, bottomNode, cell: vv, itemNode: clickEvent });

                    const effectNode = await GameBoardEffect.createTopEffectCell(rowGroups.topEffect, ii, i);
                    if (!effectNode || !this.isMistBoardRefreshCurrent(requestVersion)) return;

                    const itemNode = itemNewNode.children.find(
                        v => v['name'].includes('itemC') || v['name'].includes('ItemC'),
                    );
                    if (itemNode) {
                        itemNode.width = itemW;
                        itemNode.height = itemH;
                    }

                    this.hideMistUnusedCellState(topNode, vv.item === 0, itemNode);
                    this.refreshMistSpecialPieceEffect(topNode, vv.item);
                    this.refreshMistGeneratorEffect(topNode, vv);
                    this.refreshMistEatState(topNode, vv.item, vv.num);
                });
            });
        });
        const queue = this.getComponent(GameBoardCreateQueue) || this.addComponent(GameBoardCreateQueue);
        const completed = await queue.run(createTasks, () => this.isMistBoardRefreshCurrent(requestVersion));
        if (!completed || !this.isMistBoardRefreshCurrent(requestVersion)) return false;
        GameBoardCellFactory.normalizeBoardRows(this);
        UIUtil.refreshNodeCache(this, 'Root/Board');
        this.XYTransformation();
        this.changeTaskMap();
        return true;
    }

    private refreshMistMaskByPos(x: number, y: number, itemNode?: cc.Node) {
        const cell = this.gameMistModel.board[y]?.[x];
        if (!cell) {
            return;
        }
        const currentTopNode = this.getBoardTopCellNode(y, x);
        const currentBottomNode = this.getBoardBottomCellNode(y, x);
        const displayMask = this.getMistDisplayMask(cell);
        const maskNode = this.setRandomMistMaskVisible(currentTopNode, Number(cell.shade || 0) === 1);
        const currentItemNode =
            itemNode ||
            this.getBoardItemCellNode(y, x)?.children.find(
                v => v['name'].includes('itemC') || v['name'].includes('ItemC'),
            );
        this.setMistMaskHalfVisible(currentTopNode, displayMask === 1);
        this.refreshMistMask({
            bottomMask: this.getMistBottomMaskNode(currentBottomNode),
            maskNum: currentTopNode?.getChildByName('maskNum'),
            cell: { ...cell, mask: displayMask },
            shadeMask: maskNode,
        });
        this.setMistHalfMaskGeneratorVisible({
            topNode: currentTopNode,
            bottomNode: currentBottomNode,
            cell,
            itemNode: currentItemNode,
        });
    }

    private playMistMaskReveal(
        pos: { x: number; y: number },
        delayedRefreshKeys: Set<string>,
        onRevealed?: () => void,
    ): void {
        const { x, y } = pos;
        const maskKey = `${y}-${x}`;
        if (delayedRefreshKeys.has(maskKey)) {
            return;
        }
        const refreshVersion = this.mistMaskRefreshVersion;
        delayedRefreshKeys.add(maskKey);
        GameBoardEffect.playMistMaskDustEffect(this, this.getBoardTopCellNode(y, x));
        this.scheduleOnce(() => {
            delayedRefreshKeys.delete(maskKey);
            if (refreshVersion !== this.mistMaskRefreshVersion || this.mistRuntimeStopped) {
                return;
            }
            this.refreshMistMaskByPos(x, y);
            onRevealed?.();
        }, 0.2);
    }

    private revealMistNeighborMasks(centerX: number, centerY: number, delayedRefreshKeys = new Set<string>()) {
        const maskPosArr = [
            { x: centerX, y: centerY - 1 },
            { x: centerX - 1, y: centerY },
            { x: centerX + 1, y: centerY },
            { x: centerX, y: centerY + 1 },
        ];

        maskPosArr.forEach((pos: { x: number; y: number }) => {
            const cell = this.gameMistModel.board[pos.y]?.[pos.x];
            if (!cell || Number(cell.shade || 0) !== 1) {
                return;
            }

            cell.shade = 0;
            const mapItem = this.gameMistModel.maps.find(
                (item: mapData) =>
                    this.getFogMapBoardGuid(item) === Number(cell.guid || 0) ||
                    Number(item['gitemid'] || 0) === Number(cell.gitemid || 0),
            );
            if (mapItem) {
                mapItem['shade'] = 0;
            }
            this.playMistMaskReveal(pos, delayedRefreshKeys);
        });
    }

    // 棋盘变化统一入口：合成、生成、删除等操作最终都会在这里同步数据和刷新表现。
    public gameChange(data: {
        data: PieceJsonPos[];
        cate: number;
        auto?: boolean;
        mergeBuildTransition?: BoardBuildTransition;
        mergeBuildTransitions?: BoardBuildTransition[];
        mistCollectionFogMaps?: mapData[];
        pvpAddCount?: number;
        optimisticMove?: boolean;
        mergeRequestId?: number;
    }) {
        const optimisticMove = data.cate === PieceActionType.Move && !!data.optimisticMove;
        const delayedMistMaskRefreshKeys = new Set<string>();
        const mergeBuildTransitions =
            data.mergeBuildTransitions || (data.mergeBuildTransition ? [data.mergeBuildTransition] : []);
        data.data.forEach((element: PieceJsonPos, i: number) => {
            if (element.x < 0 || element.y < 0) {
                return;
            }
            if (!this.gameMistModel.gameChangeArr) {
                this.gameMistModel.gameChangeArr = new Map<string, PieceJsonPos>();
            }
            if (element.guid === null || element.guid === undefined) {
                this.gameMistModel.TbBoardData.forEach((v, ii) => {
                    if (v.pos === `${element.y}-${element.x}`) {
                        element.guid = ii;
                    }
                });
            }
            this.gameMistModel.gameChangeArr.set(`${element.y}-${element.x}`, element);
            // shade=1 是整格迷雾；回包揭开后保留原雾层，先播放消雾再显示最新 mask。
            const previousCell = this.gameMistModel.board[element.y][element.x];
            const revealMistMask =
                Number(previousCell.shade || 0) === 1 && element.shade !== undefined && Number(element.shade) === 0;
            this.gameMistModel.board[element.y][element.x].mask = element.mask;
            this.gameMistModel.board[element.y][element.x].item = element.item;
            this.gameMistModel.board[element.y][element.x].guid = element.guid;
            this.gameMistModel.board[element.y][element.x].gitemid = element.gitemid;
            this.gameMistModel.board[element.y][element.x].state = element.state;
            this.gameMistModel.board[element.y][element.x].end_time = element.end_time;
            this.gameMistModel.board[element.y][element.x].type = 0;
            this.gameMistModel.board[element.y][element.x].num = element.num;
            if (element.shade !== undefined) {
                this.gameMistModel.board[element.y][element.x].shade = element.shade;
            }
            if (data.cate === PieceActionType.Move) {
                this.syncMistMoveElementToMaps(element);
            }
            // 新棋子生成后，先揭开相邻格的整格迷雾；剩余遮罩由该格 mask 决定。
            if (i === 0 && data.cate === PieceActionType.Merge) {
                this.revealMistNeighborMasks(element.x, element.y, delayedMistMaskRefreshKeys);
            }
            const node = this.getBoardItemCellNode(element.y, element.x);
            if (!node) {
                return;
            }
            const childNode: cc.Node | undefined = node.children.find(
                v => v['name'].includes('itemC') || v['name'].includes('ItemC'),
            );

            const nodeBottom = this.getBoardBottomCellNode(element.y, element.x);
            if (!nodeBottom) {
                return;
            }
            const nodeTop = this.getBoardTopCellNode(element.y, element.x);
            const topItemIcon = this.getTopItemIconNode(nodeTop);
            if (topItemIcon && cc.isValid(topItemIcon)) {
                cc.Tween.stopAllByTarget(topItemIcon);
                topItemIcon.active = true;
                topItemIcon.opacity = 255;
                topItemIcon.setScale(1, 1);
            }
            this.hideMistUnusedCellState(nodeTop, element.item === 0, childNode);

            if (childNode) {
                this.touchMove.finishMergeRevealTween(childNode);
                cc.Tween.stopAllByTarget(childNode);
                childNode.setScale(1, 1);
                childNode.name = `${element.item}-${element.y}-${element.x}-0-itemC`;
                const TBitem = this.gameMistModel.TbItem.get(element.item);
                const maxNode = this.getPieceStateNodeFromNodes(childNode, nodeTop, 'max');
                if (maxNode) {
                    maxNode.active = this.shouldShowMistMaxNode(element.item);
                    maxNode.opacity = 255;
                }

                const spriteFrame = this.getItemSpriteFrame(TBitem);
                if (spriteFrame) {
                    childNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                    childNode.active = true;
                } else {
                    childNode.active = false;
                }
                childNode.width = itemW;
                childNode.height = itemH;
                this.hideMistUnusedCellState(nodeTop, element.item === 0, childNode);
            }
            this.refreshMistSpecialPieceEffect(nodeTop, element.item);
            this.refreshMistGeneratorEffect(nodeTop, element);
            this.refreshMistEatState(nodeTop, element.item, element.num);
            if (revealMistMask) {
                this.playMistMaskReveal(element, delayedMistMaskRefreshKeys);
            }
            if (!delayedMistMaskRefreshKeys.has(`${element.y}-${element.x}`)) {
                this.refreshMistMaskByPos(element.x, element.y, childNode);
            }
            // 迷雾合并产生的额外棋子统一登记为公共飞入过渡，由 TouchMove 播放飞行和落地特效。
            if (data.cate === PieceActionType.Merge && i === 0 && mergeBuildTransitions.length > 0) {
                mergeBuildTransitions.forEach((transition: BoardBuildTransition) => {
                    this.touchMove.queueBuildTransitionFromCell({
                        sourceX: transition.sourceX,
                        sourceY: transition.sourceY,
                        targetX: transition.targetX,
                        targetY: transition.targetY,
                        mergeItemId: element.item,
                        options: { skipMergeLevelEffect: true, mergeRevealRequestId: data.mergeRequestId },
                    });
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
            if (
                data.cate === PieceActionType.Create &&
                element.item !== 0 &&
                element.playCreateRevealTween !== false &&
                !element.playRevokeCreateTween &&
                childNode &&
                childNode.active &&
                !this.touchMove.hasPendingBoardTransition() &&
                !this.touchMove.hasPendingBuildTransitionAt(element.x, element.y)
            ) {
                this.touchMove.playCreateRevealTween(childNode);
            }
            if (
                data.cate === PieceActionType.Merge &&
                data.mergeRequestId === undefined &&
                i === 0 &&
                element.item !== 0 &&
                childNode &&
                !this.touchMove.hasPendingBoardTransition()
            ) {
                this.touchMove.playMergeRevealTween(childNode);
                this.touchMove.playMergeLevelEffect(element.x, element.y, element.item);
            }
            if (i === data.data.length - 1) {
                this.changeTaskMap();
            }
        });
        this.gameMistModel.setBoard(this.gameMistModel.board);

        if (data.cate === PieceActionType.Merge && data.mergeRequestId !== undefined) {
            const mergeResult = data.data.find(element => element.item !== 0) || data.data[0];
            if (mergeResult) {
                this.touchMove.completeConcurrentMergeTransition({
                    requestId: data.mergeRequestId,
                    resultX: mergeResult.x,
                    resultY: mergeResult.y,
                });
            }
        } else if (data.cate !== PieceActionType.Move || optimisticMove) {
            this.touchMove.completeBoardTransition(data.cate);
        }
        if (data.cate === PieceActionType.Merge) {
            this.handleMistCollectionFogMaps(data.mistCollectionFogMaps || []);
        }
        this.scheduleCheckMistBoardDown();
        this.scheduleNearestMergeHint();
        this.resetMistIdleDigHintTimer();
    }

    private scheduleCheckMistBoardDown() {
        if (
            this.gameMistModel.boardRecovering ||
            this.hasReachedMistBoardBottom() ||
            this.mistBoardDownCheckScheduled ||
            this.mistBoardShadeCheckRequesting
        ) {
            return;
        }
        this.mistBoardDownCheckScheduled = true;
        this.scheduleOnce(() => {
            this.mistBoardDownCheckScheduled = false;
            if (this.mistRuntimeStopped || this.gameMistModel.boardRecovering || !cc.isValid(this.node)) {
                return;
            }
            if (this.quickMergeRun || this.pendingMistDigGitemids.size > 0) {
                return;
            }
            if (this.pendingMistDigFlyTransitionKeys.size > 0) {
                return;
            }
            if (this.touchMove?.hasPendingBoardTransition()) {
                this.scheduleCheckMistBoardDown();
                return;
            }
            if (this.shouldMoveMistBoardDown()) {
                this.httpMoveMistBoardDown();
                return;
            }
        }, 0);
    }

    public canPutMistBagItem(): boolean {
        return (
            !this.mistRuntimeStopped &&
            !this.quickMergeRun &&
            !this.gameMistModel.boardRecovering &&
            !this.mistBoardShadeCheckRequesting &&
            !this.mistBoardShiftInteractionLocked
        );
    }

    public onMistBagRequestFinished(): void {
        if (!this.mistRuntimeStopped) {
            this.scheduleCheckMistBoardDown();
        }
    }

    private addMistDigFlyTransition(key: string) {
        this.pendingMistDigFlyTransitionKeys.add(key);
    }

    private finishMistDigFlyTransition(key: string) {
        this.pendingMistDigFlyTransitionKeys.delete(key);
        if (this.pendingMistDigFlyTransitionKeys.size === 0 && !this.mistRuntimeStopped && cc.isValid(this.node)) {
            this.scheduleCheckMistBoardDown();
        }
    }

    private setMistBoardShiftInteractionLocked(locked: boolean) {
        this.mistBoardShiftInteractionLocked = locked;
        this.touchMove?.setBoardInteractionLocked(locked || this.gameMistModel.boardRecovering || !!this.quickMergeRun);
    }

    private shouldMoveMistBoardDown() {
        const board = this.gameMistModel.getBoard();
        const checkRows = this.gameMistModel.boardRowsReversed ? [0, 1, 2, 3, 4, 5] : [2, 3, 4, 5, 6, 7];
        return checkRows.every(y => {
            const row = board[y];
            return !!row?.length && row.every(cell => cell && Number(cell.shade || 0) === 0 && Number(cell.mask) !== 2);
        });
    }

    private hasReachedMistBoardBottom() {
        return Number(this.gameMistModel.boardIndex) >= this.mistBoardMaxIndex;
    }

    // Cocos 节点坐标以中心为原点，这里把左上角递增坐标转换成拖拽逻辑使用的中心坐标。
    public XYTransformation() {
        const canvasWidth = this.gameMistModel.xPosArr[this.gameMistModel.xPosArr.length - 1];
        const canvasHeight = this.gameMistModel.yPosArr[this.gameMistModel.yPosArr.length - 1];

        function convertToLeftTopToCenter(coords: number[], isXAxis: boolean, canvasSize: number) {
            const center = canvasSize / 2;
            return coords.map(coord => {
                if (isXAxis) {
                    return coord - center;
                }
                return center - coord;
            });
        }

        const newXAxis = convertToLeftTopToCenter(this.gameMistModel.xPosArr, true, canvasWidth);
        const newYAxis = convertToLeftTopToCenter(this.gameMistModel.yPosArr, false, canvasHeight);

        this.gameMistModel.setXPosArr(newXAxis);
        this.gameMistModel.setYPosArr(newYAxis);
    }

    // 底部售卖按钮入口。
    onSellClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curX = this.gameMistModel.getCurrGamePos()[0];
        const curY = this.gameMistModel.getCurrGamePos()[1];
        this.requestDoubleClickAt(curX, curY, true);
    }

    // 撤销售卖：把最近售卖位置作为目标格，请服务端召回棋子。
    onRevokeClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curX = this.gameMistModel.playerManager.sellPos.x;
        const curY = this.gameMistModel.playerManager.sellPos.y;
        if (this.gameMistModel.isPendingBoardActionCell(curX, curY)) {
            return;
        }
        const dest = this.getBoardGuidByCoord(curX, curY);
        HttpManager.Instance.request<successResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.recall,
                param: { 'dest': dest },
            },
            this._onRevokeSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    // 打开 type=4 生成器的开箱状态，请服务端替换当前格数据。
    onOpenClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curX = this.gameMistModel.getCurrGamePos()[0];
        const curY = this.gameMistModel.getCurrGamePos()[1];
        const guid = this.gameMistModel.board[curY]?.[curX]?.guid;
        if (!guid || this.gameMistModel.isPendingBoardActionCell(curX, curY)) {
            return;
        }
        HttpManager.Instance.request<successResponse, openRequest>(
            {
                msgId: NetRequestCode.buildOpen,
                param: { 'source': guid },
            },
            this._onOpenSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    private _onOpenSuccess(data: successResponse) {
        const xPos = this.gameMistModel.getCurrGamePos()[0];
        const yPos = this.gameMistModel.getCurrGamePos()[1];
        const responseMaps = this.gameMistModel.normalizeMapDataList(data['maps']);
        if (responseMaps.length > 0) {
            const item = responseMaps[0];
            const newj = {
                y: yPos,
                x: xPos,
                item: item['id'],
                mask: 0,
                guid: item['guid'],
                gitemid: item['gitemid'],
                num: item['num'],
                state: item['state'],
                end_time: item['end_time'],
                type: 0,
            };
            const dataPrivate = { newj, oldj: null, newX: xPos, newY: yPos, cate: PieceActionType.Create };
            this.emitUI(UIEventName.PieceCreate_privateEmit, { dataPrivate, auto: false });
        }
    }

    // 售卖请求入口，showRevoke 控制成功后是否允许撤销。
    private requestDoubleClickAt(x: number, y: number, showRevoke = true): void {
        if (
            this.gameMistModel.pendingSellRequest ||
            x === -1 ||
            y === -1 ||
            !this.gameMistModel.board[y]?.[x] ||
            this.gameMistModel.isPendingBoardActionCell(x, y)
        ) {
            return;
        }
        const boardItem = this.gameMistModel.board[y][x];
        const guid = boardItem.guid;
        const item = boardItem.item;
        if (!guid || !item) {
            return;
        }
        this.gameMistModel.pendingSellShowRevoke = showRevoke;
        this.gameMistModel.itemId = boardItem.gitemid;
        const cate = this.gameMistModel.TbItem.get(item)?.cate;
        if (cate === ItemCate.Generator) {
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                itemId: item,
                callBack: UIEventName.UIGame_sellSkinHttp,
                argument: `${guid}-${item}`,
            });
        } else {
            this.emitUI(UIEventName.UIGame_sellSkinHttp, `${guid}-${item}`);
        }
    }

    private onTouchSellRequest(data: QuickSellRequest) {
        this.requestDoubleClickAt(data.x, data.y, data.showRevoke ?? false);
    }

    private canRedeemMistItem(item?: TBFogItem): boolean {
        return !!item && ((item.price?.length || 0) > 0 || Number(item.point || 0) > 0);
    }

    private sellSkinHttp(data: string): void {
        if (
            this.gameMistModel.pendingSellRequest ||
            this.mistRuntimeStopped ||
            this.mistBoardShadeCheckRequesting ||
            this.mistBoardShiftInteractionLocked
        ) {
            return;
        }
        const guid = Number(data.split('-')[0]);
        const item = Number(data.split('-')[1]);
        const boardPos = this.gameMistModel.TbBoardData.get(guid)?.pos.split('-');
        if (!boardPos) {
            return;
        }
        const x = Number(boardPos[1]);
        const y = Number(boardPos[0]);
        if (this.gameMistModel.isPendingBoardActionCell(x, y)) {
            return;
        }
        const itemData = this.gameMistModel.TbItem.get(item);
        if (!this.canRedeemMistItem(itemData)) {
            const curNode = this.getBoardItemCellNode(y, x);
            this.gameMistModel.pendingSellShowRevoke = false;
            this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '请合成到更高等级', node: curNode });
            return;
        }
        const cell = this.gameMistModel.board[y]?.[x];
        if (!cell || cell.guid !== guid || cell.item !== item || !cell.gitemid) {
            return;
        }
        const request: PendingMistSellRequest = { x, y, gitemid: cell.gitemid, itemId: item };
        this.gameMistModel.pendingSellRequest = request;
        try {
            HttpManager.Instance.request<mistBroadResponse, { gitemid: number }>(
                {
                    msgId: NetRequestCode.fogboardconsume,
                    param: { 'gitemid': request.gitemid },
                },
                response => this._onSellSuccess(response, request),
                error => this._onMistSellFailed(error, request),
            );
        } catch (error) {
            console.error('[GameMistCreate] fog consume request failed', error);
            this._onMistSellFailed({ 'msgId': NetRequestCode.fogboardconsume, 'msg': '兑换失败，请重试' }, request);
        }
    }

    private _onMistSellFailed(response: ErrorResponse, request: PendingMistSellRequest): void {
        if (this.gameMistModel.pendingSellRequest !== request) {
            return;
        }
        this.gameMistModel.pendingSellRequest = undefined;
        this._httpFailed(response);
        this.scheduleCheckMistBoardDown();
    }

    private getBuildTargetKey(x: number, y: number) {
        return `${x}-${y}`;
    }

    // build 请求失败或完成后释放预占目标格，避免后续查找空位时误判。
    private releaseReservedBuildTarget(targetKey?: string) {
        if (!targetKey) return;
        const index = GameUtil.findNearestEmptyPos.indexOf(targetKey);
        if (index !== -1) {
            GameUtil.findNearestEmptyPos.splice(index, 1);
        }
    }

    private findMistManualBuildSourceCell(request: PendingBuildRequest) {
        const board = this.gameMistModel.getBoard();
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

    private setLocalMistManualBuildSourceNum(request: PendingBuildRequest, num: number) {
        const nextNum = Math.max(0, Math.floor(Number(num) || 0));
        const sourceCell = this.findMistManualBuildSourceCell(request);
        if (sourceCell) {
            sourceCell.num = nextNum;
        }
        const sourceGitemid = Number(request.sourceGitemid || 0);
        const sourceMap = sourceGitemid
            ? this.gameMistModel.maps.find(item => Number(item['gitemid'] || 0) === sourceGitemid)
            : this.gameMistModel.maps.find(
                  item =>
                      Number(item['guid'] || 0) === Number(request.sourceGuid || 0) &&
                      Number(item['id'] || 0) === Number(request.itemId || 0),
              );
        if (sourceMap) {
            sourceMap['num'] = nextNum;
        }
        return nextNum;
    }

    private deductLocalMistManualBuildSourceNum(request: PendingBuildRequest) {
        const sourceCell = this.findMistManualBuildSourceCell(request);
        const currentNum = Math.max(0, Math.floor(Number(sourceCell?.num) || 0));
        if (!sourceCell || currentNum <= 0) {
            return false;
        }

        request.localSourceNumBase = currentNum;
        request.localSourceNumCost = 1;
        this.setLocalMistManualBuildSourceNum(request, currentNum - 1);
        return true;
    }

    private commitLocalMistManualBuildSourceNum(request: PendingBuildRequest, serverNum?: number) {
        const hasServerNum = serverNum !== undefined && Number.isFinite(Number(serverNum));
        const currentNum = Math.max(0, Math.floor(Number(this.findMistManualBuildSourceCell(request)?.num) || 0));
        const responseNum = hasServerNum ? Math.max(0, Math.floor(Number(serverNum))) : currentNum;
        return this.setLocalMistManualBuildSourceNum(request, Math.min(currentNum, responseNum));
    }

    private rollbackLocalMistManualBuildSourceNum(request: PendingBuildRequest) {
        const requestBase = Number(request.localSourceNumBase);
        if (!Number.isFinite(requestBase)) {
            return;
        }
        const currentNum = Math.max(0, Math.floor(Number(this.findMistManualBuildSourceCell(request)?.num) || 0));
        const restoredNum = Math.min(requestBase, currentNum + Math.max(0, Number(request.localSourceNumCost || 0)));
        this.setLocalMistManualBuildSourceNum(request, restoredNum);
    }

    private reserveMistDigTarget(targetKeys: Set<string>, x: number, y: number) {
        const targetKey = this.getBuildTargetKey(x, y);
        if (targetKeys.has(targetKey) || GameUtil.findNearestEmptyPos.includes(targetKey)) {
            return;
        }
        targetKeys.add(targetKey);
        GameUtil.findNearestEmptyPos.push(targetKey);
    }

    private releaseMistDigTargets(targetKeys: Set<string>) {
        targetKeys.forEach(targetKey => this.releaseReservedBuildTarget(targetKey));
        targetKeys.clear();
    }

    private reserveMistDigResponseTargets(options: ReserveMistDigResponseTargetsOptions) {
        const { sourceGitemid, localBoardGitemids, data, targetKeys } = options;
        const fogMaps = this.normalizeFogMaps(data['fog_maps']);
        fogMaps.forEach((item: mapData) => {
            const itemGitemid = Number(item['gitemid'] || 0);
            const isVisibleNewItem =
                itemGitemid !== sourceGitemid &&
                itemGitemid > 0 &&
                !localBoardGitemids.has(itemGitemid) &&
                !this.isDeletedFogMap(item) &&
                Number(item['id'] || 0) !== 0 &&
                Number(item['mask'] || 0) === 0;
            if (!isVisibleNewItem) {
                return;
            }
            const pos = this.getBoardPosByFogMap(item);
            if (pos) {
                this.reserveMistDigTarget(targetKeys, pos.x, pos.y);
            }
        });
    }

    // 将棋盘 x/y 坐标反查为 tbboard 的 guid，网络协议使用 guid 表示格子。
    private getBoardGuidByCoord(x: number, y: number) {
        let dest = 0;
        this.gameMistModel.TbBoardData.forEach((v, i) => {
            if (v.pos === `${y}-${x}`) {
                dest = i;
            }
        });
        return dest;
    }

    private getBoardPosByGuid(guid: number) {
        const pos = this.gameMistModel.TbBoardData.get(Number(guid))?.pos;
        if (!pos) {
            return undefined;
        }
        const posArr = pos.split('-');
        return {
            x: Number(posArr[1]),
            y: Number(posArr[0]),
        };
    }

    private getBoardPosByGitemid(gitemid: number) {
        const board = this.gameMistModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            if (!row) {
                continue;
            }
            for (let x = 0; x < row.length; x++) {
                if (row[x]?.gitemid === gitemid) {
                    return { x, y };
                }
            }
        }
        return undefined;
    }

    private getBoardPosByFogMap(item: mapData, sourcePos?: { x: number; y: number }) {
        return this.getBoardPosByGuid(this.getFogMapBoardGuid(item)) || sourcePos;
    }

    private syncMistMapsFromFogMaps(fogMaps: mapData[]) {
        let nextMaps = this.gameMistModel.maps.slice();
        fogMaps.forEach(item => {
            const itemGitemid = Number(item['gitemid'] || 0);
            const itemGuid = this.getFogMapBoardGuid(item);
            if (this.isDeletedFogMap(item)) {
                const removeIndex = nextMaps.findIndex(v => Number(v['gitemid'] || 0) === itemGitemid);
                if (removeIndex !== -1) {
                    nextMaps.splice(removeIndex, 1);
                }
                return;
            }
            let mapIndex = nextMaps.findIndex(v => itemGitemid > 0 && Number(v['gitemid'] || 0) === itemGitemid);
            if (mapIndex === -1 && itemGuid > 0) {
                mapIndex = nextMaps.findIndex(v => this.getFogMapBoardGuid(v) === itemGuid);
            }
            if (mapIndex === -1) {
                nextMaps.push(item);
                mapIndex = nextMaps.length - 1;
            } else {
                nextMaps[mapIndex] = { ...nextMaps[mapIndex], ...item };
            }
            const mergedItem = nextMaps[mapIndex];
            const mergedGitemid = Number(mergedItem['gitemid'] || 0);
            const mergedGuid = this.getFogMapBoardGuid(mergedItem);
            nextMaps = nextMaps.filter((v, index) => {
                if (index === mapIndex) {
                    return true;
                }
                const sameGitemid = mergedGitemid > 0 && Number(v['gitemid'] || 0) === mergedGitemid;
                const sameGuid = mergedGuid > 0 && this.getFogMapBoardGuid(v) === mergedGuid;
                return !sameGitemid && !sameGuid;
            });
        });
        this.gameMistModel.setMaps(nextMaps);
    }

    private syncMistMoveElementToMaps(element: PieceJsonPos) {
        if (!element?.gitemid || !element.item) {
            return;
        }
        const mapItem = this.gameMistModel.maps.find(v => Number(v['gitemid'] || 0) === Number(element.gitemid || 0));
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
            'shade': Number(element.shade || 0),
        };
        if (mapItem) {
            Object.assign(mapItem, nextData);
            return;
        }
        this.gameMistModel.maps.push(nextData);
    }

    private createDeletedPiecePosByFogMap(
        item: mapData,
        sourcePos?: { x: number; y: number },
    ): PieceJsonPos | undefined {
        const pos =
            this.getBoardPosByGitemid(Number(item['gitemid'] || 0)) ||
            this.getBoardPosByGuid(this.getFogMapBoardGuid(item)) ||
            sourcePos;
        if (!pos) {
            return undefined;
        }
        return {
            y: pos.y,
            x: pos.x,
            item: 0,
            mask: 0,
            guid: 0,
            gitemid: 0,
            num: 0,
            state: 0,
            end_time: 0,
            type: 0,
            shade: 0,
        };
    }

    private createPiecePosByFogMap(item: mapData, sourcePos?: { x: number; y: number }): PieceJsonPos | undefined {
        const pos = this.getBoardPosByFogMap(item, sourcePos);
        if (!pos) {
            return undefined;
        }
        const oldCell = this.gameMistModel.getBoard()[pos.y]?.[pos.x];
        const boardGuid = this.getFogMapBoardGuid(item);
        const guid = Number(item['guid'] || boardGuid || oldCell?.guid || 0);
        return {
            y: pos.y,
            x: pos.x,
            item: Number(item['id'] ?? oldCell?.item ?? 0),
            mask: Number(item['mask'] ?? oldCell?.mask ?? 0),
            guid,
            gitemid: Number(item['gitemid'] ?? oldCell?.gitemid ?? 0),
            num: Number(item['num'] ?? oldCell?.num ?? 0),
            state: Number(item['state'] ?? oldCell?.state ?? 0),
            end_time: Number(item['end_time'] ?? oldCell?.end_time ?? 0),
            type: Number(item['type'] ?? oldCell?.type ?? 0),
            shade: Number(item['shade'] ?? oldCell?.shade ?? 0),
        };
    }

    // Build board cells from server fog_maps without recreating board nodes.
    private createEmptyMistCell(mask = 0): PieceJson {
        return {
            item: 0,
            mask,
            guid: 0,
            end_time: 0,
            gitemid: 0,
            num: 0,
            state: 0,
            type: 0,
            shade: 0,
        };
    }

    private createPieceCellByFogMap(item: mapData | undefined): PieceJson {
        if (!item) {
            return this.createEmptyMistCell();
        }
        return {
            item: Number(item['id'] ?? 0),
            mask: Number(item['mask'] ?? 0),
            guid: this.getFogMapBoardGuid(item),
            end_time: Number(item['end_time'] ?? 0),
            gitemid: Number(item['gitemid'] ?? 0),
            num: Number(item['num'] ?? 0),
            state: Number(item['state'] ?? 0),
            type: Number(item['type'] ?? 0),
            shade: Number(item['shade'] ?? 0),
        };
    }

    private getMistBoardWidth() {
        const boardWidth = this.gameMistModel.getBoard()[0]?.length || 0;
        if (boardWidth > 0) {
            return boardWidth;
        }
        let maxX = -1;
        this.gameMistModel.TbBoardData.forEach((v: TBBoard) => {
            const x = Number(v.pos.split('-')[1]);
            if (!isNaN(x)) {
                maxX = Math.max(maxX, x);
            }
        });
        return maxX + 1;
    }

    public _getMistBoardCellCount() {
        const board = this.gameMistModel.getBoard();
        const boardCellCount = board.reduce((count, row) => count + (row?.length || 0), 0);
        return boardCellCount || this.gameMistModel.TbBoardData.size;
    }

    private buildMistBoardByFogMaps(fogMaps: mapData[]) {
        const board: PieceJson[][] = [];
        const mapByGuid = new Map<number, mapData>();
        fogMaps.forEach(item => {
            if (this.isDeletedFogMap(item)) {
                return;
            }
            const guid = this.getFogMapBoardGuid(item);
            if (guid > 0) {
                mapByGuid.set(guid, item);
            }
        });

        this.gameMistModel.TbBoardData.forEach((v: TBBoard, guid: number) => {
            const y = Number(v.pos.split('-')[0]);
            const x = Number(v.pos.split('-')[1]);
            if (!board[y]) {
                board[y] = [];
            }
            board[y][x] = this.createPieceCellByFogMap(mapByGuid.get(Number(guid)));
        });
        return board;
    }

    private buildMistBoardDownInsertRows(fogMaps: mapData[]) {
        const boardWidth = this.getMistBoardWidth();
        const insertRowCount = 2;
        const startY = this.gameMistModel.boardRowsReversed
            ? this.gameMistModel.getBoard().length - insertRowCount
            : 0;
        const insertRows: PieceJson[][] = [
            Array.from({ length: boardWidth }, () => this.createEmptyMistCell()),
            Array.from({ length: boardWidth }, () => this.createEmptyMistCell()),
        ];

        fogMaps.forEach(item => {
            if (this.isDeletedFogMap(item)) {
                return;
            }
            const guid = this.getFogMapBoardGuid(item);
            const pos = this.getBoardPosByGuid(guid);
            if (!pos || pos.y < startY || pos.y >= startY + insertRowCount || pos.x < 0 || pos.x >= boardWidth) {
                return;
            }
            insertRows[pos.y - startY][pos.x] = this.createPieceCellByFogMap(item);
        });

        return insertRows;
    }

    private isSameMistCell(left?: PieceJson, right?: PieceJson) {
        return (
            Number(left?.item || 0) === Number(right?.item || 0) &&
            Number(left?.mask || 0) === Number(right?.mask || 0) &&
            Number(left?.guid || 0) === Number(right?.guid || 0) &&
            Number(left?.end_time || 0) === Number(right?.end_time || 0) &&
            Number(left?.gitemid || 0) === Number(right?.gitemid || 0) &&
            Number(left?.num || 0) === Number(right?.num || 0) &&
            Number(left?.state || 0) === Number(right?.state || 0) &&
            Number(left?.type || 0) === Number(right?.type || 0) &&
            Number(left?.shade || 0) === Number(right?.shade || 0)
        );
    }

    private collectMistBoardGitemIds(board: PieceJson[][]) {
        const ids: number[] = [];
        const idSet = new Set<number>();
        board.forEach(row => {
            row.forEach(cell => {
                const gitemid = Number(cell?.gitemid || 0);
                if (gitemid && !idSet.has(gitemid)) {
                    idSet.add(gitemid);
                    ids.push(gitemid);
                }
            });
        });
        return ids;
    }

    private applyMistFinalFogMaps(fogMaps: mapData[]) {
        const activeFogMaps = this.getActiveFogMaps(fogMaps);
        const finalBoard = this.buildMistBoardByFogMaps(activeFogMaps);
        const oldBoard = this.gameMistModel.getBoard();
        this.commitMistBoard(activeFogMaps, finalBoard);
        finalBoard.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (!this.isSameMistCell(oldBoard[y]?.[x], cell)) {
                    this.refreshMistBoardCellView(x, y, cell);
                }
            });
        });
    }

    private commitMistBoard(maps: mapData[], board: PieceJson[][]): void {
        const retained = new Set(this.collectMistBoardGitemIds(board));
        const removed = this.collectMistBoardGitemIds(this.gameMistModel.getBoard()).filter(id => !retained.has(id));
        const player = this.gameMistModel.playerManager;
        player.clearIdTimestamp(removed.map(id => player.getGitemTimerId(id)));
        this.gameMistModel.setMaps(maps);
        this.gameMistModel.setBoard(board);
    }

    // 拖拽生成器落格后的建造请求；沙漏类道具走 sand，其余走 build。
    private onTouchBuildRequest(data: BuildGeneratorRequest) {
        if (this.gameMistModel.isPendingBoardActionCell(data.sourceX, data.sourceY)) {
            return;
        }
        const requestId = ++this.gameMistModel.buildRequestIdSeed;
        const gitemid = this.gameMistModel.maps.find(v => v['guid'] === data.sourceGuid)?.['gitemid'];
        const hasTarget = data.targetX >= 0 && data.targetY >= 0;
        const request: PendingBuildRequest = {
            ...data,
            requestId,
            targetKey: hasTarget ? this.getBuildTargetKey(data.targetX, data.targetY) : '',
            sourceGitemid: gitemid,
            sourceItemPos: cc.v2(data.sourceItemPos.x, data.sourceItemPos.y),
            sourceTopPos: cc.v2(data.sourceTopPos.x, data.sourceTopPos.y),
        };
        this.gameMistModel.pendingBuildRequests.set(requestId, request);
        const dest = hasTarget ? this.getBoardGuidByCoord(data.targetX, data.targetY) : 0;
        const tbItem = this.gameMistModel.TbItem.get(data.itemId);
        if (tbItem?.cate === ItemCate.Sand) {
            this.gameMistModel.pendingBuildRequests.delete(requestId);
            this.releaseReservedBuildTarget(request.targetKey);
            const sourceCell = this.gameMistModel.board[data.sourceY]?.[data.sourceX];
            if (
                !gitemid ||
                !sourceCell ||
                sourceCell.gitemid !== gitemid ||
                sourceCell.item !== data.itemId ||
                this.gameMistModel.pendingSandRequests.has(gitemid)
            ) {
                return;
            }
            const sandRequest: PendingSandRequest = {
                x: data.sourceX,
                y: data.sourceY,
                gitemid,
                sourceItemId: data.itemId,
                owner: this.sandRequestOwner,
            };
            this.gameMistModel.pendingSandRequests.set(gitemid, sandRequest);
            try {
                HttpManager.Instance.request<mistBroadResponse, { gitemid: number }>(
                    {
                        msgId: NetRequestCode.sand,
                        param: { 'gitemid': gitemid },
                    },
                    response => this._onSandSuccess(response, sandRequest),
                    error => this._onSandFailed(error, sandRequest),
                );
            } catch (error) {
                if (this.gameMistModel.pendingSandRequests.get(gitemid) === sandRequest) {
                    this.gameMistModel.pendingSandRequests.delete(gitemid);
                }
                throw error;
            }
        } else {
            if (!this.deductLocalMistManualBuildSourceNum(request)) {
                this.gameMistModel.pendingBuildRequests.delete(requestId);
                this.releaseReservedBuildTarget(request.targetKey);
                SoundManager.Instance.PlaySound(SoundID.notBuild);
                return;
            }
            HttpManager.Instance.request<mistBroadResponse, buildRequest>(
                {
                    msgId: NetRequestCode.fogboardbuild,
                    param: { 'id': data.itemId, 'source': data.sourceGuid, 'dest': dest },
                },
                this._onTouchBuildSuccess.bind(this, requestId),
                this._onTouchBuildFailed.bind(this, requestId),
            );
        }
    }

    // 沙漏回调可能同时产生新棋子和删除源棋子，因此拆成 addList/delList 交给 GAMECHANGE。
    private _onSandSuccess(data: mistBroadResponse, request: PendingSandRequest) {
        if (this.gameMistModel.pendingSandRequests.get(request.gitemid) !== request) {
            return;
        }
        try {
            if (this.mistRuntimeStopped || !cc.isValid(this.node, true)) {
                return;
            }
            const addList: PieceJsonPos[] = [];
            const addTimeList: number[] = [];
            const delList: PieceJsonPos[] = [];
            // 下移可能改变源格坐标，按本次请求的棋子身份定位，不能读取当前选中格。
            const board = this.gameMistModel.getBoard();
            let sandCenter = { x: request.x, y: request.y };
            if (board[request.y]?.[request.x]?.gitemid !== request.gitemid) {
                board.forEach((row, y) => {
                    row.forEach((cell, x) => {
                        if (cell.gitemid === request.gitemid) {
                            sandCenter = { x, y };
                        }
                    });
                });
            }
            const responseMaps = this.normalizeFogMaps(data['fog_maps']);
            if (responseMaps.length > 0) {
                responseMaps.forEach((v: mapData) => {
                    const itemData: TBItem | undefined = this.gameMistModel.TbItem.get(v['id']);

                    if (itemData?.cate !== ItemCate.Prop) {
                        if (v['guid'] !== 0) {
                            const x = Number(this.gameMistModel.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? 0);
                            const y = Number(this.gameMistModel.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? 0);
                            addList.push({
                                y,
                                x,
                                item: v['id'],
                                mask: this.gameMistModel.getBoard()[y]?.[x]?.mask ?? 0,
                                guid: v['guid'],
                                gitemid: v['gitemid'],
                                num: v['num'],
                                state: v['state'],
                                end_time: v['end_time'],
                                type: 0,
                            });
                            addTimeList.push(v['gitemid']);
                        } else {
                            const { x, y } = sandCenter;
                            const boardCell = board[y]?.[x];
                            if (boardCell?.gitemid !== request.gitemid || boardCell.item !== request.sourceItemId) {
                                return;
                            }
                            delList.push({
                                y,
                                x,
                                item: 0,
                                mask: boardCell.mask ?? 0,
                                guid: boardCell.guid || this.getBoardGuidByCoord(x, y),
                                gitemid: 0,
                                num: 0,
                                state: 0,
                                end_time: 0,
                                type: 0,
                            });
                        }
                    }
                });
            }
            if (addTimeList.length > 0) {
                this.gameMistModel.playerManager.clearIdTimestamp(
                    addTimeList.map(id => this.gameMistModel.playerManager.getGitemTimerId(id)),
                );
            }
            if (addList.length > 0) {
                this.emitUI(UIEventNameM.GAMECHANGE, { data: addList, cate: PieceActionType.Create });
            }
            if (delList.length > 0) {
                this.emitUI(UIEventNameM.GAMECHANGE, { data: delList, cate: PieceActionType.Del });
            }
            this.emitUI(UIEventName.UIGame_revokeSelect, false);
            this.scheduleSandSuccessBoardEffects(sandCenter);
        } finally {
            if (this.gameMistModel.pendingSandRequests.get(request.gitemid) === request) {
                this.gameMistModel.pendingSandRequests.delete(request.gitemid);
            }
        }
    }

    private _onSandFailed(error: ErrorResponse, request: PendingSandRequest) {
        if (this.gameMistModel.pendingSandRequests.get(request.gitemid) !== request) {
            return;
        }
        this.gameMistModel.pendingSandRequests.delete(request.gitemid);
        if (!this.mistRuntimeStopped && cc.isValid(this.node, true)) {
            this._httpFailed(error);
        }
    }

    // 宝箱点击入口：普通三选一直接用配置，高级宝箱先向服务端拉取可选内容。
    async boxOpen(data: { itemId: number; sourceX: number; sourceY: number }) {
        const { itemId, sourceX, sourceY } = data;
        if (this.gameMistModel.isPendingBoardActionCell(sourceX, sourceY)) {
            return;
        }
        const genData = this.gameMistModel.TbGeneratorData.get(Number(itemId));
        const json = {
            itemId1: 0,
            itemId2: 0,
            itemId3: 0,
            callBack: UIEventName.UIGame_boxOpenSkinHttp,
            argument: [sourceX, sourceY].toString(),
        };
        if (genData?.type === 6) {
            this.gameMistModel.boxOpenPos = [sourceX, sourceY];
            const items = genData.chess1;
            json.itemId1 = items[0].id;
            json.itemId2 = items[1].id;
            json.itemId3 = items[2].id;
            this.emitUI(UIControllerName.UIChooseTip, json);
            return;
        }
    }

    // 玩家确认普通三选一宝箱后，调用基础宝箱协议。
    private async boxOpenSkinHttp(data: { pos: string; itemId: number }) {
        const { pos, itemId } = data;
        const x = Number(pos.split(',')[0]);
        const y: number = Number(pos.split(',')[1]);
        if (this.gameMistModel.isPendingBoardActionCell(x, y)) {
            return;
        }
        const itemData = this.gameMistModel.board[y]?.[x];
        if (itemData) {
            const genData = this.gameMistModel.TbGeneratorData.get(Number(itemData.item));

            if (genData?.type === 6) {
                await HttpManager.Instance.request<successResponse, { gitemid: number; id: number }>(
                    {
                        msgId: NetRequestCode.basebox,
                        param: { 'gitemid': itemData.gitemid, 'id': itemId },
                    },
                    this._setBoxopen.bind(this),
                    this._httpFailed.bind(this),
                );
            }
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '宝箱参数错误' });
        }
    }

    // 宝箱开启成功后，用服务端返回的 show_maps 覆盖当前格。
    private _setBoxopen(data: successResponse) {
        const x = this.gameMistModel.boxOpenPos[0];
        const y = this.gameMistModel.boxOpenPos[1];

        const responseMaps = this.gameMistModel.normalizeMapDataList(data['show_maps']);
        const changeItem = responseMaps[0];
        if (changeItem) {
            this.playMistSound(SoundID.openBaoxiang);
            const newj = {
                y,
                x,
                item: changeItem['id'],
                mask: 0,
                guid: changeItem['guid'],
                gitemid: changeItem['gitemid'],
                num: changeItem['num'],
                state: changeItem['state'],
                end_time: changeItem['end_time'],
                type: 0,
            };
            const dataPrivate = { newj, oldj: null, newX: x, newY: y, cate: PieceActionType.Create };
            this.emitUI(UIEventName.PieceCreate_privateEmit, { dataPrivate, auto: false });
        }
    }

    // 撤销售卖成功后，按服务端返回的 show_maps 把棋子放回之前的位置。
    private _onRevokeSuccess(data: successResponse) {
        const xPos = this.gameMistModel.playerManager.sellPos.x;
        const yPos = this.gameMistModel.playerManager.sellPos.y;
        const showMaps = this.gameMistModel.normalizeMapDataList(data['show_maps']);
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
                    type: 0,
                };
                this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
            });
        }
        this.gameMistModel.setCurrGamePos(xPos, yPos);
        this.emitUI(UIEventName.UIGame_revokeSelect, true);
    }

    // 手动拖拽生成器建造成功：按请求 id 找回源/目标格，避免并发请求串数据。
    private _onTouchBuildSuccess(requestId: number, data: mistBroadResponse) {
        const request = this.gameMistModel.pendingBuildRequests.get(requestId);
        this.gameMistModel.pendingBuildRequests.delete(requestId);
        if (!request) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.build);
        const sourceGitemid =
            request.sourceGitemid ?? this.gameMistModel.maps.find(v => v['guid'] === request.sourceGuid)?.['gitemid'];
        const fogMaps = this.normalizeFogMaps(data['fog_maps']);
        if (!sourceGitemid) {
            this.releaseReservedBuildTarget(request.targetKey);
            this.refreshBoardFromServer();
            return;
        }
        const sourceItem = fogMaps.find(v => v['gitemid'] === sourceGitemid);
        const localSourceNum = this.commitLocalMistManualBuildSourceNum(
            request,
            sourceItem ? Number(sourceItem['num']) : undefined,
        );
        if (typeof data['fog_bag_count'] === 'number' || data['fog_bag_array']?.length) {
            this.playMistFogBagFly({
                itemIds: data['fog_bag_array'],
                sourceX: request.sourceX,
                sourceY: request.sourceY,
            });
        }
        const createItems = fogMaps.filter(v => v['gitemid'] !== sourceGitemid && v['guid'] > 0);
        if (
            cc.isValid(this.node, true) &&
            this.node.activeInHierarchy &&
            createItems.some(item => {
                const itemData = this.gameMistModel.TbItem.get(Number(item['id']));
                return (
                    Number(item['guid']) > 0 &&
                    Number(item['gitemid']) > 0 &&
                    Number(item['gitemid']) !== Number(sourceGitemid) &&
                    !!itemData &&
                    itemData.cate !== ItemCate.Prop
                );
            })
        ) {
            DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        }
        let queuedBuildTransition = false;
        createItems.forEach((v: mapData) => {
            const itemData = this.gameMistModel.TbItem.get(v['id']);
            if (itemData?.cate !== ItemCate.Prop) {
                const x = Number(this.gameMistModel.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? request.targetX);
                const y = Number(this.gameMistModel.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? request.targetY);
                if (!queuedBuildTransition) {
                    this.touchMove.queueBuildTransition({
                        sourceItemPos: request.sourceItemPos,
                        sourceTopPos: request.sourceTopPos,
                        targetX: x,
                        targetY: y,
                        options: {
                            generatorPieceFlight: true,
                            generatorPieceFlightReadyAt: request.generatorPieceFlightReadyAt,
                            trailEffectPath: ArtPath['FX_tongyongtw'].path,
                        },
                    });
                    queuedBuildTransition = true;
                }
                this.emitUI(UIEventName.PieceCreate_pieveAdd, {
                    newX: x,
                    newY: y,
                    item: v['id'],
                    guid: v['guid'] ?? 0,
                    gitemid: v['gitemid'],
                    num: v['num'],
                    state: v['state'] ?? 0,
                    end_time: v['end_time'] ?? 0,
                    type: 0,
                });
            }
        });
        if (sourceItem) {
            if (sourceItem['guid'] !== 0) {
                const sourcePos = this.gameMistModel.TbBoardData.get(sourceItem['guid'])?.pos;
                const sourceX = Number(sourcePos?.split('-')[1] ?? request.sourceX);
                const sourceY = Number(sourcePos?.split('-')[0] ?? request.sourceY);
                const dataPrivate = {
                    newj: {
                        y: sourceY,
                        x: sourceX,
                        item: sourceItem['id'],
                        mask: this.gameMistModel.getBoard()[sourceY]?.[sourceX]?.mask ?? 0,
                        guid: sourceItem['guid'],
                        gitemid: sourceItem['gitemid'],
                        num: localSourceNum ?? sourceItem['num'],
                        state: sourceItem['state'],
                        end_time: sourceItem['end_time'],
                        type: 0,
                    },
                    oldj: null,
                    newX: sourceX,
                    newY: sourceY,
                    cate: PieceActionType.Create,
                };
                this.emitUI(UIEventName.PieceCreate_privateEmit, { dataPrivate, auto: false });
            } else {
                this.touchMove.clearDragArtifactsForDeletedCell(request.sourceX, request.sourceY);
                const currPos = this.gameMistModel.getCurrGamePos();
                if (currPos[0] === request.sourceX && currPos[1] === request.sourceY) {
                    this.emitUI(UIEventName.UIGame_revokeSelect, false);
                }
                this.emitUI(UIEventName.PieceCreate_pieveDel, { newX: request.sourceX, newY: request.sourceY });
            }
        }
        this.releaseReservedBuildTarget(request.targetKey);
    }

    // 建造失败后只释放预占目标格，棋盘保持请求前状态。
    private _onTouchBuildFailed(requestId: number, response: ErrorResponse) {
        const request = this.gameMistModel.pendingBuildRequests.get(requestId);
        this.gameMistModel.pendingBuildRequests.delete(requestId);
        if (request) {
            this.rollbackLocalMistManualBuildSourceNum(request);
        }
        this.releaseReservedBuildTarget(request?.targetKey);
        this._httpFailed(response);
    }

    private getMistRewardEffectConfig(itemId: number) {
        if (itemId === Items.Power) {
            return { path: GameBoardEffect.RewardPowerEffectPath, destPath: 'topHide/itemNum' };
        }
        if (itemId === Items.Coin) {
            return { path: GameBoardEffect.RewardCoinEffectPath, destPath: 'topHide/itemNum2' };
        }
        if (itemId === Items.Gem) {
            return { path: GameBoardEffect.RewardGemEffectPath, destPath: 'topHide/itemNum3' };
        }
        return undefined;
    }

    private playMistSellCurrencyRewardEffect(sourceNode: cc.Node | undefined, showItems: itemsData[]) {
        const handledItems = new Set<itemsData>();
        if (!sourceNode || !cc.isValid(sourceNode)) {
            return handledItems;
        }

        const effects = showItems.reduce(
            (result, item) => {
                const itemId = Number(item?.['id'] || 0);
                const rewardNum = Math.max(0, Math.floor(Number(item?.['num'] || 0)));
                const config = this.getMistRewardEffectConfig(itemId);
                const destNode = config ? this.getChildByUrl(config.destPath) : undefined;
                if (!config || rewardNum <= 0 || !destNode || !cc.isValid(destNode)) {
                    return result;
                }

                handledItems.add(item);
                const effectNum = Math.min(rewardNum, this.rewardFlyMaxIconCount);
                const arriveEffect = {
                    destNode,
                    EffectPath: config.path,
                    num: 1,
                    onArrived: () => this.onMistTopHideRewardArrived(itemId, rewardNum, destNode),
                };
                result.push(arriveEffect);
                if (effectNum > 1) {
                    result.push({
                        destNode,
                        EffectPath: config.path,
                        num: effectNum - 1,
                    });
                }
                return result;
            },
            [] as { destNode: cc.Node; EffectPath: string; num: number; onArrived?: () => void }[],
        );

        if (effects.length <= 0) {
            return handledItems;
        }

        this.prepareMistTopHideRewardNumbers(showItems);
        this.beginMistTopHideRewardFlight();
        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceNode,
            effects,
            onFinished: () => {
                if (cc.isValid(this.node)) {
                    this.finishMistTopHideRewardFlight();
                }
            },
        });
        return handledItems;
    }

    private playMistOtherRewardFly(cellNode: cc.Node | undefined, showItems: itemsData[], soldItemId: number): void {
        if (showItems.length <= 0) {
            return;
        }

        const source = cellNode && cc.isValid(cellNode) ? cellNode : this.node;
        const worldPos = source.convertToWorldSpaceAR(cc.v2(0, 0));
        const flyData: CommonRewardFlyData = {
            items: showItems
                .filter(item => item && Number(item['id'] || 0) > 0 && Number(item['num'] || 0) > 0)
                .map(item => ({
                    id: Number(item['id']),
                    num: Number(item['num']),
                    worldPos: cc.v2(worldPos.x, worldPos.y),
                    size: cc.size(60, 60),
                })),
        };
        if (!flyData.items.length) {
            return;
        }
        if (this.isMist2) {
            const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
            flyData.items.forEach(item => {
                item.sourceSpriteFrame = atlas.getSpriteFrame(String(item.id), PlistConfig.synitem4_1.name);
            });
        }
        // 迷雾气泡兑换后返回主棋盘道具，飞行仍显示原棋子，尺寸不受点击缩放影响。
        const bubbleProp = this.getMistBubbleProp(soldItemId);
        if (bubbleProp) {
            const piece = flyData.items[0];
            piece.sourceSpriteFrame = this.getItemSpriteFrame(bubbleProp);
            if (source === cellNode) {
                piece.size = cc.size(
                    source.convertToWorldSpaceAR(cc.v2(itemW, 0)).sub(worldPos).mag(),
                    source.convertToWorldSpaceAR(cc.v2(0, itemH)).sub(worldPos).mag(),
                );
            }
        }
        this.emitUI(UIControllerName.UIController_UICommonRewardFly, { 'flyData': flyData, 'blockInput': true });
    }

    // 售卖成功后清理拖拽残留和选中状态，最后删除棋盘格表现。
    _onSellSuccess(data: mistBroadResponse, request: PendingMistSellRequest): void {
        if (this.gameMistModel.pendingSellRequest !== request) {
            return;
        }
        this.gameMistModel.pendingSellRequest = undefined;
        this.gameMistModel.playerManager.setSellPos({ x: request.x, y: request.y });
        const soldItemId = request.itemId;
        if (request.gitemid) {
            this.gameMistModel.playerManager.clearIdTimestamp([
                this.gameMistModel.playerManager.getGitemTimerId(request.gitemid),
            ]);
        }
        this.gameMistModel.pendingSellShowRevoke = false;
        this.touchMove.clearDragArtifactsForDelete();
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        const curX = request.x;
        const curY = request.y;
        const oldPoint = Number(this.gameMistModel.point || 0);
        const newPoint = data['point'] === undefined || data['point'] === null ? oldPoint : Number(data['point']) || 0;
        const addPoint = newPoint - oldPoint;
        const pointTierChanged = this.isMistPointTierChanged(oldPoint, newPoint);
        const cellNode = this.getBoardItemCellNode(curY, curX);
        GameBoardEffect.playMistSellSuccessEffect(this, this.getBoardTopCellNode(curY, curX));
        this.emitUI(UIEventName.PieceCreate_pieveDel, { newX: curX, newY: curY });

        if (data['reward']) {
            this.gameMistModel.setReward(data['reward']);
        }
        if (data['point'] !== undefined && data['point'] !== null) {
            this.gameMistModel.setPoint(data['point']);
        }
        const showItems = data['show_items'] || [];
        const shouldShowCommonRewardAfterTierEffect = pointTierChanged && showItems.length > 0;
        if (pointTierChanged) {
            this.playMistPointTierEffect(
                shouldShowCommonRewardAfterTierEffect
                    ? () => {
                          if (!cc.isValid(this.node)) {
                              return;
                          }
                          this.emitUI(UIControllerName.UIController_UICommonReward, {
                              rewards: showItems,
                              activityId: this.mistDataModel?.activityId,
                              enterSound: SoundID.shouqian,
                          });
                      }
                    : undefined,
            );
        }
        const destNode = this.getChildByUrl('stgh_jfjj_01');
        if (addPoint > 0 && cellNode) {
            this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: `+${addPoint}`, node: cellNode });
        }
        if (addPoint > 0 && cellNode && destNode) {
            const spriteFrame = this.getMistSeriesLowestLevelSpriteFrame(soldItemId);
            const copyNode = this.createMistPointFlyIconCopyNode(spriteFrame);
            if (copyNode) {
                this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
                    node: cellNode,
                    effects: [
                        {
                            destNode,
                            copyNode,
                            num: this.mistPointFlyIconCount,
                            onArrived: () => {
                                if (!pointTierChanged) this.playMistSound(SoundID.shouqian);
                            },
                        },
                    ],
                    sequential: true,
                    sequentialInterval: this.mistPointFlySequentialInterval,
                    onFinished: () => {
                        if (cc.isValid(copyNode)) {
                            copyNode.destroy();
                        }
                    },
                });
            }
        }
        if (showItems.length > 0) {
            if (shouldShowCommonRewardAfterTierEffect) {
                return;
            }
            const handledItems = this.playMistSellCurrencyRewardEffect(cellNode || this.node, showItems);
            this.playMistOtherRewardFly(
                cellNode,
                showItems.filter(item => !handledItems.has(item)),
                soldItemId,
            );
        }
    }

    // 子类可覆写：主线/活动任务地图刷新钩子。
    changeTaskMap() {}

    private getMistClickHintTarget(): cc.Node | undefined {
        const model = this.gameMistModel;
        if (
            this.mistRuntimeStopped ||
            !this.enabledInHierarchy ||
            model.boardRecovering ||
            this.mistBoardShiftInteractionLocked ||
            this.mistBoardShadeCheckRequesting ||
            this.getChildByUrl('effect/mask')?.active
        ) {
            return;
        }

        // 道具兑换不需要空格，满盘时仍优先提示可以直接领取的道具。
        const board = model.getBoard();
        if (!model.pendingSellRequest) {
            for (let y = 0; y < board.length; y++) {
                for (let x = 0; x < (board[y]?.length || 0); x++) {
                    const cell = board[y][x];
                    if (!cell?.gitemid || !cell.guid || cell.mask !== 0 || cell.shade) continue;
                    const item = model.TbItem.get(cell.item);
                    if (item?.cate !== ItemCate.SynthesisProp && item?.cate !== ItemCate.BubbleProp) continue;
                    if (!this.canRedeemMistItem(item) || !this.touchMove.canHintMistCell(x, y)) continue;
                    const target = this.getBoardItemIconNode(y, x);
                    if (target?.activeInHierarchy && target.opacity > 0 && cc.isValid(target, true)) return target;
                }
            }
        }
        return this.touchMove.getOperableGeneratorHintNode();
    }

    private tryShowMistClickHint(): boolean {
        const target = this.getMistClickHintTarget();
        if (!target) return false;
        void this.showMistClickHint(target);
        return true;
    }

    private async showMistClickHint(target: cc.Node): Promise<void> {
        if (!this.mistClickFinger || !cc.isValid(this.mistClickFinger, true)) {
            const version = this.mistClickHintVersion;
            const owner = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
            const prefab = await owner.getPrefab(UIName.UIGuideCommon);
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true) || version !== this.mistClickHintVersion) return;
            const template = prefab?.data.getChildByName('fingerRoot');
            if (
                !template ||
                UIManager.Instance.hasPendingPopup() ||
                !UIUtil.isOnlyUIView(this.isMist2 ? UIName.UIGameMist2 : UIName.UIGameMist) ||
                this.getMistClickHintTarget() !== target
            ) {
                this.scheduleNearestMergeHint();
                return;
            }
            this.mistClickFinger = cc.instantiate(template);
            this.mistClickFinger.parent = this.node;
            this.mistClickFinger.zIndex = LayerZIndex.Max;
        }
        const finger = this.mistClickFinger;
        finger.setPosition(this.node.convertToNodeSpaceAR(target.convertToWorldSpaceAR(cc.v2())));
        finger.active = true;
        UIUtil.playShouzhiScaleTween(finger.getChildByName('shouzhi'));
        UIUtil.playShouzhiLightQuanTween(finger.getChildByName('quan'));
    }

    private hideMistClickHint(): void {
        this.mistClickHintVersion++;
        const finger = this.mistClickFinger;
        if (!finger?.active || !cc.isValid(finger, true)) return;
        UIUtil.stopShouzhiScaleTween(finger.getChildByName('shouzhi'));
        UIUtil.stopShouzhiLightQuanTween(finger.getChildByName('quan'));
        finger.active = false;
    }

    private showNoQuickMergeTip(): void {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '当前没有可以一键合成的棋子！' });
    }

    public async requestQuickMerge(): Promise<void> {
        const model = this.gameMistModel;
        if (
            !this.openReady ||
            !this.canPutMistBagItem() ||
            !this.node.activeInHierarchy ||
            !this.mistDataModel.quickMergeInfo ||
            !this.mistDataModel.isOpen() ||
            this.getChildByUrl('effect/mask')?.active ||
            this.touchMove.isBoardBusy() ||
            this.pieceCreate.hasPendingMoveOrMerge() ||
            this.pendingMistDigGitemids.size ||
            this.pendingMistDigFlyTransitionKeys.size ||
            model.pendingBagRequests.size ||
            model.pendingBuildRequests.size ||
            model.pendingSandRequests.size ||
            model.pendingSellRequest
        ) return;

        if (!this.mistDataModel.hasQuickMergePair(model.getBoard())) return this.showNoQuickMergeTip();

        const layer = new cc.Node('quickMergeMask');
        layer.setContentSize(10000, 10000);
        layer.addComponent(cc.BlockInputEvents);
        layer.parent = this.node;
        layer.zIndex = LayerZIndex.Max;
        const run: QuickMergeRun = {
            layer,
            season: this.mistDataModel.season,
            trails: new Set(),
        };
        this.quickMergeRun = run;
        this.touchMove.setBoardInteractionLocked(true);
        this.touchMove.clearIdleHint();
        // 只补查快照，不重发合成。回包后改由动画完成回调收尾，另留中断兜底。
        this.scheduleOnce(this.recoverQuickMerge, 15);
        try {
            // 点击即吸气，等待回包和整批棋子飞到吸口期间保持循环。
            this.playQuickMergeNozzleEffect(run, this.getChildByUrl('quickMerge/button/nozzle'), true);
            this.showQuickMergeLoading(run);
            for (const effect of [ArtPath['FX_xichenqi_pen'], ArtPath['FX_tongyongtw']]) {
                void GameBoardEffectPool.preload(effect.path).catch(() => undefined);
            }
            const pending = this.mistDataModel.netQuickMerge();
            if (!pending) {
                this.finishQuickMerge();
                return;
            }
            const result = await pending.catch((error: ErrorResponse) => {
                if (this.quickMergeRun === run && run.season === this.mistDataModel.season && error?.['msg']) {
                    this._httpFailed(error);
                }
                return undefined;
            });
            if (this.quickMergeRun !== run) return;
            if (run.season !== this.mistDataModel.season || !this.mistDataModel.isOpen()) {
                this.recoverQuickMerge();
                return;
            }
            if (!result) return this.recoverQuickMerge();
            if (!result['before'].length && !result['after'].length && !result['reveal'].length) {
                this.finishQuickMerge();
                return this.showNoQuickMergeTip();
            }
            this.unschedule(this.recoverQuickMerge);
            this.scheduleOnce(this.recoverQuickMerge, 5);
            this.playQuickMerge(run, result);
        } catch {
            if (this.quickMergeRun === run) this.recoverQuickMerge();
        }
    }

    // 只认服务端的格号与实例。原棋、产物和揭雾分别校验，全部有效后才替换整盘。
    private prepareQuickMerge(result: MistQuickMergeResult): mapData[] | undefined {
        const model = this.gameMistModel;
        const next = new Map(model.maps.map(item => [item['guid'], item] as const));
        const usedIds = new Set(model.maps.map(item => item['gitemid']));
        const originalSlots = new Set<number>();
        const valid = (item: mapData): boolean =>
            Number.isInteger(item['guid']) &&
            item['guid'] > 0 &&
            model.TbBoardData.has(item['guid']) &&
            Number.isSafeInteger(item['gitemid']) &&
            item['gitemid'] > 0;
        for (const piece of [...result['before'], ...result['reveal']]) {
            const guid = piece['guid'];
            const pos = this.getBoardPosByGuid(guid);
            const cell = pos && model.getBoard()[pos.y]?.[pos.x];
            if (
                !valid(piece) || originalSlots.has(guid) || !cell || cell.guid !== guid ||
                cell.gitemid !== piece['gitemid'] || next.get(guid)?.['gitemid'] !== piece['gitemid'] ||
                (piece['id'] !== undefined && cell.item !== piece['id'])
            ) return;
            originalSlots.add(guid);
        }
        for (const piece of result['before']) {
            if (!piece['id']) return;
            next.delete(piece['guid']);
        }
        for (const piece of result['after']) {
            const guid = piece['guid'];
            if (!valid(piece) || !piece['id'] || next.has(guid) || usedIds.has(piece['gitemid'])) return;
            usedIds.add(piece['gitemid']);
            next.set(guid, model.normalizeMapData(piece));
        }
        for (const piece of result['reveal']) {
            const guid = piece['guid'];
            next.set(guid, { ...next.get(guid), ...piece, 'shade': piece['shade'] ?? 0 });
        }
        return Array.from(next.values());
    }

    private playQuickMerge(run: QuickMergeRun, result: MistQuickMergeResult): void {
        const maps = this.prepareQuickMerge(result);
        if (!maps) return this.recoverQuickMerge();
        const board = this.buildMistBoardByFogMaps(maps);
        const positions = (pieces: mapData[]) =>
            pieces.map(piece => ({ pos: this.getBoardPosByGuid(piece['guid'])!, id: piece['id'] }));
        const before = positions(result['before']);
        const after = positions(result['after']);
        const previous = this.gameMistModel.getBoard();
        const reveal = result['reveal'].map(piece => this.getBoardPosByGuid(piece['guid'])!);
        const render = (): void => {
            const changed = new Set([...result['before'], ...result['after']].map(piece => piece['guid']));
            changed.forEach(guid => {
                const { x, y } = this.getBoardPosByGuid(guid)!;
                this.refreshMistBoardCellView(x, y, board[y][x]);
            });
            for (const pos of reveal) this.refreshMistMaskByPos(pos.x, pos.y);
        };
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        this.commitMistBoard(maps, board);
        run.renderConfirmed = render;
        if (before.length || after.length) this.mistDataModel.refreshMergedHandbook();

        // 模型已落盘，动画只改节点。原格与产物可在同一位置，飞行副本使用各自的快照。
        const incoming = before.map(({ pos, id }) => this.createQuickMergeFlight(run, pos, id));
        const outgoing = after.map(({ pos, id }) => this.createQuickMergeFlight(run, pos, id));
        const absorb = (): void => {
            for (const { pos } of before) this.refreshMistBoardCellView(pos.x, pos.y, this.createEmptyMistCell());
        };
        const land = (): void => {
            for (const { pos } of after) this.refreshMistBoardCellView(pos.x, pos.y, board[pos.y][pos.x]);
            for (const { icon } of outgoing) icon.active = false;
            this.hideQuickMergeLoading(run);
            // reveal 不参与飞行。沿用普通揭雾的刷新点，全部遮罩更新后才能滚盘。
            const delayed = new Set<string>();
            const finish = (): void => {
                if (!delayed.size) this.advanceQuickMerge(run, () => this.finishQuickMerge());
            };
            for (const pos of reveal) {
                if (previous[pos.y][pos.x].shade === 1 && !board[pos.y][pos.x].shade) {
                    this.playMistMaskReveal(pos, delayed, finish);
                } else {
                    this.refreshMistMaskByPos(pos.x, pos.y);
                }
            }
            finish();
        };
        if (!incoming.length && !outgoing.length) {
            this.stopQuickMergeNozzleEffect(run);
            return land();
        }
        this.animateQuickMerge(run, { incoming, outgoing, absorb, land });
    }

    private animateQuickMerge(
        run: QuickMergeRun,
        batch: {
            incoming: QuickMergeFlight[];
            outgoing: QuickMergeFlight[];
            absorb: () => void;
            land: () => void;
        },
    ): void {
        const { incoming, outgoing, land } = batch;
        const machine = this.getChildByUrl('quickMerge/button/icon');
        const { y, angle, scaleX, scaleY } = machine;
        run.machine = { node: machine, y, angle, scaleX, scaleY };
        const combine = (): void => {
            // 吸口收尾和图标回弹都结束才能喷出。
            let remaining = 2;
            const release = (): void => {
                if (--remaining !== 0) return;
                this.advanceQuickMerge(run, () => this.flyQuickMergeBatch(run, outgoing, { absorbing: false, done: land }));
            };
            this.endQuickMergeSuction(run, release);
            cc.tween(machine)
                .to(0.04, { y: y - 4, angle: angle + 3, scaleX: scaleX * 1.1, scaleY: scaleY * 0.94 },
                    { easing: 'sineOut' })
                .to(0.035, { y: y + 1, angle: angle - 1, scaleX: scaleX * 0.98, scaleY: scaleY * 1.04 })
                .to(0.025, { y, angle, scaleX, scaleY }, { easing: 'sineOut' })
                .call(release)
                .start();
        };
        const absorb = (): void => {
            batch.absorb();
            this.flyQuickMergeBatch(run, incoming, { absorbing: true, done: combine });
        };
        cc.tween(machine)
            .to(0.05, { angle: angle - 5, scaleX: scaleX * 1.06, scaleY: scaleY * 1.06 })
            .to(0.05, { angle: angle + 5, scaleX: scaleX * 1.12, scaleY: scaleY * 1.12 })
            .to(0.05, { angle: angle - 3 })
            .to(0.05, { angle, scaleX: scaleX * 1.06, scaleY: scaleY * 1.06 })
            .call(() => this.advanceQuickMerge(run, absorb))
            .start();
    }

    private advanceQuickMerge(run: QuickMergeRun, next: () => void): void {
        if (this.quickMergeRun !== run) return;
        if (run.season !== this.mistDataModel.season || !this.mistDataModel.isOpen()) {
            this.recoverQuickMerge();
            return;
        }
        try {
            next();
        } catch {
            this.recoverQuickMerge();
        }
    }

    private createQuickMergeFlight(run: QuickMergeRun, pos: { x: number; y: number }, itemId: number): QuickMergeFlight {
        const world = this.getMistBoardCellWorldPosition(pos.x, pos.y);
        const sprite = world && this.createMistFogBagFlyIconCopyNode(itemId);
        if (!world || !sprite) throw new Error('一键合成棋子或格子缺失');
        // 拖尾与棋子共用飞行节点，确保粒子在棋子后面。
        const icon = new cc.Node('quickMergeFlight');
        icon.active = false;
        icon.parent = run.layer;
        sprite.parent = icon;
        sprite.zIndex = 1;
        return { icon, position: run.layer.convertToNodeSpaceAR(world) };
    }

    private async playQuickMergeTrail(run: QuickMergeRun, icon: cc.Node): Promise<void> {
        run.trails.add(icon);
        const canAttach = (): boolean => this.quickMergeRun === run && run.trails.has(icon) && cc.isValid(icon, true);
        const trail = await GameBoardEffect.showPooledPrefabEffect({
            parent: icon,
            prefabPath: ArtPath['FX_tongyongtw'].path,
            canAttach,
        });
        if (trail && canAttach() && cc.isValid(trail, true) && trail.parent === icon) {
            trail.setScale(0.8, 0.8);
            trail.zIndex = 0;
            trail.setSiblingIndex(0);
        }
    }

    private stopQuickMergeTrail(run: QuickMergeRun, icon: cc.Node): void {
        if (run.trails.delete(icon)) GameBoardEffect.stopPooledPrefabEffect(icon, ArtPath['FX_tongyongtw'].path);
    }

    private showQuickMergeLoading(run: QuickMergeRun): void {
        const loading = this.getChildByUrl('loading');
        if (!loading || loading.active) return;
        run.loading = loading;
        loading.active = true;
    }

    private hideQuickMergeLoading(run: QuickMergeRun): void {
        const loading = run.loading;
        run.loading = undefined;
        if (!loading || !cc.isValid(loading, true)) return;
        loading.active = false;
    }

    private playQuickMergeNozzleEffect(run: QuickMergeRun, nozzle: cc.Node, absorbing: boolean): void {
        const effect = absorbing ? ArtPath['FX_xichenqi_xi'] : ArtPath['FX_xichenqi_pen'];
        const current = { parent: nozzle, path: effect.path };
        run.nozzleEffect = current;
        void GameBoardEffect.showPooledPrefabEffect({
            parent: nozzle,
            prefabPath: effect.path,
            clipName: effect.clip,
            canAttach: () => this.quickMergeRun === run && run.nozzleEffect === current && cc.isValid(nozzle, true),
        }).catch(() => undefined);
    }

    private endQuickMergeSuction(run: QuickMergeRun, done: () => void): void {
        const current = run.nozzleEffect;
        const suction = ArtPath['FX_xichenqi_xi'];
        const animation = current?.path === suction.path && cc.isValid(current.parent, true)
            ? current.parent.getComponentInChildren(cc.Animation)
            : undefined;
        const endState = animation?.getAnimationState(suction.clip2);
        if (!endState) {
            // 关闭特效或尚未挂载时取消迟到的循环，不阻塞棋子落盘。
            this.stopQuickMergeNozzleEffect(run);
            return done();
        }
        const finish = (): void => {
            if (run.nozzleEffect !== current) return;
            this.stopQuickMergeNozzleEffect(run);
            done();
        };
        const onFinished = (_type: string, state: cc.AnimationState): void => {
            if (state === endState) finish();
        };
        const playEnd = (): void => {
            if (run.nozzleEffect !== current) return;
            this.advanceQuickMerge(run, () => {
                if (!cc.isValid(animation, true) || !animation.play(suction.clip2)) finish();
            });
        };
        current.detachEnd = () => {
            this.unschedule(playEnd);
            if (cc.isValid(animation)) animation.off(cc.Animation.EventType.FINISHED, onFinished);
        };
        animation.on(cc.Animation.EventType.FINISHED, onFinished);
        GameBoardEffect.setPooledPrefabForceStopCallback(animation.node, finish);
        // 回包和吸入期间已播放的时间都算在内，最短时长只限制吸气特效。
        const loop = animation.getAnimationState(suction.clip);
        if (loop && loop.time < 0.3) this.scheduleOnce(playEnd, 0.3 - loop.time);
        else playEnd();
    }

    private stopQuickMergeNozzleEffect(run: QuickMergeRun): void {
        const current = run.nozzleEffect;
        if (!current) return;
        run.nozzleEffect = undefined;
        current.detachEnd?.();
        GameBoardEffect.stopPooledPrefabEffect(current.parent, current.path);
    }

    private getQuickMergeFlightSpeed(run: QuickMergeRun, action: PieceAction, center: cc.Vec2): number {
        // 两个主题的显示首排都是第 0 行。取离吸口较远的一端，即使该格为空也能标定速度。
        let distance = 0;
        for (const x of [0, this.getMistBoardWidth() - 1]) {
            const world = this.getMistBoardCellWorldPosition(x, 0);
            if (!world) continue;
            const startPosition = run.layer.convertToNodeSpaceAR(world);
            distance = Math.max(distance, action.getFlightLength({ startPosition, endPosition: center }));
        }
        if (!(distance > 0)) throw new Error('一键合成首排坐标缺失');
        return distance / 0.6;
    }

    private flyQuickMergeBatch(
        run: QuickMergeRun,
        flights: QuickMergeFlight[],
        options: { absorbing: boolean; done: () => void },
    ): void {
        const { absorbing, done } = options;
        if (!flights.length) return this.advanceQuickMerge(run, done);
        const nozzle = this.getChildByUrl('quickMerge/button/nozzle');
        const center = run.layer.convertToNodeSpaceAR(nozzle.convertToWorldSpaceAR(cc.v2()));
        if (!absorbing) this.playQuickMergeNozzleEffect(run, nozzle, false);
        const stagger = Math.min(0.03, (absorbing ? 0.12 : 0.06) / flights.length);
        let remaining = flights.length;
        const finishOne = (): void => {
            if (--remaining !== 0) return;
            if (!absorbing) this.stopQuickMergeNozzleEffect(run);
            this.advanceQuickMerge(run, done);
        };
        flights.forEach(({ icon, position }, index) => {
            icon.active = true;
            void this.playQuickMergeTrail(run, icon).catch(() => this.stopQuickMergeTrail(run, icon));
            // 起飞错峰不改变速度，吸入和喷出共用本轮标定值。
            const action = icon.addComponent(PieceAction);
            if (!run.flightSpeed) run.flightSpeed = this.getQuickMergeFlightSpeed(run, action, center);
            const startPosition = absorbing ? position : center;
            const endPosition = absorbing ? center : position;
            action.play({
                startPosition,
                endPosition,
                settleStartPosition: absorbing
                    ? undefined
                    : this.touchMove.getBuildFlightEdgeStopPosition(startPosition, endPosition),
                linearScale: absorbing ? { from: 1, to: 0 } : { from: 0, to: 1 },
                startDelay: index * stagger,
                flightSpeed: run.flightSpeed,
                onComplete: () => {
                    if (this.quickMergeRun !== run) return;
                    this.stopQuickMergeTrail(run, icon);
                    if (absorbing) {
                        icon.active = false;
                        finishOne();
                        return;
                    }
                    // 在飞行副本上回弹，最后一枚回弹结束再显现正式棋子。
                    cc.tween(icon)
                        .to(0.05, { scaleX: 1.12, scaleY: 0.86 }, { easing: 'sineOut' })
                        .to(0.08, { scaleX: 0.96, scaleY: 1.08 }, { easing: 'sineOut' })
                        .to(0.07, { scaleX: 1, scaleY: 1 }, { easing: 'sineInOut' })
                        .call(finishOne)
                        .start();
                },
            });
        });
    }

    private recoverQuickMerge(): void {
        if (!this.quickMergeRun) return;
        const run = this.quickMergeRun;
        if (run.renderConfirmed && run.season === this.mistDataModel.season && this.mistDataModel.isOpen()) {
            try {
                run.renderConfirmed();
            } catch {
                return this.refreshBoardFromServer();
            }
            return this.finishQuickMerge();
        }
        this.refreshBoardFromServer();
    }

    private clearQuickMerge(): void {
        const run = this.quickMergeRun;
        if (!run) return;
        this.quickMergeRun = undefined;
        this.unschedule(this.recoverQuickMerge);
        const machine = run.machine;
        if (machine && cc.isValid(machine.node, true)) {
            cc.Tween.stopAllByTarget(machine.node);
            machine.node.y = machine.y;
            machine.node.angle = machine.angle;
            machine.node.setScale(machine.scaleX, machine.scaleY);
        }
        this.stopQuickMergeNozzleEffect(run);
        this.hideQuickMergeLoading(run);
        run.trails.forEach(icon => this.stopQuickMergeTrail(run, icon));
        run.layer.active = false;
        run.layer.destroy();
        this.setMistBoardShiftInteractionLocked(this.mistBoardShiftInteractionLocked);
    }

    private finishQuickMerge(): void {
        this.clearQuickMerge();
        this.scheduleCheckMistBoardDown();
        this.scheduleNearestMergeHint();
        this.resetMistIdleDigHintTimer();
    }

    private httpFogboarddig(gitemid: number) {
        if (
            this.mistRuntimeStopped ||
            this.quickMergeRun ||
            this.gameMistModel.boardRecovering ||
            this.mistBoardShadeCheckRequesting ||
            this.mistBoardShiftInteractionLocked
        ) {
            return;
        }
        if (this.pendingMistDigGitemids.has(gitemid)) {
            return;
        }
        const sourcePos = this.getBoardPosByGitemid(gitemid);
        if (!sourcePos) {
            return;
        }
        const sourceCell = this.gameMistModel.getBoard()?.[sourcePos.y]?.[sourcePos.x];
        if (!this.canCallMistFogboarddig(sourceCell)) {
            return;
        }
        const tools = this.gameMistModel.playerManager.getItemNum(Items.Shovel);
        if (tools <= this.pendingMistDigGitemids.size) {
            // 在途挖掘只预留工具，库存真正为零时才引导购买。
            if (tools === 0 && this.isMistClickHintBoard && this.node.activeInHierarchy) {
                if (UIManager.Instance.GetUIView(UIName.UIMistPack)) return;
                const pack = DataManager.getInstance().getModel<MistPackDataModel>(ModelName.MistPackData);
                if (pack?.theme === this.mistDataModel.activityId && pack.canShowDigPopup()) {
                    this.emitUI(UIEventName.UIActivity_openActivity, {
                        activityId: ActivityType.MistPack,
                        digBoardId: this.node.uuid,
                    });
                    return;
                }
            }
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text: this.isMist2 ? '工具不足，去完成更多订单吧！' : '铲子不足，完成订单可获得',
            });
            return;
        }

        const emptyPos = GameUtil.findNearestEmpty({
            startX: sourcePos.x,
            startY: sourcePos.y,
            board: this.gameMistModel.getBoard(),
            skipEmptyPos: (x, y) => this.gameMistModel.isPendingBoardActionCell(x, y),
        });
        const localBoardGitemids = new Set<number>(this.collectMistBoardGitemIds(this.gameMistModel.getBoard()));
        const reservedTargetKeys = new Set<string>();
        if (emptyPos && !Array.isArray(emptyPos)) {
            this.reserveMistDigTarget(reservedTargetKeys, emptyPos.x, emptyPos.y);
        }
        this.pendingMistDigGitemids.add(gitemid);
        if (this.isMist2) {
            this.playMistSound(SoundID.mistPickHit);
        }
        HttpManager.Instance.request<mistBroadResponse, { gitemid: number }>(
            {
                msgId: NetRequestCode.fogboarddig,
                param: { 'gitemid': gitemid },
            },
            response =>
                this._onFogboarddigSuccess({
                    sourceGitemid: gitemid,
                    localBoardGitemids,
                    digSourcePos: sourcePos,
                    reservedTargetKeys,
                    data: response,
                }),
            this._onFogboarddigFailed.bind(this, gitemid, reservedTargetKeys),
        );
    }

    private _onFogboarddigSuccess(options: FogboarddigSuccessOptions) {
        const { sourceGitemid, localBoardGitemids, digSourcePos, reservedTargetKeys, data } = options;
        this.reserveMistDigResponseTargets({ sourceGitemid, localBoardGitemids, data, targetKeys: reservedTargetKeys });
        const sourcePos = this.getBoardPosByGitemid(sourceGitemid);
        const sourceCell = sourcePos ? this.gameMistModel.getBoard()?.[sourcePos.y]?.[sourcePos.x] : undefined;
        const topNode = sourcePos ? this.getBoardTopCellNode(sourcePos.y, sourcePos.x) : undefined;
        if (sourceCell && topNode) {
            this.refreshMistMask({
                bottomMask: undefined,
                maskNum: topNode.getChildByName('maskNum'),
                cell: sourceCell,
                forceShowProgress: true,
            });
        }
        if (!this.pendingMistDigGitemids.has(sourceGitemid) || this.mistRuntimeStopped || !cc.isValid(this.node)) {
            this.releaseMistDigTargets(reservedTargetKeys);
            return;
        }
        if (data['task_point'] !== undefined) this.mistDataModel.updateDigProgress(data['task_point']);
        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
        GameBoardEffect.playMistDigEffect(this, topNode, {
            canPlay: () => this.canPlayMistSound() && this.pendingMistDigGitemids.has(sourceGitemid),
            onFinished: () => {
                if (
                    !this.pendingMistDigGitemids.delete(sourceGitemid) ||
                    this.mistRuntimeStopped ||
                    !cc.isValid(this.node)
                ) {
                    this.releaseMistDigTargets(reservedTargetKeys);
                    return;
                }
                try {
                    this.applyFogboarddigSuccess({ sourceGitemid, localBoardGitemids, digSourcePos, data });
                } finally {
                    this.releaseMistDigTargets(reservedTargetKeys);
                }
            },
        });
    }

    private _onFogboarddigFailed(sourceGitemid: number, reservedTargetKeys: Set<string>, response: ErrorResponse) {
        this.pendingMistDigGitemids.delete(sourceGitemid);
        this.releaseMistDigTargets(reservedTargetKeys);
        const sourcePos = this.getBoardPosByGitemid(sourceGitemid);
        if (sourcePos) {
            this.refreshMistMaskByPos(sourcePos.x, sourcePos.y);
        }
        this.scheduleCheckMistBoardDown();
        this._httpFailed(response);
    }

    private applyFogboarddigSuccess(options: ApplyFogboarddigSuccessOptions) {
        const { sourceGitemid, localBoardGitemids, digSourcePos, data } = options;
        if (Array.isArray(data['items'])) {
            this.gameMistModel.playerManager.setItemsBatch(data['items']);
            this.setMainUI();
        }
        //任务埋点 使用迷雾道具
        this.emitUI(UIEventName.UIGame_updataTask, {
            cate: Tasks.task8,
            num: 1,
        });
        const fogMaps = this.normalizeFogMaps(data['fog_maps']);
        const sourceMap = fogMaps.find((v: mapData) => Number(v['gitemid'] || 0) === sourceGitemid);
        const sourcePos =
            this.getBoardPosByGitemid(sourceGitemid) ||
            digSourcePos ||
            (sourceMap ? this.getBoardPosByFogMap(sourceMap) : undefined);
        // 收包时已同步背包，挖掘动画结束后只刷新显示，避免覆盖后续生成或取出的结果。
        this.playMistFogBagFly({ itemIds: data['fog_bag_array'], sourceX: sourcePos?.x, sourceY: sourcePos?.y });
        if (fogMaps.length === 0) {
            if (sourcePos) {
                this.refreshMistMaskByPos(sourcePos.x, sourcePos.y);
            }
            this.resetMistIdleDigHintTimer();
            this.scheduleCheckMistBoardDown();
            return;
        }
        const sourceCell = sourcePos ? this.gameMistModel.getBoard()?.[sourcePos.y]?.[sourcePos.x] : undefined;
        const sourceHealthCleared =
            !!sourceMap &&
            sourceMap['num'] !== undefined &&
            Number(sourceCell?.num || 0) > 0 &&
            Number(sourceMap['num'] || 0) <= 0;
        const sourceCleared = !!sourceMap && (this.isDeletedFogMap(sourceMap) || sourceHealthCleared);
        if (sourceHealthCleared && sourcePos) {
            this.touchMove.clearDragArtifactsForDeletedCell(sourcePos.x, sourcePos.y);
            const currentPos = this.gameMistModel.getCurrGamePos();
            if (currentPos[0] === sourcePos.x && currentPos[1] === sourcePos.y) {
                this.emitUI(UIEventName.UIGame_revokeSelect, false);
            }
        }
        const deleteList: PieceJsonPos[] = [];
        const deleteGitemids: number[] = [];
        const updateList: PieceJsonPos[] = [];
        fogMaps.forEach((v: mapData) => {
            const itemGitemid = Number(v['gitemid'] || 0);
            if (this.isDeletedFogMap(v)) {
                const delData = this.createDeletedPiecePosByFogMap(
                    v,
                    itemGitemid === sourceGitemid ? sourcePos : undefined,
                );
                if (delData) {
                    deleteList.push(delData);
                }
                if (itemGitemid) {
                    deleteGitemids.push(itemGitemid);
                }
                return;
            }

            const posData = this.createPiecePosByFogMap(v, itemGitemid === sourceGitemid ? sourcePos : undefined);
            if (!posData) {
                return;
            }
            const isSourceItem = itemGitemid === sourceGitemid;
            const isExistingLocalPiece =
                Number(posData.gitemid || 0) > 0 && localBoardGitemids.has(Number(posData.gitemid));
            const isVisibleNewItem = !isExistingLocalPiece && posData.item !== 0 && Number(posData.mask) === 0;
            if (isExistingLocalPiece) {
                posData.playCreateRevealTween = false;
            }
            updateList.push(posData);
            if (
                sourcePos &&
                !isSourceItem &&
                isVisibleNewItem &&
                (sourcePos.x !== posData.x || sourcePos.y !== posData.y)
            ) {
                const transitionKey = `${posData.y}-${posData.x}`;
                const queued = this.touchMove.queueBuildTransitionFromCell({
                    sourceX: sourcePos.x,
                    sourceY: sourcePos.y,
                    targetX: posData.x,
                    targetY: posData.y,
                    finishCallback: () => this.finishMistDigFlyTransition(transitionKey),
                    options: { onArrived: () => this.playMistSound(SoundID.build) },
                });
                if (queued) {
                    this.addMistDigFlyTransition(transitionKey);
                }
            }
        });
        this.syncMistMapsFromFogMaps(fogMaps);
        if (deleteGitemids.length > 0) {
            this.gameMistModel.playerManager.clearIdTimestamp(
                deleteGitemids.map(id => this.gameMistModel.playerManager.getGitemTimerId(id)),
            );
        }
        if (sourceCleared && sourcePos) {
            this.revealMistNeighborMasks(sourcePos.x, sourcePos.y);
        }
        if (updateList.length > 0) {
            // Keep delete and create in one refresh so the queued fly transition can bind the new target node before completion.
            this.emitUI(UIEventNameM.GAMECHANGE, {
                data: deleteList.concat(updateList),
                cate: PieceActionType.Create,
                auto: false,
            });
        } else if (deleteList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, { data: deleteList, cate: PieceActionType.Del, auto: false });
        }
        this.handleMistCollectionFogMaps(fogMaps);
        this.scheduleCheckMistBoardDown();
    }

    private httpMoveMistBoardDown() {
        if (
            this.gameMistModel.boardRecovering ||
            this.hasReachedMistBoardBottom() ||
            this.pendingMistDigGitemids.size > 0 ||
            this.gameMistModel.pendingBagRequests.size > 0 ||
            !!this.gameMistModel.pendingSellRequest ||
            this.mistBoardShadeCheckRequesting
        ) {
            return;
        }
        this.mistBoardShadeCheckRequesting = true;
        this.setMistBoardShiftInteractionLocked(true);
        HttpManager.Instance.request<mistBroadResponse, {}>(
            {
                msgId: NetRequestCode.fogboardshadecheck,
                param: {},
            },
            this._onMistBoardDownSuccess.bind(this),
            this._onMistBoardDownFailed.bind(this),
        );
    }

    private _onMistBoardDownSuccess(data: mistBroadResponse) {
        this.mistBoardShadeCheckRequesting = false;
        if (this.mistRuntimeStopped || !cc.isValid(this.node)) {
            this.setMistBoardShiftInteractionLocked(false);
            return;
        }
        try {
            this.MistBoardDownSuccess(data, () => this.setMistBoardShiftInteractionLocked(false));
        } catch (error) {
            this.setMistBoardShiftInteractionLocked(false);
            throw error;
        }
    }

    private _onMistBoardDownFailed(response: ErrorResponse) {
        this.mistBoardShadeCheckRequesting = false;
        this.setMistBoardShiftInteractionLocked(false);
        if (this.mistRuntimeStopped || !cc.isValid(this.node)) {
            return;
        }
        this._httpFailed(response);
    }

    MistBoardDownSuccess(data: mistBroadResponse, onFinished?: () => void) {
        this.setBag({
            bagNum: data['fog_bag_count'],
            bagId: data['fog_bag_id'],
        });
        const mistBoardDownRowCount = 2;
        const fogBagItemIds = (Array.isArray(data['fog_bag_array']) ? data['fog_bag_array'] : [])
            .map(Number)
            .filter(itemId => itemId > 0);
        const fogBagSourceWorldPositions = this.collectMistBoardDownFogBagSourceWorldPositions(
            fogBagItemIds,
            mistBoardDownRowCount,
        );
        this.playMistFogBagFly({ itemIds: fogBagItemIds, sourceWorldPositions: fogBagSourceWorldPositions });
        if (data['board_index'] !== undefined && data['board_index'] !== null) {
            this.gameMistModel.setBoardIndex(data['board_index']);
        }
        const fogMaps = this.normalizeFogMaps(data['fog_maps']);
        if (fogMaps.length === 0) {
            this.resetMistIdleDigHintTimer();
            onFinished?.();
            if (this.isMistClickHintBoard) this.scheduleNearestMergeHint();
            return;
        }

        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
        this.mistMaskRefreshVersion++;
        const appendRows = this.buildMistBoardDownInsertRows(fogMaps);
        const finalBoard = this.buildMistBoardByFogMaps(this.getActiveFogMaps(fogMaps));
        const collectionProducedItems: MistCollectionProducedItem[] = [];
        const insertStartY = this.gameMistModel.boardRowsReversed
            ? this.gameMistModel.getBoard().length - mistBoardDownRowCount
            : 0;
        appendRows.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (Number(cell.item || 0) > 0 && Number(cell.mask) === 0 && Number(cell.shade) === 0) {
                    collectionProducedItems.push({
                        itemId: Number(cell.item),
                        x,
                        y: y + insertStartY,
                        mask: Number(cell.mask),
                        shade: Number(cell.shade),
                    });
                }
            });
        });
        this.moveMistBoardDown({
            rowCount: mistBoardDownRowCount,
            insertRows: appendRows,
            animDuration: 0.4,
            onFinished,
            finalBoard,
        });
        this.applyMistFinalFogMaps(fogMaps);
        this.handleMistCollectionProducedItems(collectionProducedItems);
        this.mistBoardShift.clearGameChangeSelectedPos();
        this.scheduleNearestMergeHint();
        this.resetMistIdleDigHintTimer();
    }

    setBoardIndex() {
        this.getChildByUrl('Label/length').getComponent(cc.Label).string =
            `${(this.gameMistModel.boardIndex / 6) * 100 + 800}M`;
    }

    setBag(data?: { bagNum: number; bagId: number }) {
        if (data) {
            this.gameMistModel.setBagNum(data.bagNum);
            this.gameMistModel.setBagId(data.bagId);
        }
        const bagNode = this.getChildByUrl('Bag');
        if (!bagNode) {
            return;
        }
        const bagNum = this.gameMistModel.bagNum;
        const bagId = this.gameMistModel.bagId;

        if (bagNum > 0 && bagId !== 0) {
            bagNode.active = true;
            this.getChildByUrl('Bag/NumBg/num').getComponent(cc.Label).string = bagNum.toString();
            const spriteFrame = this.getItemSpriteFrame(this.gameMistModel.TbItem.get(bagId));
            const iconNode = this.getChildByUrl('Bag/icon');
            iconNode.active = !!spriteFrame;
            if (spriteFrame) {
                iconNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }
        } else {
            bagNode.active = false;
        }
    }

    setMainUI() {
        this.setShovel();
        this.setMistTopHideItems();
        const currentRewardId = (this.gameMistModel.reward || []).reduce(
            (maxId, id) => Math.max(maxId, Number(id) || 0),
            0,
        );
        const rewardId = currentRewardId + 1;
        const currentRewardData = this.gameMistModel.jsonService.getTbFogRewardData(currentRewardId);
        const rewardData = this.gameMistModel.jsonService.getTbFogRewardData(rewardId);
        const curPoint = Number(this.gameMistModel.point) || 0;
        const rewardPoint = Number(rewardData?.point) || 0;
        const tierStartPoint = Number(currentRewardData?.ttl_point) || 0;
        const tierId = Number(rewardData?.id || currentRewardData?.id || 0);
        const oldPoint = Number(localStorage.getItem(this.mistPointLocalStorageKey) || 0) || 0;
        localStorage.setItem(this.mistPointLocalStorageKey, curPoint.toString());

        this.playMistPointProgressTween({
            localStoragePoint: oldPoint,
            point: curPoint,
            rewardPoint,
            tierStartPoint,
            tierId,
            isMaxLevel: !!currentRewardData && !rewardData,
        });
    }
    setShovel() {
        this.getChildByUrl('Label/itemNum').getComponent(cc.Label).string = this.gameMistModel.playerManager
            .getItemNum(Items.Shovel)
            .toString();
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

    private getMistTopHideNumberConfig(itemId: number) {
        const effectConfig = this.getMistRewardEffectConfig(itemId);
        if (!effectConfig) {
            return undefined;
        }
        return {
            path: `${effectConfig.destPath}/Bg/num`,
            formatter: (value: number) => util.formatToWan(Math.round(value)),
        };
    }

    private setMistTopHideItemNumber(itemId: number, value: number, rolling: boolean) {
        const config = this.getMistTopHideNumberConfig(itemId);
        if (!config) {
            return;
        }
        if (rolling) {
            this.setRollingItemLabel(config.path, value, config.formatter);
            return;
        }
        this.setImmediateItemLabel(config.path, value, config.formatter);
    }

    private prepareMistTopHideRewardNumbers(showItems: itemsData[]) {
        if (this.activeTopHideRewardFlights > 0 || this.topHideHideCallback) {
            return;
        }

        const rewardGainMap = new Map<number, number>();
        showItems.forEach(item => {
            const itemId = Number(item?.['id'] || 0);
            if (!this.getMistRewardEffectConfig(itemId)) {
                return;
            }
            rewardGainMap.set(itemId, (rewardGainMap.get(itemId) || 0) + Math.max(0, Number(item?.['num'] || 0)));
        });
        [Items.Power, Items.Coin, Items.Gem].forEach(itemId => {
            const latestNum = this.gameMistModel.playerManager.getItemNum(itemId);
            const startNum = Math.max(0, latestNum - (rewardGainMap.get(itemId) || 0));
            this.setMistTopHideItemNumber(itemId, startNum, false);
        });
    }

    private playMistRewardArriveMergeEffect(destNode: cc.Node) {
        if (!destNode || !cc.isValid(destNode)) {
            return;
        }

        const effectAnchor = new cc.Node('mistRewardHecheng2');
        destNode.addChild(effectAnchor);
        effectAnchor.setPosition(0, 0);
        effectAnchor.zIndex = LayerZIndex.GameProxy;
        effectAnchor.setSiblingIndex(destNode.childrenCount - 1);
        const destroyAnchor = () => {
            if (cc.isValid(effectAnchor)) {
                effectAnchor.destroy();
            }
        };
        void GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectAnchor,
            prefabPath: ArtPath['FX_hecheng2'].path,
            clipName: ArtPath['FX_hecheng2'].clip,
            onFinished: destroyAnchor,
            fallbackDuration: 0.8,
            onNodeReady: effectNode => {
                effectNode.setPosition(0, 0);
                effectNode.setScale(1, 1);
                effectNode.setSiblingIndex(effectAnchor.childrenCount - 1);
            },
        });
    }

    private onMistTopHideRewardArrived(itemId: number, rewardNum: number, destNode: cc.Node) {
        if (!cc.isValid(this.node)) {
            return;
        }

        this.playMistRewardArriveMergeEffect(destNode);
        const numberConfig = this.getMistTopHideNumberConfig(itemId);
        if (!numberConfig) {
            return;
        }
        const state = this.itemNumberRollStates[numberConfig.path];
        const currentTarget =
            state?.target ?? Math.max(0, this.gameMistModel.playerManager.getItemNum(itemId) - rewardNum);
        const latestNum = this.gameMistModel.playerManager.getItemNum(itemId);
        this.setMistTopHideItemNumber(itemId, Math.min(latestNum, currentTarget + rewardNum), true);
    }

    private setMistTopHideItems() {
        if (this.activeTopHideRewardFlights <= 0 && !this.topHideHideCallback) {
            this.setMistTopHideItemNumber(Items.Power, this.gameMistModel.playerManager.getItemNum(Items.Power), false);
            this.setMistTopHideItemNumber(Items.Coin, this.gameMistModel.playerManager.getItemNum(Items.Coin), false);
            this.setMistTopHideItemNumber(Items.Gem, this.gameMistModel.playerManager.getItemNum(Items.Gem), false);
        }
        ['topHide/itemNum/Bg/add', 'topHide/itemNum2/Bg/add', 'topHide/itemNum3/Bg/add'].forEach(path => {
            const addNode = this.getChildByUrl(path);
            if (addNode) {
                addNode.active = false;
            }
        });
    }

    private setMistTopHideVisible(visible: boolean) {
        const topHide = this.getChildByUrl('topHide');
        if (topHide && cc.isValid(topHide)) {
            topHide.active = visible;
        }
    }

    private beginMistTopHideRewardFlight() {
        if (this.topHideHideCallback) {
            this.unschedule(this.topHideHideCallback);
            this.topHideHideCallback = undefined;
        }
        this.activeTopHideRewardFlights++;
        this.setMistTopHideVisible(true);
    }

    private finishMistTopHideRewardFlight() {
        this.activeTopHideRewardFlights = Math.max(0, this.activeTopHideRewardFlights - 1);
        if (this.activeTopHideRewardFlights > 0) {
            return;
        }

        this.topHideHideCallback = () => {
            this.topHideHideCallback = undefined;
            if (this.activeTopHideRewardFlights <= 0) {
                this.setMistTopHideVisible(false);
                this.setMistTopHideItems();
            }
        };
        this.scheduleOnce(this.topHideHideCallback, 1);
    }

    private playMistPointProgressTween(options: MistPointProgressTweenOptions) {
        const { localStoragePoint, point, rewardPoint, tierStartPoint, tierId, isMaxLevel } = options;
        const pointLabel = this.getChildByUrl('Label/point').getComponent(cc.Label);
        const fillRangeLabel = this.getChildByUrl('Label/fillRange').getComponent(cc.Label);
        const progressSprite = this.getChildByUrl('stgh_jdt_l_on').getComponent(cc.Sprite);
        const startPoint = Math.max(0, Math.floor(localStoragePoint));
        const endPoint = Math.max(0, Math.floor(point));
        const startTierPoint = this.getMistTierPoint(startPoint, tierStartPoint, rewardPoint);
        const endTierPoint = this.getMistTierPoint(endPoint, tierStartPoint, rewardPoint);
        const startProgress = this.getMistPointProgress(startTierPoint, rewardPoint);
        const endProgress = this.getMistPointProgress(endTierPoint, rewardPoint);

        if (this.mistPointProgressTweenState) {
            cc.Tween.stopAllByTarget(this.mistPointProgressTweenState);
            this.mistPointProgressTweenState = null;
        }

        pointLabel.string = tierId.toString();
        this.getChildByUrl('btnScore').active = !isMaxLevel;
        if (isMaxLevel) {
            fillRangeLabel.string = '已满级';
            progressSprite.fillRange = 1;
            return;
        }
        if (startPoint >= endPoint) {
            fillRangeLabel.string = `${endTierPoint}/${rewardPoint}`;
            progressSprite.fillRange = endProgress;
            return;
        }

        fillRangeLabel.string = `${startTierPoint}/${rewardPoint}`;
        progressSprite.fillRange = startProgress;

        this.mistPointProgressTweenState = { ratio: 0 };
        cc.tween(this.mistPointProgressTweenState)
            .to(
                1,
                { ratio: 1 },
                {
                    easing: 'linear',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        const currentPoint = Math.round(startPoint + (endPoint - startPoint) * nextRatio);
                        const currentTierPoint = this.getMistTierPoint(currentPoint, tierStartPoint, rewardPoint);
                        const currentProgress = this.getMistPointProgress(currentTierPoint, rewardPoint);
                        fillRangeLabel.string = `${currentTierPoint}/${rewardPoint}`;
                        progressSprite.fillRange = currentProgress;
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                fillRangeLabel.string = `${endTierPoint}/${rewardPoint}`;
                progressSprite.fillRange = endProgress;
                this.mistPointProgressTweenState = null;
            })
            .start();
    }

    private getMistTierPoint(totalPoint: number, tierStartPoint: number, maxPoint: number) {
        if (maxPoint <= 0) {
            return 0;
        }
        return Math.max(0, Math.min(Math.floor(totalPoint) - tierStartPoint, maxPoint));
    }

    private getMistPointProgress(point: number, maxPoint: number) {
        if (maxPoint <= 0) {
            return 0;
        }
        return Math.max(0, Math.min(point / maxPoint, 1));
    }
}
