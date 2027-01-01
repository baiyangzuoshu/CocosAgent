import { ResManager } from '../../FrameWork/manager/ResManager';
import { BLOCK_SIZE, BundleName } from '../Constant';
import type { BlockData, Cell, DoorInfo } from '../types';

/** 变窄换色出口。长口使用原门，短口由 narrow 预制体绘制。 */
export default class NarrowPlay {
    // 这里是滑出方向，和沿门长边选端点的 narrowDir 不同。
    private static readonly directions = [0, 1, 1, 1, 3, 3, 3, 2, 2, 2, 4, 4, 4];
    private previewNext = false;
    private fullCells: Cell[] = [];
    private endCell: Cell | null = null;
    private lowerTrim: cc.Node | null = null;
    private slide: cc.Tween<cc.Node> | null = null;
    private waiting = false;
    private playSlide?: () => void;

    private constructor(
        private readonly node: cc.Node,
        private readonly info: BlockData,
        private readonly root: cc.Node,
        public readonly direction: number,
        private readonly reversed = false,
    ) {}

    public static resolveDir(name: string, data: BlockData & { narrowDoorSide?: number }): number {
        const horizontal = NarrowPlay.directions[Number(name.slice(4))] <= 2;
        // 旧表用 narrowDoorSide=1 表示反端；显式 narrowDir=0 仍按右/下处理。
        if (data['narrowDir'] == null && Number(data['narrowDoorSide']) === 1) return horizontal ? 1 : 3;
        const dir = Number(data['narrowDir']);
        if (horizontal) return dir === 1 || dir === 2 ? dir : 0;
        return dir === 3 || dir === 4 ? dir : 0;
    }

