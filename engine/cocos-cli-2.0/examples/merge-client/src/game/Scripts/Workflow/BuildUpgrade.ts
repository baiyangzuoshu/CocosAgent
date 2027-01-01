import type { TBLineTask, TBBuilding } from '../Config/JsonTypes';
import type { BuildData } from '../Config/types';

export type BuildUpgradeWorkflowPhase =
    | 'upgradeSelectBuild'
    | 'upgradeClickUp'
    | 'upgradeConfirmUse'
    | 'upgradeWaitResult';

export interface BuildUpgradeWorkflowState {
    task: TBLineTask;
    build: TBBuilding;
    targetLevel: number;
    gitemid: number;
    startLevel: number;
    gridX: number;
    gridY: number;
    phase: BuildUpgradeWorkflowPhase;
    upgradeViewInited: boolean;
    originalMapScale: number | null;
    completion: BuildUpgradeCompletionState;
}

export interface BuildUpgradeCompletionState {
    pendingMainTaskCompleted: boolean;
    upgradeFxFinishedBeforeTaskCompleted: boolean;
    pendingNextUpgrade: BuildUpgradePendingNext | null;
}

export interface BuildUpgradePendingNext {
    task: TBLineTask;
    targetBuildData: BuildData;
    previousGitemid: number;
    originalMapScale: number | null;
}

export interface BuildUpgradeTargetOptions {
    task: TBLineTask;
    builds: BuildData[];
    positions: cc.Vec2[];
}

export default class BuildUpgradeWorkflow {
    private state: BuildUpgradeWorkflowState | null = null;

    public static parseTaskPositions(posText: string): cc.Vec2[] {
        if (!posText) {
            return [];
        }

        return posText
            .split(';')
            .map(position => {
                const parts = position.split(',');
                if (parts.length < 2) {
                    return null;
                }

                const x = Number(parts[0].trim());
                const y = Number(parts[1].trim());
                if (!Number.isFinite(x) || !Number.isFinite(y)) {
                    return null;
                }

                return cc.v2(Math.round(x), Math.round(y));
            })
            .filter((position): position is cc.Vec2 => !!position);
    }

    public getState(): Readonly<BuildUpgradeWorkflowState> | null {
        return this.state;
    }

    public start(state: BuildUpgradeWorkflowState): void {
        this.state = state;
    }

    public clear(): void {
        this.state = null;
    }

    public transition(
        from: BuildUpgradeWorkflowPhase | BuildUpgradeWorkflowPhase[],
        to: BuildUpgradeWorkflowPhase,
    ): boolean {
        if (!this.state || (Array.isArray(from) ? from.indexOf(this.state.phase) < 0 : this.state.phase !== from)) {
            return false;
        }

        this.state.phase = to;
        return true;
    }

    public update(state: Partial<Omit<BuildUpgradeWorkflowState, 'phase'>>): void {
        if (!this.state) {
            return;
        }

        Object.assign(this.state, state);
    }

    public updateCompletion(completion: Partial<BuildUpgradeCompletionState>): void {
        if (!this.state) {
            return;
        }

        Object.assign(this.state.completion, completion);
    }

    public resolveTarget(options: BuildUpgradeTargetOptions): BuildData | null {
        if (this.isTaskLocallyComplete(options)) {
            return null;
        }

        const targetLevel = options.task.value || 0;
        const targets = options.builds.filter(buildData => {
            return this.isTaskBuild(buildData, options) && (targetLevel <= 0 || buildData.level < targetLevel);
        });
        targets.sort(
            (a, b) =>
                this.getTaskPositionIndex(a, options) - this.getTaskPositionIndex(b, options) || a.gitemid - b.gitemid,
        );
        return targets[0] || null;
    }

    public isTaskLocallyComplete(options: BuildUpgradeTargetOptions): boolean {
        const targetLevel = options.task.value || 0;
        if (targetLevel <= 0) {
            return false;
        }

        const requiredCount = 1;
        const qualifiedCount = options.builds.filter(buildData => {
            return this.isTaskBuild(buildData, options) && buildData.level >= targetLevel;
        }).length;
        return qualifiedCount >= requiredCount;
    }

    private isTaskBuild(buildData: BuildData, options: BuildUpgradeTargetOptions): boolean {
        const buildIds = (options.task.Building || []).filter(id => id > 0);
        if (buildIds.length <= 0 || buildIds.indexOf(buildData.id) < 0) {
            return false;
        }

        if (options.positions.length <= 0) {
            return true;
        }
        return options.positions.some(position => position.x === buildData.x && position.y === buildData.y);
    }

    private getTaskPositionIndex(buildData: BuildData, options: BuildUpgradeTargetOptions): number {
        if (options.positions.length <= 0) {
            return 0;
        }

        const index = options.positions.findIndex(position => position.x === buildData.x && position.y === buildData.y);
        return index >= 0 ? index : Number.MAX_SAFE_INTEGER;
    }
}
