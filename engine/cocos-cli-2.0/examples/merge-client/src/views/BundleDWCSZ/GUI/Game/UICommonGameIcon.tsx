import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonGameTip"} size={[0,0]}>
            <Piece slot={2} name={"bg"} size={[750,100]}>
                <Piece slot={3} name={"bj_icon_b1"} size={[67,75]} at={[-36.563,0,0]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/shared/order/bj_icon_maisui_l.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"text"} size={[46.64,57]} at={[6.529,0,0]} anchor={[0,0.5]} parts={[{"type":"LabelSDF","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"+4","_N$string":"+4","_fontSize":38,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[216,129,36,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
