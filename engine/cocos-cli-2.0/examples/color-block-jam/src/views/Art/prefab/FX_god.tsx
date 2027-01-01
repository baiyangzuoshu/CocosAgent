import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_god() {
    return (
        <Piece slot={1} name={"FX_god"} size={[0,0]} parts={[{"slot":20,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/jinbi.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/jinbi.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"tongyong_gang"} size={[0,0]} scale={[0.4,0.4]} parts={[{"slot":6,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/tongyongg.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/tongyongg.anim"}],"playOnLoad":true}}]}>
                <Piece slot={3} name={"guangm"} size={[406,399]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/main/guangm.png#guangm"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={8} name={"jinbi01"} size={[81,109]} parts={[{"slot":9,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/god/godicon.png#godicon"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={11} name={"saoguang copy"} size={[81,109]} parts={[{"slot":15,"type":"Mask","props":{"_spriteFrame":{"asset":"ResHRD/ui/god/godicon.png#godicon"},"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.1,"_N$inverted":false}}]}>
                <Piece slot={12} name={"t_line_0087"} size={[119,246]} at={[-76.82,53.811,0]} scale={[0.667,0.648]} angle={-35.00099999999999} opacity={100} parts={[{"slot":13,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResHRD/Art/Texture/2.png#2"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={17} name={"New Particle"} size={[0,0]} parts={[{"slot":18,"type":"ParticleSystem","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_custom":true,"_file":null,"_spriteFrame":{"asset":"ResHRD/ui/main/xx.png#xx"},"_texture":null,"_stopped":false,"playOnLoad":true,"autoRemoveOnFinish":false,"totalParticles":10,"duration":-1,"emissionRate":10,"life":0.5,"lifeVar":0.5,"_startColor":{"rgba":[255,255,255,255]},"_startColorVar":{"rgba":[0,0,0,0]},"_endColor":{"rgba":[255,255,255,0]},"_endColorVar":{"rgba":[0,0,0,0]},"angle":360,"angleVar":360,"startSize":3.369999885559082,"startSizeVar":10,"endSize":20,"endSizeVar":0,"startSpin":0,"startSpinVar":0,"endSpin":0,"endSpinVar":0,"sourcePos":{"xy":[0,0]},"posVar":{"xy":[60,60]},"_positionType":1,"positionType":1,"emitterMode":0,"gravity":{"xy":[0.25,0.8600000143051147]},"speed":0,"speedVar":0,"tangentialAccel":0,"tangentialAccelVar":0,"radialAccel":0,"radialAccelVar":0,"rotationIsDir":false,"startRadius":0,"startRadiusVar":0,"endRadius":0,"endRadiusVar":0,"rotatePerS":0,"rotatePerSVar":0,"_N$preview":true}}]} />
        </Piece>
    )
}
