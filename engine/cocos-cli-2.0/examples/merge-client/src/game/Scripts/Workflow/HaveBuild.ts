import type { TBLineTask, TBBuilding } from '../Config/JsonTypes';

export type HaveBuildWorkflowPhase =
    | 'selectBuild'
    | 'placeBuild'
    | 'waitBuildResult'
    | 'upgradeSelectBuild'
    | 'upgradeClickUp'
    | 'upgradeConfirmUse'
    | 'upgradeWaitResult';

export interface HaveBuildWorkflowState {
    task: TBLineTask;
    buildId: number;
    build: TBBuilding;
    requiredLevel: number;
    gridX: number;
    gridY: number;
    gitemid: number;
    startLevel: number;
    phase: HaveBuildWorkflowPhase;
    upgradeViewInited: boolean;
}

export interface HaveBuildTarget {
    gridX: number;
    gridY: number;
    needsBuild: boolean;
}

export interface HaveBuildTargetSearchOptions {
    buildId: number;
    requiredLevel: number;
    positions: cc.Vec2[];
    isUnlocked: (gridX: number, gridY: number) => boolean;
    findBuildAtGrid: (gridX: number, gridY: number) => { id: number; level: number } | null;
    isValidGrid: (gridX: number, gridY: number) => boolean;
}

export default class HaveBuildWorkflow {
    private state: HaveBuildWorkflowState | null = null;

    public getState(): Readonly<HaveBuildWorkflowState> | null {
        return this.state;
    }

    public start(state: HaveBuildWorkflowState): void {
        this.state = state;
    }

    public clear(): void {
        this.state = null;
    }

    public transition(from: HaveBuildWorkflowPhase | HaveBuildWorkflowPhase[], to: HaveBuildWorkflowPhase): boolean {
        if (!this.state || (Array.isArray(from) ? from.indexOf(this.state.phase) < 0 : this.state.phase !== from)) {
            return false;
        }

        this.state.phase = to;
        return true;
    }

    public update(state: Partial<Omit<HaveBuildWorkflowState, 'phase'>>): void {
        if (!this.state) {
            return;
        }

        Object.assign(this.state, state);
    }

    public findTarget(options: HaveBuildTargetSearchOptions): HaveBuildTarget | null {
        for (const position of options.positions) {
            const { x: gridX, y: gridY } = position;
            if (!options.isUnlocked(gridX, gridY)) {
                continue;
            }

            const existingBuild = options.findBuildAtGrid(gridX, gridY);
            if (existingBuild) {
                if (existingBuild.id === options.buildId && existingBuild.level < options.requiredLevel) {
                    return { gridX, gridY, needsBuild: false };
                }
                continue;
            }

            if (options.isValidGrid(gridX, gridY)) {
                return { gridX, gridY, needsBuild: true };
            }
        }

        return null;
    }
}
