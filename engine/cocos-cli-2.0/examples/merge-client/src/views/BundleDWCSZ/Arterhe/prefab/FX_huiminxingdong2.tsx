import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"FX_huiminxingdong2"} size={[0,0]} at={[-12.199,-103.159,0]} parts={[{"type":"Animation","slot":8,"props":{"_defaultClip":null,"_clips":[{"asset":"BundleDWCSZ/Arterhe/Animation/hmxd2.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"guangmang"} size={[256,256]} opacity={200} tint={[255,166,42]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto2/guangmang.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"New Particle"} size={[0,0]} parts={[{"type":"ParticleSystem","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResDWCSZ/Texture/auto6/xx.png"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":20,"duration":-1,"emissionRate":15,"life":1,"lifeVar":0.3,"_startColor":{"rgba":[255,255,255,0]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,214]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":5,"startSizeVar":20,"endSize":10,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[20,20]},"_positionType":1,"positionType":1,"emitterMode":1,"gravity":{"xy":[0,0]},"speed":30,"speedVar":20,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":40,"startRadiusVar":0,"endRadius":80,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
