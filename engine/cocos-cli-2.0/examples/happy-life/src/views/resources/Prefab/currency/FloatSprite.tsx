import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FloatSprite"} size={[100,150]} tint={[0,0,0]}>
            <Piece slot={2} name={"icon"} size={[40,40]} at={[0,-15,0]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":null,"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"Num"} size={[300,45]} at={[0,-15,0]} anchor={[0.5,1]} tint={[0,255,0]} parts={[{"type":"Label","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"Label","_N$string":"Label","_fontSize":35,"_lineHeight":45,"_enableWrapText":true,"_N$file":null,"_isSystemFontUsed":true,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":2,"_N$cacheMode":0}},{"type":"script:324d8bOs2JMtZ1MwskTEiKp","slot":7,"props":{"nowFont_type":0}},{"type":"LabelOutline","slot":8,"props":{"_color":{"rgba":[0,0,0,255]},"_width":2}}]} />
        </Piece>
    )
}
