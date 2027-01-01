import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_daoju_chuizi2() {
    return (
        <Piece slot={1} name={"FX_daoju_chuizi"} size={[0,0]} at={[-1.945,-71.976,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/chuizi2.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"chuizi_000"} size={[200,200]} scale={[1.5,1.5]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/chuizi2/chuizi2_000.png#chuizi2_000"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
