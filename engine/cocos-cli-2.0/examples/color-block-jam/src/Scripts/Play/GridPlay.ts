import { quietLog } from "../../platform/log";
import { EventManager } from '../../FrameWork/manager/EventManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import {
    BLOCK_SIZE,
    BundleName,
    FailType,
    GameState,
    GamePlayType,
    GAMEPLAY_SORT_WEIGHT,
    GridOffset,
    SoundID,
    UIEventName,
} from '../Constant';
import { GameBlock } from '../Game/GameBlock';
import { BlockManager } from '../Manager/BlockManager';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import type { Cell, DoorInfo, MapData } from '../types';

type GridDoorField = 'oppositeGirdData' | 'invertGirdData';
type GridDoorMode = 0 | 1 | 2;
type GridDoorStateData = { mode: GridDoorMode; field: GridDoorField | null; mask: number[] };
type GridDoorState = { disabled: boolean; spriteFrames: Map<number, cc.SpriteFrame> };
type GridDoorRotationEntry = {
    id: number;
    block: GameBlock;
    door: DoorInfo;
    field: GridDoorField;
    mask: number[];
    slotOrder: number[];
};

type GridDoorManager = {
    doorBlocks: cc.Node[];
    doors: DoorInfo[];
    map: cc.Node;
    mapData: MapData;
    placements: Map<number, { cells: Cell[] }>;
    _levelHasFenceDoor: boolean;
    _levelHasDirDoor: boolean;
    _levelHasColorsDoor: boolean;
    _levelHaBianckDoor: boolean;
    _collectMovableBoxesForChance(): cc.Node[];
    _getSoloMergeGroupIfOnlyOneLeft(movableBlocks: cc.Node[]): { mid: number; nodes: cc.Node[] } | null;
    _mergeGroupHasEliminationChanceByBfs(groupNodes: cc.Node[], openDoors: DoorInfo[]): boolean;
    canBlockEliminateToDoorNow(blockNode: cc.Node, doorNode: cc.Node): boolean;
    getOccupiedCellsForId?(id: number): Cell[];
    hasAnyEliminationChance(): boolean;
    canReviveNarrowDoors(): boolean;
    isCleared(): boolean;
    isDoorOpenNow(door: DoorInfo): boolean;
};

type SlideData = {
    block: cc.Node;
    id: number;
    moveDir: number;
    overrideCells?: Cell[];
    targetDoor?: DoorInfo;
};

type SlideResult = { ok: boolean; door?: DoorInfo; reason?: string; usedDir?: number };
type EliminationResult =
    | { removed: boolean; reason: string; doors?: undefined; door?: undefined }
    | { removed: boolean; doors: DoorInfo[]; reason?: undefined; door?: undefined };
type SingleDoorEliminationResult =
    | EliminationResult
    | { removed: boolean; door: DoorInfo; reason?: undefined; doors?: undefined };

type GridDoorManagerPrototype = {
    loadMap(this: GridDoorManager, mapData: MapData): Promise<void>;
    tickDoorsAndCheckStuck(this: GridDoorManager): void;
    reviveOpenDoors(this: GridDoorManager): void;
    maybeEliminate(this: GridDoorManager, block: cc.Node, id: number, cells?: Cell[]): SingleDoorEliminationResult;
    maybeEliminatePro(
        this: GridDoorManager,
        block: cc.Node,
        id: number,
        cells?: Cell[],
        moveDir?: number,
    ): EliminationResult;
    simulateSlideToDoor(this: GridDoorManager, data: SlideData): SlideResult;
    hasAnyEliminationChance(this: GridDoorManager): boolean;
    checkDoorStuckAfterDoorChanged(this: GridDoorManager): void;
};

const GRID_DOOR_FIELDS: GridDoorField[] = ['oppositeGirdData', 'invertGirdData'];
const MOVE_DIRS = [1, 2, 3, 4];

