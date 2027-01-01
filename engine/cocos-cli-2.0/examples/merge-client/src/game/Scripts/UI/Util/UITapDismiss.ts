import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../../Guide/GuideTapGuard';

interface UITapDismissOptions {
    passThrough?: boolean;
    contentNode?: cc.Node;
    toggleNode?: cc.Node;
}

/** Dismiss outside optional content, consuming the complete tap unless pass-through is requested. */
export default class UITapDismiss extends cc.Component {
    private touchRoot?: cc.Node;
    private touchId?: number;
    private onDismiss?: () => void;
    private passThrough = false;
    private contentNode?: cc.Node;
    private toggleNode?: cc.Node;
    private disabledInputComponents: cc.Component[] = [];

    public static bind(node: cc.Node, onDismiss: () => void, options: UITapDismissOptions | boolean = false): void {
        const config: UITapDismissOptions = typeof options === 'boolean' ? { passThrough: options } : options;
        const component = node.getComponent(UITapDismiss) || node.addComponent(UITapDismiss);
        component.unbindTouch();
        component.restoreInputComponents();
        component.onDismiss = onDismiss;
        component.passThrough = config.passThrough === true;
        component.contentNode = config.contentNode;
        component.toggleNode = config.toggleNode;
        component.enabled = true;
        component.bindTouch();
    }

    protected onEnable(): void {
        this.bindTouch();
    }

    protected onDisable(): void {
        this.unbindTouch();
        this.restoreInputComponents();
    }

    protected onDestroy(): void {
        this.unbindTouch();
        this.restoreInputComponents();
        this.onDismiss = undefined;
        this.contentNode = undefined;
        this.toggleNode = undefined;
    }

    private bindTouch(): void {
        if (this.touchRoot || !this.onDismiss || !this.node.activeInHierarchy) return;
        const root = UIManager.Instance?.node;
        if (!root || !cc.isValid(root, true)) return;
        if (this.passThrough) this.disableInputComponents();
        this.touchRoot = root;
        root.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
        root.on(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this, true);
        root.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        root.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this, true);
    }

    private unbindTouch(): void {
        const root = this.touchRoot;
        if (root && cc.isValid(root)) {
            root.off(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
            root.off(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this, true);
            root.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
            root.off(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this, true);
        }
        this.touchRoot = undefined;
        this.touchId = undefined;
    }

    private disableInputComponents(): void {
        const inputs: cc.Component[] = [
            ...this.node.getComponentsInChildren(cc.Button),
            ...this.node.getComponentsInChildren(cc.BlockInputEvents),
        ];
        this.disabledInputComponents = inputs.filter(component => {
            const isContentButton =
                component instanceof cc.Button &&
                this.contentNode &&
                (component.node === this.contentNode || component.node.isChildOf(this.contentNode));
            return component.enabled && !isContentButton;
        });
        for (const component of this.disabledInputComponents) {
            component.enabled = false;
        }
    }

    private restoreInputComponents(): void {
        for (const component of this.disabledInputComponents) {
            if (cc.isValid(component, true)) component.enabled = true;
        }
        this.disabledInputComponents = [];
    }

    private shouldBlockTouch(event: cc.Event.EventTouch): boolean {
        if (!GuideTapGuard.blockInput(event)) return false;
        this.touchId = undefined;
        return true;
    }

    private onTouchStart(event: cc.Event.EventTouch): void {
        if (!this.enabledInHierarchy || !cc.isValid(this.node, true)) return;
        if (this.shouldBlockTouch(event)) return;
        // 开关按钮在松手时自行切换，按下时不要先把气泡当作外部点击收起。
        if (this.toggleNode && event.target === this.toggleNode) return;
        const content = this.contentNode;
        if (
            content &&
            cc.isValid(content, true) &&
            content.activeInHierarchy &&
            content.getBoundingBoxToWorld().contains(event.getLocation())
        ) {
            return;
        }
        if (this.passThrough) {
            this.enabled = false;
            this.onDismiss?.();
            return;
        }
        if (this.touchId === undefined) this.touchId = event.getID();
        event.stopPropagation();
    }

    private onTouchMove(event: cc.Event.EventTouch): void {
        if (this.shouldBlockTouch(event)) return;
        if (this.touchId !== undefined && !this.passThrough) event.stopPropagation();
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        if (this.shouldBlockTouch(event)) return;
        // A tip opened from this same TOUCH_END has not observed a new TOUCH_START.
        if (this.touchId === undefined || this.touchId !== event.getID()) return;
        if (!this.passThrough) event.stopPropagation();
        this.enabled = false;
        if (cc.isValid(this.node, true)) this.onDismiss?.();
    }

    private onTouchCancel(event: cc.Event.EventTouch): void {
        if (this.shouldBlockTouch(event)) return;
        if (this.touchId !== event.getID()) return;
        if (!this.passThrough) event.stopPropagation();
        this.touchId = undefined;
    }
}
