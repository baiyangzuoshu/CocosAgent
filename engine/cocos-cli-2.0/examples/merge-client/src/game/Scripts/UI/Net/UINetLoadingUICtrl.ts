import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { LayerZIndex } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';

/** 网络龙门阵，点击任意位置请求重连；隐藏后保留实例。 */
export default class UINetLoadingUICtrl extends UIComponent {
    onLoad(): void {
        const mask = this.node.getChildByName('mask');
        const opacity = mask?.opacity;
        super.onLoad();
        if (mask && opacity !== undefined) {
            mask.opacity = opacity;
        }
        // 捕获子节点触摸，mask 的 BlockInputEvents 仍阻止底层页面收到点击。
        this.node.on(cc.Node.EventType.TOUCH_END, this.onReconnectTap, this, true);
        this.node.active = false;
    }

    private onReconnectTap(): void {
        if (this.node.activeInHierarchy) {
            this.emitUI(UIEventName.NetReconnect_Continue);
        }
    }

    public setVisible(visible: boolean): void {
        if (visible) {
            this.node.zIndex = LayerZIndex.NetLoading;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
        }
        this.node.active = visible;
    }

    protected onEnable(): void {
        // 后续可在 root 下添加带默认循环 clip 的 cc.Animation。
        for (const animation of this.getChildByUrl('root').getComponentsInChildren(cc.Animation)) {
            if (animation.defaultClip) {
                animation.play();
            }
        }
    }

    protected onDisable(): void {
        for (const animation of this.getChildByUrl('root').getComponentsInChildren(cc.Animation)) {
            const animator = (animation as cc.Animation & { _animator?: unknown })._animator;
            try {
                animation.stop();
            } catch (error) {
                console.error('[UINetLoading] animation stop failed', {
                    error,
                    animationValid: cc.isValid(animation, true),
                    animationEnabledInHierarchy: animation.enabledInHierarchy,
                    nodeActiveInHierarchy: animation.node?.activeInHierarchy,
                    hasAnimator: !!animator,
                });
            }
        }
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onReconnectTap, this, true);
        super.onDestroy();
    }
}
