import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_xuehua() {
    return (
        <Piece slot={1} name={"FX_xuehua"} size={[0,0]} parts={[{"slot":8,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/xiaxue.anim"}],"playOnLoad":false}}]}>
            <Piece slot={2} name={"icefx_01"} size={[1000,2000]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Animation/icefx_01.png#icefx_01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                <Piece slot={3} name={"xuehua"} size={[0,0]} at={[0,304.453,0]} parts={[{"slot":4,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResHRD/Art/Texture/xuehua-001.png#xuehua-001"},"_texture":null,"_stopped":true,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":20,"duration":-1,"emissionRate":10,"life":5,"lifeVar":0,"_startColor":{"rgba":[255,255,255,80]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,33]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":40,"startSizeVar":30,"endSize":80,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":360,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[300,400]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[10,-40]},"speed":50,"speedVar":0,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
            </Piece>
        </Piece>
    )
}
