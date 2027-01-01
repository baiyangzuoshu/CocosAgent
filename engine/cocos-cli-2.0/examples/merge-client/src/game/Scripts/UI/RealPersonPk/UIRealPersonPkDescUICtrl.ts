import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { AniType, LayerZIndex, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

export default class UIRealPersonPkDescUICtrl extends UIComponent {
    private closeNode!: cc.Node;
    private aniNode!: cc.Node;
    private clickTip!: cc.Node;
    private doneAni: number = 0;
    private totalAni: number = 0;

    onLoad() {
        super.onLoad();
        this.adaptUI();

        this.node.zIndex = LayerZIndex.Popup;

        this.closeNode = this.getChildByUrl('root/closeNode');

        this.clickTip = this.getChildByUrl('root/clickTip');
        this.aniNode = this.getChildByUrl('root/aniNode');

        this.closeNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.RealPersonPk.toString(),
            this.onActivityEnd,
            this,
        );

        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation();
    }

    onDestroy() {
        this.closeNode?.off(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        this.node.stopAllActions();
        this.aniNode?.stopAllActions();
        this.clickTip?.stopAllActions();
        super.onDestroy();
    }

    private onActivityEnd() {
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkDesc)) {
            return;
        }
        this.onClickCloseNode();
    }

    private onClickCloseNode(event?: cc.Event.EventTouch) {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI();
    }

    private closeUI(): void {
        UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkDesc);
    }

    // 隐藏全部节点
    private hideAllNodes() {
        if (this.clickTip) {
            this.clickTip.active = false;
        }

        for (let i = 0; i < this.aniNode.children.length; i++) {
            const node = this.aniNode.children[i];
            if (node) {
                node.opacity = 0;
            }
        }
    }

    // 播放入场动画
    private playEnterAnimation() {
        this.hideAllNodes();

        this.totalAni = this.aniNode.children.length;
        this.doneAni = 0;
        if (this.totalAni <= 0) {
            this.showClickTip();
            return;
        }

        const onOneDone = () => {
            this.doneAni++;
            if (this.doneAni === this.totalAni) {
                // 显示点击提示
                this.showClickTip();
            } else {
                this.playOneAnimationByIndex(this.doneAni, onOneDone);
            }
        };

        this.playOneAnimationByIndex(this.doneAni, onOneDone);
    }

    // 通过索引播放动画
    private playOneAnimationByIndex(index: number, animationEnd: () => void) {
        const node = this.aniNode.children[index];
        if (!node) {
            animationEnd?.();
            return;
        }

        const nameList = node.name.split('_');
        this.playOneAnimation(nameList[0], node, animationEnd);
    }

    // 播放类型动画
    private playOneAnimation(type: string, node: cc.Node, animationEnd: () => void) {
        switch (type) {
            case AniType.Title:
                this.playTitleAnimation(node, animationEnd);
                break;
            case AniType.Desc:
                this.playDescAnimation(node, animationEnd);
                break;
            case AniType.Arrow:
                this.playArrowAnimation(node, animationEnd);
                break;
            default:
                // 命名不符合约定时继续链路，避免流程卡住
                animationEnd?.();
                break;
        }
    }

    // 播放标题动画
    private playTitleAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 255;

        const pos = node.position;
        node.position = new cc.Vec3(pos.x, pos.y + 100, pos.z);
        cc.tween(node).to(0.2, { position: pos }).call(animationEnd).start();
    }

    // 播放说明图片动画
    private playDescAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 0;
        node.scale = 0.9;

        const pos = node.position;
        node.position = new cc.Vec3(pos.x, pos.y + 100, pos.z);
        cc.tween(node).to(0.2, { opacity: 255, position: pos }).call(animationEnd).start();
    }

    // 播放箭头动画
    private playArrowAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 0;

        const angle = node.angle;
        node.angle = angle + 30;
        cc.tween(node).to(0.2, { opacity: 255, angle }).call(animationEnd).start();
    }

    private showClickTip() {
        if (!this.clickTip) {
            return;
        }
        this.clickTip.stopAllActions();
        this.clickTip.active = true;
        this.clickTip.opacity = 0;
        cc.tween(this.clickTip).to(0.2, { opacity: 255 }).start();
    }
}
