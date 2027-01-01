import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_qipaogoumai"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/qipaogoumai.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/qipaogoumai.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"guangmangb"} size={[256,256]} anchor={[0.5,0.47]} opacity={120} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmangb.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"t_gq_0114"} size={[124,124]} scale={[1.505,1.505]} opacity={60} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/t_gq_0114.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
