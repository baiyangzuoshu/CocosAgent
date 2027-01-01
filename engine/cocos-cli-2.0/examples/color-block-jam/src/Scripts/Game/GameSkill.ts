import { EventManager } from '../../FrameWork/manager/EventManager';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ArtPath,
    BLOCK_SIZE,
    BundleName,
    GameMagic,
    GameType,
    GameState,
    Items,
    NetRequestCode,
    StageSkillItemID,
    SoundID,
    UIEventName,
} from '../Constant';
import { BlockManager } from '../Manager/BlockManager';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import { type Cell, type ErrorResponse, type ShopBuyPowerRequest, type StageBuyResponse } from '../types';
import { GameBlock } from './GameBlock';
import PolyCollider2DLite from './PolyCollider2DLite';

interface DaojuEffectOptions {
    block: cc.Node;
    pos: cc.Vec2;
    effectPath?: string;
    animationName?: string;
}

export class GameSkill extends UIComponent {
    private curBlcok!: cc.Node;
    private curPos!: cc.Vec3;

    onLoad(): void {
        super.onLoad();

        this.addUIEventListener(UIEventName.clearSelectBlocks, this.clearSelectBlocks, this);
    }
    // 一个小工具：尝试在“当前这个块”上剪多根缠线
    cutTangleLines(times: number, blockComp: GameBlock) {
        let cut = false;
        for (let i = 0; i < times; i++) {
            // 不传 color，表示道具是“万能剪”，任何颜色的线都可以剪
            if (!blockComp.cutTangleLine()) break;
            cut = true;
        }
        return cut;
    }

    private decrementSkillUnion(node: cc.Node | null | undefined, times: number, affectedUnionNodes?: Set<cc.Node>) {
        const step = Math.max(0, Math.floor(times || 0));
        if (!node || !node.isValid || step <= 0) return;
        const gdm = BlockManager.getInstance();
        if (affectedUnionNodes) {
            for (const item of gdm.getUnionConnectedGroup(node)) {
                affectedUnionNodes.add(item);
            }
        }
        gdm.decrementUnionCountByNode(node, step);
    }

    private async refreshSkillGroups(affectedUnionNodes: Set<cc.Node>, affectedMergeIds: Set<number>) {
        const gdm = BlockManager.getInstance();
        if (affectedUnionNodes.size > 0) {
            await gdm.refreshUnionAfterShapeChanged(Array.from(affectedUnionNodes.values()));
        }
        for (const mid of Array.from(affectedMergeIds.values())) {
            await gdm.refreshMergeAfterShapeChanged(mid);
        }
    }

    private async tryHandleSkillUnionLock(blockComp: GameBlock, times: number) {
        const node = blockComp?.node;
        const gdm = BlockManager.getInstance();
        if (!node || !gdm.hasUnionLinks(node)) return false;

        const affectedUnionNodes = new Set<cc.Node>();
        this.decrementSkillUnion(node, times, affectedUnionNodes);
        await gdm.refreshUnionAfterShapeChanged(Array.from(affectedUnionNodes.values()));
        gdm.sortAllBlocks();
        EventManager.getInstance().emit(UIEventName.GameCheck);
        return true;
    }

