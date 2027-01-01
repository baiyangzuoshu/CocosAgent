import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"Shuita_npc"} size={[0,0]} parts={[{"type":"Animation","slot":17,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/stdj.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/styy.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"weiba"} size={[23,38]} at={[-1.105,-41.814,0]} anchor={[0.5,0.9]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shuita/npc/weiba.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"shenti"} size={[66,123]} at={[-0.234,12.224,0]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shuita/npc/shenti.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={8} name={"shou"} size={[65,30]} at={[-2.576,7.507,0]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shuita/npc/shou.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={11} name={"jiao"} size={[62,31]} at={[-1.872,-32.295,0]} parts={[{"type":"Sprite","slot":12,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shuita/npc/jiao.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={14} name={"lian"} size={[50,37]} at={[0.653,40.755,0]} parts={[{"type":"Sprite","slot":15,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shuita/npc/lian.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
