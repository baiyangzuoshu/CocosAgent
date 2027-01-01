import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_baozha() {
    return (
        <Piece slot={1} name={"FX_ui_baozha"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/baozha.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/baozha.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"baozha_000"} size={[128,128]} scale={[2,2]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/baozha/baozha_000.png#baozha_000"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