    public async handleSkillRocket(block: cc.Node, pos: cc.Vec2) {
        GameManager.getInstance().useSkillAwaitTime = 1;

        const blockComp = block.getComponent(GameBlock);
        const iceLevel = blockComp.info['iceLevel'] ?? 0;
        const blackLevel = blockComp.info['blackLevel'] ?? 0;
        let hadKey = blockComp?.info['keyTag'] ?? 0;
        let scissorsTag = blockComp?.info['scissorsTag'] ?? 0;
        const hadScissors = blockComp?.info['scissorsTag'] ?? 0;
        const oldMid = blockComp.info['mergeId'] ?? 0; // ★ 缓存旧 mergeId（后面 block 会被删除）
        const oldShiftColor = Math.max(0, Number(blockComp.info['shiftColor'] ?? 0));
        const lockNum = blockComp.info['lockNum'] ?? 0;
        const bombTime = blockComp.info['bombTime'] ?? 0;
        const color2 = blockComp.info['color2'] || 0;
        const pinTag = blockComp.info['pinTag'];
        const color = blockComp.info['color'];
        const godTag = blockComp.info['godTag'];
        const c4Step = blockComp.info['c4Step'];
        const breadHp = blockComp.info['breadHp'];
        const shiftColor = blockComp.info['shiftColor'];
        const mid = blockComp.info['mergeId'] ?? 0;
        const gdm = BlockManager.getInstance();
        if (c4Step > 0) {
            //const num = Math.max(0, c4Step - 1);
            blockComp.setStepCount(0);
            return;
        }
        if (shiftColor > 0) {
            gdm.markJumpDoorAdvanceAfterEliminate();
            const c = blockComp.info['color'] ?? 0;
            blockComp.setColor(shiftColor);
            blockComp.info['shiftColor'] = 0;
            block.getChildByName('item').active = true;

            gdm.refreshSwapColorDoors();
            gdm.refreshColorDoorsAfterEliminate(c);
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            await gdm.refreshMergeAfterShapeChanged(mid);
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();

            gdm.tickBlockCheck();
            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();
            return;
        }

        if (await this.tryHandleSkillUnionLock(blockComp, 1)) {
            return;
        }
        if (breadHp > 0) {
            blockComp.changeBreadHp(breadHp - 1);
            if (breadHp - 1 <= 0) {
                gdm.eraseById(blockComp.info['id']);
                await this.delay(1);
                gdm.hideBreadBlock(blockComp.info['id']);
            } else {
                gdm.sortAllBlocks();
            }
            return;
        }
        if (bombTime > 0) {
            blockComp.setBomb(0);
            return;
        }

        if (iceLevel > 0) {
            blockComp.changeIce(Math.max(0, iceLevel - 1));
            return;
        }
        if (blackLevel > 0) {
            blockComp.changeBlack(Math.max(0, blackLevel - 1));
            return;
        }
        if (this.cutTangleLines(1, blockComp)) {
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        if (lockNum > 0) {
            const newLockNum = Math.max(0, lockNum - 1);
            blockComp.changeLock(newLockNum);
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        if (hadScissors > 0) {
            blockComp.setScissors(0);
        }

        // 火箭：删除点击的一个格子，并按连通分量拆分
        const mapLocal = gdm.map.convertToNodeSpaceAR(cc.v2(pos.x, pos.y));
        const id = blockComp.id;
        const occ = gdm.getOccupiedCellsForId(id);

        // ---- 1×1：整块删除 ----
        if (occ.length === 1) {
            if (color2 > 0) {
                gdm.markJumpDoorAdvanceAfterEliminate();
                blockComp.setColor(color2);
            } else {
                // 先删掉占用（顺序修复）
                gdm.removeBlock(block, true);
                gdm.eraseById(id);
                if (!blockComp.hasNianheMark()) {
                    await this.delay(0.5);
                    block.removeFromParent();
                } else {
                    blockComp.playFX_nianhekuai();
                    await this.delay(0.2);
                    block.removeFromParent();
                }
                // ★ 删除后再重算 merge（如果它原本属于某个 merge 组）
                await gdm.refreshMergeAfterShapeChanged(oldMid);
                if (hadKey > 0) gdm.decrementLockAll();
                if (hadScissors > 0) gdm.decrementTangleAll(hadScissors);

                gdm.decrementUnionCountAll();
            }
            // 再结算/刷新
            let stepFailed = false;
            if (godTag <= 0) stepFailed = gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            if (color < 11) {
                gdm.hitWoodsOnEliminate();
                gdm.hitBreadsOnEliminate();
                gdm.decrementIceLevelAll();
                gdm.refreshColorDoorsAfterEliminate(color);

                gdm.tickBlockCheck();

                gdm.refreshSwapColorDoors();
                gdm.tickSwapColorDoors();
                gdm.tickShiftColorBlocks();
                gdm.tickDoorsAndCheckStuck();
            }
            if (stepFailed) {
                return;
            }
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }

        // ★ 原始块信息
        const dir = blockComp.info['dir'];
        const originCellCount = occ.length;
        const starTag = blockComp.info['starTag'] ?? 0;
        const keepDoubleColor = color2 > 0 && originCellCount > 1;

        const rows = gdm.mapData['rows'];
        const cols = gdm.mapData['cols'];
        const cell = BLOCK_SIZE;
        const left = -(cols * cell) / 2;
        const top = (rows * cell) / 2;

        let hit = occ.find(c => {
            const x0 = left + c.col * cell,
                x1 = x0 + cell;
            const y1 = top - c.row * cell,
                y0 = y1 - cell;
            return mapLocal.x >= x0 && mapLocal.x <= x1 && mapLocal.y >= y0 && mapLocal.y <= y1;
        });

        if (!hit) {
            let best: Cell | null = null,
                bestd = 1e18;
            for (const c of occ) {
                const cx = left + (c.col + 0.5) * cell;
                const cy = top - (c.row + 0.5) * cell;
                const dx = mapLocal.x - cx,
                    dy = mapLocal.y - cy;
                const d = dx * dx + dy * dy;
                if (d < bestd) {
                    bestd = d;
                    best = c;
                }
            }
            hit = best || undefined;
        }
        if (!hit) {
            GameManager.getInstance().useBagType = 0;
            return;
        }

        // 先删除原块占用
        gdm.removeBlock(block);
        gdm.eraseById(id);
        block.removeFromParent();

        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const remaining = occ.filter(c => !(c.row === hit!.row && c.col === hit!.col));
        const comps = gdm.splitIntoComponents(remaining);
        const blockMap = gdm.map.getChildByName('map');

        for (const comp of comps) {
            if (!comp.length) continue;

            const prefabName = gdm.matchShapeToPrefab(comp);

            if (prefabName) {
                const prefab = (await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    `${SpriteAtlasManager.getInstance().getPath()}Block/box/${prefabName}`,
                    cc.Prefab,
                )) as cc.Prefab;
                const node = cc.instantiate(prefab) as cc.Node;
                blockMap.addChild(node);

                let minR = 9999,
                    minC = 9999,
                    maxR = -1,
                    maxC = -1;
                for (const ccCell of comp) {
                    if (ccCell.row < minR) minR = ccCell.row;
                    if (ccCell.col < minC) minC = ccCell.col;
                    if (ccCell.row > maxR) maxR = ccCell.row;
                    if (ccCell.col > maxC) maxC = ccCell.col;
                }
                const wp = gdm.worldPosOfCellsBBox(minR, minC, maxR, maxC);
                node.setPosition(wp);

                const b = node.addComponent(GameBlock);
                b.setId(GameBlock.ID++);
                b.setPos({ x: wp.x, y: wp.y });
                b.setDir(dir);
                b.setColor(color);
                b.setTag(starTag);
                b.setPin(pinTag);
                b.setGodTag(godTag);
                b.setLightState(0);
                //b.lightStateEnabled = lightState > 0;
                // ★ 关键修复：碎块继承旧 mergeId（这样才能继续与组内其他块保持合并）
                if (oldMid > 0) b.setMergeId(oldMid);
                if (oldShiftColor > 0) b.setShiftColor(oldShiftColor);

                if (hadKey > 0) {
                    b.setKey(hadKey);
                    hadKey = 0;
                }
                if (scissorsTag > 0) {
                    b.setScissors(scissorsTag);
                    scissorsTag = 0;
                }

                if (keepDoubleColor) b.setDoubleColor(color2);

                gdm.addBlock(node);

                let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                if (!poly) poly = node.addComponent(PolyCollider2DLite);
                poly.setFromConfig(node.name as string, { syncUISize: true });

                const newId = node.getComponent(GameBlock).id;
                gdm.placeOrMovePolyWithSnap(node, poly, 0, newId);
            } else {
                for (const c of comp) {
                    const prefab = (await ResManager.getInstance().IE_GetAsset(
                        BundleName.BundleMain,
                        `${SpriteAtlasManager.getInstance().getPath()}Block/box/box1`,
                        cc.Prefab,
                    )) as cc.Prefab;
                    const node = cc.instantiate(prefab) as cc.Node;
                    blockMap.addChild(node);

                    const wp = gdm.worldPosOfCellsBBox(c.row, c.col, c.row, c.col);
                    node.setPosition(wp);

                    const b = node.addComponent(GameBlock);
                    b.setId(GameBlock.ID++);
                    b.setPos({ x: wp.x, y: wp.y });
                    b.setColor(color);
                    b.setDir(dir);
                    b.setTag(starTag);
                    b.setPin(pinTag);
                    b.setGodTag(godTag);
                    b.setLightState(0);
                    //b.lightStateEnabled = lightState > 0;
                    // ★ 同样继承旧 mergeId
                    if (oldMid > 0) b.setMergeId(oldMid);
                    if (oldShiftColor > 0) b.setShiftColor(oldShiftColor);

                    if (hadKey > 0) {
                        b.setKey(hadKey);
                        hadKey = 0;
                    }
                    if (scissorsTag > 0) {
                        b.setScissors(scissorsTag);
                        scissorsTag = 0;
                    }

                    if (keepDoubleColor) b.setDoubleColor(color2);

                    gdm.addBlock(node);

                    let poly = node.getComponent(PolyCollider2DLite) as PolyCollider2DLite;
                    if (!poly) poly = node.addComponent(PolyCollider2DLite);
                    poly.setFromConfig(node.name as string, { syncUISize: true });

                    const newId = node.getComponent(GameBlock).id;
                    gdm.placeOrMovePolyWithSnap(node, poly, 0, newId);
                }
            }
        }
        // ★ 统一重算：会按“当前占用格的贴合面”保留/拆分 merge 组
        await gdm.refreshMergeAfterShapeChanged(oldMid);
        //gdm.decrementShiftColorAll();
        gdm.tickShiftColorBlocks();
        gdm.sortAllBlocks();
        EventManager.getInstance().emit(UIEventName.GameCheck);
    }

    async playFX_daoju_chuizi({
        block,
        pos,
        effectPath = ArtPath.FX_daoju_chuizi,
        animationName = 'chuizi',
    }: DaojuEffectOptions) {
        GameManager.getInstance().useSkillAwaitTime = 3;
        const gdm = BlockManager.getInstance();
        const FX_daoju_chuizi = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            effectPath,
            cc.Prefab,
        )) as cc.Prefab;
        const node = cc.instantiate(FX_daoju_chuizi) as cc.Node;
        gdm.map.addChild(node);
        const point = block.getChildByName('point');
        if (point) {
            pos = point.convertToWorldSpaceAR(cc.v2(0, 0));
        }
        const nodePos = gdm.map.convertToNodeSpaceAR(pos);
        node.setPosition(nodePos);
        node.getComponent(cc.Animation).play(animationName);
        node.getComponent(cc.Animation).on(
            cc.Animation.EventType.FINISHED,
            () => {
                node.removeFromParent();
            },
            this,
        );

