import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type TreasureDriftDataModel from '../../DataModel/TreasureDriftDataModel';
import { TreasureDriftPhase } from '../../DataModel/TreasureDriftTypes';
import type {
    TreasureDriftGate,
    TreasureDriftLevel,
    TreasureDriftPosition,
    TreasureDriftPresentation,
    TreasureDriftReward,
} from '../../DataModel/TreasureDriftTypes';
import PlayerManager from '../../Manager/PlayerManager';
import TreasureDriftWork from '../../Game/TreasureDriftWork';
import type { Item } from '../../Config/JsonTypes';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIUtil from '../Util/UIUtil';
import UITapDismiss from '../Util/UITapDismiss';
import UITreasureDriftCardUICtrl from './UITreasureDriftCardUICtrl';
import UITreasureDriftRewardListUICtrl from './UITreasureDriftRewardListUICtrl';
import type { TreasureDriftRewardResources } from './UITreasureDriftRewardUICtrl';

export interface TreasureDriftViewResources extends TreasureDriftRewardResources {
    readonly cardPrefab: cc.Prefab;
    readonly timerPrefab: cc.Prefab;
}

interface TreasureDriftCardSlot {
    readonly x: number;
    readonly y: number;
    readonly scale: number;
}

/** 节点与动画 owner；跨档奖励通过公共奖励弹窗展示，不调用背包发奖。 */
export default class UITreasureDriftUICtrl extends UIComponent {
    /** 准备期间隐藏整个预制体；恢复后再同步初始化组件并播放入场。 */
    public static prepareView(view: cc.Node): () => void {
        if (!view.getChildByName('root')) throw new Error('Treasure Drift root is unavailable');
        const active = view.active;
        view.active = false;
        return (): void => {
            if (cc.isValid(view, true)) view.active = active;
        };
    }

    private static readonly stageProgressDuration = 0.7;
    private static readonly cardMoveDuration = 0.175;
    // 相对 river 的局部坐标；x 为距中心的距离，左右沿用奖励档位的奇偶方向。
    private static readonly cardSlots: readonly TreasureDriftCardSlot[] = [
        { x: 100, y: -378, scale: 1 },
        { x: 95, y: -210, scale: 0.75 },
        { x: 80, y: -115, scale: 0.62 },
        { x: 75, y: -35, scale: 0.53 },
        { x: 55, y: 35, scale: 0.46 },
        { x: 55, y: 100, scale: 0.38 },
        { x: 45, y: 170, scale: 0.3 }, // 远端补位槽，静止时隐藏，补位时淡入。
    ];
    private model?: TreasureDriftDataModel;
    private season = 0;
    private work?: TreasureDriftWork;
    private step?: TreasureDriftPresentation;
    private progressBar!: cc.ProgressBar;
    private river!: cc.Node;
    private readonly cards: UITreasureDriftCardUICtrl[] = [];
    private rewardResources!: TreasureDriftRewardResources;
    private finalConfig?: TreasureDriftLevel;
    private finalRewardHint!: cc.RichText;
    private nextRewardNode!: cc.Node;
    private nextRewardList?: UITreasureDriftRewardListUICtrl;
    private nextConfig?: TreasureDriftLevel;
    private rewardCallback?: string;
    private rewardPresentationSequence = 0;
    private rulesPanel!: cc.Node;
    private animation?: cc.Tween;
    private scoreCursor?: { score: number };
    private progressBoundary?: number;
    private collectingCard = false;
    private movingCards?: { position: TreasureDriftPosition; progress: number };
    private entered = false;
    private entranceStarted = false;
    private closing = false;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI(1334);
        this.progressBar = this.getChildByUrl('root/progress').getComponent(cc.ProgressBar);
        this.river = this.getChildByUrl('root/river');
        this.nextRewardNode = this.getChildByUrl('root/nextRewardNode');
        this.finalRewardHint = this.getChildByUrl('root/finalNode/finalRewardHint').getComponent(cc.RichText);
        this.rulesPanel = this.getChildByUrl('root/rules');
        this.AddButtonListener('root/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('root/scoreNode/help', this.showRules, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.TreasureDrift_stateChanged, this.onStateChanged, this);
    }

