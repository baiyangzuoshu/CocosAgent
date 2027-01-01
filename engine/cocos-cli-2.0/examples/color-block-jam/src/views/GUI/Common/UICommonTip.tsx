import { Piece } from "@cocos/runtime/web"

export default function View_GUI_Common_UICommonTip() {
    return (
        <Piece slot={1} name={"UICommonTip"} size={[0,0]}>
            <Piece slot={2} name={"bg"} size={[750,100]} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/old/29.png#29"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"text"} size={[315,60.48]} parts={[{"slot":4,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"道具使用中，请稍等","_N$string":"道具使用中，请稍等","_fontSize":35,"_lineHeight":48,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":5,"type":"LabelOutline","props":{"_enabled":false,"_color":{"rgba":[53,63,148,255]},"_width":2}}]} />
            </Piece>
        </Piece>
    )
}
