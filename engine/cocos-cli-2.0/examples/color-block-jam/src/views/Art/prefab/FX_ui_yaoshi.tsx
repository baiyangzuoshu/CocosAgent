import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_yaoshi() {
    return (
        <Piece slot={1} name={"FX_ui_yaoshi"} size={[0,0]} at={[-157.744,243.697,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/yaoshi.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"yaoshi_000"} size={[128,128]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/yaoshi/yaoshi_000.png#yaoshi_000"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
