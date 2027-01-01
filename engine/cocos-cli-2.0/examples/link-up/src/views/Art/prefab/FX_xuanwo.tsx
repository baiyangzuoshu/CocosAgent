import { Piece } from "../../../platform/layout"

export default function View_FX_xuanwo() {
    return (
        <Piece slot={1} name={"FX_xuanwo"} size={[0,0]} at={[320.916,-11.854,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/xuanwo.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"xuanwo_1"} size={[103,103]} tint={[183,183,183]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/xuanwo/xuanwo_1.png#xuanwo_1"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"paopao"} size={[0,0]} at={[6.266,5.898,0]} parts={[{"slot":6,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResLLK/Art/Texture/quanquan.png#quanquan"},"_texture":null,"_stopped":false,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":10,"duration":-1,"emissionRate":3,"life":2,"lifeVar":0,"_startColor":{"rgba":[255,255,255,255]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,0]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":3.369999885559082,"startSizeVar":0,"endSize":200,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":-60,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[0,0]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0,0]},"speed":0,"speedVar":0,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
