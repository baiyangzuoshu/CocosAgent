import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"mao_4"} size={[0,0]} scale={[0.85,0.85]} parts={[{"type":"Animation","slot":23,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/mao_chuxian.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/mao_loop.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/mao_xiatai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"caiguang"} size={[254,256]} at={[0,97.971,0]} scale={[1.282,1.282]} opacity={0} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/caiguang.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"mask"} size={[220,250]} at={[0,124.5,0]} parts={[{"type":"Mask","slot":15,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto1/baizhezhao.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={6} name={"shenti"} size={[154,191]} at={[0,-124.5,0]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/24.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={7} name={"biyan"} size={[95,35]} at={[4.5,118.5,0]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/24_1.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                    <Piece slot={10} name={"zhengyan"} size={[99,35]} at={[2.5,118.5,0]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/24_2.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                </Piece>
            </Piece>
            <Piece slot={17} name={"hudie00"} size={[35,38]} at={[-88.467,156.868,0]} scale={[-1,1]} opacity={0} parts={[{"type":"Sprite","slot":18,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/hudie/hudie00.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={20} name={"hudie00 copy"} size={[35,38]} at={[99.154,77.013,0]} opacity={0} tint={[255,158,0]} parts={[{"type":"Sprite","slot":21,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/hudie/hudie00.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
