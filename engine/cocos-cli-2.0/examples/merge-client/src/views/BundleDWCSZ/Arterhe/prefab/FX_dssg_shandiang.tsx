import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_dssg_shandiang"} size={[0,0]} parts={[{"type":"Animation","slot":10,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/waimaisdg.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/waimaisdg.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"guadian"} size={[0,0]}>
                <Piece slot={3} name={"guangmangb"} size={[256,256]} opacity={0} tint={[0,153,255]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmangb.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"shandian_000"} size={[64,85]} at={[-1.885,29.147,0]} scale={[1.506,1.506]} opacity={0} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shandian/shandian_000.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
