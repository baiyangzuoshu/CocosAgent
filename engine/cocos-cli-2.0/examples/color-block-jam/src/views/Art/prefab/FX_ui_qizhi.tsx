import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_qizhi() {
    return (
        <Piece slot={1} name={"FX_ui_qizhi"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/qizhi.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"qizhi"} size={[52,82]} anchor={[0.5,0.1]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/qizhi.png#qizhi"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
