import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundID } from '../../Config/Constant';
import UIUtil from '../Util/UIUtil';

interface DialogueBubbleData {
    side: 'left' | 'right';
    text: string;
}

type RenderRichText = cc.RichText & {
    _updateRichText?: () => void;
    _linesWidth?: number[];
};

/** 单个气泡的文字测量、背景布局和入场动画。 */
export default class UIAreaUnlockDialogueBubbleUICtrl extends UIComponent {
    private bg!: cc.Node;
    private text!: cc.Node;
    private richText!: RenderRichText;
    private readonly minBubbleWidth = 274;
    private maxTextWidth!: number;
    private horizontalPadding!: number;
    private verticalPadding!: number;
    private textOffsetY!: number;
    private backgroundDirection = 1;

    onLoad(): void {
        super.onLoad();
        this.bg = this.getChildByUrl('bg');
        this.text = this.getChildByUrl('text');
        this.richText = this.text.getComponent(cc.RichText) as RenderRichText;
        this.maxTextWidth = this.richText.maxWidth;
        this.richText.horizontalAlign = cc.macro.TextAlignment.LEFT;

        this.horizontalPadding = this.bg.width - this.text.width;
        this.verticalPadding = this.bg.height - this.text.height;
        // Preserve the authored vertical offset above the bubble tail.
        const bgCenterY = this.bg.y + (0.5 - this.bg.anchorY) * this.bg.height;
        this.textOffsetY = this.text.y + (0.5 - this.text.anchorY) * this.text.height - bgCenterY;
    }

    public initData(data: DialogueBubbleData): void {
        this.stopAnimations();
        this.text.setScale(1);
        this.updateText(data.text);
        this.updateLayout(data.side);
        UIUtil.setNodeOpacity(this.text, 0);
        this.node.scaleX = 0;
    }

    private updateText(text: string): void {
        this.richText.maxWidth = 0;
        this.richText.string = text;
        this.richText._updateRichText?.();
        this.richText.maxWidth = Math.min(this.maxTextWidth, Math.max(1, this.text.width));
        this.richText._updateRichText?.();
        // Fit the left-aligned block to its longest wrapped line before centering it.
        const lineWidths = this.richText._linesWidth;
        const width = lineWidths?.length ? Math.ceil(Math.max(...lineWidths)) : this.text.width;
        if (width > 0 && width < this.text.width) {
            this.richText.maxWidth = width;
            this.richText._updateRichText?.();
        }
    }

    private updateLayout(side: DialogueBubbleData['side']): void {
        const left = side === 'left';
        const slot = this.node.parent;

        const width = Math.max(this.minBubbleWidth, this.text.width + this.horizontalPadding);
        const height = Math.max(slot.height, this.text.height + this.verticalPadding);
        this.node.setContentSize(width, height);
        this.node.setAnchorPoint(left ? 0 : 1, 0);
        this.node.setPosition(
            left ? -slot.width * slot.anchorX : slot.width * (1 - slot.anchorX),
            -slot.height * slot.anchorY,
        );
        const centerX = left ? width / 2 : -width / 2;
        this.bg.setContentSize(width, height);
        this.backgroundDirection = left ? -1 : 1;
        this.bg.setScale(this.backgroundDirection, 1);
        this.bg.setPosition(centerX + (this.bg.anchorX - 0.5) * width * this.bg.scaleX, this.bg.anchorY * height);
        // Center the text and its scale pivot while the background expands from its side.
        this.text.setAnchorPoint(0.5, this.text.anchorY);
        this.text.setPosition(centerX, height / 2 + this.textOffsetY + (this.text.anchorY - 0.5) * this.text.height);
    }

    public play(onComplete: () => void): void {
        this.stopAnimations();
        this.bg.setScale(0, 1);
        this.text.setScale(0, 1);
        UIUtil.setNodeOpacity(this.text, 0);
        this.node.setScale(1);
        SoundManager.Instance.PlaySound(SoundID.storyDialogOpen);
        let remaining = 3;
        const complete = () => {
            if (cc.isValid(this.node, true) && --remaining === 0) onComplete();
        };
        cc.tween(this.bg)
            .to(0.2, { scaleX: this.backgroundDirection * 1.2 }, { easing: 'quadOut' })
            .to(0.15, { scaleX: this.backgroundDirection }, { easing: 'quadInOut' })
            .call(complete)
            .start();
        cc.tween(this.text)
            .to(0.2, { scaleX: 1.2 }, { easing: 'quadOut' })
            .to(0.15, { scaleX: 1 }, { easing: 'quadInOut' })
            .call(complete)
            .start();
        cc.tween(this.text)
            .delay(0.2)
            .to(
                0.3,
                { opacity: 255 },
                {
                    // The custom engine does not cascade opacity to RichTextSDF segments.
                    progress: (...values: [number, number, number, number]) => {
                        const [start, end, , ratio] = values;
                        const opacity = start + (end - start) * ratio;
                        UIUtil.setNodeOpacity(this.text, opacity);
                        return opacity;
                    },
                },
            )
            .call(complete)
            .start();
    }

    private stopAnimations(): void {
        for (const node of [this.node, this.bg, this.text]) {
            if (cc.isValid(node)) cc.Tween.stopAllByTarget(node);
        }
    }

    protected onDestroy(): void {
        this.stopAnimations();
        super.onDestroy();
    }
}
