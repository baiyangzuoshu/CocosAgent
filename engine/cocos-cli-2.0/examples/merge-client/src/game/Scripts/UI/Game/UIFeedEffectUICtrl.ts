import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { BundleName, LayerZIndex } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';

export type UIFeedEffectPlayData = {
    targets: cc.Node[];
    flyEffectPath?: string;
    flyEffectClip?: string;
    flyTrailEffectPath?: string;
    mainEffectPath?: string;
    mainEffectClip?: string;
    mainFollowupEffect?: { path: string; loopClip: string; endClip: string };
    maskFromStart?: boolean;
    mainSoundId?: string;
    mainSoundDelay?: number;
    flySoundId?: string;
    targetHitSoundId?: string;
    targetHitEffectPath?: string | null;
    targetHitEffectClip?: string;
    targetHitEffectChildName?: string;
    targetHitEffectOffset?: cc.Vec2;
    startPos?: cc.Vec2;
    flightDuration?: number;
    queueInterval?: number;
    rotateFlyToTarget?: boolean;
    flyBelowMainEffect?: boolean;
    playFlyAnimation?: boolean;
    hideFlyImmediatelyOnArrival?: boolean;
    onTargetArrived?: (target: cc.Node, index: number) => void;
    onFinished?: () => void;
};

type UIFeedFlyNode = cc.Node & {
    __uiFeedTrailEffect?: cc.Node;
    __uiFeedTargetEffectToken?: number;
    __uiFeedTargetEffectCleanup?: () => void;
};

type FeedAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
};

type FeedAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
    sample?: () => void;
    _sample?: () => void;
};

type PrepareFlyEffectData = {
    target: cc.Node;
    token: number;
    startPos: cc.Vec2;
    flightDuration: number;
    queueInterval: number;
    rotateFlyToTarget: boolean;
    flyBelowMainEffect: boolean;
    playFlyAnimation: boolean;
    hideFlyImmediatelyOnArrival: boolean;
    flyEffectPath: string;
    flyEffectClip?: string;
    flyTrailEffectPath?: string;
    onFlyLaunchResolved: (launched?: boolean) => void;
    onFlyFinished: () => void;
    onHitFinished: () => void;
    onHitStarted?: () => void;
    onTargetArrived?: (index: number) => void;
};

type PlayTargetHitEffectData = {
    target: cc.Node;
    token: number;
    onFinished: () => void;
    onStarted?: () => void;
};

export default class UIFeedEffectUICtrl extends UIComponent {
    private static readonly PrefabPath = 'GUI/Game/UIFeedEffect';
    private static readonly DefaultZIndex = LayerZIndex.FeedEffect;
    private readonly defaultStartPos = cc.v2(0, 100);
    private readonly defaultFlightDuration = 0.55;
    private readonly defaultQueueInterval = 0.06;
    private readonly defaultFlyEffectPath = ArtPath['FX_ssjg'].path;
    private readonly defaultTargetHitEffectPath = ArtPath['FX_ddlsg'].path;
    private targetHitEffectPath: string | null = this.defaultTargetHitEffectPath;
    private targetHitEffectClip = '';
    private targetHitEffectChildName = '';
    private targetHitEffectOffset?: cc.Vec2;
    private readonly targetHitEffectDuration = 0.8;
    private readonly defaultTargetHitEffectFallbackDuration = 0.5 + 0.1;
    private readonly forwardAngleOffset = -90;
    private playToken = 0;
    private activeMainEffect?: cc.Node;
    private activeFlyNodes: cc.Node[] = [];
    private activeTargetEffects: cc.Node[] = [];
    private finishCallback?: () => void;