        SoundManager.Instance.PlaySound(SoundID.chuizi);
        //
        for (const b of gdm.mapBlocks) {
            const blockComp = b.getComponent(GameBlock);
            const unionLinks = blockComp.info['unionLinks'] || [];
            if (unionLinks.length > 0) {
                blockComp.startSleep(1);
            }
        }
        await this.delay(0.5);

        this.handleSkillClean(block, pos);
    }

    async handleSkillClean(block: cc.Node, pos: cc.Vec2) {
        pos.x += 0;
        GameManager.getInstance().useSkillAwaitTime = 1;
        const blockComp = block.getComponent(GameBlock);
        const iceLevel = blockComp.info['iceLevel'] ?? 0;
        const blackLevel = blockComp.info['blackLevel'] ?? 0;
        const hadKey = blockComp?.info['keyTag'] ?? 0;
        const hadScissors = blockComp?.info['scissorsTag'] ?? 0;
        const lockNum = blockComp.info['lockNum'] ?? 0;
        const secondaryColor = blockComp.info['color2'] ?? 0;
        const firstColor = blockComp.info['color'] ?? 0;
        const bombTime = blockComp.info['bombTime'] ?? 0;
        const woodHp = blockComp.info['woodHp'] ?? 0;
        const breadHp = blockComp.info['breadHp'] ?? 0;
        const godTag = blockComp.info['godTag'] ?? 0;
        const mid = blockComp.info['mergeId'] ?? 0;
        const c4Step = blockComp.info['c4Step'] ?? 0;
        const lightState = blockComp.info['lightState'] ?? 0;
        const gdm = BlockManager.getInstance();
        const shiftColor = blockComp.info['shiftColor'] ?? 0;
        if (lightState > 0) {
            blockComp.changeLightState(0);
        }
        if (shiftColor > 0) {
            gdm.markJumpDoorAdvanceAfterEliminate();
            const c = blockComp.info['color'] ?? 0;
            blockComp.setColor(shiftColor);
            blockComp.info['shiftColor'] = 0;
            block.getChildByName('item').active = true;

            gdm.refreshSwapColorDoors();
            gdm.refreshColorDoorsAfterEliminate(c);
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            await gdm.refreshMergeAfterShapeChanged(mid);
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();

            gdm.tickBlockCheck();
            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();
            return;
        }
        if (c4Step > 0) {
            //const num = Math.max(0, c4Step - 1);
            blockComp.setStepCount(0);
            return;
        }
        if (await this.tryHandleSkillUnionLock(blockComp, 1)) {
            return;
        }
        if (breadHp > 0) {
            blockComp.changeBreadHp(breadHp - 1);
            if (breadHp - 1 <= 0) {
                gdm.eraseById(blockComp.info['id']);
                await this.delay(1);
                gdm.hideBreadBlock(blockComp.info['id']);
            } else {
                gdm.sortAllBlocks();
            }

            return;
        }
        if (woodHp > 0) {
            blockComp.changeWoodHp(woodHp - 1);
            if (woodHp - 1 <= 0) {
                gdm.eraseWoodById(block);
                gdm.hideWoodBlock(blockComp.info['id']);
            } else {
                gdm.sortAllBlocks();
            }

            return;
        }
        if (bombTime > 0) {
            blockComp.setBomb(0);
            gdm.refreshMergeAfterShapeChanged(mid);
            return;
        }
        if (iceLevel > 0) {
            blockComp.changeIce(Math.max(0, iceLevel - 1));
            return;
        }
        if (blackLevel > 0) {
            blockComp.changeBlack(Math.max(0, blackLevel - 1));
            return;
        }
        // 双色块：先换第二色，块继续留场
        if (secondaryColor > 0) {
            gdm.markJumpDoorAdvanceAfterEliminate();
            gdm.refreshSwapColorDoors();
            gdm.refreshColorDoorsAfterEliminate(blockComp.info['color']);
            blockComp.setColor(secondaryColor);
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            gdm.decrementShiftColorAll();
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            gdm.decrementIceLevelAll();
            await gdm.refreshMergeAfterShapeChanged(mid);
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementUnionCountAll();

            gdm.tickBlockCheck();
            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();
            return;
        }
        if (this.cutTangleLines(1, blockComp)) {
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        if (hadScissors > 0) {
            gdm.decrementTangleAll(hadScissors);
            blockComp.setScissors(0);
        }
        if (lockNum > 0) {
            const newLockNum = Math.max(0, lockNum - 1);
            blockComp.changeLock(newLockNum);
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        gdm.removeBlock(block, true);
        gdm.eraseById(blockComp.id);
        blockComp.playFX_fensui();
        if (!blockComp.hasNianheMark()) {
            await this.delay(0.5);
            block.removeFromParent();
        } else {
            blockComp.playFX_nianhekuai();
            await this.delay(0.25);
            block.removeFromParent();
        }

        if (godTag <= 0) gdm.decrementStepCountAll();
        gdm.decrementLightStateAll();
        gdm.decrementShiftColorAll();

        if (firstColor === 11) {
            gdm.refreshTfColorBlocks();
            gdm.toggleBarrierStates();
            await gdm.refreshMergeAfterShapeChanged(mid);
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }

        //
        gdm.refreshSwapColorDoors();
        gdm.hitWoodsOnEliminate();
        gdm.hitBreadsOnEliminate();
        gdm.refreshTfColorBlocks();
        gdm.toggleBarrierStates();
        gdm.decrementIceLevelAll();
        gdm.refreshColorDoorsAfterEliminate(blockComp.info['color']);
        if (hadKey > 0) {
            gdm.decrementLockAll();
        }
        gdm.tickBlockCheck();

        gdm.tickSwapColorDoors();
        gdm.tickShiftColorBlocks();
        gdm.decrementUnionCountAll();

        await gdm.refreshMergeAfterShapeChanged(mid);
        gdm.sortAllBlocks();
        EventManager.getInstance().emit(UIEventName.GameCheck);
        await this.delay(0.5);
        gdm.tickDoorsAndCheckStuck();
        gdm.sortAllBlocks();
        return;
    }

    public async handleSkillColor(block: cc.Node, pos: cc.Vec2) {
        pos.x += 0;
        GameManager.getInstance().useSkillAwaitTime = 1;

        const blockComp = block.getComponent(GameBlock);
        if (!blockComp) return;

        const color = blockComp.info['color'] ?? 0;
        const iceLevel = blockComp.info['iceLevel'] ?? 0;
        const blackLevel = blockComp.info['blackLevel'] ?? 0;
        const lockNum = blockComp.info['lockNum'] ?? 0;
        const bombTime = blockComp.info['bombTime'] ?? 0;
        const woodHp = blockComp.info['woodHp'] ?? 0;
        const breadHp = blockComp.info['breadHp'] ?? 0;
        const tangleNum = blockComp.info['tangleNum'] ?? 0;
        const c4Step = blockComp.info['c4Step'] ?? 0;
        const shiftColor = blockComp.info['shiftColor'];
        if (shiftColor > 0) {
            BlockManager.getInstance().markJumpDoorAdvanceAfterEliminate();
            blockComp.setColor(shiftColor);
            blockComp.info['shiftColor'] = 0;
            block.getChildByName('item').active = true;
            //return;
        }
        if (c4Step > 0) {
            //const num = Math.max(0, c4Step -3);
            blockComp.setStepCount(0);
            return;
        }
        if (await this.tryHandleSkillUnionLock(blockComp, 3)) {
            return;
        }
        const gdm = BlockManager.getInstance();
        if (woodHp > 0) {
            blockComp.changeWoodHp(woodHp - 3);
            if (woodHp - 3 <= 0) {
                BlockManager.getInstance().eraseWoodById(block);
                BlockManager.getInstance().hideWoodBlock(blockComp.info['id']);
            } else {
                BlockManager.getInstance().sortAllBlocks();
            }

            return;
        }
        if (breadHp > 0) {
            blockComp.changeBreadHp(breadHp - 3);
            if (breadHp - 3 <= 0) {
                gdm.eraseById(blockComp.info['id']);
                await this.delay(1);
                gdm.hideBreadBlock(blockComp.info['id']);
            } else {
                gdm.sortAllBlocks();
            }

            return;
        }
        if (iceLevel > 0) {
            const newIceLevel = Math.max(0, iceLevel - 3);
            blockComp.changeIce(newIceLevel);
            return;
        }
        if (blackLevel > 0) {
            const newblackLevel = Math.max(0, blackLevel - 3);
            blockComp.changeBlack(newblackLevel);
            return;
        }
        if (bombTime > 0) {
            blockComp.setBomb(0);
            return;
        }
        if (lockNum > 0) {
            const newLockNum = Math.max(0, lockNum - 3);
            blockComp.changeLock(newLockNum);
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        if (tangleNum > 0) {
            this.cutTangleLinesSequential(3, blockComp);
            gdm.sortAllBlocks();
            EventManager.getInstance().emit(UIEventName.GameCheck);
            return;
        }
        gdm.refreshSwapColorDoors();
        gdm.refreshTfColorBlocks();
        gdm.toggleBarrierStates();

        const godTag = blockComp.info['godTag'];
        if (godTag > 0) {
            await this.clearGodColorBlocks(color);
        } else {
            await this.clearSameColorBlocks(color);
        }
        gdm.decrementShiftColorAll();
    }

    public async clearGodColorBlocks(color: number) {
        const gdm = BlockManager.getInstance();

        const targets = gdm.mapBlocks.filter(
            n => n && n.isValid && n.name.includes('box') && n.getComponent(GameBlock)?.info['godTag'] > 0,
        );

        if (!targets.length) return;

        // 记录哪些 mergeId 需要重建（只在“整块被移除”时需要）
        const affectedMergeIds = new Set<number>();
        const affectedUnionNodes = new Set<cc.Node>();

        // 每一次消除事件统一入口：严格同步木/冰/tick，并执行剪线/减锁次数
        const applyElimEvent = (opts: { scissorsColor?: number; keyTimes?: number }) => {
            gdm.markJumpDoorAdvanceAfterEliminate();
            // 每次消除事件：木块-1、冰层-1、门tick一次（与你“每消除一次触发一次机制”一致）
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementIceLevelAll();
            gdm.refreshColorDoorsAfterEliminate(color);
            const keyTimes = opts.keyTimes ?? 0;
            for (let i = 0; i < keyTimes; i++) {
                gdm.decrementLockAll();
            }

            const sc = opts.scissorsColor ?? 0;
            if (sc > 0) {
                // decrementTangleAll 每次只剪一根；N 次消除事件 -> 调用 N 次 -> 剪 N 根
                gdm.decrementTangleAll(sc);
            }
        };

        const nodePos = cc.v3(-50, 0);

        // 1) 命中主色 color 的块
        for (const node of targets) {
            if (!node || !node.isValid) continue;

            const blockComp = node.getComponent(GameBlock);
            if (!blockComp) continue;
            if (gdm.getWoodByID(blockComp.info['woodID'])) continue;
            if (gdm.getBreadByID(blockComp.info['breadID'])) continue;

            blockComp.startSleep(2);
            const hadKey = blockComp.info['keyTag'] ?? 0; // 约定：>0 代表一次触发
            const hadScissors = blockComp.info['scissorsTag'] ?? 0; // 约定：值是颜色
            const secondaryColor = blockComp.info['color2'] ?? 0;

            const lockNum = blockComp.info['lockNum'] ?? 0;
            const iceLevel = blockComp.info['iceLevel'] ?? 0;
            const blackLevel = blockComp.info['blackLevel'] ?? 0;
            const woodHp = blockComp.info['woodHp'] ?? 0;
            const breadHp = blockComp.info['breadHp'] ?? 0;
            const bombTime = blockComp.info['bombTime'] ?? 0;
            const tangleNum = blockComp.info['tangleNum'] ?? 0;
            const pinTag = blockComp.info['pinTag'] ?? 0;
            const godTag = blockComp.info['godTag'];
            if (godTag <= 0) continue;
            if (gdm.hasUnionLinks(node)) {
                this.decrementSkillUnion(node, 1, affectedUnionNodes);
                continue;
            }

            {
                // 非双色块：要么削弱特殊状态，要么整块消失
                if (iceLevel > 0) {
                    blockComp.setIce(iceLevel - 1);
                    blockComp.changeIce(iceLevel - 1);
                } else if (blackLevel > 0) {
                    blockComp.setBlack(blackLevel - 1);
                    blockComp.changeBlack(blackLevel - 1);
                } else if (lockNum > 0) {
                    blockComp.setLock(lockNum - 1);
                    blockComp.changeLock(lockNum - 1);
                } else if (woodHp > 0) {
                    blockComp.changeWoodHp(woodHp - 4);
                    if (woodHp - 4 <= 0) {
                        gdm.eraseWoodById(node);
                        BlockManager.getInstance().hideWoodBlock(blockComp.info['id']);
                    }
                } else if (breadHp > 0) {
                    blockComp.changeBreadHp(breadHp - 4);
                    if (breadHp - 4 <= 0) {
                        gdm.eraseById(blockComp.info['id']);
                        gdm.hideBreadBlock(blockComp.info['id']);
                    }
                } else if (bombTime > 0) {
                    blockComp.setBomb(0);
                } else if (pinTag > 0) {
                    blockComp.changePin(0);
                } else if (tangleNum > 0) {
                    for (let i = 0; i < 1; i++) {
                        blockComp.cutTangleLine();
                    }
                } else if (secondaryColor > 0) {
                    if (
                        node.getComponent(GameBlock).info['color2'] > 0 &&
                        BlockManager.getInstance().isRectInPass(node)
                    ) {
                        continue;
                    }
                    // 先触发同步逻辑（此时块仍在 mapBlocks 中也没关系，因为块不移除）
                    applyElimEvent({
                        scissorsColor: hadScissors,
                        keyTimes: hadKey > 0 ? 1 : 0,
                    });

                    // 消耗剪刀/钥匙标记（吸尘器吸剪刀/钥匙：剪刀/钥匙本身也被“吸走”）
                    if (hadScissors > 0) blockComp.setScissors(0);
                    if (hadKey > 0 && (blockComp as unknown as { setKey: (v: number) => void }).setKey)
                        (blockComp as unknown as { setKey: (v: number) => void }).setKey(0);

                    // 变为第二颜色
                    blockComp.setColor(secondaryColor);
                    gdm.decrementLightStateAll();
                    //gdm.decrementShiftColorAll();
                } else {
                    // 先做逻辑移除（关键：保证后续剪线/锁/门判断不会把这个块算进去）
                    const id = blockComp.id;
                    const mid = blockComp.info['mergeId'] ?? 0;
                    if (mid > 0) affectedMergeIds.add(mid);

                    gdm.removeBlock(node);
                    gdm.eraseById(id);

                    if (color < 11) {
                        // 触发严格同步
                        applyElimEvent({
                            scissorsColor: hadScissors,
                            keyTimes: hadKey > 0 ? 1 : 0,
                        });
                    } else {
                        gdm.reportElimination();
                    }
                    // 消耗标记
                    if (hadScissors > 0) blockComp.setScissors(0);
                    if (hadKey > 0 && (blockComp as unknown as { setKey: (v: number) => void }).setKey)
                        (blockComp as unknown as { setKey: (v: number) => void }).setKey(0);

                    // 只做表现：边移动边缩小，最后播放粘合FX（你已有 playFX_nianhekuai 会移除节点）
                    if (!blockComp.hasNianheMark()) {
                        node.zIndex = 0;
                        cc.tween(node)
                            .to(0.8, { position: nodePos, scale: 0.1 })
                            .call(() => {
                                node.removeFromParent();
                            })
                            .start();
                    } else {
                        blockComp.playFX_nianhekuai();
                        const mid = blockComp.info['mergeId'] ?? 0;
                        gdm.refreshMergeAfterShapeChanged(mid);
                        node.zIndex = 0;
                        cc.tween(node)
                            .delay(0.5)
                            .to(0.3, { position: nodePos, scale: 0.1 })
                            .call(() => {
                                node.removeFromParent();
                            })
                            .start();
                    }
                    gdm.decrementLightStateAll();
                    //gdm.decrementShiftColorAll();
                }
            }
        }

        // 3) 重建合并：只针对“整块移除”的 mergeId（双色消层不需要）
        await this.refreshSkillGroups(affectedUnionNodes, affectedMergeIds);
        if (color < 11) {
            gdm.tickBlockCheck();

            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
            gdm.tickDoorsAndCheckStuck();
        }

        gdm.sortAllBlocks();

        EventManager.getInstance().emit(UIEventName.GameCheck, {});
    }

    public async clearSameColorBlocks(color: number) {
        const gdm = BlockManager.getInstance();

        const targets = gdm.mapBlocks.filter(
            n => n && n.isValid && n.name.includes('box') && n.getComponent(GameBlock)?.info['color'] === color,
        );
        const targets2 = gdm.mapBlocks.filter(
            n => n && n.isValid && n.name.includes('box') && n.getComponent(GameBlock)?.info['color2'] === color,
        );

        if (!targets.length && !targets2.length) return;
        const woodCoveredBlockIds = new Set<number>();
        for (const block of gdm.mapBlocks) {
            if (!block || !block.isValid) continue;
            const blockComp = block.getComponent(GameBlock);
            if (!blockComp) continue;
            const woodID = blockComp.info['woodID'] ?? 0;
            if (woodID > 0 && gdm.getWoodByID(woodID)) {
                woodCoveredBlockIds.add(blockComp.id);
            }
        }

        // 记录哪些 mergeId 需要重建（只在“整块被移除”时需要）
        const affectedMergeIds = new Set<number>();
        const affectedUnionNodes = new Set<cc.Node>();

        // 每一次消除事件统一入口：严格同步木/冰/tick，并执行剪线/减锁次数
        const applyElimEvent = (opts: { scissorsColor?: number; keyTimes?: number }) => {
            gdm.markJumpDoorAdvanceAfterEliminate();
            // 每次消除事件：木块-1、冰层-1、门tick一次（与你“每消除一次触发一次机制”一致）
            gdm.hitWoodsOnEliminate();
            gdm.hitBreadsOnEliminate();
            gdm.decrementIceLevelAll();
            gdm.decrementUnionCountAll();
            gdm.refreshColorDoorsAfterEliminate(color);
            const keyTimes = opts.keyTimes ?? 0;
            for (let i = 0; i < keyTimes; i++) {
                gdm.decrementLockAll();
            }

            const sc = opts.scissorsColor ?? 0;
            if (sc > 0) {
                // decrementTangleAll 每次只剪一根；N 次消除事件 -> 调用 N 次 -> 剪 N 根
                gdm.decrementTangleAll(sc);
            }
        };

        const nodePos = cc.v3(-50, 0);

        // 1) 命中主色 color 的块
        for (const node of targets) {
            if (!node || !node.isValid) continue;

            const blockComp = node.getComponent(GameBlock);
            if (!blockComp) continue;
            if (gdm.getWoodByID(blockComp.info['woodID'])) continue;
            if (gdm.getBreadByID(blockComp.info['breadID'])) continue;

            blockComp.startSleep(2);
            const hadKey = blockComp.info['keyTag'] ?? 0; // 约定：>0 代表一次触发
            const hadScissors = blockComp.info['scissorsTag'] ?? 0; // 约定：值是颜色
            const secondaryColor = blockComp.info['color2'] ?? 0;

            const lockNum = blockComp.info['lockNum'] ?? 0;
            const iceLevel = blockComp.info['iceLevel'] ?? 0;
            const blackLevel = blockComp.info['blackLevel'] ?? 0;
            const woodHp = blockComp.info['woodHp'] ?? 0;
            const breadHp = blockComp.info['breadHp'] ?? 0;
            const bombTime = blockComp.info['bombTime'] ?? 0;
            const tangleNum = blockComp.info['tangleNum'] ?? 0;
            const pinTag = blockComp.info['pinTag'] ?? 0;
            const godTag = blockComp.info['godTag'];
            const c4Step = blockComp.info['c4Step'];
            const shiftColor = blockComp.info['shiftColor'];
            if (woodCoveredBlockIds.has(blockComp.id)) continue;
            if (shiftColor > 0) {
                blockComp.setColor(shiftColor);
                blockComp.info['shiftColor'] = 0;
                node.getChildByName('item').active = true;
                continue;
            }
            if (c4Step > 0) {
                blockComp.setStepCount(0);
                continue;
            }

            if (godTag > 0) continue;
            if (gdm.hasUnionLinks(node)) {
                this.decrementSkillUnion(node, 2, affectedUnionNodes);
                continue;
            }

            {
                // 非双色块：要么削弱特殊状态，要么整块消失
                if (iceLevel > 0) {
                    blockComp.setIce(iceLevel - 1);
                    blockComp.changeIce(iceLevel - 1);
                } else if (blackLevel > 0) {
                    blockComp.setBlack(blackLevel - 1);
                    blockComp.changeBlack(blackLevel - 1);
                } else if (lockNum > 0) {
                    blockComp.setLock(lockNum - 1);
                    blockComp.changeLock(lockNum - 1);
                } else if (woodHp > 0) {
                    blockComp.changeWoodHp(woodHp - 4);
                    if (woodHp - 4 <= 0) {
                        gdm.eraseWoodById(node);
                        BlockManager.getInstance().hideWoodBlock(blockComp.info['id']);
                    }
                } else if (breadHp > 0) {
                    blockComp.changeBreadHp(breadHp - 4);
                    if (breadHp - 4 <= 0) {
                        gdm.eraseById(blockComp.info['id']);
                        gdm.hideBreadBlock(blockComp.info['id']);
                    }
                } else if (bombTime > 0) {
                    blockComp.setBomb(0);
                } else if (pinTag > 0) {
                    blockComp.changePin(0);
                } else if (tangleNum > 0) {
                    for (let i = 0; i < 1; i++) {
                        blockComp.cutTangleLine();
                    }
                } else if (secondaryColor > 0) {
                    if (
                        node.getComponent(GameBlock).info['color2'] > 0 &&
                        BlockManager.getInstance().isRectInPass(node)
                    ) {
                        continue;
                    }
                    // 先触发同步逻辑（此时块仍在 mapBlocks 中也没关系，因为块不移除）
                    applyElimEvent({
                        scissorsColor: hadScissors,
                        keyTimes: hadKey > 0 ? 1 : 0,
                    });

                    // 消耗剪刀/钥匙标记（吸尘器吸剪刀/钥匙：剪刀/钥匙本身也被“吸走”）
                    if (hadScissors > 0) blockComp.setScissors(0);
                    if (hadKey > 0 && (blockComp as unknown as { setKey: (v: number) => void }).setKey)
                        (blockComp as unknown as { setKey: (v: number) => void }).setKey(0);

                    // 变为第二颜色
                    blockComp.setColor(secondaryColor);
                    if (godTag <= 0) gdm.decrementStepCountAll();
                    gdm.decrementLightStateAll();
                    //gdm.decrementShiftColorAll();
                } else {
                    // 先做逻辑移除（关键：保证后续剪线/锁/门判断不会把这个块算进去）
                    const id = blockComp.id;
                    const mid = blockComp.info['mergeId'] ?? 0;
                    if (mid > 0) affectedMergeIds.add(mid);

                    gdm.removeBlock(node);
                    gdm.eraseById(id);

                    if (color < 11) {
                        // 触发严格同步
                        applyElimEvent({
                            scissorsColor: hadScissors,
                            keyTimes: hadKey > 0 ? 1 : 0,
                        });
                    } else {
                        gdm.reportElimination();
                    }
                    // 消耗标记
                    if (hadScissors > 0) blockComp.setScissors(0);
                    if (hadKey > 0 && (blockComp as unknown as { setKey: (v: number) => void }).setKey)
                        (blockComp as unknown as { setKey: (v: number) => void }).setKey(0);

                    // 只做表现：边移动边缩小，最后播放粘合FX（你已有 playFX_nianhekuai 会移除节点）
                    if (!blockComp.hasNianheMark()) {
                        node.zIndex = 0;
                        cc.tween(node)
                            .to(0.8, { position: nodePos, scale: 0.1 })
                            .call(() => {
                                node.removeFromParent();
                            })
                            .start();
                    } else {
                        blockComp.playFX_nianhekuai();
                        const mid = blockComp.info['mergeId'] ?? 0;
                        gdm.refreshMergeAfterShapeChanged(mid);
                        node.zIndex = 0;
                        cc.tween(node)
                            .delay(0.5)
                            .to(0.3, { position: nodePos, scale: 0.1 })
                            .call(() => {
                                node.removeFromParent();
                            })
                            .start();
                    }
                    if (godTag <= 0) gdm.decrementStepCountAll();
                    gdm.decrementLightStateAll();
                    //gdm.decrementShiftColorAll();
                }
            }
        }

        // 2) 命中第二色 color2 的块：吸走的是“第二层颜色”，主体留场
        for (const node of targets2) {
            if (!node || !node.isValid) continue;

            const blockComp = node.getComponent(GameBlock);
            if (!blockComp) continue;
            blockComp.startSleep(2);
            if (gdm.getWoodByID(blockComp.info['woodID'])) continue;
            if (gdm.getBreadByID(blockComp.info['breadID'])) continue;
            if (node.getComponent(GameBlock).info['color2'] > 0 && BlockManager.getInstance().isRectInPass(node)) {
                continue;
            }

            const hadKey = blockComp.info['keyTag'] ?? 0;
            const hadScissors = blockComp.info['scissorsTag'] ?? 0;

            const c = blockComp.info['color'] ?? 0;
            const c2 = blockComp.info['color2'] ?? 0;
            const godTag = blockComp.info['godTag'] ?? 0;
            const c4Step = blockComp.info['c4Step'];
            if (woodCoveredBlockIds.has(blockComp.id)) continue;
            if (c4Step > 0) {
                blockComp.setStepCount(0);
                continue;
            }
            if (gdm.hasUnionLinks(node)) {
                this.decrementSkillUnion(node, 2, affectedUnionNodes);
                continue;
            }
            if (color < 11) {
                // 这是一次“消除事件”（吸走一层）
                applyElimEvent({
                    scissorsColor: hadScissors,
                    keyTimes: hadKey > 0 ? 1 : 0,
                });
            } else {
                gdm.reportElimination();
            }

            // 消耗标记
            if (hadScissors > 0) blockComp.setScissors(0);
            if (hadKey > 0 && (blockComp as unknown as { setKey: (v: number) => void }).setKey)
                (blockComp as unknown as { setKey: (v: number) => void }).setKey(0);

            // 主体留场：恢复主色
            blockComp.setColor(c);

            // 拷贝一个出来做“被吸走的那层”
            const ghost = await gdm.copyBlock(node);
            ghost.getComponent(GameBlock).setColor(c2);

            ghost.zIndex = 0;
            cc.tween(ghost)
                .to(0.8, { position: nodePos, scale: 0.1 })
                .call(() => {
                    // 这个 ghost 只是表现节点，直接销毁即可
                    ghost.removeFromParent();
                    ghost.destroy();
                })
                .start();
            if (godTag <= 0) gdm.decrementStepCountAll();
            gdm.decrementLightStateAll();
            //gdm.decrementShiftColorAll();
        }

        // 3) 重建合并：只针对“整块移除”的 mergeId（双色消层不需要）
        await this.refreshSkillGroups(affectedUnionNodes, affectedMergeIds);
        if (color < 11) {
            gdm.tickBlockCheck();

            gdm.tickSwapColorDoors();
            gdm.tickShiftColorBlocks();
        }

        gdm.sortAllBlocks();

        await this.delay(1);
        if (color < 11) {
            gdm.tickDoorsAndCheckStuck();
            gdm.sortAllBlocks();
        }
        EventManager.getInstance().emit(UIEventName.GameCheck, {});
    }

    private cutTangleLinesSequential(times: number, blockComp: GameBlock): boolean {
        let any = true;
        for (let i = 0; i < times; i++) {
            if (!blockComp.cutTangleLine()) {
                any = false;
            }
        }
        return any;
    }

    async playFX_ui_jiashibao() {
        GameManager.getInstance().useSkillAwaitTime = 3;
        GameManager.getInstance().state = GameState.Pause;

        const FX_naozhong = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_naozhong,
            cc.Prefab,
        )) as cc.Prefab;
        const node2 = cc.instantiate(FX_naozhong) as cc.Node;
        this.node.getChildByName('naozhong').addChild(node2);
        node2.getComponent(cc.Animation).play('naozhong');

        await this.delay(0.9);

        const FX_ui_jiashibao = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashibao,
            cc.Prefab,
        )) as cc.Prefab;
        const node4 = cc.instantiate(FX_ui_jiashibao) as cc.Node;
        this.node.addChild(node4);
        node4.setPosition(cc.v2(0, 0));
        node4.getComponent(cc.Animation).play('jiashi');

        await this.delay(0.1);

        node2.removeFromParent();

        const FX_xuehua = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_xuehua,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_xuehua) as cc.Node;
        this.node.getChildByName('naozhong').addChild(node3);
        node3.setPosition(cc.v2(0, 0));
        node3.setScale(1.0);
        node3.getComponent(cc.Animation).play('xiaxue');
        SoundManager.Instance.PlaySound(SoundID.iceClock);

        GameManager.getInstance().state = GameState.Start;
        this.handleSkillTime();

        await this.delay(10.0);
        node3.removeFromParent();
    }

    handleSkillTime() {
        GameManager.getInstance().useBagType = 0;
        GameManager.getInstance().coolDownTime = 10;

        this.emitUI(UIEventName.refreshBagTip);
    }

    async playFX_daoju_xichenqi({
        block,
        pos,
        effectPath = ArtPath.FX_daoju_xichenqi,
        animationName = 'xichenqi',
    }: DaojuEffectOptions) {
        GameManager.getInstance().useSkillAwaitTime = 3;
        const FX_daoju_xichenqi = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            effectPath,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_daoju_xichenqi) as cc.Node;
        this.node.getChildByName('xichenqi').addChild(node3);
        node3.setPosition(cc.v2(0, -370));
        node3.getComponent(cc.Animation).play(animationName);
        node3.getComponent(cc.Animation).on(
            'finished',
            () => {
                node3.removeFromParent();
            },
            this,
        );

        await this.delay(1.0);
        SoundManager.Instance.PlaySound(SoundID.xichengqi);
        this.handleSkillColor(block, pos);
    }

    async playFX_huojian(block: cc.Node, pos: cc.Vec2, effectPath: string = ArtPath.FX_huojian) {
        GameManager.getInstance().useSkillAwaitTime = 3;

        const gdm = BlockManager.getInstance();

        const FX_huojian = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            effectPath,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_huojian) as cc.Node;
        gdm.map.addChild(node3);

        const rect = block.getChildByName('rect');
        let nodePos = rect.convertToNodeSpaceAR(pos);
        for (const box of rect.children) {
            const rectBox = new cc.Rect(box.position.x, box.position.y, BLOCK_SIZE - 10, BLOCK_SIZE - 10);
            if (rectBox.contains(nodePos)) {
                pos = box.convertToWorldSpaceAR(cc.v2(0, 0));
                break;
            }
        }

        nodePos = gdm.map.convertToNodeSpaceAR(pos);
        node3.setPosition(nodePos);
        node3.getComponent(cc.Animation).play('huojian2');

        await this.delay(0.5);
        SoundManager.Instance.PlaySound(SoundID.rocketBomb);
        await this.delay(0.5);

        this.handleSkillRocket(block, pos);

        await this.delay(0.1);
        node3.removeFromParent();

        const FX_ui_baozha = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_baozha,
            cc.Prefab,
        )) as cc.Prefab;
        const node4 = cc.instantiate(FX_ui_baozha) as cc.Node;
        gdm.map.addChild(node4);
        node4.setScale(0.8);
        node4.setPosition(cc.v2(nodePos.x, nodePos.y));
        node4.getComponent(cc.Animation).play('baozha');
        node4.getComponent(cc.Animation).on(
            'finished',
            () => {
                node4.removeFromParent();
            },
            this,
        );

        await this.delay(0.6);
        const FX_baozhayin = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_baozhayin,
            cc.Prefab,
        )) as cc.Prefab;
        const node5 = cc.instantiate(FX_baozhayin) as cc.Node;
        gdm.map.addChild(node5);
        node5.setScale(0.8);
        node5.setPosition(cc.v2(nodePos.x, nodePos.y - 10));
        node5.getComponent(cc.Animation).play('baozhayin');
        node5.getComponent(cc.Animation).on(
            'finished',
            () => {
                node5.removeFromParent();
            },
            this,
        );
    }

    clearSelectBlocks() {
        for (const block of BlockManager.getInstance().mapBlocks) {
            if (!block.name.startsWith('box')) {
                continue;
            }
            block.getComponent(GameBlock).setSelect(false);
        }

        const miaozhuiParent = this.node.getChildByName('map').getChildByName('miaozhuiParent');
        miaozhuiParent.removeAllChildren();
    }

    public useSkill(block: cc.Node, pos: cc.Vec2) {
        const gameBlock = block && block.isValid ? block.getComponent(GameBlock) : null;
        if (
            gameBlock &&
            (Number(gameBlock.info['flowerLockID']) > 0 || Number(gameBlock.info['flowerLockColor']) > 0)
        ) {
            return;
        }
        this.clearSelectBlocks();
        this.curBlcok = block;
        this.curPos = cc.v3(pos.x, pos.y);
        GameManager.getInstance().useSkillAwaitTime = 1;
        util.Log('1GameManager.getInstance().useBagType=', GameManager.getInstance().useBagType);
        if (GameManager.getInstance().useBagType === GameMagic.Time) {
            GameManager.getInstance().reportNew.Field3++;
            this.playFX_ui_jiashibao();
        } else if (GameManager.getInstance().useBagType === GameMagic.Color) {
            HttpManager.Instance.request<ShopBuyPowerRequest, StageBuyResponse>(
                {
                    msgId: NetRequestCode.stageUse,
                    param: {
                        'id':
                            PlayerManager.getInstance().type === GameType.Stage
                                ? StageSkillItemID[GameMagic.Color]
                                : Items.Vacuum,
                        'count': 1,
                    },
                },
                this._onStageBuySuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        } else if (GameManager.getInstance().useBagType === GameMagic.Clean) {
            HttpManager.Instance.request<ShopBuyPowerRequest, StageBuyResponse>(
                {
                    msgId: NetRequestCode.stageUse,
                    param: {
                        'id':
                            PlayerManager.getInstance().type === GameType.Stage
                                ? StageSkillItemID[GameMagic.Clean]
                                : Items.Hammer,
                        'count': 1,
                    },
                },
                this._onStageBuySuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        } else if (GameManager.getInstance().useBagType === GameMagic.Rocket) {
            HttpManager.Instance.request<ShopBuyPowerRequest, StageBuyResponse>(
                {
                    msgId: NetRequestCode.stageUse,
                    param: {
                        'id':
                            PlayerManager.getInstance().type === GameType.Stage
                                ? StageSkillItemID[GameMagic.Rocket]
                                : Items.Rocket,
                        'count': 1,
                    },
                },
                this._onStageBuySuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        }
    }

    private _setStageShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
        GameManager.getInstance().useBagType = 0;
        this.clearSelectBlocks();

        this.emitUI(UIEventName.refreshBagTip);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
    }

    private _onStageBuySuccess(data: ShopBuyPowerRequest) {
        if (data['id'] && data['count'] !== undefined) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
            PlayerManager.getInstance().setItems(data['id'], data['count']);
        }

        const isStageMode = PlayerManager.getInstance().type === GameType.Stage;
        util.Log('2GameManager.getInstance().useBagType=', GameManager.getInstance().useBagType);
        if (GameManager.getInstance().useBagType === GameMagic.Time) {
            GameManager.getInstance().reportNew.Field3++;
            this.playFX_ui_jiashibao();
        } else if (GameManager.getInstance().useBagType === GameMagic.Color) {
            GameManager.getInstance().reportNew.Field6++;
            if (isStageMode) {
                this.playFX_daoju_xichenqi({
                    block: this.curBlcok,
                    pos: cc.v2(this.curPos.x, this.curPos.y),
                    effectPath: ArtPath.FX_daoju_xichenqi2,
                    animationName: 'xichenqi2',
                });
            } else {
                this.playFX_daoju_xichenqi({
                    block: this.curBlcok,
                    pos: cc.v2(this.curPos.x, this.curPos.y),
                });
            }
        } else if (GameManager.getInstance().useBagType === GameMagic.Clean) {
            GameManager.getInstance().reportNew.Field5++;
            if (isStageMode) {
                this.playFX_daoju_chuizi({
                    block: this.curBlcok,
                    pos: cc.v2(this.curPos.x, this.curPos.y),
                    effectPath: ArtPath.FX_daoju_chuizi2,
                    animationName: 'chuizi2',
                });
            } else {
                this.playFX_daoju_chuizi({
                    block: this.curBlcok,
                    pos: cc.v2(this.curPos.x, this.curPos.y),
                });
            }
        } else if (GameManager.getInstance().useBagType === GameMagic.Rocket) {
            GameManager.getInstance().reportNew.Field4++;
            this.curBlcok.getComponent(GameBlock).startSleep(2);
            if (isStageMode) {
                this.playFX_huojian(this.curBlcok, cc.v2(this.curPos.x, this.curPos.y), ArtPath.FX_huojian3);
            } else {
                this.playFX_huojian(this.curBlcok, cc.v2(this.curPos.x, this.curPos.y), ArtPath.FX_huojian2);
            }
        }

        GameManager.getInstance().useBagType = 0;
        this.emitUI(UIEventName.refreshBagTip);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
    }
}
