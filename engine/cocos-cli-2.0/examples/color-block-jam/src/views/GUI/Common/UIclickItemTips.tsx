import { Piece } from "@cocos/runtime/web"

export default function View_GUI_Common_UIclickItemTips() {
    return (
        <Piece slot={1} name={"UIclickItemTips"} size={[0,0]} at={[48,92,0]} scale={[1.3,1.3]}>
            <Piece slot={2} name={"bg"} size={[233,99]} at={[43.963,6.964,0]} scale={[1,-1]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/shop/19.png#19"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"text"} size={[220,70]} at={[0,-3.992,0]} scale={[1,-1]} tint={[78,87,161]} parts={[{"slot":4,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"道具使用中道具使用中","_N$string":"道具使用中道具使用中","_fontSize":20,"_lineHeight":24,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":2,"_N$cacheMode":0}}]} />
            </Piece>
        </Piece>
    )
}
