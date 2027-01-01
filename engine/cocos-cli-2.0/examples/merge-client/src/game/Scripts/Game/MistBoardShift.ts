import { PieceHigh } from '../Config/Constant';
import type { mapData, PieceJson, PieceJsonPos } from '../Config/types';
import type { GameRuntimeDataModel } from './PieceCreate';
import type TouchMove from './TouchMove';

// 迷雾棋盘内部统一使用 x/y 表示格子坐标，x 为列，y 为行。
type MistBoardPos = { x: number; y: number };

type MoveBoardDownOptions = {
    rowCount: number;
    insertRows: PieceJson[][];
    animDuration?: number;
    onFinished?: () => void;
    finalBoard?: PieceJson[][];
};

type ShiftBoardDownOptions = MoveBoardDownOptions;

type CanShiftBoardOptions = {
    rowCount: number;
    insertRows: PieceJson[][];
    board: PieceJson[][];
    finalBoard?: PieceJson[][];
};

type ValidSelectedPosOptions = {
    pos: MistBoardPos | undefined;
    board: PieceJson[][];
    boardHeight: number;
    boardWidth: number;
};

type SelectedPosBeforeShiftDownOptions = {
    currPosBefore: MistBoardPos;
    prevPosBefore: MistBoardPos;
    board: PieceJson[][];
    boardHeight: number;
    boardWidth: number;
};

type CollectShiftOutBottomRowsOptions = {
    board: PieceJson[][];
    rowCount: number;
    boardHeight: number;
    boardWidth: number;
};

/**
 * MistBoardShift 不直接继承 UIComponent。
 *
 * 它只负责“迷雾棋盘下移”这一个功能，但是下移过程中需要访问 GameMistCreate
 * 持有的棋盘数据、节点和刷新方法，所以通过 options 注入这些能力。
 * 这样可以把下移算法拆出去，同时不让这个类反向依赖整个 GameMistCreate。
 */
export interface MistBoardShiftOptions {
    // 棋盘数据模型。这里会读写 board/maps/选中坐标/倒计时索引。
    gameModel: GameRuntimeDataModel;

    // TouchMove 负责拖拽相关临时节点，下移前需要清理拖拽残留。
    getTouchMove: () => TouchMove | undefined;

    // 使用宿主组件的 scheduleOnce，保证延迟刷新仍走 Cocos 生命周期。
    scheduleOnce: (callback: Function, delay?: number) => void;

    // 使用宿主组件的 getChildByUrl 查找 Board 四层节点。
    getChildByUrl: (url: string) => cc.Node | undefined;

    // board 数据重排后，委托 GameMistCreate 逐格刷新棋子、遮罩、倒计时等表现。
    refreshBoardCells: () => void;

    // 棋子移动到新坐标后，guid 必须按新 x/y 重新换算成 tbboard 的格子 id。
    getBoardGuidByCoord: (x: number, y: number) => number;

    // 下移可能改变任务相关棋盘状态，完成后通知宿主刷新任务地图。
    changeTaskMap: () => void;

    playShiftSmokeEffect?: () => void;
    isReversed?: () => boolean;
}

/**
 * 迷雾棋盘下移处理器。
 *
 * 典型流程：
 * 1. 外部传入 rowCount 和 insertRows，表示顶部要插入几行新格子。
 * 2. 当前 board 整体向下平移 rowCount 行。
 * 3. 底部被挤出棋盘的旧行会保存到 mistShiftOutRows，供外部结算或查看。
 * 4. 每个仍留在棋盘里的棋子会按新坐标重新生成 guid。
 * 5. 同步 maps、倒计时索引、选中态、任务刷新和表现层下移动画。
 */
export default class MistBoardShift {
    // 被下移挤出棋盘底部的行数据。这里会累计保存，外部调用 clearShiftOutRows 后清空。
    private mistShiftOutRows: PieceJsonPos[][] = [];

    // 下移动画播放期间加锁，避免连续触发下移导致 board 数据和节点动画错位。
    private mistBoardShifting = false;

    // 本次 GAMECHANGE 的主操作格。下移后优先恢复这个格子对应棋子的选中态。
    private gameChangeSelectedPos?: MistBoardPos;

    private boardClipMask?: cc.Mask;
    private boardClipMaskEnabledBeforeShift = false;

    constructor(private options: MistBoardShiftOptions) {}

    private get rowDirection(): number {
        return this.options.isReversed?.() ? -1 : 1;
    }

    // 进入迷雾棋盘或重置棋盘时调用，清掉本类所有运行态。
    public reset() {
        this.mistShiftOutRows = [];
        this.mistBoardShifting = false;
        this.gameChangeSelectedPos = undefined;
    }

