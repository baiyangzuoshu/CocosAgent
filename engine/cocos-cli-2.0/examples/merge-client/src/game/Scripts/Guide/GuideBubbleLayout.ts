const GuideBubbleMaxTextWidth = 420;
const GuideBubbleMaxLines = 5;
const GuideBubbleMinHeight = 200;
const GuideBubbleVerticalPadding = 120;
const GuideBubbleA = 45; //下角标高度

/** 根据新手引导文案行数同步气泡尺寸，并将可见文本限制在五行内。 */
export function refreshGuideBubbleLayout(textNode: cc.Node, bubbleNode: cc.Node, text: string): void {
    const richText = textNode.getComponent(cc.RichText);
    if (!richText) {
        return;
    }

    richText.maxWidth = GuideBubbleMaxTextWidth;
    richText.string = text;

    const lineHeight = richText.lineHeight || richText.fontSize;
    const richTextLayout = richText as cc.RichText & { _lineCount?: number };
    const lineCount = Math.max(1, richTextLayout._lineCount || Math.ceil(textNode.height / lineHeight));
    const visibleLineCount = Math.min(lineCount, GuideBubbleMaxLines);
    const textHeight = visibleLineCount * lineHeight;

    let mask = textNode.getComponent(cc.Mask);
    if (!mask) {
        mask = textNode.addComponent(cc.Mask);
    }
    mask.type = cc.Mask.Type.RECT;
    textNode.setContentSize(GuideBubbleMaxTextWidth, textHeight);
    bubbleNode.height = Math.max(GuideBubbleMinHeight, textHeight + GuideBubbleVerticalPadding);
    textNode.y = GuideBubbleA + (bubbleNode.height - GuideBubbleA) / 2 - textHeight / 2;
}
