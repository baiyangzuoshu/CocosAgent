import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_chongnengzhuangtai"} size={[0,0]} at={[1.068,-200.151,0]} parts={[{"type":"Animation","slot":11,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/cnzt.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/cnzt.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"01"} size={[90,90]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shizhong2/01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"03"} size={[9,38]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shizhong2/03.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"02"} size={[10,30]} anchor={[0.5,0]} parts={[{"type":"Sprite","slot":7,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/shizhong2/02.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
