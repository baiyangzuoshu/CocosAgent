import { TaskMain } from '../Config/Constant';

export interface QueueTask {
    type: 'buy' | 'upgrade';
    onStartAnimation?: () => void;
    onAnimationDone: () => void;
    match?: (data?: unknown) => boolean;
    timeout?: number;
}

export default class MainTaskEventQueue extends cc.Component {
    private queue: QueueTask[] = [];
    private processing = false;
    private timeoutHandle: ReturnType<typeof setTimeout> | undefined;

    public enqueue(task: QueueTask): void {
        this.queue.push(task);
        if (!this.processing) {
            this.processNext();
        }
    }

    public notifyAnimationDone(type?: QueueTask['type'], data?: unknown): void {
        if (!this.processing) {
            return;
        }

        const task = this.queue[0];
        if (!task) {
            return;
        }

        if (type && task.type !== type) {
            return;
        }

        if (task.match && !task.match(data)) {
            return;
        }

        this.finishCurrentTask(task);
    }

    public clear(): void {
        this.clearTimeout();
        this.queue.length = 0;
        this.processing = false;
    }

    protected onDestroy(): void {
        this.clear();
    }

    private processNext(): void {
        if (this.processing) {
            return;
        }

        const task = this.queue[0];
        if (!task) {
            this.processing = false;
            return;
        }

        this.processing = true;
        if (task.onStartAnimation) {
            task.onStartAnimation();
        }

        const ms = task.timeout ?? TaskMain.AnimationTimeout;
        this.timeoutHandle = setTimeout(() => {
            if (!this.processing) {
                return;
            }

            console.warn('[MainTaskEventQueue] animation event timed out', { type: task.type, timeoutMs: ms });
            this.finishCurrentTask(task);
        }, ms);
    }

    private finishCurrentTask(task: QueueTask): void {
        this.clearTimeout();
        if (this.queue[0] !== task) {
            return;
        }

        this.queue.shift();
        task.onAnimationDone();
        this.processing = false;
        this.processNext();
    }

    private clearTimeout(): void {
        if (this.timeoutHandle) {
            clearTimeout(this.timeoutHandle);
            this.timeoutHandle = undefined;
        }
    }
}
