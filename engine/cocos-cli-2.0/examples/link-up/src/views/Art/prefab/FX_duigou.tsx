import { Piece } from "../../../platform/layout"

export default function View_FX_duigou() {
    return (
        <Piece slot={1} name={"FX_duigou"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/duigou.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"gou1"} size={[74,76]} at={[0.607,-1.214,0]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/duigou/gou1.png#gou1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"gou3"} size={[74,76]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResLLK/Art/Texture/duigou/gou3.png#gou3"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
