import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"monster"} size={[125,125]} at={[-195,130,0]} parts={[{"type":"script:a8103bjkxFIqZn4VUhkhv1x","slot":5,"props":{"monsterSpine":{"slot":3}}}]}>
            <Piece slot={2} name={"pic"} size={[70.25,72.5]} parts={[{"type":"ArmatureDisplay","slot":3,"props":{"_armatureName":"lv1","_animationName":"lv1","_preCacheMode":0,"_cacheMode":0,"playTimes":-1,"premultipliedAlpha":false,"_armatureKey":"b586a41e-6e8d-4148-8263-7d0128d29b40#5f33333a-f1a5-413c-b7b1-0ff9b5954427","_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_playing":false,"_armatureCache":null,"_N$dragonAsset":{"asset":"resources/spine/monster/monster_ske.json"},"_N$dragonAtlasAsset":{"asset":"resources/spine/monster/monster_tex.json"},"_N$_defaultArmatureIndex":7,"_N$_animationIndex":1,"_N$_defaultCacheMode":0,"_N$timeScale":1,"_N$debugBones":false,"_N$enableBatch":true}}]} />
        </Piece>
    )
}
