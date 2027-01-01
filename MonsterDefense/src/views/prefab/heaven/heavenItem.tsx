import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"heavenItem"} size={[54,70]} parts={[{"type":"script:3b9efP+rSJAmarFKQ0l6qP1","slot":2,"props":{"isAni":true}},{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/btn_lucky money@2x.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Button","slot":4,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[{"clickEvent":{"target":{"slot":1},"component":"","_componentId":"3b9efP+rSJAmarFKQ0l6qP1","handler":"clickBtn","customEventData":""}}],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":3,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":null}}]} />
    )
}
