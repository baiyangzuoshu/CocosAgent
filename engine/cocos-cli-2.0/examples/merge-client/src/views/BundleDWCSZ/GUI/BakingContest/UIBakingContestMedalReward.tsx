import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIBakingContestMedalReward"} size={[110,130]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[-77,167,0]} />
            <Piece slot={4} name={"icon"} size={[128,128]} at={[0,-2.5,0]} scale={[0.65,0.65]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/pList/synitem1.plist#10014.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":{"asset":"BundleDWCSZ/pList/synitem1.plist"}}}]} />
            <Piece slot={7} name={"mvp"} size={[48,44]} at={[28,28,0]} parts={[{"type":"Sprite","slot":8,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/BakingContest/Common/fgds_icon_mvp.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={10} name={"num"} size={[28.36,36]} at={[17.5,-27,0]} anchor={[0,0.5]} parts={[{"type":"LabelSDF","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"x1","_N$string":"x1","_fontSize":24,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[59,84,128,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
        </Piece>
    )
}
