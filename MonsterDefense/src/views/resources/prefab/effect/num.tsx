import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"num"} size={[131.42000000000002,50]} parts={[{"type":"Layout","slot":9,"props":{"_layoutSize":{"wh":[131.42000000000002,50]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":20,"_N$paddingRight":20,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":5,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}},{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/img_addred@2x.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
            <Piece slot={2} name={"btn_lucky money@2x (2)"} size={[35,43]} at={[-28.210000000000008,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/btn_lucky money@2x (2).png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"label"} size={[51.42,54.4]} at={[19.999999999999993,0,0]} tint={[255,232,94]} parts={[{"type":"Label","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"+10","_N$string":"+10","_fontSize":32,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"fonts/STYuanti-SC-Bold-03.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"type":"LabelOutline","slot":7,"props":{"_color":{"rgba":[142,53,0,255]},"_width":2}}]} />
        </Piece>
    )
}
