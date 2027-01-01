import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIMatchPairsElementNode"} size={[382,486]} parts={[{"type":"Button","slot":8,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":0,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":1}}}]}>
            <Piece slot={2} name={"icon"} size={[135,181]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":null,"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"light"} size={[171,215]} at={[0,4,0]} active={false} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/pList/matchPairs.plist#ddp_17.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":{"asset":"BundleDWCSZ/pList/matchPairs.plist"}}}]} />
        </Piece>
    )
}
