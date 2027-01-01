import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"ModelTip"} size={[365.67,70]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/bg_toast.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Layout","slot":6,"props":{"_layoutSize":{"wh":[365.67,70]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":30,"_N$paddingRight":30,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":0,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}},{"type":"script:4a20d4mnr9M6Zv0YW9qn2zW","slot":7,"props":{"tip_label":{"slot":3}}}]}>
            <Piece slot={2} name={"label"} size={[305.67,50.4]} parts={[{"type":"Label","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"LabelLabelLabelLabel","_N$string":"LabelLabelLabelLabel","_fontSize":32,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"fonts/STYuanti-SC-Bold-03.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
        </Piece>
    )
}
