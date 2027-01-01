type BoardCreateState = {
    tasks: Array<(() => Promise<void>) | undefined>;
    index: number;
    running: boolean;
    canContinue: () => boolean;
    resolve: (completed: boolean) => void;
};

export default class GameBoardCreateQueue extends cc.Component {
    private state?: BoardCreateState;
    private readonly frameBudgetMs = 4;

    public run(tasks: Array<() => Promise<void>>, canContinue: () => boolean): Promise<boolean> {
        this.cancel();
        return new Promise(resolve => {
            this.state = { tasks, index: 0, running: false, canContinue, resolve };
        });
    }

    public cancel() {
        if (!this.state) return;
        const state = this.state;
        this.state = undefined;
        state.tasks.length = 0;
        state.resolve(false);
    }

    protected lateUpdate() {
        if (this.state && !this.state.running) {
            void this.runBatch(this.state);
        }
    }

    private async runBatch(state: BoardCreateState) {
        state.running = true;
        const startedAt = Date.now();
        try {
            while (this.state === state && cc.isValid(this.node, true) && state.canContinue()) {
                if (state.index >= state.tasks.length) {
                    this.state = undefined;
                    state.tasks.length = 0;
                    state.resolve(true);
                    return;
                }
                const task = state.tasks[state.index];
                state.tasks[state.index++] = undefined;
                if (task) await task();
                if (Date.now() - startedAt >= this.frameBudgetMs) {
                    state.running = false;
                    return;
                }
            }
            if (this.state === state) this.cancel();
        } catch (error) {
            if (this.state === state) this.cancel();
            cc.error('GameBoardCreateQueue: board cell creation failed', error);
        }
    }

    protected onDisable() {
        this.cancel();
    }

    protected onDestroy() {
        this.cancel();
    }
}
