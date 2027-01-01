import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_langan_FX_langanR1() {
    return (
        <Piece slot={1} name={"FX_langanLR1"} size={[0,0]} at={[-383.104,139.82,0]} scale={[-1,1]} parts={[{"slot":11,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/langan/LRshen1.anim"},{"asset":"ResHRD/Art/Animation/langan/LRsuo1.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"mask"} size={[347,58]} at={[205.006,5.776,0]} parts={[{"slot":6,"type":"Mask","props":{"_spriteFrame":{"asset":"ResHRD/Art/Texture/langan/zuo01.png#zuo01"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"zuo01"} size={[347,58]} at={[-220.265,0,0]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/langan/zuo01.png#zuo01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={8} name={"zuo02"} size={[117,142]} parts={[{"slot":9,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/langan/zuo02.png#zuo02"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
