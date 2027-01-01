import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"role"} size={[100,100]}>
            <Piece slot={2} name={"jn_pic_qp01"} size={[200,100]} at={[-88,90.106,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/common/download.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"text"} size={[180.91,22.73]} at={[-87.421,97.642,0]} tint={[59,84,128]} parts={[{"type":"LabelSDF","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"地方萨芬大师傅撒旦","_N$string":"地方萨芬大师傅撒旦","_fontSize":20,"_lineHeight":25,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":0,"_N$verticalAlign":0,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[255,255,255,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.4,"_N$softness":0.0625}}]} />
        </Piece>
    )
}
