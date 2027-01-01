import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_zhasuolian() {
    return (
        <Piece slot={1} name={"FX_zhasuolian"} size={[0,0]} at={[79.633,249.195,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/zhasuolian.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"suolian_s1"} size={[128,128]} scale={[1.2,1.2]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/suolian/suolian_s1.png#suolian_s1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"suolian_s1 copy"} size={[128,128]} scale={[1.3,1.3]} angle={135} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/suolian/suolian_s1.png#suolian_s1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
