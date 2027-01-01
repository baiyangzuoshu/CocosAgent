import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_duosejiehuan_shu2() {
    return (
        <Piece slot={1} name={"FX_duosejiehuan_shu2"} size={[0,0]} at={[-387.333,-231.492,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/chukoushu2.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"saoguang copy"} size={[61,257]} parts={[{"slot":6,"type":"Mask","props":{"_spriteFrame":{"asset":"ResHRD/Art/Texture/chukou/cks-04-2.png#cks-04-2"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"tiao"} size={[61,257]} at={[0,-220,0]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/chukou/cks-04-2.png#cks-04-2"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
