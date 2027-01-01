export interface UIRouteHost {
    openUI<T extends cc.Component>(uiName: string, component: { new (): T; prototype: T }): Promise<T | null>;
    registerRoute<T = unknown>(eventName: string, handler: (data: T) => void | Promise<void>, target?: object): void;
    emitUI(eventName: string, data?: unknown): void;
}
