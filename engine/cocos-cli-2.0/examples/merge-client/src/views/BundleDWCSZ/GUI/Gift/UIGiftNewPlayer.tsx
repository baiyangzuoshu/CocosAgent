import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIGiftNewPlayer"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={122} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"root"} size={[0,0]}>
                <Piece slot={7} name={"bg"} size={[1000,2000]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/Bg/xsbj.jpg"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={10} name={"cowEffectNode"} size={[0,0]} at={[-180.5,-232,0]} scale={[0.93,0.93]} />
                <Piece slot={12} name={"boxEffectNode"} size={[0,0]} at={[113.906,-301.327,0]} />
                <Piece slot={14} name={"title"} size={[549,210]} at={[1.5,528.5,0]} parts={[{"type":"Sprite","slot":15,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/Gift/newPlayer/xsdlb_pic_title01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={17} name={"desc"} size={[397.09,76.36]} at={[0,-566.5,0]} parts={[{"type":"LabelSDF","slot":18,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"连续点击来打开礼物！","_N$string":"连续点击来打开礼物！","_fontSize":42,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[205,118,55,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.1,"_N$softness":0.0625}}]} />
                <Piece slot={20} name={"cxxb_icon_xs_sz"} size={[114,118]} at={[159.385,-433.882,0]} parts={[{"type":"Sprite","slot":21,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/Gift/newPlayer/cxxb_icon_xs_sz.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
