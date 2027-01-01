import { bindBoard } from '../../platform/local'
import { gameTimeout } from '@cocos/runtime/web'
import { quietLog } from "../../platform/log";
// BlockManager.ts
import { EventManager } from '../../FrameWork/manager/EventManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { util } from '../../FrameWork/Utils/util';
import {
    BarrierOff,
    BLOCK_SIZE,
    BundleName,
    FailType,
    GAMEPLAY_SORT_WEIGHT,
    GamePlayType,
    GameState,
    GameType,
    ModelName,
    SoundID,
    UIEventName,
} from '../Constant';
import type GameData from '../DataModel/GameData';
import { GameBlock } from '../Game/GameBlock';
import PolyCollider2DLite from '../Game/PolyCollider2DLite';
import { Bread_OffSETS, Flower_OffSETS, SHAPE_OFFSETS, SHAPE_POS, WOOD_OffSETS, type Offset } from '../POLY_SHAPES';
import NarrowPlay from '../Play/NarrowPlay';
import { MapData, UnionLinks, type Cell, type DoorInfo, type JumpDoor, type Pt, type Snap } from '../types';
import DataManager from './DataManager';
import GameManager from './GameManager';
import PlayerManager from './PlayerManager';
import SpriteAtlasManager from './SpriteAtlasManager';

// ====== 常量 / 基础工具 ======
const EMPTY = -1;
const OCCUPY_RATIO = 0.25; // 单元格覆盖面积≥25% 记为占用

interface ShadowCell {
    row: number;
    col: number;
    type: 'top' | 'bottom';
}

export const ClosedMapType = {
    None: 0,
    Single: 1,
    Double: 2,
    Multi: 3,
} as const;

export type ClosedMapTypeValue = (typeof ClosedMapType)[keyof typeof ClosedMapType];

class UnionFind {
    parent: number[];
    size: number[];
    constructor(n: number) {
        this.parent = Array.from({ length: n }, (_, i) => i);
        this.size = Array(n).fill(1);
    }
    find(x: number): number {
        while (this.parent[x] !== x) {
            this.parent[x] = this.parent[this.parent[x]];
            x = this.parent[x];
        }
        return x;
    }
    union(a: number, b: number) {
        a = this.find(a);
        b = this.find(b);
        if (a === b) return;
        if (this.size[a] < this.size[b]) [a, b] = [b, a];
        this.parent[b] = a;
        this.size[a] += this.size[b];
    }
    groups(): number[][] {
        const m = new Map<number, number[]>();
        for (let i = 0; i < this.parent.length; i++) {
            const r = this.find(i);
            let arr = m.get(r);
            if (!arr) {
                arr = [];
                m.set(r, arr);
            }
            arr.push(i);
        }
        return Array.from(m.values());
    }
}

function makeGrid(rows: number, cols: number, fill = EMPTY) {
    return Array.from({ length: rows }, () => Array(cols).fill(fill));
}

function colorEqual(a?: number, b?: number) {
    return a === b;
}

// ====== 多边形裁剪 / 面积（像素坐标） ======
function polyArea(poly: Pt[]): number {
    if (!poly || poly.length < 3) return 0;
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
            b = poly[(i + 1) % poly.length];
        s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) * 0.5;
}

function clipHalfplane(poly: Pt[], type: 'x_ge' | 'x_le' | 'y_ge' | 'y_le', k: number): Pt[] {
    if (!poly.length) return [];
    const inside = (p: Pt) => {
        if (type === 'x_ge') return p.x >= k;
        if (type === 'x_le') return p.x <= k;
        if (type === 'y_ge') return p.y >= k;
        return p.y <= k;
    };
    const intersect = (p: Pt, q: Pt): Pt => {
        if (type === 'x_ge' || type === 'x_le') {
            if (q.x === p.x) return { x: p.x, y: p.y };
            const t = (k - p.x) / (q.x - p.x);
            return { x: k, y: p.y + t * (q.y - p.y) };
        } else {
            if (q.y === p.y) return { x: p.x, y: p.y };
            const t = (k - p.y) / (q.y - p.y);
            return { x: p.x + t * (q.x - p.x), y: k };
        }
    };
    const out: Pt[] = [];
    for (let i = 0; i < poly.length; i++) {
        const cur = poly[i],
            nxt = poly[(i + 1) % poly.length];
        const ic = inside(cur),
            inxt = inside(nxt);
        if (ic && inxt) {
            out.push(nxt);
        } else if (ic && !inxt) {
            out.push(intersect(cur, nxt));
        } else if (!ic && inxt) {
            out.push(intersect(cur, nxt), nxt);
        }
    }
    return out;
}

// eslint-disable-next-line @typescript-eslint/max-params
function clipToRect(poly: Pt[], x0: number, y0: number, x1: number, y1: number): Pt[] {
    if (!poly.length) return [];
    let p = poly.slice();
    p = clipHalfplane(p, 'x_ge', x0);
    p = clipHalfplane(p, 'x_le', x1);
    p = clipHalfplane(p, 'y_ge', y0);
    p = clipHalfplane(p, 'y_le', y1);
    return p;
}

// 点在多边形内（包含边界）测试
function pointInPolygon(pt: Pt, poly: Pt[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x,
            yi = poly[i].y;
        const xj = poly[j].x,
            yj = poly[j].y;
        const minX = Math.min(xi, xj),
            maxX = Math.max(xi, xj);
        const minY = Math.min(yi, yj),
            maxY = Math.max(yi, yj);
        const cross = (xj - xi) * (pt.y - yi) - (yj - yi) * (pt.x - xi);
        if (Math.abs(cross) < 1e-6 && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) return true;
        const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-6) + xi;
        if (intersect) inside = !inside;
    }
    return inside;
}

export class BlockManager {
    private static _instance: BlockManager;
    public static getInstance(): BlockManager {
        if (BlockManager._instance == null) {
            BlockManager._instance = new BlockManager();
        }
        return BlockManager._instance;
    }

    public mapBlocks: cc.Node[] = [];
    public doorBlocks: cc.Node[] = []; // 真实 door 节点
    public selectBlock!: cc.Node | null;
    public map!: cc.Node;
    public mapData!: MapData;
    private wall1002Blocks: cc.Node[] = [];

    /** ★ 木块节点列表（遮挡层） */
    public woodBlocks: cc.Node[] = [];
    public breadBlocks: cc.Node[] = [];
    public realWidth = 750;
    public realHeight = 1334;
    public mapScale = 1;

    /** ★ 木块占用格信息（目前主要用于点选拦截/扩展，hp 存在 GameBlock.info.woodHp） */
    private woods: { node: cc.Node; cells: Cell[] }[] = [];
    private breads: { node: cc.Node; cells: Cell[] }[] = [];

    /** 合并连接装饰节点缓存，方便重建/清理 */
    private mergeJointNodes: cc.Node[] = [];
    private unionJointNodes: cc.Node[] = [];
    private unionLinkMap = new Map<number, UnionLinks>();
    private unionBlockLinks = new Map<number, number[]>();

    private placements = new Map<
        number,
        { boxKey: string; rot: number; anchorRow: number; anchorCol: number; cells: Cell[] }
    >();
    private doors: DoorInfo[] = [];
    private channelCells = new Map<string, { node: cc.Node; color: number }>();
    private woodCells = new Map<string, { node: cc.Node; color: number }>();
    private breadCells = new Map<string, { node: cc.Node; color: number }>();
    private barrierCells = new Map<string, { node: cc.Node; color: number; state: number }>();

    // ====== ★ 门开闭导致卡死：批处理与失败触发 ======
    private _doorBatchDepth = 0;
    private _doorBatchDirty = false;

    /** 最近一次失败类型（你金币复活时可读取它）；门卡死会写成 3。 */
    public lastFailType = 0;
    /** 本关卡是否存在“围栏开闭门”机制（fenceTag>0 的 door） */
    public _levelHasFenceDoor = false;
    /** 本关卡是否存在“轮转门”机制（dirDoor/doorIDs 轮转相关） */
    public _levelHasDirDoor = false;
    private _levelHasColorsDoor = false; //多色出口
    private _levelHaBianckDoor = false; //状态出口
    private readonly narrowDoors = new Set<NarrowPlay>();
    private jumpDoorColors: Array<{ color: number; doorID: string; dir: number }> = [];
    private jumpDoorVisualNodes: cc.Node[] = [];
    private jumpDoorAdvanceColors = new Set<number>();

    private getJumpDoorIDs(): string[] {
        const jumpDoor = this.mapData?.['jumpDoorIDs'];
        if (Array.isArray(jumpDoor)) {
            return jumpDoor.map((id: string | number) => `${id}`.trim());
        }
        if (!jumpDoor || !Array.isArray(jumpDoor['doorIDs'])) return [];
        return jumpDoor['doorIDs'].map((id: string | number) => `${id}`.trim());
    }

    private getJumpDoorInfo(): {
        colors: Array<{ color: number; doorID: string; dir: number }>;
        doorIDs: string[];
    } | null {
        const jumpDoor = this.mapData?.['jumpDoorIDs'];
        const doorIDs = this.getJumpDoorIDs();
        if (!jumpDoor || doorIDs.length === 0) return null;

        if (this.jumpDoorColors.length === 0) {
            const colors = Array.isArray(jumpDoor['colors']) ? jumpDoor['colors'] : [];
            if (colors.length > 0) {
                this.jumpDoorColors = colors
                    .map((item: { color?: number; doorID?: string | number; dir?: number }) => ({
                        color: Number(item['color'] ?? 0),
                        doorID: `${item['doorID'] ?? ''}`.trim(),
                        dir: Number(item['dir'] ?? 1),
                    }))
                    .filter(item => item.color > 0 && item.doorID.length > 0);
            } else {
                const color = Number((jumpDoor as JumpDoor & { color?: number }).color ?? 0);
                if (color > 0) {
                    this.jumpDoorColors = [{ color, doorID: doorIDs[0], dir: 1 }];
                }
            }
        }

        if (this.jumpDoorColors.length === 0) return null;

        return { colors: this.jumpDoorColors, doorIDs };
    }

    private getDoorPrefabPath(data: MapData['doorData'][number]): string {
        return `${SpriteAtlasManager.getInstance().getPath()}door/${data['name']}`;
    }

    private getJumpDoorNode(id: string): cc.Node | null {
        for (const node of this.doorBlocks) {
            if (!node || !node.isValid) continue;
            const block = node.getComponent(GameBlock);
            if (!block) continue;
            if (`${block.id}`.trim() === id || node.name === id) return node;
        }
        return null;
    }

    /** jump 只改变当前目标门的消除颜色，不改变原 door 的显示数据。 */
    private getJumpDoorEliminateColor(doorNode: cc.Node): number | null {
        const jumpDoor = this.getJumpDoorInfo();
        if (!jumpDoor || !doorNode || !doorNode.isValid) return null;

        const block = doorNode.getComponent(GameBlock);
        if (!block) return null;

        const currentID = `${block.id}`.trim();
        const target = jumpDoor.colors.find(item => item.doorID === currentID || doorNode.name === item.doorID);
        return target ? target.color : null;
    }

    private getDoorEliminateColor(doorNode: cc.Node): number {
        const jumpColor = this.getJumpDoorEliminateColor(doorNode);
        if (jumpColor !== null) return jumpColor;

        const block = doorNode.getComponent(GameBlock);
        return block?.narrow?.color ?? Number(block?.info['color'] ?? 0);
    }

    private setJumpDoorVisualPartColor(node: cc.Node, partName: string, color: number) {
        const colorNode = node.getChildByName(partName);
        if (!colorNode || color <= 0) return;

        for (let i = 1; i <= 11; i++) {
            const child = colorNode.getChildByName(`${i}`);
            if (!child) continue;
            child.active = i === color;
        }
    }

    private setJumpDoorVisualColors(node: cc.Node, jumpColor: number, coveredDoorColor: number) {
        this.setJumpDoorVisualPartColor(node, 'door', jumpColor);
        this.setJumpDoorVisualPartColor(node, 'color', coveredDoorColor);
    }

    private setJumpDoorVisualDirection(node: cc.Node, dir: number) {
        const direction = dir === 2 ? 2 : 1;
        const dir1 = node.children.find(child => child.name === '1');
        const dir2 = node.children.find(child => child.name === '2');
        if (dir1) dir1.active = direction === 1;
        if (dir2) dir2.active = direction === 2;
        quietLog('[JumpDoor][visual-direction]', {
            dir,
            direction,
            dir1Active: dir1?.active,
            dir2Active: dir2?.active,
        });
    }

    private async refreshJumpDoorSequence() {
        const jumpDoor = this.getJumpDoorInfo();
        const jumpDoorIDs = this.getJumpDoorIDs();
        if (!jumpDoor || jumpDoorIDs.length === 0) return;
        quietLog('[JumpDoor][config]', {
            doorIDs: jumpDoorIDs,
            colors: jumpDoor.colors.map(item => ({ color: item.color, doorID: item.doorID, dir: item.dir })),
        });

        for (const node of this.jumpDoorVisualNodes) {
            if (node && node.isValid) node.destroy();
        }
        this.jumpDoorVisualNodes = [];

        for (const item of jumpDoor.colors) {
            const currentNode = this.getJumpDoorNode(item.doorID);
            quietLog('[JumpDoor][refresh]', {
                color: item.color,
                doorID: item.doorID,
                dir: item.dir,
                node: currentNode?.name,
                nodeID: currentNode?.getComponent(GameBlock)?.id,
            });
            if (!currentNode) continue;

            const prefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                `jump/${currentNode.name}`,
                cc.Prefab,
            )) as cc.Prefab;
            if (!prefab) continue;

