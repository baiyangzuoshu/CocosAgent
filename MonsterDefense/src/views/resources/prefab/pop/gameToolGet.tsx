import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"gameToolGet"} size={[720,1280]} parts={[{"type":"script:0eab3Iu0jBNCZxO/OBnOzpg","slot":28,"props":{"isAni":true,"viewport":{"slot":7},"bgNode":{"slot":8},"toolSpr":{"slot":21},"foguang_ske":{"slot":17}}}]}>
            <Piece slot={2} name={"bg"} size={[720,1688]} opacity={155} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"content"} size={[720,700]} parts={[{"type":"Layout","slot":26,"props":{"_enabled":false,"_layoutSize":{"wh":[720,700]},"_resize":1,"_N$layoutType":2,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":0,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]}>
                <Piece slot={7} name={"viewport"} size={[720,700]}>
                    <Piece slot={8} name={"bgNode"} size={[0,0]}>
                        <Piece slot={9} name={"lable_font"} size={[480,50.4]} at={[0,-228.516,0]} parts={[{"type":"Label","slot":10,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"观看完整视频即可获得道具","_N$string":"观看完整视频即可获得道具","_fontSize":40,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"fonts/STYuanti-SC-Bold-03.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
                        <Piece slot={12} name={"img_light"} size={[648,648]} parts={[{"type":"Sprite","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/img_light.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Animation","slot":14,"props":{"_defaultClip":{"asset":"AnimationClip/Cover/light.anim"},"_clips":[{"asset":"AnimationClip/Cover/light.anim"}],"playOnLoad":true}}]} />
                        <Piece slot={16} name={"foguang_ske"} size={[456.04122129325157,458.0046800912489]} scale={[0.75,0.75]} parts={[{"type":"ArmatureDisplay","slot":17,"props":{"_armatureName":"foguang","_animationName":"foguang-all","_preCacheMode":0,"_cacheMode":0,"playTimes":-1,"premultipliedAlpha":false,"_armatureKey":"6c4a88b5-d936-4abe-9eb6-768bc61e7707#a2e0e6e5-d005-4113-af87-0aac0abcb262","_accTime":0,"_playCount":0,"_frameCache":null,"_curFrame":null,"_playing":false,"_armatureCache":null,"_N$dragonAsset":{"asset":"spine/getTool/foguang_ske.json"},"_N$dragonAtlasAsset":{"asset":"spine/getTool/foguang_tex.json"},"_N$_defaultArmatureIndex":0,"_N$_animationIndex":1,"_N$_defaultCacheMode":0,"_N$timeScale":1,"_N$debugBones":false,"_N$enableBatch":false}}]} />
                    </Piece>
                    <Piece slot={20} name={"img_spr"} size={[156,158]} parts={[{"type":"Sprite","slot":21,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"resources/texture/prop/prop1.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                </Piece>
                <Piece slot={24} name={"feed_node"} size={[720,0]} at={[0,-350,0]} anchor={[0.5,1]} />
            </Piece>
        </Piece>
    )
}
