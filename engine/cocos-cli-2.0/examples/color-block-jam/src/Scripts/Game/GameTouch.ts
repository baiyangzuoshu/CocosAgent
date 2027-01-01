import { quietLog } from "../../platform/log";
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ArtPath,
    BLOCK_SIZE,
    BlockWarnTip,
    GameMagic,
    GameState,
    SoundID,
    UIControllerName,
    UIEventName,
} from '../Constant';
import ActionManager from '../Manager/ActionManager';
import { BlockManager } from '../Manager/BlockManager';
import GameManager from '../Manager/GameManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import type { Cell, DoorInfo } from '../types';
import { GameBlock } from './GameBlock';
import PolyCollider2DLite from './PolyCollider2DLite';
import GridPlay from '../Play/GridPlay';
import FlowerPlay from '../Play/FlowerPlay';

// 移动方向（格子）的枚举
const MOVE_DIR_NONE = 0;
const MOVE_DIR_UP = 1;
const MOVE_DIR_DOWN = 2;
const MOVE_DIR_LEFT = 3;
const MOVE_DIR_RIGHT = 4;

export default class GameTouch extends UIComponent {
    private moveBlock!: cc.Node;
    private moveParent!: cc.Node;
    private _flowerDragBlock: cc.Node | null = null;

    // 事件节点（用于 auto-elim 时临时解绑 TOUCH_END，避免并发重复执行 onMapTouchEnd）
    private eventNode!: cc.Node;
    private _endListenerDetached = false;

    // 拖拽辅助：以“格子”为单位移动
    private dragStartMapPos: cc.Vec3 = cc.v3(); // 手指在 map 本地的起点
    private axisLock = 0; // 1 = horizontal, 2 = vertical, 0 = free
    private startPos: cc.Vec3 = cc.v3(); // 拖拽开始位置

    private dragGroup!: cc.Node[];
    private dragGroupStartPos: Map<string, cc.Vec3> = new Map<string, cc.Vec3>(); // 每个块的世界起点（兜底回滚用）
    private dragGroupStartMapPos: Map<string, cc.Vec3> = new Map<string, cc.Vec3>(); // 每个块在 map 本地的起点

    // 当前相对起点的“格子偏移”（x = dCol, y = dRow），整数：已经真正到达的格
    private currentGridOffset: cc.Vec2 = cc.v2(0, 0);
    private _secAccum = 0;

    // 记录这一次拖拽的最后一个移动方向（格子方向）
    // 0=无，1=上，2=下，3=左，4=右
    private lastMoveDir: number = MOVE_DIR_NONE;
    /** ★不可达方向：幽灵允许挤压的格数（单位：格），建议 0.12~0.25 */
    private readonly _visualOverlapCells = 0.08;

    /** MOVE 事件中：真实块最多推进多少格（横纵共享） */
    private _maxStepsPerMove = 6; // 建议 3~8
    public setMaxStepsPerMove(n: number) {
        this._maxStepsPerMove = Math.max(1, n | 0);
    }

    // =========================
    // MOVE 中消除：性能优化缓存
    // =========================

    /** 本次拖拽：选中块“可能消除”的候选门（已按颜色等硬条件过滤） */
    private _candidateDoors: DoorInfo[] = [];
    /** 候选门的 cells bounds（用于“靠近才判断”） */
    // eslint-disable-next-line @typescript-eslint/array-type
    private _candidateDoorBounds: Array<{
        door: DoorInfo;
        minRow: number;
        maxRow: number;
        minCol: number;
        maxCol: number;
    }> = [];

    /** MOVE 中：只在格位变化时做一次“靠近门 + 可消除”检测 */
    private _lastElimCheckOffset: cc.Vec2 = cc.v2(99999, 99999);

    /** 一旦 MOVE 触发自动消除，本次拖拽就进入“收尾中”，MOVE 直接 return */
    private _autoElimFiring = false;

    /** 靠近阈值（格）：1=相邻/贴边；想更早预判可改 2 */
    private readonly _nearDoorCells = 1;

    // =========================
    // Ghost Smooth Follow（2.4.x 零分配）
    // =========================

    // Ghost target/velocity：用 number，避免每帧创建 Vec
    private _ghostTargetX = 0;
    private _ghostTargetY = 0;
    private _ghostVelX = 0;
    private _ghostVelY = 0;
    private _ghostFollowEnabled = false;

    // ===== Smooth Follow tuning =====
    private readonly _ghostSmoothTimeNear = 0.06; // 贴近目标时的阻尼
    private readonly _ghostSmoothTimeFar = 0.018; // 远离目标时的阻尼（更快）
    private readonly _ghostFarDist = BLOCK_SIZE * 0.8; // 到这个距离就开始用更快的 smoothTime
    private readonly _ghostHardSnapDist = BLOCK_SIZE * 5; // 误差超过这个距离就直接追上（避免甩动时拖尾）
    private readonly _ghostMaxSpeed = BLOCK_SIZE * 120; // px/s（按你格子大小可调）
    private readonly _ghostDtClamp = 1 / 30; // 掉帧/切后台回来时不会变慢
    private readonly _ghostSnapEps = 0.5; // 像素级贴近阈值：防抖

    // 预计算平方阈值（减少 sqrt/hypot）
    private _ghostHardSnapDistSq = 0;
    private _ghostSnapEpsSq = 0;

    private _ghostOut2: cc.Vec2 = cc.v2();

    // ===== Drag-time cached cells/bounds for fast auto-elim =====
    private _dragBaseCells: Map<string, { row: number; col: number }[]> = new Map<
        string,
        { row: number; col: number }[]
    >();
    private _dragCurCellsBuf: Map<string, { row: number; col: number }[]> = new Map<
        string,
        { row: number; col: number }[]
    >();
    private _dragBaseBounds: Map<string, { minRow: number; maxRow: number; minCol: number; maxCol: number }> = new Map<
        string,
        { minRow: number; maxRow: number; minCol: number; maxCol: number }
    >();
    private _dragGroupBaseBounds: { minRow: number; maxRow: number; minCol: number; maxCol: number } | null = null;

    // MOVE 时临时缓存：当前格位下“靠近的门集合”
    // eslint-disable-next-line @typescript-eslint/consistent-generic-constructors
    private _nearDoorUUID: Set<string> = new Set();
    // eslint-disable-next-line @typescript-eslint/array-type
    private _nearDoorBounds: Array<{ door: DoorInfo; minRow: number; maxRow: number; minCol: number; maxCol: number }> =
        [];

    private _singleWalkCache: ReturnType<BlockManager['buildSingleDragWalkCache']> | null = null;
    private _singleAnchorR = 0;
    private _singleAnchorC = 0;

    // ===== Single-block ghost path follower =====
    private _singleUsePath = false;

    // waypoint 队列（moveParent 本地坐标）
    private _pathX: number[] = [];
    private _pathY: number[] = [];
    private _pathCount = 0;
    private _pathIdx = 0;

    // 圆角参数：半径与采样数（越大越圆但点更多）
    private _cornerRadius = BLOCK_SIZE * 0.32;
    private _cornerSamples = 5;

    // 记录最近一次“路径输出方向”（用于识别拐角）
    // 2 => 半格；4 => 1/4格（更圆润但点更多）
    private _subStepsPerCell = 2;
    private _inputLocked = false;
    // 只保留最近多少个“待走”的 waypoint（substep 点）
    // subStepsPerCell=8 时，24≈3格，32≈4格，40≈5格
    private _pathRecentKeep = 32;

    // 裁剪时：至少保留这么多点（避免过短造成抖动）
    private _pathRecentMin = 8;
    private _pendingAutoEnd = false;

    public getDiagnosticState() {
        const moveBlock = this.moveBlock && this.moveBlock.isValid ? this.moveBlock.getComponent(GameBlock) : null;
        return {
            inputLocked: this._inputLocked,
            movingBlockId: moveBlock ? moveBlock.info['id'] : GameManager.getInstance().moveBlockID,
            hasMovingBlock: !!moveBlock,
        };
    }

    /*
    对于PC端，做一下方块【长按移动】的操作优化：

对于一个静止的方块进行操作：
   1、鼠标点击按下，>=0.5秒没弹回，则视作长按。此时松开鼠标弹回，方块落地。
   2、鼠标点击按下，<0.5秒弹回，则视作单击。方块会一直跟随鼠标指针（跟长按效果一样）。
          此时：
         （1）再次单击，方块被放下，落地。
         （2）再次长按，方块会变成长按状态，直到松开鼠标弹回，方块落地。

注意：无论是长按移动，还是单击跟随移动，只要 方块的移动路径擦过同色出口，都还是自动消除的。这个规则不变。
    */
    private readonly _pcLongPressTime = 0.1;
    private _pcMouseDown = false;
    private _pcFollowByClick = false;
    private _pcLongPressActive = false;
    private _pcMouseDownEvent: cc.Event.EventMouse | null = null;
    private _pcLastMouseEvent: cc.Event.EventMouse | null = null;
    private _pcLongPressCallback: (() => void) | null = null;
    private _isPCInput = false;

    start() {
        this.moveParent = this.node.getChildByName('map').getChildByName('moveParent');
        this.eventNode = this.node.getChildByName('eventNode');

        this._ghostHardSnapDistSq = this._ghostHardSnapDist * this._ghostHardSnapDist;
        this._ghostSnapEpsSq = this._ghostSnapEps * this._ghostSnapEps;

        this._isPCInput = util.isAppPCGame();
        this.addUIEventListener(UIEventName.clearSelectBlocks, this.clearPCSelectedBlockState, this);
        if (this._isPCInput) {
            this.eventNode.on(cc.Node.EventType.MOUSE_DOWN, this.onMOUSE_DOWN, this);
            this.eventNode.on(cc.Node.EventType.MOUSE_MOVE, this.onMOUSE_MOVEEnd, this);
            this.eventNode.on(cc.Node.EventType.MOUSE_ENTER, this.onMOUSE_ENTEREnd, this);
            this.eventNode.on(cc.Node.EventType.MOUSE_LEAVE, this.onMOUSE_LEAVEEnd, this);
            this.eventNode.on(cc.Node.EventType.MOUSE_UP, this.onMOUSE_UPEnd, this);
            this.eventNode.on(cc.Node.EventType.MOUSE_WHEEL, this.onMOUSE_WHEELEnd, this);
        } else {
            this.eventNode.on(cc.Node.EventType.TOUCH_START, this.onMapTouchStart, this);
            this.eventNode.on(cc.Node.EventType.TOUCH_MOVE, this.onMapTouchMove, this);
            this.eventNode.on(cc.Node.EventType.TOUCH_END, this.onMapTouchEnd, this);
        }
    }

