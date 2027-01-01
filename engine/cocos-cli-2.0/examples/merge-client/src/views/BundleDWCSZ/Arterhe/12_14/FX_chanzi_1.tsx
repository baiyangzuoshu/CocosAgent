import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_chanzi_1"} size={[0,0]} at={[57.65,-72.125,0]} parts={[{"type":"Animation","slot":5,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/12_14/Animation/tiegao.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/12_14/Animation/tiegao.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"chanzi"} size={[111,118]} at={[69.163,16.381,0]} anchor={[0.2,0.2]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/10010.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
