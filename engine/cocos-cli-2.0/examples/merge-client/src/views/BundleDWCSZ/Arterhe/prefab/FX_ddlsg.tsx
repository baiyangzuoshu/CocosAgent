import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_ddlsg"} size={[0,0]} at={[-80,600,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/hmsg.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/hmsg.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"mask"} size={[81,31]} anchor={[0,0.5]} parts={[{"type":"Mask","slot":6,"props":{"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto6/zhezhaoj.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"saoguangbai"} size={[32,32]} at={[-63.645,0,0]} scale={[0.656,1.728]} angle={-47.260999999999996} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto3/saoguangbai.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
