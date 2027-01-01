import { Piece } from "@cocos/runtime/web"

export default function View_GUI_Pay_UIDiamondTip() {
    return (
        <Piece slot={1} name={"UIDiamondTip"} size={[0,0]}>
            <Piece slot={2} name={"tip"} size={[0,0]}>
                <Piece slot={3} name={"bg"} size={[750,100]} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/old/29.png#29"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"text1000"} size={[240,50.4]} tint={[251,253,255]} parts={[{"slot":5,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"钻石不足哦！","_N$string":"钻石不足哦！","_fontSize":40,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
