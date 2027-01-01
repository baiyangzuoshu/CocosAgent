import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIFeedEffect"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[1000,2000]} active={false} parts={[{"type":"BlockInputEvents","slot":3,"props":{}}]} />
        </Piece>
    )
}
