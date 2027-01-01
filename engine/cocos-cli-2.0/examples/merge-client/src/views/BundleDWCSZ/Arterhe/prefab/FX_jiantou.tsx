import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_jiantou"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/jiantou.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/jiantou.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"arrow02"} size={[47,32]} at={[0,-15.111,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/arrow/arrow02.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"arrow01"} size={[47,30]} at={[0,3.686,0]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/arrow/arrow01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
