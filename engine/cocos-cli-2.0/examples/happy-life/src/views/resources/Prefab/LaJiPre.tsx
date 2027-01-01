import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"LaJiPre"} size={[60,60]} parts={[{"type":"script:c1e79y2vWdIva1+gXAOnXnl","slot":5,"props":{"Icon":{"slot":2}}},{"type":"Button","slot":6,"props":{"duration":0.1,"zoomScale":1.05,"clickEvents":[{"clickEvent":{"target":{"slot":1},"component":"","_componentId":"c1e79y2vWdIva1+gXAOnXnl","handler":"Btn_PickingGarbage","customEventData":""}}],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":3,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":null}}]}>
            <Piece slot={2} name={"icon"} size={[160,160]} scale={[0.4,0.4]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"resources/texture/goods/Waste_BingQiLinQianTong.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
