export type AreaUnlockWorkflowPhase = 'preparing' | 'waitingAreaLock' | 'waitingResult' | 'completed' | 'failed';

export interface AreaUnlockWorkflowState {
    targetArea: number;
    phase: AreaUnlockWorkflowPhase;
}

export interface AreaUnlockPrepareOptions {
    targetArea: number;
    onComplete: () => void;
    onFailed: () => void;
}

export interface AreaUnlockRequestData {
    curArea: number;
    targetArea: number;
}

export interface AreaUnlockWorkflowPort {
    canStart(targetArea: number): boolean;
    getCurrentArea(): number;
    prepare(options: AreaUnlockPrepareOptions): void;
    cancel(phase: AreaUnlockWorkflowPhase): void;
    requestUnlock(targetArea: number): boolean;
}

export interface AreaUnlockWorkflowObserver {
    onStateChanged(state: AreaUnlockWorkflowState): void;
}

export default class AreaUnlockWorkflow {
    private state: AreaUnlockWorkflowState | null = null;
    private runVersion = 0;

    public constructor(
        private readonly port: AreaUnlockWorkflowPort,
        private readonly observer: AreaUnlockWorkflowObserver,
    ) {}

    public isActive(): boolean {
        return !!this.state;
    }

    public getTargetArea(): number | null {
        return this.state ? this.state.targetArea : null;
    }

    public isWaitingAreaLock(): boolean {
        return !!this.state && this.state.phase === 'waitingAreaLock';
    }

    public isWaitingResult(): boolean {
        return !!this.state && this.state.phase === 'waitingResult';
    }

    public start(targetArea: number): boolean {
        this.clear();
        if (!this.port.canStart(targetArea)) {
            return false;
        }

        const runVersion = ++this.runVersion;
        this.state = {
            targetArea,
            phase: 'preparing',
        };
        this.notifyStateChanged();
        this.port.prepare({
            targetArea,
            onComplete: () => this.onPrepareCompleted(runVersion),
            onFailed: () => this.onPrepareFailed(runVersion),
        });
        return true;
    }

    public clear(): void {
        this.runVersion += 1;
        if (!this.state) {
            return;
        }

        this.port.cancel(this.state.phase);
        this.state = null;
    }

    public onUnlockClick(): boolean {
        if (!this.state) {
            return false;
        }

        if (this.state.phase !== 'waitingAreaLock') {
            return true;
        }

        const requested = this.port.requestUnlock(this.state.targetArea);
        if (!requested && this.state?.phase === 'waitingAreaLock') {
            this.transitionTo('failed');
        }
        return requested;
    }

    public onAreaLockRequested(data: AreaUnlockRequestData | null): boolean {
        if (!data || !this.state) {
            return false;
        }

        if (data.targetArea !== this.state.targetArea || this.state.phase !== 'waitingAreaLock') {
            return false;
        }

        this.transitionTo('waitingResult');
        return true;
    }

    public onBuyFailed(): void {
        if (!this.state || this.state.phase !== 'waitingResult') {
            return;
        }

        this.transitionTo('waitingAreaLock');
    }

    public onMainRefreshUI(): void {
        if (!this.state || this.port.getCurrentArea() < this.state.targetArea) {
            return;
        }

        this.transitionTo('completed');
    }

    private onPrepareCompleted(runVersion: number): void {
        if (!this.isCurrentRun(runVersion) || !this.state) {
            return;
        }

        if (this.port.getCurrentArea() >= this.state.targetArea) {
            this.transitionTo('completed');
            return;
        }

        this.transitionTo('waitingAreaLock');
    }

    private onPrepareFailed(runVersion: number): void {
        if (!this.isCurrentRun(runVersion)) {
            return;
        }

        this.transitionTo('failed');
    }

    private isCurrentRun(runVersion: number): boolean {
        return !!this.state && this.runVersion === runVersion;
    }

    private transitionTo(phase: AreaUnlockWorkflowPhase): void {
        if (!this.state) {
            return;
        }

        this.state = {
            targetArea: this.state.targetArea,
            phase,
        };
        this.notifyStateChanged();
    }

    private notifyStateChanged(): void {
        if (!this.state) {
            return;
        }

        this.observer.onStateChanged({
            targetArea: this.state.targetArea,
            phase: this.state.phase,
        });
    }
}