            const visual = cc.instantiate(prefab) as cc.Node;
            const currentBlock = currentNode.getComponent(GameBlock);
            const coveredDoorColor =
                Number(currentBlock?.info['iceLevel'] ?? 0) > 0 ? 11 : Number(currentBlock?.info['color'] ?? 0);
            this.setJumpDoorVisualColors(visual, item.color, coveredDoorColor > 0 ? coveredDoorColor : item.color);
            this.setJumpDoorVisualDirection(visual, item.dir);
            currentNode.addChild(visual);
            visual.setPosition(0, 0, 0);
            visual.angle = 0;
            visual.setScale(1, 1);
            const iceNode = currentNode.getChildByName('ice');
            const dirDoorNode = currentNode.getChildByName('dirDoor');
            const lockNode = currentNode.getChildByName('lock');
            // Keep the overlay order stable across refreshes: ice < direction < jump door < lock.
            if (iceNode) iceNode.zIndex = 6;
            if (dirDoorNode) dirDoorNode.zIndex = 7;
            visual.zIndex = 8;
            if (lockNode) lockNode.zIndex = 9;
            this.jumpDoorVisualNodes.push(visual);
        }
    }

    private async playJumpDoorAdvanceAnimation(targets: Array<{ doorID: string; dir: number }>) {
        const uniqueTargets = new Map<string, { doorID: string; dir: number }>();
        for (const target of targets) {
            uniqueTargets.set(`${target.doorID}:${target.dir}`, target);
        }

        await Promise.all(
            Array.from(uniqueTargets.values()).map(async target => {
                const block = this.getJumpDoorNode(target.doorID)?.getComponent(GameBlock);
                if (block) await block.playJumpDoorDirAnim(target.dir);
            }),
        );
        await this.refreshJumpDoorSequence();
    }

    private advanceJumpDoorSequence() {
        if (this.jumpDoorAdvanceColors.size === 0) return;
        const jumpDoor = this.getJumpDoorInfo();
        if (!jumpDoor) return;

        const animationTargets: Array<{ doorID: string; dir: number }> = [];
        for (const item of jumpDoor.colors) {
            if (!this.jumpDoorAdvanceColors.has(item.color) || jumpDoor.doorIDs.length <= 1) continue;
            const currentIndex = jumpDoor.doorIDs.indexOf(item.doorID);
            if (currentIndex < 0) continue;
            const offset = item.dir === 2 ? -1 : 1;
            const oldDoorID = item.doorID;
            item.doorID = jumpDoor.doorIDs[(currentIndex + offset + jumpDoor.doorIDs.length) % jumpDoor.doorIDs.length];
            animationTargets.push({ doorID: item.doorID, dir: item.dir });
            quietLog('[JumpDoor][advance]', {
                color: item.color,
                dir: item.dir,
                from: oldDoorID,
                to: item.doorID,
            });
        }
        this.jumpDoorAdvanceColors.clear();
        void this.playJumpDoorAdvanceAnimation(animationTargets);
    }

    public reviveJumpDoor() {
        const jumpDoor = this.getJumpDoorInfo();
        if (!jumpDoor || jumpDoor.doorIDs.length <= 1) return;

        const animationTargets: Array<{ doorID: string; dir: number }> = [];
        for (const item of jumpDoor.colors) {
            const currentIndex = jumpDoor.doorIDs.indexOf(item.doorID);
            if (currentIndex < 0) continue;
            const offset = item.dir === 2 ? -1 : 1;
            item.doorID = jumpDoor.doorIDs[(currentIndex + offset + jumpDoor.doorIDs.length) % jumpDoor.doorIDs.length];
            animationTargets.push({ doorID: item.doorID, dir: item.dir });
        }
        this.jumpDoorAdvanceColors.clear();
        void this.playJumpDoorAdvanceAnimation(animationTargets);
    }
    // 给“拆分后的新 merge 组”生成新 id，避免冲突
    private _mergeIdSeed = 100000;
    private allocMergeId(): number {
        return this._mergeIdSeed++;
    }
    /** 形状变化/拆分/局部削减后：统一重算合并并重建粘合 */
    /**
     * ★ 关键修复：当某个 mergeId 组里有成员被消除后，重算剩余成员是否仍连通
     * - 连通分量=1 且 size>=2：保持原 mergeId
     * - 多个分量：每个分量 size=1 -> mergeId=0；size>=2 -> 分配新 mergeId（第一个分量可保留原 mergeId）
     */
    public rebuildMergeGroupsAfterRemoval(removedMergeId: number) {
        if (!removedMergeId) return;

        // 收集仍存活的同组块（只看 mapBlocks 的 box）
        const nodes: cc.Node[] = [];
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!/^box/i.test(n.name)) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if ((b.info['mergeId'] ?? 0) === removedMergeId) nodes.push(n);
        }

        // 0 或 1 个：不可能还保持合并
        if (nodes.length <= 1) {
            if (nodes.length === 1) {
                const b = nodes[0].getComponent(GameBlock);
                b?.setMergeId(0);
            }
            return;
        }

        // 建 cellOwner：key="r,c" -> ownerIndex
        const cellOwner = new Map<string, number>();
        const key = (r: number, c: number) => `${r},${c}`;

        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            const gb = node.getComponent(GameBlock);
            if (!gb) continue;

            const id = gb.id;
            const placed = this.placements.get(id);
            const cells = placed?.cells && placed.cells.length ? placed.cells : this.getOccupiedCellsForId(id);

            for (const c of cells) {
                cellOwner.set(key(c.row, c.col), i);
            }
        }

        // 用“相邻格子”建连通关系（只看右、下，避免重复）
        const uf = new UnionFind(nodes.length);

        cellOwner.forEach((ownerIdx, k) => {
            const [rs, cs] = k.split(',');
            const r = Number(rs);
            const c = Number(cs);

            const right = cellOwner.get(key(r, c + 1));
            if (right !== undefined && right !== ownerIdx) uf.union(ownerIdx, right);

            const down = cellOwner.get(key(r + 1, c));
            if (down !== undefined && down !== ownerIdx) uf.union(ownerIdx, down);
        });

        const comps = uf.groups();
        if (comps.length <= 1) {
            // 仍连通：保持原 mergeId（无需变化）
            return;
        }

        // 多个分量：按大小排序，最大分量保留原 mergeId，其余分量分配新 mergeId
        comps.sort((a, b) => b.length - a.length);

        for (let ci = 0; ci < comps.length; ci++) {
            const idxs = comps[ci];
            if (idxs.length <= 1) {
                // 单独一个：不应继续处于合并状态
                const n = nodes[idxs[0]];
                n?.getComponent(GameBlock)?.setMergeId(0);
                continue;
            }

            const newMid = ci === 0 ? removedMergeId : this.allocMergeId();
            for (const idx of idxs) {
                nodes[idx].getComponent(GameBlock)?.setMergeId(newMid);
            }
        }
    }
    /** 形状变化/拆分/局部削减后：只局部更新受影响的 merge 组粘合，不动其它组 */
    public async refreshMergeAfterShapeChanged(mid: number) {
        if (!mid) return;

        // 0) 旧组（重算前）仍存活的成员
        const oldGroupNodes: cc.Node[] = [];
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!/^box/i.test(n.name)) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if ((b.info['mergeId'] ?? 0) === mid) oldGroupNodes.push(n);
        }

        // 1) 只清理：旧组相关的 joints（以及顺带清掉无效 joint 引用）
        this._removeMergeJointsByOwners(new Set(oldGroupNodes));

        // 2) 只清理：旧组成员的粘合标记（其它块不动）
        for (const n of oldGroupNodes) {
            const b = n?.isValid ? n.getComponent(GameBlock) : null;
            if (b) b.resetNianheMark();
        }

        // 3) 重算连通（可能拆分出新 mergeId）
        this.rebuildMergeGroupsAfterRemoval(mid);

        // 4) 只重建：由旧组演化出的 mergeId（>0）
        const affectedMids: number[] = [];
        for (const n of oldGroupNodes) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            const newMid = b.info['mergeId'] ?? 0;
            if (newMid > 0 && !affectedMids.includes(newMid)) affectedMids.push(newMid);
        }

        await this.buildMergeJointsForMergeIds(affectedMids);
    }

    private getBlockNodeById(blockId: number): cc.Node | null {
        const id = Math.max(0, Math.floor(blockId || 0));
        if (id <= 0) return null;

        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if (b.id === id) return n;
        }
        return null;
    }

    private isUnionLinkActive(link?: UnionLinks | null): link is UnionLinks {
        if (!link) return false;
        if ((link['count'] ?? 0) <= 0) return false;
        return !!this.getBlockNodeById(link['a']) && !!this.getBlockNodeById(link['b']);
    }

    private getUnionLinkIdsForBlockId(blockId: number, activeOnly = true): number[] {
        const ids = this.unionBlockLinks.get(Math.max(0, Math.floor(blockId || 0))) || [];
        if (!activeOnly) return ids.slice();

        const active: number[] = [];
        for (const linkId of ids) {
            if (this.isUnionLinkActive(this.unionLinkMap.get(linkId))) active.push(linkId);
        }
        return active;
    }

    private syncUnionLinksForBlockId(blockId: number) {
        const node = this.getBlockNodeById(blockId);
        const b = node?.getComponent(GameBlock);
        if (!b) return;
        b.setUnionLinks(this.getUnionLinkIdsForBlockId(blockId));
    }

    private rebuildUnionLinkIndex() {
        this.unionLinkMap.clear();
        this.unionBlockLinks.clear();

        const links = this.mapData['unionLinks'] || [];
        for (const raw of links) {
            if (!raw) continue;
            const id = Math.max(0, Math.floor(raw['id'] || 0));
            const a = Math.max(0, Math.floor(raw['a'] || 0));
            const b = Math.max(0, Math.floor(raw['b'] || 0));
            const count = Math.max(0, Math.floor(raw['count'] || 0));
            if (id <= 0 || a <= 0 || b <= 0 || a === b) continue;

            // Keep the runtime index pointing at the same objects stored on mapData,
            // otherwise decrementing a link only mutates a transient copy.
            raw['id'] = id;
            raw['a'] = a;
            raw['b'] = b;
            raw['count'] = count;
            this.unionLinkMap.set(id, raw);

            const addToBlock = (blockId: number) => {
                const arr = this.unionBlockLinks.get(blockId) || [];
                if (arr.indexOf(id) === -1) arr.push(id);
                this.unionBlockLinks.set(blockId, arr);
            };
            addToBlock(a);
            addToBlock(b);
        }

        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            this.syncUnionLinksForBlockId(b.id);
        }
    }

    public getUnionLinksByBlockId(blockId: number, activeOnly = true): UnionLinks[] {
        const links: UnionLinks[] = [];
        for (const linkId of this.getUnionLinkIdsForBlockId(blockId, activeOnly)) {
            const link = this.unionLinkMap.get(linkId);
            if (link) links.push(link);
        }
        return links;
    }

    public getUnionLinksByNode(node: cc.Node, activeOnly = true): UnionLinks[] {
        if (!node || !node.isValid) return [];
        const b = node.getComponent(GameBlock);
        if (!b) return [];
        return this.getUnionLinksByBlockId(b.id, activeOnly);
    }

    public hasUnionLinks(node: cc.Node, activeOnly = true): boolean {
        return this.getUnionLinksByNode(node, activeOnly).length > 0;
    }

    public getUnionLinkCountBetweenIds(aId: number, bId: number): number {
        const aa = Math.max(0, Math.floor(aId || 0));
        const bb = Math.max(0, Math.floor(bId || 0));
        if (aa <= 0 || bb <= 0) return 0;

        for (const link of this.getUnionLinksByBlockId(aa)) {
            if ((link['a'] === aa && link['b'] === bb) || (link['a'] === bb && link['b'] === aa)) {
                return Math.max(0, Math.floor(link['count'] || 0));
            }
        }
        return 0;
    }

    public getUnionConnectedGroup(node: cc.Node): cc.Node[] {
        if (!node || !node.isValid) return [];
        const start = node.getComponent(GameBlock);
        if (!start) return [node];

        const visited = new Set<number>();
        const queue: number[] = [start.id];

        while (queue.length > 0) {
            const blockId = queue.shift() as number;
            if (visited.has(blockId)) continue;
            visited.add(blockId);

            for (const link of this.getUnionLinksByBlockId(blockId)) {
                const nextId = link['a'] === blockId ? link['b'] : link['a'];
                if (nextId > 0 && !visited.has(nextId)) queue.push(nextId);
            }
        }

        const group: cc.Node[] = [];
        visited.forEach(blockId => {
            const n = this.getBlockNodeById(blockId);
            if (n) group.push(n);
        });
        if (group.length === 0) group.push(node);
        return group;
    }

    private playUnionReduceFxByBlockIds(blockIds: Set<number>) {
        const played = new Set<number>();
        blockIds.forEach(rawId => {
            const blockId = Math.max(0, Math.floor(rawId || 0));
            if (blockId <= 0 || played.has(blockId)) return;
            played.add(blockId);

            const node = this.getBlockNodeById(blockId);
            if (!node || !node.isValid) return;

            const block = node.getComponent(GameBlock);
            if (!block) return;
            block.playFX_nianhekuai();
        });
    }

    private getActiveUnionLinkCountForBlockId(blockId: number) {
        return this.getUnionLinkIdsForBlockId(blockId).length;
    }

    public async refreshUnionAfterShapeChanged(previousGroupNodes?: cc.Node[]) {
        if (!previousGroupNodes || previousGroupNodes.length === 0) {
            await this.buildUnionJoints();
            return;
        }

        const owners = new Set<cc.Node>();
        for (const n of previousGroupNodes) {
            if (n) owners.add(n);
        }
        this._removeUnionJointsByOwners(owners);

        const affectedLinkIds = new Set<number>();
        owners.forEach(n => {
            const b = n?.isValid ? n.getComponent(GameBlock) : null;
            if (!b) return;
            b.resetUnionMark();
            for (const linkId of this.getUnionLinkIdsForBlockId(b.id)) {
                affectedLinkIds.add(linkId);
            }
        });

        await this.buildUnionJointsForLinkIds(Array.from(affectedLinkIds.values()));
    }
    /** 只删除 parent 属于 owners 的 joint 节点；同时顺带清掉无效 joint 引用 */
    private _removeMergeJointsByOwners(owners: Set<cc.Node>) {
        for (let i = this.mergeJointNodes.length - 1; i >= 0; i--) {
            const j = this.mergeJointNodes[i];
            if (!j || !j.isValid) {
                this.mergeJointNodes.splice(i, 1);
                continue;
            }
            const p = j.parent;
            if (p && owners.has(p)) {
                j.removeFromParent();
                j.destroy();
                this.mergeJointNodes.splice(i, 1);
            }
        }
    }
    private _removeUnionJointsByOwners(owners: Set<cc.Node>) {
        for (let i = this.unionJointNodes.length - 1; i >= 0; i--) {
            const j = this.unionJointNodes[i];
            if (!j || !j.isValid) {
                this.unionJointNodes.splice(i, 1);
                continue;
            }
            const p = j.parent;
            if (p && owners.has(p)) {
                j.removeFromParent();
                j.destroy();
                this.unionJointNodes.splice(i, 1);
            }
        }
    }
    /** 仅为指定 mergeId 集合重建粘合装饰；不会触碰其它 merge 组 */
    public async buildMergeJointsForMergeIds(mergeIds: number[]) {
        if (!this.map || !this.mapData) return;
        if (!mergeIds || mergeIds.length === 0) return;

        const mergeJointPrefab = await this._loadJointPrefabByName('nianhe');
        if (!mergeJointPrefab) return;
        const key = (r: number, c: number) => `${r},${c}`;

        const cell = BLOCK_SIZE;
        const cols = this.mapData['cols'];
        const rows = this.mapData['rows'];
        const left = -(cols * cell) / 2;
        const top = (rows * cell) / 2;

        for (const mid of mergeIds) {
            // 收集该 mid 的成员
            const nodes: cc.Node[] = [];
            for (const n of this.mapBlocks) {
                if (!n || !n.isValid) continue;
                if (!/^box/i.test(n.name)) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                if ((b.info['mergeId'] ?? 0) === mid) nodes.push(n);
            }
            if (nodes.length < 2) continue;

            const jointPrefab = mergeJointPrefab;
            const jointBaseIsHorizontal = this._detectJointBaseIsHorizontal(jointPrefab);

            // cellOwner：该组每个占用格归属到哪个 node
            const cellOwner = new Map<string, { node: cc.Node; id: number }>();

            for (const node of nodes) {
                const b = node.getComponent(GameBlock);
                if (!b) continue;
                const id = b.id;

                const placement = this.placements.get(id);
                const cells = placement?.cells ?? this.getOccupiedCellsForId(id);

                for (const c of cells) {
                    cellOwner.set(key(c.row, c.col), { node, id });
                }
            }
            if (cellOwner.size === 0) continue;

            // 稳定遍历顺序
            const keysSorted = Array.from(cellOwner.keys()).sort((a, b) => {
                const [ar, ac] = a.split(',').map(Number);
                const [br, bc] = b.split(',').map(Number);
                return ar === br ? ac - bc : ar - br;
            });

            for (const kk of keysSorted) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                const owner = cellOwner.get(kk)!;
                const [rs, cs] = kk.split(',');
                const r = Number(rs);
                const c = Number(cs);

                // 右邻
                const right = cellOwner.get(key(r, c + 1));
                if (right && right.node !== owner.node) {
                    const sx = left + (c + 1) * cell;
                    const sy = top - (r + 0.5) * cell;

                    const seamOwner = (right.node.zIndex ?? 0) > (owner.node.zIndex ?? 0) ? right.node : owner.node;
                    const angle = jointBaseIsHorizontal ? 90 : 0;

                    const seam = cc.v2(sx, sy);
                    this._markNianheOnBlock(owner.node, seam, angle);
                    this._markNianheOnBlock(right.node, seam, angle);

                    this._spawnMergeJoint({
                        prefab: jointPrefab,
                        owner: seamOwner,
                        sx,
                        sy,
                        angle,
                        blockA: owner.node,
                        blockB: right.node,
                    });
                }

                // 下邻
                const down = cellOwner.get(key(r + 1, c));
                if (down && down.node !== owner.node) {
                    const sx = left + (c + 0.5) * cell;
                    const sy = top - (r + 1) * cell;

                    const seamOwner = (down.node.zIndex ?? 0) > (owner.node.zIndex ?? 0) ? down.node : owner.node;
                    const angle = jointBaseIsHorizontal ? 0 : 90;

                    const seam = cc.v2(sx, sy);
                    this._markNianheOnBlock(owner.node, seam, angle);
                    this._markNianheOnBlock(down.node, seam, angle);

                    this._spawnMergeJoint({
                        prefab: jointPrefab,
                        owner: seamOwner,
                        sx,
                        sy,
                        angle,
                        blockA: owner.node,
                        blockB: down.node,
                    });
                }
            }
        }
    }

    public async buildUnionJointsForLinkIds(linkIds: number[]) {
        if (!this.map || !this.mapData) return;
        if (!linkIds || linkIds.length === 0) return;

        const unionJointPrefab = await this._loadJointPrefabByName('union');
        const mergeJointPrefab = await this._loadJointPrefabByName('nianhe');
        const jointPrefab = unionJointPrefab || mergeJointPrefab;
        if (!jointPrefab) return;

        const cell = BLOCK_SIZE;
        const cols = this.mapData['cols'];
        const rows = this.mapData['rows'];
        const left = -(cols * cell) / 2;
        const top = (rows * cell) / 2;
        const jointBaseIsHorizontal = this._detectJointBaseIsHorizontal(jointPrefab);

        for (const linkId of Array.from(new Set(linkIds))) {
            const link = this.unionLinkMap.get(linkId);
            if (!this.isUnionLinkActive(link)) continue;

            const blockA = this.getBlockNodeById(link['a']);
            const blockB = this.getBlockNodeById(link['b']);
            if (!blockA || !blockB || blockA === blockB) continue;

            this._spawnUnionJointSegmentsForLink(
                blockA,
                blockB,
                Math.max(0, Math.floor(link['count'] || 0)),
                left,
                top,
                cell,
                jointPrefab,
                jointBaseIsHorizontal,
            );
        }
    }

    private refreshDoorMechanicFlags() {
        this._levelHasFenceDoor = false;
        this._levelHasDirDoor = false;
        this._levelHasColorsDoor = false;
        this._levelHaBianckDoor = false;
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            if ((b.info['fenceTag'] ?? 0) > 0) this._levelHasFenceDoor = true;
            if ((b.info['bianckTag'] ?? 0) > 0) this._levelHaBianckDoor = true;
            // 轮转门：只要关卡里有任意 door 带 dirDoor 标记，或 doorIDs 足够轮转（你项目里 doorIDs 一直有）
            // 这里建议以“是否存在 dirDoor 标记”为准，避免普通关卡误判
            if ((b.info['dirDoor'] ?? 0) > 0) this._levelHasDirDoor = true;
            if (b.info['doorCoors'] && b.info['doorCoors'].length > 0) this._levelHasColorsDoor = true;

            if (this._levelHasFenceDoor && this._levelHasDirDoor && this._levelHasColorsDoor && this._levelHaBianckDoor)
                break;
        }
    }

    private _getWorldPos(node: cc.Node): cc.Vec3 {
        if (!node) return cc.v3();
        const p = node.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v3(p.x, p.y, 0);
    }

    private _setWorldPos(node: cc.Node, world: cc.Vec3) {
        if (!node) return;
        const parent = node.parent;
        if (!parent) {
            node.setPosition(world.x, world.y, world.z);
        } else {
            const local = parent.convertToNodeSpaceAR(cc.v2(world.x, world.y));
            node.setPosition(local.x, local.y, world.z);
        }
    }

    // ====== ★ 门批处理（避免 decrementFence + decrementDoorDir 中间态误判） ======
    public beginDoorBatch() {
        this._doorBatchDepth++;
    }

    private markDoorDirty() {
        this._doorBatchDirty = true;
    }

    public endDoorBatchAndCheck() {
        this._doorBatchDepth = Math.max(0, this._doorBatchDepth - 1);
        if (this._doorBatchDepth === 0 && this._doorBatchDirty) {
            this._doorBatchDirty = false;
            this.checkDoorStuckAfterDoorChanged();
        }
    }

    public tickColorsDoors() {
        const curColors: number[] = [];
        for (const bloack of this.mapBlocks) {
            if (!bloack || !bloack.isValid) continue;
            const b = bloack.getComponent(GameBlock);
            if (!b) continue;
            if (b.info['starTag'] > 0) continue;

            if (curColors.indexOf(b.info['color']) === -1) {
                curColors.push(b.info['color']);
            }

            if (b.info['tfColor'] > 0 && curColors.indexOf(b.info['tfColor']) === -1) {
                curColors.push(b.info['tfColor']);
            }
            if (b.info['tfColor90'] > 0 && curColors.indexOf(b.info['tfColor90']) === -1) {
                curColors.push(b.info['tfColor90']);
            }
        }

        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;

                const doorCoors = b.info['doorCoors'] ?? [];
                if (doorCoors.length > 0) b.changeDoorCoors(curColors);
            }
        };
        apply(this.doorBlocks);
    }

    public tickShiftColorBlocks() {
        if (GameManager.getInstance().state !== GameState.Start) return;

        let hasShiftBlock = false;
        const blockColors: number[] = [];
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid) continue;
            const b = block.getComponent(GameBlock);
            if (!b) continue;

            if (Number(b.info['shiftColor'] ?? 0) > 0) {
                hasShiftBlock = true;
            }

            const color = Number(b.info['color'] ?? 0);
            if (color > 0 && blockColors.indexOf(color) === -1) {
                blockColors.push(color);
            }
        }

        if (!hasShiftBlock) return;

        //
        const doorColors: number[] = [];
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const d = n.getComponent(GameBlock);
            if (!d) continue;
            const doorColor = d.narrow?.color ?? Number(d.info['color'] ?? 0);
            if (doorColor > 0 && doorColors.indexOf(doorColor) === -1) {
                doorColors.push(doorColor);
            }
        }

        for (const color of blockColors) {
            if (doorColors.indexOf(color) !== -1) {
                return;
            }
        }

        GameManager.getInstance().failType = FailType.ShiftColor;
        GameManager.getInstance().state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
    }
    public tickSwapColorDoors() {
        if (GameManager.getInstance().state !== GameState.Start) return;

        const blockColors: number[] = [];
        for (const bloack of this.mapBlocks) {
            if (!bloack || !bloack.isValid) continue;
            const b = bloack.getComponent(GameBlock);
            if (!b) continue;
            if (b.info['starTag'] > 0) continue;

            if (blockColors.indexOf(b.info['color']) === -1) {
                blockColors.push(b.info['color']);
            }
        }

        const colors = [];
        const swapColors = [];
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const sc = b.info['swapColor'];
            const color = b.narrow?.color ?? b.info['color'];
            if (sc > 0) {
                swapColors.push(color);
            }
            colors.push(color);
        }

        if (swapColors.length <= 0) return;

        for (const c of blockColors) {
            if (colors.indexOf(c) !== -1) {
                return;
            }
        }

        GameManager.getInstance().failType = FailType.SwapColor;
        GameManager.getInstance().state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
    }
    //
    public tickBlockCheck() {
        let isLightState = false;
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid) continue;
            const b = block.getComponent(GameBlock);
            if (!b) continue;
            if (!block.name.startsWith('box')) continue;

            if (b.info['lightState'] === 0 || b.info['lightState'] === 1) {
                isLightState = false;
                break;
            }

            if (b.info['lightState'] === 2) {
                isLightState = true;
            }
        }

        if (isLightState) {
            GameManager.getInstance().failType = FailType.LightClose;
            GameManager.getInstance().state = GameState.Over;
            EventManager.getInstance().emit(UIEventName.UIGame_showFail);
        } else {
            const arr = [];
            for (const door of this.doorBlocks) {
                if (!door || !door.isValid) continue;
                const b = door.getComponent(GameBlock);
                if (!b) continue;
                if (!door.name.startsWith('door')) continue;

                arr.push(b.narrow?.color ?? b.info['color']);
            }
            //console.warn("arr", arr);
            //
            let doorLight = 0;
            for (const block of this.mapBlocks) {
                if (!block || !block.isValid) continue;
                const b = block.getComponent(GameBlock);
                if (!b) continue;
                if (!block.name.startsWith('box')) continue;
                //console.warn("lightState=", b.info["lightState"], b.info["color"]);
                if (b.info['lightState'] === 0 || b.info['lightState'] === 1) {
                    if (arr.indexOf(b.info['color']) !== -1) {
                        doorLight = 1;
                    }
                }
                //console.warn("1doorLight=", doorLight);
                if (b.info['lightState'] === 2 && doorLight === 0) {
                    if (arr.indexOf(b.info['color']) !== -1) {
                        doorLight = 2;
                    }
                }
                //console.warn("2doorLight=", doorLight);
            }

            if (doorLight === 2) {
                GameManager.getInstance().failType = FailType.LightClose;
                GameManager.getInstance().state = GameState.Over;
                EventManager.getInstance().emit(UIEventName.UIGame_showFail);
            }
        }
    }
    public changeAllBlockLightState() {
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid) continue;
            const b = block.getComponent(GameBlock);
            if (!b) continue;
            if (b.info['lightState'] === 2) {
                b.changeLightState(1);
            } else if (b.info['lightState'] === 1) {
                b.changeLightState(2);
            }
        }
    }
    //
    public tickDoorsAndCheckStuck() {
        this.beginDoorBatch();
        try {
            this.decrementBianck();
            this.decrementFence();
            this.decrementDoorDir();
            this.markDoorDirty();
        } finally {
            this.endDoorBatchAndCheck();
        }
        this.advanceJumpDoorSequence();
        this.checkBarrierStuck();
        this.checkJumpDoorStuck();
    }

    private checkJumpDoorStuck() {
        if (!this.getJumpDoorInfo()) return;

        const gm = GameManager.getInstance();
        if (this.isCleared() || gm.state !== GameState.Start) return;
        if (this.hasJumpDoorEliminationChance()) return;

        SoundManager.Instance.PlaySound(SoundID.fail);
        gm.restartCount++;
        gm.failType = FailType.DoorStuck;
        gm.failType = FailType.DoorJump;
        gm.state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
    }

    private hasJumpDoorEliminationChance(): boolean {
        if (!this.getJumpDoorInfo()) return true;

        const openDoors: DoorInfo[] = [];
        for (const door of this.doors) {
            if (!door?.node || !door.node.isValid) continue;
            if (this.doorBlocks.indexOf(door.node) === -1) continue;
            if (this.isDoorOpenNow(door)) openDoors.push(door);
        }
        if (openDoors.length === 0) return false;

        const movables = this._collectMovableBoxesForChance();
        if (movables.length === 0) return true;

        for (const block of movables) {
            for (const door of openDoors) {
                if (this.canBlockEliminateToDoorNow(block, door.node)) return true;
            }
        }
        return false;
    }

    /** 独立判断：挡板当前阻挡了所有可消除路径，且移除挡板后存在可消除路径。 */
    public async checkBarrierStuck(): Promise<boolean> {
        await new Promise<void>(resolve => gameTimeout(resolve, 1000));

        const gm = GameManager.getInstance();

        if (this.isCleared()) return false;
        if (gm.state !== GameState.Start) return false;
        if (this.barrierCells.size <= 0) return false;

        const hasBlockingBarrier = Array.from(this.barrierCells.values()).some(info => info.state === 1);
        if (!hasBlockingBarrier) return false;

        const hasChance = this.hasBarrierStuckEliminationChance();
        if (hasChance) return false;

        SoundManager.Instance.PlaySound(SoundID.fail);
        gm.restartCount++;
        gm.failType = FailType.DoorBarrier;
        gm.state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
        return true;
    }

    /** 复活挡板卡死：只翻转挡板状态，不改变原有门机制。 */
    public reviveBarrierStuck() {
        this.lastFailType = 0;
        const barriers: cc.Node[] = [];
        this.barrierCells.forEach(info => {
            if (info.node && info.node.isValid && barriers.indexOf(info.node) === -1) {
                barriers.push(info.node);
            }
        });

        for (const node of barriers) {
            const block = node.getComponent(GameBlock);
            if (!block) continue;
            const state = Number(block.info['barrierState'] ?? 0);
            if (state <= 0) continue;

            const newState = state === 1 ? 2 : 1;
            block.setBarrierState(newState);
            this.barrierCells.forEach(info => {
                if (info.node === node) info.state = newState;
            });
        }
    }

    private hasBarrierStuckEliminationChance(): boolean {
        const openDoors: DoorInfo[] = [];
        for (const door of this.doors) {
            if (!door?.node || !door.node.isValid) continue;
            if (this.doorBlocks.indexOf(door.node) === -1) continue;
            if (this.isDoorOpenNow(door)) openDoors.push(door);
        }
        if (openDoors.length === 0) return false;

        const movables = this._collectMovableBoxesForChance();
        for (const node of movables) {
            for (const door of openDoors) {
                if (!this.canBlockEliminateToDoorNow(node, door.node)) continue;
                if (this.canBarrierStuckBlockReachDoor(node, door)) return true;
            }
        }
        return false;
    }

    private canBarrierStuckBlockReachDoor(blockNode: cc.Node, door: DoorInfo): boolean {
        if (!this.mapData || !blockNode || !blockNode.isValid) return false;

        const block = blockNode.getComponent(GameBlock);
        if (!block) return false;

        const id = block.id;
        const placed = this.placements.get(id);
        const oldCells: Cell[] =
            placed?.cells && placed.cells.length ? placed.cells : (this.getOccupiedCellsForId(id) as Cell[]);
        if (!oldCells || oldCells.length === 0) return false;

        let minR = Infinity;
        let minC = Infinity;
        for (const cell of oldCells) {
            minR = Math.min(minR, cell.row);
            minC = Math.min(minC, cell.col);
        }
        if (!isFinite(minR) || !isFinite(minC)) return false;

        const footprint = oldCells.map(cell => ({
            dr: cell.row - minR,
            dc: cell.col - minC,
        }));

        const dirVal = block.info['dir'] ?? 0;
        const dirs =
            dirVal === 1
                ? [
                      { dr: 0, dc: 1 },
                      { dr: 0, dc: -1 },
                  ]
                : dirVal === 2
                  ? [
                        { dr: 1, dc: 0 },
                        { dr: -1, dc: 0 },
                    ]
                  : [
                        { dr: 1, dc: 0 },
                        { dr: -1, dc: 0 },
                        { dr: 0, dc: 1 },
                        { dr: 0, dc: -1 },
                    ];

        const canPlaceAt = (anchorR: number, anchorC: number): boolean => {
            for (const off of footprint) {
                if (this.isBarrierStuckPathObstacle(anchorR + off.dr, anchorC + off.dc, id)) {
                    return false;
                }
            }
            return true;
        };

        if (!canPlaceAt(minR, minC)) return false;

        const key = (row: number, col: number) => `${row},${col}`;
        const reachable = new Set<string>();
        const queue: { row: number; col: number }[] = [{ row: minR, col: minC }];
        reachable.add(key(minR, minC));

        for (let index = 0; index < queue.length; index++) {
            const current = queue[index];
            for (const dir of dirs) {
                const row = current.row + dir.dr;
                const col = current.col + dir.dc;
                const k = key(row, col);
                if (reachable.has(k) || !canPlaceAt(row, col)) continue;
                reachable.add(k);
                queue.push({ row, col });
            }
        }

        for (const anchor of Array.from(reachable)) {
            const parts = anchor.split(',');
            const anchorR = Number(parts[0]);
            const anchorC = Number(parts[1]);
            if (this.canBarrierStuckSlideToDoor(blockNode, id, footprint, anchorR, anchorC, door)) {
                return true;
            }
        }
        return false;
    }

    // eslint-disable-next-line max-params
    private canBarrierStuckSlideToDoor(
        blockNode: cc.Node,
        blockId: number,
        footprint: { dr: number; dc: number }[],
        anchorR: number,
        anchorC: number,
        door: DoorInfo,
    ): boolean {
        if (!this.mapData || !door?.cells || door.cells.length === 0) return false;

        const narrow = door.node.getComponent(GameBlock)?.narrow;
        const passage = narrow ? narrow.passage(door.cells) : door.cells;
        const doorCells = new Set(passage.map(cell => `${cell.row},${cell.col}`));
        const rowSet = new Set<number>();
        const colSet = new Set<number>();
        for (const off of footprint) {
            rowSet.add(anchorR + off.dr);
            colSet.add(anchorC + off.dc);
        }

        let horizSpan = rowSet.size;
        let vertSpan = colSet.size;
        if (['box23', 'box24', 'box25', 'box26'].indexOf(blockNode.name) !== -1) {
            horizSpan = 2;
            vertSpan = 2;
        }

        const dirVal = blockNode.getComponent(GameBlock).info['dir'] ?? 0;
        const candidateDirs = dirVal === 1 ? [3, 4] : dirVal === 2 ? [1, 2] : [1, 2, 3, 4];
        const deltas: { [dir: number]: { dr: number; dc: number } } = {
            1: { dr: -1, dc: 0 },
            2: { dr: 1, dc: 0 },
            3: { dr: 0, dc: -1 },
            4: { dr: 0, dc: 1 },
        };

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const maxStep = Math.min(rows + cols, 20);

        for (const dir of candidateDirs) {
            if (narrow && dir !== narrow.direction) continue;
            const delta = deltas[dir];
            let cells = footprint.map(off => ({
                row: anchorR + off.dr,
                col: anchorC + off.dc,
            }));

            for (let step = 0; step <= maxStep; step++) {
                const hitRows = new Set<number>();
                const hitCols = new Set<number>();
                let blocked = false;
                const nextCells: Cell[] = [];

                for (const cell of cells) {
                    const row = cell.row + delta.dr;
                    const col = cell.col + delta.dc;
                    if (row < 0 || col < 0 || row >= rows || col >= cols) {
                        blocked = true;
                        break;
                    }
                    nextCells.push({ row, col });
                }
                if (blocked || nextCells.length === 0) break;

                for (const cell of nextCells) {
                    if (doorCells.has(`${cell.row},${cell.col}`)) {
                        if (dir === 1 || dir === 2) hitCols.add(cell.col);
                        else hitRows.add(cell.row);
                        continue;
                    }
                    if (this.isBarrierStuckPathObstacle(cell.row, cell.col, blockId)) {
                        blocked = true;
                        break;
                    }
                }

                if (blocked) break;

                const hitCount = dir === 1 || dir === 2 ? hitCols.size : hitRows.size;
                const requiredHit = dir === 1 || dir === 2 ? vertSpan : horizSpan;
                if (hitCount >= requiredHit) return true;

                cells = nextCells;
            }
        }
        return false;
    }

    public canReviveNarrowDoors(): boolean {
        return NarrowPlay.canRevive(this.narrowDoors, () => this.hasAnyEliminationChance());
    }

    private hasOtherDoorMechanic(): boolean {
        return this._levelHasFenceDoor || this._levelHasDirDoor || this._levelHasColorsDoor || this._levelHaBianckDoor;
    }

    /** 门变化后检查剩余图块是否还有消除机会。 */
    private checkDoorStuckAfterDoorChanged() {
        // 已经触发过就不重复打断（你也可以按需去掉这层）
        // 胜利后不判失败
        if (this.isCleared()) return;
        if (GameManager.getInstance().state !== GameState.Start) return;

        // ✅ 没有“开闭门机制”的关卡直接跳过（即使有出口 doors 也不管）
        if (!this.narrowDoors.size && !this.hasOtherDoorMechanic()) return;

        if (!this.hasAnyEliminationChance()) {
            SoundManager.Instance.PlaySound(SoundID.fail);
            GameManager.getInstance().restartCount++;
            if (this._levelHasFenceDoor || this._levelHasDirDoor) {
                GameManager.getInstance().failType = FailType.DoorStuck;
            }
            if (this._levelHaBianckDoor) {
                GameManager.getInstance().failType = FailType.DoorBianck;
            }
            if (this._levelHasColorsDoor) {
                GameManager.getInstance().failType = FailType.DoorColors;
                if (this._levelHasDirDoor || this._levelHasColorsDoor) {
                    const colors = [];
                    for (const block of this.mapBlocks) {
                        if (block.name.startsWith('box')) {
                            if (colors.indexOf(block.getComponent(GameBlock).info['color']) === -1) {
                                colors.push(block.getComponent(GameBlock).info['color']);
                            }
                        }
                    }

                    let isExit = false;

                    for (const door of this.doorBlocks) {
                        const doorCoors = door.getComponent(GameBlock).info['doorCoors'] || [];
                        if (doorCoors.length > 0) {
                            // eslint-disable-next-line @typescript-eslint/prefer-for-of
                            for (let i = 0; i < colors.length; i++) {
                                if (doorCoors.indexOf(`${colors[i]}`) !== -1) {
                                    isExit = true;
                                    break;
                                }
                            }
                        }
                    }

                    if (!isExit) {
                        GameManager.getInstance().failType = FailType.DoorStuck;
                    }
                }
            }

            if (this.narrowDoors.size && (!this.hasOtherDoorMechanic() || this.canReviveNarrowDoors())) {
                GameManager.getInstance().failType = FailType.NarrowDoor;
            }
            GameManager.getInstance().state = GameState.Over;
            EventManager.getInstance().emit(UIEventName.UIGame_showFail);
        }
    }

    /** 是否存在至少一次可消除机会。 */
    public hasAnyEliminationChance(): boolean {
        // 没有开闭门机制：永远不走 type=3
        if (!this.narrowDoors.size && !this.hasOtherDoorMechanic()) return true;

        // 收集当前“开门可接收”的 door
        const openDoors: DoorInfo[] = [];
        for (const d of this.doors) {
            if (!d?.node || !d.node.isValid) continue;
            if (this.doorBlocks.indexOf(d.node) === -1) continue;
            if (this.isDoorOpenNow(d)) openDoors.push(d);
        }
        if (openDoors.length === 0) return false;

        // 收集当前仍存在的可移动 box（与你胜利判定保持一致，跳过 color==11、channel、被木遮挡等）
        const movables = this._collectMovableBoxesForChance();
        if (movables.length === 0) return true; // 已清空（理论上外层已 isCleared，但这里防御）

        // ⭐ 仅当“只剩一组粘合块（mergeId>0）”时，做严格整组判定
        const solo = this._getSoloMergeGroupIfOnlyOneLeft(movables);
        if (solo) {
            return this._mergeGroupHasEliminationChanceByBfs(solo.nodes, openDoors);
        }

        // 否则：普通判定（你现在的逻辑）
        for (const n of movables) {
            for (const door of openDoors) {
                if (this.canBlockEliminateToDoorNow(n, door.node)) return true;
            }
        }
        return false;
    }

    private _collectMovableBoxesForChance(): cc.Node[] {
        const out: cc.Node[] = [];
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!/^box/i.test(n.name)) continue;

            const b = n.getComponent(GameBlock);
            if (!b) continue;

            if ((b.info['channelTag'] ?? 0) > 0) continue;
            if ((b.info['color'] ?? 0) === 11) continue;

            // 被木块遮挡的不算（你 sortAllBlocks 里也是 active=false）
            if (this.getWoodByID(b.info['woodID'])) continue;
            if (this.getBreadByID(b.info['breadID'])) continue;

            out.push(n);
        }
        return out;
    }
    private _getSoloMergeGroupIfOnlyOneLeft(movables: cc.Node[]): { mid: number; nodes: cc.Node[] } | null {
        if (!movables || movables.length < 2) return null;

        let mid = 0;
        for (const n of movables) {
            const b = n.getComponent(GameBlock);
            if (!b) return null;

            const m = b.info['mergeId'] ?? 0;
            if (m <= 0) return null; // 只要还存在非粘合块，就不升级判定

            if (mid === 0) mid = m;
            else if (mid !== m) return null; // 存在多组粘合，也不升级
        }

        return mid > 0 ? { mid, nodes: movables.slice() } : null;
    }

    private _mergeGroupHasEliminationChanceByBfs(groupNodes: cc.Node[], openDoors: DoorInfo[]): boolean {
        if (!groupNodes?.length) return false;

        // groupIds：组内互相不当障碍
        const groupIds = new Set<number>();
        for (const n of groupNodes) {
            const b = n.getComponent(GameBlock);
            if (b) groupIds.add(b.id);
        }

        // 预采样：每个格子 offset -> 属主节点 + 属主 colors（用于通道/木色限制精确判断）
        const occCells: { row: number; col: number; owner: cc.Node; ownerColors: number[] }[] = [];

        let minR = Infinity,
            minC = Infinity;

        for (const n of groupNodes) {
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const id = b.id;
            const placement = this.placements.get(id);
            const cells = placement?.cells?.length ? placement.cells : this.getOccupiedCellsForId(id);
            const colors = this.getBlockColors(n);

            for (const c of cells) {
                if (c.row < minR) minR = c.row;
                if (c.col < minC) minC = c.col;
                occCells.push({ row: c.row, col: c.col, owner: n, ownerColors: colors });
            }
        }

        if (!occCells.length || !isFinite(minR) || !isFinite(minC)) return false;

        // footprint offsets（全组并集）
        const offKey = (dr: number, dc: number) => `${dr},${dc}`;

        const footprint: { dr: number; dc: number; offK: string }[] = [];
        const offOwner = new Map<string, { owner: cc.Node; ownerColors: number[] }>();

        for (const c of occCells) {
            const dr = c.row - minR;
            const dc = c.col - minC;
            const k = offKey(dr, dc);
            if (!offOwner.has(k)) {
                offOwner.set(k, { owner: c.owner, ownerColors: c.ownerColors });
                footprint.push({ dr, dc, offK: k });
            }
        }

        // 方向限制：如果当前选中块就在组内，优先用它；否则“尝试组内每个块当作选中块”，只要有一种可达就算有机会
        const candidates: cc.Node[] = [];
        if (this.selectBlock && this.selectBlock.isValid && groupNodes.indexOf(this.selectBlock) !== -1) {
            candidates.push(this.selectBlock);
        } else {
            candidates.push(...groupNodes);
        }

        for (const sel of candidates) {
            const sb = sel.getComponent(GameBlock);
            if (!sb) continue;

            const dirVal = sb.info['dir'] ?? 0;
            const allowedDirs =
                dirVal === 1
                    ? [
                          { dr: 0, dc: 1 },
                          { dr: 0, dc: -1 },
                      ]
                    : dirVal === 2
                      ? [
                            { dr: 1, dc: 0 },
                            { dr: -1, dc: 0 },
                        ]
                      : [
                            { dr: 1, dc: 0 },
                            { dr: -1, dc: 0 },
                            { dr: 0, dc: 1 },
                            { dr: 0, dc: -1 },
                        ];

            for (const door of openDoors) {
                // 本 door 下，“哪些 offset 的属主节点”满足 canBlockEliminateToDoorNow（颜色/星星/冰锁线等）
                const eligibleOffsets = new Set<string>();
                for (const item of footprint) {
                    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                    const owner = offOwner.get(item.offK)!.owner;
                    if (this.canBlockEliminateToDoorNow(owner, door.node)) {
                        eligibleOffsets.add(item.offK);
                    }
                }
                if (!eligibleOffsets.size) continue;

                if (
                    this._footprintBfsReachDoor({
                        startAnchorR: minR,
                        startAnchorC: minC,
                        footprint,
                        offOwner,
                        groupIds,
                        door,
                        eligibleOffsets,
                        allowedDirs,
                    })
                ) {
                    return true;
                }
            }
        }

        return false;
    }

    private _footprintBfsReachDoor(arg: {
        startAnchorR: number;
        startAnchorC: number;
        footprint: { dr: number; dc: number; offK: string }[];
        offOwner: Map<string, { owner: cc.Node; ownerColors: number[] }>;
        groupIds: Set<number>;
        door: DoorInfo;
        eligibleOffsets: Set<string>;
        allowedDirs: { dr: number; dc: number }[];
    }): boolean {
        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const grid = this.mapData['gridData'];

        const cellKey = (r: number, c: number) => `${r},${c}`;

        const doorSet = new Set<string>();
        const doorAdj = new Set<string>();
        const narrow = arg.door.node.getComponent(GameBlock)?.narrow;
        for (const c of narrow ? narrow.passage(arg.door.cells) : arg.door.cells) {
            const k = cellKey(c.row, c.col);
            doorSet.add(k);

            const adj = [
                { r: c.row + 1, c: c.col },
                { r: c.row - 1, c: c.col },
                { r: c.row, c: c.col + 1 },
                { r: c.row, c: c.col - 1 },
            ];
            for (const a of adj) {
                if (a.r < 0 || a.c < 0 || a.r >= rows || a.c >= cols) continue;
                if (narrow && (narrow.direction <= 2 ? a.c !== c.col : a.r !== c.row)) continue;
                doorAdj.add(cellKey(a.r, a.c));
            }
        }

        const isGoal = (ar: number, ac: number): boolean => {
            // 只用“可消除成员”的 offset 去检测接门（覆盖/相邻）
            for (const off of arg.footprint) {
                if (!arg.eligibleOffsets.has(off.offK)) continue;
                const r = ar + off.dr;
                const c = ac + off.dc;
                const k = cellKey(r, c);
                if (doorSet.has(k) || doorAdj.has(k)) return true;
            }
            return false;
        };

        const canPlaceAt = (ar: number, ac: number): boolean => {
            for (const off of arg.footprint) {
                const r = ar + off.dr;
                const c = ac + off.dc;
                if (r < 0 || c < 0 || r >= rows || c >= cols) return false;

                const k = cellKey(r, c);

                // door 格：只有当“占用该 door 格的那个 offset 属于 eligible”才允许（否则会高估）
                if (doorSet.has(k)) {
                    if (!arg.eligibleOffsets.has(off.offK)) return false;
                    continue;
                }

                const v = grid[r][c];
                if (v !== EMPTY && !arg.groupIds.has(v)) return false;

                // 通道/木块颜色限制：按该 offset 的属主节点 colors 精确判断
                const oc = arg.offOwner.get(off.offK);
                if (oc) {
                    const colors = oc?.ownerColors ?? [];
                    const godTag = oc.owner.getComponent(GameBlock).info['godTag'];
                    if (godTag <= 0) {
                        if (!this.canUseChannelCell(r, c, colors)) return false;
                    }
                    if (!this.canUseWoodCell(r, c, colors)) return false;
                    if (!this.canUseBreadCell(r, c, colors)) return false;
                    if (!this.canUseBarrierCell(r, c, colors)) return false;
                }
            }
            return true;
        };

        if (!canPlaceAt(arg.startAnchorR, arg.startAnchorC)) return false;
        if (isGoal(arg.startAnchorR, arg.startAnchorC)) return true;

        const q: { r: number; c: number }[] = [];
        const seen = new Set<string>();

        const push = (r: number, c: number) => {
            const k = cellKey(r, c);
            if (seen.has(k)) return;
            seen.add(k);
            q.push({ r, c });
        };

        push(arg.startAnchorR, arg.startAnchorC);

        while (q.length) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const cur = q.shift()!;
            for (const d of arg.allowedDirs) {
                const nr = cur.r + d.dr;
                const nc = cur.c + d.dc;
                if (!canPlaceAt(nr, nc)) continue;
                if (isGoal(nr, nc)) return true;
                push(nr, nc);
            }
        }

        return false;
    }

    /** 门当前是否“可消除接收”（开门状态） */
    private isDoorOpenNow(door: DoorInfo): boolean {
        if (!door || !door.node || !door.node.isValid) return false;

        const d = door.node.getComponent(GameBlock);
        if (!d || (d.narrow && !d.narrow.passage(door.cells).length)) return false;

        const ice = d.info['iceLevel'] ?? 0;
        const dirDoor = d.info['dirDoor'] ?? 0;

        // 你原有规则里：doorIce>0 / dirDoor!=0 / isFence()==true 都不可消除
        if (ice > 0) return false;
        if (dirDoor !== 0) return false;
        if (d.isFence()) return false;

        return true;
    }
    /** 不做移动/路径判断：只按当前状态判断该块能否被 door 接收消除 */
    private canBlockEliminateToDoorNow(blockNode: cc.Node, doorNode: cc.Node): boolean {
        const b = blockNode?.getComponent(GameBlock);
        const d = doorNode?.getComponent(GameBlock);
        if (!b || !d) return false;
        if (Number(b.info['flowerLockID']) > 0) return false;

        if (!/^box/i.test(blockNode.name)) return false;

        if (this.hasUnionLinks(blockNode)) return false;

        if (d.narrow) {
            const cells = this.placements.get(b.id)?.cells ?? this.getOccupiedCellsForId(b.id);
            if (!d.narrow.fits(cells, b.info['dir'], false)) return false;
        }
        if ((b.info['godTag'] ?? 0) > 0) return true;
        if (Number(b.info['lightState'] ?? 0) === 2) return false;

        const bc = b.info['color'] ?? 0;
        const dc = this.getDoorEliminateColor(doorNode);
        if (bc <= 0 || dc <= 0) return false;
        if (bc !== dc) return false;

        // 星星块规则：blockTag==1 只能去 doorTag==1
        const blockTag = b.info['starTag'] ?? 0;
        const doorTag = d.info['starTag'] ?? 0;
        const bianckTag = d.info['bianckTag'] ?? 0;
        const blackLevel = b.info['blackLevel'] ?? 0;
        if (blackLevel > 0) return false;

        if (blockTag === 1 && doorTag !== 1) return false;

        // —— 如果这些状态会阻止“正常消除”，保留；否则可删 ——
        if ((b.info['iceLevel'] ?? 0) > 0) return false;
        if ((b.info['lockNum'] ?? 0) > 0) return false;
        if ((b.info['tangleColors']?.length ?? 0) > 0) return false;

        if (bianckTag > 0 && d.bianckState) {
            if (this._levelHaBianckDoor) {
                console.warn('name=', blockNode.name, doorNode.name);
                const bloackArr1 = ['box1'];
                if (bloackArr1.includes(blockNode.name)) {
                    return true;
                }

                const bloackArrH = ['box1', 'box2', 'box12'];
                const bloackArrV = ['box1', 'box3', 'box13'];

                const doorV = ['door2', 'door3', 'door8', 'door9'];
                const doorH = ['door4', 'door5', 'door10', 'door11'];

                if (doorH.includes(doorNode.name) && bloackArrH.includes(blockNode.name)) {
                    return true;
                }

                if (doorV.includes(doorNode.name) && bloackArrV.includes(blockNode.name)) {
                    return true;
                }
            }
            return false;
        }

        return true;
    }

    /** 复活 type=3：开门（清 dirDoor + 打开围栏门） */
    public reviveOpenDoors() {
        // 允许再次触发 DoorStuck
        this.lastFailType = 0;

        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            // 清 dirDoor（你的消除条件里 dirDoor!=0 会阻止过门）
            if ((b.info['dirDoor'] ?? 0) !== 0) {
                b.changeDirDoor(0);
            }

            // 打开围栏门（isFence()=true 代表当前是“关”）
            if (b.isFence()) {
                b.changeFenceState();
            }
        }

        // 开门后再检查一次（避免仍旧无路可走）
        this.markDoorDirty();
        this.checkDoorStuckAfterDoorChanged();
        BlockManager.getInstance().sortAllBlocks();
        EventManager.getInstance().emit(UIEventName.GameCheck);
    }

    /** 复活 type=2：给所有 bombTime > 0 的块加秒数（比如 +20） */
    public addBombTimeAll(deltaSeconds: number) {
        const delta = Math.max(0, Number(deltaSeconds) || 0);
        if (delta <= 0) return;

        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                const t = b.info['bombTime'] ?? 0;
                if (t > 0) {
                    b.setBomb(t + delta);
                }
            }
        };
        apply(this.mapBlocks);
        apply(this.doorBlocks);
    }

    /** c4Step type: restore countdown on active step-count blocks */
    public addStepCountAll(deltaSteps: number) {
        const delta = Math.max(0, Math.floor(deltaSteps));
        if (delta <= 0) return;

        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b || !b.hasStepCount()) continue;

                const cur = b.info['c4Step'] ?? 0;
                b.changeStepCount(cur + delta);
            }
        };

        apply(this.mapBlocks);
        apply(this.doorBlocks);
    }

    /** lightState：每次消除后在 1 / 2 之间切换，0 表示不参与 */
    public decrementLightStateAll(times = 1) {
        const step = Math.max(0, Math.floor(times));
        if (step <= 0 || step % 2 === 0) return;

        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b || !b.hasLightState()) continue;
                if (this.getWoodByID(b.info['woodID'])) continue;
                if (this.getBreadByID(b.info['breadID'])) continue;

                const cur = Number(b.info['lightState'] ?? 0);
                if (cur === 1) {
                    b.changeLightState(2);
                } else if (cur === 2) {
                    b.changeLightState(1);
                }
            }
        };

        apply(this.mapBlocks);
        apply(this.doorBlocks);
    }

    public decrementShiftColorAll(times = 1) {
        const step = Math.max(0, Math.floor(times));
        if (step <= 0 || step % 2 === 0) return;

        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b || !b.hasShiftColor()) continue;
            if (this.getWoodByID(b.info['woodID'])) continue;
            if (this.getBreadByID(b.info['breadID'])) continue;
            if ((b.info['blackLevel'] ?? 0) > 0) continue;
            b.shiftColorOnce();
        }
    }

    // ====== 初始化 / 尺寸 ======
    public initMap(mapNode: cc.Node, rows: number, cols: number) {
        this.map = mapNode;
        this.resizeMap(rows, cols);
    }

    public async loadMap(mapData: MapData) {
        this.mapData = mapData;
        this.resizeMap(mapData['rows'], mapData['cols']);
        this.mapData.time = mapData['time'];
        this.mapData.type = mapData['type'] || 0;
        this.mapData['doorIDs'] = mapData['doorIDs'];
        this.mapData['jumpDoorIDs'] = mapData['jumpDoorIDs'];
        this.mapData['unionLinks'] = [];
        if (mapData['unionLinks']) {
            for (const link of mapData['unionLinks']) {
                const d = new UnionLinks();
                d.a = link.a;
                d.b = link.b;
                d.count = link.count;
                d.id = link.id;
                this.mapData['unionLinks'].push(d);
            }
        }

        GameManager.getInstance().gamePlayArr = [];
        if (GameManager.getInstance().start_time > 0) {
            this.mapData.time = GameManager.getInstance().start_time;
        }
        // 普通块
        const blockMap = this.map.getChildByName('map');
        for (const data of mapData['blockData']) {
            const isBarrier = data['name'].indexOf('barrier') === 0 || Number(data['barrierState'] ?? 0) > 0;
            const barrierState = Number(data['barrierState'] ?? (isBarrier ? 1 : 0));
            let path = `${SpriteAtlasManager.getInstance().getPath()}Block/box/${data['name']}`;
            if (data['name'].indexOf('wall') !== -1) {
                path = `${SpriteAtlasManager.getInstance().getPath()}wall/${data['name']}`;
            }
            if (isBarrier) {
                path = `Barrier/${data['name']}`;
            }
            const blockPrefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                path,
                cc.Prefab,
            )) as cc.Prefab;
            if (blockPrefab.name.indexOf('box') >= 0) {
                SpriteAtlasManager.getInstance().blockData.set(blockPrefab.name, blockPrefab);
            }
            const blockNode = cc.instantiate(blockPrefab) as cc.Node;
            blockMap.addChild(blockNode);
            blockNode.setPosition((data['pos']['x'] / 100) * BLOCK_SIZE, (data['pos']['y'] / 100) * BLOCK_SIZE, 0);
            const block = blockNode.addComponent(GameBlock);
            block.copyDataFrom(data);
            if (isBarrier) {
                block.setBarrierState(barrierState);
            }
            this.addBlock(blockNode);
            //

            if (data['lockNum'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayLock) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayLock);
                }
            }
            if ((data['c4Step'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayStepCount) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayStepCount);
                }
            }
            if (Number(data['lightState'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayLightState) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayLightState);
                }
            }
            if (Number(data['swapColor'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlaySwapColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlaySwapColor);
                }
            }
            if (PlayerManager.getInstance().type !== GameType.Stage && Number(data['clockTime'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayClockTime) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayClockTime);
                }
            }
            if (Number(data['shiftColor'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayShiftColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayShiftColor);
                }
            }
            if (Number(data['tfColor'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayTFColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayTFColor);
                }
            }
            if (Number(data['tfColor90'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayTFColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayTFColor);
                }
            }
            if (data['bombTime'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayBomb) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayBomb);
                }
            }
            if (data['tangleNum'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayTangle) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayTangle);
                }
            }
            if (data['dir'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayDirBlock) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayDirBlock);
                }
            }
            if (data['iceLevel'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayIce) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayIce);
                }
            }
            if (data['color2'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayColor2) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayColor2);
                }
            }
            if (data['starTag'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayStar) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayStar);
                }
            }
            if (data['mergeId'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayMerge) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayMerge);
                }
            }
            if ((this.mapData['unionLinks']?.length ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayBlackUnion) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayBlackUnion);
                }
            }
            if (data['color'] === 11) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayColor11) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayColor11);
                }
            }
            if (data['pinTag'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayPin) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayPin);
                }
            }
            if (data['channelTag'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayPass) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayPass);
                }
            }
            //
            if (data['name'] === 'wall1002') {
                // pass
                this.wall1002Blocks.push(blockNode);
            } else {
                if (block.info['breadID'] > 0) {
                    //
                    util.Log('breadID=', block.info['breadID']);
                } else {
                    const id = blockNode.getComponent(GameBlock).id;
                    let poly = blockNode.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                    if (!poly) {
                        poly = blockNode.addComponent(PolyCollider2DLite);
                        poly.setFromConfig(blockNode.name as string, { syncUISize: false });
                    }
                    this.placeOrMovePolyWithSnap(blockNode, poly, 0, id);
                    if (isBarrier) {
                        const barrierOff = BarrierOff[data['name'] as keyof typeof BarrierOff];
                        console.warn(data['name']);
                        if (barrierOff) {
                            blockNode.setPosition(
                                blockNode.x + barrierOff.diffX,
                                blockNode.y + barrierOff.diffY,
                                blockNode.z,
                            );
                        }
                    }
                    if (block.info['channelTag'] > 0) {
                        const placed = this.placements.get(id);
                        const cellsCopy = placed?.cells?.map(c => ({ row: c.row, col: c.col }));
                        this.registerChannelFromNode(blockNode, cellsCopy);
                        this.eraseById(id);
                    }
                    if (isBarrier) {
                        data['color'] = 99;
                        const placed = this.placements.get(id);
                        const cellsCopy = placed?.cells?.map(c => ({ row: c.row, col: c.col }));
                        this.registerBarrierFromNode(blockNode, cellsCopy);
                        this.eraseById(id);
                        if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayBarrier) === -1) {
                            GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayBarrier);
                        }
                    }
                }
            }
        }

        // 门块（放置→登记）
        for (const data of mapData['doorData']) {
            const blockPrefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                this.getDoorPrefabPath(data),
                cc.Prefab,
            )) as cc.Prefab;
            const blockNode = cc.instantiate(blockPrefab) as cc.Node;
            blockMap.addChild(blockNode);
            blockNode.setPosition((data['pos']['x'] / 100) * BLOCK_SIZE, (data['pos']['y'] / 100) * BLOCK_SIZE, 0);
            const block = blockNode.addComponent(GameBlock);
            block.copyDataFrom(data);
            if (block.info['narrowDoorState']) {
                block.narrow = await NarrowPlay.create(blockNode, block.info);
                if (block.narrow) this.narrowDoors.add(block.narrow);
            }
            this.addDoorBlock(blockNode);

            const id = blockNode.getComponent(GameBlock).id;
            let poly = blockNode.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = blockNode.addComponent(PolyCollider2DLite);
                poly.setFromConfig(blockNode.name as string, { syncUISize: true });
            }
            this.placeOrMovePolyWithSnap(blockNode, poly, 0, id);
            this.refreshDoor(blockNode);

            //
            if (data['fenceTag'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayFence) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayFence);
                }
            }
            if (data['iceLevel'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayICEDoor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayICEDoor);
                }
            }
            if (data['dirDoor'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayDirDoor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayDirDoor);
                }
            }
            if (data['lockNum'] > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayDoorLock) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayDoorLock);
                }
            }
            if ((data['c4Step'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayStepCount) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayStepCount);
                }
            }
            if (Number(data['lightState'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayLightState) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayLightState);
                }
            }
            if (Number(data['shiftColor'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayShiftColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayShiftColor);
                }
            }
            if (Number(data['swapColor'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlaySwapColor) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlaySwapColor);
                }
            }
            if (PlayerManager.getInstance().type !== GameType.Stage && Number(data['clockTime'] ?? 0) > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayClockTime) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayClockTime);
                }
            }
            if (data['doorCoors'] && data['doorCoors'].length > 0) {
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayDoorColors) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayDoorColors);
                }
            }
        }

        await this.refreshJumpDoorSequence();

        // ★ 木块（遮挡层，不写入 gridData，占用格只自己维护）
        if (mapData['woodData'] && mapData['woodData'].length > 0) {
            for (const data of mapData['woodData']) {
                const woodPrefab = (await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    `wood/${data['name']}`,
                    cc.Prefab,
                )) as cc.Prefab;
                const blockNode = cc.instantiate(woodPrefab) as cc.Node;
                blockMap.addChild(blockNode);

                blockNode.setPosition((data['pos']['x'] / 100) * BLOCK_SIZE, (data['pos']['y'] / 100) * BLOCK_SIZE, 0);

                const block = blockNode.addComponent(GameBlock);
                block.setId(data['id']);
                block.setPos({ x: data['pos']['x'], y: data['pos']['y'] });
                block.setWoodHp(data['woodHp'] || 0);

                this.addWoodBlock(blockNode);

                const id = blockNode.getComponent(GameBlock).id;
                let poly = blockNode.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                if (!poly) {
                    poly = blockNode.addComponent(PolyCollider2DLite);
                    poly.setFromConfig(blockNode.name as string, { syncUISize: false });
                }
                this.placeOrMovePolyWithSnap(blockNode, poly, 0, id);
                block.info['color'] = 99;
                const placed = this.placements.get(id);
                const cellsCopy = placed?.cells?.map(c => ({ row: c.row, col: c.col }));
                this.registerWoodFromNode(blockNode, cellsCopy);
                this.eraseById(id);
                //
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayWood) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayWood);
                }
            }
        }

        if (mapData['breadData'] && mapData['breadData'].length > 0) {
            for (const data of mapData['breadData']) {
                const breadPrefab = (await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    `bread/${data['name']}`,
                    cc.Prefab,
                )) as cc.Prefab;
                const blockNode = cc.instantiate(breadPrefab) as cc.Node;
                blockMap.addChild(blockNode);

                blockNode.setPosition((data['pos']['x'] / 100) * BLOCK_SIZE, (data['pos']['y'] / 100) * BLOCK_SIZE, 0);
                SpriteAtlasManager.getInstance().blockData.set(breadPrefab.name, breadPrefab);

                const block = blockNode.addComponent(GameBlock);
                block.setId(data['id']);
                block.setPos({ x: data['pos']['x'], y: data['pos']['y'] });
                block.setBreadHp(data['breadHp'] || 0);

                this.addBreadBlock(blockNode);

                const id = blockNode.getComponent(GameBlock).id;
                let poly = blockNode.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                if (!poly) {
                    poly = blockNode.addComponent(PolyCollider2DLite);
                    poly.setFromConfig(blockNode.name as string, { syncUISize: false });
                }
                this.placeOrMovePolyWithSnap(blockNode, poly, 0, id);
                block.info['color'] = 99;
                //const placed = this.placements.get(id);
                //const cellsCopy = placed?.cells?.map(c => ({ row: c.row, col: c.col }));
                //this.registerBreadFromNode(blockNode, cellsCopy);
                //this.eraseById(id);
                //
                if (GameManager.getInstance().gamePlayArr.indexOf(GamePlayType.PlayBread) === -1) {
                    GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayBread);
                }
            }
        }

        if (this.narrowDoors.size) {
            GameManager.getInstance().gamePlayArr.push(GamePlayType.PlayNarrowDoor);
        }
        GameManager.getInstance().gamePlayArr.sort((a: number, b: number) => {
            const wa = GAMEPLAY_SORT_WEIGHT[a] ?? 9999;
            const wb = GAMEPLAY_SORT_WEIGHT[b] ?? 9999;
            // 先按权重；权重相同则按枚举值，保证稳定且可预测
            return wb - wa || b - a;
        });

        // 按实际使用区域适配 750x1334
        this.fitMapToDesignByUsedArea(this.realWidth, this.realHeight);

        await this.buildFloorTiles();
        this.sortAllBlocks();
        this.refreshDoorMechanicFlags();
        this.rebuildUnionLinkIndex();

        // ★ 生成合并连接装饰
        await this.buildMergeJoints();
        await this.buildUnionJoints();
    }

    /** 在所有合并块之间生成“连接装饰”（示意图那种牙齿） */
    public async buildMergeJoints() {
        if (!this.map || !this.mapData) return;

        // 先清掉旧的
        for (const n of this.mergeJointNodes) {
            if (n && n.isValid) {
                n.removeFromParent();
                n.destroy();
            }
        }
        // 清空所有块的粘合标记（只影响 box）
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!/^box/i.test(n.name)) continue;
            const b = n.getComponent(GameBlock);
            if (b) b.resetNianheMark();
        }

        this.mergeJointNodes.length = 0;

        // 1) 收集 merge 组：mergeId > 0
        const mergeGroups = new Map<number, cc.Node[]>();
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const mid = b.info['mergeId'] ?? 0;
            if (mid <= 0) continue;

            let arr = mergeGroups.get(mid);
            if (!arr) {
                arr = [];
                mergeGroups.set(mid, arr);
            }
            arr.push(n);
        }
        if (!mergeGroups.size) return;
        // 连接装饰 prefab
        const mergeJointPrefab = await this._loadJointPrefabByName('nianhe');
        const unionJointPrefab = await this._loadJointPrefabByName('union');
        if (!mergeJointPrefab && !unionJointPrefab) return;

        const cell = BLOCK_SIZE;
        const cols = this.mapData['cols'];
        const rows = this.mapData['rows'];
        const left = -(cols * cell) / 2;
        const top = (rows * cell) / 2;

        const key = (r: number, c: number) => `${r},${c}`;

        // 2) 对每一组计算相邻格子 → 生成装饰
        const groupedEntries = [...Array.from(mergeGroups.values()).map(nodes => ({ nodes, isUnion: false }))];
        for (const group of groupedEntries) {
            const jointPrefab = group.isUnion
                ? unionJointPrefab || mergeJointPrefab
                : mergeJointPrefab || unionJointPrefab;
            if (!jointPrefab) continue;
            const jointBaseIsHorizontal = this._detectJointBaseIsHorizontal(jointPrefab);
            const nodes = group.nodes;
            // cellOwner: 每个“格子”归属到具体 node
            const cellOwner = new Map<string, { node: cc.Node; id: number }>();

            for (const node of nodes) {
                if (!node || !node.isValid) continue;
                const b = node.getComponent(GameBlock);
                if (!b) continue;
                const id = b.id;

                const placement = this.placements.get(id);
                const cells = placement?.cells ?? this.getOccupiedCellsForId(id);

                for (const c of cells) {
                    cellOwner.set(key(c.row, c.col), { node, id });
                }
            }

            if (cellOwner.size === 0) continue;

            // ★ 为了稳定输出，按 row/col 排序遍历 key，避免 Map 插入顺序导致偶发差异
            const keysSorted = Array.from(cellOwner.keys()).sort((a, b) => {
                const [ar, ac] = a.split(',').map(Number);
                const [br, bc] = b.split(',').map(Number);
                return ar === br ? ac - bc : ar - br;
            });

            // 遍历每个格子，只看“右边”“下边”，天然避免重复
            for (const kk of keysSorted) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                const owner = cellOwner.get(kk)!;
                const [rs, cs] = kk.split(',');
                const r = Number(rs);
                const c = Number(cs);

                // —— 左右相邻： (r,c) & (r,c+1)
                const right = cellOwner.get(key(r, c + 1));
                // ★ 修复：不能用 id 大小做去重（会随机漏），只要相邻且不是同一个 node 就生成
                if (right && right.node !== owner.node) {
                    // 两格之间的竖向分割线：x = left + (c+1)*cell
                    const sx = left + (c + 1) * cell;
                    const sy = top - (r + 0.5) * cell;

                    // 让“更靠上层”的块来挂装饰（zIndex 更大）
                    const seamOwner = (right.node.zIndex ?? 0) > (owner.node.zIndex ?? 0) ? right.node : owner.node;

                    // 左右相邻的缝是“竖向”。若 prefab 默认横向，则需要旋转 90
                    const angle = jointBaseIsHorizontal ? 90 : 0;
                    const seam = cc.v2(sx, sy);
                    this._markNianheOnBlock(owner.node, seam, angle);
                    this._markNianheOnBlock(right.node, seam, angle);

                    this._spawnMergeJoint({
                        prefab: jointPrefab,
                        owner: seamOwner,
                        sx,
                        sy,
                        angle,
                        blockA: owner.node,
                        blockB: right.node,
                    });
                }

                // —— 上下相邻： (r,c) & (r+1,c)
                const down = cellOwner.get(key(r + 1, c));
                if (down && down.node !== owner.node) {
                    // 两格之间的横向分割线：y = top - (r+1)*cell
                    const sx = left + (c + 0.5) * cell;
                    const sy = top - (r + 1) * cell;

                    const seamOwner = (down.node.zIndex ?? 0) > (owner.node.zIndex ?? 0) ? down.node : owner.node;

                    // 上下相邻的缝是“横向”。若 prefab 默认横向，则 angle=0，否则 90
                    const angle = jointBaseIsHorizontal ? 0 : 90;
                    const seam = cc.v2(sx, sy);
                    this._markNianheOnBlock(owner.node, seam, angle);
                    this._markNianheOnBlock(down.node, seam, angle);

                    this._spawnMergeJoint({
                        prefab: jointPrefab,
                        owner: seamOwner,
                        sx,
                        sy,
                        angle,
                        blockA: owner.node,
                        blockB: down.node,
                    });
                }
            }
        }
    }

    public async buildUnionJoints() {
        if (!this.map || !this.mapData) return;

        // 先清掉旧的
        for (const n of this.unionJointNodes) {
            if (n && n.isValid) {
                n.removeFromParent();
                n.destroy();
            }
        }
        this.unionJointNodes.length = 0;
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!/^box/i.test(n.name)) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            b.resetUnionMark();
        }

        this.rebuildUnionLinkIndex();
        await this.buildUnionJointsForLinkIds(Array.from(this.unionLinkMap.keys()));
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private _spawnUnionJointSegmentsForLink(
        blockA: cc.Node,
        blockB: cc.Node,
        unionCount: number,
        left: number,
        top: number,
        cell: number,
        jointPrefab: cc.Prefab,
        jointBaseIsHorizontal: boolean,
    ) {
        const b1 = blockA.getComponent(GameBlock);
        const b2 = blockB.getComponent(GameBlock);
        if (!b1 || !b2) return;

        const cellOwner = new Map<string, { node: cc.Node; id: number }>();
        const fill = (node: cc.Node, blockId: number) => {
            const placement = this.placements.get(blockId);
            const cells = placement?.cells ?? this.getOccupiedCellsForId(blockId);
            for (const c of cells) {
                cellOwner.set(`${c.row},${c.col}`, { node, id: blockId });
            }
        };

        fill(blockA, b1.id);
        fill(blockB, b2.id);
        if (cellOwner.size === 0) return;

        this._spawnUnionJointSegments(cellOwner, left, top, cell, jointPrefab, jointBaseIsHorizontal, unionCount);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private _spawnUnionJointSegments(
        cellOwner: Map<string, { node: cc.Node; id: number }>,
        left: number,
        top: number,
        cell: number,
        jointPrefab: cc.Prefab,
        jointBaseIsHorizontal: boolean,
        unionCount = 0,
    ) {
        const key = (r: number, c: number) => `${r},${c}`;
        const keysSorted = Array.from(cellOwner.keys()).sort((a, b) => {
            const [ar, ac] = a.split(',').map(Number);
            const [br, bc] = b.split(',').map(Number);
            return ar === br ? ac - bc : ar - br;
        });

        const vertical = new Map<string, { col: number; blockA: cc.Node; blockB: cc.Node; rows: number[] }>();
        const horizontal = new Map<string, { row: number; blockA: cc.Node; blockB: cc.Node; cols: number[] }>();

        const getPair = (a: { node: cc.Node; id: number }, b: { node: cc.Node; id: number }) => {
            if (a.id <= b.id) return { a, b, pairKey: `${a.id}|${b.id}` };
            return { a: b, b: a, pairKey: `${b.id}|${a.id}` };
        };

        for (const kk of keysSorted) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const owner = cellOwner.get(kk)!;
            const [rs, cs] = kk.split(',');
            const r = Number(rs);
            const c = Number(cs);

            const right = cellOwner.get(key(r, c + 1));
            if (right && right.node !== owner.node) {
                const pair = getPair(owner, right);
                const seamKey = `V|${c + 1}|${pair.pairKey}`;
                let item = vertical.get(seamKey);
                if (!item) {
                    item = { col: c + 1, blockA: pair.a.node, blockB: pair.b.node, rows: [] };
                    vertical.set(seamKey, item);
                }
                item.rows.push(r);
            }

            const down = cellOwner.get(key(r + 1, c));
            if (down && down.node !== owner.node) {
                const pair = getPair(owner, down);
                const seamKey = `H|${r + 1}|${pair.pairKey}`;
                let item = horizontal.get(seamKey);
                if (!item) {
                    item = { row: r + 1, blockA: pair.a.node, blockB: pair.b.node, cols: [] };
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

        // eslint-disable-next-line @typescript-eslint/max-params
        const spawn = (blockA: cc.Node, blockB: cc.Node, sx: number, sy: number, angle: number) => {
            const seamOwner = (blockB.zIndex ?? 0) > (blockA.zIndex ?? 0) ? blockB : blockA;
            const seam = cc.v2(sx, sy);
            this._markUnionOnBlock(blockA, seam, angle);
            this._markUnionOnBlock(blockB, seam, angle);
            this._spawnMergeJoint({
                prefab: jointPrefab,
                owner: seamOwner,
                sx,
                sy,
                angle,
                blockA,
                blockB,
                unionCount,
            });
        };

        vertical.forEach(item => {
            const angle = jointBaseIsHorizontal ? 90 : 0;
            for (const run of buildRuns(item.rows)) {
                const sx = left + item.col * cell;
                const sy = top - ((run.start + run.end + 1) * cell) / 2;
                spawn(item.blockA, item.blockB, sx, sy, angle);
            }
        });

        horizontal.forEach(item => {
            const angle = jointBaseIsHorizontal ? 0 : 90;
            for (const run of buildRuns(item.cols)) {
                const sx = left + ((run.start + run.end + 1) * cell) / 2;
                const sy = top - item.row * cell;
                spawn(item.blockA, item.blockB, sx, sy, angle);
            }
        });
    }

    private _markNianheOnBlock(blockNode: cc.Node, seamMapLocal: cc.Vec2, angle: number) {
        if (!blockNode || !blockNode.isValid) return;
        const gb = blockNode.getComponent(GameBlock);
        if (!gb) return;

        gb.addNianheMark(1);

        const wp = this.map.convertToWorldSpaceAR(seamMapLocal);
        const lp2 = blockNode.convertToNodeSpaceAR(wp);
        gb.addNianheSeamLocal(cc.v3(lp2.x, lp2.y, 0), angle);
    }

    private _markUnionOnBlock(blockNode: cc.Node, seamMapLocal: cc.Vec2, angle: number) {
        if (!blockNode || !blockNode.isValid) return;
        const gb = blockNode.getComponent(GameBlock);
        if (!gb) return;

        gb.addUnionMark(1);

        const wp = this.map.convertToWorldSpaceAR(seamMapLocal);
        const lp2 = blockNode.convertToNodeSpaceAR(wp);
        gb.addUnionSeamLocal(cc.v3(lp2.x, lp2.y, 0), angle);
    }

    /** 粘合装饰 prefab 的基础朝向缓存：true=横向(宽>=高)，false=纵向 */
    private _jointBaseIsHorizontal = new Map<string, boolean>();

    private async _loadJointPrefabByName(name: 'nianhe' | 'union'): Promise<cc.Prefab | null> {
        try {
            const prefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}Block/${name}`,
                cc.Prefab,
            )) as cc.Prefab;
            return prefab || null;
        } catch (e) {
            util.Log(`[BlockManager] load joint prefab failed: Block/${name}`, e);
            return null;
        }
    }

    private _detectJointBaseIsHorizontal(prefab: cc.Prefab): boolean {
        const key = (prefab as unknown as { _uuid?: string })._uuid || prefab.name || 'joint-default';
        const cached = this._jointBaseIsHorizontal.get(key);
        if (cached != null) return cached;

        // instantiate 一次读取尺寸（不挂场景也可）
        const tmp = cc.instantiate(prefab) as cc.Node;
        const w = tmp.width;
        const h = tmp.height;

        // 容错：若读取失败，默认按横向处理
        const isHorizontal = w > 0 && h > 0 ? w >= h : true;
        this._jointBaseIsHorizontal.set(key, isHorizontal);

        tmp.destroy();
        return isHorizontal;
    }

    private _spawnMergeJoint(data: {
        prefab: cc.Prefab;
        owner: cc.Node;
        sx: number;
        sy: number;
        angle: number;
        blockA: cc.Node;
        blockB: cc.Node;
        unionCount?: number;
    }) {
        if (!this.map) return;

        const count = 1;
        const cell = BLOCK_SIZE;
        const gap = cell / (count + 1);

        for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * gap;
            const isAlt = i % 2 === 0;

            let ox = 0;
            let oy = 0;
            if (data.angle === 0) {
                oy = offset;
            } else {
                ox = offset;
            }

            const color = isAlt ? 1 : 2;
            this._spawnOneJoint({
                prefab: data.prefab,
                owner: data.owner,
                sx: data.sx + ox,
                sy: data.sy + oy,
                angle: data.angle,
                color,
                unionCount: data.unionCount ?? 0,
            });
        }
    }

    private _spawnOneJoint(data: {
        prefab: cc.Prefab;
        owner: cc.Node;
        sx: number;
        sy: number;
        angle: number;
        color?: number;
        unionCount?: number;
    }) {
        const node = cc.instantiate(data.prefab) as cc.Node;
        const worldPos = this.map.convertToWorldSpaceAR(cc.v2(data.sx, data.sy));
        const localPos = data.owner.convertToNodeSpaceAR(worldPos);

        data.owner.addChild(node);
        node.setPosition(localPos.x, localPos.y, 0);
        node.angle = data.angle;
        node.zIndex = 9999;

        if ((data.unionCount ?? 0) > 0) {
            node.angle = -data.angle;
            node.getChildByName('num').angle = data.angle;
            node.getChildByName('num').getComponent(cc.Label).string = `${data.unionCount ?? 0}`;

            this.unionJointNodes.push(node);
        } else {
            this.mergeJointNodes.push(node);
        }
    }
    //排序所有块
    public sortAllBlocks(s = 1) {
        if (this.mapData.type === 0) {
            this.sortAllBlocks1();
        } else {
            this.sortAllBlocks2(s);
        }

        this.raiseBarrierBlocks();
        this.hideWoodBlock(-1);
        this.hideBreadBlock(-1);
    }

    private raiseBarrierBlocks() {
        let zIndex = 10000;
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid) continue;
            const b = block.getComponent(GameBlock);
            if (!b || Number(b.info['barrierState'] ?? 0) <= 0) continue;
            block.zIndex = zIndex++;
        }
    }

    hideWoodBlock(id: number) {
        //如果图块带有木块的id,则需要查找是否木块还存在，如果存在，则不显示图块，否则显示
        for (const block of this.mapBlocks) {
            if (block.name.indexOf('box') > -1 || block.name.indexOf('pass') > -1) {
                const blockComp = block.getComponent(GameBlock);
                const woodID = blockComp.info['woodID'] ?? 0;
                if (Number(blockComp.info['flowerLockID']) > 0) {
                    block.active = false;
                    continue;
                }
                if (blockComp.info['breadID'] > 0) continue;

                let active = true;
                if (woodID > 0) {
                    const wood = this.getWoodByID(woodID);
                    if (wood) {
                        active = woodID === id;
                    }
                }

                block.active = active;
            }
        }
    }

    hideBreadBlock(id: number) {
        for (const block of this.mapBlocks) {
            if (block.name.indexOf('box') > -1 || block.name.indexOf('pass') > -1) {
                const blockComp = block.getComponent(GameBlock);
                const breadID = blockComp.info['breadID'] ?? 0;
                if (Number(blockComp.info['flowerLockID']) > 0) {
                    block.active = false;
                    continue;
                }
                if (blockComp.info['woodID'] > 0) continue;

                let active = true;
                if (breadID > 0) {
                    const bread = this.getBreadByID(breadID);
                    if (bread) {
                        active = breadID === id;
                    }
                    this.syncBreadCoveredBlock(block, blockComp.id, active);
                }

                block.active = active;
            }
        }
    }

    private syncBreadCoveredBlock(block: cc.Node, id: number, writeGrid: boolean) {
        if (!block || !block.isValid || !this.mapData || !this.map) return;

        let poly = block.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = block.addComponent(PolyCollider2DLite);
            poly.setFromConfig(block.name as string, { syncUISize: false });
        }

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const cell = BLOCK_SIZE;

        let polyMap = poly.toMapLocal(this.map, cell, 0);
        const span = this.polygonSpanInCells(polyMap, cell);
        this.snapBlockToGrid(block, span.spanW, span.spanH);
        polyMap = poly.toMapLocal(this.map, cell, 0);
        const cells = this.polygonOccupiedCells(polyMap, rows, cols, cell);

        const prev = this.placements.get(id);
        if (prev) {
            for (const { row, col } of prev.cells) {
                if (this.mapData['gridData'][row][col] === id) {
                    this.mapData['gridData'][row][col] = EMPTY;
                }
            }
        }

        if (writeGrid) {
            for (const { row, col } of cells) {
                this.mapData['gridData'][row][col] = id;
            }
        }

        this.placements.set(id, {
            boxKey: `poly:${poly.uuid}`,
            rot: 0,
            anchorRow: -1,
            anchorCol: -1,
            cells,
        });
    }

    moveBreadBlock(id: number, diffX: number, diffY: number) {
        if (!id) return;
        const bread = this.getBreadByID(id);
        for (const block of this.mapBlocks) {
            if (block.name.indexOf('box') > -1 || block.name.indexOf('pass') > -1) {
                const blockComp = block.getComponent(GameBlock);
                const breadID = blockComp.info['breadID'] ?? 0;

                if (breadID === id) {
                    block.x += diffX;
                    block.y += diffY;
                    block.active = !bread;
                    this.syncBreadCoveredBlock(block, blockComp.id, !bread);
                }
            }
        }
    }

    public sortAllBlocks2(s: number) {
        const passBlock: cc.Node[] = [];
        const boxBlock: cc.Node[] = [];
        const outerWall: cc.Node[] = [];
        const topWall: cc.Node[] = [];
        const blockMap = this.map.getChildByName('map');
        let minY = Infinity;
        for (const child of blockMap.children) {
            if (child.name.indexOf('wall1002') > -1 || child.name.startsWith('door')) {
                if (minY > child.position.y) {
                    minY = child.position.y;
                }
            }
        }
        //根据Y轴排序
        for (const child of blockMap.children) {
            if (child.name.indexOf('pass') > -1) {
                passBlock.push(child);
            } else if (child.name.indexOf('wall17') > -1) {
                child.scale = 0.98;
                boxBlock.push(child);
            } else {
                boxBlock.push(child);
                if (child.name.startsWith('box')) {
                    child.scale = s;
                }
            }
        }

        passBlock.sort((a, b) => {
            const aPos = a.getPosition();
            const bPos = b.getPosition();
            return bPos.y - aPos.y;
        });

        passBlock.sort(this.sortBlock);
        boxBlock.sort(this.sortBlock);
        topWall.sort(this.sortBlock);
        outerWall.sort(this.sortBlock);
        //
        let zIndex = 0;
        for (const block of passBlock) {
            block.zIndex = zIndex++;
        }

        for (const wall of topWall) {
            wall.zIndex = zIndex++;
        }

        for (const block of boxBlock) {
            block.zIndex = zIndex++;
        }

        for (const wall of outerWall) {
            wall.zIndex = zIndex++;
        }
    }

    public sortAllBlocks1() {
        const passBlock: cc.Node[] = [];
        const boxBlock: cc.Node[] = [];
        const outerWall: cc.Node[] = [];
        const topWall: cc.Node[] = [];
        const blockMap = this.map.getChildByName('map');
        let maxY = -Infinity;
        let minY = Infinity;
        let minWallX = Infinity;
        let maxWallX = -Infinity;
        for (const child of blockMap.children) {
            if (child.name.indexOf('wall1002') > -1) {
                minWallX = Math.min(minWallX, child.x);
                maxWallX = Math.max(maxWallX, child.x);
            }
            if (child.name.indexOf('wall1002') > -1 || child.name.startsWith('door')) {
                if (maxY < child.position.y) {
                    maxY = child.position.y;
                }

                if (minY > child.position.y) {
                    minY = child.position.y;
                }
            }
        }
        maxY -= BLOCK_SIZE / 2;
        //根据Y轴排序
        for (const child of blockMap.children) {
            if (child.name.indexOf('pass') > -1) {
                passBlock.push(child);
            } else if (child.name.indexOf('wall17') > -1) {
                child.scale = 0.98;
                boxBlock.push(child);
            } else if (child.name.indexOf('wall1002') > -1 || child.name.startsWith('door')) {
                // Top side corners must cover protruding block rims, unlike the back wall.
                const sideCorner = child.name.indexOf('wall1002') > -1 && maxWallX > minWallX &&
                    (child.x === minWallX || child.x === maxWallX);
                if (child.position.y >= maxY && !sideCorner) {
                    topWall.push(child);
                } else {
                    outerWall.push(child);
                }
            } else {
                boxBlock.push(child);
            }
        }

        passBlock.sort(this.sortBlock);
        boxBlock.sort(this.sortBlock);
        topWall.sort(this.sortBlock);
        outerWall.sort(this.sortBlock);
        //
        let zIndex = 0;
        for (const pass of passBlock) {
            pass.zIndex = zIndex++;
        }

        for (const wall of topWall) {
            wall.zIndex = zIndex++;
        }

        for (const block of boxBlock) {
            block.zIndex = zIndex++;
        }

        for (const wall of outerWall) {
            wall.zIndex = zIndex++;
        }
    }

    sortBlock(a: cc.Node, b: cc.Node) {
        let aPosX = a.getPosition().x;
        let bPosX = b.getPosition().x;
        let aPosY = a.getPosition().y;
        let bPosY = b.getPosition().y;
        if (SHAPE_POS[a.name]) {
            aPosX += SHAPE_POS[a.name][0];
            aPosY += SHAPE_POS[a.name][1];
        }
        if (SHAPE_POS[b.name]) {
            bPosX += SHAPE_POS[b.name][0];
            bPosY += SHAPE_POS[b.name][1];
        }
        if (a.name.startsWith('wood')) {
            aPosY -= WOOD_OffSETS[a.name][1];
        }
        if (b.name.startsWith('wood')) {
            bPosY -= WOOD_OffSETS[b.name][1];
        }
        if (a.name.startsWith('bread')) {
            aPosY -= Bread_OffSETS[a.name][1];
        }
        if (b.name.startsWith('bread')) {
            bPosY -= Bread_OffSETS[b.name][1];
        }
        if (Flower_OffSETS[a.name]) {
            aPosY -= Flower_OffSETS[a.name][1];
        }
        if (Flower_OffSETS[b.name]) {
            bPosY -= Flower_OffSETS[b.name][1];
        }
        if (aPosY === bPosY) {
            return bPosX - aPosX;
        }
        return bPosY - aPosY;
    }

    /** ★ 真实地图大小：所有非 EMPTY 的格子外框，返回 map 本地坐标下的矩形 */
    public computeRealMapRectInMapLocal(): {
        center: cc.Vec3;
        size: cc.Size;
        minRow: number;
        maxRow: number;
        minCol: number;
        maxCol: number;
    } | null {
        if (!this.mapData) return null;

        const used = this.computeUsedBoundsFromGrid();
        const cell = BLOCK_SIZE;

        if (!used) {
            const w = this.mapData['cols'] * cell;
            const h = this.mapData['rows'] * cell;
            return {
                center: cc.v3(0, 0, 0),
                size: cc.size(w, h),
                minRow: 0,
                maxRow: this.mapData['rows'] - 1,
                minCol: 0,
                maxCol: this.mapData['cols'] - 1,
            };
        }

        const { minRow, maxRow, minCol, maxCol } = used;
        const spanRows = maxRow - minRow + 1;
        const spanCols = maxCol - minCol + 1;

        const width = spanCols * cell;
        const height = spanRows * cell;

        const mapW = this.mapData['cols'] * cell;
        const mapH = this.mapData['rows'] * cell;
        const mapLeft = -mapW / 2;
        const mapTop = mapH / 2;

        const cx = mapLeft + (minCol + maxCol + 1) * 0.5 * cell;
        const cy = mapTop - (minRow + maxRow + 1) * 0.5 * cell;

        return {
            center: cc.v3(cx, cy, 0),
            size: cc.size(width, height),
            minRow,
            maxRow,
            minCol,
            maxCol,
        };
    }

    public computeShadowCells(floors: Cell[] = this.computeInteriorCellsByWallsAndDoors()) {
        const rows = this.mapData['rows'];
        //const cols = this.mapData["cols"];
        const shadows: ShadowCell[] = [];
        for (const cell of floors) {
            const r = cell['row'];
            const c = cell['col'];
            // 上方
            if (r - 1 >= 0 && this.isBoundaryId(this.mapData['gridData'][r - 1][c])) {
                shadows.push({ row: r, col: c, type: 'top' });
            }

            // 下方
            if (r + 1 < rows && this.isBoundaryId(this.mapData['gridData'][r + 1][c])) {
                shadows.push({ row: r, col: c, type: 'bottom' });
            }
        }

        return shadows;
    }

    public mergeCols(cols: number[]): [number, number][] {
        if (!cols.length) return [];

        cols.sort((a, b) => a - b);

        const result: [number, number][] = [];
        let start = cols[0];
        let prev = cols[0];

        for (let i = 1; i < cols.length; i++) {
            const cur = cols[i];
            if (cur === prev + 1) {
                prev = cur;
            } else {
                result.push([start, prev]);
                start = cur;
                prev = cur;
            }
        }

        result.push([start, prev]);
        return result;
    }

    filterTopBottom(shadows: ShadowCell[], floors: Cell[] = []) {
        // 输出
        const result: ShadowCell[] = [];
        if (!shadows.length) return result;

        const seen = new Set<string>();
        const pushUnique = (item: ShadowCell) => {
            const k = `${item.type}:${item.row},${item.col}`;
            if (seen.has(k)) return;
            seen.add(k);
            result.push(item);
        };

        // Keep the legacy behavior when no floor partition is provided.
        if (!floors.length) {
            let minRow = 9999;
            let maxRow = -1;
            for (const data of shadows) {
                if (data.row > maxRow) {
                    maxRow = data.row;
                }
                if (data.row < minRow) {
                    minRow = data.row;
                }
            }

            for (const data of shadows) {
                if (data.row === maxRow || data.row === minRow) {
                    pushUnique(data);
                }
            }
            return result;
        }
        const key = (row: number, col: number) => `${row},${col}`;
        const components = this.splitIntoComponents(floors);
        const cellToComponent = new Map<string, number>();
        for (let i = 0; i < components.length; i++) {
            for (const cell of components[i]) {
                cellToComponent.set(key(cell.row, cell.col), i);
            }
        }
        const perComponent: ShadowCell[][] = components.map(() => []);
        for (const shadow of shadows) {
            const idx = cellToComponent.get(key(shadow.row, shadow.col));
            if (idx === undefined) continue;
            perComponent[idx].push(shadow);
        }
        for (const list of perComponent) {
            if (!list.length) continue;

            let minRow = 9999;
            let maxRow = -1;
            for (const data of list) {
                if (data.row > maxRow) {
                    maxRow = data.row;
                }
                if (data.row < minRow) {
                    minRow = data.row;
                }
            }

            for (const data of list) {
                if (data.row === maxRow || data.row === minRow) {
                    pushUnique(data);
                }
            }
        }

        return result;
    }

    public async buildFloorTiles() {
        const cells = this.computeInteriorCellsByWallsAndDoors();
        if (!cells.length) return;

        const floorPrefab = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/block`,
            cc.Prefab,
        )) as cc.Prefab;

        const cell = BLOCK_SIZE;
        const left = -(this.mapData['cols'] * cell) / 2;
        const top = (this.mapData['rows'] * cell) / 2;
        const blockParent = this.map.getChildByName('blockParent');
        for (const c of cells) {
            const node = cc.instantiate(floorPrefab) as cc.Node;
            blockParent.addChild(node);

            const x = left + (c['col'] + 0.5) * cell;
            const y = top - (c['row'] + 0.5) * cell;
            node.setPosition(x, y);
            node.zIndex = 99;
        }
    }

    /** 计算被墙和出口完全包围的“内部地板格子”列表 */
    public computeInteriorCellsByWallsAndDoors(): { row: number; col: number }[] {
        if (!this.mapData || !this.mapData['gridData']) return [];

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        if (rows <= 0 || cols <= 0) return [];

        const boundary: boolean[][] = [];
        for (let r = 0; r < rows; r++) {
            boundary[r] = [];
            for (let c = 0; c < cols; c++) {
                const id = this.mapData['gridData'][r][c];
                boundary[r][c] = this.isBoundaryId(id);
            }
        }

        const outside: boolean[][] = [];
        for (let r = 0; r < rows; r++) {
            outside[r] = [];
            for (let c = 0; c < cols; c++) {
                outside[r][c] = false;
            }
        }

        const q: Cell[] = [];
        const pushIfValid = (r: number, c: number) => {
            if (r < 0 || c < 0 || r >= rows || c >= cols) return;
            if (boundary[r][c]) return;
            if (outside[r][c]) return;
            outside[r][c] = true;
            q.push({ row: r, col: c });
        };

        for (let c = 0; c < cols; c++) {
            pushIfValid(0, c);
            pushIfValid(rows - 1, c);
        }
        for (let r = 0; r < rows; r++) {
            pushIfValid(r, 0);
            pushIfValid(r, cols - 1);
        }

        const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ];
        while (q.length > 0) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const cur = q.shift()!;
            for (const [dr, dc] of dirs) {
                const nr = cur.row + dr;
                const nc = cur.col + dc;
                if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
                if (boundary[nr][nc]) continue;
                if (outside[nr][nc]) continue;
                outside[nr][nc] = true;
                q.push({ row: nr, col: nc });
            }
        }

        const inside: Cell[] = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (boundary[r][c]) continue;
                if (outside[r][c]) continue;
                inside.push({ 'row': r, 'col': c });
            }
        }

        return inside;
    }

    /** 根据格子里的 id 找回对应节点（在 mapBlocks / doorBlocks 里扫一圈） */
    private getNodeById(id: number): cc.Node | null {
        if (id === EMPTY) return null;

        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if (b.id === id) return n;
        }
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if (b.id === id) return n;
        }
        return null;
    }

    private isWallId(id: number): boolean {
        const n = this.getNodeById(id);
        if (!n || !n.isValid) return false;
        const name = n.name || '';
        return name.indexOf('wall1001') >= 0;
    }

    private isBoundaryId(id: number): boolean {
        if (id === EMPTY) return false;
        if (this.isDoorId(id)) return true;
        if (this.isWallId(id)) return true;
        return false;
    }

    public getWoodByID(id: number): cc.Node | null {
        for (const wood of this.woodBlocks) {
            const b = wood.getComponent(GameBlock);
            if (b.info['id'] === id && wood.getComponent(GameBlock).info['woodHp'] > 0) {
                return wood;
            }
        }
        return null;
    }
    public getBreadByID(id: number): cc.Node | null {
        for (const bread of this.breadBlocks) {
            const b = bread.getComponent(GameBlock);
            if (b.info['id'] === id && bread.getComponent(GameBlock).info['breadHp'] > 0) {
                return bread;
            }
        }
        return null;
    }

    // ====== 木块维护 ======
    public addWoodBlock(node: cc.Node) {
        if (!node) return;
        this.woodBlocks.push(node);
        this.refreshWood(node);
    }
    public addBreadBlock(node: cc.Node) {
        if (!node) return;
        this.breadBlocks.push(node);
        this.refreshBread(node);
    }
    public removeWoodBlock(node: cc.Node) {
        const idx = this.woodBlocks.indexOf(node);
        if (idx !== -1) this.woodBlocks.splice(idx, 1);
        this.unregisterWood(node);
        if (node.parent) {
            node.removeFromParent();
        }
    }
    public removeBreadBlock(node: cc.Node) {
        const idx = this.breadBlocks.indexOf(node);
        if (idx !== -1) this.breadBlocks.splice(idx, 1);
        this.unregisterBread(node);
        if (node.parent) {
            node.removeFromParent();
        }
    }
    private calcWoodFromNode(node: cc.Node): { node: cc.Node; cells: Cell[] } | null {
        if (!this.map || !this.mapData) return null;

        const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
        const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
        this.snapBlockToGrid(node, spanW, spanH);

        let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = node.addComponent(PolyCollider2DLite);
            poly.setFromConfig(node.name as string, { syncUISize: true });
        }

        const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
        const cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        return { node, cells };
    }
    private calcBreadFromNode(node: cc.Node): { node: cc.Node; cells: Cell[] } | null {
        if (!this.map || !this.mapData) return null;

        const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
        const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
        this.snapBlockToGrid(node, spanW, spanH);

        let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = node.addComponent(PolyCollider2DLite);
            poly.setFromConfig(node.name as string, { syncUISize: true });
        }

        const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
        const cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        return { node, cells };
    }
    public refreshWood(node: cc.Node) {
        this.unregisterWood(node);
        const info = this.calcWoodFromNode(node);
        if (!info) return;
        this.woods.push(info);
    }
    public refreshBread(node: cc.Node) {
        this.unregisterBread(node);
        const info = this.calcBreadFromNode(node);
        if (!info) return;
        this.breads.push(info);
    }
    public unregisterWood(node: cc.Node) {
        this.woods = this.woods.filter(w => w.node !== node);
    }
    public unregisterBread(node: cc.Node) {
        this.breads = this.breads.filter(w => w.node !== node);
    }
    public isPointOnWood(worldPos: cc.Vec3): boolean {
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (const w of this.woods) {
            const node = w.node;
            if (!node || !node.isValid) continue;
            if (node.getComponent(GameBlock).info['woodHp'] <= 0) continue;

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }

            const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) {
                return true;
            }
        }

        return false;
    }
    public isPointOnBread(worldPos: cc.Vec3): boolean {
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (const w of this.breads) {
            const node = w.node;
            if (!node || !node.isValid) continue;
            if (node.getComponent(GameBlock).info['breadHp'] <= 0) continue;

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }

            const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) {
                return true;
            }
        }

        return false;
    }
    public fitMapToDesignByUsedArea(designW = 750, designH = 1334) {
        if (!this.map || !this.mapData) return;
        const offsetX = 0;
        const offsetY = -50;
        const used = this.computeUsedBoundsFromGrid();
        if (!used) {
            return;
        }

        const { minRow, maxRow, minCol, maxCol } = used;

        const usedCols = maxCol - minCol + 1;
        const usedRows = maxRow - minRow + 1;

        const contentW = usedCols * BLOCK_SIZE;
        const contentH = usedRows * BLOCK_SIZE;

        const availW = designW;
        const availH = designH;

        const scaleX = availW / contentW;
        const scaleY = availH / contentH;
        let scale = Math.min(scaleX, scaleY);
        if (!util.isAppPCGame()) {
            scale = Math.min(scale, 1);
        }

        this.map.setScale(scale);
        this.mapScale = scale;

        const mapW = this.mapData['cols'] * BLOCK_SIZE;
        const mapH = this.mapData['rows'] * BLOCK_SIZE;
        const mapLeft = -mapW / 2;
        const mapTop = mapH / 2;

        const centerXLocal = mapLeft + (minCol + maxCol + 1) * 0.5 * BLOCK_SIZE;
        const centerYLocal = mapTop - (minRow + maxRow + 1) * 0.5 * BLOCK_SIZE;

        const targetCenterX = offsetX;
        const targetCenterY = offsetY;

        const posX = targetCenterX - centerXLocal * scale;
        const posY = targetCenterY - centerYLocal * scale;

        this.map.setPosition(posX, posY);
    }

    private computeUsedBoundsFromGrid(): { minRow: number; maxRow: number; minCol: number; maxCol: number } | null {
        if (!this.mapData || !this.mapData['gridData']) return null;

        let minR = 999999,
            maxR = -1;
        let minC = 999999,
            maxC = -1;

        for (let r = 0; r < this.mapData['rows']; r++) {
            const row = this.mapData['gridData'][r];
            for (let c = 0; c < this.mapData['cols']; c++) {
                const v = row[c];
                if (v === EMPTY) continue;
                if (r < minR) minR = r;
                if (r > maxR) maxR = r;
                if (c < minC) minC = c;
                if (c > maxC) maxC = c;
            }
        }

        if (maxR < 0 || maxC < 0) {
            return null;
        }

        return { minRow: minR, maxRow: maxR, minCol: minC, maxCol: maxC };
    }

    public resizeMap(rows: number, cols: number) {
        this.mapData = new MapData();
        this.mapData.time = 100;
        this.mapData['rows'] = rows;
        this.mapData['cols'] = cols;
        this.mapData['gridData'] = makeGrid(rows, cols);

        this.mapBlocks = [];
        this.doorBlocks = [];
        this.wall1002Blocks = [];
        this.placements.clear();
        this.doors = [];
        this.narrowDoors.clear();
        this.channelCells.clear();
        this.woodCells.clear();
        this.barrierCells.clear();
        this.woodBlocks = [];
        this.woods = [];
        this.breadCells.clear();
        this.breadBlocks = [];
        this.breads = [];
        this.mergeJointNodes = [];
        this.unionBlockLinks.clear();
        this.unionJointNodes = [];
        this.unionLinkMap.clear();

        this._doorBatchDepth = 0;
        this._doorBatchDirty = false;
        this._levelHasFenceDoor = false;
        this._levelHasDirDoor = false;
        this._levelHasColorsDoor = false;
        this._levelHaBianckDoor = false;
        this.jumpDoorColors = [];
        this.jumpDoorAdvanceColors.clear();
        for (const node of this.jumpDoorVisualNodes) {
            if (node && node.isValid) node.destroy();
        }
        this.jumpDoorVisualNodes = [];

        this.lastFailType = 0;

        if (this.map) {
            this.map.getChildByName('blockParent').removeAllChildren();
            this.map.getChildByName('map').removeAllChildren();
            this.map.setContentSize(cols * BLOCK_SIZE, rows * BLOCK_SIZE);
        }
    }

    // ====== block/door 维护 ======
    public getDoorBlock(worldPos: cc.Vec3): cc.Node | null {
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (const block of this.doorBlocks) {
            if (!block || !block.isValid) continue;

            const nodePos = block.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));
            const w = block.width,
                h = block.height;
            if (!(nodePos.x >= -w / 2 && nodePos.x <= w / 2 && nodePos.y >= -h / 2 && nodePos.y <= h / 2)) continue;

            const poly = block.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (poly) {
                const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
                if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) return block;
                continue;
            }
            return block;
        }
        return null;
    }

    public addDoorBlock(block: cc.Node) {
        this.doorBlocks.push(block);
    }

    public removeDoorBlock(block: cc.Node) {
        const index = this.doorBlocks.indexOf(block);
        if (index !== -1) this.doorBlocks.splice(index, 1);
        const narrow = block.getComponent(GameBlock)?.narrow;
        if (narrow) this.narrowDoors.delete(narrow);
        this.unregisterDoor(block);
    }

    public markJumpDoorAdvanceAfterEliminate() {
        this.reportElimination();
        const jumpDoor = this.getJumpDoorInfo();
        if (!jumpDoor || jumpDoor.doorIDs.length <= 1) return;
        for (const item of jumpDoor.colors) {
            this.jumpDoorAdvanceColors.add(item.color);
        }
    }

    public addBlock(block: cc.Node) {
        let poly = block.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = block.addComponent(PolyCollider2DLite);
            poly.setFromConfig(block.name as string, { syncUISize: true });
        }
        this.mapBlocks.push(block);
        const b = block.getComponent(GameBlock);
        if (b) this.syncUnionLinksForBlockId(b.id);
    }

    public toggleNarrowDoors() {
        this.narrowDoors.forEach(door => door.toggle());
    }

    public reportElimination() {
        // 群消道具会逐块上报，门批处理只执行一次。
        this.toggleNarrowDoors();
        DataManager.getInstance()?.getModel<GameData>(ModelName.GameData)?.netEliminate();
    }

    public removeBlock(block: cc.Node, isElimination = false) {
        const index = this.mapBlocks.indexOf(block);
        if (index !== -1) {
            if (isElimination) this.reportElimination();
            let clockTime = 0;
            const blockComp = block && block.isValid ? block.getComponent(GameBlock) : null;
            if (PlayerManager.getInstance().type !== GameType.Stage && block && block.isValid) {
                clockTime = Number(blockComp?.info['clockTime'] ?? 0);
                if (clockTime > 0) {
                    const worldPos = block.convertToWorldSpaceAR(cc.v2(0, 0));
                    GameManager.getInstance().gameCreate.addClockTime(clockTime, worldPos);
                }
                if (blockComp) {
                    this.clearTfColorPairOnRemove(blockComp);
                    this.removeUnionLinksForBlockId(blockComp.id);
                    blockComp.setUnionLinks([]);
                }
            }
            this.mapBlocks.splice(index, 1);
            const jumpDoor = this.getJumpDoorInfo();
            if (jumpDoor && jumpDoor.doorIDs.length > 1) {
                for (const item of jumpDoor.colors) {
                    this.jumpDoorAdvanceColors.add(item.color);
                }
                quietLog('[JumpDoor][remove-pending]', {
                    removedColor: blockComp?.info['color'],
                    pendingColors: Array.from(this.jumpDoorAdvanceColors),
                    current: jumpDoor.colors.map(item => ({ color: item.color, doorID: item.doorID, dir: item.dir })),
                });
            }
            if (clockTime > 0) {
                this.addBombTimeAll(clockTime);
            }
        }
    }

    private isBoxNode(node: cc.Node): boolean {
        const name = node?.name || '';
        const isDoor = name.indexOf('door') >= 0;
        const isWall = name.indexOf('wall') >= 0;
        return !isDoor && !isWall;
    }

    /** Get all blocks in the same bound group; active unionLinks have higher priority than mergeId. */
    public getMergeGroup(node: cc.Node): cc.Node[] {
        if (!node || !node.isValid) return [];
        const b = node.getComponent(GameBlock);
        if (!b) return [node];

        const mergeId = b.info['mergeId'] || 0;
        const unionGroup = this.getUnionConnectedGroup(node);
        const useUnion = unionGroup.length > 1;
        if (!useUnion && !mergeId) return [node];
        if (useUnion) return unionGroup;

        const group: cc.Node[] = [];
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            if (!this.isBoxNode(n)) continue;
            const bb = n.getComponent(GameBlock);
            if (!bb) continue;

            if ((bb.info['mergeId'] || 0) === mergeId) {
                group.push(n);
            }
        }
        if (group.length === 0) group.push(node);
        return group;
    }

    /** ★ 每“消除一块图块”时调用：所有木块 HP -1，减到 0 则销毁 */
    public hitWoodsOnEliminate() {
        if (!this.woodBlocks || this.woodBlocks.length === 0) return;

        for (const node of this.woodBlocks) {
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b) continue;

            let hp = b.info['woodHp'] || 0;
            if (hp <= 0) continue;

            hp -= 1;
            b.changeWoodHp(hp);
            if (hp <= 0) {
                this.eraseWoodById(node);

                BlockManager.getInstance().hideWoodBlock(b.info['id']);
            }
        }
    }

    public getBread(worldPos: cc.Vec3): cc.Node | null {
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (const w of this.breads) {
            const node = w.node;
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b || b.isRemove) continue;

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }

            const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) {
                return node;
            }
        }

        return null;
    }

    public hitBreadsOnEliminate() {
        if (!this.breadBlocks || this.breadBlocks.length === 0) return;

        for (const node of this.breadBlocks) {
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b) continue;

            let hp = b.info['breadHp'] || 0;
            if (hp <= 0) continue;

            hp -= 1;
            b.changeBreadHp(hp);
            if (hp <= 0) {
                this.eraseById(b.info['id']);

                BlockManager.getInstance().hideBreadBlock(b.info['id']);
            }
        }
    }

    public getWood(worldPos: cc.Vec3): cc.Node | null {
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (const w of this.woods) {
            const node = w.node;
            if (!node || !node.isValid) continue;

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }

            const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) {
                return node;
            }
        }

        return null;
    }

    public isRectInWood(block: cc.Node) {
        const scale = 0.8;
        const rect = new cc.Rect(
            block.x - block.width / 2,
            block.y - block.height / 2,
            block.width * scale,
            block.height * scale,
        );
        for (const w of this.woods) {
            const woodRect = new cc.Rect(
                w.node.x - w.node.width / 2,
                w.node.y - w.node.height / 2,
                w.node.width,
                w.node.height,
            );
            if (woodRect.intersects(rect)) {
                return true;
            }
        }
        return false;
    }
    public isRectInBread(block: cc.Node) {
        const scale = 0.8;
        const rect = new cc.Rect(
            block.x - block.width / 2,
            block.y - block.height / 2,
            block.width * scale,
            block.height * scale,
        );
        for (const w of this.breads) {
            const breadRect = new cc.Rect(
                w.node.x - w.node.width / 2,
                w.node.y - w.node.height / 2,
                w.node.width,
                w.node.height,
            );
            if (breadRect.intersects(rect)) {
                return true;
            }
        }
        return false;
    }
    public isRectInPass(block: cc.Node) {
        const scale = 0.8;
        const rect = new cc.Rect(
            block.x - block.width / 2,
            block.y - block.height / 2,
            block.width * scale,
            block.height * scale,
        );
        const passBlock: cc.Node[] = [];
        for (const block of this.mapBlocks) {
            if (block.getComponent(GameBlock).info['channelTag'] > 0) {
                passBlock.push(block);
            }
        }

        for (const w of passBlock) {
            const woodRect = new cc.Rect(w.x - w.width / 2, w.y - w.height / 2, w.width * scale, w.height * scale);
            if (woodRect.intersects(rect)) {
                return true;
            }
        }
        return false;
    }

    public getBlockByID(id: number): cc.Node | null {
        for (const block of this.mapBlocks) {
            if (id === block.getComponent(GameBlock).info['id']) {
                return block;
            }
        }

        return null;
    }

    public getBlock(worldPos: cc.Vec3): cc.Node | null {
        if (this.isPointOnWood(worldPos)) {
            return null;
        }
        if (this.isPointOnBread(worldPos)) {
            return null;
        }
        const mapLocal = this.map.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));

        for (let i = this.mapBlocks.length - 1; i >= 0; i--) {
            const block = this.mapBlocks[i];
            if (!block || !block.isValid) continue;
            const blockComp = block.getComponent(GameBlock);
            if (blockComp?.info['channelTag'] > 0) continue;
            if (Number(blockComp?.info['barrierState'] ?? 0) > 0) continue;
            if (blockComp.isSleep() || blockComp.isRemove) continue;

            const poly = block.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (poly) {
                const pts = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
                if (pointInPolygon({ x: mapLocal.x, y: mapLocal.y }, pts)) return block;
                continue;
            }

            const nodePos = block.convertToNodeSpaceAR(cc.v2(worldPos.x, worldPos.y));
            const w = block.width,
                h = block.height;
            if (nodePos.x >= -w / 2 && nodePos.x <= w / 2 && nodePos.y >= -h / 2 && nodePos.y <= h / 2) {
                return block;
            }
        }
        return null;
    }

    /** 把“外框中心”吸到网格中心；返回外框左上角的行列（block 是 map 的子节点） */
    public snapBlockToGrid(block: cc.Node, spanW = 1, spanH = 1): { row: number; col: number; inside: boolean } {
        const size = this.map.getContentSize();
        const W = size.width,
            H = size.height;
        const cell = BLOCK_SIZE;

        const cols = Math.round(W / cell);
        const rows = Math.round(H / cell);
        const left = -W / 2;
        const top = H / 2;

        const local = block.getPosition();
        const rawCol = (local.x - left) / cell;
        const rawRow = (top - local.y) / cell;

        let col = Math.round(rawCol - spanW / 2);
        let row = Math.round(rawRow - spanH / 2);

        col = Math.max(0, Math.min(cols - spanW, col));
        row = Math.max(0, Math.min(rows - spanH, row));

        const snappedLocal = cc.v3(left + (col + spanW / 2) * cell, top - (row + spanH / 2) * cell, 0);
        block.setPosition(snappedLocal);

        const inside = rawCol >= 0 && rawCol <= cols && rawRow >= 0 && rawRow <= rows;
        return { row, col, inside };
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private bboxCenterWorld(ltRow: number, ltCol: number, spanW: number, spanH: number) {
        const left = -(this.mapData['cols'] * BLOCK_SIZE) / 2;
        const top = (this.mapData['rows'] * BLOCK_SIZE) / 2;
        return cc.v3(left + (ltCol + spanW / 2) * BLOCK_SIZE, top - (ltRow + spanH / 2) * BLOCK_SIZE, 0);
    }

    public polygonSpanInCells(polygonMapLocal: Pt[], cell: number) {
        let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
        for (const p of polygonMapLocal) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        }
        const spanW = Math.max(1, Math.round((maxX - minX) / cell));
        const spanH = Math.max(1, Math.round((maxY - minY) / cell));
        return { spanW, spanH };
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    public polygonOccupiedCells(polygonMapLocal: Pt[], rows: number, cols: number, cell: number) {
        const W = cols * cell,
            H = rows * cell;
        const left = -W / 2,
            top = H / 2;

        let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
        for (const p of polygonMapLocal) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        }
        const c0 = Math.max(0, Math.floor((minX - left) / cell));
        const c1 = Math.min(cols - 1, Math.floor((maxX - left) / cell));
        const r0 = Math.max(0, Math.floor((top - maxY) / cell));
        const r1 = Math.min(rows - 1, Math.floor((top - minY) / cell));

        const cells: Cell[] = [];
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const x0 = left + c * cell,
                    x1 = x0 + cell;
                const y1 = top - r * cell,
                    y0 = y1 - cell;
                const clipped = clipToRect(polygonMapLocal, x0, y0, x1, y1);
                const area = polyArea(clipped);
                const cellArea = cell * cell;
                if (clipped.length >= 3 && area >= cellArea * OCCUPY_RATIO) {
                    cells.push({ row: r, col: c });
                }
            }
        }
        return cells;
    }

    private calcDoorFromNode(node: cc.Node): DoorInfo | null {
        if (this.doorBlocks.indexOf(node) === -1) return null;

        const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
        const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
        this.snapBlockToGrid(node, spanW, spanH);

        let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
        if (!poly) {
            poly = node.addComponent(PolyCollider2DLite);
            poly.setFromConfig(node.name as string, { syncUISize: true });
        }

        const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
        const cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        const block = node.getComponent(GameBlock);
        block.narrow?.bindCells(cells);
        return { node, cells, color: block.info['color'] };
    }

    public registerDoorFromNode(node: cc.Node) {
        if (this.doorBlocks.indexOf(node) === -1) return;
        const info = this.calcDoorFromNode(node);
        if (!info) return;
        this.doors = this.doors.filter(d => d.node !== node);
        this.doors.push(info);
    }

    public unregisterDoor(node: cc.Node) {
        this.doors = this.doors.filter(d => d.node !== node);
    }

    public refreshDoor(node: cc.Node) {
        if (this.doorBlocks.indexOf(node) === -1) return;
        this.unregisterDoor(node);
        this.registerDoorFromNode(node);
    }

    private channelKey(row: number, col: number) {
        return `${row},${col}`;
    }

    private registerWoodFromNode(node: cc.Node, cellsOverride?: Cell[]) {
        const blockComp = node.getComponent(GameBlock);

        this.woodCells.forEach((info, key) => {
            if (info.node === node) {
                this.woodCells.delete(key);
            }
        });

        let cells = cellsOverride;
        if (!cells || !cells.length) {
            const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
            const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
            this.snapBlockToGrid(node, spanW, spanH);

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }
            const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        }

        if (!cells) return;
        const color = blockComp.info['color'] ?? 0;
        for (const cell of cells) {
            this.woodCells.set(this.channelKey(cell.row, cell.col), { node, color });
        }
    }

    private registerChannelFromNode(node: cc.Node, cellsOverride?: Cell[]) {
        const blockComp = node.getComponent(GameBlock);

        this.channelCells.forEach((info, key) => {
            if (info.node === node) {
                this.channelCells.delete(key);
            }
        });

        let cells = cellsOverride;
        if (!cells || !cells.length) {
            const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
            const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
            this.snapBlockToGrid(node, spanW, spanH);

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }
            const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        }

        if (!cells) return;
        const color = blockComp.info['color'] ?? 0;
        for (const cell of cells) {
            this.channelCells.set(this.channelKey(cell.row, cell.col), { node, color });
        }
    }

    private getBlockColors(block?: cc.Node | null) {
        const info = block?.getComponent(GameBlock)?.info;
        const colors: number[] = [];
        if (info) {
            if (info['blackLevel'] > 0) {
                colors.push(99);
            } else {
                if (info.color && info.color > 0) colors.push(info.color);
                if (info.color2 && info.color2 > 0 && info.color2 !== info.color) colors.push(info.color2);
            }
        }
        return colors;
    }

    private canUseChannelCell(row: number, col: number, colors: number[]) {
        const info = this.channelCells.get(this.channelKey(row, col));
        if (!info) return true;
        if (!colors || colors.length === 0) return false;
        if (!info.color || info.color <= 0) return false;
        return colors.indexOf(info.color) !== -1;
    }

    private canOccupyChannelCells(cells: Cell[], colors: number[]) {
        if (!cells || !cells.length) return true;
        for (const cell of cells) {
            if (!this.canUseChannelCell(cell.row, cell.col, colors)) return false;
        }
        return true;
    }

    private canUseWoodCell(row: number, col: number, colors: number[]) {
        const info = this.woodCells.get(this.channelKey(row, col));
        if (!info) return true;
        if (!colors || colors.length === 0) return false;
        if (!info.color || info.color <= 0) return false;
        return colors.indexOf(info.color) !== -1;
    }

    private canOccupyWoodCells(cells: Cell[], colors: number[]) {
        if (!cells || !cells.length) return true;
        for (const cell of cells) {
            if (!this.canUseWoodCell(cell.row, cell.col, colors)) return false;
        }
        return true;
    }

    private canUseBreadCell(row: number, col: number, colors: number[]) {
        const info = this.breadCells.get(this.channelKey(row, col));
        if (!info) return true;
        if (!colors || colors.length === 0) return false;
        if (!info.color || info.color <= 0) return false;
        return colors.indexOf(info.color) !== -1;
    }

    private canOccupyBreadCells(cells: Cell[], colors: number[]) {
        if (!cells || !cells.length) return true;
        for (const cell of cells) {
            if (!this.canUseBreadCell(cell.row, cell.col, colors)) return false;
        }
        return true;
    }

    // ====== Barrier（挡板）========
    private registerBarrierFromNode(node: cc.Node, cellsOverride?: Cell[]) {
        const blockComp = node.getComponent(GameBlock);

        this.barrierCells.forEach((info, key) => {
            if (info.node === node) {
                this.barrierCells.delete(key);
            }
        });

        let cells = cellsOverride;
        if (!cells || !cells.length) {
            const spanW = Math.max(1, Math.round(node.width / BLOCK_SIZE));
            const spanH = Math.max(1, Math.round(node.height / BLOCK_SIZE));
            this.snapBlockToGrid(node, spanW, spanH);

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }
            const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            cells = this.polygonOccupiedCells(polyMap, this.mapData['rows'], this.mapData['cols'], BLOCK_SIZE);
        }

        if (!cells) return;
        const color = blockComp.info['color'] ?? 0;
        const state = blockComp.info['barrierState'] ?? 0;
        for (const cell of cells) {
            this.barrierCells.set(this.channelKey(cell.row, cell.col), { node, color, state });
        }
    }

    /** barrier 开（state=1）时：硬阻挡，图块不可穿过 */
    public isBarrierBlockingCell(row: number, col: number): boolean {
        const info = this.barrierCells.get(this.channelKey(row, col));
        return info?.state === 1;
    }

    private canUseBarrierCell(row: number, col: number, _colors: number[]) {
        const info = this.barrierCells.get(this.channelKey(row, col));
        if (!info) return true;
        if (info.state !== 1) return true; // 关闭(2)不阻挡
        return false; // 开(1)即阻挡，如同图块
    }

    /** barrier 开/关均不可占据格子 */
    private canOccupyBarrierCells(cells: Cell[], allowedState?: number) {
        if (!cells || !cells.length) return true;
        for (const cell of cells) {
            const info = this.barrierCells.get(this.channelKey(cell.row, cell.col));
            if (info && info.state !== allowedState) {
                return false;
            }
        }
        return true;
    }

    /** 每次消除后：所有 barrierState > 0 的挡板 1↔2 切换，并刷新 barrierCells */
    public toggleBarrierStates() {
        if (GameManager.getInstance().state !== GameState.Start) return;

        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const state = Number(b.info['barrierState'] ?? 0);
            if (state <= 0) continue;

            const newState = state === 1 ? 2 : 1;
            b.setBarrierState(newState);
        }

        // 刷新 barrierCells 中的状态
        this.barrierCells.forEach((info, key) => {
            const node = info.node;
            if (!node || !node.isValid) {
                this.barrierCells.delete(key);
                return;
            }
            const b = node.getComponent(GameBlock);
            if (!b) {
                this.barrierCells.delete(key);
                return;
            }
            info.state = b.info['barrierState'] ?? 0;
        });
    }

    private resetBlockToLastPlacement(block: cc.Node, id: number) {
        const old = this.placements.get(id);
        if (!old || !old.cells || !old.cells.length) return;
        let minR = Infinity,
            minC = Infinity,
            maxR = -Infinity,
            maxC = -Infinity;
        for (const ccCell of old.cells) {
            if (ccCell.row < minR) minR = ccCell.row;
            if (ccCell.col < minC) minC = ccCell.col;
            if (ccCell.row > maxR) maxR = ccCell.row;
            if (ccCell.col > maxC) maxC = ccCell.col;
        }
        const spanW = maxC - minC + 1;
        const spanH = maxR - minR + 1;
        const local = this.bboxCenterWorld(minR, minC, spanW, spanH);
        block.setPosition(local);
    }

    /** 过门规则简化版：贴边或 4 邻接均可视为消除（结合路径检测） */
    public maybeEliminate(block: cc.Node, id: number, overrideCells?: { row: number; col: number }[]) {
        const blk = block.getComponent(GameBlock);
        if (Number(blk?.info['flowerLockID']) > 0) {
            return { removed: false, reason: 'FLOWER_LOCKED' };
        }
        const lightState = Number(blk?.info['lightState'] ?? 0);
        if (blk && this.hasUnionLinks(block)) {
            return { removed: false, reason: 'UNION_COUNT_LOCKED' };
        }

        if (lightState === 2) {
            return { removed: false, reason: 'LIGHT_STATE_BLOCKED' };
        }

        const blockColor = Number(blk?.info['color'] ?? 0);
        const blockTag = Number(blk?.info['starTag'] ?? 0);

        const placed = this.placements.get(id);
        const useCells = overrideCells ?? placed?.cells;
        if (!useCells || !useCells.length) {
            return { removed: false, reason: 'NO_CELLS' };
        }

        const key = (r: number, c: number) => `${r},${c}`;

        for (const door of this.doors) {
            if (this.doorBlocks.indexOf(door.node) === -1) continue;

            const dComp = door.node.getComponent(GameBlock);
            if (!dComp) continue;
            const doorTag = Number(dComp.info['starTag'] ?? 0);
            const doorIce = Number(dComp.info['iceLevel'] ?? 0);
            const doorDir = Number(dComp.info['dirDoor'] ?? 0);
            // ✅ 用门节点实时颜色，不用 DoorInfo.color 快照

            const doorColor = this.getDoorEliminateColor(door.node);
            if (!colorEqual(blockColor, doorColor)) continue;
            // ✅ 星星块：必须进星星门；普通块：同色即可（星星门/普通门都行）
            if (blockTag > 0 && doorTag <= 0) continue;

            if (doorIce > 0 || doorDir !== 0) continue;
            if (dComp.isFence()) continue;

            if (dComp.narrow && !dComp.narrow.fits(useCells, blk.info['dir'], true)) continue;
            const dCells = dComp.narrow ? dComp.narrow.passage(door.cells) : door.cells;
            if (!dCells || !dCells.length) continue;

            const doorSet = new Set<string>(dCells.map(c => key(c.row, c.col)));

            // 覆盖或贴边
            for (const c of useCells) {
                if (doorSet.has(key(c.row, c.col))) {
                    return { removed: true, door };
                }
            }
            for (const bc of useCells) {
                for (const dc of dCells) {
                    const dist = Math.abs(bc.row - dc.row) + Math.abs(bc.col - dc.col);
                    if (dist === 1) {
                        return { removed: true, door };
                    }
                }
            }
        }

        return { removed: false, reason: 'NO_FOUND' };
    }

    public maybeEliminatePro(block: cc.Node, id: number, overrideCells?: { row: number; col: number }[]) {
        const blk = block.getComponent(GameBlock);
        if (Number(blk?.info['flowerLockID']) > 0) {
            return { removed: false, reason: 'FLOWER_LOCKED' };
        }
        if (blk && this.hasUnionLinks(block)) {
            return { removed: false, reason: 'UNION_COUNT_LOCKED' };
        }

        const blockColor = Number(blk?.info['color'] ?? 0);
        const blockTag = Number(blk?.info['starTag'] ?? 0);
        const blockGod = blk.info['godTag'];
        const lightState = blk.info['lightState'];
        if (lightState === 2) {
            return { removed: false, reason: 'LIGHT_STATE_BLOCKED' };
        }

        const placed = this.placements.get(id);
        const useCells = overrideCells ?? placed?.cells;
        if (!useCells || !useCells.length) {
            return { removed: false, reason: 'NO_CELLS' };
        }

        const key = (r: number, c: number) => `${r},${c}`;

        const allDoors = [];
        for (const door of this.doors) {
            if (this.doorBlocks.indexOf(door.node) === -1) continue;

            const dComp = door.node.getComponent(GameBlock);
            if (!dComp) continue;
            const doorTag = Number(dComp.info['starTag'] ?? 0);
            const doorIce = Number(dComp.info['iceLevel'] ?? 0);
            const doorDir = Number(dComp.info['dirDoor'] ?? 0);
            const lockNum = dComp.info['lockNum'];
            // ✅ 用门节点实时颜色，不用 DoorInfo.color 快照

            const doorColor = this.getDoorEliminateColor(door.node);
            if (blockGod <= 0) {
                if (!colorEqual(blockColor, doorColor)) continue;
                // ✅ 星星块：必须进星星门；普通块：同色即可（星星门/普通门都行）
                if (blockTag > 0 && doorTag <= 0) continue;
            }
            if (lockNum > 0) continue;
            if (doorIce > 0 || doorDir !== 0) continue;
            if (dComp.isFence()) continue;

            if (dComp.narrow && !dComp.narrow.fits(useCells, blk.info['dir'], true)) continue;
            const dCells = dComp.narrow ? dComp.narrow.passage(door.cells) : door.cells;
            if (!dCells || !dCells.length) continue;

            const doorSet = new Set<string>(dCells.map(c => key(c.row, c.col)));

            // 覆盖或贴边
            for (const c of useCells) {
                if (doorSet.has(key(c.row, c.col))) {
                    allDoors.push(door);
                }
            }
            for (const bc of useCells) {
                for (const dc of dCells) {
                    const dist = Math.abs(bc.row - dc.row) + Math.abs(bc.col - dc.col);
                    if (dist === 1) {
                        allDoors.push(door);
                    }
                }
            }
        }

        if (allDoors.length > 0) {
            return { removed: true, doors: allDoors };
        }

        return { removed: false, reason: 'NO_FOUND' };
    }

    /**
     * 按直线方向在“格子空间”里做一次虚拟滑动：
     * moveDir：1=上, 2=下, 3=左, 4=右
     */
    public simulateSlideToDoor(data: {
        block: cc.Node;
        id: number;
        moveDir: number;
        overrideCells?: Cell[];
        targetDoor?: DoorInfo;
    }): { ok: boolean; door?: DoorInfo; reason?: string; usedDir?: number } {
        if (!this.mapData) {
            return { ok: false, reason: 'NO_MAPDATA' };
        }

        const blk = data.block.getComponent(GameBlock);
        if (!blk) {
            return { ok: false, reason: 'NO_GAMEBLOCK' };
        }
        if (Number(blk.info['flowerLockID']) > 0) {
            return { ok: false, reason: 'FLOWER_LOCKED' };
        }

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];

        const blockColor = blk.info['color'];
        const blockTag = blk.info['starTag'];
        const godTag = blk.info['godTag'];
        const blockColors = this.getBlockColors(data.block);
        const dirVal = blk.info['dir'] ?? 0;

        const placed = this.placements.get(data.id);
        const baseCells: Cell[] =
            data.overrideCells && data.overrideCells.length
                ? data.overrideCells
                : placed?.cells && placed.cells.length
                  ? placed.cells
                  : this.getOccupiedCellsForId(data.id);

        if (!baseCells || !baseCells.length) {
            return { ok: false, reason: 'NO_CELLS' };
        }

        const rowSet = new Set<number>();
        const colSet = new Set<number>();
        for (const c of baseCells) {
            rowSet.add(c.row);
            colSet.add(c.col);
        }
        let horizSpan = rowSet.size;
        let vertSpan = colSet.size;
        const names = ['box23', 'box24', 'box25', 'box26'];
        if (names.indexOf(data.block.name) !== -1) {
            horizSpan = 2;
            vertSpan = 2;
        }

        const dirToDelta = (d: number) => {
            switch (d) {
                case 1:
                    return { dr: -1, dc: 0 };
                case 2:
                    return { dr: 1, dc: 0 };
                case 3:
                    return { dr: 0, dc: -1 };
                case 4:
                    return { dr: 0, dc: 1 };
                default:
                    return { dr: 0, dc: 0 };
            }
        };

        const allowDir = (d: number): boolean => {
            if (d === 0) return false;
            if (dirVal === 1) return d === 3 || d === 4;
            if (dirVal === 2) return d === 1 || d === 2;
            return true;
        };

        const allDirs = [1, 2, 3, 4];
        const candidateDirs: number[] = [];

        if (allowDir(data.moveDir)) {
            candidateDirs.push(data.moveDir);
        }

        for (const d of allDirs) {
            if (!allowDir(d)) continue;
            if (candidateDirs.indexOf(d) >= 0) continue;
            candidateDirs.push(d);
        }

        if (!candidateDirs.length) {
            return { ok: false, reason: 'NO_VALID_DIR' };
        }

        const keyCell = (r: number, c: number) => `${r},${c}`;

        const cellToDoor = new Map<string, DoorInfo>();

        const feedDoor = (door: DoorInfo) => {
            const dComp = door.node.getComponent(GameBlock);
            if (!dComp) return;

            const doorColor = this.getDoorEliminateColor(door.node);
            const doorTag = Number(dComp.info['starTag'] ?? 0);
            const doorIce = Number(dComp.info['iceLevel'] ?? 0);
            const doorDir = Number(dComp.info['dirDoor'] ?? 0);
            const bianckTag = dComp.info['bianckTag'];

            if (godTag <= 0) {
                if (!colorEqual(blockColor, doorColor)) return;
                if (blockTag > 0 && doorTag <= 0) return;
            }

            if (doorIce > 0) return;
            if (doorDir !== 0) return;
            if (dComp.isFence()) return;

            if (dComp.narrow && !dComp.narrow.fits(baseCells, dirVal, true)) return;
            const dCells = dComp.narrow ? dComp.narrow.passage(door.cells) : door.cells;
            if (!dCells || !dCells.length) return;

            if (bianckTag > 0 && dComp.bianckState) {
                const newCells: Cell[] = [];

                if (1 === bianckTag) {
                    dCells.sort((a, b) => {
                        return a.row - b.row;
                    });
                } else if (2 === bianckTag) {
                    dCells.sort((a, b) => {
                        return b.row - a.row;
                    });
                } else if (3 === bianckTag) {
                    dCells.sort((a, b) => {
                        return a.col - b.col;
                    });
                } else if (4 === bianckTag) {
                    dCells.sort((a, b) => {
                        return b.col - a.col;
                    });
                }
                //
                newCells.push({ row: dCells[0].row, col: dCells[0].col });
                //quietLog("newCells:",newCells,bianckTag,dCells);
                for (const c of newCells) {
                    cellToDoor.set(keyCell(c.row, c.col), door);
                }
            } else {
                for (const c of dCells) {
                    cellToDoor.set(keyCell(c.row, c.col), door);
                }
            }
        };

        if (data.targetDoor) {
            if (this.doorBlocks.indexOf(data.targetDoor.node) !== -1) {
                feedDoor(data.targetDoor);
            }
        } else {
            for (const door of this.doors) {
                if (this.doorBlocks.indexOf(door.node) === -1) continue;
                feedDoor(door);
            }
        }

        if (!cellToDoor.size) {
            return { ok: false, reason: data.targetDoor ? 'NO_TARGET_DOOR_CANDIDATE' : 'NO_DOOR_CANDIDATE' };
        }
        // 每一行的门列边界（用于左右移动）
        // key=row, value={min,max} 表示这一行门占用的最小/最大 col
        const rowDoorColBounds = new Map<number, { min: number; max: number }>();

        // 每一列的门行边界（用于上下移动）
        // key=col, value={min,max} 表示这一列门占用的最小/最大 row
        const colDoorRowBounds = new Map<number, { min: number; max: number }>();

        for (const k of Array.from(cellToDoor.keys())) {
            const sp = k.split(',');
            const rr = Number(sp[0]);
            const cc = Number(sp[1]);

            // row -> col bounds
            const rb = rowDoorColBounds.get(rr);
            if (!rb) rowDoorColBounds.set(rr, { min: cc, max: cc });
            else {
                if (cc < rb.min) rb.min = cc;
                if (cc > rb.max) rb.max = cc;
            }

            // col -> row bounds
            const cb = colDoorRowBounds.get(cc);
            if (!cb) colDoorRowBounds.set(cc, { min: rr, max: rr });
            else {
                if (rr < cb.min) cb.min = rr;
                if (rr > cb.max) cb.max = rr;
            }
        }

        const maxStepBase = rows + cols;

        const simulateOneDir = (dir: number): { ok: boolean; door?: DoorInfo; reason?: string } => {
            const { dr, dc } = dirToDelta(dir);
            if (dr === 0 && dc === 0) {
                return { ok: false, reason: 'NO_DIR' };
            }

            let cells = baseCells.map(c => ({ row: c.row, col: c.col }));

            const requiredHit = dir === 1 || dir === 2 ? vertSpan : horizSpan;

            {
                let hitDoorAtStart: DoorInfo | undefined;
                const hitRows = new Set<number>();
                const hitCols = new Set<number>();

                for (const c of cells) {
                    const k = keyCell(c.row, c.col);
                    const dAt = cellToDoor.get(k);
                    if (dAt) {
                        hitDoorAtStart = hitDoorAtStart ?? dAt;
                        if (dir === 1 || dir === 2) {
                            hitCols.add(c.col);
                        } else {
                            hitRows.add(c.row);
                        }
                    }
                }

                const startHitCount = dir === 1 || dir === 2 ? hitCols.size : hitRows.size;

                if (hitDoorAtStart && startHitCount >= requiredHit) {
                    return { ok: true, door: hitDoorAtStart };
                }
            }

            const maxStep = Math.min(maxStepBase, 20);

            for (let step = 0; step < maxStep; step++) {
                const nextCells: Cell[] = [];
                let hitDoor: DoorInfo | undefined;

                const hitRows = new Set<number>();
                const hitCols = new Set<number>();

                for (const c of cells) {
                    const nr = c.row + dr;
                    const nc = c.col + dc;

                    if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) {
                        continue;
                    }

                    nextCells.push({ row: nr, col: nc });
                }

                if (!nextCells.length) {
                    return { ok: false, reason: 'OUT_OF_BOUND' };
                }

                for (const c of nextCells) {
                    const r = c.row;
                    const col = c.col;
                    const k = keyCell(r, col);

                    const doorAt = cellToDoor.get(k);
                    if (doorAt) {
                        hitDoor = hitDoor ?? doorAt;

                        if (dir === 1 || dir === 2) {
                            hitCols.add(col);
                        } else {
                            hitRows.add(r);
                        }
                        continue;
                    }

                    const v = this.mapData['gridData'][r][col];
                    if (v !== EMPTY && v !== data.id) {
                        // 需要判断：阻挡格子是否在“门的外侧”（门是单向吸入，门外侧不阻挡）
                        let ignoreBlocked = false;

                        if (dir === 3 || dir === 4) {
                            // 左右移动：按 row 看门的 col 边界
                            const b = rowDoorColBounds.get(r);
                            if (b) {
                                if (dir === 3 && col < b.min) ignoreBlocked = true; // 向左：在门左侧(更小 col) => 门外侧
                                if (dir === 4 && col > b.max) ignoreBlocked = true; // 向右：在门右侧(更大 col) => 门外侧
                            }
                        } else if (dir === 1 || dir === 2) {
                            // 上下移动：按 col 看门的 row 边界
                            const b = colDoorRowBounds.get(col);
                            if (b) {
                                if (dir === 1 && r < b.min) ignoreBlocked = true; // 向上：在门上侧(更小 row) => 门外侧
                                if (dir === 2 && r > b.max) ignoreBlocked = true; // 向下：在门下侧(更大 row) => 门外侧
                            }
                        }

                        if (ignoreBlocked) {
                            continue; // ★门外侧不阻挡
                        }

                        return { ok: false, reason: 'BLOCKED' };
                    }

                    if (godTag <= 0) {
                        if (!this.canUseChannelCell(r, col, blockColors)) {
                            return { ok: false, reason: 'CHANNEL_BLOCKED' };
                        }
                    }

                    if (!this.canUseWoodCell(r, col, blockColors)) {
                        return { ok: false, reason: 'WOOD_BLOCKED' };
                    }
                    if (!this.canUseBreadCell(r, col, blockColors)) {
                        return { ok: false, reason: 'Bread_BLOCKED' };
                    }
                    if (!this.canUseBarrierCell(r, col, blockColors)) {
                        return { ok: false, reason: 'BARRIER_BLOCKED' };
                    }
                }

                const count = dir === 1 || dir === 2 ? hitCols.size : hitRows.size;

                if (hitDoor && count >= requiredHit) {
                    return { ok: true, door: hitDoor };
                }

                cells = nextCells;
            }

            return { ok: false, reason: 'NO_DOOR_ALONG_DIR' };
        };

        let lastReason: string | undefined;
        for (const d of candidateDirs) {
            const r = simulateOneDir(d);
            if (r.ok) {
                const narrow = r.door?.node.getComponent(GameBlock)?.narrow;
                if (narrow && d !== narrow.direction) continue;
                return {
                    ok: true,
                    door: r.door,
                    usedDir: d,
                };
            }
            lastReason = r.reason || lastReason;
        }

        return { ok: false, reason: lastReason || 'NO_PATH_ANY_DIR' };
    }

    /** 当前还剩多少可消除块（名字以 box 开头的移动块） */
    public countMovableBoxes(): number {
        if (this.mapBlocks.filter(n => n && n.isValid && /^box/i.test(n.name)).length <= 0) {
            return 0;
        }

        let count = 0;
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid || !/^box/i.test(block.name)) {
                continue;
            }

            if (block.getComponent(GameBlock).info['color'] === 11) {
                continue;
            }

            count++;
        }

        return count;
    }

    /** 是否已经胜利（所有 box 都被消除） */
    public isCleared(): boolean {
        return this.countMovableBoxes() === 0;
    }

    private isDoorId(id: number): boolean {
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            if (b.id === id) return true;
        }
        return false;
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private isMovePathBlocked(
        oldCells: Cell[],
        newCells: Cell[],
        id: number,
        block: cc.Node,
        ignoreDoor = false,
        groupIds?: Set<number>,
    ): { ok: boolean; reason?: string } {
        if (!oldCells?.length || !newCells?.length) return { ok: true, reason: 'NO_CELLS' };

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];

        const getSpan = (cells: Cell[]) => {
            let minR = 9999,
                maxR = -1,
                minC = 9999,
                maxC = -1;
            for (const c of cells) {
                if (c.row < minR) minR = c.row;
                if (c.row > maxR) maxR = c.row;
                if (c.col < minC) minC = c.col;
                if (c.col > maxC) maxC = c.col;
            }
            return { minR, maxR, minC, maxC };
        };

        const oSpan = getSpan(oldCells);
        const nSpan = getSpan(newCells);

        const dr = nSpan.minR - oSpan.minR;
        const dc = nSpan.minC - oSpan.minC;

        if (dr === 0 && dc === 0) return { ok: false, reason: 'NO_MOVE' };

        let dirVal = 0;
        if (this.selectBlock && this.selectBlock.isValid) {
            const selComp = this.selectBlock.getComponent(GameBlock);
            dirVal = selComp?.info['dir'] ?? 0;
        } else {
            dirVal = block.getComponent(GameBlock)?.info['dir'] ?? 0;
        }

        if (dirVal === 1 && dr !== 0) return { ok: true, reason: 'INVALID_DIR' };
        if (dirVal === 2 && dc !== 0) return { ok: true, reason: 'INVALID_DIR2' };

        const blockColors = this.getBlockColors(block);
        const godTag = block.getComponent(GameBlock).info['godTag'];
        const cellBlocked = (r: number, c: number): boolean => {
            if (r < 0 || c < 0 || r >= rows || c >= cols) return true;

            const v = this.mapData['gridData'][r][c];

            if (v !== EMPTY && v !== id) {
                //const hitNode = this.getNodeById(v);
                //util.Log(groupIds);
                //util.Log("[cellBlocked OCC]", "at", r, c, "hitId", v, "hitName", hitNode?.name);
                if (groupIds && groupIds.has(v)) {
                    // pass
                } else if (ignoreDoor && this.isDoorId(v)) {
                    // pass
                } else {
                    return true;
                }
            }

            if (godTag <= 0) {
                if (!this.canUseChannelCell(r, c, blockColors)) return true;
            }

            if (!this.canUseWoodCell(r, c, blockColors)) return true;
            if (!this.canUseBreadCell(r, c, blockColors)) return true;
            if (!this.canUseBarrierCell(r, c, blockColors)) return true;

            return false;
        };

        const segmentClear = (base: Cell[], dRow: number, dCol: number): boolean => {
            if (dRow === 0 && dCol === 0) return true;

            const steps = Math.max(Math.abs(dRow), Math.abs(dCol));
            const stepR = dRow === 0 ? 0 : dRow > 0 ? 1 : -1;
            const stepC = dCol === 0 ? 0 : dCol > 0 ? 1 : -1;

            for (let k = 1; k <= steps; k++) {
                for (const c of base) {
                    const r = c.row + stepR * k;
                    const col = c.col + stepC * k;
                    if (cellBlocked(r, col)) return false;
                }
            }
            return true;
        };

        const bfsReachable = (): boolean => {
            const startR = oSpan.minR;
            const startC = oSpan.minC;
            const goalR = nSpan.minR;
            const goalC = nSpan.minC;
            const footprint = oldCells.map(c => ({ dr: c.row - startR, dc: c.col - startC }));

            const canPlaceAt = (ar: number, ac: number): boolean => {
                for (const off of footprint) {
                    const r = ar + off.dr;
                    const c = ac + off.dc;
                    if (cellBlocked(r, c)) {
                        return false;
                    }
                }
                return true;
            };

            if (!canPlaceAt(startR, startC)) {
                return false;
            }
            if (!canPlaceAt(goalR, goalC)) {
                return false;
            }

            const key = (r: number, c: number) => `${r},${c}`;
            const q: { r: number; c: number }[] = [];
            const seen = new Set<string>();

            const push = (r: number, c: number) => {
                const k = key(r, c);
                if (seen.has(k)) return;
                seen.add(k);
                q.push({ r, c });
            };

            const dirs =
                dirVal === 1
                    ? ([
                          [0, 1],
                          [0, -1],
                      ] as const)
                    : dirVal === 2
                      ? ([
                            [1, 0],
                            [-1, 0],
                        ] as const)
                      : ([
                            [1, 0],
                            [-1, 0],
                            [0, 1],
                            [0, -1],
                        ] as const);

            push(startR, startC);

            while (q.length) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                const cur = q.shift()!;
                if (cur.r === goalR && cur.c === goalC) return true;

                for (const [dr2, dc2] of dirs) {
                    const nr = cur.r + dr2;
                    const nc = cur.c + dc2;
                    if (!canPlaceAt(nr, nc)) continue;
                    push(nr, nc);
                }
            }
            return false;
        };

        if (dc === 0 || dr === 0) {
            if (segmentClear(oldCells, dr, dc)) return { ok: false, reason: 'CLEAR_LINE' };
            const reachable = bfsReachable();
            return { ok: !reachable, reason: reachable ? 'BFS_OK' : 'OBSTACLE2' };
        }

        {
            const reachable = bfsReachable();
            return { ok: !reachable, reason: reachable ? 'BFS_OK' : 'OBSTACLE3' };
        }
    }

    /** 拖动过程中校验当前位移是否被阻挡（支持合并组） */
    public canDragGroupToCurrentPos(
        blocks: cc.Node[],
        opt?: { allowBarrierState2?: boolean },
    ): { ok: boolean; reason?: string } {
        if (!blocks || blocks.length === 0) return { ok: true };

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];

        const groupIds = new Set<number>();
        for (const n of blocks) {
            const b = n && n.isValid ? n.getComponent(GameBlock) : null;
            if (!b) continue;
            groupIds.add(b.id);
        }

        for (const node of blocks) {
            if (!node || !node.isValid) continue;
            const blockComp = node.getComponent(GameBlock);
            if (!blockComp) continue;
            const id = blockComp.id;

            let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });
            }

            const polyMap = poly.toMapLocal(this.map, BLOCK_SIZE, 0);
            const cells = this.polygonOccupiedCells(polyMap, rows, cols, BLOCK_SIZE);
            if (!cells || cells.length === 0) {
                return { ok: false, reason: 'OUT_OF_BOUNDS' };
            }

            const collisions: { row: number; col: number; hit: number }[] = [];
            for (const { row, col } of cells) {
                const v = this.mapData['gridData'][row][col];
                if (v !== EMPTY && v !== id && !groupIds.has(v)) {
                    collisions.push({ row, col, hit: v });
                }
            }

            const oldPlace = this.placements.get(id);
            const oldCells = oldPlace?.cells ?? this.getOccupiedCellsForId(id);

            if (collisions.length > 0) {
                return { ok: false, reason: 'OCC' };
            }

            const blockColors = this.getBlockColors(node);
            const godTag = node.getComponent(GameBlock).info['godTag'];

            if (godTag <= 0) {
                if (!this.canOccupyChannelCells(cells, blockColors)) {
                    return { ok: false, reason: 'CHANNEL_COLOR_BLOCKED' };
                }
            }

            if (!this.canOccupyWoodCells(cells, blockColors)) {
                return { ok: false, reason: 'WOOD_COLOR_BLOCKED' };
            }
            if (!this.canOccupyBreadCells(cells, blockColors)) {
                return { ok: false, reason: 'Bread_COLOR_BLOCKED' };
            }
            if (!this.canOccupyBarrierCells(cells, opt?.allowBarrierState2 ? 2 : undefined)) {
                return { ok: false, reason: 'BARRIER_OCCUPIED' };
            }

            const pathBlocked =
                oldCells && oldCells.length
                    ? this.isMovePathBlocked(oldCells, cells, id, node, false, groupIds)
                    : { ok: false, reason: '' };

            if (pathBlocked.ok) {
                return { ok: false, reason: pathBlocked.reason };
            }
        }

        return { ok: true };
    }

    // ====== 放置/移动（多边形版） ======
    public placeOrMoveGroupWithSnap(
        blocks: cc.Node[],
        opt?: { skipPathBlocked?: boolean; allowBarrierState2?: boolean },
    ): {
        ok: boolean;
        reason?: string;
        results?: { node: cc.Node; id: number; ret: { ok: boolean; reason?: string } }[];
    } {
        if (!blocks || blocks.length === 0) return { ok: true, results: [] };

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const snaps: Snap[] = [];

        for (const node of blocks) {
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b) continue;

            const id = b.id;
            const oldPos = this._getWorldPos(node);
            const prev = this.placements.get(id);

            const placement = prev
                ? {
                      boxKey: prev.boxKey,
                      rot: prev.rot,
                      anchorRow: prev.anchorRow,
                      anchorCol: prev.anchorCol,
                      cells: prev.cells.map(c => ({ row: c.row, col: c.col })),
                  }
                : undefined;

            snaps.push({ node, id, oldPos, placement });
        }

        if (snaps.length === 0) return { ok: true, results: [] };

        // ✅ 同组 id 集合（关键：供路径检测忽略同组阻挡）
        const groupIds = new Set<number>(snaps.map(s => s.id));

        // 先把组内旧占用从 gridData 清掉，避免自碰撞
        for (const s of snaps) {
            const pl = s.placement;
            if (!pl) continue;
            for (const { row, col } of pl.cells) {
                if (row >= 0 && row < rows && col >= 0 && col < cols && this.mapData['gridData'][row][col] === s.id) {
                    this.mapData['gridData'][row][col] = EMPTY;
                }
            }
        }

        const revert = () => {
            // 清理组内痕迹
            for (let r = 0; r < rows; r++) {
                const rowArr = this.mapData['gridData'][r];
                for (let c = 0; c < cols; c++) {
                    if (groupIds.has(rowArr[c])) rowArr[c] = EMPTY;
                }
            }

            // 回滚位置 + placements + gridData
            for (const s of snaps) {
                this._setWorldPos(s.node, s.oldPos);

                const pl = s.placement;
                if (pl) {
                    this.placements.set(s.id, {
                        boxKey: pl.boxKey,
                        rot: pl.rot,
                        anchorRow: pl.anchorRow,
                        anchorCol: pl.anchorCol,
                        cells: pl.cells.map(c => ({ row: c.row, col: c.col })),
                    });

                    for (const { row, col } of pl.cells) {
                        if (row >= 0 && row < rows && col >= 0 && col < cols) {
                            this.mapData['gridData'][row][col] = s.id;
                        }
                    }
                } else {
                    this.placements.delete(s.id);
                }
            }
        };

        const results: {
            node: cc.Node;
            id: number;
            ret: {
                ok: boolean;
                reason?: string;
                cells?: Cell[];
                door?: { node: cc.Node; cells: Cell[] };
                eliminate?: boolean;
            };
        }[] = [];

        for (const s of snaps) {
            let poly = s.node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
            if (!poly) {
                poly = s.node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(s.node.name as string, { syncUISize: true });
            }

            // ✅ 关键：把 groupIds 透传进 placeOrMovePolyWithSnap
            const ret = this.placeOrMovePolyWithSnap(s.node, poly, 0, s.id, {
                skipPathBlocked: opt?.skipPathBlocked,
                groupIds,
                allowBarrierState2: opt?.allowBarrierState2,
            });

            if (!ret || !ret.ok) {
                revert();
                return { ok: false, reason: ret ? (ret as { reason?: string }).reason || 'FAIL' : 'FAIL' };
            }
            results.push({ node: s.node, id: s.id, ret });
        }

        return { ok: true, results };
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    public placeOrMovePolyWithSnap(
        block: cc.Node,
        poly: PolyCollider2DLite,
        rot: number,
        id: number,
        opt?: { skipPathBlocked?: boolean; groupIds?: Set<number>; allowBarrierState2?: boolean },
    ) {
        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const cell = BLOCK_SIZE;
        const blockColors = this.getBlockColors(block);
        const godTag = block.getComponent(GameBlock).info['godTag'];
        const groupIds = opt?.groupIds;

        // 1) 映射到 map 空间
        let polyMap = poly.toMapLocal(this.map, cell, rot);

        // 2) span + 吸附
        const span = this.polygonSpanInCells(polyMap, cell);
        this.snapBlockToGrid(block, span.spanW, span.spanH);

        // 3) 吸附后重新采样占用格
        polyMap = poly.toMapLocal(this.map, cell, rot);
        const cells = this.polygonOccupiedCells(polyMap, rows, cols, cell);

        const collisions: { row: number; col: number; hit: number }[] = [];
        for (const cell of cells) {
            const v = this.mapData['gridData'][cell.row][cell.col];
            if (v !== EMPTY && v !== id) {
                collisions.push({ row: cell.row, col: cell.col, hit: v });
            }
        }

        if (collisions.length > 0) {
            const oldPlace = this.placements.get(id);

            const elimProbe = this.maybeEliminate(block, id, cells);

            if (elimProbe && (elimProbe as unknown as { removed: boolean }).removed) {
                const doorInfo = (elimProbe as unknown as { door?: { node: cc.Node; cells: Cell[] } }).door;
                const doorKeySet = new Set((doorInfo?.cells ?? []).map(c => `${c.row},${c.col}`));
                const allCollisionOnDoor = collisions.every(c => doorKeySet.has(`${c.row},${c.col}`));

                let pathBlocked = false;
                if (oldPlace) {
                    // ✅ 关键：ignoreDoor=true 同时也要传 groupIds，避免同组新占用导致 BFS 判阻挡
                    const ret = this.isMovePathBlocked(oldPlace.cells, cells, id, block, true, groupIds);
                    pathBlocked = ret.ok;
                }

                if (allCollisionOnDoor && !pathBlocked) {
                    return {
                        ok: true,
                        reason: 'OCC_ELIM_ALLOW',
                        cells,
                        door: doorInfo,
                        eliminate: true,
                    };
                }
            }

            this.resetBlockToLastPlacement(block, id);

            return {
                ok: false,
                reason: 'OCC',
                collisions,
            };
        }

        if (godTag <= 0) {
            if (!this.canOccupyChannelCells(cells, blockColors)) {
                this.resetBlockToLastPlacement(block, id);
                return { ok: false, reason: 'CHANNEL_COLOR_BLOCKED' };
            }
        }

        if (!this.canOccupyWoodCells(cells, blockColors)) {
            this.resetBlockToLastPlacement(block, id);
            return { ok: false, reason: 'WOOD_COLOR_BLOCKED' };
        }
        if (!this.canOccupyBreadCells(cells, blockColors)) {
            this.resetBlockToLastPlacement(block, id);
            return { ok: false, reason: 'Bread_COLOR_BLOCKED' };
        }
        if (!this.canOccupyBarrierCells(cells)) {
            // 移动中已确认可以消除时，不写入 barrier 占用格，直接交给消除流程处理。
            if (opt?.allowBarrierState2 && this.canOccupyBarrierCells(cells, 2)) {
                const elimProbe = this.maybeEliminate(block, id, cells);
                if (elimProbe && elimProbe.removed) {
                    return {
                        ok: true,
                        reason: 'BARRIER_ELIM_ALLOW',
                        cells,
                        door: elimProbe.door,
                        eliminate: true,
                    };
                }
            }

            this.resetBlockToLastPlacement(block, id);
            return { ok: false, reason: 'BARRIER_OCCUPIED' };
        }

        const oldPlace = this.placements.get(id);
        if (oldPlace) {
            // ✅ 关键：把 groupIds 传入，BFS 不把同组成员当障碍
            const pathBlocked = this.isMovePathBlocked(oldPlace.cells, cells, id, block, false, groupIds);

            if (pathBlocked.ok && !opt?.skipPathBlocked) {
                this.resetBlockToLastPlacement(block, id);
                return { ok: false, reason: pathBlocked.reason };
            }
        }

        // 更新 gridData（清旧占用）
        const prev = this.placements.get(id);
        if (prev) {
            for (const { row, col } of prev.cells) {
                if (id === this.mapData['gridData'][row][col]) {
                    this.mapData['gridData'][row][col] = EMPTY;
                }
            }
        }

        // 写新占用
        for (const { row, col } of cells) {
            this.mapData['gridData'][row][col] = id;
        }

        this.placements.set(id, {
            boxKey: `poly:${poly.uuid}`,
            rot,
            anchorRow: -1,
            anchorCol: -1,
            cells,
        });

        const elimProbe2 = this.maybeEliminate(block, id, cells);
        if (elimProbe2 && (elimProbe2 as unknown as { removed: boolean }).removed) {
            return {
                ok: true,
                cells,
                eliminate: true,
                door: (elimProbe2 as unknown as { door?: { node: cc.Node; cells: Cell[] } }).door,
                reason: 'ELIM_AFTER_MOVE',
            };
        }

        return { ok: true, cells };
    }

    async copyBlock(node: cc.Node) {
        const prefab = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/box/${node.name}`,
            cc.Prefab,
        )) as cc.Prefab;
        const block = cc.instantiate(prefab);
        block.parent = node.parent;
        block.setPosition(node.position);
        block.addComponent(GameBlock).copyDataFrom(node.getComponent(GameBlock).info, false);
        return block;
    }

    private canReceiveRandomReward(block: GameBlock): boolean {
        if (block.isSleep()) return false;
        // 花盆下的方块仍在 mapBlocks 中，解锁动画结束后才会清除 flowerLockID。
        return !(Number(block.info['flowerLockID']) > 0 || Number(block.info['flowerLockColor']) > 0);
    }

    public removeRandomBlock() {
        const candidates = this.mapBlocks.filter(n => n && n.isValid && /^box/i.test(n.name));
        if (!candidates.length) {
            return null;
        }
        const noSpecialMechanismBlocks = [];
        const withSpecialMechanismBlocks = [];
        const multiBlocks = [];
        const singleBlocks = [];

        for (const block of candidates) {
            const gameBlock = block.getComponent(GameBlock);
            if (!this.canReceiveRandomReward(gameBlock)) continue;

            if (gameBlock.isSpecialBlock()) {
                if (block.name === 'box1') {
                    singleBlocks.push(block);
                } else {
                    multiBlocks.push(block);
                }
            } else {
                if (block.name === 'box1') {
                    withSpecialMechanismBlocks.push(block);
                } else {
                    noSpecialMechanismBlocks.push(block);
                }
            }
        }

        if (noSpecialMechanismBlocks.length > 0) {
            const pick = noSpecialMechanismBlocks[Math.floor(Math.random() * noSpecialMechanismBlocks.length)];
            return pick;
        }
        if (multiBlocks.length > 0) {
            const pick = multiBlocks[Math.floor(Math.random() * multiBlocks.length)];
            return pick;
        }
        if (withSpecialMechanismBlocks.length > 0) {
            const pick = withSpecialMechanismBlocks[Math.floor(Math.random() * withSpecialMechanismBlocks.length)];
            return pick;
        }
        if (singleBlocks.length > 0) {
            const pick = singleBlocks[Math.floor(Math.random() * singleBlocks.length)];
            return pick;
        }

        return null;
    }

    public changeGodBlock() {
        const candidates = this.mapBlocks.filter(n => n && n.isValid && /^box/i.test(n.name));
        if (!candidates.length) {
            return null;
        }
        const noSpecialMechanismBlocks = [];
        const multiBlocks = [];
        const singleBlocks = [];

        for (const block of candidates) {
            const gameBlock = block.getComponent(GameBlock);
            if (!this.canReceiveRandomReward(gameBlock)) continue;
            if (gameBlock.info['iceLevel'] > 0) continue;

            if (gameBlock.isSpecialBlock()) {
                if (block.name === 'box1') {
                    singleBlocks.push(block);
                } else {
                    multiBlocks.push(block);
                }
            } else {
                noSpecialMechanismBlocks.push(block);
            }
        }

        if (noSpecialMechanismBlocks.length > 0) {
            const pick = noSpecialMechanismBlocks[Math.floor(Math.random() * noSpecialMechanismBlocks.length)];
            return pick;
        }

        if (multiBlocks.length > 0) {
            const pick = multiBlocks[Math.floor(Math.random() * multiBlocks.length)];
            return pick;
        }
        if (singleBlocks.length > 0) {
            const pick = singleBlocks[Math.floor(Math.random() * singleBlocks.length)];
            return pick;
        }

        return null;
    }

    public getDoorBlockById(id: number) {
        for (const door of this.doorBlocks) {
            if (!door.isValid) continue;
            const d = door.getComponent(GameBlock);
            if (!d) continue;
            if (id === d.id) {
                return d;
            }
        }
        return null;
    }

    public getDoorIndexById(id: number) {
        for (let i = 0; i < this.mapData['doorIDs'].length; i++) {
            if (id === parseInt(this.mapData['doorIDs'][i], 10)) {
                return i;
            }
        }
        return -1;
    }

    // ====== ★ 门开闭：仅执行门变化，不直接判失败（判定在 tickDoorsAndCheckStuck 批处理末尾做） ======
    public decrementDoorDir(): boolean {
        if (!this._levelHasDirDoor) return false;
        // 允许再次触发 DoorStuck
        this.lastFailType = 0;

        let changed = false;

        const arr: number[] = [];
        const arr2: number[] = [];

        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b || !b.info['dirDoor']) continue;

            const curIndex = this.getDoorIndexById(b.id);
            if (curIndex < 0) continue;

            if (b.info['dirDoor'] === 1) arr.push(curIndex);
            else if (b.info['dirDoor'] === 2) arr2.push(curIndex);

            b.changeDirDoor(0);
            changed = true;
        }

        if (!changed) return false;
        for (const i of arr) {
            const nextIndex = (i + 1) % this.mapData['doorIDs'].length;
            const nextDoor = this.getDoorBlockById(parseInt(this.mapData['doorIDs'][nextIndex], 10));
            if (nextDoor) nextDoor.changeDirDoor(1);
        }

        for (const i of arr2) {
            const prevIndex = (i - 1 + this.mapData['doorIDs'].length) % this.mapData['doorIDs'].length;
            const prevDoor = this.getDoorBlockById(parseInt(this.mapData['doorIDs'][prevIndex], 10));
            if (prevDoor) prevDoor.changeDirDoor(2);
        }

        return true;
    }
    /** 状态出口 */
    public decrementBianck(): boolean {
        if (!this._levelHaBianckDoor) return false;

        let changed = false;
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            if ((b.info['bianckTag'] ?? 0) <= 0) continue;

            b.changeBianckState();
            changed = true;
        }
        return changed;
    }
    /** 围栏全体切换状态（开/关），影响门块。返回：本次是否真的发生切换 */
    public decrementFence(): boolean {
        if (!this._levelHasFenceDoor) return false;

        let changed = false;
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            // ✅ 只有 fenceTag>0 才是“开闭门”，否则普通门不要动
            if ((b.info['fenceTag'] ?? 0) <= 0) continue;

            b.changeFenceState();
            changed = true;
        }
        return changed;
    }
    /** 吸尘器/连消：按次数批量扣木块 HP（每次等价于一次“消除图块”） */
    public hitWoodsOnEliminateTimes(times: number) {
        if (!this.woodBlocks || this.woodBlocks.length === 0) return;
        if (!times || times <= 0) return;

        const toRemove: cc.Node[] = [];

        for (const node of this.woodBlocks) {
            if (!node || !node.isValid) continue;
            const b = node.getComponent(GameBlock);
            if (!b) continue;

            const cur = b.info['woodHp'] || 0;
            if (cur <= 0) continue;

            const next = Math.max(0, cur - times);
            b.changeWoodHp(next);

            if (next <= 0) {
                this.eraseWoodById(node);
                BlockManager.getInstance().hideWoodBlock(b.info['id']);
                toRemove.push(node);
            }
        }

        for (const n of toRemove) {
            this.removeWoodBlock(n);
        }
    }
    /** 吸尘器/连消：按次数批量扣所有冰层（地图块+门块） */
    public decrementIceLevelAllBy(times: number) {
        if (!times || times <= 0) return;

        const applyToIce = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;

                const cur = b.info['iceLevel'] ?? 0;
                const woodID = b.info['woodID'] ?? 0;
                const breadID = b.info['breadID'] ?? 0;
                if (this.getWoodByID(woodID)) continue;
                if (this.getBreadByID(breadID)) continue;
                if (cur > 0) b.changeIce(Math.max(0, cur - times));
            }
        };

        applyToIce(this.mapBlocks);
        applyToIce(this.doorBlocks);

        const applyToBlack = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;

                const cur = b.info['blackLevel'] ?? 0;
                const woodID = b.info['woodID'] ?? 0;
                const breadID = b.info['breadID'] ?? 0;
                if (this.getWoodByID(woodID)) continue;
                if (this.getBreadByID(breadID)) continue;
                if (cur > 0) b.changeBlack(Math.max(0, cur - times));
            }
        };

        applyToBlack(this.mapBlocks);
        applyToBlack(this.doorBlocks);
    }
    /** 冰层全体递减一次（不低于0），影响地图块与门块 */
    public decrementIceLevelAll() {
        const applyToIce = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                const cur = b.info['iceLevel'] ?? 0;
                const woodID = b.info['woodID'] ?? 0;
                const breadID = b.info['breadID'] ?? 0;
                if (this.getWoodByID(woodID)) continue;
                if (this.getBreadByID(breadID)) continue;
                if (cur > 0) b.changeIce(Math.max(0, cur - 1));
            }
        };
        applyToIce(this.mapBlocks);
        applyToIce(this.doorBlocks);

        const applyToBlack = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                const cur = b.info['blackLevel'] ?? 0;
                const woodID = b.info['woodID'] ?? 0;
                const breadID = b.info['breadID'] ?? 0;
                if (this.getWoodByID(woodID)) continue;
                if (this.getBreadByID(breadID)) continue;
                if (cur > 0) b.changeBlack(Math.max(0, cur - 1));
            }
        };
        applyToBlack(this.mapBlocks);
        applyToBlack(this.doorBlocks);
    }
    public refreshShiftColorBlocks() {
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const shiftColor = b.info['shiftColor'];
            if (shiftColor > 0) {
                const color = b.info['color'];
                b.setColor(shiftColor);
                b.setShiftColor(color);
            }
        }
    }

    public refreshTfColorBlocks() {
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            if (Number(b.info['tfColor'] ?? 0) > 0) b.tfColorOnce();
            if (Number(b.info['tfColor90'] ?? 0) > 0) b.tfColor90Once();
        }
    }

    /** 位置转换块失败检测：tfColor 交换后，若所有 tfColor 块的当前颜色均无对应出口 → 判负 */
    public tickBlockTFCheck(): boolean {
        if (GameManager.getInstance().state !== GameState.Start) return false;

        let hasTfBlock = false;
        const blockColors: number[] = [];
        for (const block of this.mapBlocks) {
            if (!block || !block.isValid) continue;
            const b = block.getComponent(GameBlock);
            if (!b) continue;

            if (Number(b.info['tfColor'] ?? 0) > 0 || Number(b.info['tfColor90'] ?? 0) > 0) {
                hasTfBlock = true;
            }

            const color = Number(b.info['color'] ?? 0);
            if (color > 0 && blockColors.indexOf(color) === -1) {
                blockColors.push(color);
            }
        }

        if (!hasTfBlock) return false;

        const doorColors: number[] = [];
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const d = n.getComponent(GameBlock);
            if (!d) continue;
            const doorColor = d.narrow?.color ?? Number(d.info['color'] ?? 0);
            if (doorColor > 0 && doorColors.indexOf(doorColor) === -1) {
                doorColors.push(doorColor);
            }
        }

        for (const color of blockColors) {
            if (doorColors.indexOf(color) !== -1) {
                return false;
            }
        }

        GameManager.getInstance().failType = FailType.TFColor;
        GameManager.getInstance().state = GameState.Over;
        EventManager.getInstance().emit(UIEventName.UIGame_showFail);
        return true;
    }

    private clearTfColorPairOnRemove(blockComp: GameBlock) {
        const removeColor = Number(blockComp.info['color'] ?? 0);
        const tfColor = Number(blockComp?.info['tfColor'] ?? 0);
        if (tfColor > 0) {
            for (const n of this.mapBlocks) {
                if (!n || !n.isValid || n === blockComp.node) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                if (Number(b.info['tfColor'] ?? 0) <= 0) continue;

                const color = Number(b.info['color'] ?? 0);
                const otherTfColor = Number(b.info['tfColor'] ?? 0);
                if (color === tfColor || otherTfColor === removeColor) {
                    b.changeTfColor(0);
                }
            }
        }

        const tfColor90 = Number(blockComp?.info['tfColor90'] ?? 0);
        if (tfColor90 > 0) {
            for (const n of this.mapBlocks) {
                if (!n || !n.isValid || n === blockComp.node) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                if (Number(b.info['tfColor90'] ?? 0) <= 0) continue;

                const color = Number(b.info['color'] ?? 0);
                const otherTfColor90 = Number(b.info['tfColor90'] ?? 0);
                if (color === tfColor90 || otherTfColor90 === removeColor) {
                    b.changeTfColor90(0);
                }
            }
        }
    }

    //
    public refreshSwapColorDoors() {
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;

            const swapColor = b.info['swapColor'];
            if (swapColor > 0) {
                const color = b.info['color'];
                b.setColor(swapColor);
                b.setSwapColor(color);
            }
        }
    }
    //
    public refreshColorDoorsAfterEliminate(color: number) {
        const curColors: number[] = [];
        for (const bloack of this.mapBlocks) {
            if (!bloack || !bloack.isValid) continue;
            const b = bloack.getComponent(GameBlock);
            if (!b) continue;
            if (b.info['starTag'] > 0) continue;
            if (b.info['channelTag'] > 0) continue;
            if (!bloack.name.startsWith('box')) continue;

            if (curColors.indexOf(b.info['color']) === -1) {
                curColors.push(b.info['color']);
            }

            if (b.info['color2'] > 0 && curColors.indexOf(b.info['color2']) === -1) {
                curColors.push(b.info['color2']);
            }
            if (b.info['shiftColor'] > 0 && curColors.indexOf(b.info['shiftColor']) === -1) {
                curColors.push(b.info['shiftColor']);
            }
            if (b.info['tfColor'] > 0 && curColors.indexOf(b.info['tfColor']) === -1) {
                curColors.push(b.info['tfColor']);
            }
            if (b.info['tfColor90'] > 0 && curColors.indexOf(b.info['tfColor90']) === -1) {
                curColors.push(b.info['tfColor90']);
            }
        }

        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                if (color !== b.info['color']) continue;

                const doorCoors = b.info['doorCoors'] ?? [];
                if (doorCoors.length > 0) b.changeDoorCoors(curColors);
            }
        };
        apply(this.doorBlocks);
    }
    /** 锁计数全体递减一次（不低于0），仅影响地图块 */
    public decrementLockAll() {
        for (const n of this.mapBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            const cur = b.info['lockNum'] ?? 0;
            if (cur > 0) b.changeLock(Math.max(0, cur - 1));
        }
        for (const n of this.doorBlocks) {
            if (!n || !n.isValid) continue;
            const b = n.getComponent(GameBlock);
            if (!b) continue;
            const cur = b.info['lockNum'] ?? 0;
            if (cur > 0) b.changeLock(Math.max(0, cur - 1));
        }
    }

    /** c4Step: each valid elimination reduces countdown by 1 for all active blocks */
    public decrementStepCountAll(times = 1): boolean {
        const step = Math.max(0, Math.floor(times));
        if (step <= 0) return false;

        const gm = GameManager.getInstance();
        if (gm.state !== GameState.Start) return true;

        let shouldFail = false;
        const apply = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b || !b.hasStepCount()) continue;

                const cur = b.info['c4Step'] ?? 0;
                if (!n.name.startsWith('box')) continue;
                if (this.getWoodByID(b.info['woodID'])) continue;
                if (this.getBreadByID(b.info['breadID'])) continue;

                const next = Math.max(0, cur - step);
                b.changeStepCount(next);
                if (next <= 0) {
                    shouldFail = true;
                }
            }
        };

        apply(this.mapBlocks);
        apply(this.doorBlocks);

        if (shouldFail && gm.state !== GameState.Over) {
            cc.tween(this.mapBlocks[0])
                .delay(0.5)
                .call(() => {
                    gm.restartCount++;
                    gm.state = GameState.Over;
                    gm.failType = FailType.StepCount;
                    SoundManager.Instance.PlaySound(SoundID.fail);
                    EventManager.getInstance().emit(UIEventName.UIGame_showFail);
                })
                .start();
            this.lastFailType = FailType.StepCount;
        }

        return shouldFail;
    }

    /** 联合图块计数：每次消除事件触发后，全体 unionCount 递减 */
    public decrementUnionCountAll(times = 1) {
        const step = Math.max(0, Math.floor(times));
        if (step <= 0) return;

        this.rebuildUnionLinkIndex();
        let changed = false;
        const beforeCounts = new Map<number, number>();
        this.unionLinkMap.forEach(link => {
            if (!this.isUnionLinkActive(link)) return;
            const aId = Math.max(0, Math.floor(link['a'] || 0));
            const bId = Math.max(0, Math.floor(link['b'] || 0));
            if (!beforeCounts.has(aId)) beforeCounts.set(aId, this.getActiveUnionLinkCountForBlockId(aId));
            if (!beforeCounts.has(bId)) beforeCounts.set(bId, this.getActiveUnionLinkCountForBlockId(bId));
            const cur = Math.max(0, Math.floor(link['count'] || 0));
            const next = Math.max(0, cur - step);
            if (next !== cur) {
                link['count'] = next;
                changed = true;
            }
        });
        if (changed) {
            const removedUnionBlockIds = new Set<number>();
            beforeCounts.forEach((beforeCount, blockId) => {
                if (beforeCount <= 0) return;
                if (this.getActiveUnionLinkCountForBlockId(blockId) <= 0) {
                    removedUnionBlockIds.add(blockId);
                }
            });
            if (removedUnionBlockIds.size > 0) {
                this.playUnionReduceFxByBlockIds(removedUnionBlockIds);
            }
            this.rebuildUnionLinkIndex();
            void this.buildUnionJoints();
        }
    }

    public decrementUnionCountByBlockId(blockId: number, times = 1) {
        const bid = Math.max(0, Math.floor(blockId || 0));
        const step = Math.max(0, Math.floor(times));
        if (bid <= 0 || step <= 0) return;

        this.rebuildUnionLinkIndex();
        let changed = false;
        const beforeCounts = new Map<number, number>();
        for (const link of this.getUnionLinksByBlockId(bid)) {
            const aId = Math.max(0, Math.floor(link['a'] || 0));
            const bId = Math.max(0, Math.floor(link['b'] || 0));
            if (!beforeCounts.has(aId)) beforeCounts.set(aId, this.getActiveUnionLinkCountForBlockId(aId));
            if (!beforeCounts.has(bId)) beforeCounts.set(bId, this.getActiveUnionLinkCountForBlockId(bId));
            const cur = Math.max(0, Math.floor(link['count'] || 0));
            const next = Math.max(0, cur - step);
            if (next !== cur) {
                link['count'] = next;
                changed = true;
            }
        }
        if (changed) {
            const removedUnionBlockIds = new Set<number>();
            beforeCounts.forEach((beforeCount, blockId) => {
                if (beforeCount <= 0) return;
                if (this.getActiveUnionLinkCountForBlockId(blockId) <= 0) {
                    removedUnionBlockIds.add(blockId);
                }
            });
            if (removedUnionBlockIds.size > 0) {
                this.playUnionReduceFxByBlockIds(removedUnionBlockIds);
            }
            this.rebuildUnionLinkIndex();
        }
    }

    public decrementUnionCountByNode(node: cc.Node, times = 1) {
        if (!node || !node.isValid) return;
        const b = node.getComponent(GameBlock);
        if (!b) return;
        this.decrementUnionCountByBlockId(b.id, times);
    }

    public removeUnionLinksForBlockId(blockId: number) {
        const bid = Math.max(0, Math.floor(blockId || 0));
        if (bid <= 0) return;
        if (!this.mapData || !this.mapData['unionLinks']) return;

        this.mapData['unionLinks'] = this.mapData['unionLinks'].filter(link => {
            if (!link) return false;
            return link['a'] !== bid && link['b'] !== bid;
        });
        this.rebuildUnionLinkIndex();
    }

    /**
     * 纠缠线递减（优先级版）
     */
    public decrementTangleAll(color?: number) {
        const all: GameBlock[] = [];

        const collect = (nodes: cc.Node[]) => {
            if (!nodes) return;
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                all.push(b);
            }
        };

        collect(this.mapBlocks);
        collect(this.doorBlocks);

        all.sort((a, b) => {
            const la = a.info['tangleLevel'] || 0;
            const lb = b.info['tangleLevel'] || 0;
            return lb - la;
        });

        for (const block of all) {
            if (block.cutTangleLine(color)) {
                break;
            }
        }
    }

    doorKind(door: { cells: { row: number; col: number }[] }): 'H' | 'V' {
        const rows = new Set(door.cells.map(c => c.row));
        return rows.size === 1 ? 'H' : 'V';
    }

    // ====== Rocket helpers ======
    public getOccupiedCellsForId(id: number): { row: number; col: number }[] {
        const out: { row: number; col: number }[] = [];
        for (let r = 0; r < this.mapData['rows']; r++) {
            for (let c = 0; c < this.mapData['cols']; c++) {
                if (this.mapData['gridData'][r][c] === id) out.push({ row: r, col: c });
            }
        }
        return out;
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    public worldPosOfCellsBBox(minR: number, minC: number, maxR: number, maxC: number) {
        const gdm = BlockManager.getInstance();
        const spanW = maxC - minC + 1;
        const spanH = maxR - minR + 1;
        const left = -(gdm.mapData['cols'] * BLOCK_SIZE) / 2;
        const top = (gdm.mapData['rows'] * BLOCK_SIZE) / 2;
        const local = cc.v3(left + (minC + spanW / 2) * BLOCK_SIZE, top - (minR + spanH / 2) * BLOCK_SIZE, 0);
        return local;
    }

    public splitIntoComponents(cells: { row: number; col: number }[]): { row: number; col: number }[][] {
        const key = (r: number, c: number) => `${r},${c}`;
        const S = new Set(cells.map(c => key(c.row, c.col)));
        const seen = new Set<string>();
        const out: { row: number; col: number }[][] = [];
        const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ];
        for (const c of cells) {
            const k = key(c.row, c.col);
            if (seen.has(k)) continue;
            const comp: { row: number; col: number }[] = [];
            const q: { row: number; col: number }[] = [c];
            seen.add(k);
            while (q.length) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                const cur = q.shift()!;
                comp.push(cur);
                for (const [dr, dc] of dirs) {
                    const nr = cur.row + dr,
                        nc = cur.col + dc,
                        nk = key(nr, nc);
                    if (S.has(nk) && !seen.has(nk)) {
                        seen.add(nk);
                        q.push({ row: nr, col: nc });
                    }
                }
            }
            out.push(comp);
        }
        return out;
    }

    /** Classify the current map by how many enclosed connected components it has. */
    public getClosedMapType(floors: Cell[] = this.computeInteriorCellsByWallsAndDoors()): ClosedMapTypeValue {
        if (!floors.length) return ClosedMapType.None;

        const count = this.splitIntoComponents(floors).filter(comp => comp.length > 0).length;
        if (count <= 0) return ClosedMapType.None;
        if (count === 1) return ClosedMapType.Single;
        if (count === 2) return ClosedMapType.Double;
        return ClosedMapType.Multi;
    }

    public matchShapeToPrefab(cells: { row: number; col: number }[]): string | null {
        if (!cells || !cells.length) return null;

        let minR = Infinity;
        let minC = Infinity;
        for (const c of cells) {
            if (c.row < minR) minR = c.row;
            if (c.col < minC) minC = c.col;
        }
        const norm: Offset[] = cells.map(c => [c.row - minR, c.col - minC]);

        norm.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

        const key = norm.map(([r, c]) => `${r},${c}`).join(';');

        const dict = this.shapeKeyDict();
        return dict.get(key) ?? null;
    }

    private _shapeKeyCache: Map<string, string> | null = null;
    private shapeKeyDict(): Map<string, string> {
        if (this._shapeKeyCache) return this._shapeKeyCache;

        const D = new Map<string, string>();

        const buildKey = (coords: Offset[]): string => {
            if (!coords || !coords.length) return '';

            let minR = Infinity;
            let minC = Infinity;
            for (const [r, c] of coords) {
                if (r < minR) minR = r;
                if (c < minC) minC = c;
            }
            const norm: Offset[] = coords.map(([r, c]) => [r - minR, c - minC]);

            norm.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

            return norm.map(([r, c]) => `${r},${c}`).join(';');
        };

        Object.keys(SHAPE_OFFSETS).forEach(name => {
            const offsets = SHAPE_OFFSETS[name];
            if (!offsets || !offsets.length) return;
            const key = buildKey(offsets);
            D.set(key, name);
        });

        this._shapeKeyCache = D;
        return D;
    }
    // ====== 删除 / 调试 ======
    public eraseById(id: number) {
        const prev = this.placements.get(id);
        if (prev) {
            for (const { row, col } of prev.cells) this.mapData['gridData'][row][col] = EMPTY;
            this.placements.delete(id);
        } else {
            for (let r = 0; r < this.mapData['rows']; r++)
                for (let c = 0; c < this.mapData['cols']; c++) {
                    if (this.mapData['gridData'][r][c] === id) this.mapData['gridData'][r][c] = EMPTY;
                }
        }
    }

    public eraseWoodById(node: cc.Node) {
        this.woodCells.forEach((info, key) => {
            if (info.node === node) {
                this.woodCells.delete(key);
            }
        });
    }

    public dumpGridTable(label = '') {
        util.Log(`[grid ${this.mapData.rows}x${this.mapData.cols}] ${label}`);
        const view = this.mapData['gridData'].map(row => row.map(v => (v === EMPTY ? '.' : v)));
        util.Table(view);
    }

    private isBarrierStuckPathObstacle(row: number, col: number, blockId: number): boolean {
        if (!this.mapData) return true;

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        if (row < 0 || col < 0 || row >= rows || col >= cols) return true;

        // 挡板不可移动，state=1/2 都视为路径阻碍。
        if (this.barrierCells.has(this.channelKey(row, col))) return true;

        const id = this.mapData['gridData'][row][col];
        if (id === EMPTY || id === blockId) return false;

        const node = this.getNodeById(id);
        if (!node || !node.isValid) return true;

        const block = node.getComponent(GameBlock);
        if (!block) return true;

        // 墙和门仍是固定结构；其他可移动图块不阻挡本次卡死探测。
        const name = node.name || '';
        if (name.indexOf('wall') >= 0 || name.indexOf('door') === 0) return true;

        return false;
    }

    public buildSingleDragWalkCache(block: cc.Node): {
        id: number;
        startAnchorR: number;
        startAnchorC: number;
        dirs: { dr: number; dc: number }[];
        reachable: Set<string>;
        has: (r: number, c: number) => boolean;
        occupiedCells: { dr: number; dc: number }[];
    } | null {
        if (!this.mapData || !block || !block.isValid) return null;

        const gb = block.getComponent(GameBlock);
        if (!gb) return null;

        const id = gb.id;

        // oldCells：以“当前落位/上一次 placements”为准
        const placed = this.placements.get(id);
        const oldCells: Cell[] =
            placed?.cells && placed.cells.length ? placed.cells : (this.getOccupiedCellsForId(id) as Cell[]);

        if (!oldCells || oldCells.length === 0) return null;

        // 起点 anchor（footprint 左上角）
        let minR = Infinity,
            minC = Infinity;
        for (const c of oldCells) {
            if (c.row < minR) minR = c.row;
            if (c.col < minC) minC = c.col;
        }
        if (!isFinite(minR) || !isFinite(minC)) return null;

        const footprint = oldCells.map(c => ({ dr: c.row - minR, dc: c.col - minC }));

        // 方向限制：与你 isMovePathBlocked 对齐（优先用 selectBlock.dir）
        const dirVal =
            this.selectBlock && this.selectBlock.isValid
                ? (this.selectBlock.getComponent(GameBlock)?.info['dir'] ?? 0)
                : (gb.info['dir'] ?? 0);

        const dirs =
            dirVal === 1
                ? [
                      { dr: 0, dc: 1 },
                      { dr: 0, dc: -1 },
                  ]
                : dirVal === 2
                  ? [
                        { dr: 1, dc: 0 },
                        { dr: -1, dc: 0 },
                    ]
                  : [
                        { dr: 1, dc: 0 },
                        { dr: -1, dc: 0 },
                        { dr: 0, dc: 1 },
                        { dr: 0, dc: -1 },
                    ];

        const rows = this.mapData['rows'];
        const cols = this.mapData['cols'];
        const grid = this.mapData['gridData'];
        const colors = this.getBlockColors(block);
        const godTag = block.getComponent(GameBlock).info['godTag'];
        const cellBlocked = (r: number, c: number): boolean => {
            if (r < 0 || c < 0 || r >= rows || c >= cols) return true;

            const v = grid[r][c];
            // 单块：只允许占 EMPTY 或自己的 id（门/墙/别的块都算阻挡）
            if (v !== EMPTY && v !== id) return true;

            if (godTag <= 0) {
                if (!this.canUseChannelCell(r, c, colors)) return true;
            }

            if (!this.canUseWoodCell(r, c, colors)) return true;
            if (!this.canUseBreadCell(r, c, colors)) return true;
            if (!this.canUseBarrierCell(r, c, colors)) return true;

            return false;
        };

        const canPlaceAt = (ar: number, ac: number): boolean => {
            for (const off of footprint) {
                const r = ar + off.dr;
                const c = ac + off.dc;
                if (cellBlocked(r, c)) return false;
            }
            return true;
        };

        const startR = minR;
        const startC = minC;

        if (!canPlaceAt(startR, startC)) return null;

        const key = (r: number, c: number) => `${r},${c}`;
        const reachable = new Set<string>();
        const q: { r: number; c: number }[] = [];

        reachable.add(key(startR, startC));
        q.push({ r: startR, c: startC });

        while (q.length) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            const cur = q.shift()!;
            for (const d of dirs) {
                const nr = cur.r + d.dr;
                const nc = cur.c + d.dc;
                const k = key(nr, nc);
                if (reachable.has(k)) continue;
                if (!canPlaceAt(nr, nc)) continue;
                reachable.add(k);
                q.push({ r: nr, c: nc });
            }
        }

        return {
            id,
            startAnchorR: startR,
            startAnchorC: startC,
            dirs,
            reachable,
            has: (r: number, c: number) => reachable.has(key(r, c)),
            occupiedCells: footprint,
        };
    }
}

// 记录逻辑坐标和可序列化的方块信息。动画对象、组件和预制件不进入存档。
bindBoard(() => {
    const mgr = BlockManager.getInstance()
    // resizeMap 会用空网格替换 mgr.mapData，原始布局始终由 GameManager 持有。
    const map = GameManager.getInstance().gameMap
    if (!map?.blockData?.length || !mgr.mapBlocks.length) return
    const current = new Map(mgr.mapBlocks.filter(n=>cc.isValid(n,true)).map(node=>[node.getComponent(GameBlock).id,node]))
    const blocks = map.blockData.flatMap(data => {
        if (!data.name.startsWith('box')) return [data]
        const node = current.get(data.id)
        if (!node) return []
        const info = node.getComponent(GameBlock).info
        return [{...data,...info,id:data.id,name:data.name,
            pos: {x:Math.round(node.x/BLOCK_SIZE*100),y:Math.round(node.y/BLOCK_SIZE*100)}}]
    })
    const time = GameManager.getInstance().gameCreate?.time
    if (!blocks.some(b=>b.name.startsWith('box')) || !time) return
    return {id:map.id,blocks,time}
})
