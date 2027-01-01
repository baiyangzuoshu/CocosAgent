import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_zhadan() {
    return (
        <Piece slot={1} name={"FX_zhadan"} size={[0,0]}>
            <Piece slot={2} name={"bomb_icon_100"} size={[97,110]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/bomb_icon_100.png#bomb_icon_100"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"New Particle"} size={[0,0]} at={[-37.792,53.145,0]} parts={[{"slot":4,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResHRD/Art/Texture/t_point_0400.png#t_point_0400"},"_texture":null,"_stopped":false,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":100,"duration":-1,"emissionRate":100,"life":0.20000000298023224,"lifeVar":0.5,"_startColor":{"rgba":[255,255,255,255]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,214]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":3.369999885559082,"startSizeVar":50,"endSize":30.31999969482422,"endSizeVar":0,"startSpin":-47.369998931884766,"startSpinVar":0,"endSpin":-47.369998931884766,"endSpinVar":-142.11000061035156,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[7,7]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":0,"speedVar":100,"tangentialAccel":-92.11000061035156,"tangentialAccelVar":65.79000091552734,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            </Piece>
        </Piece>
    )
}
