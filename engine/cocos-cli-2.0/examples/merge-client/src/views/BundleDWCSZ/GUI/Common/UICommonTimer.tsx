import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonTimer"} size={[100,100]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[0,-504,0]} />
            <Piece slot={4} name={"bg"} size={[224,48]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/common/common_pic_time_bg02.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={7} name={"timeNode"} size={[158.73000000000002,0]} at={[-0.5,0,0]} parts={[{"type":"Layout","slot":13,"props":{"_layoutSize":{"wh":[158.73000000000002,0]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":6,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]}>
                <Piece slot={8} name={"effectNode"} size={[28,28]} at={[-65.36500000000001,1.702,0]} />
                <Piece slot={10} name={"time"} size={[124.73,42]} at={[16.999999999999993,3.5,0]} tint={[225,95,17]} parts={[{"type":"LabelSDF","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"23时30分","_N$string":"23时30分","_fontSize":28,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[222,99,21,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
