import { gameTimeout } from '@cocos/runtime/web';
import { quietLog } from "../../platform/log";
import SDKAdapter from '../../Scripts/SDKAdapter';
import { EventManager, EventNode } from '../manager/EventManager';
import { util } from '../Utils/util';

export class UIComponent extends cc.Component {
    private view: Record<string, cc.Node> = {};
    protected events: EventNode[] = [];
    private static isButtonLocked = false;
    private lockTime = 0;

    onLoad() {
        this.traverseAllChildren(this.node, '');
    }

    adaptUI() {
        // 获取设计分辨率和实际分辨率
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const bgSize = new cc.Rect(0, 0, 2152 * 0.85, 1206 * 0.85);
        const FIXED = util.setDesignResolution();
        let designWidth = curDesign.width;
        let designHeight = curDesign.height;
        let doubleY = 1.0; //缩放倍数
        if (cc.ResolutionPolicy.FIXED_HEIGHT === FIXED) {
            if (frameSize.height < designHeight) {
                realSize.height = designHeight;
                realSize.width = (designHeight / frameSize.height) * frameSize.width;
            } else {
                realSize.width = frameSize.width;
                realSize.height = frameSize.height;

                doubleY = frameSize.height / designHeight;

                designWidth = doubleY * designWidth;
                designHeight = frameSize.height;
            }
        }
        quietLog('FIXED=', FIXED);
        quietLog(`设计分辨率：${designWidth}x${designHeight}`);
        quietLog(`realSize:${realSize.width}x${realSize.height}`);
        quietLog(`FrameSize:${frameSize.width}x${frameSize.height}`);

        if (realSize.width > designWidth) {
            const leftBottom = this.getChildByUrl('leftBottom');
            const rightBottom = this.getChildByUrl('rightBottom');
            const leftTop = this.getChildByUrl('leftTop');
            const rightTop = this.getChildByUrl('rightTop');

            const area = SDKAdapter.getInstance().HLDDZ_getSafeArea();
            const diffX = area.x;
            const diffY = 40; //area.y;
            const disX = Math.min(bgSize.width * doubleY, realSize.width) / 2 - designWidth / 2;
            quietLog('cc.sys.getSafeAreaRect()', disX, cc.sys.getSafeAreaRect());

            if (leftTop) {
                leftTop.setPosition(cc.v3((-disX + diffX) / doubleY, -diffY / doubleY));
            }
            if (leftBottom) {
                leftBottom.setPosition(cc.v3((-disX + diffX) / doubleY, diffY / doubleY));
            }
            if (rightBottom) {
                rightBottom.setPosition(cc.v3((disX - diffX) / doubleY, diffY / doubleY));
            }
            if (rightTop) {
                rightTop.setPosition(cc.v3((disX - diffX) / doubleY, -diffY / doubleY));
            }
        }
    }

    protected onDestroy(): void {
        for (const event of this.events) {
            this.removeUIEventListener(event.name, event.func, event.target);
        }
    }

    private traverseAllChildren(node: cc.Node, url: string): void {
        for (const child of node.children) {
            const name = child.name;
            this.view[url + name] = child;

            this.traverseAllChildren(child, `${url + name}/`);
        }
    }

    getChildByUrl(url: string): cc.Node {
        return this.view[url] as cc.Node;
    }

