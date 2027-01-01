import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"2"} size={[0,0]} parts={[{"type":"Animation","slot":17,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/3/chuxian.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/3/loop.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/3/xiatai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"mask"} size={[200,250]} at={[0,124.5,0]} parts={[{"type":"Mask","slot":15,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto1/baizhezhao.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"shenti"} size={[156,196]} at={[0,-124.5,0]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/2.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"biyan"} size={[82,27]} at={[0,124.5,0]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/2_1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={7} name={"zhengyan"} size={[130,40]} at={[0,124.406,0]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/2_2.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={10} name={"2_3"} size={[54,37]} at={[0,102.5,0]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/2_3.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
