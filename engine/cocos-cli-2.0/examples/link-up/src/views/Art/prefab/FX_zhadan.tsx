import { Piece } from "../../../platform/layout"

export default function View_FX_zhadan() {
    return (
        <Piece slot={1} name={"FX_zhadan"} size={[0,0]}>
            <Piece slot={2} name={"New Particle"} size={[0,0]} at={[-5.424,-3.592,0]} active={false} parts={[{"slot":3,"type":"ParticleSystem","props":{"_srcBlendFactor":768,"_dstBlendFactor":771,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResLLK/Art/Texture/t_smoke_0200.png#t_smoke_0200"},"_texture":null,"_stopped":false,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":200,"duration":-1,"emissionRate":200,"life":0.3,"lifeVar":0.5,"_startColor":{"rgba":[255,255,255,42]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,0]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":50,"startSizeVar":50,"endSize":20,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[7,7]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0,0]},"speed":10,"speedVar":10,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            <Piece slot={5} name={"zhadan_2"} size={[55,54]} scale={[1.429,1.429]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/zhadan.png#zhadan"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
