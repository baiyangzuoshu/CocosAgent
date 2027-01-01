import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_kongtouTip() {
    return (
        <Piece slot={1} name={"FX_kongtouTip"} size={[0,0]} parts={[{"slot":12,"type":"Animation","props":{"_defaultClip":{"asset":"ResHRD/Art/Animation/tongyongg.anim"},"_clips":[{"asset":"ResHRD/Art/Animation/tongyongg.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"lastWin"} size={[0,0]} parts={[{"slot":7,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/ziti.anim"}],"playOnLoad":false}}]}>
                <Piece slot={3} name={"tip"} size={[308.94,64.7]} tint={[255,247,127]} parts={[{"slot":4,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"3连胜奖励！","_N$string":"3连胜奖励！","_fontSize":54,"_lineHeight":45,"_enableWrapText":true,"_N$file":{"asset":"ResHRD/ui/old/yl.ttf"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":0,"_N$verticalAlign":0,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}},{"slot":5,"type":"LabelOutline","props":{"_color":{"rgba":[220,68,27,255]},"_width":4}}]} />
            </Piece>
            <Piece slot={9} name={"guangm"} size={[443,442]} parts={[{"slot":10,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/main/guangm.png#guangm"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
