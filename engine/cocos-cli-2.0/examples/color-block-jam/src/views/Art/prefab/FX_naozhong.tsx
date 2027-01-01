import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_naozhong() {
    return (
        <Piece slot={1} name={"FX_naozhong"} size={[0,0]} at={[-243.382,-632.985,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/naozhong.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"naozhong_000"} size={[97,103]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/naozhong/naozhong_000.png#naozhong_000"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