function installGridPlay() {
    if (GridPlay.installed) return;
    GridPlay.installed = true;

    const prototype = BlockManager.prototype as unknown as GridDoorManagerPrototype;
    const loadMap = prototype.loadMap;
    const tickDoorsAndCheckStuck = prototype.tickDoorsAndCheckStuck;
    const reviveOpenDoors = prototype.reviveOpenDoors;
    const maybeEliminate = prototype.maybeEliminate;
    const maybeEliminatePro = prototype.maybeEliminatePro;
    const simulateSlideToDoor = prototype.simulateSlideToDoor;
    const hasAnyEliminationChance = prototype.hasAnyEliminationChance;
    const checkDoorStuckAfterDoorChanged = prototype.checkDoorStuckAfterDoorChanged;

    prototype.loadMap = async function (mapData: MapData) {
        const result = await loadMap.call(this, mapData);
        await GridPlay.onMapLoaded(this, mapData);
        return result;
    };

    prototype.tickDoorsAndCheckStuck = function () {
        GridPlay.rotateDoorIDsGrid(this, 'tick');
        try {
            return tickDoorsAndCheckStuck.call(this);
        } finally {
            GridPlay.refreshGridDoorVisuals(this);
        }
    };

    prototype.reviveOpenDoors = function () {
        const result = reviveOpenDoors.call(this);
        GridPlay.getState(this).disabled = true;
        GridPlay.refreshGridDoorVisuals(this);
        return result;
    };

    prototype.maybeEliminate = function (block: cc.Node, id: number, cells?: Cell[]) {
        const result = GridPlay.withDoorView(this, () => maybeEliminate.call(this, block, id, cells));
        return GridPlay.restoreDoorReferences(this, result);
    };

    prototype.maybeEliminatePro = function (...args: [block: cc.Node, id: number, cells?: Cell[], direction?: number]) {
        const [block, id, cells] = args;
        const result = GridPlay.withDoorView(this, () => maybeEliminatePro.call(this, block, id, cells));
        return GridPlay.restoreDoorReferences(this, result);
    };

    prototype.simulateSlideToDoor = function (data: {
        block: cc.Node;
        id: number;
        moveDir: number;
        overrideCells?: Cell[];
        targetDoor?: DoorInfo;
    }) {
        const configuredTargetDoor = data.targetDoor;
        const targetDoorId = Number(configuredTargetDoor?.node?.getComponent(GameBlock)?.id);
        const isGridDoor =
            configuredTargetDoor !== undefined && GridPlay.getDoorIDsGrid(this).indexOf(targetDoorId) !== -1;
        const outwardDir =
            isGridDoor && configuredTargetDoor ? GridPlay.getDoorOutwardDirection(configuredTargetDoor.node) : 0;
        const directions = outwardDir
            ? [outwardDir]
            : data.moveDir > 0
              ? [data.moveDir, ...MOVE_DIRS]
              : MOVE_DIRS.slice();
        if (isGridDoor && outwardDir > 0 && configuredTargetDoor) {
            const passage = GridPlay.getPassageCells(this, configuredTargetDoor);
            const requiredSpan = GridPlay.getRequiredDoorSpan(this, data, outwardDir);
            const maxOpenRun = GridPlay.getMaxContinuousDoorSpan(passage, outwardDir);
            const blockCells: Cell[] = data.overrideCells?.length
                ? data.overrideCells
                : (this.placements?.get(data.id)?.cells ?? this.getOccupiedCellsForId?.(data.id) ?? []);
            const isVerticalExit = outwardDir === 1 || outwardDir === 2;
            const blockLanes = new Set(blockCells.map(cell => (isVerticalExit ? cell.col : cell.row)));
            const openLanes = new Set(passage.map(cell => (isVerticalExit ? cell.col : cell.row)));
            const isAlignedWithOpenLanes =
                blockLanes.size > 0 && Array.from(blockLanes).every(lane => openLanes.has(lane));
            if (requiredSpan > maxOpenRun) {
                return { ok: false, reason: 'GRID_DOOR_SPAN_BLOCKED' };
            }
            if (!isAlignedWithOpenLanes) return { ok: false, reason: 'GRID_DOOR_LANE_MISMATCH' };
        }
        let lastResult: SlideResult = { ok: false, reason: 'GRID_DOOR_BLOCKED' };
        for (const direction of Array.from(new Set(directions))) {
            const viewedDoors = GridPlay.getSimulationDoorView(this, direction);
            const blockedCells = GridPlay.getBlockedCellsForMove(this);
            const targetDoor = configuredTargetDoor
                ? viewedDoors.find(door => door.node === configuredTargetDoor.node)
                : undefined;
            if (configuredTargetDoor && !targetDoor) continue;

            const result = GridPlay.withDoors(this, viewedDoors, () =>
                GridPlay.withGridDoorBlockers(this, blockedCells, () =>
                    simulateSlideToDoor.call(this, { ...data, moveDir: direction, targetDoor }),
                ),
            );
            lastResult = GridPlay.restoreDoorReferences(this, result);
            if (result?.ok && (!result.usedDir || result.usedDir === direction)) return lastResult;
            if (isGridDoor && outwardDir > 0 && result?.ok && result.usedDir !== direction) {
                lastResult = { ok: false, reason: 'GRID_DOOR_DIRECTION_MISMATCH', usedDir: result.usedDir };
            }
        }
        return lastResult;
    };

    prototype.hasAnyEliminationChance = function () {
        if (GridPlay.getDoorIDsGrid(this).length === 0) return hasAnyEliminationChance.call(this);

        const previousDirDoorFlag = this._levelHasDirDoor;
        this._levelHasDirDoor = true;
        try {
            const movableBlocks: cc.Node[] = this._collectMovableBoxesForChance();
            if (movableBlocks.length === 0) return true;

            const soloMerge = this._getSoloMergeGroupIfOnlyOneLeft(movableBlocks);
            if (soloMerge) {
                const openDoors = GridPlay.getDoorView(this).filter(
                    door => this.doorBlocks.indexOf(door.node) !== -1 && this.isDoorOpenNow(door),
                );
                return GridPlay.withDoors(this, openDoors, () =>
                    GridPlay.withGridDoorBlockers(this, GridPlay.getBlockedCellsForMove(this), () =>
                        this._mergeGroupHasEliminationChanceByBfs(soloMerge.nodes, openDoors),
                    ),
                );
            }

            const gridDoorIds = new Set(GridPlay.getDoorIDsGrid(this));
            for (const block of movableBlocks) {
                const blockInfo = block.getComponent(GameBlock);
                if (!blockInfo) continue;

                const id = Number(blockInfo.id);
                const cells: Cell[] = this.placements?.get(id)?.cells ?? this.getOccupiedCellsForId?.(id) ?? [];
                for (const door of GridPlay.getDoors(this)) {
                    if (this.doorBlocks.indexOf(door.node) === -1) continue;
                    if (!this.canBlockEliminateToDoorNow(block, door.node)) continue;

                    if (gridDoorIds.has(Number(door.node.getComponent(GameBlock)?.id))) {
                        const direction = GridPlay.getDoorOutwardDirection(door.node);
                        const blockDirection = Number(blockInfo.info['dir'] ?? 0);
                        if (
                            !direction ||
                            (blockDirection === 1 && (direction === 1 || direction === 2)) ||
                            (blockDirection === 2 && (direction === 3 || direction === 4))
                        ) {
                            continue;
                        }

                        const passage = GridPlay.getPassageCells(this, door);
                        const requiredSpan = GridPlay.getRequiredDoorSpan(
                            this,
                            { block, id, overrideCells: cells },
                            direction,
                        );
                        if (requiredSpan > GridPlay.getMaxContinuousDoorSpan(passage, direction)) continue;
                    }

                    return true;
                }
            }

            return false;
        } finally {
            this._levelHasDirDoor = previousDirDoorFlag;
        }
    };

    prototype.checkDoorStuckAfterDoorChanged = function () {
        if (!GridPlay.hasActiveGridLocks(this)) {
            return checkDoorStuckAfterDoorChanged.call(this);
        }

        // Keep existing fail handling intact when another door mechanism is present.
        if (this._levelHasFenceDoor || this._levelHasDirDoor || this._levelHasColorsDoor || this._levelHaBianckDoor) {
            return checkDoorStuckAfterDoorChanged.call(this);
        }

        const gameManager = GameManager.getInstance();
        if (this.isCleared() || gameManager.state !== GameState.Start || this.hasAnyEliminationChance()) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.fail);
        gameManager.restartCount++;
        gameManager.failType = this.canReviveNarrowDoors() ? FailType.NarrowDoor : FailType.GridDoor;
        gameManager.state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
    };
}

