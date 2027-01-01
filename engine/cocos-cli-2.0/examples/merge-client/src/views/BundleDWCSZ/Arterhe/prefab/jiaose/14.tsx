import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"14"} size={[0,0]} parts={[{"type":"Animation","slot":14,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/xiatai.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/chuxian.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/loop.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/xiatai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"mask"} size={[200,250]} at={[0,124.5,0]} parts={[{"type":"Mask","slot":12,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto1/baizhezhao.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"shenti"} size={[169,232]} at={[0,-124.5,0]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/14.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={4} name={"biyan"} size={[70,7]} at={[-7.5,130.5,0]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/14_1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={7} name={"zhengyan"} size={[72,25]} at={[-7.5,130.5,0]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dongwu/14_2.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
