import UIEventQueue from '../../FrameWork/ui/UIEventQueue';
import { ArtPath } from '../Config/ArtPath';
import { BundleName, ChessType, PieceHigh, PieceWidth } from '../Config/Constant';
import GameBoardCellFactory from './GameBoardCellFactory';
import GameBoardEffectPool from './GameBoardEffectPool';

type GameBoardEffectOwner = cc.Component & {
    getChildByUrl(path: string): cc.Node;
};

type CellEffectPlayback = {
    cell: cc.Node;
    name: string;
    version: number;
    node?: cc.Node;
    animation?: cc.Animation;
    complete?: () => void;
};
type GetPooledPrefabEffectOptions = {
    prefabPath: string;
    parent?: cc.Node;
    allowInMedium?: boolean;
    retainInAllModes?: boolean;
};

export type GameEffectMode = 0 | 1 | 2;

export type DynamicTopEffectName =
    | 'FX_fsqsg'
    | 'FX_feichu'
    | 'FX_beisushanguang'
    | 'FX_wannengbaoshi'
    | 'FX_bingxuedaiji'
    | 'FX_bingxueronghua'
    | 'FX_bingkuaizhakai'
    | 'FX_manjijbbs';

type DynamicTopEffectNode = cc.Node & {
    __gameBoardEffectPoolKey?: string;
    __gameBoardDynamicTopEffect?: boolean;
    __pooledAnimationToken?: number;
    __luckyPieceBottomEffectToken?: number;
    __luckyCreateRevealToken?: number;
};

type RuntimeAnimation = cc.Animation & {
    defaultClip?: cc.AnimationClip;
    _clips?: cc.AnimationClip[];
};

type RuntimeAnimationState = cc.AnimationState & {
    duration?: number;
    speed: number;
    sample?: () => void;
    _sample?: () => void;
};

type PlayPooledPrefabAnimationOptions = {
    owner: cc.Component;
    parent: cc.Node | undefined;
    prefabPath: string;
    clipName?: string;
    onFinished?: () => void;
    fallbackDuration?: number;
    onNodeReady?: (node: cc.Node) => void;
    speed?: number;
    canPlay?: () => boolean;
    retainInAllModes?: boolean;
};

type MistEffectOwner = cc.Component & { readonly isMist2: boolean };

type MistEffectFeedbackOptions = {
    onStarted?: () => void;
    onFinished?: () => void;
    canPlay?: () => boolean;
};

type ShowPooledPrefabEffectOptions = {
    parent: cc.Node | undefined;
    prefabPath: string;
    clipName?: string;
    restart?: boolean;
    canAttach?: () => boolean;
    retainInAllModes?: boolean;
};

type TopEffectRootNode = cc.Node & {
    __gameBoardTopEffectTokens?: Record<string, number>;
};

type WarehouseLeaveEffectRootNode = cc.Node & {
    __warehouseLeaveEffectToken?: number;
};

type AnimationPlaybackState = {
    clipName: string;
    time: number;
    speed: number;
    paused: boolean;
};

type TopEffectPlaybackState = {
    effectName: string;
    occurrence: number;
    animation?: AnimationPlaybackState;
};

type PlayTopCellEffectOptions = {
    owner: cc.Component;
    topNode: cc.Node | undefined;
    effectName: DynamicTopEffectName;
    clipName?: string;
    onFinished?: () => void;
    fallbackDuration?: number;
    canPlay?: () => boolean;
};

type PlayIceTopEffectOptions = {
    owner: cc.Component;
    topNode: cc.Node | undefined;
    onFinished?: () => void;
    canPlay?: () => boolean;
};

type NodeAnimationOptions = {
    node: cc.Node;
    clipName?: string;
    restart?: boolean;
    startTime?: number;
};

type EffectVisualsOptions = {
    node: cc.Node;
    clipName?: string;
    restart?: boolean;
    playback?: AnimationPlaybackState;
};

type TopCellEffectActiveOptions = {
    topNode: cc.Node | undefined;
    effectName: DynamicTopEffectName;
    active: boolean;
    clipName?: string;
};

type WaitForCellAnimationOptions = {
    playback: CellEffectPlayback;
    animation: cc.Animation | undefined;
    state: cc.AnimationState | undefined;
    fallbackDuration: number;
    onFinished: () => void;
};

type SandSuccessEffectOptions = {
    owner: cc.Component;
    topNode: cc.Node | undefined;
    onFinished?: () => void;
    canPlay?: () => boolean;
};

type MistBoardShiftSmokeEffectOptions = {
    owner: MistEffectOwner;
    effectRoot: cc.Node | undefined;
    localPos: cc.Vec2;
    reverseY: boolean;
};

type LuckyCreateRevealEffectOptions = {
    owner: cc.Component;
    parent: cc.Node | undefined;
    type: number;
    onFinished?: () => void;
    onBottomEffectStart?: () => void;
    canPlay?: () => boolean;
};

type SandSuccessBoardCell = {
    mask?: number;
    item?: number;
};

type SandSuccessBoardOptions = {
    center?: { x: number; y: number };
    board: Array<Array<SandSuccessBoardCell | undefined> | undefined>;
    getTopNode: (y: number, x: number) => cc.Node | undefined;
    getItemNode: (y: number, x: number) => cc.Node | undefined;
    includeCenter?: boolean;
};

type SandSuccessBounceNode = cc.Node & {
    __sandSuccessBounceBaseY?: number;
    __sandSuccessBounceToken?: number;
};

const TopEffectPrefabs = [
    { name: 'FX_jiandao', path: ArtPath['FX_jiandao'].path },
    { name: 'FX_jiantou', path: ArtPath['FX_jiantou'].path },
    { name: 'FX_hebing_start', path: ArtPath['FX_hebing_start'].path },
    { name: 'FX_hebing_loop', path: ArtPath['FX_hebing_loop'].path },
    { name: 'FX_hebing_end', path: ArtPath['FX_hebing_end'].path },
    { name: 'FX_hecheng1', path: ArtPath['FX_hecheng1'].path },
    { name: 'FX_hecheng2', path: ArtPath['FX_hecheng2'].path },
    { name: 'FX_hecheng3', path: ArtPath['FX_hecheng3'].path },
];

const DynamicTopEffectPaths: Record<DynamicTopEffectName, string> = {
    'FX_fsqsg': ArtPath['FX_fsqsg'].path,
    'FX_feichu': ArtPath['FX_feichu'].path,
    'FX_beisushanguang': ArtPath['FX_beisushanguang'].path,
    'FX_wannengbaoshi': ArtPath['FX_wannengbaoshi'].path,
    'FX_bingxuedaiji': ArtPath['FX_bingxuedaiji'].path,
    'FX_bingxueronghua': ArtPath['FX_bingxueronghua'].path,
    'FX_bingkuaizhakai': ArtPath['FX_bingkuaizhakai'].path,
    'FX_manjijbbs': ArtPath['FX_manjijbbs'].path,
};

const DynamicTopEffectNames = Object.keys(DynamicTopEffectPaths) as DynamicTopEffectName[];

