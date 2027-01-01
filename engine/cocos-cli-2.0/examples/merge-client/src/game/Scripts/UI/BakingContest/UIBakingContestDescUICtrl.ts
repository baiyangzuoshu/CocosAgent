import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { AniType, LayerZIndex } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';
import UIUtil from '../Util/UIUtil';

const DescAnimation = {
    seconds: 0.2,
    offsetY: 100,
    descScale: 0.9,
    angleOffset: 30,
} as const;

/** 使用独立规则预制体，空白关闭和返回键仍服从栈顶及引导保护。 */
export default class UIBakingContestDescUICtrl extends UIComponent {
    private entered = false;
    private closing = false;
    private entranceStarted = false;
    private aniNode!: cc.Node;
    private clickTip!: cc.Node;
    private animation?: cc.Tween<cc.Node>;
    private readonly opacityProgress = new Map<cc.Node, ReturnType<typeof UIUtil.createNodeOpacityProgress>>();

    public onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.node.zIndex = LayerZIndex.Popup;
        this.aniNode = this.getChildByUrl('root/aniNode');
        this.clickTip = this.getChildByUrl('root/clickTip');
        this.clickTip.active = false;
        this.aniNode.children.forEach((node): void => {
            this.opacityProgress.set(node, UIUtil.createNodeOpacityProgress(node, 0, 255));
            UIUtil.setNodeOpacity(node, 0);
        });
        this.getChildByUrl('root/closeNode').on(cc.Node.EventType.TOUCH_END, this.close, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        UIBlankCloseGuard.protect(this.node);
    }

    public initialize(): void {
        if (this.entranceStarted || this.closing) return;
        this.entranceStarted = true;
        this.playNextAnimation(0);
    }

    /** 按 prefab 子节点顺序，以上一段 tween 的真实完成回调衔接下一段。 */
    private playNextAnimation(index: number): void {
        if (this.closing || !cc.isValid(this, true)) return;
        const node = this.aniNode.children[index];
        if (!node) {
            this.showClickTip();
            return;
        }
        node.active = true;
        const tween = cc.tween(node);
        switch (node.name.split('_')[0]) {
            case AniType.Title: {
                const position = node.position;
                UIUtil.setNodeOpacity(node, 255);
                node.position = new cc.Vec3(position.x, position.y + DescAnimation.offsetY, position.z);
                tween.to(DescAnimation.seconds, { position });
                break;
            }
            case AniType.Desc: {
                const position = node.position;
                node.scale = DescAnimation.descScale;
                node.position = new cc.Vec3(position.x, position.y + DescAnimation.offsetY, position.z);
                tween.to(
                    DescAnimation.seconds,
                    { opacity: 255, position },
                    { progress: this.opacityProgress.get(node) },
                );
                break;
            }
            case AniType.Arrow: {
                const angle = node.angle;
                node.angle = angle + DescAnimation.angleOffset;
                tween.to(DescAnimation.seconds, { opacity: 255, angle }, { progress: this.opacityProgress.get(node) });
                break;
            }
            default:
                UIUtil.setNodeOpacity(node, 255);
                this.playNextAnimation(index + 1);
                return;
        }
        this.animation = tween
            .call((): void => {
                this.playNextAnimation(index + 1);
            })
            .start();
    }

    private showClickTip(): void {
        this.clickTip.active = true;
        const progress = UIUtil.createNodeOpacityProgress(this.clickTip, 0, 255);
        UIUtil.setNodeOpacity(this.clickTip, 0);
        this.animation = cc
            .tween(this.clickTip)
            .to(DescAnimation.seconds, { opacity: 255 }, { progress })
            .call((): void => {
                if (this.closing || !cc.isValid(this, true)) return;
                this.animation = undefined;
                this.entered = true;
            })
            .start();
    }

    private onBack(): void {
        this.close();
    }

    private close(event?: cc.Event.EventTouch): void {
        if (!this.entered || this.closing || !UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestDesc)) return;
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        this.closing = true;
        UIManager.Instance.DestroyUIView(UIName.UIBakingContestDesc);
    }

    protected onDestroy(): void {
        this.closing = true;
        this.getChildByUrl('root/closeNode').off(cc.Node.EventType.TOUCH_END, this.close, this);
        this.animation?.stop();
        this.animation = undefined;
        this.opacityProgress.clear();
        this.emitUI(UIEventName.BakingContest_rulesClosed);
        super.onDestroy();
    }
}
