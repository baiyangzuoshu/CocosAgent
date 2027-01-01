import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_tongyongtw"} size={[0,0]} at={[102.094,465.634,0]}>
            <Piece slot={2} name={"lizi copy"} size={[0,0]} scale={[0.838,0.838]} parts={[{"type":"ParticleSystem","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/t_point_0340.png"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":200,"duration":-1,"emissionRate":100,"life":0.5,"lifeVar":0.5,"_startColor":{"rgba":[255,143,0,255]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,255]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":30,"startSizeVar":20,"endSize":0,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[7,7]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":40,"speedVar":40,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            <Piece slot={5} name={"tuowei copy"} size={[0,0]} scale={[0.838,0.838]} parts={[{"type":"MotionStreak","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_fadeTime":0.3,"_minSeg":1,"_stroke":50,"_texture":{"asset":"ResDWCSZ/Texture/t_tw_0150.png"},"_color":{"rgba":[255,255,255,255]},"_fastMode":true,"_N$preview":true}}]} />
        </Piece>
    )
}
