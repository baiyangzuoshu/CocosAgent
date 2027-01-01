import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIBakingContestBaguette"} size={[67,235]} anchor={[0.5,0]}>
            <Piece slot={2} name={"swingPivot"} size={[0,0]} at={[0,235,0]}>
                <Piece slot={3} name={"FX_fagun"} size={[0,0]} at={[0,-235,0]} parts={[{"type":"Animation","slot":19,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/12_14/Animation/kenmianbao.anim"}],"playOnLoad":false}}]}>
                    <Piece slot={4} name={"mask"} size={[66,235]} at={[0,117.743,0]} parts={[{"type":"Mask","slot":8,"props":{"_spriteFrame":null,"_type":0,"_segments":64,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                        <Piece slot={5} name={"fgds_icon_fg5"} size={[55,235]} parts={[{"type":"Sprite","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/fgds_icon_fg5.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    </Piece>
                    <Piece slot={10} name={"qiekou"} size={[55,44]} at={[0,16.877,0]} scale={[1.082,1.082]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/qiekou.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={13} name={"suipian1"} size={[129,34]} at={[0,-8.055,0]} scale={[0.392,1]} parts={[{"type":"Sprite","slot":14,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/suipian/suipian1.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                    <Piece slot={16} name={"panzi"} size={[129,34]} at={[0,-122.65,0]} parts={[{"type":"Sprite","slot":17,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/Arterhe/12_14/Texture/suipian/suipian1.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
