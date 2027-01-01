import { Piece } from "@cocos/runtime/web"

export default function View_ResSSCW_Effect_prefab_FX_shouzhi() {
    return (
        <Piece slot={1} name={"FX_shouzhi"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":{"asset":"ResSSCW/Effect/Animation/shouzhi.anim"},"_clips":[{"asset":"ResSSCW/Effect/Animation/shouzhi.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"9"} size={[120,117]} at={[35.751,-35.382,0]} scale={[0.411,0.411]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResSSCW/ui 125/Game/shouzhi.png#shouzhi"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
