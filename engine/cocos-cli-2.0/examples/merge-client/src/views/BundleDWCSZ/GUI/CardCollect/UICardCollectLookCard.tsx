import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICardCollectLookCard"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={125} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"root"} size={[0,0]}>
                <Piece slot={7} name={"touchNode"} size={[1000,2000]} />
                <Piece slot={9} name={"itemNode"} size={[0,0]} at={[2,4,0]} />
                <Piece slot={11} name={"desc"} size={[370,85.09]} at={[0,-312,0]} tint={[228,242,255]} parts={[{"type":"LabelSDF","slot":12,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"游玩我们的游戏有机会获得卡牌！","_N$string":"游玩我们的游戏有机会获得卡牌！","_fontSize":36,"_lineHeight":26,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":3,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[59,84,128,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
