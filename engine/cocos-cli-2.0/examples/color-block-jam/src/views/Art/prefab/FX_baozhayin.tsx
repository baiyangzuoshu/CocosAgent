import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_baozhayin() {
    return (
        <Piece slot={1} name={"FX_baozhayin"} size={[0,0]} at={[-154.968,239.496,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/baozhayin.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"baozhaying"} size={[117,118]} scale={[1.201,1.201]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/baozhaying.png#baozhaying"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
