import { Piece } from "@cocos/runtime/web"

export default function View_ResSSCW_Effect_prefab_FX_ui_zise() {
    return (
        <Piece slot={1} name={"FX_ui_zise"} size={[0,0]} at={[-0.604,21.144,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResSSCW/Effect/Animation/ziguang.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"kuanggg"} size={[130,160]} tint={[207,121,255]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResSSCW/Effect/Texture/kuanggg.png#kuanggg"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"New Particle"} size={[0,0]} parts={[{"slot":6,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"builtin/spark"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":200,"duration":-1,"emissionRate":10,"life":1,"lifeVar":0.5,"_startColor":{"rgba":[230,99,255,249]},"_startColorVar":{"rgba":[180,46,255,198]},"_endColor":{"rgba":[218,170,255,0]},"_endColorVar":{"rgba":[191,148,255,0]},"angle":360,"angleVar":360,"startSize":10,"startSizeVar":50,"endSize":30.31999969482422,"endSizeVar":0,"startSpin":-47.369998931884766,"startSpinVar":0,"endSpin":-47.369998931884766,"endSpinVar":-142.11000061035156,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[40,60]},"_positionType":2,"positionType":2,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":10,"speedVar":10,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
