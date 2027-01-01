import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_tongyongguang"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":{"asset":"BundleDWCSZ/Arterhe/Animation/tongyongg.anim"},"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/tongyongg.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"guangmang"} size={[256,256]} scale={[2.374,2.374]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmang.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"New Particle"} size={[0,0]} parts={[{"type":"ParticleSystem","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto6/xx.png"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":200,"duration":-1,"emissionRate":3,"life":0.6,"lifeVar":0,"_startColor":{"rgba":[255,255,255,255]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,169]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":10,"startSizeVar":0,"endSize":40,"endSizeVar":20,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[200,200]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0,0]},"speed":0,"speedVar":0,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
