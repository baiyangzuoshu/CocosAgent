import { Piece } from "@cocos/runtime/web"

export default function View_GUI_UICommonTip2() {
    return (
        <Piece slot={1} name={"UICommonTip2"} size={[0,0]}>
            <Piece slot={2} name={"tip"} size={[0,0]}>
                <Piece slot={3} name={"bg"} size={[587,57]} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResSSCW/ui 125/Game/29.png#29"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"text"} size={[300.36,50.91]} parts={[{"slot":5,"type":"LabelSDF","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"今日广告次数已达上限 ！","_N$string":"今日广告次数已达上限 ！","_fontSize":28,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"ModuleRes/fonts/3500Chinese.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[255,255,255,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.4,"_N$softness":0.0625}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
