import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_shouzhi() {
    return (
        <Piece slot={1} name={"FX_ui_shouzhi"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/shouzhi.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/shouzhi.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"shou_01"} size={[120,117]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/shouzhi/shou_01.png#shou_01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
