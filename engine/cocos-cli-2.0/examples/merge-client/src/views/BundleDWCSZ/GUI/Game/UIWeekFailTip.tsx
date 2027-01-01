import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIWeekFailTip"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={125} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"bg"} size={[0,0]}>
                <Piece slot={7} name={"effect"} size={[227,206]} parts={[{"type":"Sprite","slot":8,"props":{"_enabled":false,"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":null,"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={10} name={"title_ttf_xxdzz"} size={[370,95]} at={[0,363.835,0]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/TaskDetail/title_ttf_xxdzz.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={13} name={"title"} size={[560,48]} at={[0,235.287,0]} tint={[237,199,132]} parts={[{"type":"LabelSDF","slot":14,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"我们未完成上周目标，失去了一个脚印！","_N$string":"我们未完成上周目标，失去了一个脚印！","_fontSize":32,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":3,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[50,117,207,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
                <Piece slot={16} name={"title"} size={[560,69]} at={[0,-359.793,0]} parts={[{"type":"LabelSDF","slot":17,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"点击空白处关闭","_N$string":"点击空白处关闭","_fontSize":46,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":3,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[50,117,207,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