export default class GameBoardEffect {
    private static effectMode: GameEffectMode = 0;
    public static readonly OrderCompleteEffectPath = ArtPath['FX_dingdanwancheng'].path;
    public static readonly ResourceOrderCompleteEffectPath = ArtPath['FX_shulanwancheng'].path;
    public static readonly RewardPowerEffectPath = ArtPath['FX_tili'].path;
    public static readonly RewardCoinEffectPath = ArtPath['FX_jinbi'].path;
    public static readonly RewardGemEffectPath = ArtPath['FX_shuijing'].path;
    public static readonly RewardExpEffectPath = ArtPath['FX_jingyan'].path;
    private static readonly LuckyCreateRevealEffectPath = ArtPath['FX_hezizhakai'].path;
    private static readonly LuckyCreateRevealEffectClip = ArtPath['FX_hezizhakai'].clip;
    private static readonly SuperLuckyCreateRevealEffectPath = ArtPath['FX_hezizhakaichaoji'].path;
    private static readonly SuperLuckyCreateRevealEffectClip = ArtPath['FX_hezizhakaichaoji'].clip;
    private static readonly LuckyCreateRevealEffectDuration = 1.6;
    private static readonly LuckyPieceBottomEffectPath = ArtPath['FX_tongyongxzg'].path;
    private static readonly LuckyPieceBottomEffectClip = ArtPath['FX_tongyongxzg'].clip;
    private static readonly LuckyPieceBottomEffectDuration = 1;
    private static readonly NormalMaskDustEffectPath = ArtPath['FX_mengchen_box'].path;
    private static readonly NormalMaskDustEffectClip = ArtPath['FX_mengchen_box'].clip;
    private static readonly BuildCdSuccessEffectPath = ArtPath['FX_chongnengzhuangtai'].path;
    private static readonly WarehouseLeaveEffectPath = ArtPath['FX_cangkuguangq'].path;
    private static readonly WarehouseLeaveEffectClip = ArtPath['FX_cangkuguangq'].clip;
    private static readonly SandSuccessEffectPath = ArtPath['FX_shiyongshalou'].path;
    private static readonly MistSellSuccessEffectPath = ArtPath['FX_cxmb_tjzk'].path;
    private static readonly MistSpecialPieceEffectPath = ArtPath['FX_xunhuanquan'].path;
    private static readonly BubblePurchaseEffectPath = ArtPath['FX_qipaogoumai'].path;
    private static readonly BubblePurchaseEffectClip = ArtPath['FX_qipaogoumai'].clip;
    private static readonly BubblePurchaseEffectDuration = 0.3;
    private static readonly BubblePurchaseEffectSpeed = 5 / 6 / GameBoardEffect.BubblePurchaseEffectDuration;
    private static readonly IceIdleEffectPath = ArtPath['FX_bingxuedaiji'].path;
    private static readonly IceMeltEffectPath = ArtPath['FX_bingxueronghua'].path;
    private static readonly IceMeltEffectClip = ArtPath['FX_bingxueronghua'].clip;
    private static readonly SandSuccessItemRiseDuration = 0.12;
    private static readonly SandSuccessItemFallDuration = 0.16;
    private static readonly SandSuccessItemOffsetY = PieceHigh * 0.18;
    private static readonly MergeLevelEffectScale = 2;
    private static readonly MergeTimelineStarDuration = 0.4;
    private static readonly MergeTimelineFadeDuration = 0.2;
    private static topEffectWarmup?: Promise<void>;
    private static topEffectReleaseVersion = 0;
    private cellEffects: CellEffectPlayback[] = [];
    private hebingPreviewEffectKey = '';
    private hebingPreviewEffectToken = 0;

    constructor(
        private owner: GameBoardEffectOwner,
        private getItemLevel: (itemId: number) => number,
    ) {}

    public static isEffectDisabled() {
        return GameBoardEffect.effectMode === 2;
    }

    public static isPrefabEffectDisabled() {
        return GameBoardEffect.effectMode !== 0;
    }

    public static setEffectMode(mode: number, clearResources = true) {
        const normalizedMode = mode === 1 || mode === 2 ? mode : 0;
        GameBoardEffect.effectMode = normalizedMode;
        const prefabDisabled = normalizedMode !== 0;
        GameBoardEffectPool.setEffectsDisabled(prefabDisabled, clearResources);
        if (prefabDisabled && clearResources) {
            GameBoardEffect.releaseBoardEffectPrefabs();
        }
    }

    public static setEffectsDisabled(disabled: boolean) {
        GameBoardEffect.setEffectMode(disabled ? 2 : 0);
    }

    public static async createTopEffectCell(parentGroup: cc.Node | undefined, index: number, rowIndex = 0) {
        if (!parentGroup || !cc.isValid(parentGroup, true)) {
            return undefined;
        }

        const effectNode: cc.Node = new cc.Node();
        effectNode.parent = parentGroup;
        effectNode.name = `piece${index + 1}`;
        effectNode.width = PieceWidth;
        effectNode.height = PieceHigh;
        effectNode.zIndex = GameBoardCellFactory.getCellZIndex(rowIndex, index);
        effectNode.setSiblingIndex(index);

        void GameBoardEffect.preloadTopEffects();
        return cc.isValid(effectNode, true) && cc.isValid(parentGroup, true) ? effectNode : undefined;
    }

