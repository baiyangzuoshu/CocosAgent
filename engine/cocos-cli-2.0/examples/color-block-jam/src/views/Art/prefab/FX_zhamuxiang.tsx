import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_zhamuxiang() {
    return (
        <Piece slot={1} name={"FX_zhamuxiang"} size={[0,0]} at={[-155.912,247.544,0]} scale={[1.5,1.5]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/zhamuxiang.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"muxiang_01"} size={[128,128]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/muxiang/muxiang_01.png#muxiang_01"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={5} name={"muxiang_01 copy"} size={[128,128]} angle={90} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/muxiang/muxiang_01.png#muxiang_01"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
