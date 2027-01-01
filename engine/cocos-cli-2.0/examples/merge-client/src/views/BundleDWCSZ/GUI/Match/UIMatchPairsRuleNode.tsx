import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIMatchPairsRuleNode"} size={[382,486]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[-204,-174.5,0]} />
            <Piece slot={4} name={"bgNode"} size={[0,0]}>
                <Piece slot={5} name={"bg"} size={[253,259]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/matchPairs/Main/ddp_16.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={9} name={"contentNode"} size={[0,0]}>
                <Piece slot={10} name={"ball"} size={[182,182]} at={[2,7.5,0]} scale={[0.6,0.6]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/matchPairs/Main/ddp_14.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={13} name={"name"} size={[98.91,48]} at={[2,-71.5,0]} parts={[{"type":"LabelSDF","slot":14,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"幸运色","_N$string":"幸运色","_fontSize":32,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[117,18,209,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
                <Piece slot={16} name={"num"} size={[54,66]} at={[43.5,-16,0]} tint={[42,246,105]} parts={[{"type":"LabelSDF","slot":17,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"+1","_N$string":"+1","_fontSize":44,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[24,120,14,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
