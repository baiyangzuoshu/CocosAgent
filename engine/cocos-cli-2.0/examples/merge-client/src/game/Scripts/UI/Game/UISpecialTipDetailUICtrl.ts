import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ChessType, ItemCate, Items, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import { type tbchess } from '../../Config/types';
import { ArtPath } from '../../Config/ArtPath';
import { UIEventName } from '../../Config/UIEventName';

type SpecialTipItem = {
    next?: number;
    update?: number;
};

type SpecialTipAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
    _clips?: cc.AnimationClip[];
};

type SpecialTipAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
};

interface ResetSpecialTipLoopViewData {
    item1Node: cc.Node;
    item2Node: cc.Node;
    item3Node: cc.Node;
    item1StartPos: cc.Vec2;
}

/** 特殊道具详情弹窗：展示道具说明、棋盘持有数量，以及合成/解冻演示动画。 */
export default class UISpecialTipDetailUICtrl extends UIComponent {
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表 map
    private TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBoardData(); //棋盘表
    private TbChess = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess(); //棋子表map
    private TbChessList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChessList(); //棋子表 数组
    /** 基础详情的模板节点（从 UI 层级中取） */
    private basePrefab!: cc.Node;
    /** 特殊提示页循环动画的 tween 状态，避免重复启动或销毁后残留。 */
    private specialTipLoopState: { progress: number } | null = null;
    /** item1 滑向 item2 的动画时长，单位秒。 */
    private readonly specialTipSlideDuration = 0.8;
    /** item3 展示停留时长，单位秒。 */
    private readonly specialTipResultDuration = 1.2;
    private readonly specialTipEffectReplayDelay = 1;
    private specialTipEffectToken = 0;
    private specialTipEffectNode?: cc.Node;
    /** 游戏运行数据，用于统计棋盘上当前道具数量。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    private setBaseItemState(itemNode: cc.Node, isUnlocked: boolean, isLastItem: boolean) {
        const unlockNode = itemNode.getChildByName('unLock');
        const lockNode = itemNode.getChildByName('lock');
        const lockMaxNode = itemNode.getChildByName('lockMax');
        const baseNode = unlockNode?.getChildByName('basebg') || unlockNode?.getChildByName('base');
        const baseMaxNode = unlockNode?.getChildByName('baseMax');

        if (unlockNode) {
            unlockNode.active = isUnlocked;
        }
        if (lockNode) {
            lockNode.active = !isUnlocked && !isLastItem;
        }
        if (lockMaxNode) {
            lockMaxNode.active = !isUnlocked && isLastItem;
        }
        if (baseNode) {
            baseNode.active = !isLastItem;
        }
        if (baseMaxNode) {
            baseMaxNode.active = isLastItem;
        }
    }

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.AddButtonListener('btn_close', this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        if (!this.basePrefab) {
            this.basePrefab = this.getChildByUrl('bg/Base/groupG/item');
            this.basePrefab.removeFromParent();
            this.basePrefab.active = false;
        }
    }

    /** 初始化当前特殊道具的图标、说明、持有数量，并按道具类型决定是否播放演示动画。 */
    initData(data: { id: number; text: string; max?: number; type?: number }) {
        const { id, text, max, type } = data;
        const tbItem = this.TbItem.get(data.id);
        const tbChess = this.TbChess.get(data.id);
        const isShears = id === Items.shears;
        const isUniversal = id === Items.universal;
        const isIce = type === ChessType.ice || tbItem?.cate === ItemCate.Ice;
        const isSand = tbItem?.cate === ItemCate.Sand;
        this.getChildByUrl('bg/Base/title/level').getComponent(cc.Label).string = `等级${tbChess?.level || 1}`;
        this.getChildByUrl('text/titleLabel').getComponent(cc.Label).string =
            tbChess?.name ?? this.TbItem.get(data.id)?.name ?? '道具详情';
        this.getChildByUrl('bg/text').getComponent(cc.RichText).string = text;
        const document = this.TbItem.get(id)?.document;
        const atlas = this.getItemAtlas(document);
        if (atlas) {
            this.getChildByUrl('bg/Base/groupH/item/icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                `${id}`,
            );
        }
        const idArr = this.gameModel.maps.filter(vv => {
            const x = Number(this.TbBoardData.get(vv['guid'])?.pos.split('-')[1] ?? 0);
            const y = Number(this.TbBoardData.get(vv['guid'])?.pos.split('-')[0] ?? 0);
            const mask = this.gameModel.getBoard()[y][x].mask;
            return mask === 0 && vv['id'] === id;
        });

        this.getChildByUrl('bg/Base/groupH/item/numBg').active = idArr.length > 0;
        this.getChildByUrl('bg/Base/groupH/item/numBg/num').getComponent(cc.Label).string = idArr.length.toString();
        // 冰冻、剪刀、万能宝石在 Mp4/item 下各自只展示一个演示节点。
        this.getChildByUrl('bg/Base/groupH/item/ice').active = isIce;
        this.stopSpecialTipLoop();
        if (isShears) {
            this.setMp4ItemMode('shears');
        } else if (isUniversal) {
            this.setMp4ItemMode('universal');
        } else if (isIce) {
            this.setMp4ItemMode('ice');
            this.setIceSpecialTipIcons(id);
            this.startSpecialTipLoop();
        } else if (isSand) {
            this.setMp4ItemMode('sand');
        } else {
            this.setMp4ItemMode('bg');
        }

        if (isSand && max !== undefined) {
            this.getChildByUrl('bg/Base/groupH').active = false;
            this.getChildByUrl('bg/Base/groupG').active = true;
            const groupNum = tbChess?.subseries;
            const newChessList = this.TbChessList.filter(v => v.subseries === groupNum);
            newChessList.forEach((v: tbchess, index: number) => {
                const newNode = cc.instantiate(this.basePrefab);
                const isUnlocked = v.level <= max;
                this.setBaseItemState(newNode, isUnlocked, index === newChessList.length - 1);
                if (isUnlocked) {
                    const document = this.TbItem.get(v.id)?.document;
                    const newUnLock = newNode.getChildByName('unLock');
                    newUnLock.getChildByName('selected').active = v.id === data.id;
                    const atlas = this.getItemAtlas(document);
                    if (atlas) {
                        newUnLock.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                            `${v.id}`,
                        );
                    }
                    const idArr = this.gameModel.maps.filter(vv => {
                        const x = Number(this.TbBoardData.get(vv['guid'])?.pos.split('-')[1] ?? 0);
                        const y = Number(this.TbBoardData.get(vv['guid'])?.pos.split('-')[0] ?? 0);
                        const mask = this.gameModel.getBoard()[y][x].mask;
                        return mask === 0 && vv['id'] === v.id;
                    });

                    newUnLock.getChildByName('numBg').active = idArr.length > 0;
                    newUnLock.getChildByName('numBg').getChildByName('num').getComponent(cc.Label).string =
                        idArr.length.toString();
                }
                newNode.active = true;
                if (newChessList.length > 4) {
                    this.getChildByUrl('bg/Base/groupG').active = true;
                    this.getChildByUrl('bg/Base/groupG').addChild(newNode);
                } else {
                    this.getChildByUrl('bg/Base/groupH').active = true;
                    this.getChildByUrl('bg/Base/groupH').addChild(newNode);
                }
            });
        }
    }

    /** 根据道具配置里的 document 字段获取对应图集，缺省使用 synitem1。 */
    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    private setMp4ItemMode(mode: 'bg' | 'ice' | 'shears' | 'universal' | 'sand') {
        const bgNode = this.getChildByUrl('bg/Mp4/item/bg');
        bgNode.active = mode === 'bg' || mode === 'ice';
        bgNode.children.forEach(child => {
            child.active = false;
        });
        this.clearSpecialTipEffect();
        if (mode === 'shears') {
            this.showSpecialTipEffect(ArtPath['FX_jiandaotanchuang'].path);
        } else if (mode === 'universal') {
            this.showSpecialTipEffect(ArtPath['FX_wannengtanchuang'].path);
        } else if (mode === 'sand') {
            this.showSpecialTipEffect(ArtPath['FX_shaloutanchuang'].path);
        }
    }

    private setIceSpecialTipIcons(itemId: number) {
        const nextItemId = this.getItemNextId(itemId);
        this.setSpecialTipItemIcon(this.getChildByUrl('bg/Mp4/item/bg/item1'), itemId);
        this.setSpecialTipItemIcon(this.getChildByUrl('bg/Mp4/item/bg/item2'), itemId);
        this.setSpecialTipItemIcon(this.getChildByUrl('bg/Mp4/item/bg/item3'), nextItemId || itemId);
    }

    private getItemNextId(itemId: number) {
        const tbItem = this.TbItem.get(itemId);
        const item = tbItem as SpecialTipItem | undefined;
        const next = Number(item?.next ?? item?.update ?? 0);
        return next > 0 ? next : 0;
    }

    private setSpecialTipItemIcon(itemNode: cc.Node, itemId: number) {
        if (!itemNode || !cc.isValid(itemNode) || !itemId) {
            return;
        }
        const iconNode = itemNode.getChildByName('icon');
        const sprite = iconNode?.getComponent(cc.Sprite);
        if (!sprite) {
            return;
        }

        const tbItem = this.TbItem.get(itemId);
        const atlas = this.getItemAtlas(tbItem?.document);
        const spriteFrame = atlas?.getSpriteFrame(`${itemId}`);
        if (spriteFrame) {
            sprite.spriteFrame = spriteFrame;
        }
    }

    private getSpecialTipEffectRoot() {
        return this.getChildByUrl('bg/Mp4/item/effect');
    }

    private clearSpecialTipEffect() {
        this.specialTipEffectToken++;
        if (this.specialTipEffectNode && cc.isValid(this.specialTipEffectNode)) {
            GameBoardEffect.putPooledPrefabEffect(this.specialTipEffectNode);
        }
        this.specialTipEffectNode = undefined;
        const effectRoot = this.getSpecialTipEffectRoot();
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, ArtPath['FX_jiandaotanchuang'].path);
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, ArtPath['FX_wannengtanchuang'].path);
        GameBoardEffect.stopPooledPrefabEffect(effectRoot, ArtPath['FX_shaloutanchuang'].path);
        effectRoot.active = false;
    }

    private showSpecialTipEffect(prefabPath: string) {
        const effectRoot = this.getSpecialTipEffectRoot();
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        const token = ++this.specialTipEffectToken;
        effectRoot.active = true;
        GameBoardEffect.getPooledPrefabEffect({
            prefabPath,
            parent: effectRoot,
            retainInAllModes: true,
        }).then(effectNode => {
            if (
                !effectNode ||
                !cc.isValid(effectNode) ||
                this.specialTipEffectToken !== token ||
                !cc.isValid(effectRoot)
            ) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            this.specialTipEffectNode = effectNode;
            effectNode.setPosition(0, 0);
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.playSpecialTipEffectOnce(effectNode, token);
        });
    }

    private playSpecialTipEffectOnce(effectNode: cc.Node, token: number) {
        if (!effectNode || !cc.isValid(effectNode) || this.specialTipEffectToken !== token) {
            return;
        }
        effectNode.active = true;
        effectNode.opacity = 255;
        effectNode.setPosition(0, 0);
        this.resetSpecialTipEffectParticles(effectNode);
        const duration = this.playSpecialTipEffectAnimation(effectNode, 1);
        this.scheduleOnce(() => {
            if (!cc.isValid(effectNode) || this.specialTipEffectToken !== token) {
                return;
            }
            effectNode.active = false;
            this.scheduleOnce(() => {
                this.playSpecialTipEffectOnce(effectNode, token);
            }, this.specialTipEffectReplayDelay);
        }, duration);
    }

    private resetSpecialTipEffectParticles(effectNode: cc.Node) {
        effectNode.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.node.active = true;
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private playSpecialTipEffectAnimation(effectNode: cc.Node, fallbackDuration: number) {
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            return fallbackDuration;
        }
        anim.stop();
        const runtimeAnimation = anim as SpecialTipAnimation;
        const defaultClip = runtimeAnimation.defaultClip;
        const clips = typeof anim.getClips === 'function' ? anim.getClips() : runtimeAnimation._clips;
        const clipName = defaultClip?.name || clips?.find(clip => !!clip)?.name || '';
        const state = clipName ? anim.play(clipName) : anim.play();
        if (!state) {
            return fallbackDuration;
        }
        state.wrapMode = cc.WrapMode.Normal;
        const runtimeState = state as SpecialTipAnimationState;
        const duration = Number(runtimeState.duration || defaultClip?.duration || 0);
        const speed = Math.abs(Number(runtimeState.speed || 1)) || 1;
        return duration > 0 ? duration / speed + 0.05 : fallbackDuration;
    }

    /**
     * 启动特殊提示里的循环演示动画：
     * item1 滑到 item2 位置后，切换显示 item3，然后复位继续下一轮。
     */
    private startSpecialTipLoop() {
        const item1Node = this.getChildByUrl('bg/Mp4/item/bg/item2');
        const item2Node = this.getChildByUrl('bg/Mp4/item/bg/item1');
        const item3Node = this.getChildByUrl('bg/Mp4/item/bg/item3');
        const item1Parent = item1Node?.parent;
        if (!item1Node || !item2Node || !item3Node || !item1Parent) return;

        const item1StartPos = item1Node.getPosition();
        const item2TargetPos = this.getNodePositionInTargetParent(item2Node, item1Parent);
        this.stopSpecialTipLoop();
        this.resetSpecialTipLoopView({ item1Node, item2Node, item3Node, item1StartPos });
        this.specialTipLoopState = { progress: 0 };

        cc.tween(this.specialTipLoopState)
            .call(() => {
                if (!cc.isValid(item1Node) || !cc.isValid(item2Node) || !cc.isValid(item3Node)) return;
                this.resetSpecialTipLoopView({ item1Node, item2Node, item3Node, item1StartPos });
            })
            .to(
                this.specialTipSlideDuration,
                { progress: 1 },
                {
                    easing: 'sineInOut',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const next = start + (end - start) * ratio;
                        if (cc.isValid(item1Node)) {
                            const posX = item1StartPos.x + (item2TargetPos.x - item1StartPos.x) * next;
                            const posY = item1StartPos.y + (item2TargetPos.y - item1StartPos.y) * next;
                            item1Node.setPosition(posX, posY);
                        }
                        return next;
                    },
                },
            )
            .call(() => {
                if (!cc.isValid(item1Node) || !cc.isValid(item2Node) || !cc.isValid(item3Node)) return;
                item1Node.active = false;
                item2Node.active = false;
                item3Node.active = true;
                if (this.specialTipLoopState) {
                    this.specialTipLoopState.progress = 0;
                }
            })
            .delay(this.specialTipResultDuration)
            .union()
            .repeatForever()
            .start();
    }

    /** 停止特殊提示循环动画，避免重复 tween 叠加。 */
    private stopSpecialTipLoop() {
        if (!this.specialTipLoopState) return;
        cc.Tween.stopAllByTarget(this.specialTipLoopState);
        this.specialTipLoopState = null;
    }

    /** 将特殊提示节点恢复到每轮动画的起始显示状态。 */
    private resetSpecialTipLoopView(data: ResetSpecialTipLoopViewData): void {
        const { item1Node, item2Node, item3Node, item1StartPos } = data;
        item1Node.active = true;
        item2Node.active = true;
        item3Node.active = false;
        item1Node.setPosition(item1StartPos);
    }

    /** 计算节点在目标父节点坐标系中的位置，便于跨层级对齐。 */
    private getNodePositionInTargetParent(node: cc.Node, targetParent: cc.Node) {
        const worldPos = node.parent ? node.parent.convertToWorldSpaceAR(node.getPosition()) : node.getPosition();
        return targetParent.convertToNodeSpaceAR(worldPos);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 组件销毁时停止循环 tween，避免关闭界面后仍持有节点引用。 */
    onDestroy() {
        this.stopSpecialTipLoop();
        this.clearSpecialTipEffect();
        if (this.basePrefab && cc.isValid(this.basePrefab)) {
            this.basePrefab.destroy();
        }
        super.onDestroy();
    }

    /** 关闭特殊道具详情弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.stopSpecialTipLoop();
        const closeNode = this.node;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UISpecialTipDetail);
            if (cc.isValid(closeNode)) {
                closeNode.destroy();
            }
        }, closeNode);
    }
}
