import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_xinkasg"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/xksg.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"mask"} size={[381,462]} parts={[{"type":"Mask","slot":6,"props":{"_spriteFrame":{"asset":"ResDWCSZ/ui/CardCollect/Component/CardItem/card_kczt_cp17.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"saoguangbai"} size={[32,32]} at={[-136.958,85.581,0]} scale={[1.92,16.936]} angle={-32} opacity={100} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto3/saoguangbai.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
