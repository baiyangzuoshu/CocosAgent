import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonTimer"} size={[100,100]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[-3,-374,0]} />
            <Piece slot={4} name={"bg"} size={[218,60]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/common/common_time_bg.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={7} name={"effectNode"} size={[0,0]} at={[-84,3.5,0]} />
            <Piece slot={9} name={"time"} size={[620,36]} at={[13,0.5,0]} parts={[{"type":"LabelSDF","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"5时30分","_N$string":"5时30分","_fontSize":24,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":3,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[164,64,0,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
        </Piece>
    )
}