    public initialize(model: TreasureDriftDataModel, resources: TreasureDriftViewResources): void {
        this.model = model;
        this.season = model.season;
        this.rewardResources = resources;
        const timerNode = cc.instantiate(resources.timerPrefab);
        timerNode.parent = this.getChildByUrl('root/timerNode');
        timerNode.setPosition(0, 0);
        const timer = timerNode.getComponent(UICommonTimerUICtrl) || timerNode.addComponent(UICommonTimerUICtrl);
        void timer.initData({ deadline: model.endTime }).catch((error: unknown): void => {
            if (this.closing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            console.error('[TreasureDrift] 初始化活动倒计时失败', error);
        });
        for (let index = 0; index < UITreasureDriftUICtrl.cardSlots.length; index++) {
            const card = cc.instantiate(resources.cardPrefab);
            card.name = `card${index}`;
            card.parent = this.river;
            this.cards.push(
                card.getComponent(UITreasureDriftCardUICtrl) || card.addComponent(UITreasureDriftCardUICtrl),
            );
        }
        this.work = new TreasureDriftWork(this.model);
        this.refresh();
        this.playEntrance();
    }

    private playEntrance(): void {
        if (!this.model || this.entranceStarted || this.closing || !cc.isValid(this.node, true)) return;
        this.entranceStarted = true;
        this.playEnterAction(() => {
            if (this.closing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            this.entered = true;
        }, this.getChildByUrl('root'));
    }

    protected update(): void {
        const work = this.work;
        if (!this.model || !work || !this.entered || this.closing) return;
        this.model.updateTime(PlayerManager.getInstance().getCurrentServerTime());
        const gate = this.readGate();
        if (
            this.step &&
            (!this.model.isPresentationCurrent(this.step.token) ||
                (this.step.phase !== TreasureDriftPhase.Rewards && !UIUtil.isTopUIView(UIName.UITreasureDrift)))
        ) {
            this.cancelVisuals();
            this.refresh();
        }
        if (this.movingCards && this.step && this.isCurrent(this.step)) {
            this.renderCards(this.movingCards.position, this.movingCards.progress);
        } else if (this.scoreCursor && !this.collectingCard && this.step && this.isCurrent(this.step)) {
            const score = Math.round(this.scoreCursor.score);
            this.renderProgress(
                this.model.progress.getPosition(
                    this.progressBoundary === undefined ? score : Math.min(score, this.progressBoundary - 1),
                ),
            );
        }
        if (!this.step) {
            const next = work.next(gate);
            if (next) this.play(next);
            else if (gate.popupIdle) this.showEnd();
        }
    }

    private readGate(): TreasureDriftGate {
        return {
            popupIdle: UIUtil.isTopUIView(UIName.UITreasureDrift) && !this.rulesPanel.active && !this.rewardCallback,
        };
    }

    private canInteract(): boolean {
        return !this.closing && !this.rewardCallback && UIUtil.isTopUIView(UIName.UITreasureDrift);
    }

    private play(step: TreasureDriftPresentation): void {
        this.step = step;
        if (step.phase === TreasureDriftPhase.Progress) {
            this.scoreCursor = { score: step.from.totalScore };
            this.playProgress(step);
        } else {
            // 公共弹窗和奖励飞行会覆盖本页；等待本次唯一回调，不因失去栈顶重复打开。
            this.rewardCallback = `${UIEventName.TreasureDrift_rewardPresentationFinished}:${this.node.uuid}:${step.token}:${++this.rewardPresentationSequence}`;
            this.addUIEventListener(this.rewardCallback, this.completeRewards, this);
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: step.rewards.map((reward: TreasureDriftReward): Item => ({
                    id: reward.itemId,
                    num: reward.count,
                })),
                callback: this.rewardCallback,
                title: '获得奖励',
            });
        }
    }

