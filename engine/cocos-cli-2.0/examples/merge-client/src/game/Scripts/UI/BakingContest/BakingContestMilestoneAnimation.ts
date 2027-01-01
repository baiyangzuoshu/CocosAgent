import type UIBakingContestRewardNodeUICtrl from './UIBakingContestRewardNodeUICtrl';

interface MilestoneView {
    readonly reward: UIBakingContestRewardNodeUICtrl;
    readonly prefab?: cc.Prefab;
    readonly isCurrent: () => boolean;
    readonly finished: () => void;
    readonly interrupted: () => void;
    readonly effectStarted?: () => void;
}

const MilestoneTiming = { shake: 0.05, shrink: 0.12, received: 0.06, effectFallback: 0.8 } as const;

/** 对齐对对碰的档位抖动、爆闪及领取回弹；仅由所属页面的帽子进度触发。 */
export default class BakingContestMilestoneAnimation {
    private readonly tweens: cc.Tween<cc.Node>[] = [];
    private readonly icon: cc.Node;
    private readonly received: cc.Node;
    private readonly base: { x: number; scaleX: number; scaleY: number; receivedX: number; receivedY: number };
    private effect?: cc.Node;
    private effectAnimation?: cc.Animation;
    private effectFallback?: cc.Tween<cc.Node>;
    private effectEnd?: () => void;
    private stopped = false;

    public constructor(private readonly view: MilestoneView) {
        const icon = view.reward.getIconNode();
        this.icon = icon.active && icon.activeInHierarchy !== false ? icon : view.reward.node;
        this.received = view.reward.getReceivedNode();
        this.base = {
            x: this.icon.x,
            scaleX: this.icon.scaleX,
            scaleY: this.icon.scaleY,
            receivedX: this.received.scaleX,
            receivedY: this.received.scaleY,
        };
    }

    public play(): void {
        if (!this.current()) return;
        this.view.reward.setReaching(true);
        const tween = this.tween(this.icon);
        for (let index = 0; index < 5; index++) {
            [2, 0, -2, 0].forEach(offset => {
                tween.to(MilestoneTiming.shake, { x: this.base.x + offset });
            });
        }
        tween
            .call((): void => {
                if (this.current()) this.burst();
            })
            .start();
    }

    public stop(): void {
        if (this.stopped) return;
        this.stopped = true;
        this.tweens.forEach(tween => tween.stop());
        this.tweens.length = 0;
        this.clearEffect();
        if (cc.isValid(this.icon, true)) {
            this.icon.x = this.base.x;
            this.icon.setScale(this.base.scaleX, this.base.scaleY);
        }
        if (cc.isValid(this.received, true)) this.received.setScale(this.base.receivedX, this.base.receivedY);
        if (cc.isValid(this.view.reward, true)) this.view.reward.setReaching(false);
    }

    private tween(node: cc.Node): cc.Tween<cc.Node> {
        const tween = cc.tween(node);
        this.tweens.push(tween);
        return tween;
    }

    private current(): boolean {
        if (this.stopped) return false;
        if (
            cc.isValid(this.view.reward, true) &&
            cc.isValid(this.view.reward.node, true) &&
            cc.isValid(this.icon, true) &&
            cc.isValid(this.received, true) &&
            this.view.isCurrent()
        )
            return true;
        this.stop();
        this.view.interrupted();
        return false;
    }

    private burst(): void {
        let remaining = 2;
        const done = (): void => {
            if (this.current() && --remaining === 0) this.rebound();
        };
        this.tween(this.icon)
            .to(
                MilestoneTiming.shrink,
                { scaleX: this.base.scaleX * 0.9, scaleY: this.base.scaleY * 0.9 },
                { easing: 'backOut' },
            )
            .to(MilestoneTiming.shrink, { scaleX: this.base.scaleX, scaleY: this.base.scaleY }, { easing: 'backOut' })
            .call(done)
            .start();
        if (!this.view.prefab) {
            done();
            return;
        }
        const effect = cc.instantiate(this.view.prefab);
        effect.parent = this.view.reward.node;
        effect.setPosition(this.view.reward.node.convertToNodeSpaceAR(this.icon.convertToWorldSpaceAR(cc.Vec2.ZERO)));
        effect.zIndex = cc.macro.MAX_ZINDEX;
        this.effect = effect;
        effect.getComponentsInChildren(cc.ParticleSystem).forEach(particle => {
            particle.stopSystem();
            particle.resetSystem();
        });
        this.effectEnd = (): void => {
            if (!this.current() || !this.effect) return;
            this.clearEffect();
            done();
        };
        const animation = effect.getComponent(cc.Animation);
        this.effectAnimation = animation;
        animation?.stop();
        animation?.once('finished', this.effectEnd, this);
        const state = animation?.getAnimationState('hebing') ? animation.play('hebing') : animation?.play();
        if (state) this.view.effectStarted?.();
        this.effectFallback = this.tween(this.view.reward.node)
            .delay(state && state.duration > 0 ? state.duration + 0.05 : MilestoneTiming.effectFallback)
            .call(this.effectEnd)
            .start();
    }

    private clearEffect(): void {
        this.effectFallback?.stop();
        this.effectFallback = undefined;
        if (this.effectAnimation && cc.isValid(this.effectAnimation, true)) {
            if (this.effectEnd) this.effectAnimation.off('finished', this.effectEnd, this);
            this.effectAnimation.stop();
        }
        this.effectAnimation = undefined;
        this.effectEnd = undefined;
        if (this.effect && cc.isValid(this.effect, true)) this.effect.destroy();
        this.effect = undefined;
    }

    private rebound(): void {
        this.view.reward.setReaching(false);
        this.tween(this.icon)
            .to(
                MilestoneTiming.shrink,
                { scaleX: this.base.scaleX * 1.1, scaleY: this.base.scaleY * 1.1 },
                { easing: 'backOut' },
            )
            .call((): void => {
                if (!this.current()) return;
                if (!this.received.active) {
                    this.finish();
                    return;
                }
                const tween = this.tween(this.received);
                [0.9, 1.1, 0.9, 1.1, 1].forEach(scale => {
                    tween.to(
                        MilestoneTiming.received,
                        { scaleX: this.base.receivedX * scale, scaleY: this.base.receivedY * scale },
                        { easing: 'quadOut' },
                    );
                });
                tween
                    .call((): void => {
                        if (this.current()) this.finish();
                    })
                    .start();
            })
            .start();
    }

    private finish(): void {
        this.stop();
        this.view.finished();
    }
}
