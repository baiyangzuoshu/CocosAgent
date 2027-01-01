import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_tongyong_gang() {
    return (
        <Piece slot={1} name={"FX_tongyong_gang"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/tongyongg.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/tongyongg.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"guangm"} size={[443,442]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/main/guangm.png#guangm"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
