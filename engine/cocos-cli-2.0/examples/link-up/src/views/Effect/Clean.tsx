import { Piece } from "../../platform/layout"

export default function View_Clean() {
    return (
        <Piece slot={1} name={"Clean"} size={[0,0]} parts={[{"slot":9,"type":"Animation","props":{"_defaultClip":null,"_clips":[],"playOnLoad":false}}]}>
            <Piece slot={2} name={"FX_daojutongyong"} size={[0,0]} />
            <Piece slot={4} name={"FX_tubiaoguang"} size={[0,0]} />
            <Piece slot={6} name={"icon"} size={[97,121]} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/ui/tip/8.png#8"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
