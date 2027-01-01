import { EventManager, EventNode } from '../manager/EventManager';
import { util } from '../Utils/util';

export class UIComponent extends cc.Component {
    /** 节点路径缓存（键形如 `bg/title`），由 traverseAllChildren 建立、UIUtil.refreshNodeCache 刷新。 */
    public view: Record<string, cc.Node> = {};

    protected events: EventNode[] = [];
    private static readonly BUTTON_CLICK_INTERVAL = 300;
    private static lastButtonClickTime = 0;

    onLoad() {
        this.traverseAllChildren(this.node, '');

        this.setMaskOpacity(0.8);
    }

    setMaskOpacity(value: number) {
        const maskNode = this.getChildByUrl('mask');
        if (maskNode) {
            maskNode.opacity = 255 * value;
        }
    }

    playScaleAction() {
        this.playEnterAction();
    }

    protected playEnterAction(onComplete?: () => void, node: cc.Node = this.node): void {
        if (!cc.isValid(node)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        const targetScale = node.scale;
        node.active = true;
        node.scale = 1.1 * targetScale;
        cc.tween(node)
            .to(0.15, { scale: targetScale })
            .call(() => {
                onComplete?.();
            })
            .start();
    }

    protected playCloseScaleAction(onComplete?: () => void, node: cc.Node = this.node): void {
        if (cc.isValid(node)) {
            cc.Tween.stopAllByTarget(node);
            node.active = false;
        }
        onComplete?.();
    }

    protected delay(sec: number): Promise<void> {
        return new Promise(resolve => {
            this.scheduleOnce(() => resolve(), sec);
        });
    }

    adaptScale(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        if (realSize.height < designHeight) {
            this.node.scale = realSize.height / designHeight;
        }
    }

    adaptUI(bgHeight = 1624) {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        bgHeight = util.isAppPCGame() ? 1624 : bgHeight;
        if (realSize.height < bgHeight) {
            if (realSize.height < designHeight && realSize.height > realSize.width) {
                this.node.setScale(realSize.height / designHeight, realSize.height / designHeight);
                return;
            }
        } else {
            this.node.setScale(1);
        }

        const area = cc.v2(80, 80); //SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const top = this.getChildByUrl('top');
        const bottom = this.getChildByUrl('bottom');

        if (bottom) {
            let diffB = 0;
            //竖排
            if (realSize.height > realSize.width) {
                diffB = realSize.height / 2 - bottom.height / 2;
            } else {
                diffB = 1334 / 2 + bottom.height / 2;
            }
            bottom.setPosition(0, -diffB);
        }
        if (top) {
            let diffT = 0;

            //竖排
            if (realSize.height > realSize.width) {
                diffT = realSize.height / 2 - area.y - top.height / 2;
            } else {
                diffT = 1334 / 2;
            }
            top.setPosition(0, diffT);
        }
    }

    protected onDestroy(): void {
        for (const event of this.events) {
            EventManager.getInstance().off(event.name, event.func, event.target);
        }
        this.events.length = 0;
    }

    private traverseAllChildren(node: cc.Node, url: string): void {
        for (const child of node.children) {
            if (!cc.isValid(child, true)) {
                continue;
            }
            const name = child.name;
            this.view[url + name] = child;

            this.traverseAllChildren(child, `${url + name}/`);
        }
    }

    getChildByUrl(url: string): cc.Node {
        return this.view[url] as cc.Node;
    }

    AddButtonListener<T = unknown>(url: string, func: (btn: cc.Button, data?: T) => void, target: unknown): void {
        const node = this.getChildByUrl(url);
        if (!node) {
            console.error('buttonAddClickEvent url=', url);
            return;
        }

        const nodeBtn = node.getComponent(cc.Button) as cc.Button;
        if (!nodeBtn) {
            console.error('buttonAddClickEvent nodeBtn', url);
            return;
        }

        node.on(
            'click',
            (btn: cc.Button, data?: T) => {
                const currentTime = Date.now();
                if (currentTime - UIComponent.lastButtonClickTime < UIComponent.BUTTON_CLICK_INTERVAL) {
                    return;
                }

                UIComponent.lastButtonClickTime = currentTime;
                func.call(target, btn, data);
            },
            target,
        );

        if (!util.isAppPCGame()) {
            return;
        }

        nodeBtn.transition = cc.Button.Transition.NONE;

        // 使用枚举类型来注册
        node.on(
            cc.Node.EventType.MOUSE_DOWN,
            function () {
                node.color = new cc.Color(114, 114, 114, 255);
            },
            this,
        );
        node.on(cc.Node.EventType.MOUSE_MOVE, function () {}, this);
        node.on(
            cc.Node.EventType.MOUSE_ENTER,
            function () {
                node.scale = 1.1;
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_LEAVE,
            function () {
                node.scale = 1;
                node.color = new cc.Color(255, 255, 255, 255);
            },
            this,
        );
        node.on(cc.Node.EventType.MOUSE_UP, function () {}, this);
        node.on(cc.Node.EventType.MOUSE_WHEEL, function () {}, this);
    }

    addUIEventListener(eventName: string, func: unknown, target: unknown) {
        EventManager.getInstance().on(eventName, func, target);

        const event = new EventNode();
        event.func = func;
        event.name = eventName;
        event.target = target;

        this.events.push(event);
    }

    removeUIEventListener(eventName: string, func: unknown, target: unknown): void {
        EventManager.getInstance().off(eventName, func, target);
        this.events = this.events.filter(
            event => event.name !== eventName || event.func !== func || event.target !== target,
        );
    }

    emitUI(eventName: string, data?: unknown): void {
        EventManager.getInstance().emit(eventName, data);
    }

    emit(eventName: string, data?: unknown): void {
        this.emitUI(eventName, data);
    }
}
