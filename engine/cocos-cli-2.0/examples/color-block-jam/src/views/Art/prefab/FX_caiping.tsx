import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_caiping() {
    return (
        <Piece slot={1} name={"FX_caiping"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/caiping.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"caiping"} size={[90,119]} at={[344.61,-879.903,0]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/main/god.png#god"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"xing copy"} size={[0,0]} at={[1,1,0]} parts={[{"slot":4,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResHRD/ui/main/xx.png#xx"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":20,"duration":-1,"emissionRate":20,"life":0.8,"lifeVar":0,"_startColor":{"rgba":[255,255,255,0]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,255]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":3.369999885559082,"startSizeVar":10,"endSize":30,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[50,50]},"_positionType":0,"positionType":0,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":20,"speedVar":10,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            </Piece>
        </Piece>
    )
}
