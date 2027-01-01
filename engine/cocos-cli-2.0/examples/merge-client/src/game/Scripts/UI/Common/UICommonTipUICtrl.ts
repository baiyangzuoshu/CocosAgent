import UIPop from '../../../FrameWork/ui/UIPop';
import { UIName } from '../../Config/UIName';

export interface UICommonTipOptions {
    closeCallBack?: string;
    closeCallBackData?: unknown;
    dismissEvent?: string;
}

export default class UICommonTipUICtrl extends UIPop {
    private time = 5;
    private duration = 2;
    private options: UICommonTipOptions = {};
    private bgNode: cc.Node | null = null;
    private textNode: cc.Node | null = null;
    private defaultBgHeight = 0;
    private textVerticalPadding = 0;
    private textVerticalOffset = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonTip);
        this.adaptUI();

        this.node.zIndex = cc.macro.MAX_ZINDEX;

        const bgNode = this.getChildByUrl('bg');
        const textNode = this.getChildByUrl('bg/text');
        if (!bgNode || !textNode) return;

        this.bgNode = bgNode;
        this.textNode = textNode;
        this.defaultBgHeight = bgNode.height;
        this.textVerticalPadding = this.defaultBgHeight - textNode.height;
        this.textVerticalOffset =
            textNode.y - (0.5 - bgNode.anchorY) * this.defaultBgHeight - (textNode.anchorY - 0.5) * textNode.height;

        const posY = bgNode.y;
        cc.tween(bgNode)
            .call(() => {
                bgNode.scaleY = 0.1;
            })
            .to(0.2, { scaleY: 1.2 })
            .to(0.1, { scaleY: 1.0, y: posY + 20 })
            .by(0.1, { y: -20 })
            .call(() => {
                this.scheduleOnce(this.onStayFinished, this.duration);
            })
            .start();
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }
    initText(txt: string, duration: number = 2, options: UICommonTipOptions = {}): void {
        this.duration = Number.isFinite(duration) ? Math.max(0, duration) : 2;
        this.time = Math.max(5, 0.4 + this.duration + 0.5);
        if (this.options.dismissEvent) {
            this.removeUIEventListener(this.options.dismissEvent, this.onDismiss, this);
        }
        this.options = options;
        if (options.dismissEvent) {
            this.addUIEventListener(options.dismissEvent, this.onDismiss, this);
        }
        const { bgNode, textNode } = this;
        if (!bgNode || !textNode) return;

        const label = textNode.getComponent(cc.Label);
        if (!label) {
            return;
        }

        label.overflow = cc.Label.Overflow.RESIZE_HEIGHT;
        label.enableWrapText = true;
        label.string = txt;
        this.forceUpdateLabel(label);

        const bgHeight = Math.max(this.defaultBgHeight, textNode.height + this.textVerticalPadding);
        bgNode.setContentSize(bgNode.width, bgHeight);
        textNode.y =
            (0.5 - bgNode.anchorY) * bgHeight + (textNode.anchorY - 0.5) * textNode.height + this.textVerticalOffset;
    }

    private forceUpdateLabel(label: cc.Label): void {
        const renderLabel = label as cc.Label & {
            _forceUpdateRenderData?: (force?: boolean) => void;
            _updateRenderData?: (force?: boolean) => void;
            updateRenderData?: (force?: boolean) => void;
        };
        if (renderLabel._forceUpdateRenderData) {
            renderLabel._forceUpdateRenderData(true);
        } else if (renderLabel._updateRenderData) {
            renderLabel._updateRenderData(true);
        } else if (renderLabel.updateRenderData) {
            renderLabel.updateRenderData(true);
        }
    }

    private onStayFinished(): void {
        this.closeTip();
    }

    update(dt: number): void {
        this.time -= dt;
        if (this.time <= 0) {
            this.closeTip();
        }
    }

    private closeTip(): void {
        this.closeSelf(this.options.closeCallBack ?? '', this.options.closeCallBackData);
    }

    private onDismiss(): void {
        this.closeSelf();
    }

    protected onDestroy(): void {
        this.unschedule(this.onStayFinished);
        if (this.bgNode && cc.isValid(this.bgNode)) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }
        super.onDestroy();
    }
}
