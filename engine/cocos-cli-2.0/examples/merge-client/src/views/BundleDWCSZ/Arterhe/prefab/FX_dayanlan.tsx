import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_dayanlan"} size={[0,0]} parts={[{"type":"Animation","slot":16,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/dayanfei.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/dayanfeiloop.anim"},{"asset":"BundleDWCSZ/Arterhe/Animation/dayanfeizou.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"shenti"} size={[0,0]}>
                <Piece slot={3} name={"h3"} size={[101,98]} at={[-55.609,-0.846,0]} anchor={[0.95,0.05]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dayanl/l3.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"h4"} size={[198,174]} at={[4.73,27.395,0]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dayanl/l4.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={9} name={"h2"} size={[111,136]} at={[18.305,7.09,0]} anchor={[0.1,0.05]} parts={[{"type":"Sprite","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dayanl/l2.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={12} name={"h1"} size={[106,152]} at={[-80.415,32.602,0]} anchor={[0.8,0.8]} parts={[{"type":"Sprite","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/dayanl/l1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