    private static preloadTopEffects() {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            return Promise.resolve();
        }
        if (!GameBoardEffect.topEffectWarmup) {
            GameBoardEffect.topEffectWarmup = Promise.all(
                TopEffectPrefabs.map(config => GameBoardEffectPool.preload(config.path)),
            )
                .then(() => undefined)
                .catch(error => {
                    cc.error('[GameBoardEffect] Top effect warmup failed', error);
                });
        }
        return GameBoardEffect.topEffectWarmup;
    }

    private static resetHebingStartVisual(node?: cc.Node) {
        const visualNode = node?.getChildByName('t_gq_0114');
        if (visualNode && cc.isValid(visualNode)) {
            visualNode.opacity = 0;
        }
    }

    public static async restoreTopEffectCells(topEffectRoot: cc.Node | undefined) {
        if (GameBoardEffect.isPrefabEffectDisabled() || !topEffectRoot || !cc.isValid(topEffectRoot)) {
            return false;
        }

        const version = GameBoardEffect.topEffectReleaseVersion;
        await GameBoardEffect.preloadTopEffects();
        return (
            !GameBoardEffect.isPrefabEffectDisabled() &&
            version === GameBoardEffect.topEffectReleaseVersion &&
            cc.isValid(topEffectRoot, true)
        );
    }

    public static releaseBoardEffectPrefabs() {
        GameBoardEffect.topEffectReleaseVersion++;
        GameBoardEffect.topEffectWarmup = undefined;
    }

    private static getPooledPrefabNodeName(prefabPath: string) {
        const parts = prefabPath.split('/');
        return parts[parts.length - 1] || prefabPath;
    }

    private static getDynamicTopEffectPath(effectName: DynamicTopEffectName) {
        const prefabPath = DynamicTopEffectPaths[effectName];
        return prefabPath;
    }

    private static isPooledEffectNode(node?: cc.Node) {
        return !!(node && cc.isValid(node) && (node as DynamicTopEffectNode).__gameBoardEffectPoolKey);
    }

    private static getPooledEffectChild(parent: cc.Node | undefined, nodeName: string) {
        if (!parent || !cc.isValid(parent)) {
            return undefined;
        }
        return parent.children.find(child => child.name === nodeName && GameBoardEffect.isPooledEffectNode(child));
    }

    private static stopNodeAnimation(node: cc.Node | undefined) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
        }
        node.children.forEach(child => GameBoardEffect.stopNodeAnimation(child));
    }

    private static stopNodeTweens(node: cc.Node | undefined) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        node.children.forEach(child => GameBoardEffect.stopNodeTweens(child));
    }

    private static resetParticles(node: cc.Node | undefined) {
        if (!node || !cc.isValid(node)) {
            return 0;
        }
        const particleSystems = node.getComponentsInChildren(cc.ParticleSystem);
        particleSystems.forEach(ps => {
            ps.node.active = true;
            ps.stopSystem();
            ps.resetSystem();
        });
        return particleSystems.length;
    }

    private static stopParticles(node: cc.Node | undefined) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => ps.stopSystem());
    }

    private static playNodeAnimation(options: NodeAnimationOptions) {
        const { node, clipName = '', restart = true, startTime } = options;
        const anim = node.getComponent(cc.Animation);
        if (!anim) {
            return undefined;
        }
        if (restart) {
            anim.stop();
        }
        if (clipName && anim.getAnimationState(clipName)) {
            return anim.play(clipName, startTime);
        }
        const runtimeAnimation = anim as RuntimeAnimation;
        const defaultClip = runtimeAnimation.defaultClip;
        if (defaultClip?.name && anim.getAnimationState(defaultClip.name)) {
            return anim.play(defaultClip.name, startTime);
        }
        const clips = typeof anim.getClips === 'function' ? anim.getClips() : runtimeAnimation._clips;
        const firstClipName = clips?.find(clip => !!clip)?.name;
        if (firstClipName && anim.getAnimationState(firstClipName)) {
            return anim.play(firstClipName, startTime);
        }
        return undefined;
    }

    private static captureNodeAnimationPlayback(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (!anim) {
            return undefined;
        }
        const clips = anim.getClips();
        const state = clips
            .map(clip => anim.getAnimationState(clip.name))
            .find(animationState => !!animationState && (animationState.isPlaying || animationState.isPaused));
        if (!state) {
            return undefined;
        }
        return {
            clipName: state.name,
            time: Number(state.time || 0),
            speed: Number(state.speed || 0),
            paused: state.isPaused,
        } as AnimationPlaybackState;
    }

    private static sampleAnimationState(state: cc.AnimationState) {
        const runtimeState = state as RuntimeAnimationState;
        if (typeof runtimeState.sample === 'function') {
            runtimeState.sample();
        } else if (typeof runtimeState._sample === 'function') {
            runtimeState._sample();
        }
    }

    private static playEffectVisuals(options: EffectVisualsOptions) {
        const { node, clipName = '', restart = true, playback } = options;
        if (GameBoardEffect.isPrefabEffectDisabled() && !GameBoardEffectPool.isRetainedEffect(node)) {
            GameBoardEffect.stopNodeAnimation(node);
            GameBoardEffect.stopNodeTweens(node);
            GameBoardEffect.stopParticles(node);
            node.active = false;
            return undefined;
        }
        const playedState = GameBoardEffect.playNodeAnimation({
            node,
            clipName: playback?.clipName || clipName,
            restart,
            startTime: playback?.time,
        });
        if (playedState && playback) {
            playedState.time = playback.time;
            playedState.speed = playback.speed;
            GameBoardEffect.sampleAnimationState(playedState);
            if (playback.paused) {
                playedState.pause();
            }
        }
        GameBoardEffect.resetParticles(node);
        return playedState;
    }

    private static resetPooledEffectNode(node: cc.Node) {
        node.active = true;
        node.opacity = 255;
        node.setPosition(0, 0);
        node.setScale(1, 1);
        node.angle = 0;
    }

    private static recyclePooledEffectNode(node?: cc.Node) {
        if (node && cc.isValid(node)) {
            const runtimeNode = node as DynamicTopEffectNode;
            runtimeNode.__pooledAnimationToken = (runtimeNode.__pooledAnimationToken || 0) + 1;
            GameBoardEffect.stopParticles(node);
        }
        GameBoardEffectPool.put(node);
    }

    public static stopPooledPrefabAnimation(parent: cc.Node | undefined, prefabPath: string) {
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        const nodeName = GameBoardEffect.getPooledPrefabNodeName(prefabPath);
        GameBoardEffect.recyclePooledEffectNode(GameBoardEffect.getPooledEffectChild(parent, nodeName));
    }

    public static async getPooledPrefabEffect(data: GetPooledPrefabEffectOptions) {
        const { prefabPath, parent, allowInMedium = false, retainInAllModes = false } = data;
        const allowWhenDisabled = allowInMedium && GameBoardEffect.effectMode === 1;
        const node = (await GameBoardEffectPool.get({
            prefabPath,
            parent,
            bundleName: BundleName.BundleMain,
            allowWhenDisabled: retainInAllModes ? 'always' : allowWhenDisabled,
        })) as DynamicTopEffectNode | undefined;
        if (node) {
            node.__gameBoardDynamicTopEffect = false;
        }
        return node;
    }

    public static putPooledPrefabEffect(node?: cc.Node) {
        GameBoardEffect.recyclePooledEffectNode(node);
    }

    public static setPooledPrefabForceStopCallback(node: cc.Node | undefined, callback?: () => void) {
        GameBoardEffectPool.setForceStopCallback(node, callback);
    }

    public static async playPooledPrefabAnimation(options: PlayPooledPrefabAnimationOptions) {
        const {
            owner,
            parent,
            prefabPath,
            clipName = '',
            onFinished,
            fallbackDuration = 0.8,
            onNodeReady,
            speed = 1,
            canPlay,
            retainInAllModes = false,
        } = options;
        if ((GameBoardEffect.isPrefabEffectDisabled() && !retainInAllModes) || !parent || !cc.isValid(parent)) {
            if (onFinished) {
                onFinished();
            }
            return;
        }

        const nodeName = GameBoardEffect.getPooledPrefabNodeName(prefabPath);
        let pooledNode: cc.Node | undefined = GameBoardEffect.getPooledEffectChild(parent, nodeName);
        if (!pooledNode || !cc.isValid(pooledNode)) {
            pooledNode = await GameBoardEffectPool.get({
                prefabPath,
                parent,
                bundleName: BundleName.BundleMain,
                allowWhenDisabled: retainInAllModes ? 'always' : false,
            });
        }
        if (!pooledNode || !cc.isValid(pooledNode)) {
            if (onFinished) {
                onFinished();
            }
            return;
        }
        if (!parent || !cc.isValid(parent)) {
            GameBoardEffect.recyclePooledEffectNode(pooledNode);
            if (onFinished) {
                onFinished();
            }
            return;
        }
        if (canPlay && !canPlay()) {
            GameBoardEffect.recyclePooledEffectNode(pooledNode);
            if (onFinished) {
                onFinished();
            }
            return;
        }

        const effectNode: cc.Node = pooledNode;
        GameBoardEffect.resetPooledEffectNode(effectNode);
        effectNode.setSiblingIndex(parent.children.length - 1);
        const runtimeEffectNode = effectNode as DynamicTopEffectNode;
        const token = (runtimeEffectNode.__pooledAnimationToken || 0) + 1;
        runtimeEffectNode.__pooledAnimationToken = token;
        let finished = false;
        const finish = () => {
            if (finished || !cc.isValid(effectNode) || runtimeEffectNode.__pooledAnimationToken !== token) {
                return;
            }
            finished = true;
            GameBoardEffectPool.setForceStopCallback(effectNode);
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            if (onFinished) {
                onFinished();
            }
        };
        GameBoardEffectPool.setForceStopCallback(effectNode, finish);

        if (onNodeReady) {
            onNodeReady(effectNode);
        } else {
            (effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect = false;
        }
        const playedState = GameBoardEffect.playEffectVisuals({ node: effectNode, clipName });
        if (playedState && speed > 0) {
            (playedState as RuntimeAnimationState).speed = speed;
        }
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim || !playedState) {
            owner.scheduleOnce(finish, fallbackDuration);
            return;
        }

        const runtimeState = playedState as RuntimeAnimationState;
        const stateDuration = Number(runtimeState.duration || 0);
        const stateSpeed = Math.abs(Number(runtimeState.speed || 1)) || 1;
        const duration = stateDuration > 0 ? stateDuration / stateSpeed : fallbackDuration;
        owner.scheduleOnce(finish, duration + 0.05);
    }

    public static async showPooledPrefabEffect(options: ShowPooledPrefabEffectOptions) {
        const { parent, prefabPath, clipName = '', restart = true, canAttach, retainInAllModes = false } = options;
        const retain = retainInAllModes || prefabPath === ArtPath['FX_zhizhendonghua'].path;
        if ((GameBoardEffect.isPrefabEffectDisabled() && !retain) || !parent || !cc.isValid(parent)) {
            return undefined;
        }

        const nodeName = GameBoardEffect.getPooledPrefabNodeName(prefabPath);
        let effectNode = GameBoardEffect.getPooledEffectChild(parent, nodeName);
        if (!effectNode || !cc.isValid(effectNode)) {
            effectNode = await GameBoardEffectPool.get({
                prefabPath,
                bundleName: BundleName.BundleMain,
                allowWhenDisabled: retain ? 'always' : false,
            });
        }
        if (!effectNode || !cc.isValid(effectNode)) {
            return undefined;
        }
        if (canAttach && !canAttach()) {
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            return undefined;
        }
        if (!parent || !cc.isValid(parent)) {
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            return undefined;
        }

        const attachedNode = GameBoardEffect.getPooledEffectChild(parent, nodeName);
        if (attachedNode && attachedNode !== effectNode) {
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            return attachedNode;
        }

        const alreadyPlaying = effectNode.parent === parent && effectNode.active;
        (effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect = false;
        effectNode.name = nodeName;
        if (effectNode.parent !== parent) {
            parent.addChild(effectNode);
        }
        if (!restart && alreadyPlaying) {
            return effectNode;
        }
        GameBoardEffect.resetPooledEffectNode(effectNode);
        effectNode.setSiblingIndex(parent.children.length - 1);
        GameBoardEffect.playEffectVisuals({ node: effectNode, clipName, restart });
        return effectNode;
    }

    public static stopPooledPrefabEffect(parent: cc.Node | undefined, prefabPath: string) {
        GameBoardEffect.stopPooledPrefabAnimation(parent, prefabPath);
    }

    private static getTopEffectRoot(topNode: cc.Node | undefined) {
        const effectRoot = topNode?.getChildByName('effect');
        if (effectRoot && cc.isValid(effectRoot)) {
            return effectRoot as TopEffectRootNode;
        }
        if (topNode && cc.isValid(topNode) && topNode.parent?.parent?.name === 'topEffect') {
            return topNode as TopEffectRootNode;
        }
        return undefined;
    }

    private static getTopEffectToken(effectRoot: TopEffectRootNode, effectName: DynamicTopEffectName) {
        if (!effectRoot.__gameBoardTopEffectTokens) {
            effectRoot.__gameBoardTopEffectTokens = {};
        }
        const token = (effectRoot.__gameBoardTopEffectTokens[effectName] || 0) + 1;
        effectRoot.__gameBoardTopEffectTokens[effectName] = token;
        return token;
    }

    private static isTopEffectTokenCurrent(
        effectRoot: TopEffectRootNode,
        effectName: DynamicTopEffectName,
        token: number,
    ) {
        return cc.isValid(effectRoot) && effectRoot.__gameBoardTopEffectTokens?.[effectName] === token;
    }

    private static getDynamicTopEffectNodes(effectRoot: cc.Node | undefined, effectName: DynamicTopEffectName) {
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return [];
        }
        return effectRoot.children.filter(
            child => child.name === effectName && (child as DynamicTopEffectNode).__gameBoardDynamicTopEffect,
        );
    }

    private static captureActiveTopEffectPlayback(topNode: cc.Node | undefined) {
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            return [];
        }
        const occurrences: Record<string, number> = {};
        return effectRoot.children
            .filter(effectNode => effectNode.active)
            .map(effectNode => {
                const occurrence = occurrences[effectNode.name] || 0;
                occurrences[effectNode.name] = occurrence + 1;
                return {
                    effectName: effectNode.name,
                    occurrence,
                    animation: GameBoardEffect.captureNodeAnimationPlayback(effectNode),
                } as TopEffectPlaybackState;
            });
    }

    private static applyActiveTopEffectPlayback(
        topNode: cc.Node | undefined,
        playbackStates: TopEffectPlaybackState[],
    ) {
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            return;
        }
        const occurrences: Record<string, number> = {};
        effectRoot.children.forEach(effectNode => {
            if (!effectNode.active) {
                return;
            }
            const occurrence = occurrences[effectNode.name] || 0;
            occurrences[effectNode.name] = occurrence + 1;
            const playback = playbackStates.find(
                state => state.effectName === effectNode.name && state.occurrence === occurrence,
            )?.animation;
            GameBoardEffect.playEffectVisuals({ node: effectNode, playback });
        });
    }

    public static restartActiveTopEffects(topNode: cc.Node | undefined, sourceTopNode: cc.Node | undefined = topNode) {
        const playbackStates = GameBoardEffect.captureActiveTopEffectPlayback(sourceTopNode);
        GameBoardEffect.applyActiveTopEffectPlayback(topNode, playbackStates);
    }

    public static transferActiveTopEffect(
        sourceTopNode: cc.Node | undefined,
        targetTopNode: cc.Node | undefined,
        effectName: DynamicTopEffectName,
    ) {
        const sourceRoot = GameBoardEffect.getTopEffectRoot(sourceTopNode);
        const targetRoot = GameBoardEffect.getTopEffectRoot(targetTopNode);
        if (!sourceRoot || !targetRoot) {
            return false;
        }
        const playbackStates = GameBoardEffect.captureActiveTopEffectPlayback(sourceTopNode);
        const sourceEffect = sourceRoot.children.find(child => child.name === effectName && child.active);
        if (!sourceEffect || !cc.isValid(sourceEffect)) {
            return false;
        }
        targetRoot.children
            .filter(child => child !== sourceEffect && child.name === effectName)
            .forEach(child => {
                child.removeFromParent(false);
                GameBoardEffect.recyclePooledEffectNode(child);
            });
        sourceEffect.removeFromParent(false);
        targetRoot.addChild(sourceEffect);
        sourceEffect.setSiblingIndex(targetRoot.children.length - 1);
        GameBoardEffect.applyActiveTopEffectPlayback(targetTopNode, playbackStates);
        return true;
    }

    private static hideStaticTopEffectNodes(effectRoot: cc.Node | undefined, effectName: DynamicTopEffectName) {
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        effectRoot.children.forEach(child => {
            if (child.name !== effectName || (child as DynamicTopEffectNode).__gameBoardDynamicTopEffect) {
                return;
            }
            GameBoardEffect.stopNodeAnimation(child);
            GameBoardEffect.stopParticles(child);
            child.active = false;
        });
    }

    private static putDynamicTopEffectNodes(effectRoot: cc.Node | undefined, effectName: DynamicTopEffectName) {
        GameBoardEffect.getDynamicTopEffectNodes(effectRoot, effectName).forEach(node =>
            GameBoardEffect.recyclePooledEffectNode(node),
        );
    }

    private static resetDynamicTopEffectNode(node: cc.Node) {
        GameBoardEffect.resetPooledEffectNode(node);
        node.width = PieceWidth;
        node.height = PieceHigh;
    }

    public static async setTopCellEffectActive(options: TopCellEffectActiveOptions) {
        const { topNode, effectName, active: requestedActive, clipName = '' } = options;
        let active = requestedActive;
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            return;
        }

        const retain = effectName === 'FX_fsqsg';
        active = active && (retain || !GameBoardEffect.isPrefabEffectDisabled());
        const token = GameBoardEffect.getTopEffectToken(effectRoot, effectName);
        GameBoardEffect.hideStaticTopEffectNodes(effectRoot, effectName);
        if (!active) {
            GameBoardEffect.putDynamicTopEffectNodes(effectRoot, effectName);
            return;
        }

        const existingNode = GameBoardEffect.getDynamicTopEffectNodes(effectRoot, effectName)[0];
        if (existingNode && cc.isValid(existingNode)) {
            if (existingNode.active) {
                existingNode.setSiblingIndex(effectRoot.children.length - 1);
                return;
            }
            GameBoardEffect.resetDynamicTopEffectNode(existingNode);
            existingNode.setSiblingIndex(effectRoot.children.length - 1);
            GameBoardEffect.playEffectVisuals({ node: existingNode, clipName, restart: false });
            return;
        }

        const prefabPath = GameBoardEffect.getDynamicTopEffectPath(effectName);
        if (!prefabPath) {
            return;
        }
        const effectNode = (await GameBoardEffectPool.get({
            prefabPath,
            bundleName: BundleName.BundleMain,
            allowWhenDisabled: retain ? 'always' : false,
        })) as DynamicTopEffectNode | undefined;
        if (!effectNode || !cc.isValid(effectNode)) {
            return;
        }
        if (!GameBoardEffect.isTopEffectTokenCurrent(effectRoot, effectName, token)) {
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            return;
        }
        const currentNode = GameBoardEffect.getDynamicTopEffectNodes(effectRoot, effectName)[0];
        if (currentNode && cc.isValid(currentNode)) {
            GameBoardEffect.recyclePooledEffectNode(effectNode);
            return;
        }

        effectNode.__gameBoardDynamicTopEffect = true;
        effectNode.name = effectName;
        effectRoot.addChild(effectNode);
        GameBoardEffect.resetDynamicTopEffectNode(effectNode);
        effectNode.setSiblingIndex(effectRoot.children.length - 1);
        GameBoardEffect.playEffectVisuals({ node: effectNode, clipName });
    }

    public static clearDynamicTopEffects(topNode: cc.Node | undefined) {
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            return;
        }
        DynamicTopEffectNames.forEach(effectName => {
            GameBoardEffect.getTopEffectToken(effectRoot, effectName);
            GameBoardEffect.hideStaticTopEffectNodes(effectRoot, effectName);
            GameBoardEffect.putDynamicTopEffectNodes(effectRoot, effectName);
        });
    }

    public static playTopCellEffectOnce(options: PlayTopCellEffectOptions) {
        const { owner, topNode, effectName, clipName = '', onFinished, fallbackDuration = 0.8, canPlay } = options;
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            if (onFinished) {
                onFinished();
            }
            return;
        }
        GameBoardEffect.hideStaticTopEffectNodes(effectRoot, effectName);
        const prefabPath = GameBoardEffect.getDynamicTopEffectPath(effectName);
        if (!prefabPath) {
            onFinished?.();
            return;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath,
            clipName,
            onFinished,
            fallbackDuration,
            onNodeReady: effectNode => {
                (effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect = true;
            },
            speed: 1,
            canPlay,
        });
    }

    public static setGeneratorTopEffectActive(topNode: cc.Node | undefined, active: boolean) {
        return GameBoardEffect.setTopCellEffectActive({ topNode, effectName: 'FX_fsqsg', active });
    }

    public static setIceIdleTopEffectActive(topNode: cc.Node | undefined, active: boolean) {
        return GameBoardEffect.setTopCellEffectActive({ topNode, effectName: 'FX_bingxuedaiji', active });
    }

    public static setUniversalGemTopEffectActive(topNode: cc.Node | undefined, active: boolean) {
        return GameBoardEffect.setTopCellEffectActive({ topNode, effectName: 'FX_wannengbaoshi', active });
    }

    public static setMaxCoinGemTopEffectActive(topNode: cc.Node | undefined, active: boolean) {
        return GameBoardEffect.setTopCellEffectActive({ topNode, effectName: 'FX_manjijbbs', active });
    }

    public static playIceBreakTopEffect(options: PlayIceTopEffectOptions) {
        const { owner, topNode, onFinished, canPlay } = options;
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (effectRoot) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playTopCellEffectOnce({
            owner,
            topNode,
            effectName: 'FX_bingkuaizhakai',
            clipName: 'bkzk',
            onFinished,
            fallbackDuration: 0.8,
            canPlay,
        });
    }

    public static playIceMeltTopEffect(options: PlayIceTopEffectOptions) {
        const { owner, topNode, onFinished, canPlay } = options;
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (effectRoot) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playTopCellEffectOnce({
            owner,
            topNode,
            effectName: 'FX_bingxueronghua',
            clipName: GameBoardEffect.IceMeltEffectClip,
            onFinished,
            fallbackDuration: 0.55,
            canPlay,
        });
    }

    public static stopIceMeltTopEffect(topNode: cc.Node | undefined) {
        GameBoardEffect.stopPooledPrefabEffect(
            GameBoardEffect.getTopEffectRoot(topNode),
            GameBoardEffect.IceMeltEffectPath,
        );
    }

    public static playLuckyCreateRevealEffect(options: LuckyCreateRevealEffectOptions) {
        const { owner, parent, type, onFinished, onBottomEffectStart, canPlay } = options;
        const isSuperLucky = type === ChessType.superLuck;
        const effectPath = isSuperLucky
            ? GameBoardEffect.SuperLuckyCreateRevealEffectPath
            : GameBoardEffect.LuckyCreateRevealEffectPath;
        const effectClip = isSuperLucky
            ? GameBoardEffect.SuperLuckyCreateRevealEffectClip
            : GameBoardEffect.LuckyCreateRevealEffectClip;
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent,
            prefabPath: effectPath,
            clipName: effectClip,
            onFinished,
            fallbackDuration: GameBoardEffect.LuckyCreateRevealEffectDuration,
            canPlay,
            onNodeReady: effectNode => {
                (effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect = false;
                onBottomEffectStart?.();
            },
        });
    }

    /** 拖动前结束幸运展示，先作废回调，再恢复可拖动的棋子并回收特效。 */
    public static finishLuckyCreateRevealEffect(
        childNode: cc.Node,
        topNode: cc.Node | undefined,
        bottomNode: cc.Node | undefined,
    ) {
        if (cc.isValid(childNode)) {
            const runtimeChildNode = childNode as DynamicTopEffectNode;
            if (runtimeChildNode.__luckyCreateRevealToken !== undefined) {
                runtimeChildNode.__luckyCreateRevealToken++;
                childNode.active = true;
                const topItemIcon = topNode?.getChildByName('itemIcon');
                if (topItemIcon && cc.isValid(topItemIcon)) {
                    topItemIcon.active = true;
                }
            }
        }
        GameBoardEffect.stopPooledPrefabAnimation(topNode, GameBoardEffect.LuckyCreateRevealEffectPath);
        GameBoardEffect.stopPooledPrefabAnimation(topNode, GameBoardEffect.SuperLuckyCreateRevealEffectPath);
        GameBoardEffect.stopLuckyPieceBottomEffect(bottomNode);
    }

    public static preloadBubblePurchaseEffect() {
        return GameBoardEffectPool.preload(GameBoardEffect.BubblePurchaseEffectPath);
    }

    public static preloadRewardExpEffect() {
        return GameBoardEffectPool.preload(GameBoardEffect.RewardExpEffectPath);
    }

    public static releaseIdleEffectPrefabs() {
        GameBoardEffectPool.releaseIdlePrefabs();
    }

    public static preloadIceEffects() {
        return Promise.all([
            GameBoardEffectPool.preload(GameBoardEffect.IceIdleEffectPath),
            GameBoardEffectPool.preload(GameBoardEffect.IceMeltEffectPath),
        ]);
    }

    public static preloadWarehouseLeaveEffect() {
        return GameBoardEffectPool.preload(GameBoardEffect.WarehouseLeaveEffectPath);
    }

    public static preloadLuckyCreateEffects() {
        return Promise.all([
            GameBoardEffectPool.preload(GameBoardEffect.LuckyCreateRevealEffectPath, { retain: true }),
            GameBoardEffectPool.preload(GameBoardEffect.SuperLuckyCreateRevealEffectPath, { retain: true }),
            GameBoardEffectPool.preload(GameBoardEffect.LuckyPieceBottomEffectPath),
        ]);
    }

    public static playBubblePurchaseEffect(owner: cc.Component, parent: cc.Node | undefined) {
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent,
            prefabPath: GameBoardEffect.BubblePurchaseEffectPath,
            clipName: GameBoardEffect.BubblePurchaseEffectClip,
            fallbackDuration: GameBoardEffect.BubblePurchaseEffectDuration,
            speed: GameBoardEffect.BubblePurchaseEffectSpeed,
        });
    }

    public static playLuckyPieceBottomEffect(owner: cc.Component, bottomNode: cc.Node | undefined) {
        const effectRoot = bottomNode ? bottomNode.getChildByName('effect') : undefined;
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return Promise.resolve(undefined);
        }

        effectRoot.active = true;
        const runtimeEffectRoot = effectRoot as DynamicTopEffectNode;
        const token = Number(runtimeEffectRoot.__luckyPieceBottomEffectToken || 0) + 1;
        runtimeEffectRoot.__luckyPieceBottomEffectToken = token;
        const isCurrent = () =>
            cc.isValid(effectRoot) && Number(runtimeEffectRoot.__luckyPieceBottomEffectToken || 0) === token;
        return GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: GameBoardEffect.LuckyPieceBottomEffectPath,
            clipName: GameBoardEffect.LuckyPieceBottomEffectClip,
            restart: true,
            canAttach: isCurrent,
        }).then(effectNode => {
            if (!effectNode || !isCurrent()) {
                return effectNode;
            }
            owner.scheduleOnce(() => {
                if (isCurrent()) {
                    GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.LuckyPieceBottomEffectPath);
                }
            }, GameBoardEffect.LuckyPieceBottomEffectDuration);
            return effectNode;
        });
    }

    public static stopLuckyPieceBottomEffect(bottomNode: cc.Node | undefined) {
        const effectRoot = bottomNode ? bottomNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            const runtimeEffectRoot = effectRoot as DynamicTopEffectNode;
            runtimeEffectRoot.__luckyPieceBottomEffectToken =
                Number(runtimeEffectRoot.__luckyPieceBottomEffectToken || 0) + 1;
        }
        GameBoardEffect.stopPooledPrefabAnimation(effectRoot, GameBoardEffect.LuckyPieceBottomEffectPath);
    }

    public static playNormalMaskDustEffect(owner: cc.Component, topNode: cc.Node | undefined, onFinished?: () => void) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: GameBoardEffect.NormalMaskDustEffectPath,
            clipName: GameBoardEffect.NormalMaskDustEffectClip,
            onFinished,
            fallbackDuration: 1,
        });
    }

    public static playMistMaskDustEffect(owner: MistEffectOwner, topNode: cc.Node | undefined, onFinished?: () => void) {
        const dust = owner.isMist2 ? ArtPath['FX_mengchen_shatan_1'] : ArtPath['FX_mengchen_shatan'];
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: dust.path,
            clipName: dust.clip,
            onFinished,
            fallbackDuration: 1,
        });
    }

    public static playBuildCdSuccessEffect(owner: cc.Component, topNode: cc.Node | undefined) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: GameBoardEffect.BuildCdSuccessEffectPath,
            fallbackDuration: 1.2,
        });
    }

    public static playWarehouseLeaveEffect(owner: cc.Component, topNode: cc.Node | undefined) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        effectRoot.active = true;
        const effectState = effectRoot as WarehouseLeaveEffectRootNode;
        const token = (effectState.__warehouseLeaveEffectToken || 0) + 1;
        effectState.__warehouseLeaveEffectToken = token;
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: GameBoardEffect.WarehouseLeaveEffectPath,
            clipName: GameBoardEffect.WarehouseLeaveEffectClip,
            fallbackDuration: 1.7,
            canPlay: () =>
                cc.isValid(topNode) && cc.isValid(effectRoot) && effectState.__warehouseLeaveEffectToken === token,
        });
    }

    public static stopWarehouseLeaveEffect(topNode: cc.Node | undefined) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        const effectState = effectRoot as WarehouseLeaveEffectRootNode;
        effectState.__warehouseLeaveEffectToken = (effectState.__warehouseLeaveEffectToken || 0) + 1;
        GameBoardEffect.stopPooledPrefabAnimation(effectRoot, GameBoardEffect.WarehouseLeaveEffectPath);
    }

    public static playSandSuccessEffect(options: SandSuccessEffectOptions) {
        const { owner, topNode, onFinished, canPlay } = options;
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        let animation: cc.Animation | undefined;
        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            if (animation && cc.isValid(animation)) {
                animation.off(cc.Animation.EventType.FINISHED, finish);
            }
            if (onFinished) {
                onFinished();
            }
        };
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: GameBoardEffect.SandSuccessEffectPath,
            onFinished: finish,
            fallbackDuration: 1,
            onNodeReady: effectNode => {
                animation = effectNode.getComponent(cc.Animation);
                if (animation) {
                    animation.once(cc.Animation.EventType.FINISHED, finish);
                }
            },
            speed: 1,
            canPlay,
        });
    }

    public static playMistSellSuccessEffect(owner: cc.Component, topNode: cc.Node | undefined) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: GameBoardEffect.MistSellSuccessEffectPath,
            fallbackDuration: 1,
        });
    }

    public static playMistBoardShiftSmokeEffect(options: MistBoardShiftSmokeEffectOptions) {
        const { owner, effectRoot, localPos, reverseY } = options;
        const mist2 = owner.isMist2;
        const smoke = mist2 ? ArtPath['FX_cxmb_yanwu_1'] : ArtPath['FX_cxmb_yanwu'];
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: smoke.path,
            fallbackDuration: 1,
            onNodeReady: effectNode => {
                effectNode.setPosition(localPos);
                // 地脉探宝的烟雾已按棋盘上升方向制作。
                effectNode.scaleY = reverseY && !mist2 ? -1 : 1;
            },
        });
    }

    public static playMistDigHintEffect(owner: MistEffectOwner, topNode: cc.Node | undefined) {
        const hint = owner.isMist2 ? ArtPath['FX_cxmb_chanzi_1'] : ArtPath['FX_cxmb_chanzi'];
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: hint.path,
            clipName: hint.clip,
            fallbackDuration: 1,
        });
    }

    public static playMistDigEffect(
        owner: MistEffectOwner,
        topNode: cc.Node | undefined,
        feedback: MistEffectFeedbackOptions = {},
    ) {
        const dig = owner.isMist2 ? ArtPath['FX_chanzi_1'] : ArtPath['FX_chanzi'];
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        if (GameBoardEffect.isPrefabEffectDisabled() && (!feedback.canPlay || feedback.canPlay())) {
            feedback.onStarted?.();
        }
        const digEffect = GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: dig.path,
            clipName: dig.clip,
            onFinished: feedback.onFinished,
            onNodeReady: () => feedback.onStarted?.(),
            canPlay: feedback.canPlay,
            fallbackDuration: 0.5,
        });
        GameBoardEffect.playMistMaskDustEffect(owner, topNode);
        return digEffect;
    }

    public static setMistSpecialPieceEffectActive(topNode: cc.Node | undefined, active: boolean) {
        const effectRoot = topNode ? topNode.getChildByName('effect') : undefined;
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        const effectState = effectRoot as cc.Node & {
            __mistSpecialPieceEffectToken?: number;
            __mistSpecialPieceEffectActive?: boolean;
        };
        const token = (effectState.__mistSpecialPieceEffectToken || 0) + 1;
        effectState.__mistSpecialPieceEffectToken = token;
        effectState.__mistSpecialPieceEffectActive = active;
        if (!active) {
            GameBoardEffect.stopPooledPrefabEffect(effectRoot, GameBoardEffect.MistSpecialPieceEffectPath);
            return;
        }

        effectRoot.active = true;
        const canAttach = () =>
            cc.isValid(topNode) &&
            cc.isValid(effectRoot) &&
            effectState.__mistSpecialPieceEffectToken === token &&
            effectState.__mistSpecialPieceEffectActive === true;
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: GameBoardEffect.MistSpecialPieceEffectPath,
            restart: false,
            canAttach,
        }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode)) {
                return;
            }
            if (
                !cc.isValid(topNode) ||
                !cc.isValid(effectRoot) ||
                effectNode.parent !== effectRoot ||
                effectState.__mistSpecialPieceEffectToken !== token ||
                effectState.__mistSpecialPieceEffectActive !== true
            ) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectNode.setPosition(0, 0);
            effectNode.setScale(1, 1);
            effectNode.opacity = 255;
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
        });
    }

    public static playMistPointTierEffect(
        owner: MistEffectOwner,
        effectRoot: cc.Node | undefined,
        feedback: MistEffectFeedbackOptions = {},
    ) {
        const chest = owner.isMist2 ? ArtPath['FX_cxmb_baxiang_1'] : ArtPath['FX_cxmb_baxiang'];
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.active = true;
        }
        if (GameBoardEffect.isPrefabEffectDisabled() && (!feedback.canPlay || feedback.canPlay())) {
            feedback.onStarted?.();
        }
        return GameBoardEffect.playPooledPrefabAnimation({
            owner,
            parent: effectRoot,
            prefabPath: chest.path,
            clipName: chest.clip,
            onFinished: feedback.onFinished,
            onNodeReady: () => feedback.onStarted?.(),
            canPlay: feedback.canPlay,
            fallbackDuration: 1.7,
        });
    }

    public static playSandSuccessItemBounce(itemNode: cc.Node | undefined, onFinished?: () => void) {
        if (GameBoardEffect.isEffectDisabled() || !itemNode || !cc.isValid(itemNode) || !itemNode.active) {
            if (onFinished) {
                onFinished();
            }
            return;
        }

        const bounceNode = itemNode as SandSuccessBounceNode;
        const baseY =
            bounceNode.__sandSuccessBounceBaseY !== undefined ? bounceNode.__sandSuccessBounceBaseY : itemNode.y;
        const token = (bounceNode.__sandSuccessBounceToken || 0) + 1;
        bounceNode.__sandSuccessBounceBaseY = baseY;
        bounceNode.__sandSuccessBounceToken = token;

        cc.Tween.stopAllByTarget(itemNode);
        itemNode.y = baseY;
        cc.tween(itemNode)
            .to(
                GameBoardEffect.SandSuccessItemRiseDuration,
                { y: baseY + GameBoardEffect.SandSuccessItemOffsetY },
                { easing: 'quadOut' },
            )
            .to(GameBoardEffect.SandSuccessItemFallDuration, { y: baseY }, { easing: 'quadIn' })
            .call(() => {
                if (cc.isValid(itemNode) && bounceNode.__sandSuccessBounceToken === token) {
                    itemNode.y = baseY;
                    delete bounceNode.__sandSuccessBounceBaseY;
                    delete bounceNode.__sandSuccessBounceToken;
                }
                if (onFinished) {
                    onFinished();
                }
            })
            .start();
    }

    public static playSandSuccessBoardEffects(owner: cc.Component, options: SandSuccessBoardOptions) {
        if (GameBoardEffect.isEffectDisabled() || !cc.isValid(owner.node)) {
            return;
        }
        const center = options.center;
        if (!center || center.x < 0 || center.y < 0) {
            return;
        }

        const effectRings: { x: number; y: number }[][] = [];
        options.board.forEach((row, y) => {
            if (!row) {
                return;
            }
            row.forEach((cell, x) => {
                if (Number(cell?.mask) !== 0 || !(Number(cell?.item) > 0)) {
                    return;
                }
                const radius = Math.max(Math.abs(x - center.x), Math.abs(y - center.y));
                if (radius <= 0 && !options.includeCenter) {
                    return;
                }
                if (!effectRings[radius]) {
                    effectRings[radius] = [];
                }
                effectRings[radius].push({ x, y });
            });
        });

        const queue = owner.node.getComponent(UIEventQueue) || owner.node.addComponent(UIEventQueue);
        effectRings.forEach(cells =>
            queue.enqueue(done => {
                if (!cc.isValid(owner.node) || GameBoardEffect.isEffectDisabled()) {
                    done();
                    return;
                }
                let remainingAnimations = cells.length * 2;
                const finishAnimation = () => {
                    remainingAnimations--;
                    if (remainingAnimations === 0) {
                        done();
                    }
                };
                cells.forEach(cell => {
                    const itemNode = options.getItemNode(cell.y, cell.x);
                    const canPlay = () =>
                        cc.isValid(owner.node) &&
                        !GameBoardEffect.isEffectDisabled() &&
                        Number(options.board[cell.y]?.[cell.x]?.mask) === 0 &&
                        Number(options.board[cell.y]?.[cell.x]?.item) > 0 &&
                        !!itemNode &&
                        cc.isValid(itemNode) &&
                        itemNode.activeInHierarchy &&
                        options.getItemNode(cell.y, cell.x) === itemNode;
                    if (!canPlay()) {
                        finishAnimation();
                        finishAnimation();
                        return;
                    }
                    let bounceFinished = false;
                    const finishBounce = () => {
                        if (bounceFinished) {
                            return;
                        }
                        bounceFinished = true;
                        owner.unschedule(finishBounce);
                        finishAnimation();
                    };
                    owner.scheduleOnce(
                        finishBounce,
                        GameBoardEffect.SandSuccessItemRiseDuration +
                            GameBoardEffect.SandSuccessItemFallDuration +
                            0.05,
                    );
                    GameBoardEffect.playSandSuccessItemBounce(itemNode, finishBounce);
                    GameBoardEffect.playSandSuccessEffect({
                        owner,
                        topNode: options.getTopNode(cell.y, cell.x),
                        onFinished: finishAnimation,
                        canPlay,
                    });
                });
            }),
        );
    }

    private getTransitionKey(x: number, y: number) {
        return `${y}-${x}`;
    }

    private getTopEffectCell(x: number, y: number) {
        const topEffect = this.owner.getChildByUrl('Root/Board/topEffect');
        const group = topEffect?.getChildByName(`group${y}`);
        return group?.getChildByName(`piece${x + 1}`) || group?.children[x];
    }

    private isCellEffectCurrent(playback: CellEffectPlayback) {
        return (
            this.cellEffects.indexOf(playback) >= 0 &&
            playback.version === GameBoardEffect.topEffectReleaseVersion &&
            !GameBoardEffect.isPrefabEffectDisabled() &&
            cc.isValid(this.owner, true) &&
            cc.isValid(this.owner.node, true) &&
            cc.isValid(playback.cell, true) &&
            (!playback.node || (cc.isValid(playback.node, true) && playback.node.parent === playback.cell))
        );
    }

    private releaseCellEffect(playback: CellEffectPlayback) {
        const index = this.cellEffects.indexOf(playback);
        if (index < 0) return;
        this.cellEffects.splice(index, 1);
        if (playback.complete) {
            this.owner.unschedule(playback.complete);
            if (playback.animation && cc.isValid(playback.animation)) {
                playback.animation.off(cc.Animation.EventType.FINISHED, playback.complete, this);
            }
            playback.complete = undefined;
        }
        GameBoardEffectPool.put(playback.node);
    }

    private async acquireCellEffect(x: number, y: number, name: string) {
        const cell = this.getTopEffectCell(x, y);
        const config = TopEffectPrefabs.find(entry => entry.name === name);
        if (!cell || !cc.isValid(cell, true) || !config || GameBoardEffect.isPrefabEffectDisabled()) return undefined;
        this.stopCellEffect(x, y, name);
        const playback: CellEffectPlayback = { cell, name, version: GameBoardEffect.topEffectReleaseVersion };
        this.cellEffects.push(playback);
        const node = await GameBoardEffectPool.get({ prefabPath: config.path });
        if (!node || !cc.isValid(node, true) || !this.isCellEffectCurrent(playback)) {
            GameBoardEffectPool.put(node);
            this.releaseCellEffect(playback);
            return undefined;
        }
        playback.node = node;
        node.active = false;
        node.name = name;
        node.width = PieceWidth;
        node.height = PieceHigh;
        node.parent = cell;
        GameBoardEffectPool.setForceStopCallback(node, () => {
            if (
                (name === 'FX_hebing_start' || name === 'FX_hebing_loop') &&
                this.hebingPreviewEffectKey === this.getTransitionKey(x, y)
            ) {
                this.hebingPreviewEffectKey = '';
                this.hebingPreviewEffectToken++;
            }
            this.releaseCellEffect(playback);
        });
        return playback;
    }

    private waitForCellAnimation(options: WaitForCellAnimationOptions) {
        const { playback, animation, state, fallbackDuration, onFinished } = options;
        const complete = () => {
            if (!this.isCellEffectCurrent(playback)) {
                this.releaseCellEffect(playback);
                return;
            }
            this.releaseCellEffect(playback);
            onFinished();
        };
        playback.animation = animation;
        playback.complete = complete;
        animation?.on(cc.Animation.EventType.FINISHED, complete, this);
        const duration = Number(state?.duration || animation?.defaultClip?.duration || fallbackDuration);
        const speed = Math.abs(Number(state?.speed || 1)) || 1;
        this.owner.scheduleOnce(complete, duration / speed + 0.05);
    }

    private resetTopEffectNodeTransform(node?: cc.Node) {
        if (!node || !cc.isValid(node)) return;
        node.setPosition(0, 0);
        node.setScale(1, 1);
        node.opacity = 255;
    }

    private stopEffectNode(node?: cc.Node) {
        if (!node || !cc.isValid(node)) return;
        cc.Tween.stopAllByTarget(node);
        GameBoardEffect.stopNodeAnimation(node);
        GameBoardEffect.stopParticles(node);
        node.active = false;
    }

    public async playCellEffectOnce(x: number, y: number, name: string) {
        const playback = await this.acquireCellEffect(x, y, name);
        if (!playback) return;
        if (!this.isCellEffectCurrent(playback)) {
            this.releaseCellEffect(playback);
            return;
        }
        const effectNode = playback.node;
        if (!effectNode) {
            this.releaseCellEffect(playback);
            return;
        }
        this.stopEffectNode(effectNode);
        this.resetTopEffectNodeTransform(effectNode);
        effectNode.active = true;
        const animation = effectNode.getComponent(cc.Animation);
        const state = animation?.play();
        this.waitForCellAnimation({ playback, animation, state, fallbackDuration: 0.5, onFinished: () => {} });
    }

    public stopCellEffect(x: number, y: number, name: string) {
        const cell = this.getTopEffectCell(x, y);
        this.cellEffects
            .filter(playback => playback.cell === cell && playback.name === name)
            .forEach(playback => this.releaseCellEffect(playback));
    }

    public clearAllTopEffectNodes() {
        this.hebingPreviewEffectKey = '';
        this.hebingPreviewEffectToken++;
        this.cellEffects.slice().forEach(playback => this.releaseCellEffect(playback));
        const topEffect = this.owner.getChildByUrl('Root/Board/topEffect');
        if (!topEffect || !cc.isValid(topEffect)) {
            return;
        }
        topEffect.children.forEach(row => {
            row.children.forEach(cell => {
                cell.children.slice().forEach(effectNode => {
                    if ((effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect) {
                        return;
                    }
                    this.stopEffectNode(effectNode);
                });
            });
        });
    }

    public clearHebingPreviewEffect(playEnd = true) {
        if (!this.hebingPreviewEffectKey) {
            return;
        }
        const [yText, xText] = this.hebingPreviewEffectKey.split('-');
        const x = Number(xText);
        const y = Number(yText);
        this.hebingPreviewEffectKey = '';
        this.hebingPreviewEffectToken++;
        this.stopCellEffect(x, y, 'FX_hebing_start');
        this.stopCellEffect(x, y, 'FX_hebing_loop');
        this.stopCellEffect(x, y, 'FX_hebing_end');
        if (playEnd && !GameBoardEffect.isPrefabEffectDisabled()) {
            void this.playCellEffectOnce(x, y, 'FX_hebing_end');
        }
    }

    public async playHebingPreviewEffect(x: number, y: number) {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            this.clearHebingPreviewEffect(false);
            return;
        }
        const key = this.getTransitionKey(x, y);
        if (this.hebingPreviewEffectKey === key) {
            return;
        }
        this.clearHebingPreviewEffect();
        this.stopCellEffect(x, y, 'FX_hebing_end');
        this.hebingPreviewEffectKey = key;
        const token = ++this.hebingPreviewEffectToken;
        const playback = await this.acquireCellEffect(x, y, 'FX_hebing_start');
        if (!playback || !this.isCellEffectCurrent(playback) || token !== this.hebingPreviewEffectToken) {
            if (playback) this.releaseCellEffect(playback);
            if (token === this.hebingPreviewEffectToken) this.hebingPreviewEffectKey = '';
            return;
        }
        const startNode = playback.node;
        if (!startNode) {
            this.releaseCellEffect(playback);
            return;
        }
        this.stopEffectNode(startNode);
        this.resetTopEffectNodeTransform(startNode);
        GameBoardEffect.resetHebingStartVisual(startNode);
        startNode.active = true;

        const playLoop = async () => {
            if (this.hebingPreviewEffectKey !== key || token !== this.hebingPreviewEffectToken) {
                return;
            }
            const loopPlayback = await this.acquireCellEffect(x, y, 'FX_hebing_loop');
            if (
                !loopPlayback ||
                !this.isCellEffectCurrent(loopPlayback) ||
                this.hebingPreviewEffectKey !== key ||
                token !== this.hebingPreviewEffectToken
            ) {
                if (loopPlayback) this.releaseCellEffect(loopPlayback);
                if (token === this.hebingPreviewEffectToken) this.hebingPreviewEffectKey = '';
                return;
            }
            const loopNode = loopPlayback.node;
            if (!loopNode) {
                this.releaseCellEffect(loopPlayback);
                return;
            }
            this.resetTopEffectNodeTransform(loopNode);
            loopNode.active = true;
            const loopAnim = loopNode.getComponent(cc.Animation);
            if (loopAnim) {
                loopAnim.stop();
                if (loopAnim.getAnimationState(ArtPath['FX_hebing_loop'].clip)) {
                    loopAnim.play(ArtPath['FX_hebing_loop'].clip);
                } else {
                    loopAnim.play();
                }
            }
        };

        const startAnim = startNode.getComponent(cc.Animation);
        if (!startAnim) {
            this.waitForCellAnimation({
                playback,
                animation: undefined,
                state: undefined,
                fallbackDuration: 0.5,
                onFinished: () => {
                    void playLoop();
                },
            });
            return;
        }
        startAnim.stop();
        const startState = startAnim.getAnimationState(ArtPath['FX_hebing_start'].clip)
            ? startAnim.play(ArtPath['FX_hebing_start'].clip)
            : startAnim.play();
        this.waitForCellAnimation({
            playback,
            animation: startAnim,
            state: startState,
            fallbackDuration: 0.5,
            onFinished: () => {
                void playLoop();
            },
        });
    }

    public clearMergePreviewEffect(playEnd = true) {
        this.clearHebingPreviewEffect(playEnd);
    }

    public playMergePreviewEffect(x: number, y: number) {
        this.playHebingPreviewEffect(x, y);
    }

    public clearShearsPreviewEffect(playEnd = true) {
        this.clearHebingPreviewEffect(playEnd);
    }

    public playShearsPreviewEffect(x: number, y: number) {
        this.playHebingPreviewEffect(x, y);
    }

    public clearUniversalPreviewEffect(playEnd = true) {
        this.clearHebingPreviewEffect(playEnd);
    }

    public playUniversalPreviewEffect(x: number, y: number) {
        this.playHebingPreviewEffect(x, y);
    }

    private getMergeLevelEffectName(itemId: number) {
        const level = Number(this.getItemLevel(itemId) || 0);
        if (level <= 3) {
            return '';
        }
        if (level <= 5) {
            return 'FX_hecheng1';
        }
        if (level <= 8) {
            return 'FX_hecheng2';
        }
        if (level >= 9) {
            return 'FX_hecheng3';
        }
        return '';
    }

    private getMergeLevelEffectClipName(effectName: string) {
        if (effectName === 'FX_hecheng1') {
            return 'hebing';
        }
        if (effectName === 'FX_hecheng2') {
            return 'hebingb';
        }
        if (effectName === 'FX_hecheng3') {
            return 'hebing2';
        }
        return '';
    }

    private clearMergeLevelEffects(x: number, y: number) {
        ['FX_hecheng1', 'FX_hecheng2', 'FX_hecheng3'].forEach(name => {
            this.stopCellEffect(x, y, name);
        });
    }

    public clearMergeTimelineEffects(x: number, y: number) {
        this.clearMergeLevelEffects(x, y);
    }

    public async playMergeTimelineStars(x: number, y: number, itemId: number) {
        const effectName = this.getMergeLevelEffectName(itemId);
        this.clearMergeLevelEffects(x, y);
        if (!effectName || GameBoardEffect.isPrefabEffectDisabled()) {
            return;
        }
        const playback = await this.acquireCellEffect(x, y, effectName);
        if (!playback) return;
        if (!this.isCellEffectCurrent(playback)) {
            this.releaseCellEffect(playback);
            return;
        }
        const effectNode = playback.node;
        if (!effectNode) {
            this.releaseCellEffect(playback);
            return;
        }
        this.resetTopEffectNodeTransform(effectNode);
        effectNode.setScale(GameBoardEffect.MergeLevelEffectScale, GameBoardEffect.MergeLevelEffectScale);
        effectNode.active = true;

        const anim = effectNode.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const clipName = this.getMergeLevelEffectClipName(effectName);
            const playedState = clipName && anim.getAnimationState(clipName) ? anim.play(clipName) : anim.play();
            const stateDuration = Number((playedState as RuntimeAnimationState)?.duration || 0);
            if (playedState && stateDuration > 0) {
                (playedState as RuntimeAnimationState).speed =
                    stateDuration / GameBoardEffect.MergeTimelineStarDuration;
            }
        }

        cc.tween(effectNode)
            .delay(GameBoardEffect.MergeTimelineStarDuration - GameBoardEffect.MergeTimelineFadeDuration)
            .to(GameBoardEffect.MergeTimelineFadeDuration, { opacity: 0 }, { easing: 'sineIn' })
            .call(() => {
                this.releaseCellEffect(playback);
            })
            .start();
    }

    public async playMergeLevelEffect(x: number, y: number, itemId: number) {
        const effectName = this.getMergeLevelEffectName(itemId);
        this.clearMergeLevelEffects(x, y);
        if (!effectName || GameBoardEffect.isPrefabEffectDisabled()) {
            return;
        }
        const playback = await this.acquireCellEffect(x, y, effectName);
        if (!playback) return;
        if (!this.isCellEffectCurrent(playback)) {
            this.releaseCellEffect(playback);
            return;
        }
        const effectNode = playback.node;
        if (!effectNode) {
            this.releaseCellEffect(playback);
            return;
        }
        this.resetTopEffectNodeTransform(effectNode);
        effectNode.setScale(GameBoardEffect.MergeLevelEffectScale, GameBoardEffect.MergeLevelEffectScale);
        effectNode.active = true;
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            this.waitForCellAnimation({
                playback,
                animation: undefined,
                state: undefined,
                fallbackDuration: 0.8,
                onFinished: () => {},
            });
            return;
        }

        anim.stop();
        const clipName = this.getMergeLevelEffectClipName(effectName);
        const playedState = clipName && anim.getAnimationState(clipName) ? anim.play(clipName) : anim.play();
        this.waitForCellAnimation({
            playback,
            animation: anim,
            state: playedState,
            fallbackDuration: 0.8,
            onFinished: () => {},
        });
    }

    public playPieceFlyInEffect(topNode?: cc.Node, onFinished?: () => void) {
        const effectRoot = GameBoardEffect.getTopEffectRoot(topNode);
        if (!effectRoot) {
            onFinished?.();
            return;
        }
        effectRoot.active = true;
        GameBoardEffect.hideStaticTopEffectNodes(effectRoot, 'FX_feichu');
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this.owner,
            parent: effectRoot,
            prefabPath: DynamicTopEffectPaths['FX_feichu'],
            clipName: 'feichu',
            onFinished,
            fallbackDuration: 0.8,
            onNodeReady: effectNode => {
                (effectNode as DynamicTopEffectNode).__gameBoardDynamicTopEffect = true;
                const visualNode = effectNode.getChildByName('t_gq_0114');
                if (visualNode && cc.isValid(visualNode)) {
                    visualNode.active = true;
                    visualNode.opacity = 255;
                }
            },
        });
    }
}
