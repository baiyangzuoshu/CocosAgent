import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_loding() {
    return (
        <Piece slot={1} name={"FX_loding"} size={[0,0]} at={[231.403,-533.572,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/loding.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"laoding_nm_000"} size={[178,128]} scale={[-1,1]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/nongmin/laoding_nm_000.png#laoding_nm_000"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
