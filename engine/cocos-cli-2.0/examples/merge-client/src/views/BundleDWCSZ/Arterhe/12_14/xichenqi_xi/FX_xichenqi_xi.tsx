import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_xichenqi_xi"} size={[432,414]} anchor={[0.4166666666666667,0]} parts={[{"type":"Animation","slot":7,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_xi/SuctionLoop.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_xi/SuctionLoop.anim"},{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_xi/SuctionEnd.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"guadian"} size={[0,0]} at={[0,8,0]}>
                <Piece slot={3} name={"WindRibbon"} size={[960,400]} anchor={[0.5,0.1]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/xichenqi_xi/Textures/OreIntake.plist#OreIntake_01.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
