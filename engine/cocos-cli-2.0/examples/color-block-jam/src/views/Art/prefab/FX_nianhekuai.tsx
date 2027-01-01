import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_nianhekuai() {
    return (
        <Piece slot={1} name={"FX_nianhekuai"} size={[0,0]} at={[-79.5,136.909,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/nianhekuai.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"nianhe_01"} size={[102,106]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/nianhe_01.png#nianhe_01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
