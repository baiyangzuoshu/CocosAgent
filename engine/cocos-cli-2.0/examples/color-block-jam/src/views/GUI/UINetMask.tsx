import { Piece } from "@cocos/runtime/web"

export default function View_GUI_UINetMask() {
    return (
        <Piece slot={1} name={"UINetMask"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={200} tint={[0,0,0]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"slot":4,"type":"BlockInputEvents","props":{}}]} />
            <Piece slot={6} name={"star"} size={[81,80]} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Item/star_icon_100.png#star_icon_100"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
