import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIRealPersonPkResult"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={125} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"root"} size={[0,0]}>
                <Piece slot={7} name={"touchNode"} size={[1000,2000]} />
                <Piece slot={9} name={"effectNode"} size={[0,0]} at={[-10,-64,0]} />
                <Piece slot={11} name={"boxRootNode"} size={[0,0]} at={[9,-191,0]} />
                <Piece slot={13} name={"flashRootNode"} size={[0,0]} at={[-10,-40,0]} />
                <Piece slot={15} name={"textNode"} size={[0,0]}>
                    <Piece slot={16} name={"clickTip"} size={[324.09,69]} at={[0,-567,0]} parts={[{"type":"LabelSDF","slot":17,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"点击空白处关闭","_N$string":"点击空白处关闭","_fontSize":46,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[255,255,255,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[185,41,6,255]},"_N$thickness":0.4,"_N$softness":0.0625}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