    private playProgress(step: TreasureDriftPresentation): void {
        const model = this.model;
        const cursor = this.scoreCursor;
        if (!this.isCurrent(step) || !model || !cursor) return;
        const from = model.progress.getPosition(cursor.score);
        if (from.finished || from.totalScore >= step.to.totalScore) {
            this.renderPosition(step.to);
            this.finish(step);
            return;
        }
        const boundary = from.totalScore + from.target - from.score;
        const target = Math.min(boundary, step.to.totalScore);
        this.progressBoundary = target === boundary ? boundary : undefined;
        const duration = ((target - from.totalScore) / from.target) * UITreasureDriftUICtrl.stageProgressDuration;
        this.animation = cc
            .tween(cursor)
            .to(duration, { score: target })
            .call(() => {
                if (!this.isCurrent(step) || this.model !== model || this.scoreCursor !== cursor) return;
                this.animation = undefined;
                if (target !== boundary) {
                    this.renderPosition(step.to);
                    this.finish(step);
                    return;
                }
                // 满档先强调下一奖励，刷新后再收取河道奖励，其他卡片保持静止。
                this.collectingCard = true;
                this.renderProgress({ ...from, totalScore: boundary, score: from.target });
                this.playNextRewardPulse(step, from);
            })
            .start();
    }

    private playNextRewardPulse(step: TreasureDriftPresentation, from: TreasureDriftPosition): void {
        const complete = (): void => {
            const model = this.model;
            const cursor = this.scoreCursor;
            if (!this.isCurrent(step) || !model || !cursor) return;
            this.renderNextReward(model.progress.getPosition(cursor.score));
            this.cards[0].playCollect((): void => {
                if (!this.isCurrent(step)) return;
                this.collectingCard = false;
                this.playCardMove(step, from);
            });
        };
        if (!this.nextRewardNode.active || !this.nextRewardList) {
            complete();
            return;
        }
        this.nextRewardList.playPulse(complete);
    }

    private playCardMove(step: TreasureDriftPresentation, from: TreasureDriftPosition): void {
        const model = this.model;
        const cursor = this.scoreCursor;
        if (!this.isCurrent(step) || !model || !cursor) return;
        const next = model.progress.getPosition(cursor.score);
        const complete = (): void => {
            if (!this.isCurrent(step)) return;
            this.animation = undefined;
            this.movingCards = undefined;
            this.renderPosition(next);
            this.playProgress(step);
        };
        if (next.finished) {
            complete();
            return;
        }
        // 保持原奖励绑定，剩余卡片移到前一个槽位后再复用节点。
        this.movingCards = { position: from, progress: 0 };
        this.cards[0].node.active = false;
        this.animation = cc
            .tween(this.movingCards)
            .to(UITreasureDriftUICtrl.cardMoveDuration, { progress: 1 })
            .call(complete)
            .start();
        SoundManager.Instance.PlaySound(SoundID.goHouse);
    }

    private isCurrent(step: TreasureDriftPresentation): boolean {
        if (this.closing || !cc.isValid(this, true) || !cc.isValid(this.node, true) || !this.model) return false;
        return (
            this.step === step &&
            this.model.isPresentationCurrent(step.token) &&
            (step.phase === TreasureDriftPhase.Rewards || UIUtil.isTopUIView(UIName.UITreasureDrift))
        );
    }

    private finish(step: TreasureDriftPresentation): void {
        const work = this.work;
        if (!this.isCurrent(step) || !work) return;
        this.animation = undefined;
        this.scoreCursor = undefined;
        this.progressBoundary = undefined;
        this.collectingCard = false;
        work.complete(step.token, step.phase);
        this.step = undefined;
        // 不在此处刷新旧游标：进度和奖励表现全部完成才提交 displayed。
    }

