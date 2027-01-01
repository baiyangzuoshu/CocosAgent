import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"miniLock"} size={[255,292]} parts={[{"type":"Button","slot":11,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":3,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":1}}}]}>
            <Piece slot={2} name={"bg"} size={[300,45]} at={[0,-99.167,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/prefab/zjm_icon_ttfdb.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"text"} size={[280,40]} at={[0,-99.409,0]} parts={[{"type":"LabelSDF","slot":6,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"再完成X个任务后解锁该地块","_N$string":"再完成X个任务后解锁该地块","_fontSize":22,"_lineHeight":40,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":0,"_N$verticalAlign":0,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[255,255,255,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.4,"_N$softness":0.0625}}]} />
            <Piece slot={8} name={"lock"} size={[108,107]} at={[0,-35.833,0]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/prefab/zjm_icon_lock012.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
