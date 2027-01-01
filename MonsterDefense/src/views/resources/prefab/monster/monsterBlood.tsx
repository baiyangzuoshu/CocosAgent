import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"monsterBlood"} size={[80,28]} parts={[{"type":"script:1f820/J3cpCCKVB7ilFYspS","slot":5,"props":{"ArmatureDisplay":{"slot":3}}}]}>
            <Piece slot={2} name={"pic"} size={[44,18]} at={[0,-30,0]} parts={[{"type":"ArmatureDisplay","slot":3,"props":{"_armatureName":"monsterblood","_animationName":"monsterblood","_preCacheMode":0,"_cacheMode":0,"playTimes":-1,"premultipliedAlpha":false,"_armatureKey":"887ca892-0194-4397-ac36-3fe7474b20bd#9f7f0836-bf4d-4dba-9221-1ca4ee12fd4f","_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_playing":false,"_armatureCache":null,"_N$dragonAsset":{"asset":"spine/blood/monsterblood_ske.json"},"_N$dragonAtlasAsset":{"asset":"spine/blood/monsterblood_tex.json"},"_N$_defaultArmatureIndex":0,"_N$_animationIndex":1,"_N$_defaultCacheMode":0,"_N$timeScale":1,"_N$debugBones":false,"_N$enableBatch":false}}]} />
        </Piece>
    )
}
