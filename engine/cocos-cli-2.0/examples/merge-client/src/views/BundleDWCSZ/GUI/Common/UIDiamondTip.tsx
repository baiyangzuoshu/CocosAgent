import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIDiamondTip"} size={[0,0]}>
            <Piece slot={2} name={"tip"} size={[0,0]}>
                <Piece slot={3} name={"bg"} size={[682,73]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/Bg/common_pic_tips_bg01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"text1000"} size={[193.45,57]} at={[0,4,0]} parts={[{"type":"LabelSDF","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"钻石不足哦","_N$string":"钻石不足哦","_fontSize":38,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[216,129,36,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
