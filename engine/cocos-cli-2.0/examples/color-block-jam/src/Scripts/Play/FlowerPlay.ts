import { quietLog } from "../../platform/log";
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { ArtPath, BLOCK_SIZE, BundleName, SoundID } from '../Constant';
import { GameBlock } from '../Game/GameBlock';
import { BlockManager } from '../Manager/BlockManager';
import type { MapData } from '../types';
import { BlockData } from '../types';

interface FlowerRuntime {
    id: number;
    node: cc.Node;
    data: BlockData;
    lockColor: number;
    lockHp: number;
    pendingKeys: number;
    unlocked: boolean;
    lockNode: cc.Node | null;
    dragging: boolean;
    dragOffset: cc.Vec2;
}

interface FlowerFollower {
    node: cc.Node;
    target: FlowerRuntime;
    activeBefore: boolean;
    gameBlock: GameBlock | null;
    data: BlockData;
    released: boolean;
}

interface FlowerKeyTile {
    node: cc.Node;
    colors: number[];
    gameBlock: GameBlock | null;
    data: BlockData;
    isFlower: boolean;
    keyNodes: cc.Node[];
    overlay: cc.Node | null;
    lastWorldPos: cc.Vec2;
    lastKeyWorldPositions: cc.Vec2[];
    consumed: boolean;
}

interface FlowerKeyFlight {
    node: cc.Node;
    target: FlowerRuntime;
    from: cc.Vec2;
    elapsed: number;
}

export default class FlowerPlay extends cc.Component {
    private readonly maxLockHp = 6;
    private readonly keyFlightDuration = 0.45;

    private _mapVersion = 0;
    private _ready = false;
    private _blockMap: cc.Node | null = null;
    private _flowerKeyPrefab: cc.Prefab | null = null;
    private _flowerLockPrefab: cc.Prefab | null = null;
    private _flowerBreakPrefab: cc.Prefab | null = null;
    private readonly _prefabCache = new Map<string, cc.Prefab>();
    private readonly _flowers: FlowerRuntime[] = [];
    private readonly _flowerById = new Map<number, FlowerRuntime>();
    private readonly _followers: FlowerFollower[] = [];
    private readonly _keyTiles: FlowerKeyTile[] = [];
    private readonly _flights: FlowerKeyFlight[] = [];
    private readonly _unlockEffects: cc.Node[] = [];

    /** 在地图重建前清掉旧装饰和动画，避免旧图块被误判为已消耗。 */
    public onMapLoading(): void {
        this._ready = false;
        this._mapVersion++;
        this.clearUnlockEffects();

        for (const link of this._followers) {
            if (link.node && link.node.isValid) {
                link.node.active = link.activeBefore;
            }
        }
        for (const tile of this._keyTiles) {
            if (tile.node && tile.node.isValid) {
                if (tile.overlay && tile.overlay.isValid) tile.overlay.destroy();
            }
        }
        for (const flower of this._flowers) {
            if (flower.node && flower.node.isValid) flower.node.destroy();
        }
        for (const flight of this._flights) {
            if (flight.node && flight.node.isValid) {
                flight.node.stopAllActions();
                flight.node.destroy();
            }
        }

        this._blockMap = null;
        this._flowers.length = 0;
        this._flowerById.clear();
        this._followers.length = 0;
        this._keyTiles.length = 0;
        this._flights.length = 0;
    }

