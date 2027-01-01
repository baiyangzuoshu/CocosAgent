import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonGameMoreIcon"} size={[0,0]}>
            <Piece slot={2} name={"bg"} size={[750,100]} />
        </Piece>
    )
}
