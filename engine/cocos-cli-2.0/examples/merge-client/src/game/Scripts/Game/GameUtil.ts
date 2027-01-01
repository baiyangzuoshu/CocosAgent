import { type PieceJson, type Pos } from '../Config/types';
type SkipEmptyPos = (x: number, y: number, board: PieceJson[][]) => boolean;
type FindDirectionsEmptyOptions = {
    startX: number;
    startY: number;
    board: PieceJson[][];
    num: number;
    skipEmptyPos?: SkipEmptyPos;
};
type FindNearestEmptyOptions = {
    startX: number;
    startY: number;
    board: PieceJson[][];
    num?: number;
    skipEmptyPos?: SkipEmptyPos;
};
type IsAroundAutoGeneratorOptions = {
    x: number;
    y: number;
    board: PieceJson[][];
    isAutoGeneratorCell: (cell: PieceJson) => boolean;
};
export default class GameUtil {
    private constructor() {}
    public static findNearestEmptyPos: string[] = [];

    // 定义周围8个方向的偏移量（摩尔邻域）
    private static directions = [
        { dx: 1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: -1 },
    ]; // 右, 下, 左, 上
    private static readonly surroundingDirections = [
        { dx: -1, dy: -1 },
        { dx: 0, dy: -1 },
        { dx: 1, dy: -1 },
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
        { dx: -1, dy: 1 },
        { dx: 0, dy: 1 },
        { dx: 1, dy: 1 },
    ];
    /**
     * 查找目标格子八方向上的空位。
     * 只检查起点周围 1 圈，按“左上 -> 上 -> 右上 -> 左 -> 右 -> 左下 -> 下 -> 右下”的顺序收集，
     * 命中 `num` 个后立即返回，常用于需要在邻格内直接落子的场景。
     *
     * @param startX 起点 X 坐标
     * @param startY 起点 Y 坐标
     * @param board 当前棋盘数据
     * @param num 最多需要返回多少个空位
     * @returns 邻近空位列表；空位判定为 `gitemid === 0 && mask === 0`
     */
    public static finddirectionsEmpty(options: FindDirectionsEmptyOptions): Pos[] {
        const { startX, startY, board, num, skipEmptyPos } = options;
        const gridHeight = board?.length || 0;
        const gridWidth = board?.[0]?.length || 0;
        if (gridHeight <= 0 || gridWidth <= 0) {
            return [];
        }

        const limit = Math.max(0, Math.floor(num));
        if (limit === 0) {
            return [];
        }

        const emptyPosList: Pos[] = [];
        for (const direction of GameUtil.surroundingDirections) {
            const x = startX + direction.dx;
            const y = startY + direction.dy;

            if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) {
                continue;
            }

            if (board[y]?.[x]?.gitemid === 0 && board[y]?.[x]?.mask === 0 && !skipEmptyPos?.(x, y, board)) {
                emptyPosList.push({ x, y });
                if (emptyPosList.length >= limit) {
                    break;
                }
            }
        }

        return emptyPosList;
    }

    /**
     * 从起点开始查找最近的空位。
     * 先检查起点本身；如果不可用，再按顺时针螺旋一圈圈向外扩散，
     * 因此返回结果既满足“可放置”，也尽量保持和起点的距离最近。
     *
     * @param startX 起点 X 坐标
     * @param startY 起点 Y 坐标
     * @param board 当前棋盘数据
     * @param num 需要返回的空位数量；`1` 时返回单个坐标，大于 `1` 时返回数组
     * @returns `num === 1` 时返回最近空位或 `null`；否则返回空位列表
     */
    public static findNearestEmpty(options: FindNearestEmptyOptions) {
        const { startX, startY, board, num = 1, skipEmptyPos } = options;
        const gridHeight = board.length;
        const gridWidth = board[0]?.length || 0;
        if (gridHeight <= 0 || gridWidth <= 0) {
            return num > 1 ? [] : null;
        }

        const limit = Math.max(1, Math.floor(num));
        const result: Pos[] = [];
        const tryCollectPos = (x: number, y: number) => {
            if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) {
                return false;
            }
            if (!GameUtil.isPositionEmptyFunc(x, y, board)) {
                return false;
            }
            if (skipEmptyPos && skipEmptyPos(x, y, board)) {
                return false;
            }

            result.push({ x, y });
            return result.length >= limit;
        };

        // 起点本身就是空位时优先返回，避免不必要地向外扩散。
        if (tryCollectPos(startX, startY)) {
            return num > 1 ? result : result[0];
        }

        let x = startX,
            y = startY;
        let step = 1;
        let directionIndex = 0;
        // 以起点为中心做顺时针螺旋搜索：每扩一层，就检查当前“外圈”上的候选格子。
        for (let layer = 1; layer <= Math.max(gridWidth, gridHeight); layer++) {
            for (let side = 0; side < 4; side++) {
                const currentDirection = GameUtil.directions[directionIndex];
                for (let i = 0; i < (side < 2 ? step : step + 1); i++) {
                    x += currentDirection.dx;
                    y += currentDirection.dy;

                    if (tryCollectPos(x, y)) {
                        return num > 1 ? result : result[0];
                    }
                }
                directionIndex = (directionIndex + 1) % 4;
            }
            step += 2;
        }

        return num > 1 ? result : result[0] || null;
    }

    public static isAroundAutoGenerator(options: IsAroundAutoGeneratorOptions) {
        const { x, y, board, isAutoGeneratorCell } = options;
        const gridHeight = board?.length || 0;
        const gridWidth = board?.[0]?.length || 0;
        if (gridHeight <= 0 || gridWidth <= 0) {
            return false;
        }

        for (const direction of GameUtil.surroundingDirections) {
            const nearX = x + direction.dx;
            const nearY = y + direction.dy;
            if (nearX < 0 || nearX >= gridWidth || nearY < 0 || nearY >= gridHeight) {
                continue;
            }

            const cell = board[nearY]?.[nearX];
            if (cell && cell.mask === 0 && isAutoGeneratorCell(cell)) {
                return true;
            }
        }

        return false;
    }

    private static isPositionEmptyFunc(x: number, y: number, board: PieceJson[][]) {
        const cell = board?.[y]?.[x];
        if (!cell) return false;

        const mask = cell.mask;
        const item = cell.item;

        // mask === 0 && item === 0 表示可放置；findNearestEmptyPos 用于临时占位避免重复。
        return mask === 0 && item === 0 && !GameUtil.findNearestEmptyPos.includes(`${x}-${y}`);
    }
}
