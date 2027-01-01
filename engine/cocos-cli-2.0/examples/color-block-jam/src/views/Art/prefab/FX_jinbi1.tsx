import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_jinbi1() {
    return (
        <Piece slot={1} name={"FX_jinbi1"} size={[0,0]} parts={[{"slot":11,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/jinbi.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/jinbi.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"jinbi01"} size={[180,180]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleHRD/pList/jinbi.plist#jinbi02.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":{"asset":"pList/jinbi"}}}]} />
            <Piece slot={5} name={"saoguang copy"} size={[180,180]} parts={[{"slot":9,"type":"Mask","props":{"_spriteFrame":{"asset":"BundleHRD/pList/jinbi.plist#jinbi02.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={6} name={"t_line_0087"} size={[119,246]} at={[-76.82,53.811,0]} scale={[0.667,0.648]} angle={-35.00099999999999} opacity={100} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResHRD/Art/Texture/1.png#1"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
