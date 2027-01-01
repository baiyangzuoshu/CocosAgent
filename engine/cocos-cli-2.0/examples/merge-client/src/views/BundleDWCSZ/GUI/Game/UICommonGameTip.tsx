import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonGameTip"} size={[0,0]}>
            <Piece slot={2} name={"bg"} size={[750,100]}>
                <Piece slot={3} name={"text"} size={[86.36,57]} parts={[{"type":"LabelSDF","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"取 消","_N$string":"取 消","_fontSize":38,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[216,129,36,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
