import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"SpineFarming"} size={[0,0]}>
            <Piece slot={2} name={"Spine"} size={[121,137.39]} at={[0,-15,0]} parts={[{"type":"sp.Skeleton","slot":3,"props":{"paused":false,"defaultSkin":"default","defaultAnimation":"farming_ChaYe_C","_preCacheMode":1,"_cacheMode":1,"loop":true,"premultipliedAlpha":true,"timeScale":1,"_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_skeletonCache":null,"_animationName":"farming_ChaYe_C","_animationQueue":[],"_headAniInfo":null,"_playTimes":0,"_isAniComplete":true,"_N$skeletonData":{"asset":"resources/spine/farming/ZhongZhi.json"},"_N$_defaultCacheMode":1,"_N$debugSlots":false,"_N$debugBones":false,"_N$debugMesh":false,"_N$useTint":false,"_N$enableBatch":false}}]} />
        </Piece>
    )
}
