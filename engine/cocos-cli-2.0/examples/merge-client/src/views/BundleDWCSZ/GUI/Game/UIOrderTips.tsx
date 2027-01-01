import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIOrderTips"} size={[0,0]}>
            <Piece slot={2} name={"bg"} size={[750,1690]} parts={[{"type":"BlockInputEvents","slot":3,"props":{}}]} />
            <Piece slot={5} name={"main"} size={[570,232]} at={[0,371.193,0]}>
                <Piece slot={6} name={"1"} size={[578,213]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/pList/juese.plist#16_1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":{"asset":"BundleDWCSZ/pList/juese.plist"}}},{"type":"Button","slot":8,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":0,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":6}}}]} />
                <Piece slot={10} name={"sImg"} size={[58,39]} at={[208.249,118.124,0]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/commonTips/common_pic_qparrow1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
