import { Piece } from "../../../platform/layout"

export default function View_FX_dianji() {
    return (
        <Piece slot={1} name={"FX_dianji"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/dianji.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"baodian_000"} size={[128,128]} at={[0.073,3.46,0]} scale={[1.5,1.5]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/baodian/baodian_001.png#baodian_001"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
