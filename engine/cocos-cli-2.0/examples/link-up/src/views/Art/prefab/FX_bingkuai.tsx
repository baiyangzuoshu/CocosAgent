import { Piece } from "../../../platform/layout"

export default function View_FX_bingkuai() {
    return (
        <Piece slot={1} name={"FX_bingkuai"} size={[0,0]} at={[3.418,2.278,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/bingkuai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"bingkuai_1s"} size={[200,200]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/bingkuai/bingkuai_2s.png#bingkuai_2s"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"baiyan_002"} size={[86,86]} tint={[102,191,222]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResLLK/Art/Texture/baiyan2/baiyan_002.png#baiyan_002"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
