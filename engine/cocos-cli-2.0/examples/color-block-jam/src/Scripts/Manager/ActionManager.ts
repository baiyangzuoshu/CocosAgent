import { EventManager } from '../../FrameWork/manager/EventManager';
import { util } from '../../FrameWork/Utils/util';
import { BLOCK_SIZE, UIEventName } from '../Constant';
import { GameBlock } from '../Game/GameBlock';
import { type DoorInfo } from '../types';
import { BlockManager } from './BlockManager';
import GameManager from './GameManager';
import SpriteAtlasManager from './SpriteAtlasManager';

const MOVE_DIR_UP = 1;
const MOVE_DIR_DOWN = 2;
const MOVE_DIR_LEFT = 3;
const MOVE_DIR_RIGHT = 4;

export default class ActionManager {
    public static instance: ActionManager;
    public static getInstance(): ActionManager {
        if (ActionManager.instance == null) {
            ActionManager.instance = new ActionManager();
        }
        return ActionManager.instance;
    }

    /**
     * 改为：图块向出口移动，同时 mask 缩短（直线、同步）
     * - 只做这一件事：position tween + mask size tween
     * - 修复：移动距离小于 mask 缩短长度时，视觉上会“mask缩完但块还没移动多少”
     */
    playEliminateAnim(
        type: number,
        data: {
            id: number;
            block: cc.Node;
            door: DoorInfo;
            moveDir: number;
            duration: number;
            fxPath: string;
            angle: number;
            node: cc.Node;
            doorColor: number;
        },
    ): Promise<void> {
        const { block, door, moveDir, duration } = data;

        return new Promise(resolve => {
            if (!block || !block.isValid) return resolve();
            if (!door || !door.node || !door.node.isValid) return resolve();
            if (!block.parent) return resolve();

            cc.Tween.stopAllByTarget(block);

            block.zIndex = 0;

            const originParent = block.parent;

            // ====== 方向 -> Mask 锚点（你指定的规则）======
            const w = block.width;
            const h = block.height;
            let ax = 0.5,
                ay = 0.5;
            let delayTime = 0.07;
            if (w > BLOCK_SIZE * 2 || h > BLOCK_SIZE * 2) {
                delayTime = 0;
            }

            if (moveDir === MOVE_DIR_RIGHT) {
                ax = 0;
                ay = 0.5;
            } else if (moveDir === MOVE_DIR_LEFT) {
                ax = 1;
                ay = 0.5;
            } else if (moveDir === MOVE_DIR_DOWN) {
                ax = 0.5;
                ay = 1;
            } else if (moveDir === MOVE_DIR_UP) {
                ax = 0.5;
                ay = 0;
            }
            // block anchor（用于补偿）
            const bax =
                (block as unknown as { anchorX: number }).anchorX != null
                    ? (block as unknown as { anchorX: number }).anchorX
                    : 0.5;
            const bay =
                (block as unknown as { anchorY: number }).anchorY != null
                    ? (block as unknown as { anchorY: number }).anchorY
                    : 0.5;

            // block 当前 position 是以自身 anchor 为参考点，先算“中心点”更稳
            const blockPos = block.getPosition().clone();
            const centerX = blockPos.x + (0.5 - bax) * w;
            const centerY = blockPos.y + (0.5 - bay) * h;

            // ====== Mask 容器（maskWrap）======
            const maskWrap = new cc.Node('ElimMaskWrap');
            maskWrap.parent = originParent;
            maskWrap.zIndex = 0;

            if ((maskWrap as unknown as { setAnchorPoint: (ax: number, ay: number) => void }).setAnchorPoint) {
                (maskWrap as unknown as { setAnchorPoint: (ax: number, ay: number) => void }).setAnchorPoint(ax, ay);
            } else {
                (maskWrap as unknown as { anchorX: number }).anchorX = ax;
                (maskWrap as unknown as { anchorY: number }).anchorY = ay;
            }

            maskWrap.width = w;
            maskWrap.height = h;

            // 让 maskWrap 的中心对齐到 block 的中心（由 ax/ay 推回 wrap 的 position）
            const wrapStartX = centerX + (ax - 0.5) * w;
            const wrapStartY = centerY + (ay - 0.5) * h;
            maskWrap.setPosition(cc.v3(wrapStartX, wrapStartY, 0));

            const mask = maskWrap.addComponent(cc.Mask);
            mask.type = cc.Mask.Type.RECT;

            // reparent block 到 maskWrap，并补偿 local，保证视觉不跳
            block.parent = maskWrap;
            block.setPosition(cc.v3((bax - ax) * w, (bay - ay) * h, 0));

            // block 最终移除后清理 maskWrap
            maskWrap.once(
                cc.Node.EventType.CHILD_REMOVED,
                () => {
                    if (!maskWrap || !maskWrap.isValid) return;
                    if (maskWrap.childrenCount === 0) {
                        maskWrap.removeFromParent();
                        maskWrap.destroy();
                    }
                },
                this,
            );

            // ====== 计算直线运动目标（仍然只沿轴）======
            const doorWorld2D = door.node.convertToWorldSpaceAR(cc.v2(0, 0));
            const doorLocal2D = originParent.convertToNodeSpaceAR(doorWorld2D);

            let targetCenterX: number;
            let targetCenterY: number;

            if (moveDir === MOVE_DIR_LEFT || moveDir === MOVE_DIR_RIGHT) {
                targetCenterX = doorLocal2D.x;
                targetCenterY = centerY;
            } else if (moveDir === MOVE_DIR_UP || moveDir === MOVE_DIR_DOWN) {
                targetCenterY = doorLocal2D.y;
                targetCenterX = centerX;
            } else {
                targetCenterX = doorLocal2D.x;
                targetCenterY = doorLocal2D.y;
            }

            const wrapEndX = targetCenterX; //+ (ax - 0.5) * w;
            const wrapEndY = targetCenterY; //+ (ay - 0.5) * h;
            const dur = Math.max(0.05, duration || 0.25);

            // ====== 关键：靠近出口再开始缩减（“一边移动一边消除”）======
            // 从 70% 开始吞噬，最后 30% 才缩减（你可调这个比例）
            // ====== 同时移动 + 同时缩短（全程并行）======
            const MIN_LEN = 1;

            // 停掉旧 tween（针对 maskWrap）
            cc.Tween.stopAllByTarget(maskWrap);

            if (type === 1) this.removeEliminateFx(data);
            else this.removeEliminateFx2(data);

            let done = 0;
            const finish = () => {
                done++;
                if (done < 2) return;

                if (type === 1) this.handleFx(data);
                else this.handleFx2(data);

                resolve();
            };

            // 1) 全程直线移动
            cc.tween(maskWrap)
                .to(dur, { position: cc.v3(wrapEndX, wrapEndY, 0) }, { easing: 'linear' })
                .call(finish)
                .start();

            // 2) 全程同步缩短（没有 delay）
            const sizeTo: { width?: number; height?: number } = {};
            if (moveDir === MOVE_DIR_LEFT || moveDir === MOVE_DIR_RIGHT) {
                sizeTo.width = MIN_LEN; // 横向移动：缩宽度
            } else if (moveDir === MOVE_DIR_UP || moveDir === MOVE_DIR_DOWN) {
                sizeTo.height = MIN_LEN; // 纵向移动：缩高度
            } else {
                sizeTo.width = MIN_LEN;
                sizeTo.height = MIN_LEN;
            }

            cc.tween(maskWrap)
                .to(dur - delayTime, sizeTo, { easing: 'linear' })
                .call(finish)
                .start();
        });
    }

