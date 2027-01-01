import { Piece } from "../../../platform/layout"

export default function View_FX_tbzhadan() {
    return (
        <Piece slot={1} name={"FX_tbzhadan"} size={[0,0]} parts={[{"slot":11,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResLLK/Art/Animation/tubiaozhadan.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"t_point_0094"} size={[64,64]} scale={[1.469,1.469]} tint={[255,89,62]} active={false} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResLLK/Art/Texture/t_point_0094.png#t_point_0094"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"zhadan"} size={[55,54]} parts={[{"slot":9,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResLLK/Art/Texture/zhadan.png#zhadan"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={6} name={"New Particle"} size={[0,0]} at={[-21.706,24.352,0]} parts={[{"slot":7,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"builtin/spark"},"_texture":null,"_stopped":false,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":100,"duration":-1,"emissionRate":100,"life":0.4,"lifeVar":0.5,"_startColor":{"rgba":[255,0,0,163]},"_startColorVar":{"rgba":[0,0,0,198]},"_endColor":{"rgba":[255,255,255,214]},"_endColorVar":{"rgba":[0,0,0,188]},"angle":360,"angleVar":360,"startSize":15,"startSizeVar":10,"endSize":15,"endSizeVar":0,"startSpin":-47.369998931884766,"startSpinVar":0,"endSpin":-47.369998931884766,"endSpinVar":-142.11000061035156,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[0,0]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":10,"speedVar":10,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            </Piece>
        </Piece>
    )
}
