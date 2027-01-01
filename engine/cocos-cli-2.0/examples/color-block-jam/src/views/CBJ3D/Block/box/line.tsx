import { Piece } from "@cocos/runtime/web"

export default function View_CBJ3D_Block_box_line() {
    return (
        <Piece slot={1} name={"line"} size={[100,20]} parts={[{"slot":5,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
            <Piece slot={2} name={"New Label"} size={[37.81,50.4]} parts={[{"slot":3,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"Line","_N$string":"Line","_fontSize":20,"_lineHeight":40,"_enableWrapText":true,"_N$file":null,"_isSystemFontUsed":true,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
        </Piece>
    )
}
