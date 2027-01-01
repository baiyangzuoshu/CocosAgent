import { getBakingContestCakeStage, getBakingContestTeams } from '../../DataModel/BakingContestState';
import type { BakingContestPlayer, BakingContestPresentation } from '../../DataModel/BakingContestTypes';

interface ScoreFrame {
    readonly players: readonly BakingContestPlayer[];
    readonly teams: readonly [number, number];
}

export interface BakingContestScoreView {
    readonly root: cc.Node;
    readonly players: readonly BakingContestPlayer[];
    readonly sources: readonly cc.Node[];
    readonly targets: readonly cc.Node[];
    readonly isCurrent: () => boolean;
    readonly render: (frame: ScoreFrame) => void;
    readonly arrived: () => void;
    readonly finished: () => void;
    readonly interrupted: () => void;
}

interface ScoreFeedback {
    readonly node: cc.Node;
    readonly scaleX: number;
    readonly scaleY: number;
    active: boolean;
    version: number;
    pulse?: { stop(): void };
    flash?: { stop(): void };
    ghost?: cc.Node;
}

const ScoreAnimation = {
    pointsPerIcon: 10,
    flySeconds: 0.334,
    scaleSeconds: 0.167,
    minimumSeconds: 0.5,
    layerSeconds: 0.2,
    flashSeconds: 0.22,
} as const;

// 法棍固定五段，播放节奏由客户端表现配置决定，不再依赖服务器cake_type。
const BaguetteGrowthSeconds: readonly number[] = [0.567, 1.333, 1.6, 0.867, 1.5];
const FlightOffsets = [
    { x: -30, y: 0 },
    { x: 0, y: 70 },
    { x: 0, y: 70 },
    { x: 30, y: 0 },
] as const;

/** 页面拥有的积分表现；所有目标固定捕获，完成以真实 Tween 回调为准。 */
export default class BakingContestScoreAnimation {
    public readonly duration: number;
    private readonly clock = { time: 0 };
    private readonly tweens: { stop(): void }[] = [];
    private readonly nodes = new Set<cc.Node>();
    private readonly feedback: ScoreFeedback[];
    private readonly teamSeconds: readonly [number, number];
    private readonly fromTeams: readonly [number, number];
    private readonly toTeams: readonly [number, number];
    private layer?: cc.Node;
    private pendingFlights = 0;
    private clockDone = false;
    private stopped = false;

    public constructor(
        private readonly view: BakingContestScoreView,
        private readonly step: BakingContestPresentation,
    ) {
        this.fromTeams = getBakingContestTeams(step.from);
        this.toTeams = getBakingContestTeams(step.to);
        this.teamSeconds = [this.growthSeconds(0), this.growthSeconds(1)];
        this.duration = Math.max(...this.teamSeconds) + ScoreAnimation.flySeconds;
        this.feedback = view.targets.map(node => ({
            node,
            scaleX: node.scaleX,
            scaleY: node.scaleY,
            active: false,
            version: 0,
        }));
    }

    public get remainingSeconds(): number {
        return this.stopped ? 0 : Math.max(0, this.duration - this.clock.time);
    }

    public play(): void {
        if (!this.current()) return;
        this.layer = new cc.Node('scoreFlyLayer');
        this.layer.parent = this.view.root;
        this.layer.zIndex = cc.macro.MAX_ZINDEX;
        this.view.players.forEach((player, index): void => {
            const from = this.step.from.players.find(item => item.roleId === player.roleId)?.score ?? 0;
            const count = Math.max(0, Math.floor((player.score - from) / ScoreAnimation.pointsPerIcon));
            this.pendingFlights += count;
            for (let item = 0; item < count; item++) {
                const launch = cc
                    .tween({})
                    .delay((item * this.teamSeconds[index < 2 ? 0 : 1]) / count)
                    .call((): void => {
                        if (this.current()) this.fly(index);
                    })
                    .start();
                this.tweens.push(launch);
            }
        });
        this.tweens.push(
            cc
                .tween(this.clock)
                .to(this.duration, { time: this.duration })
                .call((): void => {
                    if (!this.current()) return;
                    this.update();
                    this.clockDone = true;
                    this.tryFinish();
                })
                .start(),
        );
        this.update();
    }

    public update(): void {
        if (!this.current()) return;
        const players = this.view.players.map((player, index): BakingContestPlayer => {
            const from = this.step.from.players.find(item => item.roleId === player.roleId)?.score ?? 0;
            const progress = Math.min(1, this.clock.time / this.teamSeconds[index < 2 ? 0 : 1]);
            return { ...player, score: Math.floor(from + (player.score - from) * progress + 0.1) };
        });
        const teams = this.fromTeams.map((from, index): number => {
            const progress = Math.max(
                0,
                Math.min(1, (this.clock.time - ScoreAnimation.flySeconds) / this.teamSeconds[index]),
            );
            return Math.floor(from + (this.toTeams[index] - from) * progress);
        });
        this.view.render({ players, teams: [teams[0], teams[1]] });
    }

