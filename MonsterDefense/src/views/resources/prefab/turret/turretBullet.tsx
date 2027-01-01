import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"turretBullet"} size={[22,68]} parts={[{"type":"script:4aaa4accOJH2ZynSNQIzBF6","slot":8,"props":{"bulletPic":{"slot":3},"bulletSpine":{"slot":6}}}]}>
            <Piece slot={2} name={"pic"} size={[22,68]} active={false} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":null,"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"spine"} size={[102,101]} active={false} parts={[{"type":"sp.Skeleton","slot":6,"props":{"paused":false,"defaultSkin":"","defaultAnimation":"","_preCacheMode":0,"_cacheMode":0,"loop":false,"premultipliedAlpha":false,"timeScale":1,"_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_skeletonCache":null,"_animationName":"animation","_animationQueue":[],"_headAniInfo":null,"_playTimes":1,"_isAniComplete":true,"_N$skeletonData":null,"_N$_defaultCacheMode":0,"_N$debugSlots":false,"_N$debugBones":false,"_N$debugMesh":false,"_N$useTint":false,"_N$enableBatch":true}}]} />
        </Piece>
    )
}