    // GAMECHANGE 传入的是一批变化格，取第一个有效棋子格作为下移后要追踪的选中格。
    public setGameChangeSelectedPos(data: PieceJsonPos[]) {
        this.gameChangeSelectedPos = this.getGameChangeSelectedPos(data);
    }

    // 一轮 GAMECHANGE 和下移结束后清掉临时选中记录，避免影响下一次下移。
    public clearGameChangeSelectedPos() {
        this.gameChangeSelectedPos = undefined;
    }

    // 返回深一层拷贝，避免调用方直接修改内部缓存。
    public getShiftOutRows() {
        return this.mistShiftOutRows.map(row => row.map(cell => ({ ...cell })));
    }

    // 外部处理完被挤出的行后，可以主动清空缓存。
    public clearShiftOutRows() {
        this.mistShiftOutRows = [];
    }

    // 语义化入口：让调用方读起来像“把棋盘往下移动”。
    public moveBoardDown(options: MoveBoardDownOptions) {
        return this.shiftBoardDown(options);
    }

    // 离开迷雾棋盘时停止还在播放的下移动画，并恢复触摸事件。
    public stop() {
        const roots = [
            this.options.getChildByUrl('Root/Board/bottom'),
            this.options.getChildByUrl('Root/Board/items'),
            this.options.getChildByUrl('Root/Board/top'),
            this.options.getChildByUrl('Root/Board/topEffect'),
        ].filter(root => !!root && cc.isValid(root)) as cc.Node[];
        roots.forEach(root => {
            cc.Tween.stopAllByTarget(root);
        });
        this.restoreBoardClipAfterShift();
        this.options.getChildByUrl('Root/Board')?.resumeSystemEvents(true);
        this.reset();
    }

    /**
     * 执行迷雾棋盘下移。
     *
     * @param rowCount 要插入并下移的行数。
     * @param insertRows 新插入到棋盘顶部的行数据，长度必须等于 rowCount，宽度必须等于当前棋盘宽度。
     * @param animDuration 表现层下移动画时长。传 0 或负数时只改数据，不播放动画。
     * @param onFinished 下移动画完成后的回调，用于释放棋盘交互锁。
     * @param finalBoard 服务端下移回包给出的最终棋盘；存在时不再用本地棋盘推导下移结果。
     * @returns 本次被挤出底部的行数据拷贝。
     */
    public shiftBoardDown(options: ShiftBoardDownOptions) {
        const { rowCount, insertRows, animDuration = 0.25, onFinished, finalBoard } = options;
        const board = this.options.gameModel.getBoard();
        if (!this.canShiftBoard({ rowCount, insertRows, board, finalBoard })) {
            onFinished?.();
            return [];
        }

        const boardHeight = board.length;
        const boardWidth = board[0].length;

        // 先收集即将离开棋盘的数据。后面 board 会被重建，所以必须在改数据前保存。
        const shiftOutRows = this.collectShiftOutBottomRows({ board, rowCount, boardHeight, boardWidth });

        // 下移会重建整张 board，旧倒计时索引先整体清理，再由刷新流程重新登记有效棋子。
        const oldBoardGitemIds = this.collectBoardGitemIds(board);

        // 选中态要跟随棋子一起下移，所以先记住下移前的候选选中格。
        const currPosBefore = this.cloneGamePos(this.options.gameModel.getCurrGamePos());
        const prevPosBefore = this.cloneGamePos(this.options.gameModel.getPrevGamePos());
        const selectedPosBefore = this.getSelectedPosBeforeShiftDown({
            currPosBefore,
            prevPosBefore,
            board,
            boardHeight,
            boardWidth,
        });
        const nextBoard: PieceJson[][] = [];

        // 如果此时还残留拖拽过程中的 detached 节点或临时状态，先让 TouchMove 清理掉。
        this.options.getTouchMove()?.clearDragArtifactsForDelete();

        // Mining 在底部插入新行并向上移动，原迷雾棋盘在顶部插入并向下移动。
        const insertStartY = this.rowDirection < 0 ? boardHeight - rowCount : 0;
        for (let y = 0; y < boardHeight; y++) {
            nextBoard[y] = [];
            for (let x = 0; x < boardWidth; x++) {
                if (finalBoard) {
                    nextBoard[y][x] = this.cloneCellForCoord(finalBoard[y][x], x, y);
                } else if (y >= insertStartY && y < insertStartY + rowCount) {
                    nextBoard[y][x] = this.cloneCellForCoord(insertRows[y - insertStartY][x], x, y);
                } else {
                    const sourceY = y - rowCount * this.rowDirection;
                    nextBoard[y][x] = this.cloneCellForCoord(board[sourceY][x], x, y);
                }
            }
        }

        // 数据提交顺序很重要：
        // 先缓存挤出行，再清旧倒计时，再设置新 board/maps，最后刷新表现和选中态。
        this.mistShiftOutRows = this.mistShiftOutRows.concat(shiftOutRows);
        this.options.gameModel.playerManager.clearIdTimestamp(
            oldBoardGitemIds.map(id => this.options.gameModel.playerManager.getGitemTimerId(id)),
        );
        this.options.gameModel.setBoard(nextBoard);
        this.syncMapsAfterShift(nextBoard);
        this.options.refreshBoardCells();
        this.syncSelectedPosAfterShiftDown(selectedPosBefore, rowCount, boardHeight);
        this.options.changeTaskMap();
        if (animDuration > 0) {
            this.options.playShiftSmokeEffect?.();
        }
        this.playBoardShiftDown(rowCount, animDuration, onFinished);

        return shiftOutRows.map(row => row.map(cell => ({ ...cell })));
    }

