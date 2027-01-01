import { UIManager } from '../../FrameWork/manager/UIManager';

/** 引导空白点击后的短暂输入锁，挂在 UIRoot 上以覆盖引导关闭后的页面。 */
export default class GuideTapGuard extends cc.Component {
    private static readonly LockSeconds = 0.3;
    private unlockAt = 0;
    private blockedTouches = new Set<number>();
    private inputRoot?: cc.Node;
    private readonly inputTypes = [
        cc.Node.EventType.TOUCH_START,
        cc.Node.EventType.TOUCH_MOVE,
        cc.Node.EventType.TOUCH_END,
        cc.Node.EventType.TOUCH_CANCEL,
        cc.Node.EventType.MOUSE_DOWN,
        cc.Node.EventType.MOUSE_UP,
        cc.Node.EventType.MOUSE_MOVE,
        cc.Node.EventType.MOUSE_WHEEL,
    ];

    public static tryBegin(): boolean {
        const root = UIManager.Instance?.node;
        if (!root || !cc.isValid(root, true)) return false;
        const guard = root.getComponent(GuideTapGuard) || root.addComponent(GuideTapGuard);
        return guard.begin();
    }

    /** 已先注册的 UIRoot 监听复用同一拦截逻辑，不创建或延长操作锁。 */
    public static blockInput(event: cc.Event.EventTouch): boolean {
        const root = UIManager.Instance?.node;
        if (!root || !cc.isValid(root, true)) return false;
        const guard = root.getComponent(GuideTapGuard);
        return !!guard?.enabledInHierarchy && guard.onInput(event);
    }

    public static wrap(handler: () => void): (event?: cc.Event.EventTouch) => void {
        return event => {
            event?.stopPropagationImmediate();
            if (GuideTapGuard.tryBegin()) handler();
        };
    }

    protected onLoad(): void {
        this.enabled = false;
    }

    private begin(): boolean {
        if (Date.now() < this.unlockAt) return false;
        this.unlockAt = Date.now() + GuideTapGuard.LockSeconds * 1000;
        this.enabled = true;
        this.unschedule(this.finishLock);
        this.scheduleOnce(this.finishLock, GuideTapGuard.LockSeconds);
        return true;
    }

    protected onEnable(): void {
        // UIRoot 是业务 UI 的共同祖先；不依赖 Canvas 单例，也不向 Scene 注册输入。
        const root = this.node;
        this.inputRoot = root;
        this.inputTypes.forEach(type => root.on(type, this.onInput, this, true));
    }

    protected onDisable(): void {
        const root = this.inputRoot;
        if (root && cc.isValid(root)) {
            this.inputTypes.forEach(type => root.off(type, this.onInput, this, true));
        }
        this.inputRoot = undefined;
        this.unschedule(this.finishLock);
        this.blockedTouches.clear();
    }

    private onInput(event: cc.Event.EventTouch): boolean {
        const locked = Date.now() < this.unlockAt;
        const isTouch = typeof event.getID === 'function';
        const id = isTouch ? event.getID() : undefined;
        if (event.type === cc.Node.EventType.TOUCH_START && id !== undefined) {
            if (locked) this.blockedTouches.add(id);
            else this.blockedTouches.delete(id);
        }
        const blocked = locked || (id !== undefined && this.blockedTouches.has(id));
        if (blocked) {
            event.stopPropagationImmediate();
        }
        if (
            id !== undefined &&
            (event.type === cc.Node.EventType.TOUCH_END || event.type === cc.Node.EventType.TOUCH_CANCEL)
        ) {
            this.blockedTouches.delete(id);
        }
        if (!locked) this.finishLock();
        return blocked;
    }

    private finishLock(): void {
        if (Date.now() >= this.unlockAt && this.blockedTouches.size === 0) {
            this.enabled = false;
        }
    }
}