const GridPlay = {
    installed: false as boolean,
    states: new WeakMap<object, GridDoorState>(),

    install: installGridPlay,

    reviveGridDoorState(manager: BlockManager): boolean {
        const gridManager = manager as unknown as GridDoorManager;
        const rotated = GridPlay.rotateDoorIDsGrid(gridManager, 'revive');
        GridPlay.refreshGridDoorVisuals(gridManager);
        return rotated;
    },

    getState(manager: object): GridDoorState {
        let state = GridPlay.states.get(manager);
        if (!state) {
            state = { disabled: false, spriteFrames: new Map<number, cc.SpriteFrame>() };
            GridPlay.states.set(manager, state);
        }
        return state;
    },

    async onMapLoaded(manager: GridDoorManager, mapData: MapData) {
        manager.mapData['doorIDsGrid'] = Array.isArray(mapData['doorIDsGrid'])
            ? mapData['doorIDsGrid'].map(id => `${id}`.trim())
            : [];
        GridPlay.registerGridDoorGameplay(manager);
        GridPlay.states.set(manager, { disabled: false, spriteFrames: new Map<number, cc.SpriteFrame>() });
        GridPlay.inheritGridDoorModes(manager);
        await GridPlay.loadGridDoorSpriteFrames(manager);
        GridPlay.refreshGridDoorVisuals(manager);
    },

    registerGridDoorGameplay(manager: GridDoorManager) {
        if (GridPlay.getDoorIDsGrid(manager).length === 0) return;

        const gamePlayArr = GameManager.getInstance().gamePlayArr;
        if (gamePlayArr.indexOf(GamePlayType.PlayGridDoor) === -1) {
            gamePlayArr.push(GamePlayType.PlayGridDoor);
        }
        gamePlayArr.sort((a: number, b: number) => {
            const weightA = GAMEPLAY_SORT_WEIGHT[a] ?? 9999;
            const weightB = GAMEPLAY_SORT_WEIGHT[b] ?? 9999;
            return weightB - weightA || b - a;
        });
    },

    getDoorIDsGrid(manager: GridDoorManager): number[] {
        const ids = manager.mapData?.['doorIDsGrid'];
        if (!Array.isArray(ids)) return [];
        const result: number[] = [];
        for (const value of ids) {
            const id = Number(value);
            if (!Number.isFinite(id) || id <= 0 || result.indexOf(id) !== -1) continue;
            result.push(id);
        }
        return result;
    },

    inheritGridDoorModes(manager: GridDoorManager) {
        const ids = GridPlay.getDoorIDsGrid(manager);
        const configuredModes = ids
            .map(id => GridPlay.getDoorBlock(manager, id))
            .filter((block): block is GameBlock => !!block)
            .map(block => GridPlay.getGridDoorMode(block))
            .filter(mode => mode !== 0);
        if (configuredModes.length === 0) return;

        // Mode 0 is an empty slot. It inherits the nearest configured mode before it in the cycle.
        let inheritedMode = configuredModes[configuredModes.length - 1];
        for (const id of ids) {
            const door = GridPlay.getDoorInfo(manager, id);
            const block = GridPlay.getDoorBlock(manager, id);
            if (!door?.cells?.length || !block) continue;

            const mode = GridPlay.getGridDoorMode(block);
            if (mode !== 0) {
                inheritedMode = mode;
                continue;
            }

            block.info.doorGridMode = inheritedMode;
            GridPlay.ensureGridDoorData(block, door.cells.length);
        }
    },

    getDoors(manager: GridDoorManager): DoorInfo[] {
        return Array.isArray(manager.doors) ? manager.doors : [];
    },

    getDoorInfo(manager: GridDoorManager, id: number): DoorInfo | undefined {
        return GridPlay.getDoors(manager).find(door => Number(door.node?.getComponent(GameBlock)?.id) === id);
    },

    getDoorBlock(manager: GridDoorManager, id: number): GameBlock | null {
        for (const node of manager.doorBlocks || []) {
            if (!node || !node.isValid) continue;
            const block = node.getComponent(GameBlock);
            if (block && Number(block.id) === id) return block;
        }
        return null;
    },

    getGridDoorMode(block: GameBlock): GridDoorMode {
        const mode = Number(block.info.doorGridMode);
        return mode === 1 || mode === 2 ? mode : 0;
    },

    getGridDoorField(mode: GridDoorMode): GridDoorField | null {
        if (mode === 1) return 'oppositeGirdData';
        if (mode === 2) return 'invertGirdData';
        return null;
    },

    getGridDoorMask(block: GameBlock, field: GridDoorField, cellCount: number): number[] {
        const current = Array.isArray(block.info[field]) ? block.info[field] : [];
        const normalized = Array.from({ length: cellCount }, (_, index) => (Number(current[index]) === 0 ? 0 : 1));
        block.info[field] = normalized;
        return normalized;
    },

    ensureGridDoorData(block: GameBlock, cellCount: number): GridDoorStateData {
        const mode = GridPlay.getGridDoorMode(block);
        const oppositeMask = GridPlay.getGridDoorMask(block, 'oppositeGirdData', cellCount);
        const invertMask = GridPlay.getGridDoorMask(block, 'invertGirdData', cellCount);
        if (mode === 1) invertMask.fill(1);
        else if (mode === 2) oppositeMask.fill(1);
        else {
            oppositeMask.fill(1);
            invertMask.fill(1);
        }
        const field = GridPlay.getGridDoorField(mode);
        return {
            mode,
            field,
            mask: field === 'oppositeGirdData' ? oppositeMask : field === 'invertGirdData' ? invertMask : [],
        };
    },

    getSpriteIndex(options: { node: cc.Node; field: GridDoorField; door: DoorInfo; cell: Cell }): number {
        const { node, field, door, cell } = options;
        const match = /^door(1[0-2]|[1-9])$/i.exec(node?.name ?? '');
        if (!match) return 0;
        const doorType = Number(match[1]);
        let spriteIndex: number;
        if (doorType <= 3) spriteIndex = field === 'oppositeGirdData' ? 2 : 1;
        else if (doorType <= 6) spriteIndex = field === 'oppositeGirdData' ? 3 : 4;
        else if (doorType <= 9) spriteIndex = field === 'oppositeGirdData' ? 1 : 2;
        else spriteIndex = field === 'oppositeGirdData' ? 4 : 3;

        if ((doorType >= 4 && doorType <= 6) || doorType >= 10) {
            const centerRow = door.cells.reduce((sum, item) => sum + item.row, 0) / door.cells.length;
            if (cell.row <= centerRow) {
                // 5 and 6 are the above-exit variants of the existing 3 and 4 arrows.
                if (spriteIndex === 3) return 5;
                if (spriteIndex === 4) return 6;
            }
        }
        return spriteIndex;
    },

    getDoorCellIndex(door: DoorInfo, field: GridDoorField, index: number): number {
        const cells = door?.cells;
        if (!cells || index <= 0 || index > cells.length) return -1;
        const match = /^door(1[0-2]|[1-9])$/i.exec(door.node?.name ?? '');
        const doorType = match ? Number(match[1]) : 0;
        const reverseCellOrder = match
            ? field === 'oppositeGirdData'
                ? doorType >= 7
                : doorType <= 6
            : field === 'invertGirdData';
        return reverseCellOrder ? cells.length - index : index - 1;
    },

    getBlockedCells(manager: GridDoorManager, door: DoorInfo, field: GridDoorField): Cell[] {
        if (!door?.cells?.length || GridPlay.getState(manager).disabled) return [];
        const doorId = Number(door.node?.getComponent(GameBlock)?.id);
        if (GridPlay.getDoorIDsGrid(manager).indexOf(doorId) === -1) return [];
        const block = door.node.getComponent(GameBlock);
        if (!block) return [];
        const state = GridPlay.ensureGridDoorData(block, door.cells.length);
        if (state.field !== field) return [];
        const blocked: Cell[] = [];
        for (let maskIndex = 0; maskIndex < state.mask.length; maskIndex++) {
            if (state.mask[maskIndex] !== 0) continue;
            const cellIndex = GridPlay.getDoorCellIndex(door, field, maskIndex + 1);
            if (door.cells[cellIndex]) blocked.push(door.cells[cellIndex]);
        }
        return blocked;
    },

    getGridDoorBlockedCells(manager: GridDoorManager, door: DoorInfo): Cell[] {
        const blocked = new Map<string, Cell>();
        for (const field of GRID_DOOR_FIELDS) {
            for (const cell of GridPlay.getBlockedCells(manager, door, field)) {
                blocked.set(`${cell.row},${cell.col}`, cell);
            }
        }
        return Array.from(blocked.values());
    },

    hasActiveGridLocks(manager: GridDoorManager): boolean {
        if (GridPlay.getState(manager).disabled) return false;
        for (const id of GridPlay.getDoorIDsGrid(manager)) {
            const door = GridPlay.getDoorInfo(manager, id);
            const block = GridPlay.getDoorBlock(manager, id);
            if (!door?.cells?.length || !block) continue;
            const state = GridPlay.ensureGridDoorData(block, door.cells.length);
            if (state.mask.includes(0)) return true;
        }
        return false;
    },

    getPassageCells(manager: GridDoorManager, door: DoorInfo): Cell[] {
        if (!door?.cells?.length) return [];
        const blocked = new Set(GridPlay.getGridDoorBlockedCells(manager, door).map(cell => `${cell.row},${cell.col}`));
        const narrow = door.node.getComponent(GameBlock)?.narrow;
        const cells = narrow ? narrow.passage(door.cells) : door.cells;
        return cells.filter(cell => !blocked.has(`${cell.row},${cell.col}`));
    },

    getDoorView(manager: GridDoorManager): DoorInfo[] {
        const selectedIds = GridPlay.getDoorIDsGrid(manager);
        const originalDoors = GridPlay.getDoors(manager);
        if (selectedIds.length === 0) return originalDoors;
        const selected = new Set(selectedIds);
        const viewed: DoorInfo[] = [];
        for (const door of originalDoors) {
            const id = Number(door.node?.getComponent(GameBlock)?.id);
            if (!selected.has(id)) {
                viewed.push(door);
                continue;
            }
            const cells = GridPlay.getPassageCells(manager, door);
            if (cells.length > 0) viewed.push({ ...door, cells });
        }
        return viewed;
    },

    getSimulationDoorView(manager: GridDoorManager, direction: number): DoorInfo[] {
        const selected = new Set(GridPlay.getDoorIDsGrid(manager));
        const viewed: DoorInfo[] = [];
        for (const door of GridPlay.getDoors(manager)) {
            const id = Number(door.node?.getComponent(GameBlock)?.id);
            if (!selected.has(id)) {
                viewed.push(door);
                continue;
            }
            const passageCells = GridPlay.getPassageCells(manager, door);
            if (passageCells.length === 0) continue;
            const cells = passageCells.slice();
            const block = door.node.getComponent(GameBlock);
            const outwardDir = GridPlay.getDoorOutwardDirection(door.node);
            if (outwardDir === direction && !(Number(block?.info['bianckTag'] ?? 0) > 0 && block?.bianckState)) {
                const delta = GridPlay.getDirectionDelta(direction);
                for (const cell of GridPlay.getGridDoorBlockedCells(manager, door)) {
                    cells.push({ row: cell.row + delta.dr, col: cell.col + delta.dc });
                }
            }
            viewed.push({ ...door, cells });
        }
        return viewed;
    },

    getDoorOutwardDirection(node: cc.Node): number {
        const match = /^door(1[0-2]|[1-9])$/i.exec(node?.name ?? '');
        if (!match) return 0;
        const doorType = Number(match[1]);
        if (doorType <= 3) return 1;
        if (doorType <= 6) return 3;
        if (doorType <= 9) return 2;
        return 4;
    },

    logGridDoorElimination(
        ...args: [
            manager: BlockManager,
            door: DoorInfo,
            blockId: number,
            cells: Cell[],
            node: cc.Node,
            requestedMoveDir: number,
            simulationUsedDir?: number,
        ]
    ) {
        const [manager, door, blockId, cells, node, requestedMoveDir, simulationUsedDir] = args;
        const gridManager = manager as unknown as GridDoorManager;
        const doorId = Number(door.node?.getComponent(GameBlock)?.id);
        const doorIDsGrid = GridPlay.getDoorIDsGrid(gridManager);
        const arrayIndex = doorIDsGrid.indexOf(doorId);
        if (arrayIndex === -1) return;
        const outwardDir = GridPlay.getDoorOutwardDirection(door.node);
        if (outwardDir <= 0) return;
        GridPlay.logGridDoorEliminationState(
            gridManager,
            door,
            outwardDir,
            blockId,
            cells,
            node,
            requestedMoveDir,
            simulationUsedDir,
        );
    },

    getRequiredDoorSpan(
        manager: GridDoorManager,
        data: { block: cc.Node; id: number; overrideCells?: Cell[] },
        direction: number,
    ): number {
        const cells: Cell[] = data.overrideCells?.length
            ? data.overrideCells
            : (manager.placements?.get(data.id)?.cells ?? manager.getOccupiedCellsForId?.(data.id) ?? []);
        const rows = new Set(cells.map(cell => cell.row));
        const cols = new Set(cells.map(cell => cell.col));
        const specialSquareBlocks = ['box23', 'box24', 'box25', 'box26'];
        if (specialSquareBlocks.indexOf(data.block.name) !== -1) return 2;
        return direction === 1 || direction === 2 ? cols.size : rows.size;
    },

    getMaxContinuousDoorSpan(passage: Cell[], direction: number): number {
        const slotPositions = Array.from(
            new Set(passage.map(cell => (direction === 1 || direction === 2 ? cell.col : cell.row))),
        ).sort((a, b) => a - b);
        let maxRun = 0;
        let run = 0;
        let previous = Number.NEGATIVE_INFINITY;
        for (const position of slotPositions) {
            run = position === previous + 1 ? run + 1 : 1;
            previous = position;
            maxRun = Math.max(maxRun, run);
        }
        return maxRun;
    },

    getDirectionDelta(direction: number): { dr: number; dc: number } {
        if (direction === 1) return { dr: -1, dc: 0 };
        if (direction === 2) return { dr: 1, dc: 0 };
        if (direction === 3) return { dr: 0, dc: -1 };
        return { dr: 0, dc: 1 };
    },

    getBlockedCellsForMove(manager: GridDoorManager): Cell[] {
        const selected = new Set(GridPlay.getDoorIDsGrid(manager));
        const blocked: Cell[] = [];
        for (const door of GridPlay.getDoors(manager)) {
            const id = Number(door.node?.getComponent(GameBlock)?.id);
            if (!selected.has(id)) continue;
            blocked.push(...GridPlay.getGridDoorBlockedCells(manager, door));
        }
        return blocked;
    },

    withGridDoorBlockers<T>(manager: GridDoorManager, cells: Cell[], callback: () => T): T {
        const grid: number[][] = manager.mapData?.['gridData'];
        if (!Array.isArray(grid) || cells.length === 0) return callback();
        const previous: Array<{ row: number; col: number; value: number }> = [];
        const seen = new Set<string>();
        for (const cell of cells) {
            const row = grid[cell.row];
            if (!row || cell.col < 0 || cell.col >= row.length) continue;
            const key = `${cell.row},${cell.col}`;
            if (seen.has(key)) continue;
            seen.add(key);
            previous.push({ row: cell.row, col: cell.col, value: row[cell.col] });
            row[cell.col] = -2;
        }
        try {
            return callback();
        } finally {
            for (const cell of previous) grid[cell.row][cell.col] = cell.value;
        }
    },

    withDoors<T>(manager: GridDoorManager, doors: DoorInfo[], callback: () => T): T {
        const originalDoors = manager.doors;
        manager.doors = doors;
        try {
            return callback();
        } finally {
            manager.doors = originalDoors;
        }
    },

    withDoorView<T>(manager: GridDoorManager, callback: () => T): T {
        return GridPlay.withDoors(manager, GridPlay.getDoorView(manager), callback);
    },

    restoreDoorReferences<T extends { door?: DoorInfo; doors?: DoorInfo[] }>(manager: GridDoorManager, result: T): T {
        if (!result) return result;
        const originalDoors = GridPlay.getDoors(manager);
        const originalByNode = new Map<cc.Node, DoorInfo>(originalDoors.map(door => [door.node, door]));
        const restored = { ...result };
        if (result.door?.node) restored.door = originalByNode.get(result.door.node) || result.door;
        if (result.doors) {
            restored.doors = result.doors.map(door => originalByNode.get(door.node) || door);
        }
        return restored;
    },

    async loadGridDoorSpriteFrames(manager: GridDoorManager) {
        const state = GridPlay.getState(manager);
        const indexes = new Set<number>();
        for (const id of GridPlay.getDoorIDsGrid(manager)) {
            const door = GridPlay.getDoorInfo(manager, id);
            const block = door?.node?.getComponent(GameBlock);
            if (!door?.cells?.length || !block) continue;
            const doorGridData = GridPlay.ensureGridDoorData(block, door.cells.length);
            if (!doorGridData.field) continue;
            for (const field of GRID_DOOR_FIELDS) {
                if (field !== doorGridData.field) continue;
                for (const cell of door.cells) {
                    const spriteIndex = GridPlay.getSpriteIndex({ node: door.node, field, door, cell });
                    if (spriteIndex > 0 && !state.spriteFrames.has(spriteIndex)) indexes.add(spriteIndex);
                }
            }
        }
        for (const spriteIndex of Array.from(indexes)) {
            try {
                const frame = (await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    `Grid/ck-sn1-${spriteIndex}`,
                    cc.SpriteFrame,
                )) as cc.SpriteFrame;
                if (frame) state.spriteFrames.set(spriteIndex, frame);
            } catch (error) {
                console.error(`[GridDoor] Failed to load ${BundleName.BundleMain}/Grid/ck-sn1-${spriteIndex}`, error);
            }
        }
    },

    refreshGridDoorVisuals(manager: GridDoorManager) {
        if (!manager.map || !manager.mapData) return;
        const rows = Number(manager.mapData['rows']);
        const cols = Number(manager.mapData['cols']);
        const state = GridPlay.getState(manager);
        for (const id of GridPlay.getDoorIDsGrid(manager)) {
            const door = GridPlay.getDoorInfo(manager, id);
            if (!door?.node?.isValid) continue;
            const markerPrefix = 'gridDoorMarker_';
            for (const child of door.node.children) {
                if (child.name.indexOf(markerPrefix) === 0) child.active = false;
            }
            const block = door.node.getComponent(GameBlock);
            if (!block || state.disabled) continue;

            for (const field of GRID_DOOR_FIELDS) {
                const lockedCells = GridPlay.getBlockedCells(manager, door, field);
                if (lockedCells.length === 0) continue;
                const configuredOffset = GridOffset[door.node.name as keyof typeof GridOffset] ?? { x: 0, y: 0 };
                for (const cell of lockedCells) {
                    const spriteIndex = GridPlay.getSpriteIndex({ node: door.node, field, door, cell });
                    const spriteFrame = state.spriteFrames.get(spriteIndex);
                    if (!spriteFrame) continue;
                    const markerName = `${markerPrefix}${field}_${cell.row}_${cell.col}`;
                    let marker = door.node.getChildByName(markerName);
                    if (!marker) {
                        marker = new cc.Node(markerName);
                        door.node.addChild(marker);
                    }
                    const sprite = marker.getComponent(cc.Sprite) || marker.addComponent(cc.Sprite);
                    sprite.spriteFrame = spriteFrame;
                    sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                    marker.setContentSize(spriteFrame.getOriginalSize());
                    marker.zIndex = cc.macro.MAX_ZINDEX;
                    marker.setSiblingIndex(door.node.childrenCount - 1);
                    const cellCenter = cc.v2(
                        -(cols * BLOCK_SIZE) / 2 + (cell.col + 0.5) * BLOCK_SIZE,
                        (rows * BLOCK_SIZE) / 2 - (cell.row + 0.5) * BLOCK_SIZE,
                    );
                    const worldPos = manager.map.convertToWorldSpaceAR(cellCenter);
                    const localPos = door.node.convertToNodeSpaceAR(worldPos);
                    marker.setPosition(localPos.x + configuredOffset.x, localPos.y + configuredOffset.y, 0);
                    marker.active = true;
                }
            }
        }
    },

    getGridDoorVisual(manager: GridDoorManager, doors: DoorInfo[]): string[] | null {
        if (!manager.map || !manager.mapData) return null;
        const cells = doors.reduce((all, door) => all.concat(door.cells), [] as Cell[]);
        if (!cells.length) return null;
        const marked: Cell[] = [];
        const rows = Number(manager.mapData['rows']);
        const cols = Number(manager.mapData['cols']);
        for (const door of doors) {
            for (const marker of door.node.children) {
                if (!marker.name.startsWith('gridDoorMarker_') || !marker.active) continue;
                const sprite = marker.getComponent(cc.Sprite);
                if (!sprite?.enabled || !sprite.spriteFrame) continue;
                const world = marker.convertToWorldSpaceAR(cc.v2(0, 0));
                const position = manager.map.convertToNodeSpaceAR(world);
                marked.push({
                    row: Math.floor(((rows * BLOCK_SIZE) / 2 - position.y) / BLOCK_SIZE),
                    col: Math.floor((position.x + (cols * BLOCK_SIZE) / 2) / BLOCK_SIZE),
                });
            }
        }

        const minRow = Math.min(...cells.map(cell => cell.row));
        const maxRow = Math.max(...cells.map(cell => cell.row));
        const minCol = Math.min(...cells.map(cell => cell.col));
        const maxCol = Math.max(...cells.map(cell => cell.col));
        const grid = Array.from({ length: maxRow - minRow + 1 }, () =>
            Array.from({ length: maxCol - minCol + 1 }, () => ' '),
        );
        for (const cell of cells) grid[cell.row - minRow][cell.col - minCol] = '1';
        const misplaced: Cell[] = [];
        const doorCells = new Set(cells.map(cell => `${cell.row},${cell.col}`));
        for (const cell of marked) {
            if (!doorCells.has(`${cell.row},${cell.col}`)) misplaced.push(cell);
            if (cell.row >= minRow && cell.row <= maxRow && cell.col >= minCol && cell.col <= maxCol) {
                grid[cell.row - minRow][cell.col - minCol] = '0';
            }
        }
        if (misplaced.length > 0) console.warn(`[GridDoorVisual] 箭头不在出口格: ${JSON.stringify(misplaced)}`);
        return grid.map(row => row.join(''));
    },

    logGridDoorEliminationState(
        ...args: [
            manager: GridDoorManager,
            door: DoorInfo,
            direction: number,
            blockId?: number,
            blockCells?: Cell[],
            blockNode?: cc.Node,
            requestedMoveDir?: number,
            simulationUsedDir?: number,
        ]
    ) {
        const [manager, door, direction, blockId, blockCells, blockNode, requestedMoveDir, simulationUsedDir] = args;
        const doorId = Number(door.node?.getComponent(GameBlock)?.id);
        const currentDoor = GridPlay.getDoorInfo(manager, doorId) || door;
        const block = currentDoor.node.getComponent(GameBlock);
        if (!block) return;
        const gridDoorData = GridPlay.ensureGridDoorData(block, currentDoor.cells.length);
        const allBlocked = new Set(
            GridPlay.getGridDoorBlockedCells(manager, currentDoor).map(cell => `${cell.row},${cell.col}`),
        );
        const outwardFlags = currentDoor.cells.map(cell => (allBlocked.has(`${cell.row},${cell.col}`) ? 0 : 1));
        const mapId = Number(manager.mapData?.['id'] ?? 0) || PlayerManager.getInstance().getMapID();
        const placementCells: Cell[] =
            !blockCells?.length && blockId !== undefined ? (manager.placements.get(blockId)?.cells ?? []) : [];
        const occupiedCells: Cell[] =
            blockCells?.length || placementCells.length || blockId === undefined
                ? []
                : (manager.getOccupiedCellsForId?.(blockId) ?? []);
        const cells = blockCells?.length ? blockCells : placementCells.length ? placementCells : occupiedCells;
        const cellSource = blockCells?.length ? 'overrideCells' : placementCells.length ? 'placement' : 'occupiedCells';
        const verticalExit = direction === 1 || direction === 2;
        const blockLanes = Array.from(new Set(cells.map(cell => (verticalExit ? cell.col : cell.row))));
        const laneCoverage = blockLanes.map(lane => {
            const slot = currentDoor.cells.findIndex(cell => (verticalExit ? cell.col : cell.row) === lane);
            return { lane, slot: slot >= 0 ? slot + 1 : null, passable: slot >= 0 ? outwardFlags[slot] : null };
        });
        const describeDirection = (value?: number) => ({
            value: value ?? null,
            name: value === 1 ? '上' : value === 2 ? '下' : value === 3 ? '左' : value === 4 ? '右' : '无',
        });
        quietLog(
            `[GridDoorExit][Map${mapId}][eliminated] ${JSON.stringify({
                blockId: blockId ?? null,
                blockName: blockNode?.name ?? null,
                blockCellsSource: cellSource,
                blockCells: cells.map(cell => ({ row: cell.row, col: cell.col })),
                directions: {
                    drag: describeDirection(requestedMoveDir),
                    doorByName: describeDirection(direction),
                    simulationPreferred: describeDirection(direction),
                    simulationUsed: describeDirection(simulationUsedDir),
                    usedMatchesDoor: simulationUsedDir == null ? null : simulationUsedDir === direction,
                    usedMatchesDrag:
                        simulationUsedDir == null || !requestedMoveDir ? null : simulationUsedDir === requestedMoveDir,
                },
                laneAxis: verticalExit ? 'col' : 'row',
                laneCoverage,
                doorId,
                name: currentDoor.node.name,
                field: gridDoorData.field,
                slots: currentDoor.cells.map((cell, slot) => ({
                    slot: slot + 1,
                    row: cell.row,
                    col: cell.col,
                    passable: outwardFlags[slot],
                })),
            })}`,
        );
    },

    rotateDoorIDsGrid(manager: GridDoorManager, stage: string): boolean {
        const ids = GridPlay.getDoorIDsGrid(manager);
        const mapId = Number(manager.mapData?.['id'] ?? 0) || PlayerManager.getInstance().getMapID();
        const disabled = GridPlay.getState(manager).disabled;
        if (ids.length === 0) return false;
        if (disabled) {
            quietLog(`[GridDoorRotation][Map${mapId}][${stage}] 旋转出口已停用`);
            return false;
        }

        const entries: GridDoorRotationEntry[] = [];
        const skippedDoors: Array<Record<string, unknown>> = [];
        for (const id of ids) {
            const door = GridPlay.getDoorInfo(manager, id);
            const block = GridPlay.getDoorBlock(manager, id);
            if (!door?.cells?.length || !block) {
                skippedDoors.push({ id, reason: !door?.cells?.length ? 'missing-door-cells' : 'missing-door-block' });
                continue;
            }
            const state = GridPlay.ensureGridDoorData(block, door.cells.length);
            if (!state.field) {
                skippedDoors.push({ id, name: door.node.name, reason: 'no-active-field' });
                continue;
            }
            entries.push({ id, block, door, field: state.field, mask: state.mask.slice(), slotOrder: [] });
        }
        for (let index = 0; index < entries.length; index++) {
            const previous = entries[(index - 1 + entries.length) % entries.length];
            const next = entries[(index + 1) % entries.length];
            entries[index].slotOrder = GridPlay.getRotationSlotOrder(entries[index], previous.door, next.door);
        }
        const currentMask = entries.reduce(
            (all, entry) => all.concat(entry.slotOrder.map(index => entry.mask[index])),
            [] as number[],
        );
        if (!currentMask.includes(0)) {
            quietLog(
                `[GridDoorRotation][Map${mapId}][${stage}] ${entries.length > 0 ? '没有锁格' : '没有有效出口'}${skippedDoors.length > 0 ? `，未参与: ${JSON.stringify(skippedDoors)}` : ''}`,
            );
            return false;
        }

        // 门按 doorIDsGrid 顺序串成一个循环；每次消除后，阻挡状态向下一格推进一位。
        const nextMask = currentMask.map(
            (_, index) => currentMask[(index - 1 + currentMask.length) % currentMask.length],
        );
        const animationTargets: Array<{ block: GameBlock; dir: number }> = [];
        const visibleGrid = GridPlay.getGridDoorVisual(
            manager,
            entries.map(entry => entry.door),
        );
        const beforeGrid = visibleGrid || GridPlay.formatRotationGrid(entries, false);
        let offset = 0;
        for (const entry of entries) {
            const nextDoorMask = entry.mask.slice();
            entry.slotOrder.forEach((maskIndex, index) => {
                nextDoorMask[maskIndex] = nextMask[offset + index];
            });
            if (entry.mask.some((value, index) => value !== nextDoorMask[index])) {
                animationTargets.push({
                    block: entry.block,
                    // Reuse the existing exit sweep animation in the matching rotation direction.
                    dir: entry.field === 'oppositeGirdData' ? 1 : 2,
                });
            }
            entry.block.info[entry.field] = nextDoorMask;
            offset += entry.mask.length;
        }
        const afterGrid = GridPlay.formatRotationGrid(entries, true);
        const grids = beforeGrid.map((row, index) => `${row}   ${afterGrid[index]}`).join('\n');
        quietLog(
            `[GridDoorRotation][Map${mapId}][${stage}] 0=锁住 1=可通过\n` +
                `出口顺序: ${ids.join(',')}${
                    skippedDoors.length > 0 ? `\n未参与: ${JSON.stringify(skippedDoors)}` : ''
                }\n旋转前(${visibleGrid ? '箭头节点' : '通行数据'}) / 旋转后(通行数据)\n${grids}`,
        );
        GridPlay.playGridDoorRotationAnimations(animationTargets);
        return true;
    },

    formatRotationGrid(entries: GridDoorRotationEntry[], after: boolean): string[] {
        const cells = entries.reduce((all, entry) => all.concat(entry.door.cells), [] as Cell[]);
        const minRow = Math.min(...cells.map(cell => cell.row));
        const maxRow = Math.max(...cells.map(cell => cell.row));
        const minCol = Math.min(...cells.map(cell => cell.col));
        const maxCol = Math.max(...cells.map(cell => cell.col));
        const rows = Array.from({ length: maxRow - minRow + 1 }, () =>
            Array.from({ length: maxCol - minCol + 1 }, () => ' '),
        );
        for (const entry of entries) {
            const mask: number[] = after ? entry.block.info[entry.field] : entry.mask;
            mask.forEach((value, index) => {
                const cellIndex = GridPlay.getDoorCellIndex(entry.door, entry.field, index + 1);
                const cell = entry.door.cells[cellIndex];
                if (!cell) return;
                const row = rows[cell.row - minRow];
                const col = cell.col - minCol;
                row[col] = row[col] === '0' || value === 0 ? '0' : '1';
            });
        }
        return rows.map(row => row.join(''));
    },

    getRotationSlotOrder(entry: GridDoorRotationEntry, previous: DoorInfo, next: DoorInfo): number[] {
        const slots = entry.mask.map((_, index) => ({
            index,
            cell: entry.door.cells[GridPlay.getDoorCellIndex(entry.door, entry.field, index + 1)],
        }));
        if (slots.length <= 1) return slots.map(slot => slot.index);
        const sorted = slots.slice().sort((a, b) => a.cell.row - b.cell.row || a.cell.col - b.cell.col);
        const distance = (cell: Cell, door: DoorInfo) =>
            Math.min(...door.cells.map(other => Math.abs(cell.row - other.row) + Math.abs(cell.col - other.col)));
        const first = sorted[0].cell;
        const last = sorted[sorted.length - 1].cell;
        const forward = distance(first, previous) + distance(last, next);
        const backward = distance(last, previous) + distance(first, next);
        if (forward === backward) return slots.map(slot => slot.index);
        if (backward < forward) sorted.reverse();
        return sorted.map(slot => slot.index);
    },

    playGridDoorRotationAnimations(targets: Array<{ block: GameBlock; dir: number }>) {
        for (const target of targets) {
            if (!target.block.node?.isValid) continue;
            target.block.playJumpDoorDirAnim(target.dir).catch(error => {
                console.error('[GridDoor] Failed to play exit rotation animation', error);
            });
        }
    },
};

export default GridPlay;

GridPlay.install();

declare module '../Manager/BlockManager' {
    interface BlockManager {
        maybeEliminatePro(
            ...args: [block: cc.Node, id: number, overrideCells?: Cell[], moveDir?: number]
        ): EliminationResult;
    }
}