    private completeRewards(): void {
        const step = this.step;
        this.clearRewardCallback();
        if (!step || step.phase !== TreasureDriftPhase.Rewards) return;
        if (!this.isCurrent(step)) {
            this.cancelVisuals();
            this.refresh();
            return;
        }
        this.finish(step);
        this.refresh();
    }

    private clearRewardCallback(): void {
        if (!this.rewardCallback) return;
        this.removeUIEventListener(this.rewardCallback, this.completeRewards, this);
        this.rewardCallback = undefined;
    }

    private showEnd(): void {
        const model = this.model;
        if (!model) return;
        const reason = model.pendingEndReason;
        if (!reason || model.displayed < model.totalScore) return;
        const manager = UIManager.Instance;
        // 同批次关闭主页并排入结束页，沿用活动分组优先级，避免其他弹窗插入。
        manager.batchPopups((): void => {
            this.closing = true;
            this.cancelVisuals(false);
            if (manager.DestroyUIView(UIName.UITreasureDrift, this.node)) {
                this.emitUI(UIControllerName.UIController_UITreasureDriftEnded, { reason, season: model.season });
            }
        });
    }

    private onStateChanged(): void {
        if (!this.model || this.closing) return;
        if (this.season !== this.model.season) {
            this.closing = true;
            this.cancelVisuals(false);
            UIManager.Instance.DestroyUIView(UIName.UITreasureDrift);
            return;
        }
        if (this.step && !this.model.isPresentationCurrent(this.step.token)) this.cancelVisuals();
        if (!this.step) this.refresh();
    }

    private refresh(): void {
        if (!this.model) return;
        const levels = this.model.progress.config.normal;
        const finalConfig = levels[levels.length - 1];
        if (this.finalConfig !== finalConfig) {
            const items = this.getChildByUrl('root/finalNode/items');
            const list =
                items.getComponent(UITreasureDriftRewardListUICtrl) ||
                items.addComponent(UITreasureDriftRewardListUICtrl);
            list.setRewards(finalConfig.rewards, this.rewardResources, 'gold');
            list.setGlowScale(1.1);
            this.finalConfig = finalConfig;
        }
        this.renderPosition(this.model.progress.getPosition(this.model.displayed));
    }

    private renderPosition(position: TreasureDriftPosition): void {
        this.renderProgress(position);
        this.renderCards(position);
    }

    private renderProgress(position: TreasureDriftPosition): void {
        const model = this.model;
        if (!model) return;
        this.renderNextReward(position);
        this.finalRewardHint.node.active = !position.finished;
        if (!position.finished) {
            const remaining = model.progress.config.normal.length - position.completedLevels;
            const hint = `再滑行<color=#E15F11>${remaining}</color>段可得！`;
            if (this.finalRewardHint.string !== hint) this.finalRewardHint.string = hint;
        }
        this.progressBar.progress = position.finished ? 1 : position.score / position.target;
        this.setText(
            'root/progress/progressText',
            position.finished ? '已完成' : `${position.score}/${position.target}`,
        );
    }

    private renderCards(position: TreasureDriftPosition, advance = 0): void {
        const model = this.model;
        if (!model) return;
        const progress = Math.max(0, Math.min(1, advance));
        const slots = UITreasureDriftUICtrl.cardSlots;
        for (let index = this.cards.length - 1; index >= 0; index--) {
            const card = this.cards[index];
            const level = position.level + index;
            const config = model.progress.getLevel(level);
            const buffer = index === slots.length - 1;
            card.node.active = !!config && !(this.movingCards && index === 0) && (!buffer || progress > 0);
            if (!config || !card.node.active) continue;
            const from = slots[index];
            const to = slots[Math.max(0, index - 1)];
            card.node.opacity = buffer ? Math.round(255 * progress) : 255;
            card.node.setScale(from.scale + (to.scale - from.scale) * progress);
            card.node.setPosition(
                (level % 2 === 0 ? 1 : -1) * (from.x + (to.x - from.x) * progress),
                from.y + (to.y - from.y) * progress,
            );
            card.node.zIndex = this.cards.length - index;
            card.setLevel(
                config,
                this.rewardResources,
                level === model.progress.config.normal.length ? 'gold' : 'blue',
            );
        }
    }

