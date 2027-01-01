import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_jianzhujuan"} size={[0,0]} at={[157.701,638.594,0]} parts={[{"type":"Animation","slot":5,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/jiazhujuan.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"jinjuan"} size={[41,34]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/jinjuan.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
