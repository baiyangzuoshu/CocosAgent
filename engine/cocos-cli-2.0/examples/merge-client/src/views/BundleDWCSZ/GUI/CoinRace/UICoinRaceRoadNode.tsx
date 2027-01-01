import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICoinRaceRoadNode"} size={[136,104]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[189,-245.5,0]} />
            <Piece slot={4} name={"root"} size={[0,0]}>
                <Piece slot={5} name={"road"} size={[136,104]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/CoinRace/Round/jbjs_icon_gk_m01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
