import { Piece } from "@cocos/runtime/web"

export default function View_Map_Car_point() {
    return (
        <Piece slot={1} name={"point"} size={[0,0]} at={[0,47,0]}>
            <Piece slot={2} name={"p1"} size={[15,5]} at={[0,-30,0]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"p2"} size={[5,35]} at={[0,-51.658,0]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