    onMOUSE_DOWN(event: cc.Event.EventMouse) {
        //quietLog("onMOUSE_DOWN");
        this._pcMouseDown = true;
        this._pcLongPressActive = false;
        this._pcMouseDownEvent = event;
        this._pcLastMouseEvent = event;

        if (this._pcLongPressCallback) {
            this.unschedule(this._pcLongPressCallback);
        }

        if (!this._pcFollowByClick && !this.moveBlock) {
            this.onMapTouchStart((this._pcMouseDownEvent || event) as unknown as cc.Event.EventTouch);
        }
        if (this.moveBlock) {
            this.onMapTouchMove(event as unknown as cc.Event.EventTouch);
        }

        this._pcLongPressCallback = () => {
            if (!this._pcMouseDown) return;
            this._pcLongPressActive = true;

            if (this.moveBlock && this._pcLastMouseEvent) {
                this.onMapTouchMove(this._pcLastMouseEvent as unknown as cc.Event.EventTouch);
                if (this._autoElimFiring) {
                    this._pcFollowByClick = false;
                    this._pcLongPressActive = false;
                }
            }
        };
        this.scheduleOnce(this._pcLongPressCallback, this._pcLongPressTime);
    }
    onMOUSE_MOVEEnd(event: cc.Event.EventMouse) {
        //quietLog("onMOUSE_MOVEEnd");
        this._pcLastMouseEvent = event;
        if (this.moveBlock && (this._pcMouseDown || this._pcFollowByClick || this._pcLongPressActive)) {
            this.onMapTouchMove(event as unknown as cc.Event.EventTouch);
            if (this._autoElimFiring) {
                this._pcFollowByClick = false;
                this._pcLongPressActive = false;
            }
        }
    }
    onMOUSE_ENTEREnd(event: cc.Event.EventMouse) {
        //quietLog("onMOUSE_ENTEREnd");
        this._pcLastMouseEvent = event;
    }
    onMOUSE_LEAVEEnd(event: cc.Event.EventMouse) {
        //quietLog("onMOUSE_LEAVEEnd");
        this._pcLastMouseEvent = event;
    }
    onMOUSE_UPEnd(event: cc.Event.EventMouse) {
        //quietLog("onMOUSE_UPEnd");
        this._pcMouseDown = false;
        this._pcLastMouseEvent = event;

        if (this._pcLongPressCallback) {
            this.unschedule(this._pcLongPressCallback);
            this._pcLongPressCallback = null;
        }

        if (this._autoElimFiring) {
            this._pcFollowByClick = false;
            this._pcLongPressActive = false;
            return;
        }

        if (this._pcLongPressActive) {
            this._pcLongPressActive = false;
            this._pcFollowByClick = false;
            if (this.moveBlock) {
                this.onMapTouchMove(event as unknown as cc.Event.EventTouch);
                this.onMapTouchEnd();
            }
            return;
        }

        if (this._pcFollowByClick) {
            this._pcFollowByClick = false;
            if (this.moveBlock) {
                this.onMapTouchMove(event as unknown as cc.Event.EventTouch);
                this.onMapTouchEnd();
            }
            return;
        }

        if (this.moveBlock) {
            this._pcFollowByClick = true;
            this.onMapTouchMove(event as unknown as cc.Event.EventTouch);
        }
    }
    onMOUSE_WHEELEnd() {
        //quietLog("onMOUSE_WHEELEnd");
    }

    private clearPCSelectedBlockState() {
        if (!this._isPCInput) return;

        if (this._pcLongPressCallback) {
            this.unschedule(this._pcLongPressCallback);
            this._pcLongPressCallback = null;
        }

        this._pcMouseDown = false;
        this._pcFollowByClick = false;
        this._pcLongPressActive = false;
        this._pcMouseDownEvent = null;
        this._pcLastMouseEvent = null;

        const gdm = BlockManager.getInstance();
        const selectBlock = gdm.selectBlock;
        if (selectBlock && selectBlock.isValid) {
            selectBlock.getComponent(GameBlock)?.setSelect(false);
        }

        if (this.moveBlock) {
            this.cleanupDragState();
            this.moveBlock = null as unknown as cc.Node;
        }
        gdm.selectBlock = null;
        GameManager.getInstance().moveBlockID = -999999;
    }

    scaleFindBlock(pos: cc.Vec2) {
        const gdm = BlockManager.getInstance();

        // “手指触达半径”：可按手感调大/调小
        const radius = BLOCK_SIZE;
        const step = BLOCK_SIZE / 8; // 采样步长：越小越准但更耗；TouchStart 调一次一般没压力
        const r2 = radius * radius;

        // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
        type Hit = { node: cc.Node; score: number; dist2: number };
        const hitMap = new Map<string, Hit>();

        // 在“手指圆形区域”内采样，统计每个 block 命中次数（近似接触面积）
        for (let x = -radius; x <= radius; x += step) {
            for (let y = -radius; y <= radius; y += step) {
                if (x * x + y * y > r2) continue;

                const b = gdm.getBlock(cc.v3(pos.x + x, pos.y + y, 0));
                if (!b) continue;

                const key = b.uuid;
                let h = hitMap.get(key);
                if (!h) {
                    // tie-break：离触点中心更近优先
                    const w = b.convertToWorldSpaceAR(cc.v3(0, 0, 0));
                    const dx = w.x - pos.x;
                    const dy = w.y - pos.y;
                    h = { node: b, score: 0, dist2: dx * dx + dy * dy };
                    hitMap.set(key, h);
                }
                h.score += 1;
            }
        }

        if (hitMap.size === 0) return null;

        // 选 “接触面积(命中数)最大” 的 block；相同则选更靠近触点的
        let best: Hit | null = null;
        hitMap.forEach(h => {
            if (!best) {
                best = h;
                return;
            }
            if (h.score > best.score) best = h;
            else if (h.score === best.score && h.dist2 < best.dist2) best = h;
        });

        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        return best!.node;
    }

    /** 预筛选：按“合并组所有块的颜色并集”保留可能消除的门，并缓存 bounds */
    private _prepareCandidateDoorsForGroup(group: cc.Node[]) {
        this._candidateDoors = [];
        this._candidateDoorBounds = [];

        const gdm = BlockManager.getInstance();
        const mapNode = gdm.map;
        if (!mapNode || !group || group.length === 0) return;

        // 1) 统计合并组所有块的颜色（含 color2）
        const colors = new Set<number>();
        for (const n of group) {
            if (!n || !n.isValid) continue;
            const bc = n.getComponent(GameBlock);
            if (!bc) continue;

            const c1 = (bc.info['color'] ?? 0) as number;
            const c2 = (bc.info['color2'] ?? 0) as number;
            if (c1 > 0) colors.add(c1);
            if (c2 > 0) colors.add(c2);
        }

        // 2) 遍历门：doorColor==0 视作通配；doorColor>0 必须命中 colors
        for (const dn of gdm.doorBlocks) {
            if (!dn || !dn.isValid) continue;

            const doorComp = dn.getComponent(GameBlock);
            const doorColor = (doorComp?.info?.['color'] ?? 0) as number;
            if (doorColor > 0 && colors.size > 0 && !colors.has(doorColor)) continue;

            const cells = this._calcOccupiedCellsNow(dn);
            if (!cells || cells.length === 0) continue;

            const b = this.getCellsBounds(cells);
            const info = { node: dn, cells } as unknown as DoorInfo;

            this._candidateDoors.push(info);
            this._candidateDoorBounds.push({ door: info, ...b });
        }
    }

    private _cacheDragCellsAndBounds(group: cc.Node[]) {
        this._dragBaseCells.clear();
        this._dragCurCellsBuf.clear();
        this._dragBaseBounds.clear();
        this._dragGroupBaseBounds = null;

        const gdm = BlockManager.getInstance();

        let gMinR = 999999,
            gMaxR = -999999,
            gMinC = 999999,
            gMaxC = -999999;

        for (const n of group) {
            if (!n || !n.isValid) continue;
            const bc = n.getComponent(GameBlock);
            if (!bc) continue;

            // 优先用 gridData 里的占格（dragStart 时节点已对齐格中心，通常是最准且最便宜）
            let cells = gdm.getOccupiedCellsForId(bc.id) as { row: number; col: number }[] | undefined;

            // 兜底：极少数情况下没有缓存，再算一次 poly（但只发生在 TouchStart）
            if (!cells || cells.length === 0) {
                cells = this._calcOccupiedCellsNow(n);
            }
            if (!cells || cells.length === 0) continue;

            // 复制一份作为 baseCells（后续不再改动这份）
            const baseCells = cells.map(c => ({ row: c.row, col: c.col }));
            this._dragBaseCells.set(n.uuid, baseCells);

            const b = this.getCellsBounds(baseCells);
            this._dragBaseBounds.set(n.uuid, b);

            gMinR = Math.min(gMinR, b.minRow);
            gMaxR = Math.max(gMaxR, b.maxRow);
            gMinC = Math.min(gMinC, b.minCol);
            gMaxC = Math.max(gMaxC, b.maxCol);
        }

        if (gMaxR >= gMinR && gMaxC >= gMinC) {
            this._dragGroupBaseBounds = { minRow: gMinR, maxRow: gMaxR, minCol: gMinC, maxCol: gMaxC };
        }
    }

    handlePreBlock() {
        // 左手按住A块，右手点击B块：将A块“原地落下”（写入gridData），再选中B块
        const gdm = BlockManager.getInstance();
        const selectBlock = gdm.selectBlock as cc.Node;

        // 上一次拖拽组（优先用 dragGroup；没有则退化为 selectBlock）
        const group =
            this.dragGroup && this.dragGroup.length > 0
                ? this.dragGroup.filter(n => n && n.isValid)
                : selectBlock && selectBlock.isValid
                  ? [selectBlock]
                  : [];

        if (group.length > 0) {
            // 1) 尝试“原地落格 + 写 gridData”
            const placeRet = gdm.placeOrMoveGroupWithSnap(group, { skipPathBlocked: false });

            // 2) 落格失败：兜底回滚到起点
            if (!placeRet || !placeRet.ok) {
                for (const n of group) {
                    if (!n || !n.isValid) continue;
                    const s = this.dragGroupStartPos.get(n.uuid);
                    if (!s) continue;
                    util.setNodeWorldPos(n, s);
                }
            }
        }

        // 清理上一轮拖拽状态
        GameManager.getInstance().moveBlockID = -999999;
        this.cleanupDragState();
    }

