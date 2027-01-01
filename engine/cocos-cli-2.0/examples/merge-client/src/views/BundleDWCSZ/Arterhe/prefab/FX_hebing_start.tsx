import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_hebing_start"} size={[0,0]} parts={[{"type":"Animation","slot":5,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/hebingstart.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/hebingstart.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"t_gq_0114"} size={[124,124]} opacity={0} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/t_gq_0114.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
