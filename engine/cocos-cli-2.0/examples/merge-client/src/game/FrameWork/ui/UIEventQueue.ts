import { EventManager } from '../manager/EventManager';

export type UIEventQueueTask = (done: () => void) => void;

export default class UIEventQueue extends cc.Component {
    private queue: UIEventQueueTask[] = [];
    private running = false;

    public enqueue(task: UIEventQueueTask): UIEventQueue {
        this.queue.push(task);
        this.playNext();
        return this;
    }

    public enqueueEvent(eventName: string, data?: unknown): UIEventQueue {
        return this.enqueue(done => {
            EventManager.getInstance().emit(eventName, data);
            done();
        });
    }

    public clear(): void {
        this.queue.length = 0;
        this.running = false;
    }

    protected onDestroy(): void {
        this.clear();
    }

    private playNext(): void {
        if (this.running) {
            return;
        }

        const task = this.queue.shift();
        if (!task) {
            return;
        }

        this.running = true;
        let finished = false;
        task(() => {
            if (finished) {
                return;
            }

            finished = true;
            this.running = false;
            this.playNext();
        });
    }
}
