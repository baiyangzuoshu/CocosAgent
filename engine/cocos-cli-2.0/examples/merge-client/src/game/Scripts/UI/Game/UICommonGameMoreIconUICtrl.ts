import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIAnimationUtil from '../Util/UIAnimationUtil';

type CommonGameMoreIconData = {
    node: cc.Node;
    destNode?: cc.Node;
    EffectPath?: string;
    effectPath?: string;
    trailEffectPath?: string;
    copyNode?: cc.Node;
    scaleMultiplier?: number;
    startDelay?: number;
    flightDuration?: number;
    num?: number;
    skipFireReward?: boolean;
    sequential?: boolean;
    sequentialInterval?: number;
    dynamicSourcePosition?: boolean;
    // 公共奖励始终使用完整特效，并在切换档位时继续播放。
    retainInAllModes?: boolean;
    // 公共奖励流程自行刷新数量，这里仍保留棋盘目标的缩放反馈。
    skipResourceItemsRefresh?: boolean;
    effects?: CommonGameMoreIconEffectData[];
    onCreated?: () => void;
    onAllStarted?: () => void;
    onFinished?: () => void;
    callback?: () => void;
};

type CommonGameMoreIconEffectData = {
    destNode: cc.Node;
    sourceNode?: cc.Node;
    EffectPath?: string;
    effectPath?: string;
    trailEffectPath?: string;
    copyNode?: cc.Node;
    scaleMultiplier?: number;
    startDelay?: number;
    scatterDelay?: number;
    holdDuration?: number;
    scatterDuration?: number;
    scatterExpandDuration?: number;
    scatterInitialRatio?: number;
    flightDuration?: number;
    exactFlightDuration?: boolean;
    flightSpeed?: number;
    flightStartSpeed?: number;
    flightArcHeight?: number;
    flightPeakScaleMultiplier?: number;
    skipPopScale?: boolean;
    skipScatter?: boolean;
    flightStartScaleRatio?: number;
    skipFireReward?: boolean;
    num: number;
    waitArrived?: boolean;
    onArrived?: (done?: () => void) => void;
};

type CommonGameMoreIconEffect = {
    destNode: cc.Node;
    sourceNode?: cc.Node;
    effectPath?: string;
    trailEffectPath?: string;
    copyNode?: cc.Node;
    scaleMultiplier: number;
    startDelay: number;
    scatterDelay: number;
    holdDuration?: number;
    scatterDuration?: number;
    scatterExpandDuration: number;
    scatterInitialRatio: number;
    flightDuration?: number;
    flightSpeed: number;
    flightStartSpeed: number;
    flightArcHeight: number;
    flightPeakScaleMultiplier: number;
    skipPopScale: boolean;
    skipScatter: boolean;
    flightStartScaleRatio?: number;
    num: number;
    waitArrived?: boolean;
    onArrived?: (done?: () => void) => void;
    arrivedNotified: boolean;
};

type CommonGameMoreIconNode = cc.Node & {
    __commonGameMoreIconCopyNode?: boolean;
    __commonGameMoreIconOverlayNodes?: cc.Node[];
    __commonGameMoreIconTrailNode?: cc.Node;
    __commonGameMoreIconBaseScaleX?: number;
    __commonGameMoreIconBaseScaleY?: number;
    __commonGameMoreIconScatterPosition?: cc.Vec2;
    __gameBoardDynamicTopEffect?: boolean;
};

type ResourceDestinationScaleState = {
    total: number;
    arrived: number;
    loopStarted: boolean;
    finished: boolean;
};

type CreateScatterTweenOptions = {
    effectNode: CommonGameMoreIconNode;
    sourcePos: cc.Vec2;
    scatterPos: cc.Vec2;
    delay: number;
    duration: number;
    expandDuration: number;
    initialRatio: number;
};
type SetupEffectNodeOptions = {
    effectNode: CommonGameMoreIconNode;
    index: number;
    count: number;
    scaleMultiplier?: number;
    keepCurrentScale?: boolean;
    sourceNode?: cc.Node;
    skipPopScale?: boolean;
    skipScatter?: boolean;
    flightStartScaleRatio?: number;
};

class CommonGameMoreIconArriveEffectOwner extends cc.Component {}

export default class UICommonGameMoreIconUICtrl extends UIComponent {
    private readonly holdDuration = 0.12;
    private readonly flightDuration = 0.45;
    private readonly queueInterval = 0.15;
    private readonly maxGroupFlightTotalDuration = 0.9;
    private readonly minFlightDuration = 0.3;
    private readonly minQueueInterval = 0.025;
    private readonly sequentialHoldDuration = 0.01;
    private readonly sequentialFlightDuration = 0.18;
    private readonly sequentialPopInDuration = 0.04;
    private readonly sequentialPopSettleDuration = 0.03;
    private readonly parallelPopInDuration = 0.12;
    private readonly parallelPopSettleDuration = 0.08;
    private readonly scatterDuration = 0.16;
    private readonly arriveEffectPath = ArtPath['FX_xingguangzhakai'].path;
    private readonly arriveEffectClip = ArtPath['FX_xingguangzhakai'].clip;
    private readonly maxParallelArriveEffectCount = 5;
    private readonly resourceDestinationGrowDuration = 0.1;
    private readonly resourceDestinationShrinkDuration = 0.06;
    private readonly resourceDestinationPeakScale = 1.12;
    // bg 中心周围随机生成的最大半径。
    private readonly scatterRadius = 60;

