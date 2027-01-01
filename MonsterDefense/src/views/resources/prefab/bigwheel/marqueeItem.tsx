import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"marqueeItem"} size={[0,44.1]} at={[0,-22.05,0]} anchor={[0,0.5]} parts={[{"type":"Label","slot":2,"props":{"_useOriginalSize":true,"_string":"","_N$string":"","_fontSize":20,"_lineHeight":35,"_enableWrapText":true,"_N$file":null,"_isSystemFontUsed":true,"_spacingX":0,"_batchAsBitmap":false,"_N$horizontalAlign":0,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
    )
}
