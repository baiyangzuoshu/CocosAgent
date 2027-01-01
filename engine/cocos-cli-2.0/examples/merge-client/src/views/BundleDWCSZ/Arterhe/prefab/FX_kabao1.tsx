import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_kabao1"} size={[0,0]} parts={[{"type":"Animation","slot":5,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/kabao1.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"guangmangb"} size={[256,256]} scale={[3.104,3.104]} tint={[143,255,85]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmangb.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