    // 下移前校验数据结构，避免半截数据把棋盘重建坏。
    private canShiftBoard(options: CanShiftBoardOptions) {
        const { rowCount, insertRows, board, finalBoard } = options;
        // 动画未结束时拒绝新下移，保证一次只处理一轮棋盘位移。
        if (this.mistBoardShifting) {
            return false;
        }
        // rowCount 必须是正整数。
        if (rowCount <= 0 || rowCount !== Math.floor(rowCount)) {
            return false;
        }
        const boardHeight = board.length;
        const boardWidth = board[0]?.length || 0;
        // 空棋盘、无宽度、插入行数超过棋盘高度都不能处理。
        if (boardHeight <= 0 || boardWidth <= 0 || rowCount > boardHeight) {
            return false;
        }
        // 插入行数量必须和 rowCount 对齐。
        if (!insertRows || insertRows.length !== rowCount) {
            return false;
        }
        // 每一行宽度必须和当前棋盘宽度一致，否则 x 坐标会错位。
        for (let y = 0; y < insertRows.length; y++) {
            if (!insertRows[y] || insertRows[y].length !== boardWidth) {
                return false;
            }
        }
        if (
            finalBoard &&
            (finalBoard.length !== boardHeight || finalBoard.some(row => !row || row.length !== boardWidth))
        ) {
            return false;
        }
        return true;
    }

    // GameDataModel 里当前/上次选中坐标是数组，这里转成更易读的对象。
    private cloneGamePos(pos: number[]) {
        return {
            x: pos?.[0] ?? -1,
            y: pos?.[1] ?? -1,
        };
    }

    // 校验一个选中坐标是否还在棋盘内，并且该格确实有棋子。
    private getValidSelectedPos(options: ValidSelectedPosOptions) {
        const { pos, board, boardHeight, boardWidth } = options;
        if (!pos || pos.x < 0 || pos.y < 0 || pos.x >= boardWidth || pos.y >= boardHeight) {
            return undefined;
        }
        const cell = board[pos.y]?.[pos.x];
        if (!cell || (!cell.item && !cell.gitemid)) {
            return undefined;
        }
        return { x: pos.x, y: pos.y };
    }

    // 下移前确定“应该跟踪哪一个棋子”：本次操作格优先，其次是上次选中格，最后是当前选中格。
    private getSelectedPosBeforeShiftDown(options: SelectedPosBeforeShiftDownOptions) {
        const { currPosBefore, prevPosBefore, board, boardHeight, boardWidth } = options;
        return (
            this.getValidSelectedPos({ pos: this.gameChangeSelectedPos, board, boardHeight, boardWidth }) ||
            this.getValidSelectedPos({ pos: prevPosBefore, board, boardHeight, boardWidth }) ||
            this.getValidSelectedPos({ pos: currPosBefore, board, boardHeight, boardWidth })
        );
    }

    // 根据下移行数计算新的选中坐标，并做两次应用，兼容同帧节点刷新后的状态覆盖。
    private syncSelectedPosAfterShiftDown(
        selectedPosBefore: MistBoardPos | undefined,
        rowCount: number,
        boardHeight: number,
    ) {
        const nextY = selectedPosBefore ? selectedPosBefore.y + rowCount * this.rowDirection : -1;
        const selectedPos =
            selectedPosBefore && nextY >= 0 && nextY < boardHeight
                ? { x: selectedPosBefore.x, y: nextY }
                : undefined;
        this.applySelectedPosAfterShiftDown(selectedPos);
        this.options.scheduleOnce(() => {
            this.applySelectedPosAfterShiftDown(selectedPos);
        }, 0);
    }