    /** GameCreate 在普通图块和花图块加载完成后调用。 */
    public async initializeMap(mapData: MapData): Promise<void> {
        const version = this._mapVersion;
        this._ready = false;

        const manager = BlockManager.getInstance();
        const blockMap = manager.map && manager.map.isValid ? manager.map.getChildByName('map') : null;
        if (!blockMap || !blockMap.isValid) {
            console.error('[FlowerPlay] 地图节点不存在，花机制未初始化');
            return;
        }
        this._blockMap = blockMap;

        const flowerData = Array.isArray(mapData['flowerData']) ? mapData['flowerData'] : [];
        const blockData = (Array.isArray(mapData['blockData']) ? mapData['blockData'] : []).concat(
            Array.isArray(mapData['doorData']) ? mapData['doorData'] : [],
        );
        const hasKeys =
            blockData.some(data => this.normalizeColors(data['flowerKeyColors']).length > 0) ||
            flowerData.some(data => this.normalizeColors(data['flowerKeyColors']).length > 0);
        const hasFlowerLocks = flowerData.some(data => this.resolveFlowerLockColor(data) > 0);
        const flowerPaths = Array.from(
            new Set(flowerData.map(data => this.getFlowerPrefabPath(data)).filter(path => path.length > 0)),
        );

        const [keyPrefab, lockPrefab, flowerPrefabs, breakPrefab] = await Promise.all([
            hasKeys ? this.loadPrefab('flowerKey') : Promise.resolve(null),
            hasFlowerLocks ? this.loadPrefab('flowerLock') : Promise.resolve(null),
            Promise.all(flowerPaths.map(path => this.loadPrefab(path))),
            hasFlowerLocks ? this.loadPrefab(ArtPath.FX_zhamuxiang) : Promise.resolve(null),
        ]);
        if (version !== this._mapVersion || !this.node.isValid) return;

        this._flowerKeyPrefab = keyPrefab;
        this._flowerLockPrefab = lockPrefab;
        this._flowerBreakPrefab = breakPrefab;
        const flowerPrefabByPath = new Map<string, cc.Prefab>();
        for (let i = 0; i < flowerPaths.length; i++) {
            const prefab = flowerPrefabs[i];
            if (prefab) flowerPrefabByPath.set(flowerPaths[i], prefab);
        }
        if (hasKeys && !this._flowerKeyPrefab) {
            console.error('[FlowerPlay] BundleHRD/flowerKey.prefab 加载失败');
        }
        if (hasFlowerLocks && !this._flowerLockPrefab) {
            console.error('[FlowerPlay] BundleHRD/flowerLock.prefab 加载失败');
        }

        const blockDataById = new Map<number, BlockData>();
        for (const data of blockData) {
            blockDataById.set(Number(data['id']), data);
        }
        this.bindBlockTiles(manager.mapBlocks, blockDataById);
        this.bindBlockTiles(manager.doorBlocks, blockDataById);

        for (const sourceData of flowerData) {
            const path = this.getFlowerPrefabPath(sourceData);
            const prefab = flowerPrefabByPath.get(path);
            if (!prefab) {
                console.error(`[FlowerPlay] 花 Prefab 加载失败: ${path || sourceData['name']}`);
                continue;
            }

            const runtimeData = this.copyFlowerData(sourceData);
            const flowerNode = cc.instantiate(prefab) as cc.Node;
            flowerNode.name = this.getFlowerName(sourceData['name']);
            blockMap.addChild(flowerNode);
            flowerNode.setPosition(
                (Number(runtimeData['pos']['x']) / 100) * BLOCK_SIZE,
                (Number(runtimeData['pos']['y']) / 100) * BLOCK_SIZE,
                0,
            );
            const number = flowerNode.getChildByName('num');
            if (number) number.active = false;

            const lockColor = this.resolveFlowerLockColor(runtimeData);
            runtimeData['flowerLockColor'] = lockColor;
            const lockHp = Math.min(this.maxLockHp, Math.max(0, Math.floor(Number(runtimeData['flowerLockHp']) || 0)));
            const record: FlowerRuntime = {
                id: Number(runtimeData['id']) || 0,
                node: flowerNode,
                data: runtimeData,
                lockColor,
                lockHp,
                pendingKeys: 0,
                unlocked: lockColor <= 0 || lockHp >= this.maxLockHp,
                lockNode: null,
                dragging: false,
                dragOffset: cc.v2(0, 0),
            };
            if (record.unlocked && lockHp >= this.maxLockHp) {
                record.data['flowerLockHp'] = this.maxLockHp;
                this.hideFlowerBase(record);
            }
            this._flowers.push(record);
            if (record.id > 0 && !this._flowerById.has(record.id)) {
                this._flowerById.set(record.id, record);
            } else if (record.id > 0) {
                console.error(`[FlowerPlay] 重复的 flower ID=${record.id}`);
            }

            if (runtimeData['flowerKeyColors'].length > 0) {
                this.addKeyTile({
                    node: flowerNode,
                    colors: runtimeData['flowerKeyColors'],
                    gameBlock: null,
                    data: runtimeData,
                    isFlower: true,
                });
            }
            if (!record.unlocked && record.lockColor > 0 && this._flowerLockPrefab) {
                this.createFlowerLock(record);
            }
        }

        for (const flower of this._flowers) {
            const followerID = Number(flower.data['flowerLockID']) || 0;
            if (followerID <= 0) continue;
            this.addFollower({ node: flower.node, target: flower, gameBlock: null, data: flower.data });
        }

        for (const node of manager.mapBlocks.concat(manager.doorBlocks)) {
            if (!node || !node.isValid) continue;
            const gameBlock = node.getComponent(GameBlock);
            if (!gameBlock) continue;
            const targetID = Number(gameBlock.info['flowerLockID']) || 0;
            if (targetID <= 0) continue;
            const target = this._flowerById.get(targetID);
            if (!target) {
                console.error(`[FlowerPlay] 图块 ID=${gameBlock.id} 引用了不存在的 flower ID=${targetID}`);
                continue;
            }
            this.addFollower({ node, target, gameBlock, data: gameBlock.info });
        }

        manager.sortAllBlocks();
        this._ready = true;
        quietLog('[FlowerPlay] 花机制初始化完成', {
            flowers: this._flowers.length,
            keyTiles: this._keyTiles.length,
            followers: this._followers.length,
        });
    }

