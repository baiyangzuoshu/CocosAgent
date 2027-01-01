import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UITreasureDriftCard"} size={[220,135]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[97.5,340.5,0]} />
            <Piece slot={4} name={"bg"} size={[204,158]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/TreasureDrift/Main/qebhd_02.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={7} name={"rewards"} size={[100,100]} at={[0,63.5,0]} tint={[255,245,222]} parts={[{"type":"Layout","slot":8,"props":{"_layoutSize":{"wh":[100,100]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[100,100]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":0,"_N$spacingY":10,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":true}}]} />
        </Piece>
    )
}
