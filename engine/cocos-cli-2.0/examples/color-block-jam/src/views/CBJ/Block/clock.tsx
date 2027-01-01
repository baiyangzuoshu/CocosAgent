import { Piece } from "@cocos/runtime/web"

export default function View_CBJ_Block_clock() {
    return (
        <Piece slot={1} name={"clock"} size={[120,120]} scale={[0.95,0.95]}>
            <Piece slot={2} name={"clockkuai_1"} size={[111,116]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Item/clockkuai_1.png#clockkuai_1"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"num"} size={[59.24,75.3]} tint={[247,242,242]} parts={[{"slot":6,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"+1","_N$string":"+1","_fontSize":55,"_lineHeight":55,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":7,"type":"LabelOutline","props":{"_color":{"rgba":[0,0,0,255]},"_width":3}}]} />
        </Piece>
    )
}
