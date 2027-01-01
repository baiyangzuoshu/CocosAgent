import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { HapticStyle, ModelName, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import { ArtPath } from '../../Config/ArtPath';
import type BakingContestDataModel from '../../DataModel/BakingContestDataModel';
import type { BakingContestPresentation } from '../../DataModel/BakingContestTypes';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';
import UIBakingContestMedalRewardUICtrl from './UIBakingContestMedalRewardUICtrl';
import { bakingContestPlayerAppearance } from './BakingContestPlayerAppearance';

export interface BakingContestWinSignal {
    readonly token: number;
    readonly kind: 'collect' | 'closed' | 'failed';
}

export interface BakingContestWinOptions {
    readonly model: BakingContestDataModel;
    readonly step: BakingContestPresentation;
    readonly owner: cc.Node;
    readonly target: cc.Node;
    readonly medalRewardPrefab: cc.Prefab;
    readonly mvpEffectPrefab: cc.Prefab;
    readonly winEffectPrefab: cc.Prefab;
    readonly bgEffectPrefab: cc.Prefab;
}

const WinStage = { Enter: 0, Victory: 1, Reveal: 2, Reward: 3, Fly: 5, Progress: 6 } as const;
type WinStage = (typeof WinStage)[keyof typeof WinStage];
const WinPath = 'root/winNode';
const WinEffectPath = `${WinPath}/effectNode`;
const BgEffectPath = 'root/bgEffectNode';
const MvpPath = 'root/mvpNode';
const MvpTitlePath = `${MvpPath}/titleNode`;
const MvpEffectPath = `${MvpPath}/mvpEffectNode`;
const MvpTitles = ['resultTitle', 'mvpTitle', 'mvpYou', 'mvpTeam'] as const;
const MvpScale = 1.4;
// 试听时单声道 taskPer 等功率转为双声道，单次播放保持相同的声道电平。
const SelfMvpSoundGain = Math.pow(10, -2.6 / 20) * Math.SQRT1_2;
const TeamMvpSoundGain = Math.pow(10, -6 / 20);
const MvpSoundSeconds = 2;
const MvpFadeSeconds = 0.25;
const WinTiming = {
    enter: 0.25,
    victory: 1.3,
    title: 0.33,
    reveal: 1.5,
    reward: 2.3,
    pulse: 0.334,
    fly: 0.33,
    medalStagger: 0.166,
    progressHold: 1,
} as const;

/** 使用冻结结算展示胜利/MVP；勋章到达后由主页面推进真实显示进度。 */
export default class UIBakingContestWinUICtrl extends UIComponent {
    private options?: BakingContestWinOptions;
    private stage: WinStage = WinStage.Enter;
    private disposed = false;
    private closing = false;
    private paused = false;
    private disabled = false;
    private initialized = false;
    private collectPending = false;
    private progressFinished = false;
    private progressHoldFinished = false;
    private mvpTip?: cc.Node;
    private winEffect?: cc.Animation;
    private bgEffect?: cc.Animation;
    private selfMvp = false;
    private generation = 0;
    private mvpSound?: { id: number; volume: number; remaining: number };
    private readonly actions = new Set<cc.Node>();
    private readonly tweens: cc.Tween<cc.Node>[] = [];
    private readonly pendingActions: Array<() => void> = [];
    private readonly frames: cc.SpriteFrame[] = [];
    private readonly rewards: UIBakingContestMedalRewardUICtrl[] = [];
    private readonly podiums: cc.Node[] = [];
    private readonly podiumY: number[] = [];
    private readonly podiumBottom: number[] = [];
    private podiumScale = { normalX: 1, normalY: 1, mvpX: 1, mvpY: 1 };

    public onLoad(): void {
        super.onLoad();
        this.adaptUI(1334);
        this.getChildByUrl('root').getComponent(cc.Animation)?.stop();
        this.getChildByUrl(MvpEffectPath).active = false;
        this.getChildByUrl(WinEffectPath).active = false;
        this.getChildByUrl(BgEffectPath).active = false;
        ['获胜', 'MVP结算02'].forEach((name): void => {
            const reference = this.node.getChildByName(name);
            if (reference) reference.active = false;
        });
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.advance, this);
        this.getChildByUrl('root').on(cc.Node.EventType.TOUCH_END, this.advance, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        this.addUIEventListener(UIEventName.BakingContest_winProgressFinished, this.onProgressFinished, this);
    }

    public initialize(options: BakingContestWinOptions): void {
        this.options = options;
        const snapshot = options.step.to;
        const self = snapshot.players.find(player => player.roleId === snapshot.selfRoleId);
        const teammate = snapshot.players.find(player => player.team === self?.team && player.roleId !== self.roleId);
        const result = snapshot.settlement;
        if (!self || !teammate || !result?.won || ![self.roleId, teammate.roleId].includes(result.mvpRoleId)) {
            throw new Error('烘焙胜利结算缺少有效阵容或MVP');
        }
        this.selfMvp = result.mvpRoleId === self.roleId;
        this.getChildByUrl('root').active = true;
        const win = this.getChildByUrl(WinPath);
        win.active = true;
        this.getChildByUrl(MvpPath).active = false;
        const winEffect = cc.instantiate(options.winEffectPrefab);
        const winEffectParent = this.getChildByUrl(WinEffectPath);
        winEffect.parent = winEffectParent;
        winEffect.setPosition(0, 0);
        winEffectParent.active = true;
        this.winEffect = winEffect.getComponent(cc.Animation);
        this.winEffect.play(ArtPath['FX_shengliguang'].clip);
        const bgEffect = cc.instantiate(options.bgEffectPrefab);
        const bgEffectParent = this.getChildByUrl(BgEffectPath);
        bgEffect.parent = bgEffectParent;
        bgEffect.setPosition(0, 0);
        bgEffectParent.active = true;
        this.bgEffect = bgEffect.getComponent(cc.Animation);
        this.playBgEffect();
        const mvpEffect = cc.instantiate(options.mvpEffectPrefab);
        mvpEffect.parent = this.getChildByUrl(MvpEffectPath);
        mvpEffect.setPosition(0, 0);
        this.podiums.push(this.getChildByUrl(`${MvpPath}/youNode`), this.getChildByUrl(`${MvpPath}/teamNode`));
        const normalX = Math.min(...this.podiums.map(node => node.scaleX));
        const normalY = Math.min(...this.podiums.map(node => node.scaleY));
        this.podiumScale = {
            normalX,
            normalY,
            mvpX: normalX * MvpScale,
            mvpY: normalY * MvpScale,
        };
        [self, teammate].forEach((player, index): void => {
            const role = this.getChildByUrl(`${WinPath}/bg/role${index + 1}`);
            const appearance = bakingContestPlayerAppearance(player);
            role.getChildByName('name').getComponent(cc.Label).string = index === 0 ? '你' : appearance.name || '队友';
            const podium = this.podiums[index];
            this.podiumY.push(podium.y);
            podium.setScale(this.podiumScale.normalX, this.podiumScale.normalY);
            const scoreBg = podium.getChildByName('scoreBg');
            this.podiumBottom.push(scoreBg.y - scoreBg.height * scoreBg.anchorY * scoreBg.scaleY);
            podium.getChildByName('name').getComponent(cc.Label).string = index === 0 ? '你的贡献' : '队友贡献';
            podium.getChildByName('scoreBg').getChildByName('score').getComponent(cc.Label).string =
                player.score.toString();
            podium.getChildByName('mvp').active = false;
            const portraits = [role, podium].map(node =>
                node.getChildByName('mask').getChildByName('avatar').getComponent(cc.Sprite),
            );
            portraits.forEach(sprite => UIUtil.fitSpriteFrameCover(sprite, sprite.node.parent));
            void this.loadAvatar(portraits, appearance.avatar);
        });
        this.initializeRewards(options.medalRewardPrefab);
        const tip = this.getChildByUrl(`${WinPath}/clickTip`);
        tip.getComponent(cc.Label).string = '点击继续';
        tip.active = true;
        tip.opacity = 76;
        this.mvpTip = this.getChildByUrl(`${MvpPath}/clickTip`);
        this.mvpTip.getComponent(cc.Label).string = '点击继续';
        this.mvpTip.active = true;
        this.mvpTip.opacity = 76;
        this.enter(win);
        this.playAfter(1, (): void => {
            [1, 2].forEach((index): void => {
                this.pulse(this.getChildByUrl(`${WinPath}/bg/role${index}`));
            });
        });
        this.playAfter(WinTiming.victory, (): void => {
            this.stage = WinStage.Victory;
            tip.opacity = 255;
            UIBlankCloseGuard.protect(this.node, 0);
        });
        this.initialized = true;
        this.feedback(SoundID.reward);
        this.update();
    }

    private initializeRewards(prefab: cc.Prefab): void {
        const parent = this.getChildByUrl(`${MvpPath}/rewardNode`);
        const slots = [parent.getChildByName('win'), parent.getChildByName('mvp')];
        const result = this.options?.step.to.settlement;
        [result?.winHatGain ?? 0, result?.mvpHatGain ?? 0].forEach((count, index): void => {
            const node = cc.instantiate(prefab);
            node.name = index === 0 ? 'normalReward' : 'mvpReward';
            node.parent = slots[index];
            node.setPosition(0, 0);
            const ctrl =
                node.getComponent(UIBakingContestMedalRewardUICtrl) ||
                node.addComponent(UIBakingContestMedalRewardUICtrl);
            ctrl.setData({ count, isMvp: index === 1 });
            node.active = count > 0;
            slots[index].active = node.active;
            this.rewards.push(ctrl);
        });
        const activeSlots = slots.filter(slot => slot.active);
        parent.getChildByName('add').active = activeSlots.length > 1;
        if (activeSlots.length === 1) activeSlots[0].x = parent.getChildByName('bg').x;
        parent.active = false;
    }

    public update(dt = 0): void {
        if (!this.options || this.closing) return;
        if (!this.current()) {
            this.close();
            return;
        }
        const paused = !this.inputReady();
        if (this.mvpSound) this.updateMvpSound(paused ? MvpSoundSeconds : dt);
        if (paused !== this.paused) {
            this.paused = paused;
            [this.winEffect, this.bgEffect].forEach((effect): void => {
                if (!effect || !cc.isValid(effect, true) || !effect.node.active) return;
                if (paused) effect.pause();
                else effect.resume();
            });
            const manager = cc.director.getActionManager();
            this.actions.forEach(node => {
                if (!cc.isValid(node, true)) return;
                if (paused) manager.pauseTarget(node);
                else manager.resumeTarget(node);
            });
        }
        if (paused) return;
        const pending = this.pendingActions.splice(0);
        pending.forEach(action => {
            if (this.current()) action();
        });
        if (this.collectPending) {
            this.collectPending = false;
            this.playAfter(WinTiming.progressHold, (): void => {
                this.progressHoldFinished = true;
                this.finishProgress();
            });
            this.emitUI(UIEventName.BakingContest_winSignal, { token: this.options.step.token, kind: 'collect' });
        }
        if (this.stage === WinStage.Progress) this.finishProgress();
    }

    private current(): boolean {
        const options = this.options;
        if (options && (!options.model.canEnter() || options.model.hasNaturallyExpired)) return false;
        if (
            !options ||
            this.disposed ||
            !cc.isValid(options.owner, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(options.target, true) ||
            !cc.isValid(this, true) ||
            options.model.season !== options.step.to.season ||
            options.model.startTime !== options.step.to.startTime ||
            options.model.endTime !== options.step.to.endTime ||
            options.model.snapshot?.selfRoleId !== PlayerManager.getInstance().role_id ||
            DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData) !==
                options.model ||
            UIManager.Instance.GetUIView(UIName.UIBakingContest) !== options.owner
        )
            return false;
        if (this.stage === WinStage.Progress) return true;
        const target = options.model.presentationTarget;
        return (
            options.model.isPresentationCurrent(options.step.token) &&
            target?.settlement?.id === options.step.to.settlement?.id &&
            target?.settlement?.won === true &&
            target.settlement.mvpRoleId === options.step.to.settlement?.mvpRoleId &&
            target.settlement.hatGain === options.step.to.settlement?.hatGain &&
            options.step.to.players.every(player =>
                target.players.some(current => current.roleId === player.roleId && current.score === player.score),
            )
        );
    }

    private inputReady(): boolean {
        return UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestWin);
    }

    private advance(event?: cc.Event.EventTouch): void {
        if (!this.current() || this.paused || !this.inputReady()) return;
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        if (this.stage === WinStage.Victory) this.reveal();
        else if (this.stage === WinStage.Reward && !this.options?.model.busy) this.flyRewards();
    }

    private onBack(): void {
        this.advance();
    }

    private reveal(): void {
        this.stage = WinStage.Reveal;
        this.stopWinEffect();
        this.stopBgEffect();
        this.getChildByUrl(WinPath).active = false;
        const mvp = this.getChildByUrl(MvpPath);
        mvp.active = true;
        this.setMvpTitle('resultTitle');
        this.enter(mvp);
        this.playAfter(WinTiming.title, (): void => {
            this.setMvpTitle('mvpTitle');
            this.pulse(this.getChildByUrl(`${MvpTitlePath}/mvpTitle`));
        });
        this.playAfter(WinTiming.reveal, (): void => {
            this.setMvpTitle(this.selfMvp ? 'mvpYou' : 'mvpTeam');
            const index = this.selfMvp ? 0 : 1;
            const node = this.podiums[index];
            node.getChildByName('mvp').active = true;
            this.playBgEffect();
            const bottom = this.podiumBottom[index];
            const baseline = this.podiumY[index] + bottom * this.podiumScale.normalY;
            this.tween(node)
                .to(0.167, {
                    scaleX: this.podiumScale.mvpX * 1.1,
                    scaleY: this.podiumScale.mvpY * 1.1,
                    y: baseline - bottom * this.podiumScale.mvpY * 1.1,
                })
                .to(0.167, {
                    scaleX: this.podiumScale.mvpX,
                    scaleY: this.podiumScale.mvpY,
                    y: baseline - bottom * this.podiumScale.mvpY,
                })
                .call(
                    this.complete((): void => {
                        const effect = this.getChildByUrl(MvpEffectPath);
                        const avatar = node.getChildByName('bg');
                        effect.setPosition(
                            this.getChildByUrl(MvpPath).convertToNodeSpaceAR(
                                avatar.convertToWorldSpaceAR(cc.Vec2.ZERO),
                            ),
                        );
                        effect.active = true;
                    }),
                )
                .start();
            this.feedback(this.selfMvp ? SoundID.taskPer : SoundID.matchLuckyShort);
        });
        this.playAfter(WinTiming.reward, (): void => {
            const reward = this.getChildByUrl(`${MvpPath}/rewardNode`);
            reward.active = true;
            const scaleX = reward.scaleX;
            const scaleY = reward.scaleY;
            const progress = UIUtil.createNodeOpacityProgress(reward, 0, 255);
            UIUtil.setNodeOpacity(reward, 0);
            reward.setScale(scaleX * 0.85, scaleY * 0.85);
            this.tween(reward)
                .to(0.167, { opacity: 255, scaleX: scaleX * 1.05, scaleY: scaleY * 1.05 }, { progress })
                .to(0.167, { scaleX, scaleY })
                .call(
                    this.complete((): void => {
                        this.stage = WinStage.Reward;
                        if (this.mvpTip) {
                            this.mvpTip.active = true;
                            this.mvpTip.opacity = 255;
                        }
                        UIBlankCloseGuard.protect(this.node, 0);
                    }),
                )
                .start();
        });
    }

    private setMvpTitle(name: (typeof MvpTitles)[number]): void {
        MvpTitles.forEach(title => {
            this.getChildByUrl(`${MvpTitlePath}/${title}`).active = title === name;
        });
    }

    private flyRewards(): void {
        this.stage = WinStage.Fly;
        // 快速领取也在第一顶帽子到达前收声。
        if (this.mvpSound) this.mvpSound.remaining = Math.min(this.mvpSound.remaining, MvpFadeSeconds);
        this.stopBgEffect();
        if (this.mvpTip) this.mvpTip.active = false;
        // 透明遮罩继续拦截触摸，避免奖励飞行期间点击到下层界面。
        this.getChildByUrl('mask').opacity = 0;
        this.getChildByUrl(MvpTitlePath).active = false;
        this.getChildByUrl(MvpEffectPath).active = false;
        this.podiums.forEach(node => {
            node.active = false;
        });
        const active = this.rewards.filter(ctrl => ctrl.node.active);
        this.getChildByUrl(`${MvpPath}/rewardNode`).active = false;
        let remaining = active.length;
        const arrived = (): void => {
            remaining--;
            if (remaining > 0) return;
            this.stage = WinStage.Progress;
            this.collectPending = true;
        };
        active.forEach((ctrl, index): void => {
            if (index === 0) this.flyMedal(ctrl.node, arrived);
            else
                this.playAfter(WinTiming.medalStagger * index, (): void => {
                    this.flyMedal(ctrl.node, arrived);
                });
        });
        if (!active.length) {
            remaining = 1;
            arrived();
        }
    }

    private flyMedal(reward: cc.Node, arrived: () => void): void {
        const source = reward.getChildByName('icon');
        const icon = cc.instantiate(source);
        icon.name = 'medalFly';
        const start = this.node.convertToNodeSpaceAR(source.convertToWorldSpaceAR(cc.Vec2.ZERO));
        const axisX = this.node.convertToNodeSpaceAR(source.convertToWorldSpaceAR(cc.v2(1, 0)));
        const axisY = this.node.convertToNodeSpaceAR(source.convertToWorldSpaceAR(cc.v2(0, 1)));
        const scaleX = (axisX.x - start.x) * 0.5;
        const scaleY = (axisY.y - start.y) * 0.5;
        icon.parent = this.node;
        icon.setPosition(start);
        icon.setScale(scaleX, scaleY);
        const target = this.options?.target;
        if (!target) {
            icon.destroy();
            return;
        }
        const end = this.node.convertToNodeSpaceAR(target.convertToWorldSpaceAR(cc.Vec2.ZERO));
        const middle = cc.v2((start.x + end.x) / 2, (start.y + end.y) / 2 + this.node.width * 0.112);
        this.tween(icon)
            .to(0.165, { scaleX: scaleX * 1.5, scaleY: scaleY * 1.5 })
            .to(0.165, { scaleX, scaleY })
            .start();
        this.tween(icon)
            .then(cc.catmullRomTo(WinTiming.fly, [start, middle, end]).easing(cc.easeQuadraticActionInOut()))
            .call(
                this.complete((): void => {
                    icon.destroy();
                    this.feedback(SoundID.residentLandB);
                    arrived();
                }),
            )
            .start();
    }

    private onProgressFinished(data: { token: number }): void {
        if (data.token !== this.options?.step.token || this.stage !== WinStage.Progress) return;
        this.progressFinished = true;
        this.finishProgress();
    }

    private finishProgress(): void {
        if (this.progressFinished && this.progressHoldFinished && !this.paused && this.inputReady()) this.close();
    }

    private tween(node: cc.Node): cc.Tween<cc.Node> {
        this.actions.add(node);
        const tween = cc.tween(node);
        this.tweens.push(tween);
        return tween;
    }

    private complete(action: () => void): () => void {
        const version = this.generation;
        return (): void => {
            if (version !== this.generation || !this.current()) return;
            if (this.paused || !this.inputReady()) this.pendingActions.push(action);
            else action();
        };
    }

    private playAfter(seconds: number, action: () => void): void {
        this.tween(this.node).delay(seconds).call(this.complete(action)).start();
    }

    private enter(node: cc.Node): void {
        const scaleX = node.scaleX;
        const scaleY = node.scaleY;
        const progress = UIUtil.createNodeOpacityProgress(node, 0, 255);
        UIUtil.setNodeOpacity(node, 0);
        node.setScale(scaleX * 0.97, scaleY * 0.97);
        this.tween(node).to(WinTiming.enter, { opacity: 255, scaleX, scaleY }, { progress }).start();
    }

    private pulse(node: cc.Node): void {
        const scaleX = node.scaleX;
        const scaleY = node.scaleY;
        this.tween(node)
            .to(WinTiming.pulse / 2, { scaleX: scaleX * 1.1, scaleY: scaleY * 1.1 })
            .to(WinTiming.pulse / 2, { scaleX, scaleY })
            .start();
    }

    private async loadAvatar(portraits: readonly cc.Sprite[], url: string): Promise<void> {
        if (!url || SDKAdapter.getInstance().isWebGame()) return;
        const version = this.generation;
        try {
            const texture = await LoadRemoteManager.getInstance().loadImageAsync(util.processUrl(url));
            if (!texture || version !== this.generation || !this.current()) return;
            const valid = portraits.filter(sprite => cc.isValid(sprite, true) && cc.isValid(sprite.node, true));
            if (!valid.length) return;
            const frame = new cc.SpriteFrame(texture);
            this.frames.push(frame);
            valid.forEach(sprite => {
                sprite.spriteFrame = frame;
                UIUtil.fitSpriteFrameCover(sprite, sprite.node.parent);
            });
        } catch (error: unknown) {
            if (version === this.generation && this.current()) console.error('[BakingContestWin] 头像加载失败', error);
        }
    }

    private feedback(sound: string): void {
        const manager = SoundManager.Instance;
        const playback = manager?.PlaySound(sound);
        DataManager.getInstance()?.playVibrateShort(HapticStyle.Light);
        if (!playback || (sound !== SoundID.taskPer && sound !== SoundID.matchLuckyShort)) return;
        // 仅降低本次 MVP 的音量，其他活动复用同一音源。
        const version = this.generation;
        void playback.then((id: number): void => {
            if (id < 0) return;
            if (version !== this.generation || this.closing || this.paused || this.stage !== WinStage.Reveal || !this.current()) {
                manager.StopEffect(id);
                return;
            }
            const isSelf = sound === SoundID.taskPer;
            const volume = cc.audioEngine.getVolume(id) * (isSelf ? SelfMvpSoundGain : TeamMvpSoundGain);
            if (isSelf) this.mvpSound = { id, volume, remaining: MvpSoundSeconds };
            cc.audioEngine.setVolume(id, volume);
        }).catch((error: unknown): void => {
            if (version === this.generation && this.current()) console.error('[BakingContestWin] MVP 音效播放失败', error);
        });
    }

    private updateMvpSound(dt: number): void {
        const sound = this.mvpSound;
        if (!sound) return;
        sound.remaining -= dt;
        if (sound.remaining <= 0) {
            this.mvpSound = undefined;
            SoundManager.Instance?.StopEffect(sound.id);
        } else if (sound.remaining < MvpFadeSeconds) {
            cc.audioEngine.setVolume(sound.id, sound.volume * sound.remaining / MvpFadeSeconds);
        }
    }

    private close(): void {
        if (this.closing) return;
        this.closing = true;
        UIManager.Instance.DestroyUIView(UIName.UIBakingContestWin);
    }

    protected onEnable(): void {
        if (this.disabled && this.initialized) this.close();
    }

    protected onDisable(): void {
        this.disabled = true;
        this.cancel();
    }

    private cancel(): void {
        this.generation++;
        this.updateMvpSound(MvpSoundSeconds);
        this.stopWinEffect();
        this.stopBgEffect();
        this.bgEffect = undefined;
        this.getChildByUrl(MvpEffectPath).active = false;
        this.tweens.forEach(tween => tween.stop());
        this.tweens.length = 0;
        this.pendingActions.length = 0;
        this.actions.forEach(node => {
            if (cc.isValid(node, true)) cc.director.getActionManager().resumeTarget(node);
        });
        this.actions.clear();
    }

    private stopWinEffect(): void {
        const effect = this.winEffect;
        this.winEffect = undefined;
        if (!effect || !cc.isValid(effect, true)) return;
        effect.stop();
        effect.node.active = false;
    }

    private playBgEffect(): void {
        const effect = this.bgEffect;
        if (!effect || !cc.isValid(effect, true)) return;
        effect.stop();
        effect.node.active = true;
        const clip = ArtPath['FX_fgdsmvp'].clip;
        effect.play(clip);
        effect.setCurrentTime(0, clip);
        effect.sample(clip);
        if (this.paused || !this.inputReady()) effect.pause();
    }

    private stopBgEffect(): void {
        const effect = this.bgEffect;
        if (!effect || !cc.isValid(effect, true)) return;
        effect.stop();
        effect.node.active = false;
    }

    protected onDestroy(): void {
        this.disposed = true;
        this.cancel();
        this.frames.forEach(frame => frame.destroy());
        this.frames.length = 0;
        if (this.options) {
            const signal: BakingContestWinSignal = {
                token: this.options.step.token,
                kind: this.initialized ? 'closed' : 'failed',
            };
            this.emitUI(UIEventName.BakingContest_winSignal, signal);
        }
        this.options = undefined;
        this.rewards.length = 0;
        this.podiums.length = 0;
        this.podiumY.length = 0;
        this.podiumBottom.length = 0;
        super.onDestroy();
    }
}
