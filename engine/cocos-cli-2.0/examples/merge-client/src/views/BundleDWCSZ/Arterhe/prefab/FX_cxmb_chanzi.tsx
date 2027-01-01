import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_cxmb_chanzi"} size={[0,0]} parts={[{"type":"Animation","slot":5,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/chanzi.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/chanzi.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"stgh_icon_czgld"} size={[67,95]} at={[12.436,27.981,0]} anchor={[0.65,0.8]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto3/stgh_icon_czgld.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
