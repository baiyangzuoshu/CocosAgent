import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_nongmincahan() {
    return (
        <Piece slot={1} name={"nongmincahan"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/OldArt/Animation/mntiao.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/cahan.anim"},{"asset":"ResHRD/OldArt/Animation/mntiao.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"caihan1"} size={[93,153]} scale={[0.776,0.776]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/OldArt/Texture/cahan/caihan1.png#caihan1"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
