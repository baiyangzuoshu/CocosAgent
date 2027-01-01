import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_xylw"} size={[0,0]} parts={[{"type":"Animation","slot":14,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/xylw.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/xylw.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"guangyun"} size={[522,240]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/xylw/guangyun.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"zi"} size={[323,97]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/xylw/zi.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={8} name={"mask"} size={[319,89]} parts={[{"type":"Mask","slot":12,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/xylw/zhezhaoz.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={9} name={"t_line_0102"} size={[128,103]} at={[-205.282,0,0]} angle={-114.99999999999999} opacity={200} parts={[{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/t_line_0102.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
