import type TreasureDriftDataModel from '../DataModel/TreasureDriftDataModel';
import { TreasureDriftPhase } from '../DataModel/TreasureDriftTypes';
import type { TreasureDriftGate, TreasureDriftPresentation } from '../DataModel/TreasureDriftTypes';

/** 由页面持有；只在真实动画完成/奖励面板关闭后推进，不修改积分或背包。 */
export default class TreasureDriftWork {
    private pending?: TreasureDriftPresentation;
    private running = false;
    private disposed = false;

    public constructor(private readonly model: TreasureDriftDataModel) {}

    public next(gate: TreasureDriftGate): TreasureDriftPresentation | undefined {
        if (this.disposed) {
            this.cancel();
            return undefined;
        }
        if (this.pending && !this.model.isPresentationCurrent(this.pending.token)) this.cancel();
        if (this.running || !gate.popupIdle) return undefined;
        if (!this.pending) {
            const totalScore = this.model.totalScore;
            const rewards = this.model.getPendingRewards(totalScore);
            if (totalScore <= this.model.displayed && rewards.length === 0) return undefined;
            const progress = this.model.progress;
            this.pending = Object.freeze({
                token: this.model.beginPresentation(),
                phase: totalScore > this.model.displayed ? TreasureDriftPhase.Progress : TreasureDriftPhase.Rewards,
                from: progress.getPosition(this.model.displayed),
                to: progress.getPosition(totalScore),
                rewards,
            });
        }
        this.running = true;
        return this.pending;
    }

    public complete(token: number, phase: TreasureDriftPhase): boolean {
        const pending = this.pending;
        if (
            !this.running ||
            !pending ||
            pending.token !== token ||
            pending.phase !== phase ||
            !this.model.isPresentationCurrent(token)
        )
            return false;
        this.running = false;
        if (phase === TreasureDriftPhase.Progress && pending.rewards.length > 0) {
            this.pending = Object.freeze({ ...pending, phase: TreasureDriftPhase.Rewards });
        } else {
            this.model.finishPresentation(token, pending.to.totalScore);
            this.pending = undefined;
        }
        return true;
    }

    public cancel(): void {
        if (this.pending) this.model.cancelPresentation(this.pending.token);
        this.pending = undefined;
        this.running = false;
    }

    public dispose(): void {
        this.cancel();
        this.disposed = true;
    }
}