    private bgNode: cc.Node | null = null;
    private effects: CommonGameMoreIconEffect[] = [];
    private hasInitData = false;
    private hasPlayed = false;
    private exitPrepared = false;
    private playToken = 0;
    private activeEffectNodes: CommonGameMoreIconNode[] = [];
    private allStartedCallback?: () => void;
    private finishCallback?: () => void;
    private releaseCallback?: () => void;
    private sequential = false;
    private sequentialInterval = 0;
    private sourceNode?: cc.Node;
    private dynamicSourcePosition = false;
    private resourceDestinationScaleStates = new Map<cc.Node, ResourceDestinationScaleState>();
    private hasTriggeredResourceItemsRefresh = false;
    private skipResourceItemsRefresh = false;
    private retainInAllModes = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.bgNode = this.getChildByUrl('bg');
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
    }

    onDestroy() {
        this.playToken++;
        this.sourceNode = undefined;
        this.dynamicSourcePosition = false;
        this.clearUnfinishedResourceDestinationScaleFeedback();
        this.recycleActiveEffects();
        if (!this.exitPrepared) {
            this.completeAllStartedCallback();
            this.completeFinishCallback();
        }
        this.releaseCallback?.();
        this.releaseCallback = undefined;
        super.onDestroy();
    }

    public prepareSDKExit(): void {
        if (this.exitPrepared) return;
        this.exitPrepared = true;
        this.playToken++;
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }
        this.sourceNode = undefined;
        this.dynamicSourcePosition = false;
        this.effects.forEach(effect => {
            effect.onArrived = undefined;
            effect.arrivedNotified = true;
        });
        this.effects = [];
        this.clearUnfinishedResourceDestinationScaleFeedback();
        this.recycleActiveEffects();
        this.allStartedCallback = undefined;
        this.finishCallback = undefined;
        this.releaseCallback?.();
        this.releaseCallback = undefined;
    }

    start() {
        this.tryPlayAnimation();
    }

    // node 是生成位置，destNode 是飞行目标，EffectPath 是对象池预制体路径。
    initData(data: CommonGameMoreIconData, releaseCallback?: () => void) {
        if (this.exitPrepared) {
            releaseCallback?.();
            return;
        }
        this.releaseCallback = releaseCallback;
        this.playToken++;
        this.hasTriggeredResourceItemsRefresh = false;
        this.skipResourceItemsRefresh = data.skipResourceItemsRefresh === true;
        this.retainInAllModes = data.retainInAllModes === true;
        this.clearUnfinishedResourceDestinationScaleFeedback();
        this.recycleActiveEffects();
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }

        const targetParent = this.node.parent || this.node;
        const sourcePos = this.getNodePositionInTargetParent(data.node, targetParent);
        this.node.setPosition(sourcePos);
        this.sourceNode = data.node;
        this.dynamicSourcePosition = data.dynamicSourcePosition === true;
        this.effects = this.normalizeEffects(data);
        this.allStartedCallback = data.onAllStarted;
        this.finishCallback = data.onFinished || data.callback;
        this.sequential = data.sequential === true;
        this.sequentialInterval = Math.max(0, Number(data.sequentialInterval || 0));
        this.hasInitData = true;
        this.hasPlayed = false;
        this.tryPlayAnimation();
    }

    private normalizeEffects(data: CommonGameMoreIconData): CommonGameMoreIconEffect[] {
        const rawEffects: CommonGameMoreIconEffectData[] =
            data.effects && data.effects.length > 0
                ? data.effects
                : data.destNode
                  ? [
                        {
                            destNode: data.destNode,
                            EffectPath: data.EffectPath,
                            effectPath: data.effectPath,
                            trailEffectPath: data.trailEffectPath,
                            copyNode: data.copyNode,
                            scaleMultiplier: data.scaleMultiplier,
                            startDelay: data.startDelay,
                            flightDuration: data.flightDuration,
                            num: data.num || 0,
                            skipFireReward: data.skipFireReward,
                        },
                    ]
                  : [];
        const effects = this.appendFireRewardEffects(rawEffects);
        return effects
            .map(effect => ({
                destNode: this.resolveResourceDestinationNode(effect.destNode),
                sourceNode: effect.sourceNode && cc.isValid(effect.sourceNode) ? effect.sourceNode : undefined,
                effectPath: effect.EffectPath || effect.effectPath || '',
                trailEffectPath: effect.trailEffectPath || '',
                copyNode: effect.copyNode && cc.isValid(effect.copyNode) ? effect.copyNode : undefined,
                scaleMultiplier: Number(effect.scaleMultiplier || 1),
                startDelay: Math.max(0, Number(effect.startDelay || 0)),
                scatterDelay: Math.max(0, Number(effect.scatterDelay || 0)),
                holdDuration:
                    effect.holdDuration !== undefined ? Math.max(0, Number(effect.holdDuration || 0)) : undefined,
                scatterDuration:
                    effect.scatterDuration !== undefined ? Math.max(0, Number(effect.scatterDuration || 0)) : undefined,
                scatterExpandDuration: Math.max(0, Number(effect.scatterExpandDuration || 0)),
                scatterInitialRatio:
                    effect.scatterInitialRatio !== undefined
                        ? Math.max(0, Math.min(1, Number(effect.scatterInitialRatio || 0)))
                        : 1,
                flightDuration:
                    effect.flightDuration !== undefined
                        ? Math.max(
                              effect.exactFlightDuration === true ? 0 : this.minFlightDuration,
                              Number(effect.flightDuration || 0),
                          )
                        : undefined,
                flightSpeed: Math.max(0, Number(effect.flightSpeed || 0)),
                flightStartSpeed: Math.max(0, Number(effect.flightStartSpeed || 0)),
                flightArcHeight: Math.max(0, Number(effect.flightArcHeight || 0)),
                flightPeakScaleMultiplier: Math.max(1, Number(effect.flightPeakScaleMultiplier ?? 1)),
                skipPopScale: effect.skipPopScale === true,
                skipScatter: effect.skipScatter === true,
                flightStartScaleRatio:
                    effect.flightStartScaleRatio !== undefined
                        ? Math.max(0, Math.min(1, Number(effect.flightStartScaleRatio) || 0))
                        : undefined,
                num: Math.max(0, Math.floor(effect.num || 0)),
                waitArrived: effect.waitArrived === true,
                onArrived: effect.onArrived,
                arrivedNotified: false,
            }))
            .filter(
                effect =>
                    !!effect.destNode &&
                    cc.isValid(effect.destNode) &&
                    (!!effect.effectPath || !!effect.copyNode) &&
                    effect.num > 0,
            );
    }

    private appendFireRewardEffects(effects: CommonGameMoreIconEffectData[]) {
        const coinEffects = effects.filter(
            effect =>
                !effect.skipFireReward &&
                (effect.EffectPath || effect.effectPath) === GameBoardEffect.RewardCoinEffectPath &&
                Number(effect.num || 0) > 0,
        );
        if (coinEffects.length <= 0) {
            return effects;
        }

        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const fireNode =
            gameNode && cc.isValid(gameNode) && gameNode.activeInHierarchy
                ? cc.find('topRight/fire', gameNode)
                : undefined;
        const iconNode = fireNode?.getChildByName('dssg_icon_dd01');
        const copyNode = this.createFireRewardFlyIconCopyNode(iconNode);
        if (!fireNode || !fireNode.activeInHierarchy || !copyNode) {
            return effects;
        }

        copyNode.active = false;
        this.node.addChild(copyNode);
        const fireEffects = coinEffects.map(effect => ({
            ...effect,
            destNode: fireNode,
            EffectPath: undefined,
            effectPath: undefined,
            trailEffectPath: undefined,
            copyNode,
            waitArrived: false,
            onArrived: () => this.playFireRewardArriveEffects(fireNode),
        }));
        return effects.concat(fireEffects);
    }

    private createFireRewardFlyIconCopyNode(iconNode?: cc.Node) {
        const spriteFrame = iconNode?.getComponent(cc.Sprite)?.spriteFrame;
        if (!iconNode || !cc.isValid(iconNode) || !spriteFrame) {
            return undefined;
        }

        const copyNode = new cc.Node('UIGame.topRight.fire.dssg_icon_dd01');
        const sprite = copyNode.addComponent(cc.Sprite);
        sprite.spriteFrame = spriteFrame;
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        copyNode.setContentSize(iconNode.getContentSize());
        copyNode.opacity = 255;
        copyNode.setScale(iconNode.scaleX || 1, iconNode.scaleY || 1);
        return copyNode;
    }

    private playFireRewardArriveEffects(fireNode: cc.Node) {
        if (!fireNode || !cc.isValid(fireNode) || !fireNode.activeInHierarchy) {
            return;
        }

        let effectRoot = fireNode.getChildByName('effect');
        if (!effectRoot) {
            effectRoot = new cc.Node('effect');
            fireNode.addChild(effectRoot);
        }
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: this.arriveEffectPath,
            retainInAllModes: this.retainInAllModes,
            fallbackDuration: 1,
        });
    }

    private tryPlayAnimation() {
        if (this.exitPrepared || this.hasPlayed || !this.hasInitData || !this.bgNode) {
            return;
        }

        this.hasPlayed = true;
        const token = this.playToken;
        if (GameBoardEffect.isEffectDisabled() && !this.retainInAllModes) {
            this.effects.forEach(effect => this.notifyEffectArrived(effect, () => undefined));
            this.completeAllStartedCallback();
            this.finishAnimation(token);
            return;
        }
        this.playMoreIconAnimation(token);
    }

    // 在源点周围创建对象池特效节点，再按队列直线飞向目标。
    private async playMoreIconAnimation(token: number) {
        if (!this.bgNode || !cc.isValid(this.bgNode) || this.effects.length <= 0) {
            this.finishAnimation(token);
            return;
        }

        this.bgNode.active = true;
        this.bgNode.opacity = 255;
        this.bgNode.setPosition(0, 0);
        this.bgNode.setScale(1, 1);

        const effectGroups = await Promise.all(this.effects.map(effect => this.createEffectNodes(token, effect)));
        const effectNodes = effectGroups.reduce((allNodes, nodes) => allNodes.concat(nodes), [] as cc.Node[]);
        if (token !== this.playToken) {
            effectNodes.forEach(node => this.recycleEffectNode(node));
            return;
        }
        if (!cc.isValid(this.node) || !this.bgNode || !cc.isValid(this.bgNode)) {
            effectNodes.forEach(node => this.recycleEffectNode(node));
            this.finishAnimation(token);
            return;
        }

        const effectGroupList = effectGroups.map((nodes, index) => ({ nodes, effect: this.effects[index] }));
        effectGroupList.forEach(group => {
            if (group.nodes.length > 0 && (!group.effect.destNode || !cc.isValid(group.effect.destNode))) {
                group.nodes.forEach(node => this.recycleEffectNode(node));
            }
        });
        const validGroups = effectGroupList.filter(
            group => group.nodes.length > 0 && group.effect.destNode && cc.isValid(group.effect.destNode),
        );
        const totalCount = validGroups.reduce((count, group) => count + group.nodes.length, 0);
        if (totalCount <= 0) {
            this.finishAnimation(token);
            return;
        }
        this.prepareResourceDestinationScaleFeedback(validGroups);

        if (this.sequential) {
            if (this.sequentialInterval > 0) {
                this.playStaggeredSequentialIconAnimation(token, validGroups);
                return;
            }
            this.playSequentialIconAnimation(token, validGroups);
            return;
        }

        let finishedCount = 0;
        let startedCount = 0;
        const markStarted = () => {
            startedCount++;
            if (startedCount >= totalCount) {
                this.completeAllStartedCallback();
            }
        };
        const onOneFinished = (effectNode: cc.Node) => {
            this.recycleEffectNode(effectNode);
            finishedCount++;
            if (finishedCount >= totalCount) {
                this.finishAnimation(token);
            }
        };

        validGroups.forEach(group => {
            const destPos = this.getNodePositionInTargetParent(group.effect.destNode, this.bgNode as cc.Node);
            const timing = this.getFlightTiming(group.effect.num || group.nodes.length);
            const popDuration =
                (group.effect.skipPopScale ? 0 : this.parallelPopInDuration + this.parallelPopSettleDuration) +
                group.effect.scatterDelay;
            const scatterDuration = group.effect.scatterDuration ?? this.scatterDuration;
            const scatterExpandDuration = group.effect.scatterExpandDuration;
            const holdDuration = group.effect.holdDuration ?? Math.max(timing.holdDuration, group.effect.startDelay);
            const flightDuration = group.effect.flightDuration ?? timing.flightDuration;
            let groupFinishedCount = 0;
            let groupArrivedNotified = false;
            let groupArriveEffectCount = 0;
            const groupArriveEffectMaxCount = Math.min(
                group.effect.num || group.nodes.length,
                this.maxParallelArriveEffectCount,
            );
            group.nodes.forEach((effectNode: cc.Node, index: number) => {
                const scatterPos =
                    (effectNode as CommonGameMoreIconNode).__commonGameMoreIconScatterPosition || cc.v2(0, 0);
                const sourcePos = cc.v2(effectNode.x, effectNode.y);
                this.createScatterTween({
                    effectNode,
                    sourcePos,
                    scatterPos,
                    delay: popDuration,
                    duration: scatterDuration,
                    expandDuration: scatterExpandDuration,
                    initialRatio: group.effect.scatterInitialRatio,
                })
                    .delay(holdDuration + index * timing.queueInterval)
                    .call(markStarted)
                    .to(flightDuration, { x: destPos.x, y: destPos.y })
                    .call(() => {
                        this.notifyResourceDestinationArrived(group.effect.destNode);
                        this.playCurrencyArriveSound(group.effect.destNode);
                        if (groupArriveEffectCount < groupArriveEffectMaxCount) {
                            groupArriveEffectCount++;
                            this.playArriveEffect(group.effect.destNode);
                        }
                        groupFinishedCount++;
                        if (!groupArrivedNotified && groupFinishedCount >= group.nodes.length) {
                            groupArrivedNotified = true;
                            this.notifyEffectArrived(group.effect);
                        }
                        onOneFinished(effectNode);
                    })
                    .start();
            });
        });
    }

    private playSequentialIconAnimation(
        token: number,
        validGroups: { nodes: CommonGameMoreIconNode[]; effect: CommonGameMoreIconEffect }[],
    ) {
        const flyItems: {
            node: CommonGameMoreIconNode;
            effect: CommonGameMoreIconEffect;
            isLastInGroup: boolean;
            groupCount: number;
        }[] = [];
        validGroups.forEach(group => {
            group.nodes.forEach((node, index) => {
                flyItems.push({
                    node,
                    effect: group.effect,
                    isLastInGroup: index === group.nodes.length - 1,
                    groupCount: group.nodes.length,
                });
            });
        });

        let index = 0;
        let startedCount = 0;
        const markStarted = () => {
            startedCount++;
            if (startedCount >= flyItems.length) {
                this.completeAllStartedCallback();
            }
        };
        const playNext = () => {
            if (token !== this.playToken) {
                return;
            }
            if (!cc.isValid(this.node) || !this.bgNode || !cc.isValid(this.bgNode)) {
                this.finishAnimation(token);
                return;
            }

            const item = flyItems[index++];
            if (!item) {
                this.finishAnimation(token);
                return;
            }

            const effectNode = item.node;
            if (!effectNode || !cc.isValid(effectNode) || !item.effect.destNode || !cc.isValid(item.effect.destNode)) {
                this.recycleEffectNode(effectNode);
                markStarted();
                playNext();
                return;
            }

            const baseScaleX = effectNode.__commonGameMoreIconBaseScaleX ?? effectNode.scaleX;
            const baseScaleY = effectNode.__commonGameMoreIconBaseScaleY ?? effectNode.scaleY;
            const hasFlightStartScale = item.effect.flightStartScaleRatio !== undefined;
            const flightStartScaleRatio = item.effect.flightStartScaleRatio ?? 1;
            const destPos = this.getNodePositionInTargetParent(item.effect.destNode, this.bgNode);
            const timing = this.getSequentialFlightTiming();
            const popDuration =
                (item.effect.skipPopScale || hasFlightStartScale
                    ? 0
                    : this.sequentialPopInDuration + this.sequentialPopSettleDuration) + item.effect.scatterDelay;
            const scatterDuration = item.effect.skipScatter ? 0 : (item.effect.scatterDuration ?? this.scatterDuration);
            const scatterExpandDuration = item.effect.skipScatter ? 0 : item.effect.scatterExpandDuration;
            const holdDuration = item.effect.holdDuration ?? Math.max(timing.holdDuration, item.effect.startDelay);
            const scatterPos = effectNode.__commonGameMoreIconScatterPosition || cc.v2(0, 0);
            const sourcePos = this.getEffectSourcePosition(item.effect.sourceNode);
            const flightStartPos = cc.v2(sourcePos.x + scatterPos.x, sourcePos.y + scatterPos.y);
            const flightDeltaX = destPos.x - flightStartPos.x;
            const flightDeltaY = destPos.y - flightStartPos.y;
            const flightDistance = Math.sqrt(flightDeltaX * flightDeltaX + flightDeltaY * flightDeltaY);
            const flightDuration =
                item.effect.flightSpeed > 0
                    ? flightDistance / item.effect.flightSpeed
                    : (item.effect.flightDuration ?? timing.flightDuration);

            cc.Tween.stopAllByTarget(effectNode);
            effectNode.active = true;
            effectNode.opacity = 255;
            effectNode.setPosition(sourcePos);
            effectNode.setScale(
                hasFlightStartScale
                    ? baseScaleX * flightStartScaleRatio
                    : item.effect.skipPopScale
                      ? baseScaleX
                      : baseScaleX * 0.1,
                hasFlightStartScale
                    ? baseScaleY * flightStartScaleRatio
                    : item.effect.skipPopScale
                      ? baseScaleY
                      : baseScaleY * 0.1,
            );
            this.playDefaultAnimations(effectNode);
            if (!item.effect.skipPopScale && !hasFlightStartScale) {
                cc.tween(effectNode)
                    .to(this.sequentialPopInDuration, { scaleX: baseScaleX * 1.1, scaleY: baseScaleY * 1.1 })
                    .to(this.sequentialPopSettleDuration, { scaleX: baseScaleX, scaleY: baseScaleY })
                    .start();
            }
            const flightTween = this.createScatterTween({
                effectNode,
                sourcePos,
                scatterPos,
                delay: popDuration,
                duration: scatterDuration,
                expandDuration: scatterExpandDuration,
                initialRatio: item.effect.scatterInitialRatio,
            })
                .delay(holdDuration)
                .call(markStarted);
            if (hasFlightStartScale) {
                const flightArc =
                    item.effect.flightArcHeight > 0
                        ? UIAnimationUtil.buildTwoStageUpwardArc(flightStartPos, destPos, item.effect.flightArcHeight)
                        : undefined;
                if (flightArc) {
                    const startFlightDuration =
                        item.effect.flightStartSpeed > 0
                            ? flightArc.startSegment.length / item.effect.flightStartSpeed
                            : flightDuration * 0.5;
                    const endFlightDuration =
                        item.effect.flightSpeed > 0
                            ? flightArc.endSegment.length / item.effect.flightSpeed
                            : flightDuration * 0.5;
                    flightTween.parallel(
                        cc
                            .tween()
                            .bezierTo(
                                startFlightDuration,
                                flightArc.startSegment.control1,
                                flightArc.startSegment.control2,
                                flightArc.apex,
                            )
                            .bezierTo(
                                endFlightDuration,
                                flightArc.endSegment.control1,
                                flightArc.endSegment.control2,
                                destPos,
                            ),
                        cc.tween().to(startFlightDuration + endFlightDuration, {
                            scaleX: baseScaleX,
                            scaleY: baseScaleY,
                        }),
                    );
                } else {
                    flightTween.to(flightDuration, {
                        x: destPos.x,
                        y: destPos.y,
                        scaleX: baseScaleX,
                        scaleY: baseScaleY,
                    });
                }
            } else if (item.effect.flightPeakScaleMultiplier > 1) {
                const flightArc =
                    item.effect.flightArcHeight > 0
                        ? UIAnimationUtil.buildTwoStageUpwardArc(flightStartPos, destPos, item.effect.flightArcHeight)
                        : undefined;
                const startFlightDistance = flightArc ? flightArc.startSegment.length : flightDistance * 0.5;
                const endFlightDistance = flightArc ? flightArc.endSegment.length : flightDistance * 0.5;
                const startFlightDuration =
                    item.effect.flightStartSpeed > 0
                        ? startFlightDistance / item.effect.flightStartSpeed
                        : flightDuration * 0.5;
                const endFlightDuration =
                    item.effect.flightSpeed > 0 ? endFlightDistance / item.effect.flightSpeed : flightDuration * 0.5;
                if (flightArc) {
                    flightTween
                        .parallel(
                            cc
                                .tween()
                                .bezierTo(
                                    startFlightDuration,
                                    flightArc.startSegment.control1,
                                    flightArc.startSegment.control2,
                                    flightArc.apex,
                                ),
                            cc.tween().to(startFlightDuration, {
                                scaleX: baseScaleX * item.effect.flightPeakScaleMultiplier,
                                scaleY: baseScaleY * item.effect.flightPeakScaleMultiplier,
                            }),
                        )
                        .parallel(
                            cc
                                .tween()
                                .bezierTo(
                                    endFlightDuration,
                                    flightArc.endSegment.control1,
                                    flightArc.endSegment.control2,
                                    destPos,
                                ),
                            cc.tween().to(endFlightDuration, { scaleX: baseScaleX, scaleY: baseScaleY }),
                        );
                } else {
                    const flightMidPos = cc.v2(
                        (flightStartPos.x + destPos.x) * 0.5,
                        (flightStartPos.y + destPos.y) * 0.5,
                    );
                    flightTween
                        .to(startFlightDuration, {
                            x: flightMidPos.x,
                            y: flightMidPos.y,
                            scaleX: baseScaleX * item.effect.flightPeakScaleMultiplier,
                            scaleY: baseScaleY * item.effect.flightPeakScaleMultiplier,
                        })
                        .to(endFlightDuration, { x: destPos.x, y: destPos.y, scaleX: baseScaleX, scaleY: baseScaleY });
                }
            } else {
                flightTween.to(flightDuration, { x: destPos.x, y: destPos.y });
            }
            flightTween
                .call(() => {
                    this.notifyResourceDestinationArrived(item.effect.destNode);
                    this.playCurrencyArriveSound(item.effect.destNode);
                    this.playArriveEffect(item.effect.destNode);
                    let continued = false;
                    let recycled = false;
                    const recycleCurrent = () => {
                        if (recycled) {
                            return;
                        }
                        recycled = true;
                        this.recycleEffectNode(effectNode);
                    };
                    const continueNext = () => {
                        if (continued) {
                            return;
                        }
                        continued = true;
                        recycleCurrent();
                        playNext();
                    };
                    if (item.isLastInGroup && item.effect.onArrived) {
                        if (item.effect.waitArrived) {
                            recycleCurrent();
                            this.notifyEffectArrived(item.effect, continueNext);
                            return;
                        }
                        this.notifyEffectArrived(item.effect);
                    }
                    continueNext();
                })
                .start();
        };

        playNext();
    }

    private playStaggeredSequentialIconAnimation(
        token: number,
        validGroups: { nodes: CommonGameMoreIconNode[]; effect: CommonGameMoreIconEffect }[],
    ) {
        const flyItems: {
            node: CommonGameMoreIconNode;
            effect: CommonGameMoreIconEffect;
            isLastInGroup: boolean;
            groupCount: number;
        }[] = [];
        validGroups.forEach(group => {
            group.nodes.forEach((node, index) => {
                flyItems.push({
                    node,
                    effect: group.effect,
                    isLastInGroup: index === group.nodes.length - 1,
                    groupCount: group.nodes.length,
                });
            });
        });

        if (flyItems.length <= 0) {
            this.finishAnimation(token);
            return;
        }

        let finishedCount = 0;
        let startedCount = 0;
        let finishCalled = false;
        const markStarted = () => {
            startedCount++;
            if (startedCount >= flyItems.length) {
                this.completeAllStartedCallback();
            }
        };
        const finishAll = () => {
            if (finishCalled) {
                return;
            }
            finishCalled = true;
            this.finishAnimation(token);
        };
        const finishOne = () => {
            finishedCount++;
            if (finishCalled || finishedCount < flyItems.length) {
                return;
            }
            finishAll();
        };

        const playItem = (item: {
            node: CommonGameMoreIconNode;
            effect: CommonGameMoreIconEffect;
            isLastInGroup: boolean;
            groupCount: number;
        }) => {
            if (token !== this.playToken) {
                return;
            }
            if (!cc.isValid(this.node) || !this.bgNode || !cc.isValid(this.bgNode)) {
                finishAll();
                return;
            }

            const effectNode = item.node;
            if (!effectNode || !cc.isValid(effectNode) || !item.effect.destNode || !cc.isValid(item.effect.destNode)) {
                this.recycleEffectNode(effectNode);
                markStarted();
                finishOne();
                return;
            }

            const baseScaleX = effectNode.__commonGameMoreIconBaseScaleX ?? effectNode.scaleX;
            const baseScaleY = effectNode.__commonGameMoreIconBaseScaleY ?? effectNode.scaleY;
            const hasFlightStartScale = item.effect.flightStartScaleRatio !== undefined;
            const flightStartScaleRatio = item.effect.flightStartScaleRatio ?? 1;
            const destPos = this.getNodePositionInTargetParent(item.effect.destNode, this.bgNode);
            const timing = this.getSequentialFlightTiming();
            const popDuration =
                (item.effect.skipPopScale || hasFlightStartScale
                    ? 0
                    : this.sequentialPopInDuration + this.sequentialPopSettleDuration) + item.effect.scatterDelay;
            const scatterDuration = item.effect.skipScatter ? 0 : (item.effect.scatterDuration ?? this.scatterDuration);
            const scatterExpandDuration = item.effect.skipScatter ? 0 : item.effect.scatterExpandDuration;
            const holdDuration = item.effect.holdDuration ?? Math.max(timing.holdDuration, item.effect.startDelay);
            const scatterPos = effectNode.__commonGameMoreIconScatterPosition || cc.v2(0, 0);
            const sourcePos = this.getEffectSourcePosition(item.effect.sourceNode);
            const flightStartPos = cc.v2(sourcePos.x + scatterPos.x, sourcePos.y + scatterPos.y);
            const flightDeltaX = destPos.x - flightStartPos.x;
            const flightDeltaY = destPos.y - flightStartPos.y;
            const flightDistance = Math.sqrt(flightDeltaX * flightDeltaX + flightDeltaY * flightDeltaY);
            const flightDuration =
                item.effect.flightSpeed > 0
                    ? flightDistance / item.effect.flightSpeed
                    : (item.effect.flightDuration ?? timing.flightDuration);

            cc.Tween.stopAllByTarget(effectNode);
            effectNode.active = true;
            effectNode.opacity = 255;
            effectNode.setPosition(sourcePos);
            effectNode.setScale(
                hasFlightStartScale
                    ? baseScaleX * flightStartScaleRatio
                    : item.effect.skipPopScale
                      ? baseScaleX
                      : baseScaleX * 0.1,
                hasFlightStartScale
                    ? baseScaleY * flightStartScaleRatio
                    : item.effect.skipPopScale
                      ? baseScaleY
                      : baseScaleY * 0.1,
            );
            this.playDefaultAnimations(effectNode);
            if (!item.effect.skipPopScale && !hasFlightStartScale) {
                cc.tween(effectNode)
                    .to(this.sequentialPopInDuration, { scaleX: baseScaleX * 1.1, scaleY: baseScaleY * 1.1 })
                    .to(this.sequentialPopSettleDuration, { scaleX: baseScaleX, scaleY: baseScaleY })
                    .start();
            }
            const flightTween = this.createScatterTween({
                effectNode,
                sourcePos,
                scatterPos,
                delay: popDuration,
                duration: scatterDuration,
                expandDuration: scatterExpandDuration,
                initialRatio: item.effect.scatterInitialRatio,
            })
                .delay(holdDuration)
                .call(markStarted);
            if (hasFlightStartScale) {
                const flightArc =
                    item.effect.flightArcHeight > 0
                        ? UIAnimationUtil.buildTwoStageUpwardArc(flightStartPos, destPos, item.effect.flightArcHeight)
                        : undefined;
                if (flightArc) {
                    const startFlightDuration =
                        item.effect.flightStartSpeed > 0
                            ? flightArc.startSegment.length / item.effect.flightStartSpeed
                            : flightDuration * 0.5;
                    const endFlightDuration =
                        item.effect.flightSpeed > 0
                            ? flightArc.endSegment.length / item.effect.flightSpeed
                            : flightDuration * 0.5;
                    flightTween.parallel(
                        cc
                            .tween()
                            .bezierTo(
                                startFlightDuration,
                                flightArc.startSegment.control1,
                                flightArc.startSegment.control2,
                                flightArc.apex,
                            )
                            .bezierTo(
                                endFlightDuration,
                                flightArc.endSegment.control1,
                                flightArc.endSegment.control2,
                                destPos,
                            ),
                        cc.tween().to(startFlightDuration + endFlightDuration, {
                            scaleX: baseScaleX,
                            scaleY: baseScaleY,
                        }),
                    );
                } else {
                    flightTween.to(flightDuration, {
                        x: destPos.x,
                        y: destPos.y,
                        scaleX: baseScaleX,
                        scaleY: baseScaleY,
                    });
                }
            } else if (item.effect.flightPeakScaleMultiplier > 1) {
                const flightArc =
                    item.effect.flightArcHeight > 0
                        ? UIAnimationUtil.buildTwoStageUpwardArc(flightStartPos, destPos, item.effect.flightArcHeight)
                        : undefined;
                const startFlightDistance = flightArc ? flightArc.startSegment.length : flightDistance * 0.5;
                const endFlightDistance = flightArc ? flightArc.endSegment.length : flightDistance * 0.5;
                const startFlightDuration =
                    item.effect.flightStartSpeed > 0
                        ? startFlightDistance / item.effect.flightStartSpeed
                        : flightDuration * 0.5;
                const endFlightDuration =
                    item.effect.flightSpeed > 0 ? endFlightDistance / item.effect.flightSpeed : flightDuration * 0.5;
                if (flightArc) {
                    flightTween
                        .parallel(
                            cc
                                .tween()
                                .bezierTo(
                                    startFlightDuration,
                                    flightArc.startSegment.control1,
                                    flightArc.startSegment.control2,
                                    flightArc.apex,
                                ),
                            cc.tween().to(startFlightDuration, {
                                scaleX: baseScaleX * item.effect.flightPeakScaleMultiplier,
                                scaleY: baseScaleY * item.effect.flightPeakScaleMultiplier,
                            }),
                        )
                        .parallel(
                            cc
                                .tween()
                                .bezierTo(
                                    endFlightDuration,
                                    flightArc.endSegment.control1,
                                    flightArc.endSegment.control2,
                                    destPos,
                                ),
                            cc.tween().to(endFlightDuration, { scaleX: baseScaleX, scaleY: baseScaleY }),
                        );
                } else {
                    const flightMidPos = cc.v2(
                        (flightStartPos.x + destPos.x) * 0.5,
                        (flightStartPos.y + destPos.y) * 0.5,
                    );
                    flightTween
                        .to(startFlightDuration, {
                            x: flightMidPos.x,
                            y: flightMidPos.y,
                            scaleX: baseScaleX * item.effect.flightPeakScaleMultiplier,
                            scaleY: baseScaleY * item.effect.flightPeakScaleMultiplier,
                        })
                        .to(endFlightDuration, { x: destPos.x, y: destPos.y, scaleX: baseScaleX, scaleY: baseScaleY });
                }
            } else {
                flightTween.to(flightDuration, { x: destPos.x, y: destPos.y });
            }
            flightTween
                .call(() => {
                    this.notifyResourceDestinationArrived(item.effect.destNode);
                    this.playCurrencyArriveSound(item.effect.destNode);
                    this.playArriveEffect(item.effect.destNode);
                    let finished = false;
                    let recycled = false;
                    const recycleCurrent = () => {
                        if (recycled) {
                            return;
                        }
                        recycled = true;
                        this.recycleEffectNode(effectNode);
                    };
                    const finishCurrent = () => {
                        if (finished) {
                            return;
                        }
                        finished = true;
                        recycleCurrent();
                        finishOne();
                    };
                    if (item.isLastInGroup && item.effect.onArrived) {
                        if (item.effect.waitArrived) {
                            recycleCurrent();
                            this.notifyEffectArrived(item.effect, finishCurrent);
                            return;
                        }
                        this.notifyEffectArrived(item.effect);
                    }
                    finishCurrent();
                })
                .start();
        };

        flyItems.forEach((item, index) => {
            const delay = index * this.sequentialInterval;
            if (delay <= 0) {
                playItem(item);
                return;
            }
            this.scheduleOnce(() => playItem(item), delay);
        });
    }

    private resolveResourceDestinationNode(destNode: cc.Node) {
        if (!destNode || !cc.isValid(destNode) || destNode.name !== 'itemNum' || destNode.activeInHierarchy) {
            return destNode;
        }

        const itemNumDown = destNode.parent?.getChildByName('itemNumDown');
        return itemNumDown && itemNumDown.activeInHierarchy ? itemNumDown : destNode;
    }

    private isResourceDestinationNode(destNode?: cc.Node) {
        if (!destNode || !cc.isValid(destNode)) {
            return false;
        }
        const isResourceNode =
            destNode.name === 'itemNum' ||
            destNode.name === 'itemNumDown' ||
            destNode.name === 'itemNum2' ||
            destNode.name === 'itemNum3';
        const parentName = destNode.parent?.name;
        return isResourceNode && (parentName === 'top' || parentName === 'topHide');
    }

    private prepareResourceDestinationScaleFeedback(
        validGroups: { nodes: CommonGameMoreIconNode[]; effect: CommonGameMoreIconEffect }[],
    ) {
        this.resourceDestinationScaleStates.clear();
        validGroups.forEach(group => {
            const destNode = group.effect.destNode;
            if (!this.isResourceDestinationNode(destNode)) {
                return;
            }
            const state = this.resourceDestinationScaleStates.get(destNode) || {
                total: 0,
                arrived: 0,
                loopStarted: false,
                finished: false,
            };
            state.total += group.nodes.length;
            this.resourceDestinationScaleStates.set(destNode, state);
        });
    }

    private notifyResourceDestinationArrived(destNode?: cc.Node) {
        if (!destNode || !cc.isValid(destNode)) {
            return;
        }
        const state = this.resourceDestinationScaleStates.get(destNode);
        if (!state) {
            return;
        }

        state.arrived++;
        if (state.arrived === 1 && !state.loopStarted) {
            if (!this.skipResourceItemsRefresh && !this.hasTriggeredResourceItemsRefresh) {
                this.hasTriggeredResourceItemsRefresh = true;
                this.emitUI(UIEventName.UIGame_setItems);
            }
            cc.Tween.stopAllByTarget(destNode);
            destNode.setScale(1, 1);
            state.loopStarted = true;
            cc.tween(destNode)
                .repeatForever(
                    cc
                        .tween()
                        .to(this.resourceDestinationGrowDuration, {
                            scaleX: this.resourceDestinationPeakScale,
                            scaleY: this.resourceDestinationPeakScale,
                        })
                        .to(this.resourceDestinationShrinkDuration, { scaleX: 1, scaleY: 1 }),
                )
                .start();
        }

        if (state.arrived >= state.total) {
            this.finishResourceDestinationScaleFeedback(destNode, state);
        }
    }

    private finishResourceDestinationScaleFeedback(destNode: cc.Node, state: ResourceDestinationScaleState) {
        if (state.finished) {
            return;
        }
        state.finished = true;
        if (!cc.isValid(destNode)) {
            return;
        }
        cc.Tween.stopAllByTarget(destNode);
        destNode.setScale(1, 1);
    }

    private clearUnfinishedResourceDestinationScaleFeedback() {
        this.resourceDestinationScaleStates.forEach((state, destNode) => {
            if (!state.finished && cc.isValid(destNode)) {
                cc.Tween.stopAllByTarget(destNode);
                destNode.setScale(1, 1);
            }
        });
        this.resourceDestinationScaleStates.clear();
    }

    private playCurrencyArriveSound(destNode?: cc.Node) {
        if (!destNode || !cc.isValid(destNode)) {
            return;
        }
        const isCurrencyNode =
            destNode.name === 'itemNum' ||
            destNode.name === 'itemNumDown' ||
            destNode.name === 'itemNum2' ||
            destNode.name === 'itemNum3';
        const parentName = destNode.parent?.name;
        if (!isCurrencyNode || (parentName !== 'top' && parentName !== 'topHide')) {
            return;
        }
        SoundManager.Instance?.PlaySound(SoundID.shouqian);
    }

    private playArriveEffect(destNode?: cc.Node) {
        if (!destNode || !cc.isValid(destNode)) {
            return;
        }

        const effectRoot = new cc.Node('commonGameMoreIconArriveEffect');
        effectRoot.setPosition(0, 0);
        effectRoot.setScale(1, 1);
        effectRoot.opacity = 255;
        destNode.addChild(effectRoot);
        effectRoot.setSiblingIndex(destNode.children.length - 1);
        const effectOwner = effectRoot.addComponent(CommonGameMoreIconArriveEffectOwner);
        GameBoardEffect.playPooledPrefabAnimation({
            owner: effectOwner,
            parent: effectRoot,
            prefabPath: this.arriveEffectPath,
            retainInAllModes: this.retainInAllModes,
            clipName: this.arriveEffectClip,
            onFinished: () => {
                if (cc.isValid(effectRoot)) {
                    effectRoot.destroy();
                }
            },
            fallbackDuration: 0.8,
            onNodeReady: effectNode => {
                (effectNode as CommonGameMoreIconNode).__gameBoardDynamicTopEffect = false;
                effectNode.angle = Math.random() * 360;
            },
        });
    }

    private getSequentialFlightTiming() {
        return {
            holdDuration: this.sequentialHoldDuration,
            flightDuration: this.sequentialFlightDuration,
            queueInterval: 0,
        };
    }

    private getFlightTiming(num: number) {
        const count = Math.max(1, Math.floor(num || 1));
        const overloadCount = Math.max(0, count - 5);
        const holdDuration = Math.max(0.06, this.holdDuration - overloadCount * 0.004);
        const flightDuration = Math.max(this.minFlightDuration, this.flightDuration - overloadCount * 0.02);
        let queueInterval = this.queueInterval;
        if (count > 1) {
            const maxQueueInterval = (this.maxGroupFlightTotalDuration - holdDuration - flightDuration) / (count - 1);
            queueInterval = Math.max(this.minQueueInterval, Math.min(this.queueInterval, maxQueueInterval));
        }
        return { holdDuration, flightDuration, queueInterval };
    }

    private createCopyEffectNodes(effect: CommonGameMoreIconEffect, copyNode: cc.Node | undefined = effect.copyNode) {
        const nodes: CommonGameMoreIconNode[] = [];
        if (!this.bgNode || !cc.isValid(this.bgNode) || !copyNode || !cc.isValid(copyNode)) {
            return nodes;
        }

        for (let i = 0; i < effect.num; i++) {
            const effectNode = cc.instantiate(copyNode) as CommonGameMoreIconNode;
            effectNode.__commonGameMoreIconCopyNode = true;
            this.bgNode.addChild(effectNode);
            this.setupEffectNode({
                effectNode,
                index: i,
                count: effect.num,
                scaleMultiplier: effect.scaleMultiplier,
                keepCurrentScale: true,
                sourceNode: effect.sourceNode,
                skipPopScale: effect.skipPopScale,
                skipScatter: effect.skipScatter,
                flightStartScaleRatio: effect.flightStartScaleRatio,
            });
            nodes.push(effectNode);
        }
        return nodes;
    }

    private getMediumResourceFlightCopyNode(effect: CommonGameMoreIconEffect) {
        if (
            GameBoardEffect.isEffectDisabled() ||
            !GameBoardEffect.isPrefabEffectDisabled() ||
            !this.isResourceDestinationNode(effect.destNode)
        ) {
            return undefined;
        }

        const iconNode = effect.destNode.getChildByName('icon');
        const spriteFrame = iconNode?.getComponent(cc.Sprite)?.spriteFrame;
        return iconNode && cc.isValid(iconNode) && spriteFrame ? iconNode : undefined;
    }

    private createPlaceholderEffectNodes(effect: CommonGameMoreIconEffect) {
        const nodes: CommonGameMoreIconNode[] = [];
        if (!this.bgNode || !cc.isValid(this.bgNode)) {
            return nodes;
        }

        for (let i = 0; i < effect.num; i++) {
            const effectNode = new cc.Node('commonGameMoreIconPlaceholder') as CommonGameMoreIconNode;
            effectNode.__commonGameMoreIconCopyNode = true;
            this.bgNode.addChild(effectNode);
            this.setupEffectNode({
                effectNode,
                index: i,
                count: effect.num,
                scaleMultiplier: 1,
                keepCurrentScale: true,
                sourceNode: effect.sourceNode,
                skipPopScale: effect.skipPopScale,
                skipScatter: effect.skipScatter,
                flightStartScaleRatio: effect.flightStartScaleRatio,
            });
            effectNode.opacity = 0;
            nodes.push(effectNode);
        }
        return nodes;
    }

    // 从共享特效对象池中获取或实例化特效节点。
    private async createEffectNodes(token: number, effect: CommonGameMoreIconEffect) {
        const nodes: CommonGameMoreIconNode[] = [];
        if (!this.bgNode || !cc.isValid(this.bgNode)) {
            return nodes;
        }

        if (!effect.effectPath) {
            return this.createCopyEffectNodes(effect);
        }

        const allowMediumResourceEffect = this.isResourceDestinationNode(effect.destNode);
        if (GameBoardEffect.isPrefabEffectDisabled() && !this.retainInAllModes && !allowMediumResourceEffect) {
            const copyNodes = this.createCopyEffectNodes(
                effect,
                effect.copyNode || this.getMediumResourceFlightCopyNode(effect),
            );
            return copyNodes.length > 0 ? copyNodes : this.createPlaceholderEffectNodes(effect);
        }

        const loadList: Promise<{ effectNode?: cc.Node; trailNode?: cc.Node }>[] = [];
        for (let i = 0; i < effect.num; i++) {
            loadList.push(
                Promise.all([
                    GameBoardEffect.getPooledPrefabEffect({
                        prefabPath: effect.effectPath || '',
                        parent: this.bgNode,
                        allowInMedium: allowMediumResourceEffect,
                        retainInAllModes: this.retainInAllModes,
                    }).catch(() => undefined),
                    effect.trailEffectPath
                        ? GameBoardEffect.getPooledPrefabEffect({
                              prefabPath: effect.trailEffectPath,
                              allowInMedium: allowMediumResourceEffect,
                              retainInAllModes: this.retainInAllModes,
                          }).catch(() => undefined)
                        : Promise.resolve(undefined),
                ]).then(([effectNode, trailNode]) => ({ effectNode, trailNode })),
            );
        }

        const loadedEffects = await Promise.all(loadList);
        loadedEffects.forEach(({ effectNode, trailNode }, index: number) => {
            if (!effectNode || !cc.isValid(effectNode)) {
                GameBoardEffect.putPooledPrefabEffect(trailNode);
                return;
            }
            if (token !== this.playToken || !this.bgNode || !cc.isValid(this.bgNode)) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                GameBoardEffect.putPooledPrefabEffect(trailNode);
                return;
            }

            const commonEffectNode = effectNode as CommonGameMoreIconNode;
            this.attachTrailEffectNode(commonEffectNode, trailNode);
            this.attachCopyOverlayNode(commonEffectNode, effect);
            this.setupEffectNode({
                effectNode: commonEffectNode,
                index,
                count: loadedEffects.length,
                scaleMultiplier: 1,
                keepCurrentScale: false,
                sourceNode: effect.sourceNode,
                skipPopScale: effect.skipPopScale,
                skipScatter: effect.skipScatter,
                flightStartScaleRatio: effect.flightStartScaleRatio,
            });
            nodes.push(commonEffectNode);
        });
        if (nodes.length <= 0) {
            const copyNodes = this.createCopyEffectNodes(
                effect,
                effect.copyNode || this.getMediumResourceFlightCopyNode(effect),
            );
            return copyNodes.length > 0 ? copyNodes : this.createPlaceholderEffectNodes(effect);
        }
        return nodes;
    }

    private attachTrailEffectNode(effectNode: CommonGameMoreIconNode, trailNode?: cc.Node) {
        if (!trailNode || !cc.isValid(trailNode)) {
            return;
        }

        effectNode.addChild(trailNode);
        effectNode.__commonGameMoreIconTrailNode = trailNode;
        trailNode.active = true;
        trailNode.opacity = 255;
        trailNode.zIndex = LayerZIndex.GameSwapShadow;
        trailNode.setPosition(0, 0);
        trailNode.setScale(1, 1);
        trailNode.setSiblingIndex(0);
    }

    private attachCopyOverlayNode(effectNode: CommonGameMoreIconNode, effect: CommonGameMoreIconEffect) {
        if (!effect.copyNode || !cc.isValid(effect.copyNode)) {
            return;
        }

        const overlayNode = cc.instantiate(effect.copyNode);
        overlayNode.active = true;
        overlayNode.opacity = 255;
        overlayNode.setPosition(0, 0);
        overlayNode.setScale(1, 1);
        overlayNode.zIndex = LayerZIndex.GameOverlay;
        effectNode.addChild(overlayNode);
        if (!effectNode.__commonGameMoreIconOverlayNodes) {
            effectNode.__commonGameMoreIconOverlayNodes = [];
        }
        effectNode.__commonGameMoreIconOverlayNodes.push(overlayNode);
    }

    private createScatterTween(options: CreateScatterTweenOptions) {
        const { effectNode, sourcePos, scatterPos, delay, duration, expandDuration, initialRatio } = options;
        const finalPos = cc.v2(sourcePos.x + scatterPos.x, sourcePos.y + scatterPos.y);
        const firstPos =
            expandDuration > 0
                ? cc.v2(sourcePos.x + scatterPos.x * initialRatio, sourcePos.y + scatterPos.y * initialRatio)
                : finalPos;
        const tween = cc
            .tween(effectNode)
            .delay(delay)
            .to(duration, { x: firstPos.x, y: firstPos.y }, { easing: 'quadOut' });
        if (expandDuration > 0) {
            tween.to(expandDuration, { x: finalPos.x, y: finalPos.y }, { easing: 'sineOut' });
        }
        return tween;
    }

    private setupEffectNode(options: SetupEffectNodeOptions) {
        const {
            effectNode,
            index,
            count,
            scaleMultiplier = 1,
            keepCurrentScale = false,
            sourceNode,
            skipPopScale = false,
            skipScatter = false,
            flightStartScaleRatio,
        } = options;
        const scatterPos = skipScatter ? cc.v2(0, 0) : this.getScatterPosition(index, count);
        const sourcePos = this.getEffectSourcePosition(sourceNode);
        const baseScaleX = (keepCurrentScale ? effectNode.scaleX : 1) * scaleMultiplier;
        const baseScaleY = (keepCurrentScale ? effectNode.scaleY : 1) * scaleMultiplier;
        effectNode.__commonGameMoreIconBaseScaleX = baseScaleX;
        effectNode.__commonGameMoreIconBaseScaleY = baseScaleY;
        effectNode.__commonGameMoreIconScatterPosition = scatterPos;
        effectNode.active = true;
        effectNode.opacity = 255;
        effectNode.setPosition(sourcePos);
        effectNode.setScale(
            flightStartScaleRatio !== undefined
                ? baseScaleX * flightStartScaleRatio
                : skipPopScale
                  ? baseScaleX
                  : baseScaleX * 0.1,
            flightStartScaleRatio !== undefined
                ? baseScaleY * flightStartScaleRatio
                : skipPopScale
                  ? baseScaleY
                  : baseScaleY * 0.1,
        );
        this.activeEffectNodes.push(effectNode);
        if (this.sequential) {
            effectNode.active = false;
            effectNode.opacity = 0;
            return;
        }

        this.playDefaultAnimations(effectNode);
        if (!skipPopScale && flightStartScaleRatio === undefined) {
            cc.tween(effectNode)
                .to(this.parallelPopInDuration, { scaleX: baseScaleX * 1.1, scaleY: baseScaleY * 1.1 })
                .to(this.parallelPopSettleDuration, { scaleX: baseScaleX, scaleY: baseScaleY })
                .start();
        }
    }

    // 在整个圆形面积内随机取点，而不是只取圆周。
    private getScatterPosition(_index: number, count: number) {
        const radius = this.scatterRadius + Math.max(0, count - 6) * 3;
        const randomRadius = radius * Math.sqrt(Math.random());
        const angle = Math.PI * 2 * Math.random();
        return cc.v2(Math.cos(angle) * randomRadius, Math.sin(angle) * randomRadius);
    }

    // 节点从对象池取出后，重新播放默认动画。
    private playDefaultAnimations(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const defaultClip = (anim as cc.Animation & { defaultClip?: cc.AnimationClip }).defaultClip;
            if (defaultClip) {
                anim.play(defaultClip.name);
            } else {
                anim.play();
            }
        }
        node.children.forEach(child => this.playDefaultAnimations(child));
    }

    private recycleEffectNode(node?: CommonGameMoreIconNode) {
        if (!node || !cc.isValid(node)) {
            return;
        }

        cc.Tween.stopAllByTarget(node);
        node.__commonGameMoreIconScatterPosition = undefined;
        const index = this.activeEffectNodes.indexOf(node);
        if (index >= 0) {
            this.activeEffectNodes.splice(index, 1);
        }
        this.clearTrailEffectNode(node);
        this.clearOverlayNodes(node);
        if (node.__commonGameMoreIconCopyNode) {
            node.destroy();
            return;
        }
        GameBoardEffect.putPooledPrefabEffect(node);
    }

    private clearTrailEffectNode(node: CommonGameMoreIconNode) {
        const trailNode = node.__commonGameMoreIconTrailNode;
        node.__commonGameMoreIconTrailNode = undefined;
        GameBoardEffect.putPooledPrefabEffect(trailNode);
    }

    private clearOverlayNodes(node: CommonGameMoreIconNode) {
        const overlayNodes = node.__commonGameMoreIconOverlayNodes || [];
        overlayNodes.forEach(overlayNode => {
            if (cc.isValid(overlayNode)) {
                overlayNode.destroy();
            }
        });
        node.__commonGameMoreIconOverlayNodes = undefined;
    }

    private recycleActiveEffects() {
        const nodes = this.activeEffectNodes.slice();
        this.activeEffectNodes.length = 0;
        nodes.forEach(node => this.recycleEffectNode(node));
    }

    private finishAnimation(token: number) {
        if (token !== this.playToken) {
            return;
        }

        this.recycleActiveEffects();
        this.completeAllStartedCallback();
        this.completeFinishCallback();
        if (cc.isValid(this.node)) {
            this.node.destroy();
        }
    }

    private completeAllStartedCallback() {
        const callback = this.allStartedCallback;
        this.allStartedCallback = undefined;
        callback?.();
    }

    private completeFinishCallback() {
        const callback = this.finishCallback;
        this.finishCallback = undefined;
        if (callback) {
            callback();
        }
    }

    private onEffectModeChanged(data?: { disabled?: boolean; prefabDisabled?: boolean }) {
        if (this.retainInAllModes) {
            return;
        }
        const hasExternalEffectNode = this.activeEffectNodes.some(node => !node.__commonGameMoreIconCopyNode);
        if (!data?.disabled && !(data?.prefabDisabled && hasExternalEffectNode)) {
            return;
        }
        this.effects.forEach(effect => this.notifyEffectArrived(effect, () => undefined));
        if (cc.isValid(this.node)) {
            this.node.destroy();
        }
    }

    private notifyEffectArrived(effect: CommonGameMoreIconEffect, done?: () => void) {
        if (effect.arrivedNotified) {
            done?.();
            return;
        }
        effect.arrivedNotified = true;
        if (!effect.onArrived) {
            done?.();
            return;
        }
        try {
            effect.onArrived(done);
        } catch {
            done?.();
        }
    }

    private getCurrentSourcePosition() {
        if (
            !this.dynamicSourcePosition ||
            !this.sourceNode ||
            !cc.isValid(this.sourceNode) ||
            !this.bgNode ||
            !cc.isValid(this.bgNode)
        ) {
            return cc.v2(0, 0);
        }
        return this.getNodePositionInTargetParent(this.sourceNode, this.bgNode);
    }

    private getEffectSourcePosition(sourceNode?: cc.Node) {
        if (sourceNode && cc.isValid(sourceNode) && this.bgNode && cc.isValid(this.bgNode)) {
            return this.getNodePositionInTargetParent(sourceNode, this.bgNode);
        }
        return this.getCurrentSourcePosition();
    }

    private getNodePositionInTargetParent(node: cc.Node, targetParent: cc.Node) {
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return targetParent.convertToNodeSpaceAR(worldPos);
    }
}
