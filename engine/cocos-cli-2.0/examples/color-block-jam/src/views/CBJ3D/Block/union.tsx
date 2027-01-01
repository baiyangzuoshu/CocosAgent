import { Piece } from "@cocos/runtime/web"

export default function View_CBJ3D_Block_union() {
    return (
        <Piece slot={1} name={"union"} size={[52,45]} scale={[0.8,0.8]}>
            <Piece slot={2} name={"liankuai_1"} size={[42,110]} scale={[1.5,1.5]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Block/liankuai_1.png#liankuai_1"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"liankuai_2"} size={[108,50]} scale={[1.5,1.5]} active={false} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Block/liankuai_2.png#liankuai_2"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={8} name={"num"} size={[18.91,56.4]} at={[0.369,5.979,0]} parts={[{"slot":9,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"1","_N$string":"1","_fontSize":35,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":10,"type":"LabelOutline","props":{"_color":{"rgba":[0,0,0,255]},"_width":3}}]} />
        </Piece>
    )
}
