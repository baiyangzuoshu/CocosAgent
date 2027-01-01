import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIName } from '../../Config/UIName';
import { ArtPath } from '../../Config/ArtPath';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { HapticStyle, ModelName, SoundID } from '../../Config/Constant';
import type { Item } from '../../Config/JsonTypes';
import type BakingContestDataModel from '../../DataModel/BakingContestDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { getBakingContestTeams } from '../../DataModel/BakingContestState';
import {
    BakingContestDetailType,
    BakingContestMatchState,
    BakingContestPhase,
    BakingContestPresentationPhase,
    type BakingContestPresentation,
    type BakingContestMilestone,
    type BakingContestPlayer,
    type BakingContestSnapshot,
} from '../../DataModel/BakingContestTypes';
import BakingContestWork from '../../Game/BakingContestWork';
import PlayerManager from '../../Manager/PlayerManager';
import DataManager from '../../Manager/DataManager';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIUtil from '../Util/UIUtil';
import UIBakingContestRewardNodeUICtrl from './UIBakingContestRewardNodeUICtrl';
import UIBakingContestPlayerUICtrl from './UIBakingContestPlayerUICtrl';
import UIBakingContestBaguetteUICtrl from './UIBakingContestBaguetteUICtrl';
import UIBakingContestMedalRewardUICtrl from './UIBakingContestMedalRewardUICtrl';
import type { BakingContestWinSignal } from './UIBakingContestWinUICtrl';
import BakingContestScoreAnimation from './BakingContestScoreAnimation';
import BakingContestRoundEndAnimation from './BakingContestRoundEndAnimation';
import BakingContestMilestoneAnimation from './BakingContestMilestoneAnimation';
import BakingContestGuide from './BakingContestGuide';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import type { BakingContestRewardDetails } from './UIBakingContestRewardNodeUICtrl';

export interface BakingContestViewResources {
    readonly rewardNodePrefab: cc.Prefab;
    readonly playerPrefab: cc.Prefab;
    readonly timerPrefab: cc.Prefab;
    readonly baguettePrefab: cc.Prefab;
    readonly rewardBubblePrefab: cc.Prefab;
    readonly medalRewardPrefab: cc.Prefab;
    readonly milestoneEffectPrefab?: cc.Prefab;
    readonly vsEffectPrefab?: cc.Prefab;
}

const ScoreRollFadeSeconds = 0.045;
const ReadyLayout = {
    dropSeconds: 0.55,
    revealSeconds: 0.45,
    bannerSoundGain: Math.pow(10, -4 / 20),
    liftWidthRatio: 0.16,
    paths: [
        'root/rewardNode',
        'root/desc',
        'root/teams/team0/barBg',
        'root/teams/team0/bg',
        'root/teams/team1/barBg',
        'root/teams/team1/bg',
    ],
} as const;

/** 同一页面承载准备、比赛、结算和休息，不在刷新或领奖后自动开始下一轮。 */
export default class UIBakingContestUICtrl extends UIComponent {
    private model?: BakingContestDataModel;
    private guide?: BakingContestGuide;
    private guideBlocking = false;
    private season = 0;
    private startTime = 0;
    private endTime = 0;
    private closing = false;
    private activityClosePending = false;
    private entered = false;
    private entranceStarted = false;
    private rulesVisible = false;
    private rewardCallback?: string;
    private presentedRewardId?: string;
    private rewardReadFailed = false;
    private rewardPresentationFailed = false;
    private acknowledging = false;
    private matching = false;
    private matchingKind = 0;
    private startAfterMatching = false;
    private matchingGeneration = 0;
    private actionAvatarAnimating = false;
    private get hasAvatarAnimation(): boolean {
        return this.playerNodes.some(player => player.isAvatarAnimating);
    }
    private rewardBubble?: UIRewardBubbleUICtrl;
    private baguettePrefab!: cc.Prefab;
    private readonly baguettes: UIBakingContestBaguetteUICtrl[] = [];
    private readyLayoutVisible?: boolean;
    private readyLayoutEnabled = true;
    private readyLayoutVersion = 0;
    private readyLayoutPending = 0;
    private opening = false;
    private startBanner?: { node: cc.Node; scaleX: number; scaleY: number; opacity: number };
    private startBannerTween?: cc.Tween<cc.Node>;
    private actionLoading?: cc.Node;
    private actionLoadingTween?: cc.Tween<cc.Node>;
    private actionLoadingVersion = 0;
    private readonly readyLayoutNodes: {
        node: cc.Node;
        scaleX: number;
        scaleY: number;
        opacity: number;
        opacityProgress: ReturnType<typeof UIUtil.createNodeOpacityProgress>;
    }[] = [];
    private readonly readyLayoutTweens: cc.Tween<cc.Node>[] = [];
    private rewardNodePrefab!: cc.Prefab;
    private readonly rewardNodes: UIBakingContestRewardNodeUICtrl[] = [];
    private readonly medalRewards: UIBakingContestMedalRewardUICtrl[] = [];
    private playerPrefab!: cc.Prefab;
    private readonly playerNodes: UIBakingContestPlayerUICtrl[] = [];
    private work?: BakingContestWork;
    private step?: BakingContestPresentation;
    private cursor?: { progress: number };
    private progressAnimation?: cc.Tween<{ progress: number }>;
    private scoreAnimation?: BakingContestScoreAnimation;
    private scoreRoll?: { id: number; volume: number };
    private roundEndAnimation?: BakingContestRoundEndAnimation;
    private preparedResultId?: string;
    private milestoneEffectPrefab?: cc.Prefab;
    private readonly milestoneAnimations = new Set<BakingContestMilestoneAnimation>();
    private readonly reachedMilestones = new Set<number>();
    private hatsProgressFinished = false;
    private timer?: UICommonTimerUICtrl;
    private timerDeadline = 0;
    private winToken = 0;
    private winWaitingHats = false;
    private winFailureId?: string;
    private readonly soundTimes = new Map<string, number>();

    public onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.AddButtonListener('root/closeBtn', this.close, this);
        this.AddButtonListener('root/descBtn', this.showRules, this);
        this.AddButtonListener('root/actionBtn', this.onAction, this);
        this.addUIEventListener(UIEventName.BakingContest_rulesClosed, this.onRulesClosed, this);
        this.addUIEventListener(UIEventName.BakingContest_stateChanged, this.refresh, this);
        this.addUIEventListener(UIEventName.BakingContest_changeTeammateRequested, this.onChangeTeammate, this);
        this.addUIEventListener(UIEventName.BakingContest_rewardDetails, this.showRewardDetails, this);
        this.addUIEventListener(UIEventName.BakingContest_winSignal, this.onWinSignal, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        this.getChildByUrl('root').on(cc.Node.EventType.TOUCH_START, this.hideRewardBubble, this);
    }

