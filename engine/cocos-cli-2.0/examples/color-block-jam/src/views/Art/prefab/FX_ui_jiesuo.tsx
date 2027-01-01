import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_ui_jiesuo() {
    return (
        <Piece slot={1} name={"FX_ui_jiesuo"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/jiesuo_loop.anim"},{"asset":"ResHRD/Art/Animation/jiesuo.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"suo_02"} size={[58,59]} at={[-0.737,-9.215,0]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/suo/suo_02.png#suo_02"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"suo_01"} size={[39,28]} at={[1.843,15.675,0]} anchor={[0.5,0.2]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/suo/suo_01.png#suo_01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
