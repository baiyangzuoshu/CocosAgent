import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import ErrorMessage from '../ErrorMessage';
import {
    ServiceName,
    ChessType,
    GuideTriggerCartMergeID,
    GuideTriggerAnimalCoinMergeID,
    GuideTriggerFoodMergeID,
    ItemCate,
    NetRequestCode,
    UIEventNameM,
    Items,
    PieceActionType,
    ModelName,
    Tasks,
    SoundID,
} from '../Config/Constant';
import { UIEventName, UIControllerName } from '../Config/UIEventName';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import type {
    BoardBuildTransition,
    clipperRequest,
    ErrorResponse,
    mapData,
    mergeRequest,
    PieceEmitType,
    PieceJson,
    PieceJsonPos,
    successResponse,
} from '../Config/types';
import type GameDataModel from '../DataModel/GameDataModel';
import type GameMistDataModel from '../DataModel/GameMistDataModel';
import DataManager from '../Manager/DataManager';
import type MapDataModel from '../DataModel/MapDataModel';
import GameUtil from './GameUtil';
import type BakingContestDataModel from '../DataModel/BakingContestDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import GameBoardCellFactory from './GameBoardCellFactory';
import TimeoutManager from '../../FrameWork/manager/TimeoutManager';
//import { createGameMergeIceGuideTestResponse, isGameMergeIceGuideTestEnabled } from "../../tests/GameMergeIceGuideTest"

/**
 * `PieceCreate` 负责“棋盘格子变化”的网络请求与事件封装：
 * - 拖拽结束后，根据目标格/源格数据决定是 `merge`(合成) 还是 `move`(交换位置)
 * - 根据服务器回包构造 `PieceJsonPos` 列表，并通过 `UIEventNameM.GAMECHANGE` 通知 `GameCreate.gameChange()`
 * - 同时处理“选中框”的切换，以及 `PlayerManager` 当前聚焦坐标的更新
 *
 * 注意：
 * - 这里不直接更新棋盘 UI；UI 与 `board` 数据的最终落地都在 `GameCreate.gameChange()`
 * - `cate` 的含义需要与 `GameCreate.gameChange()` 保持一致：0拖动、1合成、2创建、3删除
 */
export type GameCreateType = 'normal' | 'mist';
export type GameRuntimeDataModel = GameDataModel | GameMistDataModel;

type MoveRequestContext = {
    requestId: number;
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    sourceGuid: number;
    targetGuid: number;
    sourceCell: PieceJson;
    targetCell: PieceJson;
    callbacks?: MoveRequestCallbacks;
};

type MergeRequestContext = {
    requestId: number;
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    sourceCell: PieceJson;
    targetCell: PieceJson;
    timerGitemids: number[];
    guideMergeId?: number;
    guideTriggerMergeId?: number;
    callbacks?: MoveRequestCallbacks;
};

type ClipperGemRequestContext = {
    sourceX: number;
    sourceY: number;
    oldGitemid: number;
    destGuids: number[];
    oldBoard: PieceJson[][];
    timerGitemids: number[];
    clearDestinationMasks: boolean;
    maskChanges: { x: number; y: number; previousMask: number }[];
};

type MovePiecePosOptions = {
    piece: PieceJson;
    destinationCell: PieceJson;
    x: number;
    y: number;
    guid: number;
    serverItem?: mapData;
};

type MistMergeResultPieceOptions = {
    addList: PieceJsonPos[];
    itemId: number;
    x?: number;
    y?: number;
};

type MistMergeBuildTransitionsOptions = {
    source: PieceJsonPos;
    targets: PieceJsonPos[];
    sourceX?: number;
    sourceY?: number;
};

type PrivateEmitOptions = {
    dataPrivate: PieceEmitType['dataPrivate'] & {
        bubbleGuideTargetGuid?: number;
        iceGuideTargetGitemid?: number;
        iceGuideTargetGuid?: number;
    };
    auto?: boolean;
    mergeBuildTransition?: BoardBuildTransition;
    extraList?: PieceJsonPos[];
    mergeBuildTransitions?: BoardBuildTransition[];
    mistCollectionFogMaps?: mapData[];
    userOperation?: boolean;
};

export type MoveRequestCallbacks = {
    onOptimisticApplied?: (requestId: number) => void;
    onResolved?: (requestId: number, success: boolean) => void;
};

export default class PieceCreate extends UIComponent {
    /** 拖拽/点击逻辑组件（负责触发 `UIEventNameM.GAMECHANGE`） */
    /** 玩家运行态数据（board、聚焦坐标等） */
    private playerManager = PlayerManager.getInstance();
    /** 配表：道具（tbItem） */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    /** 配表：棋盘格子（tbBoard），用于 pos -> guid 的反查 */
    private TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBoardData(); //棋盘表

    private TbGeneratorData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData(); //生成器表

    public _TimeoutManager = TimeoutManager.getInstance();

    gameModel: GameRuntimeDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    gameCreateType: GameCreateType = 'normal';
    private mergeRequestCode = NetRequestCode.merge;
    private moveequestCode = NetRequestCode.move;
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

    private normalizeResponseMaps(raw: unknown): mapData[] {
        if (this.gameCreateType === 'normal') {
            return (this.gameModel as GameDataModel).normalizeMapDataList(raw);
        }
        return (this.gameModel as GameMistDataModel).normalizeMapDataPatchList(raw);
    }

