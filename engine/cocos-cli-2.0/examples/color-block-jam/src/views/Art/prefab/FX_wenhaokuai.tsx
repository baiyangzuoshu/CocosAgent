import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_wenhaokuai() {
    return (
        <Piece slot={1} name={"FX_wenhaokuai"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/wenhaokuai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"wenhaos_1"} size={[128,128]} scale={[2.048,2.048]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/wenhao/wenhaos_1.png#wenhaos_1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"wenhaos_1 copy"} size={[128,128]} scale={[2.048,2.048]} angle={-132} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/wenhao/wenhaos_1.png#wenhaos_1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
