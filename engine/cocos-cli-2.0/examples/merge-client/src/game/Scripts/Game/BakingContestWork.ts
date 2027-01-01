import type BakingContestDataModel from '../DataModel/BakingContestDataModel';
import {
    BakingContestPresentationPhase,
    type BakingContestPresentation,
    type BakingContestPresentationGate,
} from '../DataModel/BakingContestTypes';

/** 页面持有的表现编排；真实积分、匹配、领奖仍由原 DataModel 入口处理。 */
export default class BakingContestWork {
    private pending?: BakingContestPresentation;
    private disposed = false;

    public constructor(private readonly model: BakingContestDataModel) {}

    public next(gate: BakingContestPresentationGate): BakingContestPresentation | undefined {
        if (this.disposed || this.model.hasNaturallyExpired || !gate.popupIdle) return undefined;
        if (this.pending && !this.model.isPresentationCurrent(this.pending.token)) this.pending = undefined;
        if (this.pending) return undefined;
        const to = this.model.presentationTarget;
        const from = this.model.displaySnapshot;
        if (!to || !from) return undefined;
        let phase: BakingContestPresentationPhase | undefined;
        if (
            to.players.some(player => player.score !== from.players.find(item => item.roleId === player.roleId)?.score)
        ) {
            phase = BakingContestPresentationPhase.Scores;
        } else if (!this.model.isResultDisplayed(to)) phase = BakingContestPresentationPhase.Result;
        else if (from.hats < to.hats) phase = BakingContestPresentationPhase.Hats;
        if (!phase) return undefined;
        this.pending = Object.freeze({ token: this.model.beginPresentation(), phase, from, to });
        return this.pending;
    }

    public complete(step: BakingContestPresentation): boolean {
        if (this.pending !== step || !this.model.finishPresentation(step)) return false;
        this.pending = undefined;
        return true;
    }

    public cancel(): void {
        if (this.pending) this.model.cancelPresentation(this.pending.token);
        this.pending = undefined;
    }

    public dispose(): void {
        this.cancel();
        this.disposed = true;
    }
}
