import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIMatchPairsResult"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={125} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"root"} size={[0,0]}>
                <Piece slot={7} name={"closeNode"} size={[1000,2000]} />
                <Piece slot={9} name={"maskTouch"} size={[400,400]} at={[0,50,0]} />
                <Piece slot={11} name={"effectNode"} size={[0,0]} at={[0,87.5,0]} />
                <Piece slot={13} name={"titleNode"} size={[0,0]} at={[0.5,498,0]}>
                    <Piece slot={14} name={"bg"} size={[469,178]} parts={[{"type":"Sprite","slot":15,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/common/title_bg01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={17} name={"title"} size={[171.82,63]} at={[0,-7.5,0]} parts={[{"type":"LabelSDF","slot":18,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"本轮结束","_N$string":"本轮结束","_fontSize":42,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[165,93,35,255]},"_N$enableShadow":true,"_N$shadowOffset":{"xy":[0.5,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[185,41,6,153]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
                </Piece>
                <Piece slot={21} name={"elementRootNode"} size={[0,0]} at={[0,87.5,0]}>
                    <Piece slot={22} name={"boxBg"} size={[289,264]} at={[-0.5,-20.5,0]} parts={[{"type":"Sprite","slot":23,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/matchPairs/Result/ddp_js_pic_box01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={25} name={"elementNode"} size={[0,0]}>
                        <Piece slot={26} name={"element"} size={[135,181]} at={[-6,82,0]} scale={[0.68,0.68]} active={false} parts={[{"type":"Sprite","slot":27,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/pList/matchPairs.plist#ddp_01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":{"asset":"BundleDWCSZ/pList/matchPairs.plist"}}}]} />
                    </Piece>
                    <Piece slot={30} name={"posNode"} size={[0,0]}>
                        <Piece slot={31} name={"pos_1"} size={[0,0]} at={[-74,87.5,0]} />
                        <Piece slot={33} name={"pos_2"} size={[0,0]} at={[-4.5,88.5,0]} />
                        <Piece slot={35} name={"pos_3"} size={[0,0]} at={[81.5,90,0]} />
                        <Piece slot={37} name={"pos_4"} size={[0,0]} at={[-76,27,0]} />
                        <Piece slot={39} name={"pos_5"} size={[0,0]} at={[1.5,26.5,0]} />
                        <Piece slot={41} name={"pos_6"} size={[0,0]} at={[82,27,0]} />
                        <Piece slot={43} name={"pos_7"} size={[0,0]} at={[-76,-37,0]} />
                        <Piece slot={45} name={"pos_8"} size={[0,0]} at={[1.5,-37,0]} />
                        <Piece slot={47} name={"pos_9"} size={[0,0]} at={[81.5,-37,0]} />
                    </Piece>
                </Piece>
                <Piece slot={51} name={"desc"} size={[268.36,62.18]} at={[0,-100,0]} tint={[255,243,198]} parts={[{"type":"LabelSDF","slot":52,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"共收集羊驼手办：","_N$string":"共收集羊驼手办：","_fontSize":36,"_lineHeight":38,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[165,93,35,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
                <Piece slot={54} name={"num"} size={[61.45,89.82]} at={[0,-164,0]} parts={[{"type":"LabelSDF","slot":55,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"x9","_N$string":"x9","_fontSize":52,"_lineHeight":38,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[201,80,0,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
                <Piece slot={57} name={"tip"} size={[324.09,69]} at={[0,-564,0]} parts={[{"type":"LabelSDF","slot":58,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"点击空白处关闭","_N$string":"点击空白处关闭","_fontSize":46,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[165,93,35,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
            </Piece>
        </Piece>
    )
}