    /** 目标格（拖拽落点）的棋盘数据引用（来自 board[newY][newX]） */
    newNode?: PieceJson;
    /** 源格（拖拽起点）的棋盘数据引用（来自 board[oldY][oldX]） */
    oldNode?: PieceJson;
    /** 目标格坐标 */
    newX?: number;
    newY?: number;
    /** 源格坐标 */
    oldX?: number;
    oldY?: number;
    private boardRequestIdSeed = 0;
    private pendingMoveRequests = new Map<number, MoveRequestContext>();
    private pendingMergeRequests = new Map<number, MergeRequestContext>();

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_clipperSkinHttp, this.clipperSkinHttp, this);
        this.addUIEventListener(UIEventName.UIGame_universalSkinHttp, this.universalSkinHttp, this);

        this.addUIEventListener(UIEventName.PieceCreate_privateEmit, this.privateEmitCB, this);
        this.addUIEventListener(UIEventName.PieceCreate_pieveAdd, this.pieveAdd, this);
        this.addUIEventListener(UIEventName.PieceCreate_pieveDel, this.pieveDel, this);
    }

    init(gameModel: GameRuntimeDataModel, gameCreateType: GameCreateType = 'normal') {
        this.gameModel = gameModel;
        this.gameCreateType = gameCreateType;
        this.TbItem = this.getItemTable(gameCreateType);
        this.TbGeneratorData = this.getGeneratorTable(gameCreateType);
        this.TbBoardData = gameModel.TbBoardData;
        this.mergeRequestCode = gameCreateType === 'mist' ? NetRequestCode.fogboardmerge : NetRequestCode.merge;
        this.moveequestCode = gameCreateType === 'mist' ? NetRequestCode.fogboardmove : NetRequestCode.move;
    }

    protected onDestroy(): void {
        this.clearPendingMoveRequests();
        super.onDestroy();
    }

    public hasPendingMoveOrMerge(): boolean {
        return this.pendingMoveRequests.size > 0 || this.pendingMergeRequests.size > 0;
    }

    public clearPendingMoveRequests() {
        this.pendingMoveRequests.clear();
        this.pendingMergeRequests.clear();
        if (this.gameCreateType === 'normal') {
            (this.gameModel as GameDataModel).clearAllPendingMoveBoardCells();
        }
    }

    private getBoardGuidByCoord(x: number, y: number) {
        let dest = 0;
        this.TbBoardData.forEach((v, i) => {
            if (v.pos === `${y}-${x}`) {
                dest = i;
            }
        });
        return dest;
    }

    private createMovePiecePos(data: MovePiecePosOptions): PieceJsonPos {
        const { piece, destinationCell, x, y, guid, serverItem } = data;
        return {
            x,
            y,
            item: Number(serverItem?.['id'] ?? piece.item ?? 0),
            mask: Number(destinationCell.mask || 0),
            guid: Number(serverItem?.['guid'] ?? serverItem?.['board_id'] ?? guid),
            gitemid: Number(serverItem?.['gitemid'] ?? piece.gitemid ?? 0),
            num: Number(serverItem?.['num'] ?? piece.num ?? 0),
            state: Number(serverItem?.['state'] ?? piece.state ?? 0),
            end_time: Number(serverItem?.['end_time'] ?? piece.end_time ?? 0),
            type: Number(serverItem?.['type'] ?? piece.type ?? 0),
            shade: destinationCell.shade,
        };
    }

    private createMoveDataPrivate(
        context: MoveRequestContext,
        data?: successResponse,
        optimisticMove: boolean = false,
    ): PieceEmitType['dataPrivate'] {
        const responseMaps = this.normalizeResponseMaps(
            this.gameCreateType === 'mist' ? data?.['fog_maps'] : data?.['show_maps'],
        );
        const sourceServerItem = responseMaps?.find(
            (item: mapData) =>
                Number(item['gitemid'] || 0) === Number(context.sourceCell.gitemid || 0) &&
                Number(item['id'] || 0) !== 0,
        );
        const targetServerItem = context.targetCell.gitemid
            ? responseMaps?.find(
                  (item: mapData) => Number(item['gitemid'] || 0) === Number(context.targetCell.gitemid || 0),
              )
            : undefined;
        return {
            newj: this.createMovePiecePos({
                piece: context.sourceCell,
                destinationCell: context.targetCell,
                x: context.targetX,
                y: context.targetY,
                guid: context.targetGuid,
                serverItem: sourceServerItem,
            }),
            oldj: this.createMovePiecePos({
                piece: context.targetCell,
                destinationCell: context.sourceCell,
                x: context.sourceX,
                y: context.sourceY,
                guid: context.sourceGuid,
                serverItem: targetServerItem,
            }),
            newX: context.targetX,
            newY: context.targetY,
            cate: PieceActionType.Move,
            optimisticMove,
            skipMoveSideEffects: optimisticMove,
        };
    }

    private createMoveRollbackDataPrivate(context: MoveRequestContext): PieceEmitType['dataPrivate'] {
        return {
            newj: this.createMovePiecePos({
                piece: context.sourceCell,
                destinationCell: context.sourceCell,
                x: context.sourceX,
                y: context.sourceY,
                guid: context.sourceGuid,
            }),
            oldj: this.createMovePiecePos({
                piece: context.targetCell,
                destinationCell: context.targetCell,
                x: context.targetX,
                y: context.targetY,
                guid: context.targetGuid,
            }),
            newX: context.sourceX,
            newY: context.sourceY,
            cate: PieceActionType.Move,
            skipMoveSideEffects: true,
        };
    }

    private beginConcurrentMove(context: MoveRequestContext) {
        this.pendingMoveRequests.set(context.requestId, context);
        if (this.gameCreateType === 'normal') {
            (this.gameModel as GameDataModel).reservePendingMoveBoardCells(context.requestId, [
                { x: context.sourceX, y: context.sourceY },
                { x: context.targetX, y: context.targetY },
            ]);
        }
        context.callbacks?.onOptimisticApplied?.(context.requestId);
        if (this.pendingMoveRequests.get(context.requestId) !== context) {
            return context.requestId;
        }
        this.privateEmit({ dataPrivate: this.createMoveDataPrivate(context, undefined, true) });
        if (this.pendingMoveRequests.get(context.requestId) !== context) {
            return context.requestId;
        }
        HttpManager.Instance.request<successResponse, mergeRequest>(
            {
                msgId: this.moveequestCode,
                param: { 'source': context.sourceCell.gitemid, 'dest': context.targetGuid },
            },
            response => this._onmoveSuccess(response, context),
            response => this._onmoveFailed(response, context),
        );
        return context.requestId;
    }

    private finishConcurrentMove(context: MoveRequestContext) {
        if (this.pendingMoveRequests.get(context.requestId) !== context) {
            return false;
        }
        this.pendingMoveRequests.delete(context.requestId);
        if (this.gameCreateType === 'normal') {
            (this.gameModel as GameDataModel).clearPendingMoveBoardCells(context.requestId);
        }
        return true;
    }

    private beginConcurrentMerge(context: MergeRequestContext) {
        context.guideMergeId = this.getActiveGuideIdForMergeRequest();
        context.guideTriggerMergeId = this.getActiveGuideTriggerIdForMergeRequest();
        this.pendingMergeRequests.set(context.requestId, context);
        if (this.gameCreateType === 'normal') {
            (this.gameModel as GameDataModel).reservePendingMoveBoardCells(context.requestId, [
                { x: context.sourceX, y: context.sourceY },
                { x: context.targetX, y: context.targetY },
            ]);
        }
        context.callbacks?.onOptimisticApplied?.(context.requestId);
        const activeGuideId = context.guideTriggerMergeId || context.guideMergeId;
        if (activeGuideId) {
            this.emitUI(UIEventName.UIGameGuide_MergeRequestStarted, {
                requestId: context.requestId,
                guideId: activeGuideId,
                isTrigger: Number(context.guideTriggerMergeId || 0) > 0,
                sourceX: context.sourceX,
                sourceY: context.sourceY,
                targetX: context.targetX,
                targetY: context.targetY,
            });
        }
        const isIceMerge =
            Number(context.sourceCell.type) === ChessType.ice || Number(context.targetCell.type) === ChessType.ice;
        if (isIceMerge) {
            SoundManager.Instance.PlaySound(SoundID.ice);
        } else {
            this.playMergeLevelSound(context.targetCell.item);
        }
        const finishBakingScore =
            this.gameCreateType === 'normal'
                ? DataManager.getInstance()
                      .getModel<BakingContestDataModel>(ModelName.BakingContestData)
                      ?.beginBoardScoreSource({ x: context.targetX, y: context.targetY })
                : undefined;
        HttpManager.Instance.request<successResponse, mergeRequest>(
            {
                msgId: this.mergeRequestCode,
                param: { 'source': context.sourceCell.gitemid, 'dest': context.targetCell.gitemid },
            },
            data => {
                finishBakingScore?.(
                    data['cake_notify'] === 1 && this.pendingMergeRequests.get(context.requestId) === context,
                );
                return this.gameCreateType === 'mist'
                    ? this._onMistmergeSuccess(data, context)
                    : this._onmergeSuccess(data, context);
            },
            response => {
                finishBakingScore?.(false);
                this._onMergeFailed(response, context);
            },
        );
        return context.requestId;
    }

    private finishConcurrentMerge(context: MergeRequestContext) {
        if (this.pendingMergeRequests.get(context.requestId) !== context) {
            return false;
        }
        this.pendingMergeRequests.delete(context.requestId);
        if (this.gameCreateType === 'normal') {
            (this.gameModel as GameDataModel).clearPendingMoveBoardCells(context.requestId);
        }
        return true;
    }

    privateEmitCB(data: PieceEmitType) {
        this.privateEmit({
            dataPrivate: data.dataPrivate,
            auto: data.auto,
            mergeBuildTransition: data.mergeBuildTransition,
            mergeBuildTransitions: data.mergeBuildTransitions,
            userOperation: data.userOperation === true,
        });
    }

    private getMergeUpdateItemId(itemId: number) {
        const update = Number(this.TbItem.get(itemId)?.update || 0);
        return update > 0 ? update : 0;
    }

    // private runGameMergeIceGuideTest(context: MergeRequestContext) {
    //     if (this.gameCreateType !== "normal" || !isGameMergeIceGuideTestEnabled()) {
    //         return false
    //     }

    //     const gameModel = this.gameModel as GameDataModel
    //     const iceConfig = Array.from(gameModel.TbIce.values()).find(config => Number(config.time || 0) > 0)
    //     const response = iceConfig ? createGameMergeIceGuideTestResponse({
    //         mergedItemId: this.getMergeUpdateItemId(context.targetCell.item),
    //         sourceGuid: Number(context.sourceCell.guid || this.getBoardGuidByCoord(context.sourceX, context.sourceY)),
    //         sourceGitemid: Number(context.sourceCell.gitemid || 0),
    //         targetGuid: Number(context.targetCell.guid || this.getBoardGuidByCoord(context.targetX, context.targetY)),
    //         targetGitemid: Number(context.targetCell.gitemid || 0),
    //         iceItemId: Number(iceConfig.id || 0),
    //         iceDuration: Number(iceConfig.time || 0),
    //         serverTime: this.playerManager.getCurrentServerTime(),
    //     }) : undefined

    //     this.scheduleOnce(() => {
    //         if (response) {
    //             this._onmergeSuccess(response, context)
    //             return
    //         }
    //         this._onMergeFailed({
    //             msgId: "game.mergeIceGuideTest",
    //             msg: "冰冻棋子测试配置无效",
    //         }, context)
    //     }, 0)
    //     return true
    // }

    private getMergeLevelSoundId(level: number) {
        if (level > 8) {
            return SoundID.level8;
        }
        switch (level) {
            case 1:
                return SoundID.level1;
            case 2:
                return SoundID.level2;
            case 3:
                return SoundID.level3;
            case 4:
                return SoundID.level4;
            case 5:
                return SoundID.level5;
            case 6:
                return SoundID.level6;
            case 7:
                return SoundID.level7;
            case 8:
                return SoundID.level8;
            default:
                return undefined;
        }
    }

    private playMergeLevelSound(itemId: number) {
        const level = Number(this.TbItem.get(itemId)?.level || 0);
        // 赶海三种资源另有真正的 0 级，合成时同样使用原音阶的 do。
        const isMistBaseResource =
            this.gameCreateType === 'mist' && (itemId === 410000 || itemId === 420000 || itemId === 430000);
        const soundId = isMistBaseResource ? SoundID.level1 : this.getMergeLevelSoundId(level);
        if (soundId) {
            SoundManager.Instance.PlaySound(soundId);
        }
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

    private isMistSameCate11Or13Item(itemId: number) {
        if (this.gameCreateType !== 'mist') {
            return false;
        }
        const cate = Number(this.TbItem.get(itemId)?.cate || 0);
        return this.isMistCate11Like(cate) || cate === ItemCate.eaten;
    }

    private getClipperDest(x: number, y: number, board: PieceJson[][]) {
        const skipPendingOrderCell =
            this.gameCreateType === 'normal'
                ? (emptyX: number, emptyY: number) =>
                      (this.gameModel as GameDataModel).isPendingBoardActionCell(emptyX, emptyY)
                : undefined;
        const findItem = GameUtil.findNearestEmpty({
            startX: x,
            startY: y,
            board,
            num: 1,
            skipEmptyPos: skipPendingOrderCell,
        });
        return findItem && !Array.isArray(findItem) ? findItem : null;
    }

    private getBoardCoordByGuid(guid: number) {
        const pos = this.TbBoardData.get(guid)?.pos;
        if (!pos) {
            return undefined;
        }
        const [y, x] = pos.split('-').map(Number);
        return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined;
    }

    private createClipperGemRequestContext(
        destGuids: number[],
        clearDestinationMasks = false,
    ): ClipperGemRequestContext | undefined {
        if (!this.oldNode || this.oldX === undefined || this.oldY === undefined) {
            return undefined;
        }
        const oldBoard = this.gameModel.getBoard().map(row => row.map(cell => ({ ...cell })));
        const sourceGuid = Number(this.oldNode.guid || this.getBoardGuidByCoord(this.oldX, this.oldY));
        const sourceCoord = this.getBoardCoordByGuid(sourceGuid) || { x: this.oldX, y: this.oldY };
        const uniqueDestGuids = Array.from(new Set(destGuids.map(Number).filter(guid => guid > 0)));
        const timerGitemids = uniqueDestGuids
            .map(guid => {
                const coord = this.getBoardCoordByGuid(guid);
                return coord ? Number(oldBoard[coord.y]?.[coord.x]?.gitemid || 0) : 0;
            })
            .filter(gitemid => gitemid > 0);
        const maskChanges = clearDestinationMasks
            ? uniqueDestGuids
                  .map(guid => {
                      const coord = this.getBoardCoordByGuid(guid);
                      const previousMask = coord ? Number(oldBoard[coord.y]?.[coord.x]?.mask || 0) : 0;
                      return coord && previousMask === 1 ? { x: coord.x, y: coord.y, previousMask } : undefined;
                  })
                  .filter((change): change is { x: number; y: number; previousMask: number } => !!change)
            : [];
        return {
            sourceX: sourceCoord.x,
            sourceY: sourceCoord.y,
            oldGitemid: Number(this.oldNode.gitemid || 0),
            destGuids: uniqueDestGuids,
            oldBoard,
            timerGitemids,
            clearDestinationMasks,
            maskChanges,
        };
    }

    private applyClipperGemMaskChanges(context: ClipperGemRequestContext, phase: 'preview' | 'rollback' | 'confirmed') {
        if (context.maskChanges.length === 0) {
            return;
        }
        const data = context.maskChanges.reduce((result, change) => {
            const cell = (phase === 'confirmed' ? this.gameModel.getBoard() : context.oldBoard)[change.y]?.[change.x];
            if (!cell) {
                return result;
            }
            result.push({
                ...this.createMovePiecePos({
                    piece: cell,
                    destinationCell: cell,
                    x: change.x,
                    y: change.y,
                    guid: Number(cell.guid || this.getBoardGuidByCoord(change.x, change.y)),
                }),
                mask: phase === 'rollback' ? change.previousMask : 0,
            });
            return result;
        }, [] as PieceJsonPos[]);
        if (data.length === 0) {
            return;
        }
        this.emitUI(UIEventNameM.GAMECHANGE, {
            data,
            cate: PieceActionType.Move,
            auto: false,
            optimisticMove: phase !== 'confirmed',
            skipMoveSideEffects: true,
            skipAutoGeneratorCheck: true,
            serverReconcile: true,
            syncLocalMask: true,
        });
    }

    private createPiecePosByMap(item: mapData, oldBoard: PieceJson[][]): PieceJsonPos | undefined {
        const guid = Number(item['guid'] || item['board_id'] || 0);
        const coord = this.getBoardCoordByGuid(guid);
        if (!coord) {
            return undefined;
        }
        const oldCell = oldBoard[coord.y]?.[coord.x];
        return {
            x: coord.x,
            y: coord.y,
            item: Number(item['id'] || 0),
            mask: Number(oldCell?.mask || 0),
            guid,
            gitemid: Number(item['gitemid'] || 0),
            num: Number(item['num'] || 0),
            state: Number(item['state'] || 0),
            end_time: Number(item['end_time'] || 0),
            type: Number(item['type'] || 0),
            shade: Number(oldCell?.shade || 0),
        };
    }

    private createDeletedPiecePos(x: number, y: number, oldBoard: PieceJson[][]): PieceJsonPos | undefined {
        const oldCell = oldBoard[y]?.[x];
        if (!oldCell) {
            return undefined;
        }
        return {
            x,
            y,
            item: 0,
            mask: Number(oldCell.mask || 0),
            guid: Number(oldCell.guid || this.getBoardGuidByCoord(x, y)),
            gitemid: 0,
            num: 0,
            state: 0,
            end_time: 0,
            type: 0,
            shade: Number(oldCell.shade || 0),
        };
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

    private createPiecePosByFogMap(item: mapData): PieceJsonPos | undefined {
        const guid = this.getFogMapBoardGuid(item);
        const pos = this.TbBoardData.get(guid)?.pos;
        if (!pos) {
            return undefined;
        }
        const y = Number(pos.split('-')[0]);
        const x = Number(pos.split('-')[1]);
        const oldCell = this.gameModel.getBoard()[y]?.[x];
        return {
            y,
            x,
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

    /**
     * 处理一次“拖拽移动”
     * @param dataXY newX/newY 为拖拽落点，oldX/oldY 为拖拽起点
     *
     * 规则：
     * - 同道具 + 可合成(update 有数据) + 未被全遮罩(mask !== 2) + 普通道具(type === 0) => `merge`
     * - 否则若两个格子都可交换(mask === 0) => `move`
     */
    //  const data = [
    //     { y: 3, x: 1, item: 3, mask: 1 },
    //     { y: 3, x: 2, item: 2, mask: 0 },
    //     { y: 3, x: 1, item: 2, mask: 0 },
    // ];
    private getBoardPosByGitemid(gitemid: number) {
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
                if (Number(row[x]?.gitemid || 0) === gitemid) {
                    return { x, y };
                }
            }
        }
        return undefined;
    }

    private createDeletedPiecePosByFogMap(item: mapData): PieceJsonPos | undefined {
        const pos = this.getBoardPosByGitemid(Number(item['gitemid'] || 0));
        if (!pos) {
            return undefined;
        }
        const oldCell = this.gameModel.getBoard()[pos.y]?.[pos.x];
        return {
            y: pos.y,
            x: pos.x,
            item: 0,
            mask: Number(item['mask'] ?? oldCell?.mask ?? 0),
            guid: Number(oldCell?.guid || 0),
            gitemid: 0,
            num: 0,
            state: 0,
            end_time: 0,
            type: 0,
            shade: Number(item['shade'] ?? oldCell?.shade ?? 0),
        };
    }

    private getMistMergeResultPiece(options: MistMergeResultPieceOptions) {
        const { addList, itemId, x, y } = options;
        if (x !== undefined && y !== undefined) {
            const byDropPos = addList.find((v: PieceJsonPos) => v.x === x && v.y === y);
            if (byDropPos) {
                return byDropPos;
            }
        }

        const mergeItemId = this.getMergeUpdateItemId(itemId);
        if (mergeItemId) {
            const byMergeItem = addList.find((v: PieceJsonPos) => v.item === mergeItemId);
            if (byMergeItem) {
                return byMergeItem;
            }
        }

        return addList[0];
    }

    private createMistMergeBuildTransitions(options: MistMergeBuildTransitionsOptions) {
        const { source, targets, sourceX, sourceY } = options;
        const transitions: BoardBuildTransition[] = [];
        const startX = sourceX ?? source.x;
        const startY = sourceY ?? source.y;
        targets.forEach((target: PieceJsonPos) => {
            if (!target.item || (target.x === startX && target.y === startY)) {
                return;
            }
            const oldTargetCell = this.gameModel.getBoard()[target.y]?.[target.x];
            const pieceIdentityChanged =
                !oldTargetCell ||
                Number(oldTargetCell.item || 0) !== Number(target.item || 0) ||
                Number(oldTargetCell.gitemid || 0) !== Number(target.gitemid || 0) ||
                Number(oldTargetCell.type || 0) !== Number(target.type || 0);
            if (!pieceIdentityChanged) {
                return;
            }
            transitions.push({
                sourceX: startX,
                sourceY: startY,
                targetX: target.x,
                targetY: target.y,
            });
        });
        return transitions;
    }

    public pieveMove(
        dataXY: { newX: number; newY: number; oldX: number; oldY: number },
        moveCallbacks?: MoveRequestCallbacks,
    ): number | undefined {
        this.newX = dataXY.newX;
        this.newY = dataXY.newY;
        this.oldX = dataXY.oldX;
        this.oldY = dataXY.oldY;

        const board = this.gameModel.getBoard();
        this.newNode = board[this.newY][this.newX];
        this.newNode.guid = this.getBoardGuidByCoord(this.newX, this.newY);
        this.oldNode = board[this.oldY][this.oldX];

        //判断是否是相同道具 合成 并且表里有合并数据
        const newTbItem = this.TbItem.get(this.newNode.item);
        const newTbGen = this.TbGeneratorData.get(this.newNode.item);
        const mergeData = this.getMergeUpdateItemId(this.newNode.item);
        const newType = this.newNode.type;
        const oldType = this.oldNode.type;
        const nextTtem = this.TbItem.get(this.newNode.item + 1);
        const clipperDest =
            this.oldNode.item === Items.shears ? this.getClipperDest(dataXY.newX, dataXY.newY, board) : null;
        //判断剪刀
        if (
            clipperDest &&
            this.oldNode.item === Items.shears &&
            (!newTbGen || newTbGen?.type !== 4) &&
            newTbItem?.level &&
            newTbItem?.level > 1 &&
            this.newNode.mask === 0 &&
            newType !== 1 &&
            oldType !== 1
        ) {
            this.emitUI(UIControllerName.UIController_uiCommonSpecialSkin, {
                itemId: Items.shears,
                destId: newTbItem.id,
                texts: '你确定要将这个物品分开吗？',
                callBack: UIEventName.UIGame_clipperSkinHttp,
            });
            return;
        }

        //判断万能宝石
        if (
            this.oldNode.item === Items.universal &&
            nextTtem &&
            newTbItem &&
            (newTbItem.cate === ItemCate.Chess || newTbItem.cate === ItemCate.SynthesisProp) &&
            this.newNode.mask !== 2 &&
            newType !== 1 &&
            oldType !== 1
        ) {
            this.emitUI(UIControllerName.UIController_uiCommonSpecialSkin, {
                itemId: Items.universal,
                destId: newTbItem.id,
                texts: '你确定要升级该物品吗？',
                callBack: UIEventName.UIGame_universalSkinHttp,
            });
            return;
        }
        const canSameItemMerge =
            this.newNode.item === this.oldNode.item &&
            !!mergeData &&
            !this.isMistSameCate11Or13Item(this.newNode.item);
        const canMistCateMerge = this.isMistCate11And13Merge(this.oldNode, this.newNode);
        if (
            (canSameItemMerge || canMistCateMerge) &&
            this.newNode.mask !== 2 &&
            this.newNode.shade !== 1 &&
            newType !== 1 &&
            oldType !== 1
        ) {
            const mergeContext: MergeRequestContext = {
                requestId: ++this.boardRequestIdSeed,
                sourceX: dataXY.oldX,
                sourceY: dataXY.oldY,
                targetX: dataXY.newX,
                targetY: dataXY.newY,
                sourceCell: { ...this.oldNode },
                targetCell: { ...this.newNode },
                timerGitemids: [this.newNode.gitemid, this.oldNode.gitemid],
                callbacks: moveCallbacks,
            };
            return this.beginConcurrentMerge(mergeContext);
        }
        if (
            this.newNode.mask === 0 &&
            Number(this.newNode.shade || 0) === 0 &&
            this.oldNode.mask === 0 &&
            Number(this.oldNode.shade || 0) === 0
        ) {
            const context: MoveRequestContext = {
                requestId: ++this.boardRequestIdSeed,
                sourceX: dataXY.oldX,
                sourceY: dataXY.oldY,
                targetX: dataXY.newX,
                targetY: dataXY.newY,
                sourceGuid: Number(this.oldNode.guid || this.getBoardGuidByCoord(dataXY.oldX, dataXY.oldY)),
                targetGuid: this.getBoardGuidByCoord(dataXY.newX, dataXY.newY),
                sourceCell: { ...this.oldNode },
                targetCell: { ...this.newNode },
                callbacks: moveCallbacks,
            };
            return this.beginConcurrentMove(context);
        }
        this.emitUI(UIEventName.UIGame_rollbackBoardTransition);
    }

    private universalSkinHttp() {
        if (
            !this.newNode ||
            this.newX === undefined ||
            this.newX === -1 ||
            this.newY === undefined ||
            this.newY === -1 ||
            !this.oldNode
        ) {
            return;
        }

        const context = this.createClipperGemRequestContext([this.newNode.guid], this.gameCreateType === 'normal');
        if (!context) {
            return;
        }
        this.applyClipperGemMaskChanges(context, 'preview');
        HttpManager.Instance.request<successResponse, clipperRequest>(
            {
                msgId: NetRequestCode.gem,
                param: { 'gitemid': context.oldGitemid, 'dests': context.destGuids.toString() },
            },
            data => this._onclipperGemSuccess(data, context),
            response => this._onUniversalFailed(response, context),
        );
    }
    private clipperSkinHttp() {
        if (
            !this.newNode ||
            this.newX === undefined ||
            this.newX === -1 ||
            this.newY === undefined ||
            this.newY === -1 ||
            !this.oldNode
        ) {
            return;
        }
        if (this.newNode.mask !== 0) {
            return;
        }
        const board = this.gameModel.getBoard();
        const findItem = this.getClipperDest(this.newX, this.newY, board);
        if (!findItem) {
            return;
        }
        let dest: number[] = [this.newNode.guid];
        this.TbBoardData.forEach((vv, i) => {
            if (vv.pos === `${findItem.y}-${findItem.x}`) {
                dest.push(i);
            }
        });

        if (dest.length > 1) {
            const context = this.createClipperGemRequestContext(dest);
            if (!context) {
                return;
            }
            HttpManager.Instance.request<successResponse, clipperRequest>(
                {
                    msgId: NetRequestCode.clipper,
                    param: { 'gitemid': context.oldGitemid, 'dests': context.destGuids.toString() },
                },
                data => this._onclipperGemSuccess(data, context),
                this._httpFailed.bind(this),
            );
        }
    }

    /** move 回包：构造新旧两格的 `PieceJsonPos` 并发出 `GAMECHANGE(cate=0)` */
    private _onmoveSuccess(data: successResponse, context: MoveRequestContext) {
        if (!this.finishConcurrentMove(context)) {
            return;
        }
        this.privateEmit({ dataPrivate: this.createMoveDataPrivate(context, data), auto: false });
        context.callbacks?.onResolved?.(context.requestId, true);
    }

    private _onmoveFailed(response: ErrorResponse, context: MoveRequestContext) {
        if (!this.finishConcurrentMove(context)) {
            return;
        }
        ErrorMessage.reportBoardError(response, {
            scene: this.gameCreateType === 'mist' ? 'UIGameMist' : 'UIGame',
            operation: 'move',
            operationId: context.requestId,
            itemId: context.sourceCell.item,
            gitemid: context.sourceCell.gitemid,
            sourceGuid: context.sourceGuid,
            targetGuid: context.targetGuid,
        });
        this.privateEmit({ dataPrivate: this.createMoveRollbackDataPrivate(context), auto: false });
        context.callbacks?.onResolved?.(context.requestId, false);
        this.emitBoardRequestFailed(response);
    }

    private _onUniversalFailed(response: ErrorResponse, context: ClipperGemRequestContext) {
        this.applyClipperGemMaskChanges(context, 'rollback');
        this._httpFailed(response);
    }

    /** 剪刀和万能宝石 回调 */
    private _onclipperGemSuccess(data: successResponse, context: ClipperGemRequestContext) {
        this.applyClipperGemMaskChanges(context, 'confirmed');
        if (context.timerGitemids.length > 0) {
            this.playerManager.clearIdTimestamp(
                context.timerGitemids.map(id => this.playerManager.getGitemTimerId(id)),
            );
        }

        const responseMaps = [
            ...this.normalizeResponseMaps(data['maps']),
            ...this.normalizeResponseMaps(data['show_maps']),
        ];
        const mapSource = responseMaps.length > 0 ? responseMaps : this.gameModel.maps || [];
        const latestByGuid = new Map<number, mapData>();
        const latestByGitemid = new Map<number, mapData>();
        mapSource.forEach(item => {
            const guid = Number(item['guid'] || item['board_id'] || 0);
            const gitemid = Number(item['gitemid'] || 0);
            if (guid <= 0 || gitemid <= 0) {
                return;
            }
            latestByGuid.set(guid, item);
            latestByGitemid.set(gitemid, item);
        });
        const latestMaps = Array.from(latestByGitemid.values());

        const oldGitemids = new Set<number>();
        context.oldBoard.forEach(row =>
            row.forEach(cell => {
                const gitemid = Number(cell?.gitemid || 0);
                if (gitemid > 0) {
                    oldGitemids.add(gitemid);
                }
            }),
        );
        const deleteList: PieceJsonPos[] = [];
        const deleteKeys = new Set<string>();
        const addDelete = (x: number, y: number) => {
            const key = `${y}-${x}`;
            if (deleteKeys.has(key)) {
                return;
            }
            const deletedPiece = this.createDeletedPiecePos(x, y, context.oldBoard);
            if (deletedPiece) {
                deleteKeys.add(key);
                deleteList.push(deletedPiece);
            }
        };

        const sourceItem = latestByGitemid.get(context.oldGitemid);
        if (!sourceItem) {
            addDelete(context.sourceX, context.sourceY);
            const currPos = this.gameModel.getCurrGamePos();
            if (currPos[0] === context.sourceX && currPos[1] === context.sourceY) {
                this.emitUI(UIEventName.UIGame_revokeSelect, false);
                this.emitUI(UIEventName.UIGame_setBottomDetail);
            }
        }

        const replacementList: PieceJsonPos[] = [];
        const replacementGuids = new Set<number>();
        context.destGuids.forEach(guid => {
            const coord = this.getBoardCoordByGuid(guid);
            if (!coord) {
                return;
            }
            const oldCell = context.oldBoard[coord.y]?.[coord.x];
            if (!oldCell || Number(oldCell.gitemid || 0) === 0) {
                return;
            }
            const latestItem = latestByGuid.get(guid);
            const unchanged =
                latestItem &&
                Number(latestItem['gitemid'] || 0) === Number(oldCell.gitemid || 0) &&
                Number(latestItem['id'] || 0) === Number(oldCell.item || 0) &&
                Number(latestItem['type'] || 0) === Number(oldCell.type || 0) &&
                Number(latestItem['num'] || 0) === Number(oldCell.num || 0) &&
                Number(latestItem['state'] || 0) === Number(oldCell.state || 0) &&
                Number(latestItem['end_time'] || 0) === Number(oldCell.end_time || 0);
            if (unchanged) {
                return;
            }
            if (!latestItem) {
                addDelete(coord.x, coord.y);
                return;
            }
            const replacement = this.createPiecePosByMap(latestItem, context.oldBoard);
            if (replacement) {
                if (context.clearDestinationMasks) {
                    replacement.mask = 0;
                }
                replacementGuids.add(guid);
                replacementList.push(replacement);
            }
        });

        const extraList = latestMaps
            .filter(item => {
                const guid = Number(item['guid'] || item['board_id'] || 0);
                const gitemid = Number(item['gitemid'] || 0);
                if (oldGitemids.has(gitemid) || replacementGuids.has(guid)) {
                    return false;
                }
                const coord = this.getBoardCoordByGuid(guid);
                const oldCell = coord ? context.oldBoard[coord.y]?.[coord.x] : undefined;
                return !!coord && Number(oldCell?.gitemid || 0) === 0;
            })
            .map(item => this.createPiecePosByMap(item, context.oldBoard))
            .filter((item: PieceJsonPos | undefined): item is PieceJsonPos => !!item);

        if (deleteList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, { data: deleteList, cate: PieceActionType.Del });
        }
        if (sourceItem) {
            const sourceResult = this.createPiecePosByMap(sourceItem, context.oldBoard);
            if (sourceResult) {
                const dataPrivate = {
                    newj: sourceResult,
                    oldj: null,
                    newX: sourceResult.x,
                    newY: sourceResult.y,
                    cate: PieceActionType.Create,
                };
                this.privateEmit({ dataPrivate, auto: false });
            }
        }

        const resultList = replacementList.concat(extraList);
        if (resultList.length === 0) {
            return;
        }
        const clippedAutoGenerator =
            this.gameCreateType === 'normal' &&
            context.destGuids.some(guid => {
                const coord = this.getBoardCoordByGuid(guid);
                const oldItemId = coord ? Number(context.oldBoard[coord.y]?.[coord.x]?.item || 0) : 0;
                return Number(this.TbGeneratorData.get(oldItemId)?.type || 0) === 2;
            });
        const autoGeneratorGitemids = clippedAutoGenerator
            ? Array.from(
                  new Set(
                      resultList
                          .filter(item => Number(this.TbGeneratorData.get(item.item)?.type || 0) === 2)
                          .map(item => Number(item.gitemid || 0))
                          .filter(gitemid => gitemid > 0),
                  ),
              )
            : [];
        const transitionSource = context.destGuids
            .map(guid => this.getBoardCoordByGuid(guid))
            .find(coord => !!coord && Number(context.oldBoard[coord.y]?.[coord.x]?.gitemid || 0) > 0) || {
            x: context.sourceX,
            y: context.sourceY,
        };
        const mergeBuildTransitions = extraList
            .filter(item => item.x !== transitionSource.x || item.y !== transitionSource.y)
            .map(item => ({
                sourceX: transitionSource.x,
                sourceY: transitionSource.y,
                targetX: item.x,
                targetY: item.y,
            }));
        const newj = replacementList[0] || extraList[0];
        const remainingList = resultList.filter(item => item !== newj);
        const dataPrivate = {
            newj,
            oldj: null,
            newX: newj.x,
            newY: newj.y,
            cate: PieceActionType.Merge,
            autoGeneratorGitemids,
        };
        this.privateEmit({
            dataPrivate,
            mergeBuildTransition: mergeBuildTransitions[0],
            extraList: remainingList,
            mergeBuildTransitions,
        });
    }

    private getRealPersonPkAddCount(data: successResponse): number | undefined {
        // 并发合成可能共用同一份起始进度，飞行只展示本次回包的加分。
        const score = data['show_items']?.find(item => item['id'] === Items.RealPersonPkScore);
        const count = Number(score?.['num']);
        return Number.isFinite(count) && count > 0 ? count : undefined;
    }

    /** merge 回包：从 show_maps 里找到合成后的道具与另一个道具（可能是气泡），并发出 `GAMECHANGE(cate=1)` */
    public _onmergeSuccess(data: successResponse, context: MergeRequestContext) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (!this.finishConcurrentMerge(context)) {
            return;
        }
        if (this.gameCreateType === 'normal') {
            const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel | null;
            this.emitUI(UIEventName.UIGame_driftBoardScore, {
                response: data,
                x: context.targetX,
                y: context.targetY,
            });
            const miniAreaId = Number(data['mini_area_id']) || 0;
            if (miniAreaId > 0) {
                mapModel?.queueMiniAreaReveal(miniAreaId);
            }
        }
        const TbItemMerge = this.getMergeUpdateItemId(context.targetCell.item);
        const newMaxGeneratorSeries = Number(data['new_max_generator_series'] || 0);
        const generatorUpgrade =
            this.gameCreateType === 'normal' && newMaxGeneratorSeries > 0
                ? { series: newMaxGeneratorSeries, itemId: TbItemMerge, anime: data['new_max_generator_anime'] }
                : undefined;
        const pvpAddCount = this.getRealPersonPkAddCount(data);
        this.emitUI(UIEventName.UIRealPersonPk_updateProgress, { res: data });

        //任务埋点 合成
        this.emitUI(UIEventName.UIGame_updataTask, {
            cate: Tasks.task4,
            num: 1,
        });
        if (context.timerGitemids.length > 0) {
            this.playerManager.clearIdTimestamp(
                context.timerGitemids.map(id => this.playerManager.getGitemTimerId(id)),
            );
        }
        const showMaps = this.normalizeResponseMaps(data['show_maps']);
        const currentGuide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        const nextGuideData = ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbGuide()
            .get(currentGuide + 1);
        const advancesToMergeTargetGuide =
            Number(nextGuideData?.prefab || 0) === 0 && Number(nextGuideData?.value || 0) === TbItemMerge;
        if (advancesToMergeTargetGuide) {
            this.tryCompleteGuideMerge(context);
        }
        if (showMaps.length > 0) {
            //合成最多2个道具 new个为合成后道具 old个为气泡道具
            const bubbleGuideTarget = showMaps.find((v: mapData) => Number(v['type']) === ChessType.bubble);
            const bubbleGuideTargetGitemid = Number(bubbleGuideTarget?.['gitemid'] || 0);
            const bubbleGuideTargetGuid = Number(bubbleGuideTarget?.['guid'] ?? bubbleGuideTarget?.['board_id'] ?? 0);
            const iceGuideTarget = showMaps.find((v: mapData) => Number(v['type']) === ChessType.ice);
            const iceGuideTargetGitemid = Number(iceGuideTarget?.['gitemid'] || 0);
            const iceGuideTargetGuid = Number(iceGuideTarget?.['guid'] ?? iceGuideTarget?.['board_id'] ?? 0);
            const newItem = showMaps.find((v: mapData) => v['id'] === TbItemMerge && v['type'] === 0) || {
                'item': 0,
                'guid': 0,
                'gitemid': 0,
                'num': 0,
                'state': 0,
                'end_time': 0,
                'type': 0,
                'id': 0,
            };
            const oldItem = showMaps.find(
                (v: mapData) => v['guid'] !== newItem['guid'] || v['gitemid'] !== newItem['gitemid'],
            ) || {
                'item': 0,
                'guid': 0,
                'gitemid': 0,
                'num': 0,
                'state': 0,
                'end_time': 0,
                'type': 0,
                'id': 0,
            };
            const newItemPos = this.TbBoardData.get(Number(newItem['guid']))?.pos;
            const newItemX = newItemPos?.split('-')[1];
            const newItemY = newItemPos?.split('-')[0];
            const oldItemPos = this.TbBoardData.get(Number(oldItem['guid']))?.pos;
            const oldItemX = oldItemPos?.split('-')[1];
            const oldItemY = oldItemPos?.split('-')[0];
            const newj = {
                y: Number(newItemY ?? context.targetY),
                x: Number(newItemX ?? context.targetX),
                item: Number(newItem['id']),
                mask: 0,
                guid: Number(newItem['guid']),
                gitemid: Number(newItem['gitemid']),
                num: Number(newItem['num']),
                state: Number(newItem['state']),
                end_time: Number(newItem['end_time']),
                type: Number(newItem['type']),
            };
            const oldj = {
                y: Number(oldItemY ?? context.sourceY),
                x: Number(oldItemX ?? context.sourceX),
                item: Number(oldItem['id']),
                mask: 0,
                guid: Number(oldItem['guid']),
                gitemid: Number(oldItem['gitemid']),
                num: Number(oldItem['num']),
                state: Number(oldItem['state']),
                end_time: Number(oldItem['end_time']),
                type: Number(oldItem['type']),
            };
            const dataPrivate = {
                newj,
                oldj,
                newX: context.targetX,
                newY: context.targetY,
                cate: PieceActionType.Merge,
                pvpAddCount,
                mergeRequestId: context.requestId,
                generatorUpgrade,
                bubbleGuideTargetGitemid: bubbleGuideTargetGitemid > 0 ? bubbleGuideTargetGitemid : undefined,
                bubbleGuideTargetGuid: bubbleGuideTargetGuid > 0 ? bubbleGuideTargetGuid : undefined,
                iceGuideTargetGitemid: iceGuideTargetGitemid > 0 ? iceGuideTargetGitemid : undefined,
                iceGuideTargetGuid: iceGuideTargetGuid > 0 ? iceGuideTargetGuid : undefined,
            };
            // merge 回包如果同时返回两个棋盘道具，则让第二个道具从 newItem.guid 对应格滑入 oldItem.guid 对应格。
            const mergeBuildTransition =
                showMaps.length > 1 && oldj.item !== 0
                    ? {
                          sourceX: newj.x,
                          sourceY: newj.y,
                          targetX: oldj.x,
                          targetY: oldj.y,
                      }
                    : undefined;
            this.tryLockGuide8MergeResult(context, newj.gitemid);
            this.privateEmit({ dataPrivate, mergeBuildTransition });
        }
        if (!advancesToMergeTargetGuide) {
            this.tryCompleteGuideMerge(context);
        }
        this.finishGuideMergeRequest(context, true);
        context.callbacks?.onResolved?.(context.requestId, true);
    }

    /** /stage/merge 成功后推进普通棋盘新手引导。 */
    private tryCompleteGuideMerge(context: MergeRequestContext) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (context.guideTriggerMergeId) {
            if (this.isGuideTriggerMergeContextMatched(guideModel, context)) {
                guideModel.netGuideTrigger(context.guideTriggerMergeId);
            }
            return;
        }

        const guide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        if (!this.isLocalGuideMergeStep(guide)) {
            return;
        }

        if (!this.isGuideMergeContextMatched(guideModel, context)) {
            return;
        }

        guideModel.advanceGuideLocally(String(guide + 1));
    }

    private getActiveGuideIdForMergeRequest() {
        if (this.gameCreateType !== 'normal') {
            return 0;
        }

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuide().get(guide);
        const guideCate = Number(guideData?.cate || 0);
        return Number(guideData?.prefab || 0) === 1 && (guideCate === 1 || guideCate === 5) ? guide : 0;
    }

    private getActiveGuideTriggerIdForMergeRequest() {
        if (this.gameCreateType !== 'normal') {
            return 0;
        }

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideTriggerId = Number(guideModel.getGuideInteractionRule()?.guideTriggerId || 0);
        if (
            guideTriggerId !== GuideTriggerCartMergeID &&
            guideTriggerId !== GuideTriggerFoodMergeID &&
            guideTriggerId !== GuideTriggerAnimalCoinMergeID
        ) {
            return 0;
        }
        return guideModel.hasGuideTrigger(guideTriggerId) ? guideTriggerId : 0;
    }

    private isLocalGuideMergeStep(guide: number) {
        return guide === 2 || guide === 3 || guide === 4 || guide === 7 || guide === 8;
    }

    private finishGuideMergeRequest(context: MergeRequestContext, success: boolean) {
        const activeGuideId = context.guideTriggerMergeId || context.guideMergeId;
        if (!activeGuideId) {
            return;
        }

        this.emitUI(UIEventName.UIGameGuide_MergeRequestFinished, {
            requestId: context.requestId,
            guideId: activeGuideId,
            isTrigger: Number(context.guideTriggerMergeId || 0) > 0,
            sourceX: context.sourceX,
            sourceY: context.sourceY,
            targetX: context.targetX,
            targetY: context.targetY,
            success,
        });
    }

    private isGuideTriggerMergeContextMatched(guideModel: GuideDataModel, context: MergeRequestContext) {
        const guideTriggerId = Number(context.guideTriggerMergeId || 0);
        const targetItemId = Number(guideModel.getGuideTriggerStepData(guideTriggerId, 1)?.value || 0);
        if (
            !targetItemId ||
            !this.isGuideMergeContextMatched(guideModel, context) ||
            Number(context.sourceCell.item) !== targetItemId ||
            Number(context.targetCell.item) !== targetItemId
        ) {
            return false;
        }

        const sourceMask = Number(context.sourceCell.mask || 0);
        const targetMask = Number(context.targetCell.mask || 0);
        if (guideTriggerId === GuideTriggerCartMergeID) {
            return sourceMask === 0 && targetMask === 0;
        }
        if (guideTriggerId === GuideTriggerAnimalCoinMergeID) {
            return sourceMask === 0 && targetMask === 1;
        }
        return (
            guideTriggerId === GuideTriggerFoodMergeID &&
            ((sourceMask === 0 && targetMask === 1) || (sourceMask === 1 && targetMask === 0))
        );
    }

    private tryLockGuide8MergeResult(context: MergeRequestContext, resultGitemid: number) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = parseInt(String(guideModel.getGuideValue()), 10) || 0;
        if (guide !== 8 || !resultGitemid || !this.isGuideMergeContextMatched(guideModel, context)) {
            return;
        }

        guideModel.lockGuideBoardPiece(resultGitemid);
    }

    private isGuideMergeContextMatched(guideModel: GuideDataModel, context: MergeRequestContext) {
        const rule = guideModel.getGuideInteractionRule();
        if (!rule?.mergeOnly) {
            return true;
        }

        const sourceCell = rule.dragCells[0];
        const targetCell = rule.dragCells[1];
        return (
            !!sourceCell &&
            !!targetCell &&
            context.sourceX === sourceCell.x &&
            context.sourceY === sourceCell.y &&
            context.targetX === targetCell.x &&
            context.targetY === targetCell.y
        );
    }

    /** 迷雾棋盘合成成功回调。 */
    private _onMistmergeSuccess(data: successResponse, context: MergeRequestContext) {
        if (!this.finishConcurrentMerge(context)) {
            return;
        }
        const newNode = context.targetCell;
        const newX = context.targetX;
        const newY = context.targetY;
        if (Array.isArray(data['fog_bag_array']) && data['fog_bag_array'].length > 0) {
            this.emitUI(UIEventName.UIMistGame_playFogBagFly, {
                itemIds: data['fog_bag_array'],
                sourceX: newX,
                sourceY: newY,
                bagNum: data['fog_bag_count'],
                bagId: data['fog_bag_id'],
            });
        }
        const fogMaps = this.normalizeResponseMaps(data['fog_maps']);
        const deleteGitemids = new Set<number>();
        fogMaps.forEach((v: mapData) => {
            if (this.isDeletedFogMap(v)) {
                deleteGitemids.add(Number(v['gitemid'] || 0));
            }
        });
        context.timerGitemids.forEach(id => deleteGitemids.add(id));
        if (deleteGitemids.size > 0) {
            this.playerManager.clearIdTimestamp(
                Array.from(deleteGitemids).map(id => this.playerManager.getGitemTimerId(id)),
            );
        }
        const deleteList = fogMaps
            .filter((v: mapData) => this.isDeletedFogMap(v))
            .map((v: mapData) => this.createDeletedPiecePosByFogMap(v))
            .filter((v: PieceJsonPos | undefined): v is PieceJsonPos => !!v);
        const addList = fogMaps
            .filter((v: mapData) => !this.isDeletedFogMap(v) && this.getFogMapBoardGuid(v) > 0)
            .map((v: mapData) => this.createPiecePosByFogMap(v))
            .filter((v: PieceJsonPos | undefined): v is PieceJsonPos => !!v);
        const addPosSet = new Set(addList.map((v: PieceJsonPos) => `${v.y}-${v.x}`));
        const filteredDeleteList = deleteList.filter((v: PieceJsonPos) => !addPosSet.has(`${v.y}-${v.x}`));

        if (filteredDeleteList.length > 0) {
            this.emitUI(UIEventNameM.GAMECHANGE, { data: filteredDeleteList, cate: PieceActionType.Del, auto: false });
        }
        if (addList.length > 0) {
            const mergeResult = this.getMistMergeResultPiece({ addList, itemId: newNode.item, x: newX, y: newY });
            const extraList = addList.filter((v: PieceJsonPos) => v !== mergeResult);
            const mergeBuildTransitions = this.createMistMergeBuildTransitions({
                source: mergeResult,
                targets: extraList,
                sourceX: newX,
                sourceY: newY,
            });
            const dataPrivate = {
                newj: mergeResult,
                oldj: null,
                newX: mergeResult.x,
                newY: mergeResult.y,
                cate: PieceActionType.Merge,
                mergeRequestId: context.requestId,
            };
            this.privateEmit({
                dataPrivate,
                mergeBuildTransition: mergeBuildTransitions[0],
                extraList,
                mergeBuildTransitions,
                mistCollectionFogMaps: fogMaps,
            });
        }
        context.callbacks?.onResolved?.(context.requestId, true);
    }

    /**
     * 将本次变化派发给 `GameCreate.gameChange()`，并在本地切换选中框/聚焦点。
     *
     * @param dataPrivate.newj/newj 需要更新的两个格子（通常源格+目标格）
     * @param dataPrivate.cate 操作类型：0拖动、1合成
     */
    public privateEmit(options: PrivateEmitOptions) {
        const {
            dataPrivate,
            auto = true,
            mergeBuildTransition,
            extraList = [],
            mergeBuildTransitions,
            mistCollectionFogMaps = [],
            userOperation = true,
        } = options;
        const {
            newj,
            oldj,
            cate,
            pvpAddCount,
            optimisticMove,
            skipMoveSideEffects,
            mergeRequestId,
            generatorUpgrade,
            autoGeneratorGitemids,
            bubbleGuideTargetGitemid,
            bubbleGuideTargetGuid,
            iceGuideTargetGitemid,
            iceGuideTargetGuid,
        } = dataPrivate;
        const data = [];
        data.push(newj);
        if (oldj) {
            data.push(oldj);
        }
        data.push(...extraList);

        this.emitUI(UIEventNameM.GAMECHANGE, {
            data,
            cate,
            auto,
            userOperation,
            mergeBuildTransition,
            mergeBuildTransitions,
            mistCollectionFogMaps,
            pvpAddCount,
            optimisticMove,
            skipMoveSideEffects,
            mergeRequestId,
            generatorUpgrade,
            autoGeneratorGitemids,
            bubbleGuideTargetGitemid,
            bubbleGuideTargetGuid,
            iceGuideTargetGitemid,
            iceGuideTargetGuid,
        });
        const focusX = newj?.x ?? dataPrivate.newX;
        const focusY = newj?.y ?? dataPrivate.newY;
        if (focusX === undefined || focusY === undefined || focusX < 0 || focusY < 0) {
            return;
        }
        if (!auto) {
            return;
        }
        const PrevGamePos = this.gameModel.getPrevGamePos();
        if (PrevGamePos[0] !== -1 && PrevGamePos[1] !== -1) {
            const selected = this.getChildByUrl('Root/Board/items')?.children[PrevGamePos[1]]?.children[
                PrevGamePos[0]
            ]?.getChildByName(this.getSelectedNodeName());
            if (selected) {
                if (selected.name === 'selected' || selected.name === 'fogSelected') {
                    GameBoardCellFactory.setPieceSelectedVisible(selected, false);
                } else {
                    selected.active = false;
                }
            }
        }
        const newSelectNode = this.getChildByUrl('Root/Board/items')?.children[focusY]?.children[
            focusX
        ]?.getChildByName(this.getSelectedNodeName());
        if (newSelectNode && newj.item !== 0) {
            if (newSelectNode.name === 'selected' || newSelectNode.name === 'fogSelected') {
                GameBoardCellFactory.setPieceSelectedVisible(newSelectNode, true);
            } else {
                newSelectNode.active = true;
            }
        }
        const _thisNode = this.getChildByUrl('Root/Board/items');
        const group = _thisNode.getChildByName(`group${focusY}`);
        const node = group?.children[focusX];

        this.gameModel.setCurrGamePos(focusX, focusY);
        const target = node?.children.find(v => v.name.includes('itemC'));
        if (target && newj.item !== 0) {
            this.gameModel.setPrevGamePos(focusX, focusY);
        }
    }

    /**
     * 增加一个格子（由服务器回包 show_maps 或生成器 build 回包驱动）
     * 发出 `GAMECHANGE(cate=2)`，最终由 `GameCreate.gameChange()` 更新数据与 UI
     */
    public pieveAdd(dataXY: {
        newX: number;
        newY: number;
        item: number;
        guid: number;
        gitemid: number;
        num: number;
        state: number;
        end_time: number;
        type: number;
        airNumChange?: number;
        playCreateRevealTween?: boolean;
        playRevokeCreateTween?: boolean;
        userOperation?: boolean;
    }) {
        const {
            newX,
            newY,
            item,
            guid,
            gitemid,
            num,
            state,
            end_time,
            type,
            airNumChange,
            playCreateRevealTween,
            playRevokeCreateTween,
            userOperation,
        } = dataXY;
        const board = this.gameModel.getBoard();
        const newNode = board[newY][newX];
        const data = [];
        const newj = {
            y: newY,
            x: newX,
            item,
            mask: newNode.mask,
            guid,
            gitemid,
            num,
            state,
            end_time,
            type,
            airNumChange,
            playCreateRevealTween,
            playRevokeCreateTween,
        };

        data.push(newj);

        this.emitUI(UIEventNameM.GAMECHANGE, {
            data,
            cate: PieceActionType.Create,
            auto: true,
            userOperation: userOperation === true,
        });
    }

    /**
     * 删除一个格子（本地表现先删，服务端回包再补）
     * 发出 `GAMECHANGE(cate=3)`，最终由 `GameCreate.gameChange()` 更新数据与 UI
     */
    public pieveDel(dataXY: { newX: number; newY: number; skipIceBreakEffect?: boolean }) {
        const { newX, newY, skipIceBreakEffect } = dataXY;
        const board = this.gameModel.getBoard();
        const newNode = board[newY][newX];
        const data = [];
        const newj = {
            y: newY,
            x: newX,
            item: 0,
            mask: newNode.mask,
            guid: newNode.guid,
            gitemid: 0,
            end_time: 0, //生成器截至事件
            state: 0, //生成器状态
            num: 0, //生成器数量
            type: 0, //1是气泡，0是棋子 生成器
            skipIceBreakEffect,
        };

        data.push(newj);

        this.emitUI(UIEventNameM.GAMECHANGE, { data, cate: PieceActionType.Del });
    }

    private _onMergeFailed(response: ErrorResponse, context: MergeRequestContext) {
        if (!this.finishConcurrentMerge(context)) {
            return;
        }
        ErrorMessage.reportBoardError(response, {
            scene: this.gameCreateType === 'mist' ? 'UIGameMist' : 'UIGame',
            operation: 'merge',
            operationId: context.requestId,
            itemId: context.sourceCell.item,
            gitemid: context.sourceCell.gitemid,
            targetGitemid: context.targetCell.gitemid,
        });
        console.error('stageOp failed=', response);
        if (context.callbacks?.onResolved) {
            context.callbacks.onResolved(context.requestId, false);
        } else {
            this.emitUI(UIEventName.UIGame_rollbackBoardTransition);
        }
        this.finishGuideMergeRequest(context, false);
        this.emitBoardRequestFailed(response);
    }

    /** 通用失败回调 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.getChildByUrl('loading').active = false;
        this.emitUI(UIEventName.UIGame_rollbackBoardTransition);
        this.emitBoardRequestFailed(response);
    }

    private emitBoardRequestFailed(response: ErrorResponse) {
        ErrorMessage.reportBoardError(response, {
            scene: this.gameCreateType === 'mist' ? 'UIGameMist' : 'UIGame',
        });
        if (this.gameCreateType === 'normal') {
            this.emitUI(NetRequestEvent._httpFailed, response);
            return;
        }
        this.emitUI(UIEventName.UIMistGame_requestRefresh);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
    }
}
