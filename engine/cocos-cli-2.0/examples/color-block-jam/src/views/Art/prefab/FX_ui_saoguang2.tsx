import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_saoguang2() {
    return (
        <Piece slot={1} name={"FX_ui_saoguang2"} size={[0,0]} at={[231.062,-95.464,0]} scale={[0.95,0.95]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/saoguang1.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/saoguang1.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"saoguang"} size={[187,61]} parts={[{"slot":6,"type":"Mask","props":{"_spriteFrame":{"asset":"ResHRD/Art/Texture/zhezhao2.png#zhezhao2"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"t_line_0087"} size={[119,256]} angle={-90} opacity={134} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResHRD/ui/main/t_line_0087.png#t_line_0087"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
