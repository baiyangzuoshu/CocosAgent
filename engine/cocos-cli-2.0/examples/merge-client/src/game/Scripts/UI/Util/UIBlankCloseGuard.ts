import { UIManager } from '../../../FrameWork/manager/UIManager';

/** 空白关闭保护；不改变现有输入拦截、动画或业务关闭流程。 */
export default class UIBlankCloseGuard extends cc.Component {
    private static readonly DefaultProtectionMs = 400;
    private protectionMs = UIBlankCloseGuard.DefaultProtectionMs;
    private readyAt = Number.POSITIVE_INFINITY;
    private touchRoot?: cc.Node;
    private allowedTouches = new WeakSet<cc.Touch>();

    /** 每次实际显示时重新计时；时长单位为毫秒，默认 400，负数按 0 处理。 */
    public static protect(node: cc.Node, protectionMs = UIBlankCloseGuard.DefaultProtectionMs): void {
        if (!cc.isValid(node, true)) return;
        const guard = node.getComponent(UIBlankCloseGuard) || node.addComponent(UIBlankCloseGuard);
        guard.protectionMs = Number.isFinite(protectionMs)
            ? Math.max(0, protectionMs)
            : UIBlankCloseGuard.DefaultProtectionMs;
        guard.resetProtection();
        guard.enabled = true;
        guard.bindTouch();
    }

    /** 仅接受保护结束后开始的触摸，同一触摸最多关闭一次。 */
    public static canDismiss(node: cc.Node, event: cc.Event.EventTouch): boolean {
        if (!cc.isValid(node, true)) return false;
        const guard = node.getComponent(UIBlankCloseGuard);
        return !!guard && guard.enabledInHierarchy && guard.allowedTouches.delete(event.touch);
    }

    protected onEnable(): void {
        this.resetProtection();
        this.bindTouch();
    }

    protected onDisable(): void {
        this.unbindTouch();
    }

    protected onDestroy(): void {
        this.unbindTouch();
    }

    private resetProtection(): void {
        this.readyAt = Date.now() + this.protectionMs;
        this.allowedTouches = new WeakSet<cc.Touch>();
    }

    private bindTouch(): void {
        if (this.touchRoot || !this.enabledInHierarchy) return;
        const root = UIManager.Instance?.node;
        if (!root || !cc.isValid(root, true)) return;
        this.touchRoot = root;
        root.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
        root.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this, true);
    }

    private unbindTouch(): void {
        const root = this.touchRoot;
        if (root && cc.isValid(root)) {
            root.off(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
            root.off(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this, true);
        }
        this.touchRoot = undefined;
        this.allowedTouches = new WeakSet<cc.Touch>();
    }

    private onTouchStart(event: cc.Event.EventTouch): void {
        if (!this.enabledInHierarchy || !cc.isValid(this.node, true)) return;
        this.allowedTouches.delete(event.touch);
        if (Date.now() >= this.readyAt) {
            this.allowedTouches.add(event.touch);
        }
    }

    private onTouchCancel(event: cc.Event.EventTouch): void {
        this.allowedTouches.delete(event.touch);
    }
}
