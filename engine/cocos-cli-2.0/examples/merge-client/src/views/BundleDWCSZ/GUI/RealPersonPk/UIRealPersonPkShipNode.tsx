import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIRealPersonPkShipNode"} size={[125,300]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[374.5,-128,0]} />
            <Piece slot={4} name={"bgWaveNode"} size={[0,0]} />
            <Piece slot={6} name={"bigWaveNode"} size={[0,0]} />
            <Piece slot={8} name={"smallWaveNode"} size={[0,0]} />
            <Piece slot={10} name={"roleNode"} size={[0,0]} />
            <Piece slot={12} name={"otherScoreNode"} size={[0,0]} at={[0,99,0]} active={false}>
                <Piece slot={13} name={"bg"} size={[95,54]} parts={[{"type":"Sprite","slot":14,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/RealPersonPk/Main/sdjs_pic_qp_bai01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={16} name={"score"} size={[50.91,42]} at={[0,8,0]} tint={[59,84,128]} parts={[{"type":"LabelSDF","slot":17,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"112","_N$string":"112","_fontSize":28,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[52,120,66,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
            <Piece slot={20} name={"myScoreNode"} size={[0,0]} at={[0,99,0]}>
                <Piece slot={21} name={"bg"} size={[94,53]} parts={[{"type":"Sprite","slot":22,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/RealPersonPk/Main/sdjs_pic_qp_lv01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={24} name={"score"} size={[47.27,39]} at={[0,8,0]} parts={[{"type":"LabelSDF","slot":25,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"500","_N$string":"500","_fontSize":26,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[52,120,66,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
            <Piece slot={28} name={"arriveEndRoot"} size={[0,0]} at={[0,103.5,0]} />
        </Piece>
    )
}
