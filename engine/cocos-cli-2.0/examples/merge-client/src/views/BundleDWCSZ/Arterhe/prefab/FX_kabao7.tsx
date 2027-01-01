import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_kabao7"} size={[0,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/kabao7.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"guangmangb"} size={[256,256]} scale={[4,4]} tint={[247,114,255]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmangb.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"New Particle"} size={[0,0]} parts={[{"type":"ParticleSystem","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto4/t_point_0340.png"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":200,"duration":-1,"emissionRate":10,"life":2,"lifeVar":0,"_startColor":{"rgba":[204,0,255,163]},"_startColorVar":{"rgba":[15,255,0,255]},"_endColor":{"rgba":[0,201,240,214]},"_endColorVar":{"rgba":[255,0,0,255]},"angle":360,"angleVar":360,"startSize":30,"startSizeVar":50,"endSize":70,"endSizeVar":0,"startSpin":-47.369998931884766,"startSpinVar":0,"endSpin":-47.369998931884766,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[100,100]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":0,"speedVar":190.7899932861328,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
