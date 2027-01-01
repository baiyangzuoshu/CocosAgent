import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_chaojixingyun"} size={[0,0]} parts={[{"type":"Animation","slot":14,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/cjxy.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/cjxy.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"ttf_tips_cjxy_02"} size={[253,59]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/chaojixingyun/ttf_tips_cjxy_02.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"kuang1 copy"} size={[245,51]} parts={[{"type":"Mask","slot":12,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/chaojixingyun/ttf_tips_cjxy_01.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.5,"_N$inverted":false}}]}>
                <Piece slot={6} name={"sekuai"} size={[315,156]} at={[-157,0,0]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/chaojixingyun/tip_ttf_csbg.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={9} name={"sekuai copy"} size={[315,156]} at={[157,0,0]} parts={[{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/chaojixingyun/tip_ttf_csbg.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