    public initialize(model: BakingContestDataModel, resources: BakingContestViewResources): void {
        this.model = model;
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        if (guideModel)
            this.guide = new BakingContestGuide({
                node: this.node,
                model,
                guideModel,
                isCurrent: (): boolean => this.current(),
            });
        this.work = new BakingContestWork(model);
        this.rewardNodePrefab = resources.rewardNodePrefab;
        this.playerPrefab = resources.playerPrefab;
        this.baguettePrefab = resources.baguettePrefab;
        this.milestoneEffectPrefab = resources.milestoneEffectPrefab;
        if (resources.vsEffectPrefab) {
            const effect = cc.instantiate(resources.vsEffectPrefab);
            effect.parent = this.getChildByUrl('root/players/vs');
            effect.setPosition(0, 0);
            effect.getComponent(cc.Animation).play(ArtPath['FX_vs'].clip);
        }
        ['win', 'mvp'].forEach((name): void => {
            const node = cc.instantiate(resources.medalRewardPrefab);
            node.parent = this.getChildByUrl(`root/rewardNode/${name}`);
            node.setPosition(0, 0);
            this.medalRewards.push(
                node.getComponent(UIBakingContestMedalRewardUICtrl) ||
                    node.addComponent(UIBakingContestMedalRewardUICtrl),
            );
        });
        const bubble = cc.instantiate(resources.rewardBubblePrefab);
        bubble.parent = this.getChildByUrl('root');
        bubble.zIndex = cc.macro.MAX_ZINDEX;
        this.rewardBubble = bubble.getComponent(UIRewardBubbleUICtrl) || bubble.addComponent(UIRewardBubbleUICtrl);
        this.season = model.season;
        this.startTime = model.startTime;
        this.endTime = model.endTime;
        const timerNode = cc.instantiate(resources.timerPrefab);
        timerNode.parent = this.getChildByUrl('root/timerNode');
        timerNode.setPosition(0, 0);
        this.timer = timerNode.getComponent(UICommonTimerUICtrl) || timerNode.addComponent(UICommonTimerUICtrl);
        this.refresh();
        this.schedule(this.tick, 1);
        this.enter();
    }

    private enter(): void {
        if (this.entranceStarted || !this.model) return;
        this.entranceStarted = true;
        this.getChildByUrl('root').active = true;
        const state = this.model.snapshot?.matchState;
        if (
            this.model.isOpen() &&
            !this.model.hasEnded &&
            (state === BakingContestMatchState.Unmatched ||
                state === BakingContestMatchState.PartnerReady ||
                state === BakingContestMatchState.Ready ||
                state === BakingContestMatchState.ResultConfirmed)
        ) {
            this.baguettes.forEach(baguette => {
                baguette.playEntrance();
            });
        }
        this.playEnterAction((): void => {
            if (this.current()) this.entered = true;
        }, this.getChildByUrl('root'));
    }

    private tick(): void {
        if (!this.current()) return;
        this.updateCountdown();
        if (this.model?.hasNaturallyExpired || !this.model?.canEnter()) {
            this.handleNaturalExpiry();
            return;
        }
        if (this.entered && this.canInteract()) this.showPendingReward();
    }

    public update(): void {
        if (!this.current()) return;
        this.guide?.update({
            ready: this.canRunPresentation() && !this.rulesVisible && !this.step && !this.roundEndAnimation,
            matching: this.matching,
            avatarsMoving: this.hasAvatarAnimation,
            layoutMoving: this.isReadyLayoutAnimating(),
        });
        if (this.model?.hasNaturallyExpired || !this.model?.canEnter()) {
            this.handleNaturalExpiry();
            return;
        }
        if (this.activityClosePending) {
            this.tryCloseInactiveActivity();
            return;
        }
        if (this.guide?.consumeCompletion() && this.model?.canStart) this.startAfterMatching = true;
        const guideBlocking = this.guide?.blocksActions === true;
        if (guideBlocking || guideBlocking !== this.guideBlocking) {
            this.guideBlocking = guideBlocking;
            this.renderActionButton();
        }
        if (this.actionAvatarAnimating !== this.hasAvatarAnimation) this.renderActionButton();
        if (this.opening && this.model?.hasEnded) {
            this.cancelReadyLayout();
            this.readyLayoutVisible = undefined;
            this.startAfterMatching = false;
            this.refresh();
        }
        if (
            this.readyLayoutVisible === false &&
            this.model?.canStart &&
            !this.matching &&
            !this.hasAvatarAnimation &&
            this.canRunPresentation() &&
            !this.rulesVisible
        ) {
            this.renderTeams(this.model.displaySnapshot);
            this.renderActionButton();
        }
        this.playStartBanner();
        if (
            this.startAfterMatching &&
            this.canInteract() &&
            !this.rulesVisible &&
            !this.matching &&
            this.model?.canStart &&
            !this.isReadyLayoutAnimating() &&
            this.playerNodes.every(player => !player.isAvatarAnimating)
        ) {
            this.startAfterMatching = false;
            void this.model.startRound();
        }
        if (this.step) {
            if (this.roundEndAnimation) {
                this.roundEndAnimation.update();
                return;
            }
            if (this.winToken && this.step.phase === BakingContestPresentationPhase.Result) {
                if (!this.getWinPresentation(this.winToken)) {
                    this.cancelVisuals();
                    this.refresh();
                }
                return;
            }
            if (!this.isStepCurrent(this.step)) {
                this.cancelVisuals();
                this.refresh();
            } else if (this.scoreAnimation) this.scoreAnimation.update();
            else if (this.cursor) this.renderPresentation(this.step, this.cursor.progress);
            return;
        }
        if (this.winFailureId && this.winFailureId !== this.model?.presentationTarget?.settlement?.id)
            this.winFailureId = undefined;
        if (this.winFailureId || !this.canPresent() || this.model?.busy || (this.winToken && !this.winWaitingHats))
            return;
        if (this.showEnded()) return;
        const step = this.work?.next({ popupIdle: true });
        if (!step) return;
        this.step = step;
        this.refresh();
        if (step.phase === BakingContestPresentationPhase.Scores) {
            this.playScores(step);
        } else if (step.phase === BakingContestPresentationPhase.Result) {
            if (step.to.settlement?.won) {
                this.winToken = step.token;
                this.emitUI(UIControllerName.UIController_UIBakingContestWin, { token: step.token });
                return;
            }
            this.playRoundEnd(step);
        } else {
            this.hatsProgressFinished = false;
            this.reachedMilestones.clear();
            const cursor = { progress: 0 };
            this.cursor = cursor;
            this.renderPresentation(step, 0);
            this.progressAnimation = cc
                .tween(cursor)
                .to(0.5, { progress: 1 })
                .call((): void => {
                    if (this.isStepCurrent(step)) this.renderPresentation(step, 1);
                    this.hatsProgressFinished = true;
                    this.tryFinishHats(step);
                })
                .start();
        }
    }

    private showEnded(): boolean {
        const model = this.model;
        if (!model?.canShowEndNotice || !this.canPresent() || this.step) return false;
        this.closing = true;
        this.cancelVisuals();
        UIManager.Instance.batchPopups((): void => {
            UIManager.Instance.DestroyUIView(UIName.UIBakingContest);
            this.emitUI(UIControllerName.UIController_UIBakingContestEnded, {
                reason: model.endReason,
                season: this.season,
            });
        });
        return true;
    }

    /** 自然到期和公共排期失效共用原关闭流程。 */
    private handleNaturalExpiry(): void {
        if (!this.current() || !this.model || (!this.model.hasNaturallyExpired && this.model.canEnter())) return;
        if (!this.activityClosePending) {
            this.activityClosePending = true;
            this.startAfterMatching = false;
            this.cancelVisuals();
            this.cancelReadyLayout();
            this.stopActionLoading();
        }
        this.tryCloseInactiveActivity();
    }

