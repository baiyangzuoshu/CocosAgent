import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_shulanwancheng"} size={[0,0]} parts={[{"type":"Animation","slot":20,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/shulanbao.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/shulanbao.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"mask"} size={[256,256]} scale={[1.011,1.011]} parts={[{"type":"Mask","slot":6,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/haixing.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"caiquan"} size={[127,127]} scale={[1.921,1.921]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto1/caiquan.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={8} name={"x1"} size={[60,64]} at={[0,0.621,0]} scale={[0.22,0.22]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/kt (2409).png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={11} name={"x2"} size={[60,64]} at={[0,0.621,0]} scale={[0.22,0.22]} angle={46} parts={[{"type":"Sprite","slot":12,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/kt (2409).png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={14} name={"x3"} size={[60,64]} at={[0,0.621,0]} scale={[0.22,0.22]} angle={-32} parts={[{"type":"Sprite","slot":15,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/kt (2409).png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={17} name={"x4"} size={[60,64]} at={[0,0.621,0]} scale={[0.22,0.22]} angle={31} parts={[{"type":"Sprite","slot":18,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/kt (2409).png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