    private renderNextReward(position: TreasureDriftPosition): void {
        const model = this.model;
        if (!model) return;
        const config = model.progress.getLevel(position.level);
        this.nextRewardNode.active = !!config && config.rewards.length > 0;
        if (this.nextConfig === config) return;
        if (config) {
            const items = this.getChildByUrl('root/nextRewardNode/items');
            const list =
                items.getComponent(UITreasureDriftRewardListUICtrl) ||
                items.addComponent(UITreasureDriftRewardListUICtrl);
            this.nextRewardList = list;
            list.setRewards(config.rewards, this.rewardResources);
        }
        this.nextConfig = config;
    }

    private setText(path: string, text: string): void {
        const label = this.getChildByUrl(path).getComponent(cc.Label);
        if (label.string !== text) label.string = text;
    }

    private showRules(): void {
        if (!this.entered || !this.canInteract() || this.step || this.rulesPanel.active) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.rulesPanel.active = true;
        UITapDismiss.bind(this.rulesPanel, (): void => this.hideRules(), {
            contentNode: this.getChildByUrl('root/rules/bg'),
        });
    }

    private hideRules(): void {
        if (this.canInteract()) this.rulesPanel.active = false;
    }

    private onKeyCodeBack(): void {
        if (!this.canInteract()) return;
        if (this.rulesPanel.active) this.hideRules();
        else this.close();
    }

    private onCloseClick(): void {
        this.close(true);
    }

    private close(playClickSound: boolean = false): void {
        const model = this.model;
        if (!this.entered || !this.canInteract() || this.step || !model) return;
        // 阶段衔接时 step 可能为空，未播积分、奖励及结束转场仍需阻止主动关闭。
        if (
            model.displayed < model.totalScore ||
            model.getPendingRewards(model.totalScore).length > 0 ||
            model.pendingEndReason
        )
            return;
        if (playClickSound) SoundManager.Instance.PlaySound(SoundID.point);
        this.closing = true;
        this.cancelVisuals(false);
        UIManager.Instance.DestroyUIView(UIName.UITreasureDrift);
    }

    private cancelVisuals(restoreCards = true): void {
        const root = this.getChildByUrl('root');
        if (cc.isValid(root, true)) cc.Tween.stopAllByTarget(root);
        this.animation?.stop();
        this.animation = undefined;
        const nextRewardList = this.nextRewardList;
        if (nextRewardList && cc.isValid(nextRewardList, true) && cc.isValid(nextRewardList.node, true)) {
            if (restoreCards) nextRewardList.resetPresentation();
            else nextRewardList.stopCollection();
        }
        this.scoreCursor = undefined;
        this.progressBoundary = undefined;
        this.collectingCard = false;
        this.movingCards = undefined;
        this.cards.forEach((card: UITreasureDriftCardUICtrl): void => {
            if (!cc.isValid(card, true) || !cc.isValid(card.node, true)) return;
            if (restoreCards) card.resetPresentation();
            else card.stopCollection();
        });
        this.work?.cancel();
        this.step = undefined;
        this.clearRewardCallback();
    }

    protected onDisable(): void {
        if (this.closing || !cc.isValid(this.node, true)) return;
        if (this.step?.phase !== TreasureDriftPhase.Progress) return;
        this.cancelVisuals();
        this.refresh();
    }

    protected onDestroy(): void {
        this.closing = true;
        this.cancelVisuals(false);
        this.work?.dispose();
        this.model = undefined;
        super.onDestroy();
    }
}
