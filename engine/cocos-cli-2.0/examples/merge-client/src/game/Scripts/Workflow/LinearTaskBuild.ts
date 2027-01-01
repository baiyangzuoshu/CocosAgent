import { MainTaskType } from '../Config/Constant';
import type { TBLineTask } from '../Config/JsonTypes';
import type { BuildData, LinkTaskData } from '../Config/types';

export type LinearTaskBuildPhase = 'preparingPlacement' | 'waitingConfirm' | 'waitingBuild' | 'waitingBuildFx';

export interface LinearTaskBuildTarget {
    buildID: number;
    gridX: number;
    gridY: number;
}

export interface LinearTaskBuildPrepareCallbacks {
    onReady: () => void;
}

export interface LinearTaskBuildWorkflowPort {
    resolveTarget(task: TBLineTask): LinearTaskBuildTarget | null;
    preparePlacement(target: LinearTaskBuildTarget, callbacks: LinearTaskBuildPrepareCallbacks): boolean;
    cancelPlacement(): void;
    showBuildCompletionMask(): void;
    waitForBuildFx(gitemid: number, onComplete: () => void): void;
    onPlacementReady(taskID: number): boolean;
    onBuildFlowCompleted(taskID: number, taskCompleted: boolean): void;
}

interface LinearTaskBuildState {
    taskID: number;
    target: LinearTaskBuildTarget;
    phase: LinearTaskBuildPhase;
    gitemid: number;
    taskCompleted: boolean;
}

export default class LinearTaskBuildWorkflow {
    private state: LinearTaskBuildState | null = null;
    private runVersion = 0;

    public constructor(private readonly port: LinearTaskBuildWorkflowPort) {}

    public isActive(): boolean {
        return !!this.state;
    }

    public isPreparingPlacement(): boolean {
        return !!this.state && this.state.phase === 'preparingPlacement';
    }

    public isWaitingBuildFx(): boolean {
        return !!this.state && this.state.phase === 'waitingBuildFx';
    }

    public start(task: TBLineTask): boolean {
        this.clear();
        if (!task || task.cate !== MainTaskType.BuyBuild || task.id <= 0) {
            return false;
        }

        const target = this.port.resolveTarget(task);
        if (!target) {
            return false;
        }

        const runVersion = ++this.runVersion;
        this.state = {
            taskID: task.id,
            target,
            phase: 'preparingPlacement',
            gitemid: 0,
            taskCompleted: false,
        };

        const started = this.port.preparePlacement(target, {
            onReady: () => this.onPlacementReady(runVersion),
        });
        if (!started) {
            this.onPreparationFailed(runVersion);
        }
        return started;
    }

    public clear(): void {
        this.runVersion += 1;
        if (!this.state) {
            return;
        }

        if (this.state.phase === 'waitingBuild' || this.state.phase === 'waitingBuildFx') {
            console.warn('[LinearTaskBuild] cleared while waiting for build', {
                ...this.state,
                clearStack: new Error('Linear task build cleared').stack,
            });
        }
        this.state = null;
        this.port.cancelPlacement();
    }

    public onConfirmClicked(): boolean {
        if (!this.state || this.state.phase !== 'waitingConfirm') {
            return false;
        }

        this.state.phase = 'waitingBuild';
        return true;
    }

    public onBuildAdded(data: BuildData | null): boolean {
        const state = this.state;
        if (
            !data ||
            !state ||
            (state.phase !== 'waitingBuild' && state.phase !== 'waitingConfirm') ||
            data.id !== state.target.buildID ||
            data.x !== state.target.gridX ||
            data.y !== state.target.gridY
        ) {
            if (state && (state.phase === 'waitingBuild' || state.phase === 'waitingConfirm')) {
                console.warn('[LinearTaskBuild] added building does not match target', {
                    taskID: state.taskID,
                    phase: state.phase,
                    target: state.target,
                    building: data ? { id: data.id, x: data.x, y: data.y, gitemid: data.gitemid } : null,
                });
            }
            return false;
        }

        state.gitemid = data.gitemid;
        state.phase = 'waitingBuildFx';
        this.port.showBuildCompletionMask();
        const runVersion = this.runVersion;
        const gitemid = data.gitemid;
        this.port.waitForBuildFx(gitemid, () => this.onBuildFxFinished(runVersion, gitemid));
        return true;
    }

    public onBuildFailed(): void {
        if (!this.state || this.state.phase !== 'waitingBuild') {
            return;
        }

        this.state.phase = 'waitingConfirm';
        this.state.gitemid = 0;
    }

    public onMainTaskCompleted(taskData?: LinkTaskData): boolean {
        if (!this.state || !taskData || taskData.task_id !== this.state.taskID) {
            return false;
        }

        this.state.taskCompleted = true;
        return true;
    }

    private onPlacementReady(runVersion: number): void {
        if (!this.isCurrentRun(runVersion) || !this.state || this.state.phase !== 'preparingPlacement') {
            return;
        }

        this.state.phase = 'waitingConfirm';
        if (!this.port.onPlacementReady(this.state.taskID)) {
            this.onPreparationFailed(runVersion);
        }
    }

    private onPreparationFailed(runVersion: number): void {
        if (!this.isCurrentRun(runVersion)) {
            return;
        }

        this.state = null;
        this.port.cancelPlacement();
    }

    private onBuildFxFinished(runVersion: number, gitemid: number): boolean {
        const state = this.state;
        if (!this.isCurrentRun(runVersion) || !state || state.phase !== 'waitingBuildFx' || state.gitemid !== gitemid) {
            return false;
        }

        this.state = null;
        this.runVersion += 1;
        this.port.onBuildFlowCompleted(state.taskID, state.taskCompleted);
        return true;
    }

    private isCurrentRun(runVersion: number): boolean {
        return !!this.state && this.runVersion === runVersion;
    }
}