    async removeEliminateFx(data: {
        id: number;
        block: cc.Node;
        door: DoorInfo;
        moveDir: number;
        duration: number;
        fxPath: string;
        angle: number;
        node: cc.Node;
        doorColor: number;
    }) {
        const { door, fxPath, angle, node, doorColor } = data;
        const FX = SpriteAtlasManager.getInstance().ArtData.get(fxPath);
        if (!FX) {
            util.Log('FX not found:', fxPath);
            return;
        }

        const fxNode = cc.instantiate(FX);
        fxNode.parent = door.node;
        fxNode.setPosition(door.node.getComponent(GameBlock)?.narrow?.fxPosition(door) ?? cc.v3(0, 0, 0));
        fxNode.angle = angle;
        if (node.getComponent(GameBlock).info['godTag'] > 0) return;

        // —— 安全：lizi 或 ParticleSystem 可能不存在，避免崩溃
        const lizi = fxNode.getChildByName('lizi');
        const ps = lizi ? lizi.getComponent(cc.ParticleSystem) : null;
        if (ps) {
            ps.spriteFrame = SpriteAtlasManager.getInstance().fangkuaiSpriteAtlas.getSpriteFrame(`${doorColor}`);
        }
    }

    handleFx(data: {
        id: number;
        block: cc.Node;
        door: DoorInfo;
        moveDir: number;
        duration: number;
        fxPath: string;
        angle: number;
        node: cc.Node;
    }) {
        const { node } = data;
        const blockComp = node.getComponent(GameBlock);
        const gdm = BlockManager.getInstance();
        const mid = blockComp.info['mergeId'] ?? 0;
        node.destroy();

        gdm.tickBlockCheck();

        gdm.tickSwapColorDoors();
        gdm.tickShiftColorBlocks();
        gdm.tickDoorsAndCheckStuck();
        gdm.refreshMergeAfterShapeChanged(mid);

        GameManager.getInstance().moveBlockID = -999999;
        EventManager.getInstance().emit(UIEventName.GameCheck, {});
    }

    handleFx2(data: {
        id: number;
        block: cc.Node;
        door: DoorInfo;
        moveDir: number;
        duration: number;
        fxPath: string;
        angle: number;
        node: cc.Node;
    }) {
        const { block } = data;
        // 复制体：移除并销毁，避免泄漏
        block.destroy();

        EventManager.getInstance().emit(UIEventName.GameCheck, {});
        GameManager.getInstance().moveBlockID = -999999;
    }

    removeEliminateFx2(data: {
        id: number;
        block: cc.Node;
        door: DoorInfo;
        moveDir: number;
        duration: number;
        fxPath: string;
        angle: number;
        node: cc.Node;
    }) {
        const { door, fxPath, angle } = data;
        const FX = SpriteAtlasManager.getInstance().ArtData.get(fxPath);
        if (!FX) {
            util.Log('FX not found:', fxPath);
            return;
        }

        const fxNode = cc.instantiate(FX);
        fxNode.parent = door.node;
        fxNode.setPosition(door.node.getComponent(GameBlock)?.narrow?.fxPosition(door) ?? cc.v3(0, 0, 0));
        fxNode.angle = angle;

        // —— 安全：lizi 或 ParticleSystem 可能不存在，避免崩溃
        const lizi = fxNode.getChildByName('lizi');
        const ps = lizi ? lizi.getComponent(cc.ParticleSystem) : null;
        if (ps) {
            ps.spriteFrame = SpriteAtlasManager.getInstance().fangkuaiSpriteAtlas.getSpriteFrame(`${door.color}`);
        }
    }
}
