import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, GuideType, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import SDKAdapter from '../../SDKAdapter';
import type { TouchNodeWithListener, RealAniData, RealProgressInfo } from '../../Config/types';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import UIUtil from '../Util/UIUtil';
import UIRealPersonPkShipNodeUICtrl, {
    RealPersonPkShipEffectPath,
    RealPersonPkShipPrefabPath,
    type RealPersonPkShipResources,
} from './UIRealPersonPkShipNodeUICtrl';
import UIGameUICtrl from '../UIGameUICtrl';

const SELF_LANE_INDEX = 2;
/** 其他玩家按第 4、2、5、1 赛道放入，数组下标从 0 开始 */
const OTHER_PLAYER_LANE_INDEXES = [3, 1, 4, 0];

interface PlayBoxAnimationData {
    oldAni: RealAniData;
    newAni: RealAniData;
    delay?: number;
    endCallback?: () => void;
}

export default class UIRealPersonPkMainUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private roleNode!: cc.Node;
    private shipNode!: cc.Node;
    private ships!: Map<number, cc.Node>;
    private roles!: Map<number, cc.Node>;
    private isPlayingAni: boolean = false;
    private titleLabel!: cc.Label;
    private contentNode!: cc.Node;
    private titleNode!: cc.Node;
    private startBtn!: cc.Node;
    private round: number = -1;

    private boxNode!: cc.Node;
    private touchNode!: cc.Node;

    private aniData!: RealAniData;
    private newAniData!: RealAniData;

    private maxScore: number = 0;

    private boxNodes: Map<number, cc.Node> = new Map<number, cc.Node>();

    // 赛道id对应玩家id
    private lanePlayerIds: number[] = [0, 0, 0, 0, 0];
    // 赛道宽
    private laneWidth: number = 125;
    private scoreLabel!: cc.Label;

    private rankBgNode!: cc.Node;

    private _needPlayAnimation: boolean = false;

    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private showingRewardRank: number = 0;
    private callBack: string = '';
    private isStart: boolean = false;

    private shipPrefab!: cc.Prefab;
    private boxEffectPrefab!: cc.Prefab;
    private shipResources: RealPersonPkShipResources = {};

    private _isInit: boolean = false;
    private _initPromise: Promise<void> | null = null;
    private _isClosing: boolean = false;
    private closeCallbacks: Array<() => void> = [];
    private popupFlowFinished = false;

    private mainAsset!: MainAsset;
    private guideHost!: GuideCommonHost;
    private enterGameAfterGuideFinished = false;
    private popupEnterScale = 1;
    private popupLifecycleStarted = false;
    private popupStaticReady = false;
    private popupContentReady = false;
    private popupEnterWaitingForOrder = false;
    private popupEnterStarted = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.popupEnterScale = this.node.scale;

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.bindNodes();
        this.bindEvents();
    }

    start() {
        this.popupLifecycleStarted = true;
        this.popupEnterWaitingForOrder = this.isOrderCompletionPresentationActive();
        if (this.popupEnterWaitingForOrder) {
            this.node.scale = 0;
        }
        this.tryPlayPopupEnter();
    }

    public async initData(data: { isStart: boolean; callBack?: string }) {
        this.callBack = data?.callBack ?? '';
        this.round = this.model.currentRound;
        this.roles = new Map<number, cc.Node>();
        this.ships = new Map<number, cc.Node>();
        this.aniData = this.model.getLocalAniData(this.round);
        this.maxScore = this.model.getMaxScore(this.round);
        this.isStart = data.isStart;

        if (!this._initPromise) {
            this._initPromise = this.initializeUI();
        }
        await this._initPromise;

        this.updateUI();
    }

    private async initializeUI(): Promise<void> {
        this.node.scale = 0;
        this.setStartButtonInteractable(false);
        const guidePromise = this.guideHost.tryPrepareGuide({
            id: GuideType.RealPersonPk,
            subId: 1,
            showImmediately: false,
        });
        await this.initUI();
        if (!cc.isValid(this.node) || this._isClosing) {
            return;
        }

        this.hideRankBgNode();
        this.updateUI();
        this.popupStaticReady = true;
        this.tryPlayPopupEnter();
        void this.prepareNextViews();

        await guidePromise;
        if (!cc.isValid(this.node) || this._isClosing) {
            return;
        }

        this.popupContentReady = true;
        this.tryPlayPopupEnter();
    }

    private isOrderCompletionPresentationActive(): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        return !!gameNode?.getComponent(UIGameUICtrl)?.isOrderCompletionPresentationActive();
    }

    private onOrderCompletionPresentationFinished(): void {
        if (!this.popupEnterWaitingForOrder) {
            return;
        }
        this.popupEnterWaitingForOrder = false;
        this.tryPlayPopupEnter();
    }

    private tryPlayPopupEnter(): void {
        if (!this.popupLifecycleStarted || this.popupEnterWaitingForOrder || !this.popupStaticReady) {
            return;
        }

        this.node.scale = this.popupEnterScale;
        if (!this.popupContentReady || this.popupEnterStarted || this._isClosing || !cc.isValid(this.node)) {
            return;
        }

        this.popupEnterStarted = true;
        this._isInit = true;
        this.setStartButtonInteractable(true);
        // 初始化期间的更新已经包含在首次 buildAniData() 中，避免再排一次相同动画。
        this._needPlayAnimation = false;
        this.playEnterAnimation();
    }

    private setStartButtonInteractable(interactable: boolean): void {
        const button = this.startBtn?.getComponent(cc.Button);
        if (button) {
            button.interactable = interactable;
        }
    }

    private async prepareNextViews(): Promise<void> {
        await Promise.all([
            this.mainAsset.registerPrefab(UIName.UIRealPersonPkResult),
            this.mainAsset.registerPrefab(ArtPath['FX_tongyongguang'].path),
            this.mainAsset.registerPrefab(ArtPath['FX_lxdyj_bxguang'].path),
        ]);
    }

    private async initRewardBubbleNode() {
        this.rewardBubbleNode = this.getChildByUrl('root/contentNode/rewardBubbleNode');
        const prefab = await this.mainAsset.getPrefab(UIName.UIRewardBubble);
        if (!prefab) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (node) {
            node.parent = this.rewardBubbleNode;
            const ctrl = node.addComponent(UIRewardBubbleUICtrl);
            if (ctrl) {
                ctrl.showRewards(false);
                this.rewardBubbleCtrl = ctrl;
            }
        }
    }

    // 检测播放排名动画
    private checkPlayRankAnimation(roleId: number, endCallback?: () => void): void {
        const oldScore = this.aniData.progress.find(p => p?.role_id === roleId)?.count ?? 0;
        const newScore = this.newAniData.progress.find(p => p?.role_id === roleId)?.count ?? 0;

        // 是否到达
        const isFinish = newScore >= this.maxScore;
        if (!isFinish) {
            endCallback?.();
            return;
        }

        const rank = this.getRoleRank(roleId, this.newAniData);
        if (this.isRankBehindSelf(rank)) {
            endCallback?.();
            return;
        }

        if (oldScore === newScore) {
            endCallback?.();
            // 直接显示背景
            this.showRankBgNode(rank, true);
            return;
        }

        this.playRankBgAnimation(rank, endCallback);
    }

    private isRankBehindSelf(rank: number): boolean {
        const selfRank = this.getRoleRank(this.model.getMyRoleId(), this.newAniData || this.aniData);
        return selfRank > 0 && rank > 0 && rank > selfRank;
    }

    private showRankBgNode(rank: number, isShow: boolean): void {
        if (isShow && this.isRankBehindSelf(rank)) {
            return;
        }

        const rankBgNode = this.getChildByUrl(`root/contentNode/rankBgNode/rankBg_${rank.toString()}`);
        if (!rankBgNode || !cc.isValid(rankBgNode)) {
            return;
        }
        rankBgNode.active = isShow;
    }

    private initLanePlayerIds(): void {
        // 遍历玩家
        const players = this.model.getRealPlayerInfos();
        let laneIndex = 0;
        for (const player of players) {
            if (player.role_id === this.model.getMyRoleId()) {
                this.lanePlayerIds[SELF_LANE_INDEX] = player.role_id;
                continue;
            }

            const lane = OTHER_PLAYER_LANE_INDEXES[laneIndex];
            if (lane === undefined) {
                continue;
            }

            // 按照 4、2、5、1 赛道放入赛道
            this.lanePlayerIds[lane] = player.role_id;
            laneIndex++;
        }
    }

    private async initUI() {
        await Promise.all([this.initPrefab(), this.initRewardBubbleNode(), this.initTimerNode()]);
        this.initBoxNode();

        // 初始化赛道玩家id
        this.initLanePlayerIds();
        // 初始化角色节点
        this.initRoleNodes();
        // 初始化船只节点
        await this.initShipNodes();

        this.layoutRankBoxes(this.aniData);
    }

    private async initPrefab() {
        const [shipPrefab, boxEffectPrefab, otherShipPrefab, selfShipPrefab, moveWavePrefab, idleWavePrefab] =
            await Promise.all([
                this.mainAsset.getPrefab(UIName.UIRealPersonPkShipNode),
                this.mainAsset.getPrefab(ArtPath['FX_sdjs4_bxfg'].path),
                this.mainAsset.getPrefab(RealPersonPkShipPrefabPath.Other),
                this.mainAsset.getPrefab(RealPersonPkShipPrefabPath.Self),
                this.mainAsset.getPrefab(RealPersonPkShipEffectPath.MoveWave),
                this.mainAsset.getPrefab(RealPersonPkShipEffectPath.IdleWave),
            ]);

        if (shipPrefab) {
            this.shipPrefab = shipPrefab;
        }

        if (boxEffectPrefab) {
            this.boxEffectPrefab = boxEffectPrefab;
        }

        this.shipResources.otherShipPrefab = otherShipPrefab || undefined;
        this.shipResources.selfShipPrefab = selfShipPrefab || undefined;
        this.shipResources.moveWavePrefab = moveWavePrefab || undefined;
        this.shipResources.idleWavePrefab = idleWavePrefab || undefined;

        void this.prepareOptionalShipResources();
    }

    private async prepareOptionalShipResources(): Promise<void> {
        const [moveToEndWavePrefab, arriveEndPrefab] = await Promise.all([
            this.mainAsset.getPrefab(RealPersonPkShipEffectPath.MoveToEndWave),
            this.mainAsset.getPrefab(RealPersonPkShipEffectPath.ArriveEnd),
        ]);
        if (!cc.isValid(this.node) || this._isClosing) {
            return;
        }

        this.shipResources.moveToEndWavePrefab = moveToEndWavePrefab || undefined;
        this.shipResources.arriveEndPrefab = arriveEndPrefab || undefined;
    }

    private async initTimerNode() {
        const timerNode = this.getChildByUrl('root/titleNode/timerNode');
        if (!timerNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonTimer);
        if (!prefab) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (!node) {
            return;
        }

        node.parent = timerNode;

        const timerCtrl = node.addComponent(UICommonTimerUICtrl);
        if (timerCtrl) {
            timerCtrl.initData({ deadline: this.model.getEndTime() });
        }
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateScore();
        this.updateResource();
    }

    private updateTitle(): void {
        if (!this.titleLabel) {
            return;
        }

        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(this.round);
        if (cfg) {
            this.titleLabel.string = cfg.id.toString();
        }
    }

    private updateScore(): void {
        if (!this.scoreLabel) {
            return;
        }

        this.scoreLabel.string = this.maxScore.toString();
    }

    private updateResource(): void {
        const resourceId = this.model.getResourceId();
        if (!resourceId) {
            return;
        }

        const resource = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(resourceId);
        if (!resource) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            resource.res.toString(),
            resource.document,
        );
        if (spriteFrame) {
            const destIcon = this.getChildByUrl('root/contentNode/descNode/icon');
            if (destIcon) {
                destIcon.getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }

            const scoreIcon = this.getChildByUrl('root/contentNode/scoreNode/icon');
            if (scoreIcon) {
                scoreIcon.getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }
        }
    }

    private bindNodes(): void {
        this.contentNode = this.getChildByUrl('root/contentNode');
        this.titleNode = this.getChildByUrl('root/titleNode');
        this.startBtn = this.getChildByUrl('root/startBtn');
        this.roleNode = this.getChildByUrl('root/contentNode/roleNode');
        this.shipNode = this.getChildByUrl('root/contentNode/shipNode');
        this.titleLabel = this.getChildByUrl('root/titleNode/title').getComponent(cc.Label) as cc.Label;
        this.boxNode = this.getChildByUrl('root/contentNode/boxNode');
        this.touchNode = this.getChildByUrl('root/touchNode');

        this.rankBgNode = this.getChildByUrl('root/contentNode/rankBgNode');

        this.scoreLabel = this.getChildByUrl('root/contentNode/scoreNode/score').getComponent(cc.Label) as cc.Label;
    }

    private playEnterAnimation(): void {
        if (this.contentNode && cc.isValid(this.contentNode)) {
            UIAnimationUtil.playFadeScaleAnimation({
                node: this.contentNode,
                initialScale: 1.1,
                steps: [{ scale: 1, duration: 0.15 }],
                startOpacity: 255,
                endOpacity: 255,
            });
        }

        if (this.titleNode && cc.isValid(this.titleNode)) {
            UIAnimationUtil.playFadeMoveFromTopAnimation({
                node: this.titleNode,
                duration: 0.25,
                delay: 0,
                posY: this.titleNode.y,
                fromOffsetY: 200,
            });
        }

        if (this.startBtn && cc.isValid(this.startBtn)) {
            UIAnimationUtil.playFadeScaleAnimation({
                node: this.startBtn,
                initialScale: 1.2,
                steps: [
                    { scale: 1, duration: 0.15 },
                    { scale: 0.8, duration: 0.15 },
                    { scale: 1, duration: 0.15 },
                ],
                delay: 0.2,
                startOpacity: 0,
                endOpacity: 255,
                fadeDuration: 0.15,
            });
        }

        this.requestPlayAnimation(0.05);
    }

    private bindEvents(): void {
        this.AddButtonListener('root/contentNode/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.AddButtonListener('root/contentNode/ruleBtn', this.onClickRule, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.model.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(UIEventName.UIRealPersonPkMain_closeForRewardResult, this.onCloseForRewardResult, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_getRealInfoSuccess, this.onGetRealInfoSuccess, this);
        this.addUIEventListener(
            UIEventName.UIGame_orderCompletionPresentationFinished,
            this.onOrderCompletionPresentationFinished,
            this,
        );

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickTouch, this);
        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);
    }

    // 播放宝箱动画

    private onClickTouch(): void {
        this.showingRewardRank = 0;
        if (this.rewardBubbleCtrl) {
            this.rewardBubbleCtrl.showRewards(false);
        }
    }

    private onActivityEnd(_activityId: number): void {
        this.closeUI(() => {
            this.finishPopupFlow();
        });
    }

    private onCloseForRewardResult(): void {
        this.closeUI(() => {
            this.emitUI(UIEventName.UIRealPersonPkMain_closedForRewardResult);
            this.finishPopupFlow();
        });
    }

    private onGetRealInfoSuccess(): void {
        this.requestPlayAnimation();
    }

    private requestPlayAnimation(delay: number = 0): void {
        if (!cc.isValid(this.node) || this._isClosing) {
            return;
        }

        if (!this._isInit || this.isPlayingAni) {
            this._needPlayAnimation = true;
            return;
        }

        this.playAnimation(delay);
    }

    private playAnimationEnd(newAni: RealAniData): void {
        if (!this.isPlayingAni) {
            return;
        }

        this.isPlayingAni = false;

        this.aniData = newAni;
        this.model.setLocalAniData(newAni);

        if (this._needPlayAnimation) {
            this._needPlayAnimation = false;
            this.requestPlayAnimation();
            return;
        }

        if (this.model.isFail()) {
            this.emitUI(UIControllerName.UIController_UIRealPersonPkFail, { callBack: this.callBack });
            this.closeUI(() => {});
            return;
        }

        if (this.model.canClaimReward()) {
            this.model.netRealReward();
            return;
        }
    }

    private progressById(ani: RealAniData): Map<number, RealProgressInfo> {
        const m = new Map<number, RealProgressInfo>();
        for (const p of ani.progress || []) {
            if (p) {
                m.set(p.role_id, p);
            }
        }
        return m;
    }

    // 获取角色排名
    private getRoleRank(roleId: number, ani: RealAniData): number {
        const index = ani.progress.findIndex(p => p?.role_id === roleId);
        return index + 1;
    }

    private laneIndexOfPlayer(playerId: number): number {
        return this.lanePlayerIds.indexOf(playerId);
    }

    // 获取赛道x坐标
    private laneX(lane: number): number {
        return (lane - 2) * this.laneWidth;
    }

    private layoutRankBoxes(ani: RealAniData): void {
        if (!this.boxNode) {
            return;
        }

        this.boxNodes.forEach((node, rank) => {
            node.active = false;

            const progress = ani.progress[rank - 1];
            if (!progress) {
                return;
            }

            const roleId = progress.role_id;
            if (!roleId) {
                return;
            }

            const lane = this.laneIndexOfPlayer(roleId);
            if (lane < 0) {
                return;
            }

            node.active = true;
            node.x = this.laneX(lane);
        });
    }

    private playBoxChangeAnimation(node: cc.Node, endCallback?: () => void): void {
        if (!node || !cc.isValid(node)) {
            endCallback?.();
            return;
        }

        cc.Tween.stopAllByTarget(node);
        node.scaleX = 1;
        node.scaleY = 1;
        cc.tween(node)
            .to(0.2, { scaleX: 1.1, scaleY: 0.7 })
            .to(0.2, { scaleX: 1, scaleY: 1 })
            .call(() => endCallback?.())
            .start();
    }

    private playBoxAnimation(data: PlayBoxAnimationData): void {
        const { oldAni, newAni, delay = 0, endCallback } = data;
        if (!this.boxNode || !cc.isValid(this.boxNode)) {
            endCallback?.();
            return;
        }

        const getLaneRanks = (ani: RealAniData): number[] => {
            const laneRanks = new Array(this.lanePlayerIds.length).fill(0);
            const progress = ani?.progress || [];
            for (let i = 0; i < progress.length; i++) {
                const roleId = progress[i]?.role_id;
                if (!roleId) {
                    continue;
                }

                const rank = i + 1;
                const lane = this.laneIndexOfPlayer(roleId);
                if (lane < 0 || lane >= laneRanks.length || !this.boxNodes.has(rank)) {
                    continue;
                }

                laneRanks[lane] = rank;
            }
            return laneRanks;
        };

        const oldLaneRanks = getLaneRanks(oldAni);
        const newLaneRanks = getLaneRanks(newAni);
        const effectLanes = new Set<number>();
        for (let lane = 0; lane < newLaneRanks.length; lane++) {
            if (oldLaneRanks[lane] !== newLaneRanks[lane]) {
                effectLanes.add(lane);
            }
        }

        let pendingCount = 1;
        let scheduling = true;
        let completed = false;
        const tryComplete = () => {
            if (scheduling || completed || pendingCount > 0) {
                return;
            }

            completed = true;
            endCallback?.();
        };
        const addAnimation = () => {
            pendingCount++;
            let finished = false;
            return () => {
                if (finished) {
                    return;
                }

                finished = true;
                pendingCount--;
                tryComplete();
            };
        };
        const finishBoxUpdate = () => {
            pendingCount--;
            tryComplete();
        };

        const updateBoxes = () => {
            if (!this.boxNode || !cc.isValid(this.boxNode)) {
                finishBoxUpdate();
                return;
            }

            let changeCount = 0;
            let isCollectingChanges = true;
            const tryFinishBoxUpdate = () => {
                if (!isCollectingChanges && changeCount === 0) {
                    finishBoxUpdate();
                }
            };

            this.boxNodes.forEach((node, rank) => {
                if (!node || !cc.isValid(node)) {
                    return;
                }

                const lane = newLaneRanks.indexOf(rank);
                const oldLane = oldLaneRanks.indexOf(rank);
                const isLaneChanged = lane >= 0 && oldLane !== lane;
                node.active = lane >= 0;
                if (lane >= 0) {
                    node.x = this.laneX(lane);
                    if (isLaneChanged) {
                        changeCount++;
                        this.playBoxChangeAnimation(node, () => {
                            changeCount--;
                            tryFinishBoxUpdate();
                        });
                    }
                }
            });

            isCollectingChanges = false;
            tryFinishBoxUpdate();
        };

        this.scheduleOnce(updateBoxes, delay + 0.3);

        let effectY = 0;
        this.boxNodes.forEach(node => {
            if (node && cc.isValid(node)) {
                effectY = node.y;
            }
        });

        if (this.boxEffectPrefab) {
            effectLanes.forEach(lane => {
                const finishEffect = addAnimation();
                const effectName = `boxEffect_${lane.toString()}`;
                const oldEffect = this.boxNode.getChildByName(effectName);
                if (oldEffect && cc.isValid(oldEffect)) {
                    oldEffect.destroy();
                }

                const playEffect = () => {
                    if (!this.boxNode || !cc.isValid(this.boxNode)) {
                        finishEffect();
                        return;
                    }

                    const effectNode = cc.instantiate(this.boxEffectPrefab);
                    if (!effectNode) {
                        finishEffect();
                        return;
                    }

                    effectNode.name = effectName;
                    effectNode.parent = this.boxNode;
                    effectNode.x = this.laneX(lane);
                    effectNode.y = effectY;
                    effectNode.active = true;

                    const anim = effectNode.getComponent(cc.Animation);
                    if (!anim) {
                        this.scheduleOnce(() => {
                            if (cc.isValid(effectNode)) {
                                effectNode.destroy();
                            }
                            finishEffect();
                        }, 0.8);
                        return;
                    }

                    let finished = false;
                    const finish = () => {
                        if (finished) {
                            return;
                        }

                        finished = true;
                        if (cc.isValid(effectNode)) {
                            effectNode.destroy();
                        }
                        finishEffect();
                    };

                    const clipName = ArtPath['FX_sdjs4_bxfg'].clip;
                    anim.once('finished', finish, this);
                    const state = clipName && anim.getAnimationState(clipName) ? anim.play(clipName) : anim.play();
                    this.scheduleOnce(finish, (state && state.duration > 0 ? state.duration : 0.8) + 0.05);
                };

                if (delay > 0) {
                    this.scheduleOnce(playEffect, delay);
                    return;
                }

                playEffect();
            });
        }

        scheduling = false;
        tryComplete();
    }

    private updateRoleRanksFromAni(ani: RealAniData): void {
        for (let i = 0; i < ani.progress.length; i++) {
            const progress = ani.progress[i];
            if (!progress) {
                continue;
            }

            const rank = i + 1;
            const playerId = progress.role_id;
            const lane = this.laneIndexOfPlayer(playerId);
            if (lane < 0) {
                continue;
            }

            const rankBgNode = this.getChildByUrl(`root/contentNode/rankBgNode/rankBg_${rank.toString()}`);
            if (rankBgNode) {
                rankBgNode.x = this.laneX(lane);
            }
        }
    }

    private async initShipNodes(): Promise<void> {
        if (!this.shipNode) {
            return;
        }

        if (!this.shipPrefab) {
            return;
        }

        const oldMap = this.progressById(this.aniData);

        const initPromises: Promise<void>[] = [];
        for (let i = 0; i < this.lanePlayerIds.length; i++) {
            const roleId = this.lanePlayerIds[i];
            if (!roleId) {
                continue;
            }

            if (!this.ships.get(roleId)) {
                const ship = cc.instantiate(this.shipPrefab);
                if (ship) {
                    ship.parent = this.shipNode;
                    ship.x = this.laneX(i);

                    const shipCtrl = ship.addComponent(UIRealPersonPkShipNodeUICtrl);
                    if (shipCtrl) {
                        const curScore = Math.min(oldMap.get(roleId)?.count ?? 0, this.maxScore);
                        initPromises.push(
                            shipCtrl.initData({
                                id: roleId,
                                curScore,
                                maxScore: this.maxScore,
                                mainAsset: this.mainAsset,
                                resources: this.shipResources,
                            }),
                        );
                    }
                    this.ships.set(roleId, ship);
                }
            }
        }

        await Promise.all(initPromises);
    }

    private getShipCtrl(roleId: number): UIRealPersonPkShipNodeUICtrl | null {
        const ship = this.ships.get(roleId);
        if (!ship || !cc.isValid(ship)) {
            return null;
        }

        return ship.getComponent(UIRealPersonPkShipNodeUICtrl);
    }

    private playStartEnterAnimation(onComplete?: () => void): void {
        if (!cc.isValid(this.node)) {
            return;
        }

        this.playBoxAnimation({ oldAni: this.aniData, newAni: this.aniData, delay: 0 });

        let left = 0;
        let finished = false;
        let scheduling = true;

        const tryFinish = () => {
            if (scheduling || finished || left > 0) {
                return;
            }

            finished = true;
            onComplete?.();
        };

        const addAnimation = () => {
            left++;
            return () => {
                left--;
                tryFinish();
            };
        };

        this.ships.forEach(ship => {
            if (!ship || !cc.isValid(ship)) {
                return;
            }

            const shipCtrl = ship.getComponent(UIRealPersonPkShipNodeUICtrl);
            if (!shipCtrl) {
                return;
            }

            shipCtrl.playEnterAnimation(addAnimation());
        });

        this.roles.forEach(role => {
            if (!role || !cc.isValid(role)) {
                return;
            }

            const done = addAnimation();
            cc.Tween.stopAllByTarget(role);
            role.scale = 0;
            cc.tween(role).delay(0.4).to(0.08, { scale: 1 }, { easing: 'sineOut' }).call(done).start();
        });

        scheduling = false;
        tryFinish();
    }

    private playProgressAnimation(delay: number = 0): void {
        // 全部小船一起移动
        const newMap = this.progressById(this.newAniData);

        const expectedShipRoleIds = this.newAniData.progress
            .map(progress => progress?.role_id)
            .filter(roleId => !!roleId && this.laneIndexOfPlayer(roleId) >= 0);
        const shipRoleIds = expectedShipRoleIds.filter(roleId => this.ships.has(roleId));
        if (shipRoleIds.length !== expectedShipRoleIds.length) {
            // 船节点尚未准备完整时不能提交动画进度，否则重开界面会直接落到终点状态。
            this.isPlayingAni = false;
            this._needPlayAnimation = true;
            return;
        }

        const finishMoveAnimation = () => {
            this.playBoxAnimation({
                oldAni: this.aniData,
                newAni: this.newAniData,
                delay: 0,
                endCallback: () => {
                    this.playAnimationEnd(this.newAniData);
                },
            });
        };
        const startMoveAnimation = () => {
            if (!cc.isValid(this.node)) {
                return;
            }

            let left = shipRoleIds.length;

            if (left === 0) {
                finishMoveAnimation();
                return;
            }

            const doneOne = () => {
                if (--left === 0) {
                    finishMoveAnimation();
                }
            };

            for (let i = 0; i < shipRoleIds.length; i++) {
                this.scheduleOnce(() => {
                    const roleId = shipRoleIds[i];
                    const to = Math.min(newMap.get(roleId)?.count ?? 0, this.maxScore);
                    const shipCtrl = this.getShipCtrl(roleId);
                    if (!shipCtrl) {
                        this.checkPlayRankAnimation(roleId, doneOne);
                        return;
                    }

                    shipCtrl.playScoreAnimation(to, () => {
                        // 检测播放排名动画
                        this.checkPlayRankAnimation(roleId, doneOne);
                    });
                }, i * 0.2);
            }
        };

        if (delay > 0) {
            this.scheduleOnce(startMoveAnimation, delay);
            return;
        }

        startMoveAnimation();
    }

    private async playAnimation(delay: number = 0) {
        if (this.isPlayingAni) {
            return;
        }

        this.isPlayingAni = true;

        // 初始化赛道玩家id
        this.initLanePlayerIds();
        // 初始化角色节点
        this.initRoleNodes();
        // 初始化船只节点
        await this.initShipNodes();
        if (!cc.isValid(this.node) || this._isClosing) {
            this.isPlayingAni = false;
            return;
        }

        // 构建新数据
        this.newAniData = this.model.buildAniData();

        // 按照最新的数据显示角色排名
        this.updateRoleRanksFromAni(this.newAniData);

        if (this.isStart) {
            this.playStartEnterAnimation(() => {
                this.playProgressAnimationAfterGuide(delay);
            });
            return;
        }

        this.playProgressAnimationAfterGuide(delay);
    }

    private async playProgressAnimationAfterGuide(delay: number = 0) {
        await this.delay(delay);

        this.guideHost.showGuide(() => {
            if (!cc.isValid(this.node) || this._isClosing) {
                return;
            }

            if (this.enterGameAfterGuideFinished) {
                this.enterGameAfterGuideFinished = false;
                this.enterGame(true);
                return;
            }

            if (this.isStart) {
                this.showRankRewards(1);
                this.isStart = false;
            }

            this.playProgressAnimation(0);
        });
    }

    // 播放排名背景动画
    private playRankBgAnimation(rank: number, endCallback?: () => void): void {
        const rankBgRoot = this.getChildByUrl(`root/contentNode/rankBgNode/rankBg_${rank.toString()}`);
        if (rankBgRoot && cc.isValid(rankBgRoot)) {
            rankBgRoot.active = true;
        }

        // 播放背景渐显动画
        const rankBgNode = this.getChildByUrl(`root/contentNode/rankBgNode/rankBg_${rank.toString()}/bg`);
        const bgAnimation = UIAnimationUtil.playFadeInAnimationAsync({
            node: rankBgNode,
            duration: 0.2,
            delay: 0,
            startOpacity: 0,
            endOpacity: 255,
        });

        // 播放排名动画
        const rankNode = this.getChildByUrl(`root/contentNode/rankBgNode/rankBg_${rank.toString()}/rank`);
        const rankAnimation = UIAnimationUtil.playFadeScaleAnimationAsync({
            node: rankNode,
            initialScale: 3,
            steps: [
                { scale: 1, duration: 0.2 },
                { scale: 1.3, duration: 0.2 },
                { scale: 1, duration: 0.2 },
            ],
            delay: 0.12,
            startOpacity: 0,
            endOpacity: 255,
            fadeDuration: 0.2,
        });

        Promise.all([bgAnimation, rankAnimation]).then(() => {
            if (!cc.isValid(this.node)) {
                return;
            }

            endCallback?.();
        });
    }

    private updateRoleNode(node: cc.Node, roleId: number): void {
        if (!node || !cc.isValid(node)) {
            return;
        }

        const player = this.model.getRealPlayerInfo(roleId);
        if (!player) {
            return;
        }

        // 更新名字
        const nameNode = node.getChildByName('name');
        if (nameNode) {
            UIUtil.setLabelString(nameNode, player.name);
        }

        this.updateRoleAvatar(node, roleId);
    }

    private async updateRoleAvatar(node: cc.Node, roleId: number): Promise<void> {
        const mask = node.getChildByName('mask');
        const avatarNode = mask?.getChildByName('icon');
        const sprite = avatarNode?.getComponent(cc.Sprite);
        if (!mask || !avatarNode || !cc.isValid(avatarNode, true) || !sprite) {
            return;
        }

        UIUtil.fitSpriteFrameCover(sprite, mask);

        if (this._isClosing || SDKAdapter.getInstance().isWebGame()) {
            return;
        }

        const avatarUrl = this.model.getAvatarImageUrl(roleId);
        if (!avatarUrl) {
            return;
        }

        const url = util.processUrl(avatarUrl);
        const texture = await LoadRemoteManager.getInstance().loadImageAsync(url);
        if (
            !texture ||
            this._isClosing ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(node, true) ||
            !cc.isValid(avatarNode, true)
        ) {
            return;
        }

        if (this.roles.get(roleId) !== node) {
            return;
        }

        const currentAvatarUrl = this.model.getAvatarImageUrl(roleId);
        if (!currentAvatarUrl || util.processUrl(currentAvatarUrl) !== url) {
            return;
        }

        let spriteFrame = sprite.spriteFrame;
        if (!spriteFrame || spriteFrame.getTexture() !== texture) {
            spriteFrame = new cc.SpriteFrame(texture);
            sprite.spriteFrame = spriteFrame;
        }
        UIUtil.fitSpriteFrameCover(sprite, mask);
    }

    // 根据角色 id 绑定角色节点（五赛道固定位 5,3,1,2,4）
    private initRoleNodes(): void {
        this.roles.clear();
        const roleChildren = this.roleNode.children;
        const roleNodeCount = roleChildren.length;
        if (!roleChildren || roleNodeCount === 0) {
            return;
        }

        for (let i = 0; i < roleNodeCount; i++) {
            const role = roleChildren[i];
            if (!role) {
                continue;
            }
            role.active = false;

            const roleId = this.lanePlayerIds[i];
            if (!roleId) {
                continue;
            }

            role.active = true;
            this.roles.set(roleId, role);
            this.updateRoleNode(role, roleId);
        }
    }

    public initBoxNode(): void {
        if (!this.boxNode) {
            return;
        }

        for (let i = 0; i < this.boxNode.children.length; i++) {
            const box = this.boxNode.children[i];
            if (!box) {
                continue;
            }

            box.on('click', this.onClickBox, this);

            const rank = parseInt(box.name, 10);
            this.boxNodes.set(rank, box);
        }
    }

    private onClickBox(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        if (!target) {
            return;
        }

        // 获取奖励
        this.showRankRewards(parseInt(target.name, 10));
    }

    // 是否显示排名节点
    private hideRankBgNode() {
        for (let i = 0; i < this.rankBgNode.children.length; i++) {
            const rankBg = this.rankBgNode.children[i];
            if (!rankBg || !cc.isValid(rankBg)) {
                continue;
            }
            rankBg.active = false;
        }
    }

    private showRankRewards(rank: number): void {
        if (this.showingRewardRank === rank) {
            return;
        }

        const rewards = this.model.getRankReward(this.round, rank);
        if (rewards.length > 0) {
            // 获取宝箱的x坐标
            const box = this.boxNodes.get(rank);
            if (!box || !cc.isValid(box)) {
                return;
            }

            const worldPos = box.convertToWorldSpaceAR(cc.v2(0, 0));
            if (this.rewardBubbleCtrl) {
                this.showingRewardRank = rank;
                this.rewardBubbleCtrl.showRewards(true, rewards, worldPos);
            }
        }
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkMain, this.guideHost.hasGuide())) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        // 如果是开始界面跳转过来的应该是不带进度的，带进度就是bug
        if (this.model.isFail()) {
            this.emitUI(UIControllerName.UIController_UIRealPersonPkFail, { callBack: this.callBack });
            this.closeUI(() => {});
            return;
        }

        if (this.model.canClaimReward()) {
            this.model.netRealReward();
            return;
        }

        this.closeUI(() => {
            this.finishPopupFlow();
        });
    }

    private onClickStart(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        // 如果是开始界面跳转过来的应该是不带进度的，带进度就是bug
        if (this.model.isFail()) {
            this.emitUI(UIControllerName.UIController_UIRealPersonPkFail, { callBack: this.callBack });
            this.closeUI(() => {});
            return;
        }

        if (this.model.canClaimReward()) {
            this.model.netRealReward();
            return;
        }

        if (this.guideHost.hasGuide(GuideType.RealPersonPk)) {
            this.enterGameAfterGuideFinished = true;
            return;
        }

        this.enterGame();
    }

    private enterGame(waitForGameGuide = false): void {
        if (this._isClosing) {
            return;
        }

        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        if (waitForGameGuide && guideModel?.markPopupSleepGuide(GuideType.RealPersonPk)) {
            UIManager.Instance.startPopSleep();
        }
        this.closeUI(() => {
            // 跳转到局内
            this.emitUI(UIControllerName.UIController_uiGame, {
                openCallback: this.callBack,
                autoPlayOpenAnimation: false,
            });
        });
    }

    private onClickRule(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIRealPersonPkDesc);
    }

    private closeUI(onComplete?: () => void): void {
        if (onComplete) {
            this.closeCallbacks.push(onComplete);
        }

        if (this._isClosing) {
            return;
        }

        this._isClosing = true;
        if (!cc.isValid(this.node)) {
            this.flushCloseCallbacks();
            return;
        }

        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkMain);
            this.flushCloseCallbacks();
        });
    }

    private flushCloseCallbacks(): void {
        const callbacks = this.closeCallbacks.splice(0, this.closeCallbacks.length);
        callbacks.forEach(callback => callback());
    }

    private finishPopupFlow(): void {
        if (this.popupFlowFinished) {
            return;
        }

        this.popupFlowFinished = true;
        if (this.callBack) {
            this.emitUI(this.callBack);
        }
    }

    protected onDestroy(): void {
        super.onDestroy();
    }
}
