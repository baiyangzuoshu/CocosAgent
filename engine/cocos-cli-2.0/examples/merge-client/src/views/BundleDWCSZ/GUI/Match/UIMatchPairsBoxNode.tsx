import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIMatchPairsBoxNode"} size={[100,100]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[111,-359.5,0]} />
            <Piece slot={4} name={"clickBtn"} size={[100,100]} parts={[{"type":"Button","slot":5,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":0,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":4}}}]} />
            <Piece slot={7} name={"icon"} size={[100,100]} scale={[0.8,0.8]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/pList/synitem3.plist#1.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":{"asset":"BundleDWCSZ/pList/synitem3.plist"}}}]} />
            <Piece slot={10} name={"num"} size={[29.45,36]} at={[0,-48,0]} tint={[108,53,20]} parts={[{"type":"LabelSDF","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"40","_N$string":"40","_fontSize":24,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[160,62,10,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            <Piece slot={13} name={"received"} size={[61,52]} scale={[0.6,0.6]} parts={[{"type":"Sprite","slot":14,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/commonTips/common_icon_gou.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
