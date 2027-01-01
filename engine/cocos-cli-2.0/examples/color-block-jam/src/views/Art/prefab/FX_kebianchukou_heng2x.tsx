import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_kebianchukou_heng2x() {
    return (
        <Piece slot={1} name={"FX_kebianchukou_heng2x"} size={[0,0]} scale={[-1,1]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/kebianheng2.anim"},{"asset":"ResHRD/Art/Animation/kebianheng2-open.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"bianck_8"} size={[196,80]} at={[121.197,0,0]} anchor={[1,0.5]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/kebianchukou/bianck_8.png#bianck_8"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"bianck_3"} size={[55,98]} at={[-94.642,0,0]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/kebianchukou/bianck_3.png#bianck_3"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
