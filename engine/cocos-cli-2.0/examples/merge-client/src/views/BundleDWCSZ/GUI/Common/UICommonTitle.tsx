import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonTitle"} size={[140,160]} at={[70,-72,0]}>
            <Piece slot={2} name={"title"} size={[178.18,60]} parts={[{"type":"LabelSDF","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"卡包狂欢！","_N$string":"卡包狂欢！","_fontSize":40,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":0,"_N$verticalAlign":0,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[255,255,255,255]},"_N$enableShadow":true,"_N$shadowOffset":{"xy":[0,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.4,"_N$softness":0.0625}}]} />
        </Piece>
    )
}
