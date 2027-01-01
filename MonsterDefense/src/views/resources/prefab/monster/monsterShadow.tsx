import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"monsterShadow"} size={[80,28]} parts={[{"type":"script:9ea440ynzRC/5ZBqC+sbsf4","slot":5,"props":{}}]}>
            <Piece slot={2} name={"pic"} size={[144,40]} at={[0,-40,0]} scale={[0.5,0.5]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/game/img_guaishou@2x.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
