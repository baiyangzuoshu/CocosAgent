import { Piece } from "@cocos/runtime/web"

export default function View_ResSSCW_Effect_prefab_nongmin_idle() {
    return (
        <Piece slot={1} name={"nongmin_idle"} size={[0,0]} parts={[{"slot":5,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResSSCW/Effect/Animation/nongminidle.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"nongminidle1"} size={[166,251]} scale={[-1,1]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResSSCW/Effect/Texture/nongmin/nongminidle1.png#nongminidle1"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
        </Piece>
    )
}