    // 将新的选中坐标写回 GameDataModel，并同步 item 层 fogSelected 节点。
    private applySelectedPosAfterShiftDown(selectedPos?: MistBoardPos) {
        if (selectedPos) {
            this.options.gameModel.setCurrGamePos(selectedPos.x, selectedPos.y);
            this.options.gameModel.setPrevGamePos(selectedPos.x, selectedPos.y);
        } else {
            this.options.gameModel.setCurrGamePos(-1, -1);
            this.options.gameModel.setPrevGamePos(-1, -1);
        }

        this.refreshSelectedNode(selectedPos);
    }

    // fogSelected 与 itemC 同层，位于 itemC 前面，保证选中图显示在棋子图下面。
    private refreshSelectedNode(selectedPos?: MistBoardPos) {
        const itemRoot = this.options.getChildByUrl('Root/Board/items');
        itemRoot?.children.forEach((group, y) => {
            group.children.forEach((cell, x) => {
                const selectedNode = cell.getChildByName('fogSelected');
                if (selectedNode) {
                    selectedNode.active = !!selectedPos && selectedPos.x === x && selectedPos.y === y;
                }
            });
        });
    }

    // 从一批 GAMECHANGE 数据里取第一个有效棋子格，作为本轮下移要追踪的位置。
    private getGameChangeSelectedPos(data: PieceJsonPos[]) {
        const element = data.find(v => v.x >= 0 && v.y >= 0 && (!!v.item || !!v.gitemid));
        return element ? { x: element.x, y: element.y } : undefined;
    }

    // 服务端/本地数据有时可能是字符串或 undefined，统一转成数字，非法值走默认值。
    private normalizeNumber(value: unknown, defaultValue = 0): number {
        const num = Number(value);
        return isNaN(num) ? defaultValue : num;
    }

    // 复制一个棋盘格数据，避免直接复用旧对象引用造成新旧 board 互相影响。
    private cloneCell(cell?: PieceJson): PieceJson {
        return {
            item: this.normalizeNumber(cell?.item),
            mask: this.normalizeNumber(cell?.mask),
            guid: this.normalizeNumber(cell?.guid),
            end_time: this.normalizeNumber(cell?.end_time),
            gitemid: this.normalizeNumber(cell?.gitemid),
            num: this.normalizeNumber(cell?.num),
            state: this.normalizeNumber(cell?.state),
            type: this.normalizeNumber(cell?.type),
            shade: this.normalizeNumber(cell?.shade),
        };
    }

    // 复制棋子到新坐标时，guid 要跟着新坐标变化；空格保持 guid=0。
    private cloneCellForCoord(cell: PieceJson | undefined, x: number, y: number): PieceJson {
        const nextCell = this.cloneCell(cell);
        nextCell.guid = nextCell.item !== 0 || nextCell.gitemid !== 0 ? this.options.getBoardGuidByCoord(x, y) : 0;
        return nextCell;
    }

    // 复制棋盘格并附带 x/y 坐标，用于记录被挤出棋盘的行数据。
    private cloneCellToPos(cell: PieceJson | undefined, x: number, y: number): PieceJsonPos {
        const nextCell = this.cloneCell(cell);
        return {
            ...nextCell,
            x,
            y,
            guid: nextCell.guid || this.options.getBoardGuidByCoord(x, y),
        };
    }

    // 收集底部 rowCount 行。它们在本次下移后会离开棋盘，所以要提前保存。
    private collectShiftOutBottomRows(options: CollectShiftOutBottomRowsOptions) {
        const { board, rowCount, boardHeight, boardWidth } = options;
        const shiftOutRows: PieceJsonPos[][] = [];
        const startY = this.rowDirection < 0 ? 0 : boardHeight - rowCount;
        for (let y = startY; y < startY + rowCount; y++) {
            const rowIndex = y - startY;
            shiftOutRows[rowIndex] = [];
            for (let x = 0; x < boardWidth; x++) {
                shiftOutRows[rowIndex][x] = this.cloneCellToPos(board[y][x], x, y);
            }
        }
        return shiftOutRows;
    }