    private tryCloseInactiveActivity(): void {
        const model = this.model;
        if (!this.activityClosePending || !model) return;
        if (!model.hasNaturallyExpired && model.canEnter()) {
            this.activityClosePending = false;
            this.refresh();
            return;
        }
        if (!this.canInteract() || this.rulesVisible) return;
        this.closing = true;
        UIManager.Instance.batchPopups((): void => {
            UIManager.Instance.DestroyUIView(UIName.UIBakingContest);
            if (model.canShowEndNotice)
                this.emitUI(UIControllerName.UIController_UIBakingContestEnded, {
                    reason: model.endReason,
                    season: this.season,
                });
        });
    }

    private playScores(step: BakingContestPresentation): void {
        const players = this.orderedPlayers(step.to);
        // 同一轮两队共用一条滚动音，首个图标到达时起音。
        let rollStarted = false;
        this.scoreAnimation = new BakingContestScoreAnimation(
            {
                root: this.getChildByUrl('root'),
                players,
                sources: this.playerNodes.map(item => item.getScoreNode()),
                targets: [
                    this.getChildByUrl('root/teams/team0/bg/icon'),
                    this.getChildByUrl('root/teams/team1/bg/icon'),
                ],
                isCurrent: (): boolean => this.isStepCurrent(step),
                render: frame => {
                    frame.players.forEach((player, index): void => {
                        this.playerNodes[index]?.setDisplayedScore(player.score);
                    });
                    this.renderTeams(step.to, frame.teams);
                    if (this.scoreRoll) this.updateScoreRoll(this.scoreAnimation?.remainingSeconds ?? 0);
                },
                arrived: (): void => {
                    if (!rollStarted && this.scoreAnimation && this.scoreAnimation.remainingSeconds > 0) {
                        rollStarted = true;
                        this.playBakingSound(SoundID.bakingScoreRoll);
                    }
                    DataManager.getInstance()?.playVibrateShort(HapticStyle.Light);
                },
                finished: (): void => {
                    this.finishPresentation(step);
                },
                interrupted: (): void => {
                    if (this.step === step) this.cancelVisuals();
                },
            },
            step,
        );
        this.scoreAnimation.play();
    }

    private updateScoreRoll(remaining: number): void {
        const roll = this.scoreRoll;
        if (!roll || remaining >= ScoreRollFadeSeconds) return;
        if (remaining <= 0) {
            this.scoreRoll = undefined;
            SoundManager.Instance?.StopEffect(roll.id);
            return;
        }
        cc.audioEngine.setVolume(roll.id, roll.volume * remaining / ScoreRollFadeSeconds);
    }

    private playRoundEnd(step: BakingContestPresentation): void {
        if (this.roundEndAnimation) return;
        this.roundEndAnimation = new BakingContestRoundEndAnimation({
            showLossBanner: step.to.settlement?.won !== true,
            root: this.getChildByUrl('root'),
            banner: this.getChildByUrl('root/loseNode'),
            panels: ReadyLayout.paths.map(path => this.getChildByUrl(path)),
            opponents: [2, 3].map(index => this.getChildByUrl(`root/players/player${index}`)),
            button: this.getChildByUrl('root/actionBtn'),
            baguettes: this.baguettes,
            isCurrent: (): boolean => this.isStepCurrent(step),
            canPrepare: (): boolean =>
                step.to.settlement?.won !== true || (this.model?.isOpen() === true && !this.model.hasEnded),
            reset: (): void => {
                this.preparedResultId = step.to.settlement?.id;
                const snapshot = this.preparationViewSnapshot(step.to);
                this.renderPlayers(snapshot);
                this.renderTeams(snapshot);
                this.renderActionButton();
            },
            finished: (prepared: boolean): void => {
                this.roundEndAnimation = undefined;
                if (!prepared) {
                    this.preparedResultId = undefined;
                    this.readyLayoutVisible = undefined;
                }
                this.finishPresentation(step);
                if (this.winToken && step.phase === BakingContestPresentationPhase.Result && step.to.settlement?.won) {
                    this.emitUI(UIEventName.BakingContest_winProgressFinished, { token: this.winToken });
                }
                this.showPendingReward();
            },
            interrupted: (): void => {
                if (this.step === step) {
                    this.cancelVisuals();
                    this.refresh();
                }
            },
            lossShown: (): void => { this.playBakingSound(SoundID.giftStackFinishTimeout); },
        });
        this.renderActionButton();
        this.roundEndAnimation.play();
    }

    private isResultPrepared(snapshot?: BakingContestSnapshot): boolean {
        return (
            !!snapshot?.settlement &&
            (this.preparedResultId === snapshot.settlement.id ||
                (!snapshot.settlement.won && this.model?.isResultDisplayed(snapshot) === true))
        );
    }

    /** 回合退场和状态7休息按准备界面显示，保留模型原始状态及贡献。 */
    private preparationViewSnapshot(snapshot?: BakingContestSnapshot): BakingContestSnapshot | undefined {
        const resting = snapshot?.matchState === BakingContestMatchState.ResultConfirmed && !this.model?.hasEnded;
        return snapshot && (this.isResultPrepared(snapshot) || resting)
            ? {
                  ...snapshot,
                  matchState: BakingContestMatchState.PartnerReady,
                  phase: BakingContestPhase.Ready,
                  players: snapshot.players.map(player => ({ ...player, score: 0 })),
              }
            : snapshot;
    }

