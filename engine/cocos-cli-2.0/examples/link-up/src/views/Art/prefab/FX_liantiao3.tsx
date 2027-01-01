import { Piece } from "../../../platform/layout"

export default function View_FX_liantiao3() {
    return (
        <Piece slot={1} name={"FX_liantiao3"} size={[0,0]} scale={[0.3,0.5]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/liantiao3.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"shandian_000"} size={[254,36]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResLLK/Art/Texture/shandian/shandian_000.png#shandian_000"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
