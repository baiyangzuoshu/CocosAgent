import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_vs"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/12_14/Animation/VS.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"mask"} size={[94,71]} parts={[{"type":"Mask","slot":6,"props":{"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/fgds_pic_vs.png"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={3} name={"t_line_0158"} size={[256,64]} at={[-80.926,-21.684,0]} angle={-75.00000000000001} opacity={150} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/t_line_0158.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
