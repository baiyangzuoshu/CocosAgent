import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIAreaUnlockDialogueItem"} size={[750,218]} anchor={[0.5,1]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[0,-153.5,0]} />
            <Piece slot={4} name={"cankao2"} size={[0,0]} at={[0,35,0]} />
            <Piece slot={6} name={"avatar"} size={[174,210]} at={[-264,-122.5,0]}>
                <Piece slot={7} name={"bg"} size={[176,177]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/areaUnlockDialogue/icon_xinshou3.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={10} name={"portrait"} size={[160,210]} at={[1,25,0]} scale={[0.9,0.9]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/guide/kuang_cxrw_tx.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            </Piece>
            <Piece slot={14} name={"nameBg"} size={[138,54]} at={[-263,-195,0]} parts={[{"type":"Sprite","slot":18,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/areaUnlockDialogue/img_mz.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]}>
                <Piece slot={15} name={"name"} size={[122,40]} at={[0,4,0]} parts={[{"type":"LabelSDF","slot":16,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"兔子","_N$string":"兔子","_fontSize":30,"_lineHeight":36,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":1,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[59,84,128,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[0,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
            </Piece>
            <Piece slot={20} name={"leftBubbleSlot"} size={[0,0]} at={[-182,-188,0]} parts={[{"type":"Widget","slot":21,"props":{"_enabled":false,"alignMode":0,"_target":null,"_alignFlags":9,"_left":193,"_right":129,"_top":-5.090999999999994,"_bottom":-10,"_verticalCenter":0,"_horizontalCenter":0,"_isAbsLeft":true,"_isAbsRight":true,"_isAbsTop":true,"_isAbsBottom":true,"_isAbsHorizontalCenter":true,"_isAbsVerticalCenter":true,"_originalWidth":496,"_originalHeight":193}}]} />
            <Piece slot={23} name={"rightBubbleSlot"} size={[0,0]} at={[359,-188,0]} parts={[{"type":"Widget","slot":24,"props":{"_enabled":false,"alignMode":0,"_target":null,"_alignFlags":9,"_left":193,"_right":129,"_top":-5.090999999999994,"_bottom":-10,"_verticalCenter":0,"_horizontalCenter":0,"_isAbsLeft":true,"_isAbsRight":true,"_isAbsTop":true,"_isAbsBottom":true,"_isAbsHorizontalCenter":true,"_isAbsVerticalCenter":true,"_originalWidth":496,"_originalHeight":193}}]} />
        </Piece>
    )
}
