import { Piece } from "../../../platform/layout"

export default function View_nongminloding() {
    return (
        <Piece slot={1} name={"nongminloding"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/loding.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"loding1"} size={[186,186]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/loding/loding1.png#loding1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
