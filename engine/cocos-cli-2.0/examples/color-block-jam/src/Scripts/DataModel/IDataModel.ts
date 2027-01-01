import { EventManager, EventNode } from '../../FrameWork/manager/EventManager';

export class IDataModel extends cc.Component {
    protected events: EventNode[] = [];

    protected delay(sec: number): Promise<void> {
        return new Promise(resolve => {
            this.scheduleOnce(() => resolve(), sec);
        });
    }

    public emitUI(eventName: string, data?: unknown) {
        EventManager.getInstance().emit(eventName, data);
    }

    addUIEventListener(eventName: string, func: unknown, target: unknown) {
        EventManager.getInstance().on(eventName, func, target);

        const event = new EventNode();
        event.func = func;
        event.name = eventName;
        event.target = target;
        this.events.push(event);
    }

    removeUIEventListener(eventName: string, func: unknown, target: unknown) {
        EventManager.getInstance().off(eventName, func, target);
        this.events = this.events.filter(
            event => event.name !== eventName || event.func !== func || event.target !== target,
        );
    }

    public clear(): void {
        for (const event of this.events) {
            EventManager.getInstance().off(event.name, event.func, event.target);
        }
        this.events.length = 0;
    }
}