    update(dt: number): void {
        if (!this._ready || !this._blockMap || !this._blockMap.isValid) return;
        this.syncFollowers();
        this.updateFlights(dt);
        this.checkConsumedKeyTiles();
    }

    onDestroy(): void {
        this._ready = false;
        this._mapVersion++;
        this.clearUnlockEffects();
        for (const flight of this._flights) {
            if (flight.node && flight.node.isValid) {
                flight.node.stopAllActions();
                flight.node.destroy();
            }
        }
        this._flights.length = 0;
    }

    private async loadPrefab(path: string): Promise<cc.Prefab | null> {
        const cached = this._prefabCache.get(path);
        if (cached) return cached;
        try {
            const prefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                path,
                cc.Prefab,
            )) as cc.Prefab;
            if (prefab) this._prefabCache.set(path, prefab);
            return prefab || null;
        } catch (error) {
            console.error(`[FlowerPlay] Prefab 加载失败: BundleHRD/${path}`, error);
            return null;
        }
    }

    private getFlowerPrefabPath(data: BlockData): string {
        const name = String(data && data['name'] ? data['name'] : '').replace(/^flower[\\/]/, '');
        return name ? `flower/${name}` : '';
    }

    private getFlowerName(name: string): string {
        return String(name || '').replace(/^flower[\\/]/, '');
    }

    private copyFlowerData(source: BlockData): BlockData {
        const data = new BlockData();
        Object.assign(data, source);
        data['id'] = Number(source['id']) || 0;
        data['name'] = String(source['name'] || '');
        const sourcePos = source['pos'];
        data['pos'] = {
            x: Number(sourcePos && sourcePos['x']) || 0,
            y: Number(sourcePos && sourcePos['y']) || 0,
        };
        data['flowerKeyColors'] = this.normalizeColors(source['flowerKeyColors']);
        data['flowerLockColor'] = this.resolveFlowerLockColor(source);
        data['flowerLockHp'] = Math.max(0, Math.floor(Number(source['flowerLockHp']) || 0));
        data['flowerLockID'] = Math.max(0, Math.floor(Number(source['flowerLockID']) || 0));
        return data;
    }

    private bindBlockTiles(nodes: cc.Node[], dataById: Map<number, BlockData>): void {
        for (const node of nodes) {
            if (!node || !node.isValid) continue;
            const gameBlock = node.getComponent(GameBlock);
            if (!gameBlock) continue;
            const data = dataById.get(Number(gameBlock.id));
            if (!data) continue;

            const colors = this.normalizeColors(data['flowerKeyColors']);
            gameBlock.info['flowerKeyColors'] = colors.slice();
            gameBlock.info['flowerLockColor'] = this.normalizeColor(data['flowerLockColor']);
            gameBlock.info['flowerLockHp'] = Math.max(0, Math.floor(Number(data['flowerLockHp']) || 0));
            gameBlock.info['flowerLockID'] = Math.max(0, Math.floor(Number(data['flowerLockID']) || 0));

            if (colors.length > 0) {
                this.addKeyTile({ node, colors, gameBlock, data: gameBlock.info, isFlower: false });
            }
        }
    }

    private addKeyTile(options: {
        node: cc.Node;
        colors: number[];
        gameBlock: GameBlock | null;
        data: BlockData;
        isFlower: boolean;
    }): void {
        const { node, colors, gameBlock, data, isFlower } = options;
        let keyNodes: cc.Node[] = [];
        let overlay: cc.Node | null = null;
        if (this._flowerKeyPrefab) {
            overlay = cc.instantiate(this._flowerKeyPrefab) as cc.Node;
            overlay.name = 'flowerKey';
            node.addChild(overlay);
            overlay.zIndex = 20;
            keyNodes = this.applyFlowerKeyVisual(overlay, node, colors);
        }
        this._keyTiles.push({
            node,
            colors: colors.slice(),
            gameBlock,
            data,
            isFlower,
            keyNodes,
            overlay,
            lastWorldPos: this.getWorldCenter(node),
            lastKeyWorldPositions: keyNodes.map(key => this.getWorldCenter(key)),
            consumed: false,
        });
    }

    private getFlowerVisualSize(owner: cc.Node): number {
        const door = owner.getChildByName('door');
        return Math.min(BLOCK_SIZE, owner.width || BLOCK_SIZE, owner.height || BLOCK_SIZE,
            door && door.width > 0 ? door.width : BLOCK_SIZE,
            door && door.height > 0 ? door.height : BLOCK_SIZE);
    }

    /** Keep the whole flower on a solid part of the owner, including concave shapes. */
    private getFlowerVisualAnchor(owner: cc.Node): cc.Vec2 {
        const point = owner.getChildByName('point');
        if (/^flower\d+$/.test(owner.name) && point) {
            const shape = Number(owner.name.slice('flower'.length));
            const rectangles = [1, 2, 3, 4, 5, 8, 9, 12, 20, 26, 27, 32, 33, 34, 39, 40];
            const wall = owner.getChildByName('wall');
            const art = wall && wall.children.filter(child => child.active && child.width > 0 && child.height > 0)
                .sort((a, b) => b.width * b.height - a.width * a.height)[0];
            // Several flower prefabs share stale rect cells; use their authored art anchor instead.
            const snap = (value: number, span: number): number => {
                if (Math.abs(value) < BLOCK_SIZE / 4) return 0;
                const halfSpan = (span / BLOCK_SIZE - 1) / 2;
                return (Math.round(value / BLOCK_SIZE + halfSpan) - halfSpan) * BLOCK_SIZE;
            };
            const centered = rectangles.indexOf(shape) >= 0;
            const anchor = centered ? cc.v2(0, 0) : cc.v2(snap(point.x, owner.width), snap(point.y, owner.height));
            if (shape === 29) {
                anchor.x = -BLOCK_SIZE / 2;
                anchor.y = -BLOCK_SIZE / 2;
            }
            // Align the chosen solid cell with the raised artwork, not the logical grid origin.
            if (art) return cc.v2(wall.x + (art.x + anchor.x * art.scaleX) * wall.scaleX,
                wall.y + (art.y + anchor.y * art.scaleY + BLOCK_SIZE * 0.1) * wall.scaleY);
            return anchor;
        }
        const box = owner.getChildByName('box');
        const wall = owner.getChildByName('wall');
        const base = wall && wall.children.filter(child => child.active && child.width > 0 && child.height > 0)
            .sort((a, b) => b.width * b.height - a.width * a.height)[0];
        let preferred = box ? cc.v2(box.x, box.y) : base
            ? cc.v2(wall.x + base.x * wall.scaleX, wall.y + base.y * wall.scaleY) : cc.v2(0, 0);
        if (owner.name === 'box17') preferred = cc.v2(BLOCK_SIZE / 2, 0);
        if (owner.name === 'box18') preferred = cc.v2(-BLOCK_SIZE / 2, 0);
        if (owner.name === 'box27') preferred = cc.v2(0, -BLOCK_SIZE / 2);
        const rect = owner.getChildByName('rect');
        if (!rect || rect.children.length === 0) return preferred;
        const door = owner.getChildByName('door');
        // Debug cell sprites resize on activation; their texture dimensions are not grid dimensions.
        const gridX = (owner.width / BLOCK_SIZE - 1) / 2;
        const gridY = (owner.height / BLOCK_SIZE - 1) / 2;
        const cells = door ? [{ x: door.x, y: door.y, halfW: door.width / 2, halfH: door.height / 2 }]
            : rect.children.map(child => ({
            x: box ? (Math.round(child.x / BLOCK_SIZE + gridX) - gridX) * BLOCK_SIZE
                : rect.x + child.x * rect.scaleX,
            y: box ? (Math.round(child.y / BLOCK_SIZE + gridY) - gridY) * BLOCK_SIZE
                : rect.y + child.y * rect.scaleY,
            halfW: BLOCK_SIZE * Math.abs(rect.scaleX) / 2,
            halfH: BLOCK_SIZE * Math.abs(rect.scaleY) / 2,
        }));
        if (cells.length === 0) return preferred;
        const half = this.getFlowerVisualSize(owner) * 0.42;
        const fits = (point: cc.Vec2): boolean => [-half, 0, half].every(dx => [-half, 0, half].every(dy =>
            cells.some(cell => Math.abs(point.x + dx - cell.x) <= cell.halfW + 6 &&
                Math.abs(point.y + dy - cell.y) <= cell.halfH + 6)));
        if (fits(preferred)) return preferred;
        const candidates = cells.map(cell => cc.v2(cell.x, cell.y));
        candidates.sort((a, b) => {
            const distanceA = Math.pow(a.x - preferred.x, 2) + Math.pow(a.y - preferred.y, 2);
            const distanceB = Math.pow(b.x - preferred.x, 2) + Math.pow(b.y - preferred.y, 2);
            return distanceA - distanceB || b.y - a.y || b.x - a.x;
        });
        return candidates.find(fits) || candidates[0];
    }

    private applyFlowerKeyVisual(root: cc.Node, owner: cc.Node, colors: number[]): cc.Node[] {
        const pointRoot = root.getChildByName('point');
        const keyRoot = root.getChildByName('key');
        if (!pointRoot || !keyRoot) {
            console.error('[FlowerPlay] flowerKey.prefab 缺少 point 或 key 節點');
            return [];
        }
        for (const child of pointRoot.children) child.active = false;
        for (const child of keyRoot.children) child.active = false;
        pointRoot.active = false;
        keyRoot.setPosition(0, 0, 0);
        const anchor = this.getFlowerVisualAnchor(owner);
        root.setPosition(anchor.x, anchor.y, 0);

        const size = this.getFlowerVisualSize(owner);
        const count = colors.length;
        // Competitor PuzzlePieces uses six fixed 60-degree slots, even with missing petals.
        const angleStep = 360 / this.maxLockHp;
        const petalHeight = size * 0.46;
        const keyRadius = petalHeight * 0.32;
        const keyNodes: cc.Node[] = [];

        for (let i = 0; i < count; i++) {
            const color = colors[i];
            const angle = i * angleStep;
            const radians = (angle * Math.PI) / 180;
            const keySource = keyRoot.getChildByName(`${color}_1`);
            if (!keySource) {
                console.warn(`[FlowerPlay] flowerKey.prefab 没有颜色 ${color} 的 point/key`);
                continue;
            }

            const key = cc.instantiate(keySource) as cc.Node;
            key.name = `__FlowerPlayKey_${i + 1}`;
            keyRoot.addChild(key);
            key.active = true;
            const maxSide = Math.max(key.width || 47, key.height || 87);
            const keyScale = petalHeight / maxSide;
            key.setScale(keyScale, keyScale, 1);
            key.angle = angle;
            key.setPosition(-Math.sin(radians) * keyRadius, Math.cos(radians) * keyRadius, 0);
            keyNodes.push(key);
        }
        return keyNodes;
    }

    private createFlowerLock(flower: FlowerRuntime): void {
        if (!this._flowerLockPrefab || !flower.node || !flower.node.isValid) return;
        const lockNode = cc.instantiate(this._flowerLockPrefab) as cc.Node;
        lockNode.name = 'flowerLock';
        flower.node.addChild(lockNode);
        const anchor = this.getFlowerVisualAnchor(flower.node);
        lockNode.setPosition(anchor.x, anchor.y, 0);
        lockNode.setScale(1.05, 1.05, 1);
        lockNode.zIndex = 100;
        flower.lockNode = lockNode;
        this.refreshFlowerLock(flower);
    }

    /** 花锁用 flowerLockColor 对应的 key 模板，flowerLockHp 控制显示的 key 数量。 */
    private refreshFlowerLock(flower: FlowerRuntime): void {
        if (!flower.lockNode || !flower.lockNode.isValid) return;
        const keyRoot = flower.lockNode.getChildByName('key');
        if (!keyRoot) {
            console.error('[FlowerPlay] flowerLock.prefab 缺少 key 节点');
            return;
        }
        keyRoot.active = true;
        keyRoot.setPosition(0, 0, 0);
        const oldKeys = keyRoot.children.filter(child => child.name.indexOf('__FlowerLockKey_') === 0);
        for (const child of oldKeys) child.destroy();
        for (const child of keyRoot.children) {
            if (child.name.endsWith('_1')) child.active = false;
        }

        if (flower.lockHp <= 0) return;
        const source = keyRoot.getChildByName(`${flower.lockColor}_1`);
        if (!source) {
            console.warn(`[FlowerPlay] flowerLock.prefab 没有颜色 ${flower.lockColor} 的 key`);
            return;
        }
        const count = Math.min(this.maxLockHp, flower.lockHp);
        const petalHeight = BLOCK_SIZE * 0.38;
        const keyScale = petalHeight / Math.max(source.width || 47, source.height || 87);
        const radius = petalHeight * 0.32;
        for (let i = 0; i < count; i++) {
            const key = cc.instantiate(source) as cc.Node;
            key.name = `__FlowerLockKey_${i + 1}`;
            keyRoot.addChild(key);
            key.active = true;
            key.setScale(keyScale, keyScale, 1);
            const angle = i * 360 / this.maxLockHp;
            const radians = angle * Math.PI / 180;
            key.angle = angle;
            key.setPosition(-Math.sin(radians) * radius, Math.cos(radians) * radius, 0);
        }
    }

    private addFollower(options: {
        node: cc.Node;
        target: FlowerRuntime;
        gameBlock: GameBlock | null;
        data: BlockData;
    }): void {
        const { node, target, gameBlock, data } = options;
        if (!node || !node.isValid || node === target.node) return;
        if (target.unlocked) {
            data['flowerLockID'] = 0;
            if (gameBlock) gameBlock.info['flowerLockID'] = 0;
            return;
        }
        const follower: FlowerFollower = {
            node,
            target,
            activeBefore: node.active,
            gameBlock,
            data,
            released: false,
        };
        this._followers.push(follower);
        node.active = false;
    }

    public getBoundBlocks(block: cc.Node): cc.Node[] {
        const follower = this._followers.find(item => item.node === block && !item.released);
        if (!follower) return [];
        return this._followers
            .filter(item => item.target === follower.target && !item.released && item.gameBlock && item.node.isValid)
            .map(item => item.node);
    }

    public beginBoundDrag(block: cc.Node): void {
        const follower = this._followers.find(item => item.node === block && !item.released);
        if (!follower || !follower.target.node.isValid) return;
        const blockWorld = block.convertToWorldSpaceAR(cc.v2(0, 0));
        const flowerWorld = follower.target.node.convertToWorldSpaceAR(cc.v2(0, 0));
        follower.target.dragging = true;
        follower.target.dragOffset = cc.v2(flowerWorld.x - blockWorld.x, flowerWorld.y - blockWorld.y);
    }

    public updateBoundDrag(block: cc.Node, blockWorld: cc.Vec2): void {
        const follower = this._followers.find(item => item.node === block && !item.released);
        const flower = follower && follower.target;
        if (!flower || !flower.dragging || !flower.node.parent || !flower.node.parent.isValid) return;
        const targetWorld = cc.v2(blockWorld.x + flower.dragOffset.x, blockWorld.y + flower.dragOffset.y);
        const local = flower.node.parent.convertToNodeSpaceAR(targetWorld);
        const moved = Math.abs(flower.node.x - local.x) > 0.001 || Math.abs(flower.node.y - local.y) > 0.001;
        flower.node.setPosition(local.x, local.y, flower.node.z);
        if (moved) BlockManager.getInstance().sortAllBlocks();
    }

    public endBoundDrag(block: cc.Node): void {
        const follower = this._followers.find(item => item.node === block && !item.released);
        if (!follower) return;
        follower.target.dragging = false;
        this.syncFlowerToBoundBlocks(follower.target);
        BlockManager.getInstance().sortAllBlocks();
    }

    private syncFollowers(): void {
        let moved = false;
        for (const follower of this._followers) {
            if (follower.released) continue;
            follower.node.active = false;
        }
        for (const flower of this._flowers) {
            if (!flower.node || !flower.node.isValid) continue;
            if (!flower.dragging) {
                const x = flower.node.x;
                const y = flower.node.y;
                this.syncFlowerToBoundBlocks(flower);
                moved = moved || Math.abs(flower.node.x - x) > 0.001 || Math.abs(flower.node.y - y) > 0.001;
            }
        }
        if (moved) BlockManager.getInstance().sortAllBlocks();
    }

    private syncFlowerToBoundBlocks(flower: FlowerRuntime): void {
        if (!this._blockMap || !this._blockMap.isValid || !flower.node.parent) return;
        const blocks = this._followers.filter(
            item => item.target === flower && !item.released && item.gameBlock && item.node.isValid,
        );
        if (blocks.length === 0) return;
        let worldX = 0;
        let worldY = 0;
        for (const item of blocks) {
            const pos = item.node.convertToWorldSpaceAR(cc.v2(0, 0));
            worldX += pos.x;
            worldY += pos.y;
        }
        const world = cc.v2(worldX / blocks.length, worldY / blocks.length);
        const local = flower.node.parent.convertToNodeSpaceAR(world);
        flower.node.setPosition(local.x, local.y, flower.node.z);
        const mapLocal = this._blockMap.convertToNodeSpaceAR(world);
        flower.data['pos'] = { x: (mapLocal.x / BLOCK_SIZE) * 100, y: (mapLocal.y / BLOCK_SIZE) * 100 };
    }

    private checkConsumedKeyTiles(): void {
        const manager = BlockManager.getInstance();
        for (const tile of this._keyTiles) {
            if (tile.consumed) continue;
            if (!tile.node || !tile.node.isValid) {
                this.consumeKeyTile(tile);
                continue;
            }
            const removed = tile.isFlower
                ? tile.node.parent !== this._blockMap
                : manager.mapBlocks.indexOf(tile.node) < 0 && manager.doorBlocks.indexOf(tile.node) < 0;
            if (removed || (tile.gameBlock && tile.gameBlock.isRemove)) {
                this.consumeKeyTile(tile);
                continue;
            }
            tile.lastWorldPos = this.getWorldCenter(tile.node);
            tile.lastKeyWorldPositions = tile.keyNodes.map((key, index) =>
                key && key.isValid ? this.getWorldCenter(key) : tile.lastKeyWorldPositions[index] || tile.lastWorldPos,
            );
        }
    }

    private consumeKeyTile(tile: FlowerKeyTile): void {
        if (tile.consumed) return;
        tile.consumed = true;
        for (let i = 0; i < tile.colors.length; i++) {
            const from = tile.lastKeyWorldPositions[i] || tile.lastWorldPos;
            this.sendKeyToFlower(tile, tile.colors[i], from);
        }
        quietLog('[FlowerPlay] 携带花钥匙的图块已消耗', {
            blockId: tile.gameBlock ? tile.gameBlock.id : tile.data['id'],
            colors: tile.colors,
        });
    }

    private sendKeyToFlower(tile: FlowerKeyTile, color: number, from: cc.Vec2): void {
        const target = this.findFlowerForColor(tile, color, from);
        if (!target) {
            console.warn(`[FlowerPlay] 没有 flowerLockColor=${color} 的未完成花锁，忽略该 key`);
            return;
        }
        if (target.lockHp + target.pendingKeys >= this.maxLockHp) return;

        const keyRoot =
            this._flowerKeyPrefab && this._flowerKeyPrefab.data
                ? (this._flowerKeyPrefab.data as cc.Node).getChildByName('key')
                : null;
        const source = keyRoot ? keyRoot.getChildByName(`${color}_1`) : null;
        if (!source || !this._blockMap) {
            console.error(`[FlowerPlay] 无法显示颜色 ${color} 的飞行 key`);
            this.applyKeyHit(target);
            return;
        }

        const flightNode = cc.instantiate(source) as cc.Node;
        flightNode.name = 'flowerKeyFlight';
        this._blockMap.addChild(flightNode);
        flightNode.active = true;
        const flightScale = BLOCK_SIZE * 0.4 / Math.max(flightNode.width || 47, flightNode.height || 87);
        flightNode.setScale(flightScale, flightScale, 1);
        const localFrom = this._blockMap.convertToNodeSpaceAR(from);
        flightNode.setPosition(localFrom.x, localFrom.y, 0);
        flightNode.zIndex = 10001;
        target.pendingKeys++;
        this._flights.push({ node: flightNode, target, from: cc.v2(localFrom.x, localFrom.y), elapsed: 0 });
    }

    private findFlowerForColor(tile: FlowerKeyTile, color: number, from: cc.Vec2): FlowerRuntime | null {
        const linkedID = Number(tile.gameBlock ? tile.gameBlock.info['flowerLockID'] : tile.data['flowerLockID']) || 0;
        if (linkedID > 0) {
            const linked = this._flowerById.get(linkedID);
            if (
                linked &&
                !linked.unlocked &&
                linked.lockColor === color &&
                linked.lockHp + linked.pendingKeys < this.maxLockHp
            ) {
                return linked;
            }
        }

        const candidates = this._flowers.filter(
            flower =>
                !flower.unlocked && flower.lockColor === color && flower.lockHp + flower.pendingKeys < this.maxLockHp,
        );
        candidates.sort((a, b) => this.distanceSquared(a.node, from) - this.distanceSquared(b.node, from));
        return candidates.length > 0 ? candidates[0] : null;
    }

    private distanceSquared(node: cc.Node, from: cc.Vec2): number {
        const position = this.getWorldCenter(node);
        const dx = position.x - from.x;
        const dy = position.y - from.y;
        return dx * dx + dy * dy;
    }

    private updateFlights(dt: number): void {
        if (!this._blockMap) return;
        for (let i = this._flights.length - 1; i >= 0; i--) {
            const flight = this._flights[i];
            if (!flight.node || !flight.node.isValid || !flight.target.node || !flight.target.node.isValid) {
                this.finishFlight(i, false);
                continue;
            }
            flight.elapsed += dt;
            const progress = Math.min(1, flight.elapsed / this.keyFlightDuration);
            const eased = 1 - Math.pow(1 - progress, 3);
            const destination = flight.target.lockNode && flight.target.lockNode.isValid
                ? flight.target.lockNode : flight.target.node;
            const targetWorld = destination.convertToWorldSpaceAR(cc.v2(0, 0));
            const targetLocal = this._blockMap.convertToNodeSpaceAR(targetWorld);
            const x = flight.from.x + (targetLocal.x - flight.from.x) * eased;
            const y = flight.from.y + (targetLocal.y - flight.from.y) * eased;
            flight.node.setPosition(x, y, 0);
            if (progress >= 1) this.finishFlight(i, true);
        }
    }

    private finishFlight(index: number, landed: boolean): void {
        const flight = this._flights[index];
        if (!flight) return;
        this._flights.splice(index, 1);
        if (flight.node && flight.node.isValid) flight.node.destroy();
        const target = flight.target;
        target.pendingKeys = Math.max(0, target.pendingKeys - 1);
        if (landed && !target.unlocked && target.lockHp < this.maxLockHp) {
            target.lockHp++;
            target.data['flowerLockHp'] = target.lockHp;
            this.refreshFlowerLock(target);
            quietLog('[FlowerPlay] 花锁收到 key', {
                flowerId: target.id,
                flowerLockColor: target.lockColor,
                flowerLockHp: target.lockHp,
            });
            if (target.lockHp >= this.maxLockHp) this.unlockFlower(target);
        }
    }

    private applyKeyHit(target: FlowerRuntime): void {
        if (target.unlocked || target.lockHp >= this.maxLockHp) return;
        target.lockHp++;
        target.data['flowerLockHp'] = target.lockHp;
        this.refreshFlowerLock(target);
        if (target.lockHp >= this.maxLockHp) this.unlockFlower(target);
    }

    private unlockFlower(flower: FlowerRuntime): void {
        if (flower.unlocked) return;
        flower.unlocked = true;
        flower.lockHp = this.maxLockHp;
        flower.data['flowerLockHp'] = this.maxLockHp;
        flower.dragging = false;
        this.playUnlockAnimation(flower);
    }

    private releaseFlowerFollowers(flower: FlowerRuntime): void {
        if (!flower.node || !flower.node.isValid) return;
        this.hideFlowerBase(flower);
        for (const follower of this._followers) {
            if (follower.target !== flower || follower.released) continue;
            follower.data['flowerLockID'] = 0;
            if (follower.gameBlock) follower.gameBlock.info['flowerLockID'] = 0;
            follower.node.active = follower.activeBefore;
            follower.released = true;
        }
        BlockManager.getInstance().sortAllBlocks();
        quietLog('[FlowerPlay] 花锁已解开', { flowerId: flower.id, flowerLockHp: flower.lockHp });
    }

    private playUnlockAnimation(flower: FlowerRuntime): void {
        const root = flower.node;
        if (!root || !root.isValid) return;
        const version = this._mapVersion;
        const isCurrent = (): boolean => version === this._mapVersion && this.node.isValid && root.isValid;
        const finish = (): void => {
            if (isCurrent()) this.releaseFlowerFollowers(flower);
        };
        const breakBase = (): void => {
            if (!isCurrent()) return;
            this.playFlowerBreakEffect(flower);
            this.hideFlowerBase(flower);
            if (flower.lockNode && flower.lockNode.isValid) flower.lockNode.destroy();
            flower.lockNode = null;
            SoundManager.Instance.PlaySound(SoundID.muBox);
            this.scheduleOnce(finish, 0.1);
        };
        const bounceBase = (): void => {
            if (!isCurrent()) return;
            const wall = root.getChildByName('wall');
            if (!wall || !wall.isValid) {
                breakBase();
                return;
            }
            const scaleX = wall.scaleX;
            const scaleY = wall.scaleY;
            cc.tween(wall)
                .to(0.06, { scaleX: scaleX * 1.04, scaleY: scaleY * 1.04 })
                .to(0.04, { scaleX, scaleY })
                .call(breakBase)
                .start();
        };

        // Animate the collected petals, not the pot artwork or its logical grid root.
        const petals = flower.lockNode && flower.lockNode.isValid ? flower.lockNode.getChildByName('key') : null;
        if (!petals || !petals.isValid) {
            bounceBase();
            return;
        }
        const scaleX = petals.scaleX;
        const scaleY = petals.scaleY;
        const y = petals.y;
        const angle = petals.angle;
        cc.tween(petals)
            .to(0.1, { scaleX: scaleX * 1.1, scaleY: scaleY * 1.1, y: y + 8 })
            .to(0.1, { scaleX, scaleY, y })
            .to(0.32, { angle: angle + 128 })
            .to(0.18, { angle: angle + 200, scaleX: 0, scaleY: 0 })
            .call(bounceBase)
            .start();
    }

    private playFlowerBreakEffect(flower: FlowerRuntime): void {
        if (!this._flowerBreakPrefab || !this._blockMap || !this._blockMap.isValid) return;
        const anchor = flower.lockNode && flower.lockNode.isValid ? flower.lockNode : flower.node;
        const world = anchor.convertToWorldSpaceAR(cc.v2(0, 0));
        const local = this._blockMap.convertToNodeSpaceAR(world);
        const effect = cc.instantiate(this._flowerBreakPrefab) as cc.Node;
        effect.name = 'flowerPotBreak';
        this._blockMap.addChild(effect);
        effect.setPosition(local.x, local.y, 0);
        effect.zIndex = 10001;
        this._unlockEffects.push(effect);
        const animation = effect.getComponent(cc.Animation);
        if (animation) animation.play('zhamuxiang');
        this.scheduleOnce(() => {
            if (effect.isValid) effect.destroy();
            const index = this._unlockEffects.indexOf(effect);
            if (index >= 0) this._unlockEffects.splice(index, 1);
        }, 0.5);
    }

    private clearUnlockEffects(): void {
        for (const effect of this._unlockEffects) {
            if (effect && effect.isValid) effect.destroy();
        }
        this._unlockEffects.length = 0;
    }

    private hideFlowerBase(flower: FlowerRuntime): void {
        // Preserve the root for follower coordinates and existing key-consumption rules.
        const baseSprite = flower.node.getComponent(cc.Sprite);
        if (baseSprite) baseSprite.enabled = false;
        for (const name of ['wall', 'num']) {
            const child = flower.node.getChildByName(name);
            if (child) child.active = false;
        }
    }

    private normalizeColors(colors: number[]): number[] {
        if (!Array.isArray(colors)) return [];
        return colors
            .map(color => Math.floor(Number(color) || 0))
            .filter(color => color > 0 && color < 11)
            .slice(0, this.maxLockHp);
    }

    private normalizeColor(color: number): number {
        const value = Math.floor(Number(color) || 0);
        return value > 0 && value < 11 ? value : 0;
    }

    private resolveFlowerLockColor(data: BlockData): number {
        return this.normalizeColor(data['flowerLockColor']) || this.normalizeColor(data['color']);
    }

    private getWorldCenter(node: cc.Node): cc.Vec2 {
        const world = node.convertToWorldSpaceAR(cc.v2(0, 0));
        return cc.v2(world.x, world.y);
    }
}
