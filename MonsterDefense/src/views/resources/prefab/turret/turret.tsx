import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"turret"} size={[90,90]} tint={[0,0,0]} parts={[{"type":"script:8c0ffeqNExI0ojMkd9+xPu1","slot":10,"props":{"label":null,"paoBody":{"slot":7},"paoFoot":{"slot":5},"pao":{"slot":2}}}]}>
            <Piece slot={2} name={"pao"} size={[145,145]}>
                <Piece slot={3} name={"pao"} size={[300,300]} parts={[{"type":"sp.Skeleton","slot":7,"props":{"paused":false,"defaultSkin":"","defaultAnimation":"","_preCacheMode":0,"_cacheMode":1,"loop":false,"premultipliedAlpha":false,"timeScale":1,"_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_skeletonCache":null,"_animationName":"animation","_animationQueue":[],"_headAniInfo":null,"_playTimes":1,"_isAniComplete":true,"_N$skeletonData":null,"_N$_defaultCacheMode":1,"_N$debugSlots":false,"_N$debugBones":false,"_N$debugMesh":false,"_N$useTint":false,"_N$enableBatch":true}}]}>
                    <Piece slot={4} name={"mouth"} size={[41,41]} at={[0,52,0]} parts={[{"type":"sp.Skeleton","slot":5,"props":{"paused":false,"defaultSkin":"","defaultAnimation":"","_preCacheMode":0,"_cacheMode":0,"loop":false,"premultipliedAlpha":false,"timeScale":1,"_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_skeletonCache":null,"_animationName":"animation","_animationQueue":[],"_headAniInfo":null,"_playTimes":1,"_isAniComplete":true,"_N$skeletonData":null,"_N$_defaultCacheMode":0,"_N$debugSlots":false,"_N$debugBones":false,"_N$debugMesh":false,"_N$useTint":false,"_N$enableBatch":true}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
