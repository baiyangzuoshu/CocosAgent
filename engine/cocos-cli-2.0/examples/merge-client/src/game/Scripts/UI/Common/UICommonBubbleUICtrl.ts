import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import type { TouchNodeWithListener } from '../../Config/types';

export type UICommonBubbleDirection = 'left' | 'right';

export interface UICommonBubbleData {
    content: string;
    worldPosition?: cc.Vec2;
    direction?: UICommonBubbleDirection;
}

export default class UICommonBubbleUICtrl extends UIComponent {
    private isClosing = false;
    private touchNode!: cc.Node;
    private talkNode!: cc.Node;
    private textBgNode!: cc.Node;
    private talkLabelNode!: cc.Node;
    private defaultTalkPosition = cc.v2();
    private targetTalkPosition = cc.v2();
    private targetTalkScaleX = 1;
    private targetTalkScaleY = 1;
    private defaultTextBgX = 0;
    private defaultTextBgScaleX = 1;
    private readonly minBubbleWidth = 250;
    private maxTextWidth = 0;
    private textPadding = cc.size(0, 0);
    private textOffsetY = 0;

    onLoad(): void {
        super.onLoad();
        this.touchNode = this.getChildByUrl('root/touchNode');
        this.talkNode = this.getChildByUrl('root/talkNode');
        this.textBgNode = this.getChildByUrl('root/talkNode/textBg');
        this.talkLabelNode = this.getChildByUrl('root/talkNode/talk');
        this.defaultTalkPosition = cc.v2(this.talkNode.x, this.talkNode.y);
        this.targetTalkPosition = this.defaultTalkPosition.clone();
        this.targetTalkScaleX = this.talkNode.scaleX;
        this.targetTalkScaleY = this.talkNode.scaleY;
        this.defaultTextBgX = this.textBgNode.x;
        this.defaultTextBgScaleX = this.textBgNode.scaleX;
        this.maxTextWidth = this.talkLabelNode.width;
        this.textPadding = cc.size(
            Math.max(50, this.textBgNode.width - this.talkLabelNode.width),
            this.textBgNode.height - this.talkLabelNode.height,
        );
        const backgroundCenterY = this.textBgNode.y + (0.5 - this.textBgNode.anchorY) * this.textBgNode.height;
        this.textOffsetY =
            this.talkLabelNode.y + (0.5 - this.talkLabelNode.anchorY) * this.talkLabelNode.height - backgroundCenterY;

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);
    }

    public initData(data: UICommonBubbleData): void {
        this.node.active = true;
        this.isClosing = false;

        const rootNode = this.getChildByUrl('root');
        if (!rootNode || !this.talkNode || !this.textBgNode || !this.talkLabelNode) {
            return;
        }

        const content = data.content.trim();
        this.refreshBubbleLayout(content);
        this.applyDirection(data.direction || 'right');
        if (data.worldPosition) {
            this.targetTalkPosition = rootNode.convertToNodeSpaceAR(data.worldPosition);
        } else {
            this.targetTalkPosition = this.defaultTalkPosition.clone();
        }
        this.talkNode.setPosition(this.targetTalkPosition);
        this.stopEnterAnimation();
    }

    public hide(): void {
        this.isClosing = true;
        this.stopEnterAnimation();
        this.node.active = false;
    }

    protected onDestroy(): void {
        this.stopEnterAnimation();
        if (cc.isValid(this.touchNode, true)) {
            this.touchNode.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        }
        super.onDestroy();
    }

    private onTouchEnd(): void {
        if (this.isClosing) {
            return;
        }

        this.hide();
    }

    private applyDirection(direction: UICommonBubbleDirection): void {
        const flipX = direction === 'left' ? -1 : 1;
        this.textBgNode.x = this.defaultTextBgX * flipX;
        this.textBgNode.scaleX = this.defaultTextBgScaleX * flipX;
        this.talkLabelNode.x =
            this.textBgNode.x +
            (0.5 - this.textBgNode.anchorX) * this.textBgNode.width * this.textBgNode.scaleX +
            (this.talkLabelNode.anchorX - 0.5) * this.talkLabelNode.width;
    }

    private refreshBubbleLayout(content: string): void {
        const label = (this.talkLabelNode.getComponent(cc.Label) ||
            this.talkLabelNode.getComponent('cc.LabelSDF')) as cc.Label | null;
        if (!label) {
            return;
        }

        // 先测量不换行的自然宽度，再按预制体最大文本宽度重新排版。
        label.overflow = cc.Label.Overflow.NONE;
        label.enableWrapText = false;
        label.string = content;
        this.forceUpdateLabel(label);
        const textWidth = Math.min(this.maxTextWidth, Math.max(1, Math.ceil(this.talkLabelNode.width)));
        label.overflow = cc.Label.Overflow.RESIZE_HEIGHT;
        label.enableWrapText = true;
        this.talkLabelNode.width = textWidth;
        this.forceUpdateLabel(label);
        this.textBgNode.setContentSize(
            Math.max(this.minBubbleWidth, this.talkLabelNode.width + this.textPadding.width),
            this.talkLabelNode.height + this.textPadding.height,
        );
        // 文字和背景是同级节点，背景变高后同步文字中心，保留预制体的上下留白。
        this.talkLabelNode.y =
            this.textBgNode.y +
            (0.5 - this.textBgNode.anchorY) * this.textBgNode.height +
            this.textOffsetY +
            (this.talkLabelNode.anchorY - 0.5) * this.talkLabelNode.height;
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

    private stopEnterAnimation(): void {
        if (!this.talkNode || !cc.isValid(this.talkNode)) {
            return;
        }

        cc.Tween.stopAllByTarget(this.talkNode);
        this.talkNode.setPosition(this.targetTalkPosition);
        this.talkNode.setScale(this.targetTalkScaleX, this.targetTalkScaleY);
    }
}