    public static async create(node: cc.Node, info: BlockData): Promise<NarrowPlay | null> {
        const index = Number(node.name.slice(4));
        const direction = NarrowPlay.directions[index];
        if (!direction || !info['narrowDoorState']) return null;

        const reversed = info['narrowDir'] === (direction <= 2 ? 1 : 3);
        const suffix = !reversed ? '' : direction <= 2 ? 'Left' : 'Up';
        const asset = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `Narrow/narrowDoor${index}${suffix}`,
            cc.Prefab,
        );
        if (!node.isValid) return null;
        const root = cc.instantiate(asset as cc.Prefab) as cc.Node;
        node.addChild(root);
        const narrow = new NarrowPlay(node, info, root, direction, reversed);
        narrow.refresh();
        narrow.initSlide();
        return narrow;
    }

    /** 下方半格墙应挡住门板的厚度，只让跨缝的色条画在墙面前。 */
    private mountLowerTrim(length: number): void {
        const door = this.node;
        const board = door.parent;
        if (!board || !length || this.lowerTrim) return;
        const bottom = door.y - length * BLOCK_SIZE / 2;
        const wall = board.children.find(n => n.name === 'wall1002' &&
            Math.abs(n.x - door.x) < BLOCK_SIZE / 2 && n.y < bottom && n.y > bottom - BLOCK_SIZE / 2);
        if (!wall) return;

        // 色条移到墙下后仍使用门的局部坐标。单格门没有 right2。
        const open = this.root.getChildByName('open');
        const close = this.root.getChildByName('close');
        const caps = this.reversed
            ? [open.getChildByName('left2'), close.getChildByName('left'), close.getChildByName('right')]
            : [close.getChildByName('right2') || close.getChildByName('right')];
        const trim = this.lowerTrim = new cc.Node('narrowTrim');
        wall.addChild(trim);
        trim.setPosition(door.x - wall.x, door.y - wall.y);
        for (const cap of caps) if (cap) cap.parent = trim;
        trim.active = door.active;
        door.on('active-in-hierarchy-changed', () => { trim.active = door.active; }, trim);
        board.on(cc.Node.EventType.CHILD_REMOVED, (child: cc.Node) => {
            if (child === door && cc.isValid(trim, true)) trim.destroy();
        }, trim);
        this.refresh();
    }

    /** 混合关只试算切换后的通行条件，不改关卡数据或刷新节点。 */
    public static canRevive(doors: Set<NarrowPlay>, hasChance: () => boolean): boolean {
        if (!doors.size) return false;
        doors.forEach(door => (door.previewNext = true));
        try {
            return hasChance();
        } finally {
            doors.forEach(door => (door.previewNext = false));
        }
    }

    public get closed(): boolean {
        return this.info['narrowDoorState'] === (this.previewNext ? 1 : 2);
    }

    public get color(): number {
        if (!this.closed) return this.info['color'];
        return this.endCell ? this.info['narrowDoorColor'] : 0;
    }

    public toggle(): void {
        if (!this.node.isValid) return;
        this.info['narrowDoorState'] = this.closed ? 1 : 2;
        this.playSlide?.();
        this.refresh();
    }

    /** 反向竖门的下端有色条，裁掉普通门板底部的厚度阴影，保留原有尺寸和共享图集。 */
    private trimBottomShadow(panel: cc.Node): void {
        const face = panel.getChildByName(String(this.info['color']));
        const sprite = face && face.getComponent(cc.Sprite);
        if (!sprite || !sprite.spriteFrame) return;
        const frame = sprite.spriteFrame.clone();
        const rect = frame.getRect();
        const shadow = 36;
        if (frame.isRotated()) rect.x += shadow;
        rect.height -= shadow;
        frame.setRect(rect);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
    }

    /** 挡板从固定端滑向活动端，不翻转门板和箭头的光影。 */
    private initSlide(): void {
        const open = this.root.getChildByName('open');
        const close = this.root.getChildByName('close');
        const shutter = close.getChildByName('shutter');
        const edge = close.getChildByName('right');
        const fixed = close.getChildByName('left');
        if (!shutter || !edge || !fixed) return;

        const panel = this.node.getChildByName('door');
        const arrow = this.node.getChildByName('dir');
        const horizontal = this.direction <= 2;
        if (!horizontal && this.reversed) this.trimBottomShadow(panel);
        const axis = horizontal ? 'x' : 'y';
        const extent = horizontal ? 'width' : 'height';
        // 微信 GCC 会重命名引擎缩放属性，节点和 Tween 必须直接使用相同的属性名。
        const setAxisScale = (target: cc.Node, value: number) => {
            if (horizontal) target.scaleX = value;
            else target.scaleY = value;
        };
        const size = horizontal ? shutter.scaleX : shutter.scaleY;
        const center = shutter[axis], end = edge[axis];
        const travel = shutter[extent] * size * Math.sign(end - fixed[axis]);
        const panelStart = panel[axis];
        const panelScale = horizontal ? panel.scaleX : panel.scaleY;
        const shortArrow = close.getChildByName('dir');
        const arrowEnd = shortArrow ? shortArrow[axis] : 0;
        const shortPanel = close.getChildByName('door');
        const shortCap = close.getChildByName('right2');
        const longCap = open.getChildByName('left2');
        // 自定义渲染不保证父节点透明度级联，直接淡入淡出当前颜色的精灵。
        const fade = (group: cc.Node | null, opacity: number) => {
            if (!group) return;
            for (const child of group.children) if (child.active) child.opacity = Math.round(255 * opacity);
        };
        let fraction = this.closed ? 1 : 0;

        const draw = (t: number) => {
            fraction = t;
            shutter[axis] = center - travel * (1 - t) / 2;
            edge[axis] = fixed[axis] + (end - fixed[axis]) * t;
            panel[axis] = panelStart + travel * t / 2;
            setAxisScale(panel, panelScale * Math.max(0, 1 - t * Math.abs(travel) / this.node[extent]));
            // 短口的箭头在挡板上层，沿开口中心移动。单格门完全关闭，没有短口箭头。
            if (shortArrow) shortArrow[axis] = arrow[axis] * (1 - t) + arrowEnd * t;
            else fade(arrow, Math.max(0, 1 - 2 * t));
            const caps = Math.min(1, t * 4);
            fade(longCap, 1 - caps);
            fade(fixed, caps);
            fade(edge, caps);
            const swap = Math.min(1, Math.max(0, (t - 0.5) * 3));
            fade(panel, Math.min(1, (1 - t) * 6));
            fade(shortPanel, swap);
            fade(shortCap, swap);
            return size * t;
        };
        this.playSlide = () => {
            this.slide?.stop();
            this.slide = null;
            this.waiting = false;
            const from = fraction, to = this.closed ? 1 : 0;
            if (from === to) return;
            if (!this.root.activeInHierarchy) {
                setAxisScale(shutter, draw(to));
                return;
            }
            const start = () => {
                this.waiting = false;
                setAxisScale(shutter, draw(from));
                this.slide = cc.tween(shutter)
                    .to(0.5 * Math.abs(to - from), horizontal ? { scaleX: size * to } : { scaleY: size * to }, {
                        easing: 'sineInOut',
                        progress: (_start, _end, _current, t) => draw(from + (to - from) * t),
                    })
                    .call(() => {
                        this.slide = null;
                        this.refresh();
                    })
                    .start();
                this.refresh();
            };
            // 先让方块滑出。连续消除时取消等待中的切换，运动中则从当前帧折返。
            if (from === 0 || from === 1) {
                this.waiting = true;
                this.slide = cc.tween(this.root).delay(0.3).call(start).start();
            } else start();
        };
    }

    public refresh(): void {
        if (this.waiting) return;
        const open = this.root.getChildByName('open');
        const close = this.root.getChildByName('close');
        const longColor = this.info['color'];
        const shortColor = this.info['narrowDoorColor'];
        this.node.getChildByName('door').active = !!this.slide || !this.closed;
        this.node.getChildByName('dir').active = this.slide ? !close.getChildByName('dir') : !this.closed;
        this.node.getChildByName('indoor').active = false;
        open.active = !!this.slide || !this.closed;
        close.active = !!this.slide || this.closed;
        if (this.lowerTrim) {
            for (const cap of this.lowerTrim.children) {
                const wide = cap.name === 'left2';
                cap.active = wide ? open.active : close.active;
                this.selectColor(cap, wide ? shortColor : longColor);
            }
        }
        this.selectColor(open.getChildByName('left2'), shortColor);
        for (const name of ['left', 'right', 'right2']) {
            this.selectColor(close.getChildByName(name), longColor);
        }
        this.selectColor(close.getChildByName('door'), shortColor);
        this.selectColor(close.getChildByName('dir'), shortColor);
    }

    private selectColor(group: cc.Node | null, color: number): void {
        if (!group) return; // 单格关门只有挡板和两端的边框
        const sprite = group.getComponent(cc.Sprite);
        if (sprite) sprite.enabled = false;
        for (const child of group.children) {
            // 短口门板沿用示例的 ckh-01-1 / cks-01-1 命名，箭头与端帽用数字。
            const id = Number(child.name.split('-')[1] || child.name);
            child.active = id === color;
        }
    }

    private lane(cell: Cell): number {
        return this.direction <= 2 ? cell.col : cell.row;
    }

    /** 只在原门注册时取端点，出口格等机制临时过滤格子时不能改变端点。 */
    public bindCells(cells: Cell[]): void {
        this.fullCells = cells.slice();
        if (this.direction > 2) this.mountLowerTrim(cells.length);
        this.endCell = cells.length > 1
            ? cells.reduce((a, b) => (this.lane(a) > this.lane(b)) !== this.reversed ? a : b)
            : null;
    }

    public passage(cells: Cell[]): Cell[] {
        if (!this.closed) return cells;
        const end = this.endCell;
        return end ? cells.filter(c => c.row === end.row && c.col === end.col) : [];
    }

    /** 实际滑出必须整块对齐。判死局时，可自由移动的块可以先平移再对齐。 */
    public fits(cells: Cell[], moveAxis: number, aligned: boolean): boolean {
        if (!cells.length || !this.color) return false;
        if (moveAxis === (this.direction <= 2 ? 1 : 2)) return false;
        const passage = this.passage(this.fullCells);
        if (aligned || moveAxis) {
            return cells.every(c => passage.some(p => this.lane(c) === this.lane(p)));
        }
        return new Set(cells.map(c => this.lane(c))).size <= passage.length;
    }

    /** 消除会立即切换门，保留命中瞬间的颜色和位置给消除特效。 */
    public snapshot(door: DoorInfo): DoorInfo {
        return { node: door.node, cells: this.passage(door.cells), color: this.color };
    }

    public fxPosition(door: DoorInfo): cc.Vec3 {
        const offset = ((this.fullCells.length - door.cells.length) * BLOCK_SIZE) / 2 * (this.reversed ? -1 : 1);
        return this.direction <= 2 ? cc.v3(offset, 0, 0) : cc.v3(0, -offset, 0);
    }
}
