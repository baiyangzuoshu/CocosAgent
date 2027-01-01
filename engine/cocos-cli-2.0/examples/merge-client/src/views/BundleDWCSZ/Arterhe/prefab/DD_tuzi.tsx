import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"DD_tuzi"} size={[0,0]} at={[116.807,466.72,0]} parts={[{"type":"Animation","slot":11,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/chuxian.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/loop.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/xiatai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"tuzi"} size={[136,216]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/tuzi/tuzi.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"tuyan1"} size={[76,16]} at={[0,92.53,0]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/tuzi/tuyan1.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                <Piece slot={6} name={"tuyan2"} size={[76,16]} at={[0,92.53,0]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/tuzi/tuyan2.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
