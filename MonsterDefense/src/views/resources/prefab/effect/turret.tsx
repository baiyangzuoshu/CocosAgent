import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"turretEffect"} size={[145,221]} at={[0,-21.589,0]} scale={[0.4,0.4]} parts={[{"type":"script:82325WwqUNHg5aG6WfRfdu0","slot":8,"props":{"bodySprite":{"slot":6},"footSprite":{"slot":3}}}]}>
            <Piece slot={2} name={"foot"} size={[248,92]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"resources/texture/turret/foot_1.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"body"} size={[256,256]} at={[0,46.571,0]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"resources/texture/turret/body_1.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
