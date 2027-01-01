import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_duosejiehuan_heng3() {
    return (
        <Piece slot={1} name={"FX_duosejiehuan_heng3"} size={[0,0]} at={[-291.096,7.166,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/chukouheng3.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"saoguang copy"} size={[360,80]} parts={[{"slot":6,"type":"Mask","props":{"_spriteFrame":{"asset":"ResHRD/Art/Texture/chukou/ckh-06-3.png#ckh-06-3"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"tiao"} size={[360,80]} at={[322.598,0,0]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/chukou/ckh-06-3.png#ckh-06-3"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
