import { UIComponent } from '../../../FrameWork/ui/UIComponent';

/** 通用文字飘字提示：在目标节点附近弹出文字，停留后上移淡出。 */
export default class UICommonGameTipUICtrl extends UIComponent {
    private readonly maxTextWidth = 500;
    private readonly screenEdgePadding = 20;
    private readonly backgroundHorizontalPadding = 24;
    /** 提示完整显示时长，单位秒。 */
    private readonly displayDuration = 1.5;
    /** 提示上移渐隐的动画时长，单位秒。 */
    private readonly fadeOutDuration = 0.7;
    /** 提示消失时向上偏移的距离。 */
    private readonly fadeOutOffsetY = 40;
    /** 背景根节点，负责缩放弹出动画。 */
    private bgNode: cc.Node | null = null;
    /** 文本节点，负责淡出动画。 */
    private bgNodeText: cc.Node | null = null;
    private defaultFontSize = 38;
    private defaultTextHeight = 57;
    private defaultBackgroundHeight = 100;
    private releaseCallback?: () => void;
    private exitPrepared = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.bgNode = this.getChildByUrl('bg');
        this.bgNodeText = this.getChildByUrl('bg/text');
        const label = this.bgNodeText?.getComponent(cc.Label);
        if (label) {
            this.defaultFontSize = label.fontSize;
            this.defaultTextHeight = this.bgNodeText.height;
        }
        if (this.bgNode) {
            this.defaultBackgroundHeight = this.bgNode.height;
        }
    }

    start() {
        if (this.exitPrepared || !this.bgNode) {
            return;
        }

        this.node.opacity = 255;
        this.bgNode.opacity = 255;
        this.bgNode.scale = 0.1;
        cc.tween(this.bgNode)
            .to(0.1, { scale: 2 })
            .to(0.1, { scale: 1.0 })
            .to(0.1, { scale: 1.2 })
            .to(0.1, { scale: 1.0 })
            .start();

        cc.tween(this.node)
            .delay(this.displayDuration)
            .by(this.fadeOutDuration, { y: this.fadeOutOffsetY }, { easing: 'sineOut' })
            .call(() => {
                this.node.destroy();
            })
            .start();

        cc.tween(this.bgNodeText)
            .delay(this.displayDuration)
            .to(this.fadeOutDuration, { opacity: 0 }, { easing: 'quadOut' })
            .start();
    }

    /** 设置提示文本，并把提示节点定位到来源节点上方。 */
    initText(data: { text: string; node: cc.Node; offsetX?: number }, releaseCallback?: () => void) {
        if (this.exitPrepared) {
            releaseCallback?.();
            return;
        }
        this.releaseCallback = releaseCallback;
        const { text, node, offsetX = 0 } = data;
        if (!node || !cc.isValid(node) || !this.node.parent || !this.bgNode || !this.bgNodeText) {
            this.node.destroy();
            return;
        }

        const label = this.bgNodeText.getComponent(cc.Label);
        if (!label) {
            this.node.destroy();
            return;
        }

        const tipWidth = this.updateTextLayout(label, text);
        const worldpos = node.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const LocalPos = this.node.parent.convertToNodeSpaceAR(worldpos);
        const parent = this.node.parent;
        const parentWidth = parent.width || cc.view.getVisibleSize().width;
        const parentHeight = parent.height || cc.view.getVisibleSize().height;
        const left = -parent.anchorX * parentWidth;
        const right = left + parentWidth;
        const bottom = -parent.anchorY * parentHeight;
        const top = bottom + parentHeight;
        const nodeScaleX = Math.abs(this.node.scaleX) || 1;
        const nodeScaleY = Math.abs(this.node.scaleY) || 1;
        const halfWidth = tipWidth * nodeScaleX * 0.5;
        const halfHeight = this.bgNode.height * nodeScaleY * 0.5;
        const x = this.clamp(
            LocalPos.x + offsetX,
            left + halfWidth + this.screenEdgePadding,
            right - halfWidth - this.screenEdgePadding,
        );
        const y = this.clamp(LocalPos.y + 50, bottom + halfHeight, top - halfHeight - this.fadeOutOffsetY);
        this.node.setPosition(x, y);
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    public prepareSDKExit(): void {
        if (this.exitPrepared) return;
        this.exitPrepared = true;
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }
        if (this.bgNodeText) {
            cc.Tween.stopAllByTarget(this.bgNodeText);
        }
        this.releaseCallback?.();
        this.releaseCallback = undefined;
    }

    private updateTextLayout(label: cc.Label, text: string) {
        label.fontSize = this.defaultFontSize;
        label.overflow = cc.Label.Overflow.NONE;
        label.enableWrapText = false;
        label.string = text;
        this.forceUpdateLabel(label);

        const naturalWidth = this.bgNodeText?.width || 0;
        const parentWidth = this.node.parent?.width || cc.view.getVisibleSize().width;
        const nodeScaleX = Math.abs(this.node.scaleX) || 1;
        const availableWidth = Math.max(1, (parentWidth - this.screenEdgePadding * 2) / nodeScaleX);
        const textWidthLimit = Math.max(
            1,
            Math.min(this.maxTextWidth, availableWidth - this.backgroundHorizontalPadding * 2),
        );
        const textWidth = Math.min(naturalWidth, textWidthLimit);

        if (naturalWidth > textWidthLimit) {
            label.overflow = cc.Label.Overflow.SHRINK;
            this.bgNodeText?.setContentSize(textWidthLimit, this.defaultTextHeight);
            this.forceUpdateLabel(label);
        }

        const backgroundWidth = Math.min(availableWidth, textWidth + this.backgroundHorizontalPadding * 2);
        this.bgNode?.setContentSize(backgroundWidth, this.defaultBackgroundHeight);
        return backgroundWidth;
    }

    private forceUpdateLabel(label: cc.Label) {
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

    private clamp(value: number, min: number, max: number) {
        if (min > max) {
            return (min + max) * 0.5;
        }
        return Math.max(min, Math.min(max, value));
    }
}
