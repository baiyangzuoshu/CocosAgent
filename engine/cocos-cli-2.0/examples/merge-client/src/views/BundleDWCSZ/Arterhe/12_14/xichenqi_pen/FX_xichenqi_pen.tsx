import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_xichenqi_pen"} size={[432,414]} anchor={[0.4166666666666667,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_pen/StarEmission.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_pen/StarEmission.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"AirBurst"} size={[960,400]} at={[0,8,0]} anchor={[0.5,0.1]} opacity={0} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_pen/Textures/AirBurst.plist#AirBurst_01.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"MouthFlash"} size={[64,20]} at={[0,8,0]} scale={[0.4,0.4]} opacity={0} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_pen/Textures/PortGlow.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