    // 收集旧棋盘上的所有 gitemid，用于清理 PlayerManager 里的倒计时索引。
    private collectBoardGitemIds(board: PieceJson[][]) {
        const ids: number[] = [];
        const idSet = new Set<number>();
        board.forEach(row => {
            row.forEach(cell => {
                const gitemid = cell?.gitemid || 0;
                if (gitemid && !idSet.has(gitemid)) {
                    idSet.add(gitemid);
                    ids.push(gitemid);
                }
            });
        });
        return ids;
    }

    // board 重排后重建 maps。网络回调常用 maps 通过 gitemid 查棋子，所以它必须和 board 同步。
    private syncMapsAfterShift(board: PieceJson[][]) {
        const oldMaps = this.options.gameModel.maps || [];
        const oldMapByGitemId = new Map<number, mapData>();

        // 旧 maps 里的 index/choose 等字段不在 PieceJson 内，需要按 gitemid 尽量带回去。
        oldMaps.forEach(item => {
            if (item['gitemid']) {
                oldMapByGitemId.set(item['gitemid'], item);
            }
        });

        const nextMaps: mapData[] = [];
        const usedGitemIds = new Set<number>();
        board.forEach(row => {
            row.forEach(cell => {
                // 空格和重复 gitemid 都不写入 maps。
                if (!cell.gitemid || usedGitemIds.has(cell.gitemid)) {
                    return;
                }
                usedGitemIds.add(cell.gitemid);
                const oldMap = oldMapByGitemId.get(cell.gitemid);
                nextMaps.push({
                    'end_time': cell.end_time,
                    'gitemid': cell.gitemid,
                    'guid': cell.guid,
                    'id': cell.item,
                    'num': cell.num,
                    'state': cell.state,
                    'index': oldMap?.['index'] ?? 0,
                    'choose': oldMap?.['choose'],
                    'type': cell.type,
                    'mask': cell.mask,
                    'shade': cell.shade,
                });
            });
        });
        this.options.gameModel.setMaps(nextMaps);
    }

    private enableBoardClipForShift(boardNode: cc.Node) {
        const existingMask = boardNode.getComponent(cc.Mask);
        const mask = existingMask || boardNode.addComponent(cc.Mask);
        this.boardClipMask = mask;
        this.boardClipMaskEnabledBeforeShift = existingMask ? existingMask.enabled : false;
        mask.type = cc.Mask.Type.RECT;
        mask.inverted = false;
        mask.enabled = true;
    }

    private restoreBoardClipAfterShift() {
        if (this.boardClipMask && cc.isValid(this.boardClipMask.node)) {
            this.boardClipMask.enabled = this.boardClipMaskEnabledBeforeShift;
        }
        this.boardClipMask = undefined;
        this.boardClipMaskEnabledBeforeShift = false;
    }

    // 播放下移动画：四层棋盘先整体抬高，再 tween 回原位，看起来就是棋盘被新行挤下去。
    private playBoardShiftDown(rowCount: number, duration: number, onFinished?: () => void) {
        const roots = [
            this.options.getChildByUrl('Root/Board/bottom'),
            this.options.getChildByUrl('Root/Board/items'),
            this.options.getChildByUrl('Root/Board/top'),
            this.options.getChildByUrl('Root/Board/topEffect'),
        ].filter(root => !!root && cc.isValid(root)) as cc.Node[];

        // 没有节点或不需要动画时，直接解锁，数据层已经完成下移。
        if (roots.length === 0 || duration <= 0) {
            this.mistBoardShifting = false;
            onFinished?.();
            return;
        }

        const boardNode = this.options.getChildByUrl('Root/Board');
        const distance = rowCount * PieceHigh * this.rowDirection;
        let tweenCount = roots.length;
        let finished = false;
        this.mistBoardShifting = true;

        // 动画期间暂停棋盘事件，避免玩家在节点位移中继续拖拽/点击。
        if (boardNode) {
            this.enableBoardClipForShift(boardNode);
        }
        boardNode?.pauseSystemEvents(true);

        const finishShift = () => {
            if (finished) {
                return;
            }
            finished = true;
            this.mistBoardShifting = false;
            this.restoreBoardClipAfterShift();
            boardNode?.resumeSystemEvents(true);
            onFinished?.();
        };
        const finishOneTween = () => {
            tweenCount--;
            if (tweenCount <= 0) {
                finishShift();
            }
        };

        // 每一层都从“抬高后的 y”回到原始 y，视觉上保持四层同步下落。
        roots.forEach(root => {
            cc.Tween.stopAllByTarget(root);
            const originY = root.y;
            root.y = originY + distance;
            cc.tween(root).to(duration, { y: originY }, { easing: 'quadOut' }).call(finishOneTween).start();
        });
        this.options.scheduleOnce(finishShift, duration + 0.1);
    }
}
