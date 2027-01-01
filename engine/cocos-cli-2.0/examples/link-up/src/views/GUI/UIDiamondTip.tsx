import { Piece } from "../../platform/layout"

export default function View_UIDiamondTip() {
    return (
        <Piece slot={1} name={"UIDiamondTip"} size={[0,0]}>
            <Piece slot={2} name={"tip"} size={[0,0]}>
                <Piece slot={3} name={"bg"} size={[750,92]} parts={[{"slot":8,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/ui/Common/29.png#29"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"text1000"} size={[220,54.4]} parts={[{"slot":5,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"钻石不足哦！","_N$string":"钻石不足哦！","_fontSize":36,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"ResLLK/font/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":6,"type":"LabelOutline","props":{"_color":{"rgba":[0,22,49,255]},"_width":2}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