    AddDelayButtonListener(url: string, func: (btn: cc.Button) => void, target: unknown): void {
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

        if (!util.isAppPCGame()) {
            node.on(
                'click',
                (btn: cc.Button) => {
                    if (!btn.enabled) return;

                    if (UIComponent.isButtonLocked) return;

                    btn.enabled = false;
                    UIComponent.isButtonLocked = true;

                    func.call(target, btn);

                    this.lockTime = 0.5;

                    gameTimeout(() => {
                        if (btn.node) {
                            btn.enabled = true;
                        }
                    }, 500);
                },
                target,
            );
            return;
        }

        node.on('click', func, target);

        nodeBtn.transition = cc.Button.Transition.NONE;

        // 使用枚举类型来注册
        node.on(
            cc.Node.EventType.MOUSE_DOWN,
            function () {
                node.color = new cc.Color(114, 114, 114, 255);
                //quietLog('Mouse down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_MOVE,
            function () {
                //quietLog('MOUSE_MOVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_ENTER,
            function () {
                node.scale = 1.1;
                //quietLog('MOUSE_ENTER down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_LEAVE,
            function () {
                node.scale = 1;
                node.color = new cc.Color(255, 255, 255, 255);

                //quietLog('MOUSE_LEAVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_UP,
            function () {
                //quietLog('MOUSE_UP down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_WHEEL,
            function () {
                //quietLog('MOUSE_WHEEL down');
            },
            this,
        );
    }

    AddButtonListener(url: string, func: (btn: cc.Button) => void, target: unknown): void {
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

        node.on('click', func, target);

        if (!util.isAppPCGame()) {
            return;
        }

        nodeBtn.transition = cc.Button.Transition.NONE;

        // 使用枚举类型来注册
        node.on(
            cc.Node.EventType.MOUSE_DOWN,
            function () {
                node.color = new cc.Color(114, 114, 114, 255);
                //quietLog('Mouse down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_MOVE,
            function () {
                //quietLog('MOUSE_MOVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_ENTER,
            function () {
                node.scale = 1.1;
                //quietLog('MOUSE_ENTER down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_LEAVE,
            function () {
                node.scale = 1;
                node.color = new cc.Color(255, 255, 255, 255);

                //quietLog('MOUSE_LEAVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_UP,
            function () {
                //quietLog('MOUSE_UP down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_WHEEL,
            function () {
                //quietLog('MOUSE_WHEEL down');
            },
            this,
        );
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    AddMOUSEListener(
        url: string,
        func_MOUSE_ENTER: (btn: cc.Node) => void,
        func_MOUSE_LEAVE: (btn: cc.Node) => void,
        target: unknown,
    ): void {
        const node = this.getChildByUrl(url);
        if (!node) {
            console.error('AddMOUSEListener url=', url);
            return;
        }

        const nodeBtn = node.getComponent(cc.Button) as cc.Button;
        if (!nodeBtn) {
            console.error('AddMOUSEListener nodeBtn', url);
            return;
        }

        nodeBtn.transition = cc.Button.Transition.NONE;

        // 使用枚举类型来注册
        node.on(
            cc.Node.EventType.MOUSE_DOWN,
            function () {
                //node.color = new cc.Color(114, 114, 114, 255);
                //quietLog('Mouse down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_MOVE,
            function () {
                //quietLog('MOUSE_MOVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_ENTER,
            function () {
                //node.scale = 1.1;
                func_MOUSE_ENTER.bind(target)(target as cc.Node);
                //quietLog('MOUSE_ENTER down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_LEAVE,
            function () {
                //node.scale = 1;
                //node.color = new cc.Color(255, 255, 255, 255);
                func_MOUSE_LEAVE.bind(target)(target as cc.Node);
                //quietLog('MOUSE_LEAVE down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_UP,
            function () {
                //quietLog('MOUSE_UP down');
            },
            this,
        );
        node.on(
            cc.Node.EventType.MOUSE_WHEEL,
            function () {
                //quietLog('MOUSE_WHEEL down');
            },
            this,
        );
    }

    addUIEventListener(eventName: string, func: unknown, target: unknown) {
        EventManager.Instance.on(eventName, func, target);

        const event = new EventNode();
        event.func = func;
        event.name = eventName;
        event.target = target;

        this.events.push(event);
    }

    removeUIEventListener(eventName: string, func: unknown, target: unknown): void {
        EventManager.Instance.off(eventName, func, target);
    }

    emitUI(eventName: string, data?: unknown): void {
        EventManager.Instance.emit(eventName, data);
    }

    update(dt: number) {
        this.lockTime -= dt;
        if (this.lockTime <= 0) {
            UIComponent.isButtonLocked = false;
        }
    }
}
