import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"monsterHp"} size={[50,9]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/game/bg_xuetiao@2x.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"ProgressBar","slot":6,"props":{"_N$totalLength":48,"_N$barSprite":{"slot":3},"_N$mode":0,"_N$progress":1,"_N$reverse":false}},{"type":"script:26ca1g5fM5OCL/7uTQtgq1+","slot":7,"props":{"hp":{"slot":6}}}]}>
            <Piece slot={2} name={"bar"} size={[48,7]} at={[-24,0,0]} anchor={[0,0.5]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/game/img_xtjindu@2x.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
