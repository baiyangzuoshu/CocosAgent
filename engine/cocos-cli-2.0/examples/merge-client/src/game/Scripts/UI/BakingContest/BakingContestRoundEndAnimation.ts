import type UIBakingContestBaguetteUICtrl from './UIBakingContestBaguetteUICtrl';
import UIUtil from '../Util/UIUtil';

interface RoundEndNodeState {
    readonly node: cc.Node;
    readonly active: boolean;
    readonly opacity: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly x: number;
    readonly y: number;
}

export interface BakingContestRoundEndView {
    readonly showLossBanner: boolean;
    readonly root: cc.Node;
    readonly banner: cc.Node;
    readonly panels: readonly cc.Node[];
    readonly opponents: readonly cc.Node[];
    readonly button: cc.Node;
    readonly baguettes: readonly UIBakingContestBaguetteUICtrl[];
    readonly isCurrent: () => boolean;
    readonly canPrepare: () => boolean;
    readonly reset: () => void;
    readonly finished: (prepared: boolean) => void;
    readonly interrupted: () => void;
    readonly lossShown?: () => void;
}

const RoundEndTiming = { hold: 0.5, enter: 0.25, bannerHold: 0.55, exit: 0.2, transition: 0.3 } as const;

/** 原主页面共用的回合退场及准备入场；仅失败时先显示横幅。 */
export default class BakingContestRoundEndAnimation {
    private readonly states = new Map<cc.Node, RoundEndNodeState>();
    private readonly opacities = new Map<cc.Node, number>();
    private readonly tweens: cc.Tween<cc.Node>[] = [];
    private stopped = false;
    private preparing = false;

    public constructor(private readonly view: BakingContestRoundEndView) {}

    public play(): void {
        if (!this.current()) return;
        [this.view.banner, this.view.button, ...this.view.panels, ...this.view.opponents].forEach(node => {
            this.remember(node);
        });
        this.view.baguettes.forEach(item => {
            this.remember(item.node);
            this.remember(item.getTransitionNode());
            this.rememberOpacities(item.node);
        });
        this.rememberOpacities(this.view.banner);
        if (!this.view.canPrepare()) {
            this.finish(false);
            return;
        }
        this.view.banner.active = false;
        if (!this.view.showLossBanner) {
            this.exitRound();
            return;
        }
        this.tween(this.view.root)
            .delay(RoundEndTiming.hold)
            .call((): void => {
                if (this.current()) this.showBanner();
            })
            .start();
    }

    public update(): void {
        if (this.current() && this.preparing && !this.view.canPrepare()) this.finish(false);
    }

    private finish(prepared: boolean): void {
        this.stop(!prepared);
        this.view.finished(prepared);
    }

    public stop(restore = true): void {
        if (this.stopped) return;
        this.stopped = true;
        this.tweens.forEach(tween => tween.stop());
        this.tweens.length = 0;
        if (restore)
            this.states.forEach(state => {
                if (!cc.isValid(state.node, true)) return;
                state.node.active = state.active;
                state.node.opacity = state.opacity;
                state.node.setScale(state.scaleX, state.scaleY);
                state.node.setPosition(state.x, state.y);
            });
        if (restore) this.restoreOpacities();
        const banner = this.states.get(this.view.banner);
        if (banner && cc.isValid(banner.node, true)) {
            banner.node.active = false;
            banner.node.opacity = banner.opacity;
            banner.node.setScale(banner.scaleX, banner.scaleY);
        }
        this.view.baguettes.forEach(item => {
            if (!cc.isValid(item, true) || !cc.isValid(item.node, true)) return;
            if (restore) item.setPreparing(false);
            item.setTransitioning(false);
        });
        this.states.clear();
        this.opacities.clear();
    }

    private rememberOpacities(node: cc.Node): void {
        this.opacities.set(node, node.opacity);
        node.children.forEach(child => {
            this.rememberOpacities(child);
        });
    }

    private restoreOpacities(): void {
        this.opacities.forEach((opacity, node): void => {
            if (cc.isValid(node, true)) node.opacity = opacity;
        });
    }

