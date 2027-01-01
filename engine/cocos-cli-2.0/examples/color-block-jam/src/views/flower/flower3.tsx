import { Piece } from "@cocos/runtime/web"

export default function View_flower_flower3() {
    return (
        <Piece slot={1} name={"bread3"} size={[236,118]} tint={[208,239,20]}>
            <Piece slot={2} name={"wall"} size={[0,0]}>
                <Piece slot={3} name={"zhixiang1"} size={[256,141]} at={[0.047,9.395,0]} scale={[1,0.95]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/plist/huaduodikuai_1.plist#zong02_2"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":{"asset":"ResHRD/plist/huaduodikuai_1"}}}]} />
            </Piece>
            <Piece slot={7} name={"num"} size={[26.29,56.4]} at={[-1.864,19.678,0]} parts={[{"slot":8,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"1","_N$string":"1","_fontSize":55,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":9,"type":"LabelOutline","props":{"_color":{"rgba":[0,0,0,255]},"_width":3}}]} />
            <Piece slot={11} name={"rect"} size={[0,0]} active={false}>
                <Piece slot={12} name={"box1"} size={[118,118]} at={[-58,10,0]} parts={[{"slot":13,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={15} name={"box2"} size={[118,118]} at={[60,10,0]} parts={[{"slot":16,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={19} name={"point"} size={[100,100]} at={[-1,4,0]} scale={[0.7,0.7]} active={false} parts={[{"slot":20,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
