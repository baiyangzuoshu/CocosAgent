import { Piece } from "@cocos/runtime/web"

export default function View_CBJ3D_Block_zhayao() {
    return (
        <Piece slot={1} name={"zhayao"} size={[115,124]}>
            <Piece slot={2} name={"zhayao-cut"} size={[115,124]} scale={[0.9,0.9]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Item/zhayao-cut.png#zhayao-cut"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"numRed"} size={[26.29,75.3]} tint={[246,20,34]} parts={[{"slot":6,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"1","_N$string":"1","_fontSize":55,"_lineHeight":55,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":7,"type":"LabelOutline","props":{"_color":{"rgba":[80,4,56,255]},"_width":3}}]} />
            <Piece slot={9} name={"num"} size={[26.29,75.3]} tint={[253,253,253]} parts={[{"slot":10,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"1","_N$string":"1","_fontSize":55,"_lineHeight":55,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":11,"type":"LabelOutline","props":{"_color":{"rgba":[0,0,0,255]},"_width":3}}]} />
        </Piece>
    )
}