    private remember(node: cc.Node): RoundEndNodeState {
        const previous = this.states.get(node);
        if (previous) return previous;
        const state = {
            node,
            active: node.active,
            opacity: node.opacity,
            scaleX: node.scaleX,
            scaleY: node.scaleY,
            x: node.x,
            y: node.y,
        };
        this.states.set(node, state);
        return state;
    }

    private tween(node: cc.Node): cc.Tween<cc.Node> {
        const tween = cc.tween(node);
        this.tweens.push(tween);
        return tween;
    }

    private current(): boolean {
        if (this.stopped) return false;
        if (cc.isValid(this.view.root, true) && this.view.isCurrent()) return true;
        this.stop();
        this.view.interrupted();
        return false;
    }

    private showBanner(): void {
        const state = this.remember(this.view.banner);
        const node = state.node;
        node.active = true;
        this.view.lossShown?.();
        const fadeIn = UIUtil.createNodeOpacityProgress(node, 0, state.opacity);
        const fadeOut = UIUtil.createNodeOpacityProgress(node, state.opacity, 0);
        UIUtil.setNodeOpacity(node, 0);
        node.setScale(state.scaleX * 0.86, state.scaleY * 0.86);
        this.tween(node)
            .to(
                RoundEndTiming.enter / 2,
                { opacity: state.opacity, scaleX: state.scaleX * 1.04, scaleY: state.scaleY * 1.04 },
                { progress: fadeIn },
            )
            .to(RoundEndTiming.enter / 2, { scaleX: state.scaleX, scaleY: state.scaleY })
            .delay(RoundEndTiming.bannerHold)
            .to(RoundEndTiming.exit, { opacity: 0 }, { progress: fadeOut })
            .call((): void => {
                if (!this.current()) return;
                node.active = false;
                this.exitRound();
            })
            .start();
    }

    private exitRound(): void {
        this.view.button.active = false;
        const scaled = [...this.view.panels, ...this.view.opponents];
        let remaining = scaled.length + this.view.baguettes.length;
        const done = (): void => {
            if (!this.current() || --remaining > 0) return;
            this.enterPreparation();
        };
        scaled.forEach(node => {
            this.tween(node).to(RoundEndTiming.transition, { scaleX: 0, scaleY: 0 }).call(done).start();
        });
        this.view.baguettes.forEach(item => {
            item.setTransitioning(true);
            this.tween(item.node)
                .to(
                    RoundEndTiming.transition,
                    { opacity: 0 },
                    {
                        progress: (...values: [number, number, number, number]): number => {
                            const [start, end, , ratio] = values;
                            const opacity = start + (end - start) * ratio;
                            if (!this.stopped && cc.isValid(item.node, true)) UIUtil.setNodeOpacity(item.node, opacity);
                            return opacity;
                        },
                    },
                )
                .call(done)
                .start();
        });
    }

    private enterPreparation(): void {
        if (!this.current()) return;
        if (!this.view.canPrepare()) {
            this.finish(false);
            return;
        }
        this.preparing = true;
        this.view.reset();
        if (!this.current()) return;
        const scaled = [...this.view.opponents, this.view.button];
        let remaining = scaled.length + this.view.baguettes.length;
        const done = (): void => {
            if (!this.current() || --remaining > 0) return;
            this.finish(this.view.canPrepare());
        };
        scaled.forEach(node => {
            const state = this.remember(node);
            node.active = true;
            node.setScale(0, 0);
            this.tween(node)
                .to(RoundEndTiming.transition, { scaleX: state.scaleX, scaleY: state.scaleY })
                .call(done)
                .start();
        });
        this.view.baguettes.forEach(item => {
            const node = item.getTransitionNode();
            const state = this.remember(node);
            node.setScale(0, 0);
            this.tween(node)
                .to(RoundEndTiming.transition, { scaleX: state.scaleX, scaleY: state.scaleY })
                .call(done)
                .start();
        });
        this.restoreOpacities();
    }
}
