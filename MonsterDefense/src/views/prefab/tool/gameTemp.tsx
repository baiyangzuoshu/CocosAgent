import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"gameTuJian"} size={[720,1280]}>
            <Piece slot={2} name={"bg"} size={[720,1688]} opacity={155} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"content"} size={[720,700]} parts={[{"type":"Layout","slot":11,"props":{"_enabled":false,"_layoutSize":{"wh":[720,700]},"_resize":1,"_N$layoutType":2,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":0,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]}>
                <Piece slot={7} name={"viewport"} size={[720,700]} />
                <Piece slot={9} name={"feed_node"} size={[720,0]} at={[0,-350,0]} anchor={[0.5,1]} />
            </Piece>
        </Piece>
    )
}