    public static async prepare(parent: cc.Node, maskActive = false) {
        if (GameBoardEffect.isPrefabEffectDisabled() || !parent || !cc.isValid(parent)) {
            return undefined;
        }

        let prefab: cc.Prefab;
        try {
            prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                UIFeedEffectUICtrl.PrefabPath,
                cc.Prefab,
            )) as cc.Prefab;
        } catch {
            return undefined;
        }
        if (GameBoardEffect.isPrefabEffectDisabled() || !prefab || !cc.isValid(parent)) {
            return undefined;
        }

        const effectNode = cc.instantiate(prefab);
        effectNode.name = 'UIFeedEffect';
        effectNode.parent = parent;
        effectNode.active = true;
        effectNode.opacity = 255;
        effectNode.zIndex = UIFeedEffectUICtrl.DefaultZIndex;
        effectNode.setSiblingIndex(parent.childrenCount - 1);
        effectNode.setPosition(0, 0);

        const ctrl = effectNode.getComponent(UIFeedEffectUICtrl) || effectNode.addComponent(UIFeedEffectUICtrl);
        ctrl.setMaskActive(maskActive);
        return effectNode;
    }

    public static async play(parent: cc.Node, data: UIFeedEffectPlayData, preparedNode?: cc.Node) {
        const effectNode =
            preparedNode && cc.isValid(preparedNode) ? preparedNode : await UIFeedEffectUICtrl.prepare(parent);
        if (
            GameBoardEffect.isPrefabEffectDisabled() ||
            !parent ||
            !cc.isValid(parent) ||
            !effectNode ||
            !cc.isValid(effectNode)
        ) {
            if (effectNode && cc.isValid(effectNode)) {
                effectNode.destroy();
            }
            data.onFinished?.();
            return undefined;
        }
        const ctrl = effectNode.getComponent(UIFeedEffectUICtrl) || effectNode.addComponent(UIFeedEffectUICtrl);
        ctrl.initData(data);
        return effectNode;
    }

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
    }

    onDestroy() {
        this.playToken++;
        this.clearMainEffect();
        this.clearFlyNodes();
        this.clearTargetHitEffects();
        const callback = this.finishCallback;
        this.finishCallback = undefined;
        callback?.();
        super.onDestroy();
    }

    private onEffectModeChanged(data?: { disabled?: boolean; prefabDisabled?: boolean }) {
        if ((data?.prefabDisabled ?? data?.disabled) && cc.isValid(this.node)) {
            this.node.destroy();
        }
    }

    public initData(data: UIFeedEffectPlayData) {
        this.playToken++;
        this.clearFlyNodes();
        this.clearTargetHitEffects();
        this.clearMainEffect(false);
        this.setMaskActive(!!data.maskFromStart);
        this.finishCallback = data.onFinished;

        const token = this.playToken;
        const targets = (data.targets || []).filter(target => target && cc.isValid(target));
        const flyEffectPath = data.flyEffectPath || this.defaultFlyEffectPath;
        this.targetHitEffectPath =
            data.targetHitEffectPath === undefined ? this.defaultTargetHitEffectPath : data.targetHitEffectPath;
        this.targetHitEffectClip = data.targetHitEffectClip || '';
        this.targetHitEffectChildName = data.targetHitEffectChildName || '';
        this.targetHitEffectOffset = data.targetHitEffectOffset;
        const startPos = data.startPos || this.defaultStartPos;
        const flightDuration = data.flightDuration ?? this.defaultFlightDuration;
        const queueInterval = data.queueInterval ?? this.defaultQueueInterval;
        const startFlyEffects = () => {
            if (token !== this.playToken || !cc.isValid(this.node)) {
                return;
            }
            if (targets.length <= 0) {
                this.scheduleOnce(() => this.finish(token), 0.6);
                return;
            }

            const playback = {
                launchResolvedCount: 0,
                finishedCount: 0,
                hitFinishedCount: 0,
                flightSoundPlayed: false,
                hitSoundPlayed: false,
                mainPhase: this.activeMainEffect ? 'intro' : 'done',
            };
            const tryFinish = () => {
                if (
                    playback.mainPhase === 'done' &&
                    playback.finishedCount >= targets.length &&
                    playback.hitFinishedCount >= targets.length
                ) {
                    this.finish(token);
                }
            };
            const finishMainEffect = () => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                playback.mainPhase = 'done';
                this.clearMainEffect();
                tryFinish();
            };
            const playFollowupEnd = () => {
                if (playback.mainPhase !== 'loop') {
                    return;
                }
                playback.mainPhase = 'end';
                const followupEffect = data.mainFollowupEffect;
                if (!followupEffect) {
                    finishMainEffect();
                    return;
                }
                this.playMainEffectAnimation(token, followupEffect.endClip, finishMainEffect);
            };
            const switchToFollowupEffect = async (onFollowupReady?: () => void) => {
                const followupEffect = data.mainFollowupEffect;
                if (!followupEffect) {
                    finishMainEffect();
                    onFollowupReady?.();
                    return;
                }
                playback.mainPhase = 'switching';
                const followupNode = await this.prepareMainEffect(token, followupEffect.path);
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                if (!followupNode) {
                    finishMainEffect();
                    onFollowupReady?.();
                    return;
                }
                this.setMaskActive(true);
                playback.mainPhase = 'loop';
                if (playback.launchResolvedCount >= targets.length) {
                    playFollowupEnd();
                } else if (!this.playMainEffectAnimation(token, followupEffect.loopClip)) {
                    playFollowupEnd();
                }
                onFollowupReady?.();
            };
            const onFlyLaunchResolved = (launched = false) => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                if (launched && !playback.flightSoundPlayed) {
                    playback.flightSoundPlayed = true;
                    this.playStageSound(token, data.flySoundId);
                }
                playback.launchResolvedCount++;
                if (playback.launchResolvedCount >= targets.length) {
                    playFollowupEnd();
                }
            };

            const preparingFlights = targets.map(target => {
                return this.prepareFlyEffect({
                    target,
                    token,
                    startPos,
                    flightDuration,
                    queueInterval,
                    rotateFlyToTarget: data.rotateFlyToTarget !== false,
                    flyBelowMainEffect: !!data.flyBelowMainEffect,
                    playFlyAnimation: data.playFlyAnimation !== false,
                    hideFlyImmediatelyOnArrival: !!data.hideFlyImmediatelyOnArrival,
                    flyEffectPath,
                    flyEffectClip: data.flyEffectClip,
                    flyTrailEffectPath: data.flyTrailEffectPath,
                    onFlyLaunchResolved,
                    onFlyFinished: () => {
                        playback.finishedCount++;
                        tryFinish();
                    },
                    onHitFinished: () => {
                        playback.hitFinishedCount++;
                        tryFinish();
                    },
                    onHitStarted: () => {
                        if (!playback.hitSoundPlayed) {
                            playback.hitSoundPlayed = true;
                            this.playStageSound(token, data.targetHitSoundId);
                        }
                    },
                    onTargetArrived: index => data.onTargetArrived?.(target, index),
                });
            });
            const introFinished =
                playback.mainPhase === 'intro' && data.mainFollowupEffect
                    ? new Promise<void>(resolve => {
                          if (this.playMainEffectAnimation(token, data.mainEffectClip || '', resolve)) {
                              this.playMainStageSound(token, data.mainSoundId, data.mainSoundDelay);
                          }
                      })
                    : Promise.resolve();
            Promise.all([Promise.all(preparingFlights), introFinished]).then(([startFlights]) => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                const launchFlights = () => {
                    if (token !== this.playToken || !cc.isValid(this.node)) {
                        return;
                    }
                    let launchIndex = 0;
                    startFlights.forEach(startFlight => {
                        if (startFlight) {
                            startFlight(launchIndex++);
                        }
                    });
                };
                if (playback.mainPhase === 'intro') {
                    if (data.mainFollowupEffect) {
                        switchToFollowupEffect(launchFlights);
                        return;
                    }
                    if (
                        this.playMainEffectAnimation(token, data.mainEffectClip || '', () => switchToFollowupEffect())
                    ) {
                        this.playMainStageSound(token, data.mainSoundId, data.mainSoundDelay);
                    }
                }
                launchFlights();
            });
        };

        if (data.mainEffectPath) {
            this.prepareMainEffect(token, data.mainEffectPath).then(startFlyEffects);
            return;
        }

        startFlyEffects();
    }

    private playMainStageSound(token: number, soundId?: string, delay = 0) {
        if (!soundId) {
            return;
        }
        if (!Number.isFinite(delay) || delay <= 0) {
            this.playStageSound(token, soundId);
            return;
        }
        const mainNode = this.activeMainEffect;
        // Authored audio spacing only; never delays the intro or its FINISHED handoff.
        this.scheduleOnce(() => {
            if (
                mainNode &&
                cc.isValid(mainNode, true) &&
                cc.isValid(this.node, true) &&
                this.activeMainEffect === mainNode &&
                mainNode.activeInHierarchy
            ) {
                this.playStageSound(token, soundId);
            }
        }, delay);
    }

    private playStageSound(token: number, soundId?: string) {
        if (soundId && token === this.playToken && cc.isValid(this.node) && !GameBoardEffect.isPrefabEffectDisabled()) {
            SoundManager.Instance.PlaySound(soundId);
        }
    }

    private async prepareMainEffect(token: number, mainEffectPath: string): Promise<cc.Node | undefined> {
        let mainEffect: cc.Node | undefined;
        try {
            mainEffect = await GameBoardEffect.getPooledPrefabEffect({ prefabPath: mainEffectPath, parent: this.node });
        } catch {
            return;
        }

        if (token !== this.playToken || !cc.isValid(this.node) || !mainEffect || !cc.isValid(mainEffect)) {
            GameBoardEffect.putPooledPrefabEffect(mainEffect);
            return;
        }

        this.clearMainEffect(false);
        mainEffect.name = this.getPrefabNodeName(mainEffectPath);
        mainEffect.active = false;
        mainEffect.opacity = 255;
        mainEffect.setPosition(0, 0);
        mainEffect.setScale(1, 1);
        mainEffect.angle = 0;
        mainEffect.setSiblingIndex(this.node.childrenCount - 1);
        this.activeMainEffect = mainEffect;
        return mainEffect;
    }

    private playMainEffectAnimation(token: number, clipName: string, onFinished?: () => void): boolean {
        if (token !== this.playToken || !cc.isValid(this.node)) {
            return false;
        }
        const node = this.activeMainEffect;
        if (!node) {
            onFinished?.();
            return false;
        }
        const animation = cc.isValid(node) ? node.getComponent(cc.Animation) : undefined;
        const clip =
            animation &&
            (clipName
                ? animation.getClips().find(clip => clip.name === clipName)
                : (animation as FeedAnimation).defaultClip);
        if (!animation || !clip) {
            onFinished?.();
            return false;
        }
        animation.targetOff(this);
        if (onFinished) {
            animation.once(
                cc.Animation.EventType.FINISHED,
                () => {
                    if (token === this.playToken && cc.isValid(this.node) && this.activeMainEffect === node) {
                        onFinished();
                    }
                },
                this,
            );
        }
        node.active = true;
        this.playDefaultAnimations(node, clip.name);
        return true;
    }

    private async prepareFlyEffect(data: PrepareFlyEffectData) {
        const {
            target,
            token,
            startPos,
            flightDuration,
            queueInterval,
            rotateFlyToTarget,
            flyBelowMainEffect,
            playFlyAnimation,
            hideFlyImmediatelyOnArrival,
            flyEffectPath,
            flyEffectClip,
            flyTrailEffectPath,
            onFlyLaunchResolved,
            onFlyFinished,
            onHitFinished,
            onHitStarted,
            onTargetArrived,
        } = data;
        let flyNode: cc.Node | undefined;
        try {
            flyNode = await GameBoardEffect.getPooledPrefabEffect({ prefabPath: flyEffectPath, parent: this.node });
        } catch {
            onFlyLaunchResolved();
            onFlyFinished();
            onHitFinished();
            return;
        }

        if (
            token !== this.playToken ||
            !cc.isValid(this.node) ||
            !target ||
            !cc.isValid(target) ||
            !flyNode ||
            !cc.isValid(flyNode)
        ) {
            GameBoardEffect.putPooledPrefabEffect(flyNode);
            onFlyLaunchResolved();
            onFlyFinished();
            onHitFinished();
            return;
        }

        if (flyNode.parent !== this.node) {
            this.node.addChild(flyNode);
        }
        flyNode.name = this.getPrefabNodeName(flyEffectPath);
        flyNode.active = true;
        flyNode.opacity = 0;
        flyNode.setPosition(startPos);
        flyNode.setScale(1, 1);
        if (flyBelowMainEffect && this.activeMainEffect && cc.isValid(this.activeMainEffect)) {
            flyNode.setSiblingIndex(this.activeMainEffect.getSiblingIndex());
        } else {
            flyNode.setSiblingIndex(flyEffectPath === ArtPath['FX_ssjg'].path ? 0 : this.node.childrenCount - 1);
        }
        this.activeFlyNodes.push(flyNode);

        if (flyTrailEffectPath) {
            const canAttachTrail = () =>
                token === this.playToken &&
                cc.isValid(this.node) &&
                cc.isValid(flyNode) &&
                this.activeFlyNodes.indexOf(flyNode) >= 0;
            const trailNode = await GameBoardEffect.showPooledPrefabEffect({
                parent: flyNode,
                prefabPath: flyTrailEffectPath,
                restart: true,
                canAttach: canAttachTrail,
            });
            if (trailNode && canAttachTrail()) {
                trailNode.setPosition(0, 0);
                trailNode.setSiblingIndex(0);
                (flyNode as UIFeedFlyNode).__uiFeedTrailEffect = trailNode;
            } else if (trailNode) {
                GameBoardEffect.putPooledPrefabEffect(trailNode);
            }
        }

        if (
            token !== this.playToken ||
            !cc.isValid(this.node) ||
            !cc.isValid(target) ||
            !cc.isValid(flyNode) ||
            this.activeFlyNodes.indexOf(flyNode) < 0
        ) {
            this.recycleFlyNode(flyNode);
            onFlyLaunchResolved();
            onFlyFinished();
            onHitFinished();
            return;
        }

        const endPos = this.getNodePositionInSelf(target);
        flyNode.angle = rotateFlyToTarget ? this.getHeadToTargetAngle(startPos, endPos) : 0;

        return (index: number) => {
            const startFlight = () => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                if (!cc.isValid(flyNode) || !cc.isValid(target)) {
                    this.recycleFlyNode(flyNode);
                    onFlyLaunchResolved();
                    onFlyFinished();
                    onHitFinished();
                    return;
                }
                flyNode.active = true;
                flyNode.opacity = 255;
                flyNode.setPosition(startPos);
                flyNode.angle = rotateFlyToTarget ? this.getHeadToTargetAngle(startPos, endPos) : 0;
                const clipName =
                    flyEffectClip || (flyEffectPath === ArtPath['FX_ssjg'].path ? ArtPath['FX_ssjg'].clip : '');
                if (playFlyAnimation) {
                    this.playDefaultAnimations(flyNode, clipName);
                } else {
                    this.resetDefaultAnimationsToStart(flyNode, clipName);
                }
                onFlyLaunchResolved(true);
                const finishFlight = () => {
                    onTargetArrived?.(index);
                    this.playTargetHitEffect({ target, token, onFinished: onHitFinished, onStarted: onHitStarted });
                    this.recycleFlyNode(flyNode);
                    onFlyFinished();
                };
                cc.tween(flyNode)
                    .to(flightDuration, { x: endPos.x, y: endPos.y })
                    .call(() => {
                        if (hideFlyImmediatelyOnArrival) {
                            finishFlight();
                            return;
                        }
                        cc.tween(flyNode).to(0.08, { opacity: 0 }).call(finishFlight).start();
                    })
                    .start();
            };
            if (index === 0 || queueInterval <= 0) {
                startFlight();
            } else {
                cc.tween(flyNode)
                    .delay(index * queueInterval)
                    .call(startFlight)
                    .start();
            }
        };
    }

    private playDefaultAnimations(node: cc.Node, clipName = '') {
        let maxDuration = 0;
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const defaultClip = clipName
                ? anim.getClips().find(clip => clip.name === clipName)
                : (anim as FeedAnimation).defaultClip;
            let state: cc.AnimationState | undefined;
            if (defaultClip) {
                state = anim.play(defaultClip.name);
            } else {
                state = anim.play();
            }
            maxDuration = Math.max(maxDuration, this.getAnimationStateDuration(state, defaultClip));
        }
        node.getComponents(cc.ParticleSystem).forEach(ps => {
            ps.node.active = true;
            ps.stopSystem();
            ps.resetSystem();
        });
        node.children.forEach(child => {
            maxDuration = Math.max(maxDuration, this.playDefaultAnimations(child));
        });
        return maxDuration;
    }

    private resetDefaultAnimationsToStart(node: cc.Node, clipName = '') {
        const animation = node.getComponent(cc.Animation);
        if (animation) {
            animation.stop();
            const clip = clipName
                ? animation.getClips().find(item => item.name === clipName)
                : (animation as FeedAnimation).defaultClip || animation.getClips()[0];
            const state = clip ? animation.getAnimationState(clip.name) : undefined;
            if (state) {
                state.time = 0;
                const runtimeState = state as FeedAnimationState;
                if (typeof runtimeState.sample === 'function') {
                    runtimeState.sample();
                } else if (typeof runtimeState._sample === 'function') {
                    runtimeState._sample();
                }
            }
        }
        node.getComponents(cc.ParticleSystem).forEach(ps => ps.stopSystem());
        node.children.forEach(child => this.resetDefaultAnimationsToStart(child));
    }

    private getAnimationStateDuration(state?: cc.AnimationState, defaultClip?: cc.AnimationClip) {
        const runtimeState = state as FeedAnimationState | undefined;
        const duration = Number(runtimeState?.duration || defaultClip?.duration || 0);
        const speed = Math.abs(Number(runtimeState?.speed || 1)) || 1;
        return duration > 0 ? duration / speed : 0;
    }

    private async playTargetHitEffect(data: PlayTargetHitEffectData) {
        const { target, token, onFinished, onStarted } = data;
        if (token !== this.playToken || !target || !cc.isValid(target)) {
            onFinished();
            return;
        }
        if (!this.targetHitEffectPath) {
            onStarted?.();
            onFinished();
            return;
        }

        const effectParent = this.targetHitEffectChildName
            ? target.getChildByName(this.targetHitEffectChildName)
            : target;
        if (!effectParent || !cc.isValid(effectParent)) {
            onFinished();
            return;
        }

        let effectNode: cc.Node | undefined;
        try {
            effectNode = await GameBoardEffect.getPooledPrefabEffect({
                prefabPath: this.targetHitEffectPath,
                parent: effectParent,
            });
        } catch {
            onFinished();
            return;
        }

        if (
            token !== this.playToken ||
            !cc.isValid(this.node) ||
            !target ||
            !cc.isValid(target) ||
            !cc.isValid(effectParent) ||
            !effectNode ||
            !cc.isValid(effectNode)
        ) {
            GameBoardEffect.putPooledPrefabEffect(effectNode);
            onFinished();
            return;
        }

        if (effectNode.parent !== effectParent) {
            effectParent.addChild(effectNode);
        }
        effectNode.name = this.getPrefabNodeName(this.targetHitEffectPath);
        effectNode.active = true;
        effectNode.opacity = 255;
        effectNode.setPosition(this.targetHitEffectOffset?.x ?? 0, this.targetHitEffectOffset?.y ?? 0);
        effectNode.setScale(1, 1);
        effectNode.angle = 0;
        if (this.targetHitEffectPath === ArtPath['FX_tongyongtw'].path) {
            effectNode.zIndex =
                effectParent.children.reduce(
                    (maxZIndex, child) => (child === effectNode ? maxZIndex : Math.max(maxZIndex, child.zIndex)),
                    0,
                ) + 1;
        }
        effectNode.setSiblingIndex(effectParent.childrenCount - 1);
        this.activeTargetEffects.push(effectNode);

        const runtimeEffectNode = effectNode as UIFeedFlyNode;
        const effectToken = (runtimeEffectNode.__uiFeedTargetEffectToken || 0) + 1;
        runtimeEffectNode.__uiFeedTargetEffectToken = effectToken;
        const useAnimationFinished = this.targetHitEffectPath === this.defaultTargetHitEffectPath;
        const animation = useAnimationFinished ? effectNode.getComponent(cc.Animation) : undefined;
        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            cleanup();
            if (
                runtimeEffectNode.__uiFeedTargetEffectToken !== effectToken ||
                token !== this.playToken ||
                !cc.isValid(this.node)
            ) {
                return;
            }
            this.recycleTargetHitEffect(effectNode);
            onFinished();
        };
        const cleanup = () => {
            finished = true;
            this.unschedule(finish);
            if (animation && cc.isValid(animation)) {
                animation.off(cc.Animation.EventType.FINISHED, finish, this);
            }
            if (runtimeEffectNode.__uiFeedTargetEffectCleanup === cleanup) {
                runtimeEffectNode.__uiFeedTargetEffectCleanup = undefined;
            }
        };
        runtimeEffectNode.__uiFeedTargetEffectCleanup = cleanup;
        animation?.once(cc.Animation.EventType.FINISHED, finish, this);
        this.scheduleOnce(
            finish,
            useAnimationFinished ? this.defaultTargetHitEffectFallbackDuration : this.targetHitEffectDuration,
        );
        this.playDefaultAnimations(effectNode, this.targetHitEffectClip);
        onStarted?.();
    }

    private getNodePositionInSelf(node: cc.Node) {
        const worldPos = node.parent
            ? node.parent.convertToWorldSpaceAR(node.getPosition())
            : node.convertToWorldSpaceAR(cc.v2(0, 0));
        return this.node.convertToNodeSpaceAR(worldPos);
    }

    private getPrefabNodeName(prefabPath: string) {
        const parts = prefabPath.split('/');
        return parts[parts.length - 1] || prefabPath;
    }

    private getHeadToTargetAngle(startPos: cc.Vec2, targetPos: cc.Vec2) {
        const dx = targetPos.x - startPos.x;
        const dy = targetPos.y - startPos.y;
        if (dx === 0 && dy === 0) {
            return 0;
        }
        return (Math.atan2(dy, dx) * 180) / Math.PI + this.forwardAngleOffset;
    }

    private recycleFlyNode(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        const index = this.activeFlyNodes.indexOf(node);
        if (index >= 0) {
            this.activeFlyNodes.splice(index, 1);
        }
        const flyNode = node as UIFeedFlyNode;
        GameBoardEffect.putPooledPrefabEffect(flyNode.__uiFeedTrailEffect);
        flyNode.__uiFeedTrailEffect = undefined;
        GameBoardEffect.putPooledPrefabEffect(node);
    }

    private clearFlyNodes() {
        const nodes = this.activeFlyNodes.slice();
        this.activeFlyNodes.length = 0;
        nodes.forEach(node => this.recycleFlyNode(node));
    }

    private setMaskActive(active: boolean) {
        const mask = this.getChildByUrl('mask');
        if (mask && cc.isValid(mask)) {
            mask.active = active;
        }
    }

    private clearMainEffect(hideMask = true) {
        if (hideMask) {
            this.setMaskActive(false);
        }
        if (!this.activeMainEffect) {
            return;
        }
        const node = this.activeMainEffect;
        this.activeMainEffect = undefined;
        if (cc.isValid(node)) {
            node.getComponent(cc.Animation)?.targetOff(this);
        }
        GameBoardEffect.putPooledPrefabEffect(node);
    }

    private recycleTargetHitEffect(node?: cc.Node) {
        if (!node) {
            return;
        }
        const runtimeNode = node as UIFeedFlyNode;
        runtimeNode.__uiFeedTargetEffectCleanup?.();
        runtimeNode.__uiFeedTargetEffectToken = (runtimeNode.__uiFeedTargetEffectToken || 0) + 1;
        const index = this.activeTargetEffects.indexOf(node);
        if (index >= 0) {
            this.activeTargetEffects.splice(index, 1);
        }
        if (!cc.isValid(node)) {
            return;
        }
        GameBoardEffect.putPooledPrefabEffect(node);
    }

    private clearTargetHitEffects() {
        const nodes = this.activeTargetEffects.slice();
        this.activeTargetEffects.length = 0;
        nodes.forEach(node => this.recycleTargetHitEffect(node));
    }

    private finish(token: number) {
        if (token !== this.playToken) {
            return;
        }
        const callback = this.finishCallback;
        this.finishCallback = undefined;
        if (callback) {
            callback();
        }
        if (cc.isValid(this.node)) {
            this.node.destroy();
        }
    }
}
