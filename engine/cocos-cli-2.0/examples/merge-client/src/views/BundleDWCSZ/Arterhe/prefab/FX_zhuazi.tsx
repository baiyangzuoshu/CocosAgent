import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_zhuazi"} size={[0,0]} parts={[{"type":"Animation","slot":10,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/zhuazi.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"guadian"} size={[0,0]}>
                <Piece slot={3} name={"icon_mrrw06"} size={[227,206]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/icon_mrrw06.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"mrrw_1883"} size={[229,218]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto3/mrrw_1883.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
