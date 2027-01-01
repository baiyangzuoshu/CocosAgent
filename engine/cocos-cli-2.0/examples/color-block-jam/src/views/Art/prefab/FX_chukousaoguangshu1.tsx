import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_chukousaoguangshu1() {
    return (
        <Piece slot={1} name={"FX_chukousaoguangshu1"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/chukouguangshu.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"saoguang copy"} size={[61,135]} parts={[{"slot":6,"type":"Mask","props":{"_spriteFrame":{"asset":"BundleHRD/CBJ/door/out/cks-1.plist#cks-01-1.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"t_tw_0009"} size={[256,242]} at={[0,485.664,0]} angle={180} anchor={[0.5,0]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResHRD/Art/Texture/t_tw_0009.png#t_tw_0009"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