    private canPresent(): boolean {
        if (!this.model?.canEnter() || this.model.hasNaturallyExpired) return false;
        if (this.isReadyLayoutAnimating()) return false;
        if (this.winToken)
            return (
                this.current() &&
                this.entered &&
                !this.rewardCallback &&
                !this.acknowledging &&
                !this.rulesVisible &&
                UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestWin)
            );
        return this.canInteract() && !this.rulesVisible;
    }

    public getWinPresentation(token: number): BakingContestPresentation | undefined {
        const step = this.step;
        const target = this.model?.presentationTarget;
        return this.current() &&
            token === this.winToken &&
            step?.token === token &&
            step.phase === BakingContestPresentationPhase.Result &&
            this.model?.isPresentationCurrent(token) &&
            target?.settlement?.id === step.to.settlement?.id &&
            target?.settlement?.won === true &&
            target.settlement.mvpRoleId === step.to.settlement?.mvpRoleId &&
            target.settlement.hatGain === step.to.settlement?.hatGain &&
            step.to.players.every(player =>
                target.players.some(current => current.roleId === player.roleId && current.score === player.score),
            )
            ? step
            : undefined;
    }

    public getWinHatTarget(): cc.Node {
        return this.getChildByUrl('root/progress/hats');
    }

    private onWinSignal(data: BakingContestWinSignal): void {
        if (data.token !== this.winToken) return;
        if (data.kind === 'collect') {
            const step = this.getWinPresentation(data.token);
            if (!step || !this.canPresent()) return;
            this.winWaitingHats = true;
            if (step.from.hats >= step.to.hats && this.canPrepareAfterWin(step)) {
                this.playRoundEnd(step);
                return;
            }
            this.finishPresentation(step);
            const from = this.model?.displaySnapshot;
            const to = this.model?.presentationTarget;
            if (from && to && from.hats >= to.hats)
                this.emitUI(UIEventName.BakingContest_winProgressFinished, { token: data.token });
            return;
        }
        const failureId = data.kind === 'failed' ? this.step?.to.settlement?.id : undefined;
        const preparedResultId = data.kind === 'closed' ? this.preparedResultId : undefined;
        this.cancelVisuals();
        this.preparedResultId = preparedResultId;
        this.winFailureId = failureId;
        if (this.current()) this.refresh();
    }

    private isStepCurrent(step: BakingContestPresentation): boolean {
        const target = this.model?.presentationTarget;
        const resultUnchanged =
            step.phase !== BakingContestPresentationPhase.Result ||
            (target?.settlement?.id === step.to.settlement?.id &&
                step.to.players.every(
                    player => player.score === target?.players.find(item => item.roleId === player.roleId)?.score,
                ));
        return (
            this.step === step &&
            !!this.model?.isPresentationCurrent(step.token) &&
            this.canPresent() &&
            resultUnchanged
        );
    }

    private finishPresentation(step: BakingContestPresentation): void {
        if (!this.isStepCurrent(step) || !this.work?.complete(step)) {
            if (this.step === step) this.cancelVisuals();
            return;
        }
        this.progressAnimation = undefined;
        this.scoreAnimation = undefined;
        this.cursor = undefined;
        this.reachedMilestones.clear();
        this.hatsProgressFinished = false;
        this.step = undefined;
        this.refresh();
        if (this.winToken && step.phase === BakingContestPresentationPhase.Hats) {
            this.emitUI(UIEventName.BakingContest_winProgressFinished, { token: this.winToken });
        }
    }

    private tryFinishHats(step: BakingContestPresentation): void {
        if (!this.hatsProgressFinished || this.milestoneAnimations.size) return;
        if (this.canPrepareAfterWin(step)) this.playRoundEnd(step);
        else this.finishPresentation(step);
    }

    private canPrepareAfterWin(step: BakingContestPresentation): boolean {
        return step.to.settlement?.won === true && this.model?.isOpen() === true && !this.model.hasEnded;
    }

    private renderPresentation(step: BakingContestPresentation, progress: number): void {
        const value = Math.max(0, Math.min(1, progress));
        const snapshot: BakingContestSnapshot = {
            ...step.to,
            hats:
                step.phase === BakingContestPresentationPhase.Hats
                    ? step.from.hats + (step.to.hats - step.from.hats) * value
                    : step.from.hats,
            players: step.to.players.map((player): BakingContestPlayer => {
                const from = step.from.players.find(item => item.roleId === player.roleId)?.score ?? 0;
                return {
                    ...player,
                    score:
                        step.phase === BakingContestPresentationPhase.Scores
                            ? Math.floor(from + (player.score - from) * value)
                            : player.score,
                };
            }),
        };
        this.orderedPlayers(snapshot).forEach((player, index): void => {
            this.playerNodes[index]?.setDisplayedScore(player.score);
        });
        this.renderTeams(snapshot);
        this.renderHats(snapshot);
        if (step.phase === BakingContestPresentationPhase.Hats) this.renderMilestones(snapshot);
    }

    private renderHats(snapshot?: BakingContestSnapshot): void {
        const hats = snapshot?.hats ?? 0;
        this.label('root/progress/hats/number', Math.floor(hats).toString());
        this.getChildByUrl('root/progress/barbg').getComponent(cc.ProgressBar).progress = this.calcMilestoneProgress(
            hats,
            snapshot?.milestones ?? [],
        );
    }

    /** 每个奖励占一段等长进度，段内按相邻帽子门槛插值。 */
    private calcMilestoneProgress(hats: number, milestones: readonly BakingContestMilestone[]): number {
        const configs = [...milestones].sort((a, b) => a.hats - b.hats);
        const safeHats = Math.max(0, hats);
        let previousHats = 0;
        for (let index = 0; index < configs.length; index++) {
            const threshold = configs[index].hats;
            if (safeHats <= threshold) {
                const progress = (safeHats - previousHats) / Math.max(1, threshold - previousHats);
                return (index + progress) / configs.length;
            }
            previousHats = threshold;
        }
        return configs.length > 0 ? 1 : 0;
    }

    private cancelVisuals(restore = true): void {
        this.winToken = 0;
        this.winWaitingHats = false;
        if (UIManager.Instance.GetUIView(UIName.UIBakingContestWin))
            UIManager.Instance.DestroyUIView(UIName.UIBakingContestWin);
        this.updateScoreRoll(0);
        this.scoreAnimation?.stop(restore);
        this.scoreAnimation = undefined;
        this.progressAnimation?.stop();
        this.milestoneAnimations.forEach(animation => animation.stop());
        this.milestoneAnimations.clear();
        this.reachedMilestones.clear();
        this.hatsProgressFinished = false;
        if (this.roundEndAnimation) {
            this.roundEndAnimation.stop(restore);
            this.readyLayoutVisible = undefined;
        }
        this.roundEndAnimation = undefined;
        this.preparedResultId = undefined;
        this.work?.cancel();
        this.progressAnimation = undefined;
        this.cursor = undefined;
        this.step = undefined;
    }

    protected onDisable(): void {
        this.guide?.suspend();
        this.readyLayoutEnabled = false;
        this.matchingGeneration++;
        this.startAfterMatching = false;
        this.cancelVisuals();
        this.cancelReadyLayout();
        this.stopActionLoading();
        this.readyLayoutVisible = undefined;
    }

    protected onEnable(): void {
        this.readyLayoutEnabled = true;
        if (this.model) this.refresh();
    }

    private current(): boolean {
        return (
            !this.closing &&
            cc.isValid(this, true) &&
            cc.isValid(this.node, true) &&
            !!this.model &&
            this.model.season === this.season &&
            (!this.model.snapshot || this.model.snapshot.selfRoleId === PlayerManager.getInstance().role_id)
        );
    }

    private canInteract(): boolean {
        return this.canRunPresentation() && !this.guide?.blocksActions;
    }

    private canRunPresentation(): boolean {
        return (
            this.current() &&
            this.entered &&
            !this.rewardCallback &&
            !this.acknowledging &&
            UIUtil.canHandleKeyCodeBack(UIName.UIBakingContest)
        );
    }

    /** 声音只跟随本页有效表现，积分滚动音仅属于发起播放的动画。 */
    private playBakingSound(sound: string, minIntervalMs = 0): void {
        const model = this.model;
        const rollOwner = sound === SoundID.bakingScoreRoll ? this.scoreAnimation : undefined;
        const canPlay = (): boolean => !!model && this.current() && this.model === model && this.node.activeInHierarchy &&
            (!rollOwner || (this.scoreAnimation === rollOwner && rollOwner.remainingSeconds > 0)) &&
            model.startTime === this.startTime && model.endTime === this.endTime && !model.hasNaturallyExpired &&
            DataManager.getInstance().getModel<BakingContestDataModel>(ModelName.BakingContestData) === model &&
            !this.rulesVisible && (this.winToken ? this.canPresent() : this.canRunPresentation());
        if (!canPlay()) return;
        const now = Date.now();
        if (now - (this.soundTimes.get(sound) ?? -Infinity) < minIntervalMs) return;
        this.soundTimes.set(sound, now);
        const manager = SoundManager.Instance;
        void manager?.PlaySound(sound).then((id: number): void => {
            if (id < 0) return;
            if (!canPlay()) {
                manager.StopEffect(id);
                return;
            }
            if (rollOwner) {
                this.scoreRoll = { id, volume: cc.audioEngine.getVolume(id) };
                this.updateScoreRoll(rollOwner.remainingSeconds);
            } else if (sound === SoundID.bakingStartBell) {
                cc.audioEngine.setVolume(id, cc.audioEngine.getVolume(id) * ReadyLayout.bannerSoundGain);
            }
        }).catch((error: unknown): void => {
            if (canPlay()) console.error('[BakingContest] 音效加载失败', sound, error);
        });
    }

    private get canCloseScorePresentation(): boolean {
        return (
            this.model?.canAdvanceScoresOnClose === true &&
            !this.roundEndAnimation &&
            !this.winToken &&
            (!this.step || this.step.phase === BakingContestPresentationPhase.Scores)
        );
    }

    private get canClosePresentation(): boolean {
        const model = this.model;
        if (
            !model ||
            model.needsSettlement ||
            model.snapshot?.pendingReward ||
            this.rewardCallback ||
            this.acknowledging
        )
            return false;
        return this.canCloseScorePresentation || (!this.step && !model.hasPendingPresentation);
    }

    private refresh(): void {
        if (this.model && this.season > 0 && this.model.season !== this.season) {
            this.closing = true;
            UIManager.Instance.DestroyUIView(UIName.UIBakingContest);
            return;
        }
        if (!this.model || !this.current()) return;
        if (this.model.hasNaturallyExpired || !this.model.canEnter()) {
            this.handleNaturalExpiry();
            return;
        }
        const model = this.model;
        if (model.startTime !== this.startTime || model.endTime !== this.endTime) {
            this.closing = true;
            this.cancelVisuals();
            this.cancelReadyLayout();
            this.stopActionLoading();
            UIManager.Instance.batchPopups((): void => {
                UIManager.Instance.DestroyUIView(UIName.UIBakingContest);
                this.emitUI(UIEventName.BakingContest_openRequested, model.hasEnded ? { recovery: true } : undefined);
            });
            return;
        }
        if (model.error && this.startAfterMatching) {
            this.startAfterMatching = false;
            this.cancelReadyLayout();
            this.readyLayoutVisible = undefined;
        }
        const snapshot = model.snapshot;
        const displayed = this.preparationViewSnapshot(model.displaySnapshot);
        if (
            this.presentedRewardId &&
            !this.rewardCallback &&
            !this.acknowledging &&
            snapshot?.pendingReward?.id !== this.presentedRewardId
        ) {
            this.presentedRewardId = undefined;
            this.rewardReadFailed = false;
            this.rewardPresentationFailed = false;
        }
        this.updateCountdown();
        this.medalRewards[0].setData({ count: snapshot?.winMedals ?? 0, isMvp: false });
        this.medalRewards[1].setData({ count: snapshot?.mvpMedals ?? 0, isMvp: true });
        if (!this.step) {
            this.renderHats(displayed);
            this.renderPlayers(displayed);
            this.renderTeams(displayed);
        }
        if (displayed && this.step?.phase !== BakingContestPresentationPhase.Hats) this.renderMilestones(displayed);
        else if (!displayed)
            this.rewardNodes.forEach(item => {
                item.node.active = false;
            });
        const target = model.presentationTarget;
        const resultWaiting =
            target?.settlement &&
            !model.isResultDisplayed(target) &&
            this.step?.phase !== BakingContestPresentationPhase.Result;
        const status =
            this.step?.phase === BakingContestPresentationPhase.Result && target
                ? this.statusText({ ...target, pendingReward: undefined })
                : this.statusText(target);
        this.label('root/titleBg/title', resultWaiting ? '积分结算中' : status);
        this.renderActionButton();
    }

    private renderActionButton(): void {
        const model = this.model;
        if (!model) return;
        this.actionAvatarAnimating = this.hasAvatarAnimation;
        const loading =
            !this.roundEndAnimation &&
            this.readyLayoutEnabled &&
            (this.matching ||
                this.actionAvatarAnimating ||
                this.opening ||
                (this.startAfterMatching && !this.guide?.blocksActions) ||
                model.busy);
        this.label(
            'root/actionBtn/title',
            this.isResultPrepared(model.snapshot) ? '匹配对手' : this.actionText(model.snapshot),
        );
        this.getChildByUrl('root/actionBtn/title').active = !loading;
        const icon = this.actionLoading ?? (this.actionLoading = this.getChildByUrl('root/actionBtn/loading'));
        icon.active = loading;
        if (loading && !this.actionLoadingTween) this.spinActionLoading();
        else if (!loading) this.stopActionLoading();
        this.getChildByUrl('root/actionBtn').getComponent(cc.Button).interactable =
            (!this.guide?.blocksActions || this.guide.canMatch || this.guide.canRetryLoad) &&
            !loading &&
            !this.actionAvatarAnimating &&
            !this.roundEndAnimation &&
            !model.busy &&
            !this.acknowledging &&
            !this.rewardCallback &&
            !this.rulesVisible &&
            (this.canCloseScorePresentation || (!this.step && (!model.hasPendingPresentation || !!this.winFailureId)));
        ['root/closeBtn', 'root/descBtn'].forEach((path): void => {
            this.getChildByUrl(path).getComponent(cc.Button).interactable =
                !this.roundEndAnimation &&
                !this.opening &&
                !this.matching &&
                !model.busy &&
                !this.guide?.blocksActions &&
                (path !== 'root/closeBtn' || this.canClosePresentation);
        });
    }

    private spinActionLoading(): void {
        const icon = this.actionLoading;
        if (!icon || !cc.isValid(icon, true) || !icon.active || !this.readyLayoutEnabled) return;
        icon.angle = 0;
        const version = this.actionLoadingVersion;
        this.actionLoadingTween = cc
            .tween(icon)
            .to(0.8, { angle: -360 })
            .call((): void => {
                if (version !== this.actionLoadingVersion) return;
                this.actionLoadingTween = undefined;
                if (this.current()) this.spinActionLoading();
            })
            .start();
    }

    private stopActionLoading(): void {
        this.actionLoadingVersion++;
        this.actionLoadingTween?.stop();
        this.actionLoadingTween = undefined;
        if (this.actionLoading && cc.isValid(this.actionLoading, true)) {
            this.actionLoading.active = false;
            this.actionLoading.angle = 0;
        }
    }

    private statusText(snapshot?: BakingContestSnapshot): string {
        if (this.model?.error) return '连接未完成';
        if (this.rewardPresentationFailed) return '奖励展示未完成';
        if (!snapshot) return '准备法棍大赛';
        if (this.model?.waitingForResult) return '等待服务器结算';
        if (snapshot.pendingReward) return this.rewardReadFailed ? '等待奖励确认' : '比赛奖励';
        switch (snapshot.phase) {
            case BakingContestPhase.Ready:
                return snapshot.matchState === BakingContestMatchState.PartnerReady ? '搭档已就绪' : '准备匹配';
            case BakingContestPhase.Matched:
                return '小队已就绪';
            case BakingContestPhase.Racing:
                return `第 ${snapshot.round} 回合`;
            case BakingContestPhase.Settling:
                return '服务器结算中';
            case BakingContestPhase.Rest:
                return '搭档已就绪';
            case BakingContestPhase.RoundEnd: {
                const result = snapshot.settlement;
                if (!result?.won) return '本轮惜败';
                return result.mvpRoleId === snapshot.selfRoleId ? '本轮 MVP' : '小队获胜';
            }
            case BakingContestPhase.Completed:
                return '挑战完成';
            case BakingContestPhase.Expired:
                return '活动已结束';
        }
    }

    private actionText(snapshot?: BakingContestSnapshot): '匹配队友' | '匹配对手' | '去合成' {
        switch (snapshot?.matchState) {
            case BakingContestMatchState.PartnerReady:
            case BakingContestMatchState.Ready:
            case BakingContestMatchState.ResultConfirmed:
                return '匹配对手';
            case BakingContestMatchState.Racing:
            case BakingContestMatchState.Settling:
            case BakingContestMatchState.ResultPending:
                return '去合成';
            default:
                return '匹配队友';
        }
    }

    private orderedPlayers(snapshot?: BakingContestSnapshot): readonly BakingContestPlayer[] {
        const self = snapshot?.players.find(player => player.roleId === snapshot.selfRoleId);
        return snapshot && self
            ? [
                  self,
                  ...snapshot.players.filter(player => player.team === self.team && player !== self),
                  ...snapshot.players.filter(player => player.team !== self.team),
              ]
            : [];
    }

    private renderPlayers(snapshot?: BakingContestSnapshot): void {
        const players = this.orderedPlayers(snapshot);
        const state = snapshot?.matchState ?? BakingContestMatchState.Unknown;
        const allMatched = state >= BakingContestMatchState.Ready && state <= BakingContestMatchState.ResultPending;
        const partnerMatched =
            state === BakingContestMatchState.PartnerReady || state === BakingContestMatchState.ResultConfirmed;
        for (let index = 0; index < 4; index++) {
            let item = this.playerNodes[index];
            if (!item) {
                const node = cc.instantiate(this.playerPrefab);
                node.parent = this.getChildByUrl(`root/players/player${index}`);
                node.setPosition(0, 0);
                item = node.getComponent(UIBakingContestPlayerUICtrl) || node.addComponent(UIBakingContestPlayerUICtrl);
                this.playerNodes.push(item);
            }
            const player = players[index];
            const matched = index === 0 || (!!player && (allMatched || (index === 1 && partnerMatched)));
            item.setData({
                player: matched ? player : undefined,
                isSelf: index === 0,
                isOpponent: index >= 2,
                matching: this.matching && (this.matchingKind === 0 ? index === 1 : index >= 2),
                startWithSecondStrip: index === 3,
                canChangeTeammate:
                    index === 1 &&
                    partnerMatched &&
                    !this.matching &&
                    !this.roundEndAnimation &&
                    this.model?.canMatch === true &&
                    (this.model.snapshot?.matchState === BakingContestMatchState.PartnerReady ||
                        this.model.snapshot?.matchState === BakingContestMatchState.ResultConfirmed),
                mvpRoleId: snapshot?.settlement?.mvpRoleId,
                onRollStep: (): void => { this.playBakingSound(SoundID.stepPeakRoll, 200); },
                onAvatarSettled: (): void => {
                    if (!this.model?.error) this.playBakingSound(SoundID.cardReveal, 120);
                },
            });
        }
    }

    private renderTeams(snapshot?: BakingContestSnapshot, displayedScores?: readonly [number, number]): void {
        const scores = displayedScores ?? (snapshot ? getBakingContestTeams(snapshot) : [0, 0]);
        const target = snapshot?.targetScore ?? 0;
        const model = this.model;
        const state = this.isResultPrepared(snapshot)
            ? BakingContestMatchState.PartnerReady
            : (model?.presentationTarget?.matchState ?? snapshot?.matchState);
        const waitingForAvatars =
            state === BakingContestMatchState.Ready &&
            this.readyLayoutVisible === false &&
            (this.matching || this.hasAvatarAnimation || !this.canRunPresentation() || this.rulesVisible);
        const preparing =
            !!model &&
            model.isOpen() &&
            !model.hasEnded &&
            (state === BakingContestMatchState.Unknown ||
                state === BakingContestMatchState.Unmatched ||
                state === BakingContestMatchState.PartnerReady ||
                state === BakingContestMatchState.ResultConfirmed ||
                waitingForAvatars);
        if (waitingForAvatars && preparing) this.opening = true;
        for (let index = 0; index < 2; index++) {
            let baguette = this.baguettes[index];
            if (!baguette) {
                const node = cc.instantiate(this.baguettePrefab);
                // 当前预制体沿用 cake 名称作为法棍挂点，保留左右各自的布局。
                node.parent = this.getChildByUrl(`root/teams/team${index}/cake`);
                node.setPosition(0, 0);
                baguette =
                    node.getComponent(UIBakingContestBaguetteUICtrl) ||
                    node.addComponent(UIBakingContestBaguetteUICtrl);
                this.baguettes.push(baguette);
            }
            baguette.setPreparing(preparing, index === 1, ReadyLayout.dropSeconds);
            baguette.setProgress(scores[index], target, displayedScores !== undefined && !!this.scoreAnimation);
            this.label(`root/teams/team${index}/barBg/score`, `${Math.min(scores[index], target)}/${target || '—'}`);
            this.getChildByUrl(`root/teams/team${index}/barBg`).getComponent(cc.ProgressBar).progress =
                target > 0 ? Math.min(1, scores[index] / target) : 0;
        }
        this.renderReadyLayout(!preparing);
    }

    /** 匹配齐人后同时显现说明/队分并落下法棍；恢复已就绪界面直接投影终态。 */
    private renderReadyLayout(visible: boolean): void {
        if (this.readyLayoutVisible === visible) return;
        const animate =
            this.readyLayoutEnabled &&
            this.readyLayoutVisible === false &&
            visible &&
            !!this.model?.isOpen() &&
            !this.model.hasEnded;
        this.cancelReadyLayout();
        this.readyLayoutVisible = visible;
        this.opening = animate;
        if (animate) this.playBakingSound(SoundID.bakingDrop);
        if (!this.readyLayoutNodes.length) {
            ReadyLayout.paths.forEach((path): void => {
                const node = this.getChildByUrl(path);
                this.readyLayoutNodes.push({
                    node,
                    scaleX: node.scaleX,
                    scaleY: node.scaleY,
                    opacity: node.opacity,
                    opacityProgress: UIUtil.createNodeOpacityProgress(node, 0, node.opacity),
                });
            });
        }
        this.readyLayoutNodes.forEach(({ node, scaleX, scaleY, opacity }): void => {
            node.active = visible;
            node.setScale(visible && !animate ? scaleX : 0, visible && !animate ? scaleY : 0);
            UIUtil.setNodeOpacity(node, visible && !animate ? opacity : 0);
            if (animate) this.playReadyLayout(node, { scaleX, scaleY, opacity }, ReadyLayout.revealSeconds);
        });
        this.baguettes.forEach(({ node }): void => {
            if (animate) this.playReadyLayout(node, { y: 0 }, ReadyLayout.dropSeconds);
            else node.y = visible ? 0 : this.getChildByUrl('root').width * ReadyLayout.liftWidthRatio;
        });
    }

    private playReadyLayout(
        node: cc.Node,
        target: { y?: number; scaleX?: number; scaleY?: number; opacity?: number },
        seconds: number,
    ): void {
        const version = this.readyLayoutVersion;
        this.readyLayoutPending++;
        this.readyLayoutTweens.push(
            cc
                .tween(node)
                .to(seconds, target, {
                    easing: 'sineInOut',
                    progress:
                        target.opacity === undefined
                            ? undefined
                            : this.readyLayoutNodes.find(item => item.node === node)?.opacityProgress,
                })
                .call((): void => {
                    if (version === this.readyLayoutVersion && this.current() && cc.isValid(node, true)) {
                        this.readyLayoutPending--;
                        this.playStartBanner();
                    }
                })
                .start(),
        );
    }

    private isReadyLayoutAnimating(): boolean {
        return this.opening || this.readyLayoutPending > 0 || this.baguettes.some(item => item.isReturning);
    }

    private playStartBanner(): void {
        if (
            !this.opening ||
            this.readyLayoutVisible !== true ||
            this.readyLayoutPending > 0 ||
            this.startBannerTween ||
            !this.canRunPresentation() ||
            this.rulesVisible
        )
            return;
        if (!this.startBanner) {
            const node = this.getChildByUrl('root/startNode');
            this.startBanner = { node, scaleX: node.scaleX, scaleY: node.scaleY, opacity: node.opacity };
        }
        const { node, scaleX, scaleY, opacity } = this.startBanner;
        const version = this.readyLayoutVersion;
        const fadeIn = UIUtil.createNodeOpacityProgress(node, 0, opacity);
        const fadeOut = UIUtil.createNodeOpacityProgress(node, opacity, 0);
        node.active = true;
        UIUtil.setNodeOpacity(node, 0);
        node.setScale(scaleX * 0.86, scaleY * 0.86);
        this.playBakingSound(SoundID.bakingStartBell);
        this.startBannerTween = cc
            .tween(node)
            .to(0.125, { opacity, scaleX: scaleX * 1.04, scaleY: scaleY * 1.04 }, { progress: fadeIn })
            .to(0.125, { scaleX, scaleY })
            .delay(0.55)
            .to(0.2, { opacity: 0 }, { progress: fadeOut })
            .call((): void => {
                if (version !== this.readyLayoutVersion || !this.current()) return;
                node.active = false;
                UIUtil.setNodeOpacity(node, opacity);
                this.startBannerTween = undefined;
                // 被引导或上层表现覆盖时，保留开场意图，恢复后重新展示横幅。
                if (!this.canRunPresentation() || this.rulesVisible) return;
                this.opening = false;
                this.renderActionButton();
            })
            .start();
    }

    private cancelReadyLayout(): void {
        this.readyLayoutVersion++;
        this.readyLayoutTweens.forEach(tween => tween.stop());
        this.readyLayoutTweens.length = 0;
        this.readyLayoutPending = 0;
        this.startBannerTween?.stop();
        this.startBannerTween = undefined;
        this.opening = false;
        const banner = this.startBanner;
        if (banner && cc.isValid(banner.node, true)) {
            banner.node.active = false;
            banner.node.setScale(banner.scaleX, banner.scaleY);
            UIUtil.setNodeOpacity(banner.node, banner.opacity);
        }
    }

    private renderMilestones(snapshot: BakingContestSnapshot): void {
        const container = this.getChildByUrl('root/progress/milestones');
        const configs = [...snapshot.milestones].sort((a, b) => a.hats - b.hats);
        configs.forEach((milestone, index): void => {
            let item = this.rewardNodes[index];
            if (!item) {
                const node = cc.instantiate(this.rewardNodePrefab);
                node.parent = container;
                item =
                    node.getComponent(UIBakingContestRewardNodeUICtrl) ||
                    node.addComponent(UIBakingContestRewardNodeUICtrl);
                this.rewardNodes.push(item);
            }
            item.node.active = true;
            const progress = (index + 1) / configs.length;
            item.node.setPosition((progress - container.anchorX) * container.width, 0);
            item.setData(milestone, snapshot.hats);
            const step = this.step;
            if (
                step?.phase === BakingContestPresentationPhase.Hats &&
                step.from.hats < milestone.hats &&
                snapshot.hats >= milestone.hats &&
                !this.reachedMilestones.has(milestone.id)
            ) {
                this.reachedMilestones.add(milestone.id);
                const isChest = milestone.detailType === BakingContestDetailType.Chest;
                const animation: BakingContestMilestoneAnimation = new BakingContestMilestoneAnimation({
                    reward: item,
                    prefab: this.milestoneEffectPrefab,
                    isCurrent: (): boolean => this.isStepCurrent(step),
                    finished: (): void => {
                        this.milestoneAnimations.delete(animation);
                        if (this.isStepCurrent(step)) this.tryFinishHats(step);
                    },
                    interrupted: (): void => {
                        if (this.step === step) {
                            this.cancelVisuals();
                            this.refresh();
                        }
                    },
                    effectStarted: (): void => {
                        this.playBakingSound(isChest ? SoundID.openBaoxiang : SoundID.shouqian, 120);
                    },
                });
                this.milestoneAnimations.add(animation);
                animation.play();
            }
        });
        for (let index = configs.length; index < this.rewardNodes.length; index++) {
            this.rewardNodes[index].node.active = false;
        }
    }

    private updateCountdown(): void {
        const timer = this.timer;
        const deadline = this.model?.endTime;
        if (!timer || !cc.isValid(timer, true) || !deadline || this.timerDeadline === deadline) return;
        this.timerDeadline = deadline;
        void timer.initData({ deadline }).catch((error: unknown): void => {
            if (!this.current() || this.timer !== timer || !cc.isValid(timer, true)) return;
            this.timerDeadline = 0;
            console.error('[BakingContest] 初始化活动倒计时失败', error);
        });
    }

    private async onAction(): Promise<void> {
        if (this.model?.hasNaturallyExpired || !this.model?.canEnter()) {
            this.handleNaturalExpiry();
            return;
        }
        if (this.guide?.blocksActions) {
            if (
                !this.canRunPresentation() ||
                this.rulesVisible ||
                !this.model ||
                this.model.busy ||
                this.matching ||
                this.hasAvatarAnimation ||
                this.opening ||
                this.step ||
                this.roundEndAnimation
            )
                return;
            if (this.guide.canRetryLoad) {
                this.guide.retryLoad();
                return;
            }
            if (!this.guide.canMatch) return;
            if (this.model.error) {
                await this.model.retrySynchronization();
                return;
            }
            await this.matchPlayers(this.model.nextMatchKind, true);
            return;
        }
        if (this.roundEndAnimation || this.hasAvatarAnimation || this.opening || this.startAfterMatching) return;
        if (this.winFailureId && this.canInteract() && !this.model?.busy) {
            this.winFailureId = undefined;
            this.refresh();
            return;
        }
        if (!this.canInteract() || this.rulesVisible || !this.model || this.model.busy) return;
        if (this.model.error) {
            await this.model.retrySynchronization();
            return;
        }
        if (this.model.snapshot?.phase === BakingContestPhase.Racing && this.canCloseScorePresentation) {
            this.close();
            if (this.closing) this.emitUI(UIControllerName.UIController_uiGame);
            return;
        }
        if (
            !this.canInteract() ||
            this.rulesVisible ||
            !this.model ||
            this.model.busy ||
            this.step ||
            this.model.hasPendingPresentation
        )
            return;
        const model = this.model;
        if (!model.snapshot) {
            await model.refresh();
            return;
        }
        const snapshot = model.snapshot;
        if (!snapshot) return;
        if (snapshot.pendingReward) {
            if (this.rewardReadFailed) await this.confirmReward();
            else {
                this.rewardPresentationFailed = false;
                this.showPendingReward();
            }
            return;
        }
        switch (snapshot.phase) {
            case BakingContestPhase.Ready:
            case BakingContestPhase.Rest:
                await this.matchPlayers(model.nextMatchKind);
                break;
            case BakingContestPhase.Matched:
                this.startAfterMatching = true;
                this.renderActionButton();
                break;
            case BakingContestPhase.RoundEnd:
                if (model.waitingForResult) await model.refresh();
                else await model.confirmResult();
                break;
            case BakingContestPhase.Settling:
                await model.refresh();
                break;
            case BakingContestPhase.Racing:
                if (!model.isOpen()) {
                    await model.refresh();
                    return;
                }
                this.close();
                this.emitUI(UIControllerName.UIController_uiGame);
                break;
            case BakingContestPhase.Completed:
            case BakingContestPhase.Expired:
                this.showEnded();
                break;
        }
    }

    private async onChangeTeammate(player: UIBakingContestPlayerUICtrl): Promise<void> {
        const state = this.model?.snapshot?.matchState;
        if (
            !this.readyLayoutEnabled ||
            player !== this.playerNodes[1] ||
            player.isAvatarAnimating ||
            (state !== BakingContestMatchState.PartnerReady && state !== BakingContestMatchState.ResultConfirmed)
        )
            return;
        await this.matchPlayers(0);
    }

    private async matchPlayers(kind: 0 | 1, guided = false): Promise<void> {
        const model = this.model;
        if (
            !model?.canMatch ||
            !(guided ? this.canRunPresentation() : this.canInteract()) ||
            this.rulesVisible ||
            this.matching ||
            this.hasAvatarAnimation ||
            this.opening ||
            this.startAfterMatching ||
            this.roundEndAnimation ||
            this.step ||
            model.hasPendingPresentation
        )
            return;
        if (guided && !this.guide?.beginMatch(kind)) return;
        const matchingGeneration = ++this.matchingGeneration;
        this.matchingKind = kind;
        this.matching = true;
        this.renderActionButton();
        this.renderPlayers(this.preparationViewSnapshot(model.snapshot));
        try {
            if (await model.match(kind)) {
                if (matchingGeneration !== this.matchingGeneration || !this.current()) return;
                const result = model.snapshot;
                this.startAfterMatching = result?.matchState === BakingContestMatchState.Ready;
                this.renderPlayers(this.preparationViewSnapshot(result));
            }
        } finally {
            this.matching = false;
            if (this.current()) {
                this.renderPlayers(this.preparationViewSnapshot(model.snapshot));
                this.renderTeams(model.displaySnapshot);
                this.renderActionButton();
            }
        }
    }

    private showPendingReward(): void {
        if (!this.model?.canEnter() || this.model.hasNaturallyExpired) return;
        const reward = this.model?.snapshot?.pendingReward;
        if (!reward) {
            if (this.canInteract() && !this.rulesVisible && !this.step && this.model?.canConfirmResult)
                void this.model.confirmResult();
            return;
        }
        if (
            !reward ||
            this.rulesVisible ||
            !this.canInteract() ||
            this.model?.busy ||
            this.step ||
            this.model?.hasPendingPresentation ||
            this.rewardReadFailed ||
            this.rewardPresentationFailed ||
            this.presentedRewardId === reward.id
        )
            return;
        this.presentedRewardId = reward.id;
        if (!reward.items.length) {
            void this.confirmReward();
            return;
        }
        this.rewardCallback = `${UIEventName.BakingContest_rewardPresentationFinished}:${this.node.uuid}:${reward.id}`;
        this.addUIEventListener(this.rewardCallback, this.onRewardFinished, this);
        this.addUIEventListener(`${this.rewardCallback}:failed`, this.onRewardPresentationFailed, this);
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            title: '法棍大赛奖励',
            callback: this.rewardCallback,
            failedCallback: `${this.rewardCallback}:failed`,
            rewards: reward.items.map((item): Item => ({ id: item.itemId, num: item.count })),
        });
        this.refresh();
    }

    private onRewardFinished(): void {
        this.clearRewardCallback();
        void this.confirmReward();
    }

    private onRewardPresentationFailed(): void {
        this.clearRewardCallback();
        this.presentedRewardId = undefined;
        this.rewardPresentationFailed = true;
        this.refresh();
    }

    private async confirmReward(): Promise<void> {
        const model = this.model;
        const rewardId = this.presentedRewardId;
        if (!model || !rewardId || !this.current() || this.acknowledging) return;
        this.acknowledging = true;
        this.refresh();
        const success = await model.completeRewardPresentation(rewardId);
        if (!this.current()) return;
        this.acknowledging = false;
        this.rewardReadFailed = !success;
        if (success) this.presentedRewardId = undefined;
        this.refresh();
    }

    private showRules(): void {
        if (
            this.opening ||
            !this.canInteract() ||
            this.model?.busy ||
            this.rulesVisible ||
            this.step ||
            this.model?.hasPendingPresentation
        )
            return;
        this.rulesVisible = true;
        this.refresh();
        this.emitUI(UIControllerName.UIController_UIBakingContestDesc);
    }

    private hideRewardBubble(): void {
        this.rewardBubble?.showRewards(false);
    }

    private showRewardDetails(data: BakingContestRewardDetails): void {
        if (
            !this.canInteract() ||
            this.rulesVisible ||
            !cc.isValid(data.node, true) ||
            !this.rewardNodes.some(ctrl => ctrl.node === data.node)
        )
            return;
        if (data.milestone.detailType === 1) {
            this.emitUI(UIControllerName.UIopenDetailTip, { itemid: data.milestone.rewards[0].itemId });
        } else if (data.milestone.detailType === 3) {
            const items = this.rewardBubble?.node
                .getChildByName('rewardNode')
                ?.getChildByName('contentNode')
                ?.getChildByName('rewards');
            if (items?.children.length) {
                while (items.children.length < data.milestone.rewards.length)
                    cc.instantiate(items.children[0]).parent = items;
            }
            this.rewardBubble?.showRewards(
                true,
                data.milestone.rewards.map(reward => ({ id: reward.itemId, num: reward.count })),
                data.node.convertToWorldSpaceAR(cc.Vec2.ZERO),
            );
        }
    }

    private onRulesClosed(): void {
        this.rulesVisible = false;
        if (this.current()) this.refresh();
    }

    private onBack(): void {
        if (!this.rulesVisible) this.close();
    }

    private close(): void {
        if (this.model?.hasNaturallyExpired || !this.model?.canEnter()) {
            this.handleNaturalExpiry();
            return;
        }
        if (
            this.roundEndAnimation ||
            this.opening ||
            !this.canInteract() ||
            this.model?.busy ||
            this.rulesVisible ||
            !this.canClosePresentation
        )
            return;
        if (this.showEnded()) return;
        if (this.model?.hasPendingPresentation && !this.model.advanceScoresOnClose()) return;
        this.closing = true;
        this.cancelVisuals();
        UIManager.Instance.DestroyUIView(UIName.UIBakingContest);
    }

    private label(path: string, text: string): void {
        const label = this.getChildByUrl(path).getComponent(cc.Label);
        if (label.string !== text) label.string = text;
    }

    private clearRewardCallback(): void {
        if (this.rewardCallback) {
            this.removeUIEventListener(this.rewardCallback, this.onRewardFinished, this);
            this.removeUIEventListener(`${this.rewardCallback}:failed`, this.onRewardPresentationFailed, this);
        }
        this.rewardCallback = undefined;
    }

    protected onDestroy(): void {
        this.closing = true;
        this.guide?.dispose();
        this.guide = undefined;
        this.stopActionLoading();
        this.cancelReadyLayout();
        this.readyLayoutNodes.length = 0;
        this.cancelVisuals(false);
        this.work?.dispose();
        this.clearRewardCallback();
        if (UIManager.Instance.GetUIView(UIName.UIBakingContestDesc)) {
            UIManager.Instance.DestroyUIView(UIName.UIBakingContestDesc);
        }
        const root = this.getChildByUrl('root');
        if (cc.isValid(root, true)) cc.Tween.stopAllByTarget(root);
        this.playerNodes.length = 0;
        this.baguettes.length = 0;
        this.rewardNodes.length = 0;
        this.medalRewards.length = 0;
        super.onDestroy();
    }
}
