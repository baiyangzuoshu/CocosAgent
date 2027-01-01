import { Piece } from "../../../platform/layout"

export default function View_nongmin() {
    return (
        <Piece slot={1} name={"nongmin"} size={[0,0]}>
            <Piece slot={2} name={"nongmincahan"} size={[0,0]} />
            <Piece slot={4} name={"nongmintiao"} size={[0,0]} />
        </Piece>
    )
}
