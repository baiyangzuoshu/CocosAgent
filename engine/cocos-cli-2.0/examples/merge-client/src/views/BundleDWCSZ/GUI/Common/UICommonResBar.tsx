import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonResBar"} size={[0,0]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[304,-509,0]} />
            <Piece slot={4} name={"root"} size={[-5,200]} parts={[{"type":"Layout","slot":5,"props":{"_layoutSize":{"wh":[-5,200]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":5,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]} />
        </Piece>
    )
}