    public stop(restore = true): void {
        if (this.stopped) return;
        this.stopped = true;
        this.tweens.forEach(tween => {
            tween.stop();
        });
        this.tweens.length = 0;
        this.feedback.forEach(state => {
            if (restore && cc.isValid(state.node, true)) state.node.setScale(state.scaleX, state.scaleY);
        });
        this.nodes.forEach(node => {
            if (cc.isValid(node, true)) node.destroy();
        });
        this.nodes.clear();
        if (this.layer && cc.isValid(this.layer, true)) this.layer.destroy();
        this.layer = undefined;
    }

    private current(): boolean {
        if (this.stopped) return false;
        if (cc.isValid(this.view.root, true) && this.view.isCurrent()) return true;
        this.stop();
        this.view.interrupted();
        return false;
    }

    private growthSeconds(team: number): number {
        const snapshot = this.step.to;
        const from = getBakingContestCakeStage(this.fromTeams[team], snapshot.targetScore);
        const to = getBakingContestCakeStage(this.toTeams[team], snapshot.targetScore);
        return Math.max(
            ScoreAnimation.minimumSeconds,
            to > from ? (to - from - 1) * ScoreAnimation.layerSeconds + BaguetteGrowthSeconds[to - 1] : 0,
        );
    }

    private fly(index: number): void {
        const layer = this.layer;
        if (!layer) return;
        const state = this.feedback[index < 2 ? 0 : 1];
        const start = layer.convertToNodeSpaceAR(this.view.sources[index].convertToWorldSpaceAR(cc.Vec2.ZERO));
        const end = layer.convertToNodeSpaceAR(state.node.convertToWorldSpaceAR(cc.Vec2.ZERO));
        const offset = FlightOffsets[index];
        const middle = cc.v2((start.x + end.x) / 2 + offset.x, (start.y + end.y) / 2 + offset.y);
        const icon = cc.instantiate(state.node);
        icon.name = 'scoreFly';
        icon.parent = layer;
        icon.setPosition(start);
        icon.setScale(state.scaleX * 0.5, state.scaleY * 0.5);
        this.nodes.add(icon);
        this.tweens.push(
            cc
                .tween(icon)
                .to(ScoreAnimation.scaleSeconds, { scaleX: state.scaleX * 0.75, scaleY: state.scaleY * 0.75 })
                .start(),
        );
        this.tweens.push(
            cc
                .tween(icon)
                .then(
                    cc
                        .catmullRomTo(ScoreAnimation.flySeconds, [start, middle, end])
                        .easing(cc.easeQuadraticActionInOut()),
                )
                .call((): void => {
                    if (!this.current()) return;
                    this.nodes.delete(icon);
                    icon.destroy();
                    this.pendingFlights--;
                    this.view.arrived();
                    this.pulse(state);
                    this.tryFinish();
                })
                .start(),
        );
    }

    private pulse(state: ScoreFeedback): void {
        const layer = this.layer;
        if (!layer) return;
        state.pulse?.stop();
        state.flash?.stop();
        if (state.ghost && cc.isValid(state.ghost, true)) {
            this.nodes.delete(state.ghost);
            state.ghost.destroy();
        }
        state.active = true;
        const version = ++state.version;
        state.pulse = cc
            .tween(state.node)
            .to(0.08, { scaleX: state.scaleX * 0.8, scaleY: state.scaleY * 0.8 })
            .to(0.08, { scaleX: state.scaleX, scaleY: state.scaleY })
            .start();
        const ghost = cc.instantiate(state.node);
        ghost.name = 'scoreArrive';
        ghost.parent = layer;
        ghost.setPosition(layer.convertToNodeSpaceAR(state.node.convertToWorldSpaceAR(cc.Vec2.ZERO)));
        ghost.setScale(state.scaleX, state.scaleY);
        ghost.opacity = 160;
        state.ghost = ghost;
        this.nodes.add(ghost);
        state.flash = cc
            .tween(ghost)
            .to(ScoreAnimation.flashSeconds, { scaleX: state.scaleX * 1.35, scaleY: state.scaleY * 1.35, opacity: 0 })
            .call((): void => {
                if (!this.current() || version !== state.version) return;
                this.nodes.delete(ghost);
                ghost.destroy();
                state.ghost = undefined;
                state.active = false;
                this.tryFinish();
            })
            .start();
        this.tweens.push(state.pulse, state.flash);
    }

    private tryFinish(): void {
        if (!this.clockDone || this.pendingFlights || this.feedback.some(state => state.active) || !this.current())
            return;
        this.stop();
        this.view.finished();
    }
}