    // ===== 触摸逻辑 =====
    onMapTouchStart(event: cc.Event.EventTouch) {
        if (GameManager.getInstance().state === GameState.Over) {
            console.warn('已经失败');
            return;
        }

        if (this._inputLocked) {
            console.warn('onMapTouchStart', this._inputLocked);
            return;
        }
        if (GameManager.getInstance().moveBlockID > -1) {
            console.warn('onMapTouchStartv moveBlockID', GameManager.getInstance().moveBlockID);
            return;
        }

        const pos = event.getLocation();
        const gdm = BlockManager.getInstance();

        let block = gdm.getBlock(cc.v3(pos.x, pos.y, 0));
        if (!block) {
            const wood = gdm.getWood(cc.v3(pos.x, pos.y, 0));
            if (wood) {
                GameManager.getInstance().stageOp();
                // 道具优先
                if (GameManager.getInstance().useBagType > 1) {
                    if (GameManager.getInstance().useSkillAwaitTime <= 0) {
                        wood.getComponent(GameBlock).startSleep(2);
                        GameManager.getInstance().useSkillAwaitTime = 1;
                        GameManager.getInstance().useSkill(wood, pos);
                        return;
                    }
                }
                GameManager.getInstance().boxBlockCount++;
                if (
                    GameManager.getInstance().boxBlockCount >= 3 &&
                    wood.getComponent(GameBlock) &&
                    !wood.getComponent(GameBlock).isRemove
                ) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: BlockWarnTip.boxBlock });
                }
                return;
            }
            const bread = gdm.getBread(cc.v3(pos.x, pos.y, 0));
            if (bread) {
                GameManager.getInstance().stageOp();
                // 道具优先
                if (GameManager.getInstance().useBagType > 1) {
                    if (GameManager.getInstance().useSkillAwaitTime <= 0) {
                        bread.getComponent(GameBlock).startSleep(2);
                        GameManager.getInstance().useSkillAwaitTime = 1;
                        GameManager.getInstance().useSkill(bread, pos);
                        return;
                    }
                }
                block = bread;
            } else {
                const scaleBlock = this.scaleFindBlock(pos);
                if (scaleBlock) {
                    block = scaleBlock;
                } else {
                    console.error('not found block!!!');
                    return;
                }
            }
        }
        const blockComp = block.getComponent(GameBlock);
        if (!blockComp || blockComp.isRemove || blockComp.isSleep()) return;
        if (blockComp.info['id'] === Math.abs(GameManager.getInstance().moveBlockID)) return;
        SoundManager.Instance.PlaySound(SoundID.pointBlock);
        this.lastMoveDir = MOVE_DIR_NONE; // 开始新的一次拖拽，方向先清零

        this.dragGroup = [];
        this.dragGroupStartPos.clear();
        this.dragGroupStartMapPos.clear();
        this.currentGridOffset.set(cc.v2(0, 0));
        this.startPos.set(cc.v3(Math.ceil(block.position.x), Math.ceil(block.position.y), 0));

        const isBox = block.name.indexOf('box') !== -1;
        const isBread = block.name.indexOf('bread') !== -1;
        if (!isBox && !isBread) return;
        if (
            GameManager.getInstance().useBagType > 0 &&
            (Number(blockComp.info['flowerLockID']) > 0 || Number(blockComp.info['flowerLockColor']) > 0)
        ) {
            return;
        }
        GameManager.getInstance().stageOp();
        // 道具优先
        if (GameManager.getInstance().useBagType > 0) {
            if (GameManager.getInstance().useSkillAwaitTime <= 0) {
                if (11 === blockComp.info['color']) {
                    if (GameMagic.Color === GameManager.getInstance().useBagType) {
                        if (blockComp.info['tangleColors'].length <= 0 && blockComp.info['lockNum'] <= 0) {
                            return;
                        }
                    }
                }

                if (
                    block.getComponent(GameBlock).info['color2'] > 0 &&
                    BlockManager.getInstance().isRectInPass(block)
                ) {
                    return;
                }

                GameManager.getInstance().useSkillAwaitTime = 1;
                block.getComponent(GameBlock).startSleep(3);
                GameManager.getInstance().useSkill(block, pos);
            }
            return;
        }

        // 冰 / 锁 / 纠缠 / 图钉：禁止拖动
        const iceLevel = blockComp.info['iceLevel'] ?? 0;
        const lockNum = blockComp.info['lockNum'] ?? 0;
        const tangleNum = blockComp.info['tangleNum'] ?? 0;
        const pinTag = blockComp.info['pinTag'] ?? 0;
        if (iceLevel) {
            blockComp.shake();
            GameManager.getInstance().iceBlockCount++;
            if (GameManager.getInstance().iceBlockCount >= 3) {
                GameManager.getInstance().iceBlockCount = 0;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: BlockWarnTip.iceBlock });
            }
            return;
        }
        if (lockNum > 0) {
            GameManager.getInstance().keyCloseCount++;
            if (GameManager.getInstance().keyCloseCount >= 3) {
                GameManager.getInstance().keyCloseCount = 0;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: BlockWarnTip.keyClose });
            }
            blockComp.shake();
            return;
        }
        if (tangleNum > 0) {
            blockComp.shake();
            GameManager.getInstance().scissorsCloseCount++;
            if (GameManager.getInstance().scissorsCloseCount >= 3) {
                GameManager.getInstance().scissorsCloseCount = 0;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: BlockWarnTip.scissorsClose });
            }
            return;
        }
        if (pinTag > 0) {
            blockComp.shake();
            GameManager.getInstance().noColorBlock2Count++;
            if (GameManager.getInstance().noColorBlock2Count >= 3) {
                GameManager.getInstance().noColorBlock2Count = 0;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: BlockWarnTip.noColorBlock2 });
            }
            return;
        }

        GameManager.getInstance().moveBlockID = blockComp.info['id'];

        // MOVE 自动消除：初始化状态
        this._autoElimFiring = false;
        this._lastElimCheckOffset.set(cc.v2(99999, 99999));

        this.moveParent.removeAllChildren();

        // 先算出拖拽组
        gdm.selectBlock = block;
        const mergeGroup = gdm.getMergeGroup(block);
        const flowerLockID = Number(blockComp.info['flowerLockID']) || 0;
        const boundFlowerBlocks = flowerLockID > 0
            ? gdm.mapBlocks.concat(gdm.doorBlocks).filter(node => {
                  const bound = node && node.isValid ? node.getComponent(GameBlock) : null;
                  return bound && Number(bound.info['flowerLockID']) === flowerLockID;
              })
            : [];
        const flowerPlay = this.node.getComponent(FlowerPlay);
        this.dragGroup = Array.from(new Set([...(mergeGroup || []), ...boundFlowerBlocks]));
        // 保证 dragGroup 至少包含自身（避免隐藏/缓存不一致）
        if (!this.dragGroup || this.dragGroup.length === 0) this.dragGroup = [block];
        else if (!this.dragGroup.includes(block)) this.dragGroup.unshift(block);
        // dragGroup = 合并组或单块
        if (this.dragGroup && this.dragGroup.length === 1) {
            this._singleWalkCache = gdm.buildSingleDragWalkCache(this.dragGroup[0]);
            if (this._singleWalkCache) {
                this._singleAnchorR = this._singleWalkCache.startAnchorR;
                this._singleAnchorC = this._singleWalkCache.startAnchorC;

                // ✅ 单块改为走路径
                this._singleUsePath = true;
                this._ghostFollowEnabled = false; // 不用 SmoothDamp
                this._pathX.length = 0;
                this._pathY.length = 0;
                this._pathCount = 0;
                this._pathIdx = 0;
            }
        } else {
            this._singleWalkCache = null;
            this._singleUsePath = false;
        }
        this._singleUsePath = false;

        // 预筛候选门 + 缓存拖拽组占格/bounds
        this._prepareCandidateDoorsForGroup(this.dragGroup);
        this._cacheDragCellsAndBounds(this.dragGroup);

        const worldPos = block.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.moveParent.convertToNodeSpaceAR(worldPos);

        // 1) 根幽灵：对应当前点击的这个 block
        const rootPrefab = SpriteAtlasManager.getInstance().getBoxPrefab(block.name);
        if (!rootPrefab) return;

        const rootGhost = cc.instantiate(rootPrefab) as cc.Node;
        this.moveParent.addChild(rootGhost);
        rootGhost.setPosition(nodePos.x, nodePos.y, 0);
        this.moveBlock = rootGhost;

        // ✅ number 版 ghost follow：目标必须是 moveParent 本地坐标
        this._ghostTargetX = nodePos.x;
        this._ghostTargetY = nodePos.y;
        this._ghostVelX = 0;
        this._ghostVelY = 0;
        this._ghostFollowEnabled = true;

        // 拷一份 GameBlock 信息给根幽灵（颜色、通道、方向等）
        const ghostComp = rootGhost.addComponent(GameBlock);
        ghostComp.copyDataFrom(blockComp.info, false);
        ghostComp.setGodTag(blockComp.info['godTag']);
        ghostComp.setSelect(true);
        if (blockComp.info['breadHp'] > 0) {
            ghostComp.setBreadHp(blockComp.info['breadHp'] || 0);
        }
        if (blockComp.info['shiftColor'] > 0) {
            ghostComp.setShiftColor(blockComp.info['shiftColor'] || 0);
        }
        // 2) 如果是合并块：为拖拽组里的其它块也生成幽灵，并挂在根幽灵下面
        if (this.dragGroup && this.dragGroup.length > 1) {
            for (const other of this.dragGroup) {
                if (!other || !other.isValid) continue;
                if (other === block) continue;

                const otherWorld = other.convertToWorldSpaceAR(cc.v3(0, 0, 0));

                // 计算在根幽灵坐标系下的位置偏移
                const otherLocal2D = rootGhost.convertToNodeSpaceAR(cc.v2(otherWorld.x, otherWorld.y));

                const otherPrefab = SpriteAtlasManager.getInstance().getBoxPrefab(other.name);
                if (!otherPrefab) continue;

                const otherGhost = cc.instantiate(otherPrefab) as cc.Node;
                rootGhost.addChild(otherGhost);
                otherGhost.setPosition(otherLocal2D.x, otherLocal2D.y, 0);

                // 同步显示信息（颜色 / 通道 / 方向）
                const otherComp = other.getComponent(GameBlock);
                if (otherComp) {
                    const g = otherGhost.addComponent(GameBlock);
                    g.copyDataFrom(otherComp.info, false);
                    g.setSelect(true);
                    g.setMergeId(otherComp.info['mergeId']);
                }
            }
        }

        // 给幽灵合并组也生成捏合块
        this.buildDragMergeJoints(rootGhost);

        // 记录每个块的 起始世界坐标 + 起始 map 本地坐标
        const mapNode = gdm.map;
        for (const n of this.dragGroup) {
            const w = util.getNodeWorldPos(n);
            this.dragGroupStartPos.set(n.uuid, w.clone());

            const mapLocal2D = mapNode.convertToNodeSpaceAR(cc.v2(w.x, w.y));
            this.dragGroupStartMapPos.set(n.uuid, cc.v3(mapLocal2D.x, mapLocal2D.y, 0));
        }

        // 手指起点（map 本地坐标）
        const fingerMap2D = mapNode.convertToNodeSpaceAR(cc.v2(pos.x, pos.y));
        this.dragStartMapPos.set(cc.v3(fingerMap2D.x, fingerMap2D.y, 0));

        // 轴向锁定直接根据 dir 决定
        const dir = blockComp.info['dir'] || 0;
        this.axisLock = dir === 1 ? 1 : dir === 2 ? 2 : 0;

        // 拖拽时，隐藏真实块，只显示幽灵块
        this.setDragGroupVisible(false);
        if (flowerLockID > 0) {
            this._flowerDragBlock = block;
            rootGhost.active = false;
            if (flowerPlay) flowerPlay.beginBoundDrag(block);
        }
    }

    onMapTouchMove(event: cc.Event.EventTouch) {
        if (this._inputLocked) return;
        if (!this.moveBlock) return;
        if (this._autoElimFiring) return;

        const gdm = BlockManager.getInstance();
        const selectBlock = gdm.selectBlock as cc.Node;
        if (!selectBlock || !selectBlock.isValid) return;

        const pos = event.getLocation();
        const mapNode = gdm.map;
        const cell = BLOCK_SIZE;

        // 1) 手指当前位置（map 本地）
        const fingerMap2D = mapNode.convertToNodeSpaceAR(cc.v2(pos.x, pos.y));

        // 2) 相对“按下起点”的偏移（像素）
        const dx = fingerMap2D.x - this.dragStartMapPos.x;
        const dy = fingerMap2D.y - this.dragStartMapPos.y;

        // 3) 换成“连续格子偏移”（浮点）
        let dCol = dx / cell; // 右为正
        let dRow = -dy / cell; // 下为正

        // 轴向锁定（作用于浮点偏移）
        if (this.axisLock === 1) dRow = 0;
        else if (this.axisLock === 2) dCol = 0;

        // 4) 目标格（整数，用于逻辑试探）
        const dead = 0.15; // 0~0.25 手感自己调
        const desiredCol = dCol > 0 ? Math.floor(dCol + dead) : Math.ceil(dCol - dead);
        const desiredRow = dRow > 0 ? Math.floor(dRow + dead) : Math.ceil(dRow - dead);

        // 当前已达格（整数）
        let curCol = this.currentGridOffset.x;
        let curRow = this.currentGridOffset.y;

        const group = this.dragGroup && this.dragGroup.length > 0 ? this.dragGroup : [selectBlock];

        // ✅ 本次 MOVE 最多推进 N 格（横纵共享）
        let stepsLeft = this._maxStepsPerMove;

        const tryMoveHoriz = (targetCol: number) => {
            let moved = false;
            while (stepsLeft > 0 && curCol !== targetCol) {
                const step = targetCol > curCol ? 1 : -1;
                const nextCol = curCol + step;
                if (this.dragGroup.length > 1) {
                    this.applyGridOffsetToGroup(curRow, nextCol, group);
                    const probe = gdm.canDragGroupToCurrentPos(group, { allowBarrierState2: true });

                    if (!probe.ok) {
                        this.applyGridOffsetToGroup(curRow, curCol, group);
                        break;
                    }
                } else {
                    // 单块：先判定可走，再用 applyGridOffsetToGroup 做统一落位
                    if (!this._tryStepBySingleCache(0, step)) {
                        this.applyGridOffsetToGroup(curRow, curCol, group);
                        break;
                    }
                    this.applyGridOffsetToGroup(curRow, nextCol, group);
                    // ✅ 幽灵路径追加一个“新格中心”的点（带圆角）
                    this._appendGhostWaypointByGrid(selectBlock.uuid, curRow, nextCol);
                }

                curCol = nextCol;
                moved = true;
                stepsLeft -= 1;
                this.lastMoveDir = step > 0 ? MOVE_DIR_RIGHT : MOVE_DIR_LEFT;
            }
            return moved;
        };

        const tryMoveVert = (targetRow: number) => {
            let moved = false;
            while (stepsLeft > 0 && curRow !== targetRow) {
                const step = targetRow > curRow ? 1 : -1;
                const nextRow = curRow + step;
                if (this.dragGroup.length > 1) {
                    this.applyGridOffsetToGroup(nextRow, curCol, group);
                    const probe = gdm.canDragGroupToCurrentPos(group, { allowBarrierState2: true });

                    if (!probe.ok) {
                        this.applyGridOffsetToGroup(curRow, curCol, group);
                        break;
                    }
                } else {
                    if (!this._tryStepBySingleCache(step, 0)) {
                        this.applyGridOffsetToGroup(curRow, curCol, group);
                        break;
                    }
                    this.applyGridOffsetToGroup(nextRow, curCol, group);
                    // ✅ 幽灵路径追加一个“新格中心”的点（带圆角）
                    this._appendGhostWaypointByGrid(selectBlock.uuid, nextRow, curCol);
                }

                curRow = nextRow;
                moved = true;
                stepsLeft -= 1;
                this.lastMoveDir = step > 0 ? MOVE_DIR_DOWN : MOVE_DIR_UP;
            }
            return moved;
        };

        // 先后顺序沿用你原来的策略
        if (this.axisLock === 1) {
            tryMoveHoriz(desiredCol);
        } else if (this.axisLock === 2) {
            tryMoveVert(desiredRow);
        } else {
            if (tryMoveHoriz(desiredCol)) {
                tryMoveVert(desiredRow);
            } else {
                tryMoveVert(desiredRow);
                tryMoveHoriz(desiredCol);
            }
        }

        // 更新逻辑格偏移（整数）
        this.currentGridOffset.set(cc.v2(curCol, curRow));

        // ===== MOVE 自动消除：只在“格位变化”才做一次判定 =====
        if (
            this.currentGridOffset.x !== this._lastElimCheckOffset.x ||
            this.currentGridOffset.y !== this._lastElimCheckOffset.y
        ) {
            this._lastElimCheckOffset.x = this.currentGridOffset.x;
            this._lastElimCheckOffset.y = this.currentGridOffset.y;

            if (this._refreshNearDoorsByGroupBounds(this.currentGridOffset.y, this.currentGridOffset.x) !== 0) {
                for (const n of group) {
                    if (!n || !n.isValid) continue;

                    const bc = n.getComponent(GameBlock);
                    if (!bc || bc.isRemove || bc.isSleep()) continue;

                    const noColor = bc.info['noColor'] ?? 0;
                    const blackLevel = bc.info['blackLevel'] ?? 0;
                    if (noColor > 0 || blackLevel > 0) continue;

                    if (!this._isBlockNearAnyNearDoor(n.uuid, this.currentGridOffset.y, this.currentGridOffset.x)) {
                        continue;
                    }

                    const fired = this._tryFireEliminateDuringMoveFast(
                        n,
                        this.currentGridOffset.y,
                        this.currentGridOffset.x,
                    );
                    if (fired) return;
                }
            }
        }

        // —— 影子块使用“浮点偏移”显示：允许半格 + 少量挤压 ——
        let minCol = curCol,
            maxCol = curCol;
        let minRow = curRow,
            maxRow = curRow;

        const overlap = this._visualOverlapCells;

        // 横向边界
        if (this.axisLock !== 2) {
            if (dCol < curCol) {
                const okLeft = this.probeGridOffset({ testRow: curRow, testCol: curCol - 1, curRow, curCol, group });
                minCol = okLeft ? curCol - 0.5 : curCol - overlap;
            } else if (dCol > curCol) {
                const okRight = this.probeGridOffset({ testRow: curRow, testCol: curCol + 1, curRow, curCol, group });
                maxCol = okRight ? curCol + 0.5 : curCol + overlap;
            }
        }

        // 纵向边界
        if (this.axisLock !== 1) {
            if (dRow < curRow) {
                const okUp = this.probeGridOffset({ testRow: curRow - 1, testCol: curCol, curRow, curCol, group });
                minRow = okUp ? curRow - 0.5 : curRow - overlap;
            } else if (dRow > curRow) {
                const okDown = this.probeGridOffset({ testRow: curRow + 1, testCol: curCol, curRow, curCol, group });
                maxRow = okDown ? curRow + 0.5 : curRow + overlap;
            }
        }

        const vCol = this.clamp(dCol, minCol, maxCol);
        const vRow = this.clamp(dRow, minRow, maxRow);

        // 影子位置：起点 + 浮点偏移 * cell
        const startMap = this.dragGroupStartMapPos.get(selectBlock.uuid);
        if (!startMap) return;

        const ghostMap = cc.v3(startMap.x + vCol * cell, startMap.y - vRow * cell, 0);

        const ghostWorld2D = mapNode.convertToWorldSpaceAR(cc.v2(ghostMap.x, ghostMap.y));
        const ghostLocal = this.moveParent.convertToNodeSpaceAR(cc.v3(ghostWorld2D.x, ghostWorld2D.y, 0));

        // 更新目标（moveParent 本地）
        this._ghostTargetX = ghostLocal.x;
        this._ghostTargetY = ghostLocal.y;
        this._ghostFollowEnabled = true;
    }

    onMapTouchEnd() {
        if (this._inputLocked) {
            console.error('onMapTouchEnd', this._inputLocked);
            return;
        }

        GameManager.getInstance().reportNew.Resulte4++;

        this._inputLocked = true;
        GameManager.getInstance().moveBlockID = -999999;
        try {
            this._inputLocked = true;
            if (!this.moveBlock) {
                this.cleanupDragState();
                return;
            }

            const gdm = BlockManager.getInstance();
            const selectBlock = gdm.selectBlock as cc.Node;

            if (!selectBlock || !selectBlock.isValid) {
                this.cleanupDragState();
                this.moveBlock = null as unknown as cc.Node;
                return;
            }

            const group = this.dragGroup && this.dragGroup.length > 0 ? this.dragGroup : [selectBlock];

            // 此时 group 已经在格子中心附近，直接尝试落格 + 写 gridData
            const placeRet = gdm.placeOrMoveGroupWithSnap(group, {
                skipPathBlocked: false,
                allowBarrierState2: this._autoElimFiring,
            });
            if (!placeRet || !placeRet.ok) {
                quietLog('placeRet ', group, placeRet);
                // 理论上很少失败：兜底，回滚到起始位置
                for (const n of group) {
                    if (!n || !n.isValid) continue;
                    const s = this.dragGroupStartPos.get(n.uuid);
                    if (!s) continue;
                    util.setNodeWorldPos(n, s);
                }

                gdm.dumpGridTable('after place (failed)');
                GameManager.getInstance().moveBlockID = -999999;
                this.cleanupDragState();
                return;
            }

            // ========= 结束拖拽，先把真实块显示出来，去掉幽灵块 =========
            if (this.moveParent) {
                this.moveParent.removeAllChildren();
            }
            this.moveBlock = null as unknown as cc.Node;
            this.setDragGroupVisible(true);

            // ===== 处理每个块的消除 / 双色块逻辑 =====
            const placeResults = placeRet.results || [];
            let isRemove = false;
            for (const item of placeResults) {
                const node: cc.Node = item.node;
                const id: number = item.id;
                const ret = item.ret;

                if (!node || !node.isValid) continue;

                const blockComp = node.getComponent(GameBlock);
                if (!blockComp) continue;

                const hadNoColor = blockComp.info['noColor'] ?? 0;
                const blackLevel = blockComp.info['blackLevel'] ?? 0;
                const breadHp = blockComp.info['breadHp'] ?? 0;
                if (hadNoColor > 0) continue;

                let cells = (ret && (ret as { cells?: { row: number; col: number }[] }).cells) as
                    | { row: number; col: number }[]
                    | undefined;

                if (!cells) {
                    const rows = gdm.mapData.rows;
                    const cols = gdm.mapData.cols;
                    const cellSize = BLOCK_SIZE;

                    let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                    if (!poly) {
                        poly = node.addComponent(PolyCollider2DLite);
                        poly.setFromConfig(node.name, { syncUISize: true });
                    }

                    let polyMap = poly.toMapLocal(gdm.map, cellSize, 0);
                    const span = gdm.polygonSpanInCells(polyMap, cellSize);
                    gdm.snapBlockToGrid(node, span.spanW, span.spanH);
                    polyMap = poly.toMapLocal(gdm.map, cellSize, 0);
                    cells = gdm.polygonOccupiedCells(polyMap, rows, cols, cellSize);
                }

                if (blackLevel > 0) continue;

                if (breadHp > 0) {
                    const startMap = this.dragGroupStartMapPos.get(node.uuid);
                    if (startMap) {
                        const diffX = node.x - startMap.x;
                        const diffY = node.y - startMap.y;
                        gdm.moveBreadBlock(blockComp.info['id'], diffX, diffY);
                    }
                } else {
                    const elim = gdm.maybeEliminatePro(node, id, cells, this.lastMoveDir);

                    if (elim.removed) {
                        isRemove = true;
                        this.removeSequeue(elim, cells, node, id);
                    }
                }
            }

            if (!isRemove) {
                BlockManager.getInstance().sortAllBlocks();
            }
        } catch (e) {
            console.error('[GameTouch] onMapTouchEnd failed:', e);
        } finally {
            this.cleanupDragState();
        }
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    async removeSequeue(
        elim:
            | { removed: boolean; reason: string; doors?: undefined }
            | { removed: boolean; doors: DoorInfo[]; reason?: undefined },
        cells: Cell[],
        node: cc.Node,
        id: number,
    ) {
        let isOk = false;
        let passDoor: DoorInfo | undefined;
        let simulationUsedDir: number | undefined;
        const gdm = BlockManager.getInstance();
        for (const door of elim.doors || []) {
            if (door.node.getComponent(GameBlock).isSleep()) {
                continue;
            }

            const elimSim = gdm.simulateSlideToDoor({
                block: node,
                id,
                moveDir: this.lastMoveDir,
                overrideCells: cells,
                targetDoor: door,
            });

            if (elimSim.ok && this.canPassDoor(door.node, node)) {
                isOk = true;
                passDoor = door;
                simulationUsedDir = elimSim.usedDir;
                break;
            } else {
                BlockManager.getInstance().dumpGridTable('after place (failed)');
                util.Log('simulateSlideToDoor blocked:', elimSim.reason);
            }
        }

        if (!isOk) {
            util.Log('simulateSlideToDoor blocked:', isOk);
            return;
        }
        const blockComp = node.getComponent(GameBlock);
        SoundManager.Instance.PlaySound(SoundID.cleanBlock2);
        const secondaryColor = blockComp.info['color2'] ?? 0;
        const godTag = blockComp.info['godTag'] ?? 0;
        const bombTime = blockComp.info['bombTime'];
        const shiftColor = blockComp.info['shiftColor'];

        if (!passDoor) return;
        GridPlay.logGridDoorElimination(gdm, passDoor, id, cells, node, this.lastMoveDir, simulationUsedDir);
        GameManager.getInstance().moveBlockID = -GameManager.getInstance().moveBlockID;

        const swapColor = passDoor.node.getComponent(GameBlock).info['swapColor'];
        const doorBlock = passDoor.node.getComponent(GameBlock);
        if (doorBlock.narrow) passDoor = doorBlock.narrow.snapshot(passDoor);
        const doorColor = doorBlock.narrow ? passDoor.color : doorBlock.info['color'];

        gdm.refreshSwapColorDoors();
        // 双色块：先换第二色，块继续留场
        if (secondaryColor > 0) {
            gdm.markJumpDoorAdvanceAfterEliminate();
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();

            const doorLen = this.getFensuiLenByDoor(passDoor);
            const fxPath = this.getFensuiPathByLen(doorLen);
            const towardsDoorDir = this.getDirToDoor(passDoor, cells, this.lastMoveDir);
            const angle = this.getFensuiAngleByDir(towardsDoorDir);

            if (swapColor <= 0) {
                passDoor.node.getComponent(GameBlock).playDoorAnim();
            }

            const c = blockComp.info['color'] ?? 0;

            const block = await BlockManager.getInstance().copyBlock(node);
            block.getComponent(GameBlock).setColor(c);
            blockComp.setColor(secondaryColor);
            ActionManager.getInstance().playEliminateAnim(2, {
                id,
                block,
                door: passDoor,
                moveDir: towardsDoorDir,
                duration: 0.25,
                fxPath,
                angle,
                node,
                doorColor,
            });

            gdm.refreshColorDoorsAfterEliminate(c);

            await this.delay(0.5);
            gdm.tickBlockCheck();

            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();
            return;
        } else if (shiftColor > 0) {
            gdm.markJumpDoorAdvanceAfterEliminate();
            const c = blockComp.info['color'] ?? 0;
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();

            const doorLen = this.getFensuiLenByDoor(passDoor);
            const fxPath = this.getFensuiPathByLen(doorLen);
            const towardsDoorDir = this.getDirToDoor(passDoor, cells, this.lastMoveDir);
            const angle = this.getFensuiAngleByDir(towardsDoorDir);

            if (swapColor <= 0) {
                passDoor.node.getComponent(GameBlock).playDoorAnim();
            }

            blockComp.setColor(shiftColor);
            blockComp.info['shiftColor'] = 0;

            node.getChildByName('box').active = false;

            const block = await BlockManager.getInstance().copyBlock(node);
            block.getComponent(GameBlock).setColor(c);
            ActionManager.getInstance().playEliminateAnim(2, {
                id,
                block,
                door: passDoor,
                moveDir: towardsDoorDir,
                duration: 0.25,
                fxPath,
                angle,
                node,
                doorColor,
            });

            gdm.refreshColorDoorsAfterEliminate(c);
            node.getChildByName('item').active = true;
            await this.delay(0.5);
            gdm.tickBlockCheck();

            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();

            return;
        }

        if (passDoor) {
            blockComp.isRemove = true;

            const doorLen = this.getFensuiLenByDoor(passDoor);
            let fxPath = this.getFensuiPathByLen(doorLen);
            if (node.getComponent(GameBlock).info['godTag'] > 0) {
                fxPath = this.getFensuiCaiPathByLen(doorLen);
            }

            const towardsDoorDir = this.getDirToDoor(passDoor, cells, this.lastMoveDir);
            const angle = this.getFensuiAngleByDir(towardsDoorDir);

            if (bombTime > 0) {
                blockComp.setBomb(0);
            }

            if (blockComp.hasNianheMark()) {
                blockComp.playFX_nianhekuai();
                const mid = blockComp.info['mergeId'] ?? 0;
                gdm.removeBlock(node, true);
                gdm.eraseById(id);
                gdm.refreshMergeAfterShapeChanged(mid);
            } else {
                gdm.removeBlock(node, true);
                gdm.eraseById(id);
            }

            if (0 === gdm.countMovableBoxes()) {
                GameManager.getInstance().state = GameState.Pause;
            }

            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            if (passDoor.node.getComponent(GameBlock).info['starTag'] <= 0) {
                gdm.refreshColorDoorsAfterEliminate(blockComp.info['color']);
            }
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();
            const hadKey = blockComp.info['keyTag'] ?? 0;
            const hadScissors = blockComp.info['scissorsTag'] ?? 0;
            if (hadKey > 0) gdm.decrementLockAll();
            if (hadScissors > 0) gdm.decrementTangleAll(hadScissors);

            if (swapColor <= 0) {
                passDoor.node.getComponent(GameBlock).playDoorAnim();
            }
            ActionManager.getInstance().playEliminateAnim(1, {
                id,
                block: node,
                door: passDoor,
                moveDir: towardsDoorDir,
                duration: 0.35,
                fxPath,
                angle,
                node,
                doorColor,
            });
        }
    }

    canPassDoor(door: cc.Node, node: cc.Node) {
        const namesUp = ['door1', 'door2', 'door3'];
        const namesDown = ['door7', 'doo8', 'door9'];
        const namesLeft = ['door4', 'doo5', 'door6'];
        const namesRight = ['door10', 'doo11', 'door12'];
        if (namesLeft.indexOf(door.name) !== -1) {
            const doorX = door.x + BLOCK_SIZE / 2;
            const nodeX = node.x;
            if (doorX >= nodeX) {
                console.warn('消除出口有问题1：', door.x, door.y, node.x, node.y);
                return false;
            }
        }
        if (namesRight.indexOf(door.name) !== -1) {
            const doorX = door.x - BLOCK_SIZE / 2;
            const nodeX = node.x;
            if (doorX <= nodeX) {
                console.warn('消除出口有问题2：', door.x, door.y, node.x, node.y);
                return false;
            }
        }
        if (namesUp.indexOf(door.name) !== -1) {
            const doorY = door.y - BLOCK_SIZE / 2;
            const nodeY = node.y;
            if (doorY <= nodeY) {
                console.warn('消除出口有问题3：', door.x, door.y, node.x, node.y);
                return false;
            }
        }
        if (namesDown.indexOf(door.name) !== -1) {
            const doorY = door.y + BLOCK_SIZE / 2;
            const nodeY = node.y;
            if (doorY >= nodeY) {
                console.warn('消除出口有问题4：', door.x, door.y, node.x, node.y);
                return false;
            }
        }

        return true;
    }

    update(dt: number) {
        const gm = GameManager.getInstance();
        if (gm.state !== GameState.Start) return;

        this._updateGhostFollow(dt);
        if (this._flowerDragBlock && this.moveBlock && this.moveBlock.isValid) {
            const flowerPlay = this.node.getComponent(FlowerPlay);
            if (flowerPlay) {
                const world = this.moveBlock.convertToWorldSpaceAR(cc.v2(0, 0));
                flowerPlay.updateBoundDrag(this._flowerDragBlock, world);
            }
        }

        this._secAccum += dt;

        // 可能 dt 很大（掉帧/切后台回来），用 while 补齐秒 tick
        while (this._secAccum >= 1) {
            this._secAccum -= 1;
            this.updateBomb(1);
        }
    }

    //
    private _tryStepBySingleCache(dr: number, dc: number): boolean {
        if (!this._singleWalkCache) return false;

        const nr = this._singleAnchorR + dr;
        const nc = this._singleAnchorC + dc;
        if (!this._singleWalkCache.has(nr, nc)) return false;

        this._singleAnchorR = nr;
        this._singleAnchorC = nc;
        return true;
    }
    //
    private _appendGhostWaypointByGrid(uuid: string, dRow: number, dCol: number) {
        if (!this._singleUsePath) return;

        const gdm = BlockManager.getInstance();
        const mapNode = gdm.map;
        if (!mapNode || !this.moveBlock || !this.moveBlock.isValid) return;

        const startMap = this.dragGroupStartMapPos.get(uuid);
        if (!startMap) return;

        const cell = BLOCK_SIZE;
        const ghostMapX = startMap.x + dCol * cell;
        const ghostMapY = startMap.y - dRow * cell;

        const world2D = mapNode.convertToWorldSpaceAR(cc.v2(ghostMapX, ghostMapY));
        const local = this.moveParent.convertToNodeSpaceAR(cc.v3(world2D.x, world2D.y, 0));

        // end 点（moveParent 本地）
        const ex = local.x;
        const ey = local.y;

        // segment 起点：优先取队列最后点，否则取当前幽灵位置
        const sx = this._pathCount > 0 ? this._pathX[this._pathCount - 1] : this.moveBlock.x;
        const sy = this._pathCount > 0 ? this._pathY[this._pathCount - 1] : this.moveBlock.y;

        this._appendSegmentSubSteps(sx, sy, ex, ey, this._subStepsPerCell);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private _appendSegmentSubSteps(sx: number, sy: number, ex: number, ey: number, steps: number) {
        const dx = ex - sx,
            dy = ey - sy;
        if (dx * dx + dy * dy < 0.5 * 0.5) return;

        const n = Math.max(1, steps);
        for (let i = 1; i <= n; i++) {
            const t = i / n;
            const x = sx + dx * t;
            const y = sy + dy * t;
            this._appendWaypointRounded(x, y);
        }

        // ✅ 只保留最近的 pending 点，让幽灵追“最新意图”
        this._trimPathToRecent();
    }

    private _trimPathToRecent() {
        if (!this._singleUsePath) return;

        const mb = this.moveBlock;
        if (!mb || !mb.isValid) return;

        const pending = this._pathCount - this._pathIdx;
        const keep = Math.max(this._pathRecentMin, this._pathRecentKeep);

        if (pending <= keep) return;

        // 保留“最新的 keep 个 pending 点”
        const start = this._pathCount - keep;

        // 先把当前幽灵位置作为新队列第 0 个点，保证轨迹连续
        const cx = mb.x;
        const cy = mb.y;

        // 将尾部 [start .. pathCount) 复制到前部 [1 .. keep]
        // 注意：读取区间在后部，写入在前部，覆盖不会影响后部读取
        this._pathX[0] = cx;
        this._pathY[0] = cy;

        for (let i = 0; i < keep; i++) {
            this._pathX[i + 1] = this._pathX[start + i];
            this._pathY[i + 1] = this._pathY[start + i];
        }

        this._pathCount = keep + 1;
        this._pathIdx = 0;
    }

    private _appendWaypointRounded(x: number, y: number) {
        // 第一个点：直接入队
        if (this._pathCount === 0) {
            this._pathX[0] = x;
            this._pathY[0] = y;
            this._pathCount = 1;
            return;
        }

        // 如果当前已走完，且队列为空，允许从当前位置继续
        // 这里不强制把起点塞进去，避免重复点
        const n = this._pathCount;
        const bx = this._pathX[n - 1];
        const by = this._pathY[n - 1];

        // 去重：太近就不加
        const dx0 = x - bx,
            dy0 = y - by;
        if (dx0 * dx0 + dy0 * dy0 < 0.5 * 0.5) return;

        // 少于2个点无法圆角
        if (n < 2) {
            this._pathX[n] = x;
            this._pathY[n] = y;
            this._pathCount++;
            return;
        }

        const ax = this._pathX[n - 2];
        const ay = this._pathY[n - 2];

        const v1x = bx - ax,
            v1y = by - ay;
        const v2x = x - bx,
            v2y = y - by;

        // 判断是否转向：用叉积，接近0视为共线
        const cross = v1x * v2y - v1y * v2x;
        if (Math.abs(cross) < 1e-3) {
            // 共线：直接追加
            this._pathX[n] = x;
            this._pathY[n] = y;
            this._pathCount++;
            return;
        }

        // U-turn 或极端反向：不做圆角，避免产生奇怪弧线
        const dot = v1x * v2x + v1y * v2y;
        if (dot < 0) {
            this._pathX[n] = x;
            this._pathY[n] = y;
            this._pathCount++;
            return;
        }

        const len1 = Math.sqrt(v1x * v1x + v1y * v1y);
        const len2 = Math.sqrt(v2x * v2x + v2y * v2y);
        if (len1 < 1e-3 || len2 < 1e-3) {
            this._pathX[n] = x;
            this._pathY[n] = y;
            this._pathCount++;
            return;
        }

        // 圆角半径不超过两段的一半
        let r = this._cornerRadius;
        r = Math.min(r, len1 * 0.5, len2 * 0.5);

        const u1x = v1x / len1,
            u1y = v1y / len1;
        const u2x = v2x / len2,
            u2y = v2y / len2;

        // P = B - u1*r, Q = B + u2*r
        const px = bx - u1x * r,
            py = by - u1y * r;
        const qx = bx + u2x * r,
            qy = by + u2y * r;

        // 用 P 替换 B（把直角拐点推圆）
        this._pathX[n - 1] = px;
        this._pathY[n - 1] = py;

        // Bezier: P -> Q, control = B
        const samples = this._cornerSamples;
        for (let i = 1; i <= samples; i++) {
            const t = i / (samples + 1);
            const omt = 1 - t;
            const bx2 = omt * omt * px + 2 * omt * t * bx + t * t * qx;
            const by2 = omt * omt * py + 2 * omt * t * by + t * t * qy;

            this._pathX[this._pathCount] = bx2;
            this._pathY[this._pathCount] = by2;
            this._pathCount++;
        }

        // 加上 Q 与最终 C
        this._pathX[this._pathCount] = qx;
        this._pathY[this._pathCount] = qy;
        this._pathCount++;

        this._pathX[this._pathCount] = x;
        this._pathY[this._pathCount] = y;
        this._pathCount++;
    }

    private _refreshNearDoorsByGroupBounds(dRow: number, dCol: number): number {
        this._nearDoorUUID.clear();
        this._nearDoorBounds.length = 0;

        if (!this._dragGroupBaseBounds) return 0;
        if (!this._candidateDoorBounds || this._candidateDoorBounds.length === 0) return 0;

        const gb = this._dragGroupBaseBounds;
        const curGB = {
            minRow: gb.minRow + dRow,
            maxRow: gb.maxRow + dRow,
            minCol: gb.minCol + dCol,
            maxCol: gb.maxCol + dCol,
        };

        for (const it of this._candidateDoorBounds) {
            const dist = this._boundsCellDistance(curGB, it);
            if (dist <= this._nearDoorCells) {
                this._nearDoorBounds.push(it);
                if (it.door?.node) this._nearDoorUUID.add(it.door.node.uuid);
            }
        }

        return this._nearDoorBounds.length;
    }

    private _isBlockNearAnyNearDoor(uuid: string, dRow: number, dCol: number): boolean {
        const bb0 = this._dragBaseBounds.get(uuid);
        if (!bb0) return false;
        if (this._nearDoorBounds.length === 0) return false;

        const bb = {
            minRow: bb0.minRow + dRow,
            maxRow: bb0.maxRow + dRow,
            minCol: bb0.minCol + dCol,
            maxCol: bb0.maxCol + dCol,
        };

        for (const it of this._nearDoorBounds) {
            const dist = this._boundsCellDistance(bb, it);
            if (dist <= this._nearDoorCells) return true;
        }
        return false;
    }

    private _tryFireEliminateDuringMoveFast(selectBlock: cc.Node, dRow: number, dCol: number): boolean {
        if (this._autoElimFiring) return true;
        if (this._nearDoorUUID.size === 0) return false;

        const gdm = BlockManager.getInstance();
        const blockComp = selectBlock.getComponent(GameBlock);
        if (!blockComp) return false;

        const base = this._dragBaseCells.get(selectBlock.uuid);
        if (!base || base.length === 0) return false;

        // 复用 buffer，避免每次创建数组/对象导致 GC 抖动
        let buf = this._dragCurCellsBuf.get(selectBlock.uuid);
        if (!buf || buf.length !== base.length) {
            buf = new Array(base.length);
            for (let i = 0; i < base.length; i++) buf[i] = { row: 0, col: 0 };
            this._dragCurCellsBuf.set(selectBlock.uuid, buf);
        }

        for (let i = 0; i < base.length; i++) {
            buf[i].row = base[i].row + dRow;
            buf[i].col = base[i].col + dCol;
        }

        const elim = gdm.maybeEliminatePro(selectBlock, blockComp.id, buf, this.lastMoveDir);
        if (!elim || !elim.removed) return false;

        // 只尝试当前“近门集合”
        const doors = (elim.doors || []).filter(d => d && d.node && this._nearDoorUUID.has(d.node.uuid));
        if (!doors.length) return false;

        for (const door of doors) {
            const moveDir = this.getDirToDoor(door, buf, this.lastMoveDir);
            const sim = gdm.simulateSlideToDoor({
                block: selectBlock,
                id: blockComp.id,
                moveDir,
                overrideCells: buf,
                targetDoor: door,
            });

            if (sim && sim.ok && this.canPassDoor(door.node, selectBlock)) {
                this._autoElimFiring = true;

                if (!this._isPCInput && !this._endListenerDetached && this.eventNode && this.eventNode.isValid) {
                    this.eventNode.off(cc.Node.EventType.TOUCH_END, this.onMapTouchEnd, this);
                    this._endListenerDetached = true;
                }

                this._pendingAutoEnd = true;

                // 下一帧再收尾，避免在 TOUCH_MOVE 回调里重入重逻辑
                this.scheduleOnce(() => {
                    if (!this._pendingAutoEnd) return;
                    this._pendingAutoEnd = false;
                    this.onMapTouchEnd();
                }, 0);

                return true;
            }
        }

        return false;
    }

    /** 数值夹紧 */
    private clamp(v: number, min: number, max: number) {
        return Math.max(min, Math.min(max, v));
    }

    private _updateGhostFollow(dt: number) {
        if (!this._ghostFollowEnabled) return;
        const mb = this.moveBlock;
        if (!mb || !mb.isValid) return;

        const dts = Math.min(dt, this._ghostDtClamp);

        // 2.4.x：直接用 x/y，避免 getPosition() 可能产生临时 Vec
        const cx = mb.x;
        const cy = mb.y;

        // ✅ 用局部 tx/ty，允许对“单轴骤变”做限幅，避免闪现
        const tx = this._ghostTargetX;
        const ty = this._ghostTargetY;

        const dx = tx - cx;
        const dy = ty - cy;

        const distSq = dx * dx + dy * dy;

        // 误差过大：直接追上（注意这里用“修正后的 tx/ty”）
        if (distSq >= this._ghostHardSnapDistSq) {
            mb.setPosition(tx, ty);
            this._ghostVelX = 0;
            this._ghostVelY = 0;
            return;
        }

        // 很近：吸附并停止
        if (distSq <= this._ghostSnapEpsSq) {
            mb.setPosition(tx, ty);
            this._ghostVelX = 0;
            this._ghostVelY = 0;
            this._ghostFollowEnabled = false;
            return;
        }

        // 只有需要 smoothTime 插值时才 sqrt
        const dist = Math.sqrt(distSq);
        const t = Math.min(1, dist / this._ghostFarDist);
        const smoothTime = this._lerp(this._ghostSmoothTimeNear, this._ghostSmoothTimeFar, t);

        const out = this._smoothDamp2D(cx, cy, tx, ty, smoothTime, this._ghostMaxSpeed, dts);
        mb.setPosition(out.x, out.y);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private _smoothDamp2D(
        cx: number,
        cy: number,
        tx: number,
        ty: number,
        smoothTime: number,
        maxSpeed: number,
        dt: number,
    ): cc.Vec2 {
        smoothTime = Math.max(0.0001, smoothTime);

        const omega = 2.0 / smoothTime;
        const x = omega * dt;
        const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);

        const originalToX = tx;
        const originalToY = ty;

        let changeX = cx - tx;
        let changeY = cy - ty;

        const maxChange = maxSpeed * smoothTime;
        const mag = Math.sqrt(changeX * changeX + changeY * changeY);
        if (mag > maxChange && mag > 1e-6) {
            const s = maxChange / mag;
            changeX *= s;
            changeY *= s;
        }

        const targetX = cx - changeX;
        const targetY = cy - changeY;

        const tempX = (this._ghostVelX + omega * changeX) * dt;
        const tempY = (this._ghostVelY + omega * changeY) * dt;

        this._ghostVelX = (this._ghostVelX - omega * tempX) * exp;
        this._ghostVelY = (this._ghostVelY - omega * tempY) * exp;

        let outX = targetX + (changeX + tempX) * exp;
        let outY = targetY + (changeY + tempY) * exp;

        const origMinusCurX = originalToX - cx;
        const origMinusCurY = originalToY - cy;
        const outMinusOrigX = outX - originalToX;
        const outMinusOrigY = outY - originalToY;
        if (origMinusCurX * outMinusOrigX + origMinusCurY * outMinusOrigY > 0) {
            outX = originalToX;
            outY = originalToY;
            this._ghostVelX = 0;
            this._ghostVelY = 0;
        }

        this._ghostOut2.x = outX;
        this._ghostOut2.y = outY;
        return this._ghostOut2;
    }

    private _lerp(a: number, b: number, t: number) {
        return a + (b - a) * t;
    }

    /**
     * 探测：从当前合法 (curRow,curCol) 出发，尝试把组挪到 (testRow,testCol) 看是否可达
     * 注意：会临时改真实组位置，但会立即回滚回 (curRow,curCol)
     */
    private probeGridOffset(data: {
        testRow: number;
        testCol: number;
        curRow: number;
        curCol: number;
        group: cc.Node[];
    }) {
        const gdm = BlockManager.getInstance();

        // ✅ 单块 + 单步：用 _tryStepBySingleCache 快路径
        if (data.group && data.group.length === 1 && this._singleWalkCache) {
            const node = data.group[0];
            if (node && node.isValid) {
                const dr = data.testRow - data.curRow;
                const dc = data.testCol - data.curCol;

                // 只支持上下左右一步
                const isSingleStep = (dr === 0 && Math.abs(dc) === 1) || (dc === 0 && Math.abs(dr) === 1);
                if (isSingleStep) {
                    // 保存状态（probe 必须无副作用）
                    const ar = this._singleAnchorR,
                        ac = this._singleAnchorC;
                    const ok = this._tryStepBySingleCache(dr, dc);
                    this._singleAnchorR = ar;
                    this._singleAnchorC = ac;
                    return ok;
                }
            }
        }

        // ===== 原逻辑：临时挪过去 -> canDrag -> 回滚 =====
        this.applyGridOffsetToGroup(data.testRow, data.testCol, data.group);
        const ok = gdm.canDragGroupToCurrentPos(data.group, { allowBarrierState2: true }).ok;
        this.applyGridOffsetToGroup(data.curRow, data.curCol, data.group);
        return ok;
    }

    private getDoorCells(door: DoorInfo): { row: number; col: number }[] | undefined {
        const arr = door?.cells;
        return Array.isArray(arr) ? arr : undefined;
    }

    private getCellsBounds(cells: { row: number; col: number }[]) {
        let minRow = 999999,
            maxRow = -999999,
            minCol = 999999,
            maxCol = -999999;
        for (const c of cells) {
            if (c.row < minRow) minRow = c.row;
            if (c.row > maxRow) maxRow = c.row;
            if (c.col < minCol) minCol = c.col;
            if (c.col > maxCol) maxCol = c.col;
        }
        return { minRow, maxRow, minCol, maxCol };
    }

    /**
     * 推导“图块进入出口”的方向（右/上/左/下）
     * 优先：door 自带 dir（若存在且合法）
     * 其次：用 doorCells 相对 blockCells 的方位判断
     * 最后：fallback 到 lastMoveDir
     */
    private getDirToDoor(door: DoorInfo, blockCells: { row: number; col: number }[], fallbackDir: number): number {
        const narrow = door.node.getComponent(GameBlock)?.narrow;
        if (narrow) return narrow.direction;
        const doorCells = this.getDoorCells(door);
        if (doorCells && doorCells.length > 0 && blockCells && blockCells.length > 0) {
            const bb = this.getCellsBounds(blockCells);
            const db = this.getCellsBounds(doorCells);

            if (db.minCol > bb.maxCol) return MOVE_DIR_RIGHT;
            if (db.maxCol < bb.minCol) return MOVE_DIR_LEFT;
            if (db.minRow > bb.maxRow) return MOVE_DIR_DOWN; // row 越大越“下”
            if (db.maxRow < bb.minRow) return MOVE_DIR_UP;

            const bcx = (bb.minCol + bb.maxCol) * 0.5;
            const bcy = (bb.minRow + bb.maxRow) * 0.5;
            const dcx = (db.minCol + db.maxCol) * 0.5;
            const dcy = (db.minRow + db.maxRow) * 0.5;

            const dx = dcx - bcx;
            const dy = dcy - bcy;
            if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? MOVE_DIR_RIGHT : MOVE_DIR_LEFT;
            return dy >= 0 ? MOVE_DIR_DOWN : MOVE_DIR_UP;
        }

        return fallbackDir || MOVE_DIR_RIGHT;
    }

    /** 吸入门特效：根据方向返回旋转角度（右0，上90，左180，下270） */
    private getFensuiAngleByDir(moveDir: number): number {
        switch (moveDir) {
            case MOVE_DIR_UP:
                return 90;
            case MOVE_DIR_LEFT:
                return 180;
            case MOVE_DIR_DOWN:
                return 270;
            case MOVE_DIR_RIGHT:
            default:
                return 0;
        }
    }

    /** 只根据出口（door）的开口长度决定 1/2/3（与图块无关） */
    private getFensuiLenByDoor(hit: DoorInfo): number {
        const door = hit.node;
        if (door.getComponent(GameBlock)?.narrow) return hit.cells.length;
        const width = Math.floor(door.width / BLOCK_SIZE);
        const height = Math.floor(door.height / BLOCK_SIZE);
        return Math.max(1, Math.min(3, Math.max(width, height)));
    }

    /** 1/2/3 格对应 FX_fensui_1/2/3 路径 */
    private getFensuiPathByLen(len: number): string {
        if (len >= 3) return ArtPath.FX_fensui_3;
        if (len === 2) return ArtPath.FX_fensui_2;
        return ArtPath.FX_fensui_1;
    }

    private getFensuiCaiPathByLen(len: number): string {
        if (len >= 3) return ArtPath.FX_fensuicai_3;
        if (len === 2) return ArtPath.FX_fensuicai_2;
        return ArtPath.FX_fensuicai_1;
    }

    /** 根据格子偏移 (dRow, dCol) 把整个 group 摆到对应位置（始终对齐格子中心） */
    private applyGridOffsetToGroup(dRow: number, dCol: number, group: cc.Node[]) {
        const gdm = BlockManager.getInstance();
        const mapNode = gdm.map;
        const cell = BLOCK_SIZE;

        for (const n of group) {
            if (!n || !n.isValid) continue;
            const startMap = this.dragGroupStartMapPos.get(n.uuid);
            if (!startMap) continue;

            const targetMap = cc.v3(startMap.x + dCol * cell, startMap.y - dRow * cell, startMap.z);

            const targetWorld2D = mapNode.convertToWorldSpaceAR(cc.v2(targetMap.x, targetMap.y));
            util.setNodeWorldPos(n, cc.v3(targetWorld2D.x, targetWorld2D.y, 0));
        }
    }

    /** 显示/隐藏拖拽组 */
    private setDragGroupVisible(visible: boolean) {
        if (!this.dragGroup || this.dragGroup.length === 0) return;
        for (const n of this.dragGroup) {
            if (!n || !n.isValid) continue;
            const gameBlock = n.getComponent(GameBlock);
            const lockedByFlower = Number(gameBlock && gameBlock.info['flowerLockID']) > 0;
            n.active = visible && !lockedByFlower;
        }
    }

    /** 给当前拖拽的合并“幽灵组”生成捏合块（按格子算缝，数量和静态版一致） */
    private buildDragMergeJoints(rootGhost: cc.Node) {
        const gdm = BlockManager.getInstance();
        const mapData = gdm.mapData;
        const mapNode = gdm.map;
        if (!mapData || !mapNode) return;
        if (!this.dragGroup || this.dragGroup.length <= 1) return;

        const hasUnion = this.dragGroup.some(n => {
            return gdm.hasUnionLinks(n);
        });
        const jointPrefab =
            SpriteAtlasManager.getInstance().getBoxPrefab(hasUnion ? 'union' : 'nianhe') ||
            SpriteAtlasManager.getInstance().getBoxPrefab('nianhe');
        if (!jointPrefab) return;
        const probe = cc.instantiate(jointPrefab) as cc.Node;
        probe.destroy();

        const SEAM_ROOT = 'dragMergeJointRoot';
        let seamRoot = rootGhost.getChildByName(SEAM_ROOT);
        if (!seamRoot) {
            seamRoot = new cc.Node(SEAM_ROOT);
            rootGhost.addChild(seamRoot);
            seamRoot.setPosition(0, 0, 0);
        }
        seamRoot.removeAllChildren();

        const cell = BLOCK_SIZE;
        const rows = mapData.rows;
        const cols = mapData.cols;
        const left = -(cols * cell) / 2;
        const top = (rows * cell) / 2;

        const key = (r: number, c: number) => `${r},${c}`;

        // 1) cellOwner：每个格子属于哪个真实块（dragGroup 里的真实块）
        const cellOwner = new Map<string, { node: cc.Node; id: number; colorId: number }>();
        for (const node of this.dragGroup) {
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b) continue;

            const id = b.id;
            const colorId = b.info['color'] ?? 0;
            const cells = gdm.getOccupiedCellsForId(id);

            for (const c of cells) {
                cellOwner.set(key(c.row, c.col), { node, id, colorId });
            }
        }
        if (cellOwner.size === 0) return;

        if (hasUnion) {
            this.spawnGhostUnionSeamSegments({
                jointPrefab,
                seamRoot,
                rootGhost,
                left,
                top,
                cell,
                cellOwner,
            });
            return;
        }

        // 2) 稳定遍历顺序
        const keysSorted = Array.from(cellOwner.keys()).sort((a, b) => {
            const [ar, ac] = a.split(',').map(Number);
            const [br, bc] = b.split(',').map(Number);
            return ar === br ? ac - bc : ar - br;
        });

        // 3) 严格去重：同一条缝（同一位置同一朝向）只能生成一次
        const seamSet = new Set<string>();

        for (const kk of keysSorted) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const owner = cellOwner.get(kk)!;
            const [rs, cs] = kk.split(',');
            const r = Number(rs);
            const c = Number(cs);

            // 左右相邻：竖直缝（angle=90）
            const right = cellOwner.get(key(r, c + 1));
            if (right && right.node !== owner.node) {
                const seamKey = `V:${r},${c}`;
                if (!seamSet.has(seamKey)) {
                    seamSet.add(seamKey);

                    const sx = left + (c + 1) * cell;
                    const sy = top - (r + 0.5) * cell;
                    this.spawnGhostSeamJoints({
                        prefab: jointPrefab,
                        seamRoot,
                        rootGhost,
                        sxMap: sx,
                        syMap: sy,
                        angle: 90,
                        colorA: owner.colorId,
                        colorB: right.colorId,
                        unionCount: gdm.getUnionLinkCountBetweenIds(owner.id, right.id),
                    });
                }
            }

            // 上下相邻：水平缝（angle=0）
            const down = cellOwner.get(key(r + 1, c));
            if (down && down.node !== owner.node) {
                const seamKey = `H:${r},${c}`;
                if (!seamSet.has(seamKey)) {
                    seamSet.add(seamKey);

                    const sx = left + (c + 0.5) * cell;
                    const sy = top - (r + 1) * cell;
                    this.spawnGhostSeamJoints({
                        prefab: jointPrefab,
                        seamRoot,
                        rootGhost,
                        sxMap: sx,
                        syMap: sy,
                        angle: 0,
                        colorA: owner.colorId,
                        colorB: down.colorId,
                        unionCount: gdm.getUnionLinkCountBetweenIds(owner.id, down.id),
                    });
                }
            }
        }
    }

    /** 在一条缝上生成幽灵捏合块（目前每条缝 1 个） */
    private spawnGhostUnionSeamSegments(data: {
        jointPrefab: cc.Prefab;
        seamRoot: cc.Node;
        rootGhost: cc.Node;
        left: number;
        top: number;
        cell: number;
        cellOwner: Map<string, { node: cc.Node; id: number; colorId: number }>;
    }) {
        const key = (r: number, c: number) => `${r},${c}`;
        const keysSorted = Array.from(data.cellOwner.keys()).sort((a, b) => {
            const [ar, ac] = a.split(',').map(Number);
            const [br, bc] = b.split(',').map(Number);
            return ar === br ? ac - bc : ar - br;
        });

        const vertical = new Map<
            string,
            {
                col: number;
                blockA: cc.Node;
                blockB: cc.Node;
                colorA: number;
                colorB: number;
                rows: number[];
            }
        >();
        const horizontal = new Map<
            string,
            {
                row: number;
                blockA: cc.Node;
                blockB: cc.Node;
                colorA: number;
                colorB: number;
                cols: number[];
            }
        >();

        const getPair = (
            a: { node: cc.Node; id: number; colorId: number },
            b: { node: cc.Node; id: number; colorId: number },
        ) => {
            if (a.id <= b.id) return { a, b, pairKey: `${a.id}|${b.id}` };
            return { a: b, b: a, pairKey: `${b.id}|${a.id}` };
        };

        for (const kk of keysSorted) {
            const owner = data.cellOwner.get(kk);
            if (!owner) continue;
            const [rs, cs] = kk.split(',');
            const r = Number(rs);
            const c = Number(cs);

            const right = data.cellOwner.get(key(r, c + 1));
            if (right && right.node !== owner.node) {
                const pair = getPair(owner, right);
                const seamKey = `V|${c + 1}|${pair.pairKey}`;
                let item = vertical.get(seamKey);
                if (!item) {
                    item = {
                        col: c + 1,
                        blockA: pair.a.node,
                        blockB: pair.b.node,
                        colorA: pair.a.colorId,
                        colorB: pair.b.colorId,
                        rows: [],
                    };
                    vertical.set(seamKey, item);
                }
                item.rows.push(r);
            }

            const down = data.cellOwner.get(key(r + 1, c));
            if (down && down.node !== owner.node) {
                const pair = getPair(owner, down);
                const seamKey = `H|${r + 1}|${pair.pairKey}`;
                let item = horizontal.get(seamKey);
                if (!item) {
                    item = {
                        row: r + 1,
                        blockA: pair.a.node,
                        blockB: pair.b.node,
                        colorA: pair.a.colorId,
                        colorB: pair.b.colorId,
                        cols: [],
                    };
                    horizontal.set(seamKey, item);
                }
                item.cols.push(c);
            }
        }

        const buildRuns = (values: number[]) => {
            const sorted = Array.from(new Set(values)).sort((a, b) => a - b);
            const runs: { start: number; end: number }[] = [];
            for (const value of sorted) {
                const last = runs[runs.length - 1];
                if (!last || value > last.end + 1) {
                    runs.push({ start: value, end: value });
                } else {
                    last.end = value;
                }
            }
            return runs;
        };

        // eslint-disable-next-line max-params
        const spawn = (
            blockA: cc.Node,
            blockB: cc.Node,
            colorA: number,
            colorB: number,
            sxMap: number,
            syMap: number,
            angle: number,
        ) => {
            const unionCount = BlockManager.getInstance().getUnionLinkCountBetweenIds(
                blockA.getComponent(GameBlock)?.id ?? 0,
                blockB.getComponent(GameBlock)?.id ?? 0,
            );
            if (unionCount <= 0) return;

            this.spawnGhostSeamJoints({
                prefab: data.jointPrefab,
                seamRoot: data.seamRoot,
                rootGhost: data.rootGhost,
                sxMap,
                syMap,
                angle,
                colorA,
                colorB,
                unionCount,
            });
        };

        vertical.forEach(item => {
            for (const run of buildRuns(item.rows)) {
                const sxMap = data.left + item.col * data.cell;
                const syMap = data.top - ((run.start + run.end + 1) * data.cell) / 2;
                spawn(item.blockA, item.blockB, item.colorA, item.colorB, sxMap, syMap, 90);
            }
        });

        horizontal.forEach(item => {
            for (const run of buildRuns(item.cols)) {
                const sxMap = data.left + ((run.start + run.end + 1) * data.cell) / 2;
                const syMap = data.top - item.row * data.cell;
                spawn(item.blockA, item.blockB, item.colorA, item.colorB, sxMap, syMap, 0);
            }
        });
    }

    private spawnGhostSeamJoints(data: {
        prefab: cc.Prefab;
        seamRoot: cc.Node;
        rootGhost: cc.Node;
        sxMap: number;
        syMap: number;
        angle: number;
        colorA: number;
        colorB: number;
        unionCount: number;
    }) {
        const gdm = BlockManager.getInstance();
        const mapNode = gdm.map;
        if (!mapNode) return;

        const count = 1;
        for (let i = 0; i < count; i++) {
            const px = data.sxMap;
            const py = data.syMap;

            // map 本地 → 世界 → rootGhost 本地
            const world = mapNode.convertToWorldSpaceAR(cc.v2(px, py));
            const local = data.rootGhost.convertToNodeSpaceAR(world);

            const node = cc.instantiate(data.prefab) as cc.Node;
            data.seamRoot.addChild(node);
            node.setPosition(local.x, local.y, 0);
            node.angle = data.angle;
            node.zIndex = 9999;

            if (data.unionCount > 0) {
                node.angle = -data.angle;
                const numNode = node.getChildByName('num');
                if (numNode) {
                    numNode.angle = data.angle;
                    const label = numNode.getComponent(cc.Label);
                    if (label) label.string = `${data.unionCount}`;
                }
            }
        }
    }

    private cleanupDragState() {
        // 结束拖拽，恢复真实块显示
        if (this._flowerDragBlock) {
            const flowerPlay = this.node.getComponent(FlowerPlay);
            if (flowerPlay) flowerPlay.endBoundDrag(this._flowerDragBlock);
            this._flowerDragBlock = null;
        }
        this.setDragGroupVisible(true);

        if (this.moveParent) {
            this.moveParent.removeAllChildren();
        }
        this.axisLock = 0;
        this.dragGroup = [];
        this.dragGroupStartPos.clear();
        this.dragGroupStartMapPos.clear();
        this.currentGridOffset.set(cc.v2(0, 0));
        this.dragStartMapPos.set(cc.v3(0, 0, 0));

        // MOVE 自动消除：清理缓存
        this._candidateDoors = [];
        this._candidateDoorBounds = [];
        this._lastElimCheckOffset.set(cc.v2(99999, 99999));
        this._autoElimFiring = false;

        // ghost follow（number版）
        this._ghostFollowEnabled = false;
        this._ghostTargetX = 0;
        this._ghostTargetY = 0;
        this._ghostVelX = 0;
        this._ghostVelY = 0;

        // 若 auto-elim 时解绑过 TOUCH_END，这里恢复
        if (!this._isPCInput && this._endListenerDetached && this.eventNode && this.eventNode.isValid) {
            this.eventNode.on(cc.Node.EventType.TOUCH_END, this.onMapTouchEnd, this);
            this._endListenerDetached = false;
        }

        this._dragBaseCells.clear();
        this._dragCurCellsBuf.clear();
        this._dragBaseBounds.clear();
        this._dragGroupBaseBounds = null;
        this._nearDoorUUID.clear();
        this._nearDoorBounds.length = 0;

        this._singleUsePath = false;
        this._pathX.length = 0;
        this._pathY.length = 0;
        this._pathCount = 0;
        this._pathIdx = 0;

        this._singleWalkCache = null;
        this._singleAnchorR = 0;
        this._singleAnchorC = 0;

        this._inputLocked = false;
    }

    /** 每秒 tick 一次：dt 固定传 1（或多秒循环传 1），不再每帧调用 */
    updateBomb(dt: number) {
        const tickBombs = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;

                const prev = b.info['bombTime'] ?? 0;
                if (prev > 0) {
                    const remain = prev - dt;

                    if (remain <= 0) {
                        return true;
                    } else {
                        b.info['bombTime'] = remain;
                        b.setBomb(Math.ceil(remain));
                    }
                }
            }
            return false;
        };

        if (tickBombs([])) return;
    }

    // ==========================================================
    //               MOVE 自动消除：核心实现
    // ==========================================================

    /** 计算当前节点占用格（MOVE 预判用；不做 snap，默认节点已在格中心） */
    private _calcOccupiedCellsNow(node: cc.Node): { row: number; col: number }[] | undefined {
        const gdm = BlockManager.getInstance();
        const mapData = gdm.mapData;
        if (!mapData) return;

        const rows = mapData.rows;
        const cols = mapData.cols;
        const cellSize = BLOCK_SIZE;

        let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = node.addComponent(PolyCollider2DLite);
            poly.setFromConfig(node.name, { syncUISize: true });
        }

        const polyMap = poly.toMapLocal(gdm.map, cellSize, 0);
        return gdm.polygonOccupiedCells(polyMap, rows, cols, cellSize);
    }

    /** bounds 的“格距离”：0=重叠/贴边；1=隔1格 */
    private _boundsCellDistance(
        a: { minRow: number; maxRow: number; minCol: number; maxCol: number },
        b: { minRow: number; maxRow: number; minCol: number; maxCol: number },
    ) {
        const dx = a.minCol > b.maxCol ? a.minCol - b.maxCol : b.minCol > a.maxCol ? b.minCol - a.maxCol : 0;
        const dy = a.minRow > b.maxRow ? a.minRow - b.maxRow : b.minRow > a.maxRow ? b.minRow - a.maxRow : 0;
        return Math.max(dx, dy);
    }
}
