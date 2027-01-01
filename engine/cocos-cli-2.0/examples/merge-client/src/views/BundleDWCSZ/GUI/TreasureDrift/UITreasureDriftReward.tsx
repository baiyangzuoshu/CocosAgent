import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UITreasureDriftReward"} size={[128,128]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[101,277,0]} />
            <Piece slot={4} name={"content"} size={[100,100]}>
                <Piece slot={5} name={"glowSlot"} size={[164,164]} />
                <Piece slot={7} name={"effectSlot"} size={[0,0]} />
                <Piece slot={9} name={"icon"} size={[128,128]} parts={[{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/commonTips/10003.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                <Piece slot={12} name={"num"} size={[36.82,45]} at={[10,-36.5,0]} anchor={[0,0.5]} parts={[{"type":"LabelSDF","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"15","_N$string":"15","_fontSize":30,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[59,84,128,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
