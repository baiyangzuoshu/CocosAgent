import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICardCollectReward"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={230} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"root"} size={[0,0]}>
                <Piece slot={7} name={"groupNode"} size={[0,0]} active={false}>
                    <Piece slot={8} name={"ribbonEffectNode"} size={[0,0]} at={[-1,116,0]} />
                    <Piece slot={10} name={"title"} size={[459,159]} at={[-2.5,536.5,0]} parts={[{"type":"Sprite","slot":11,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/CardCollect/Reward/jqkz_pic_title01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={13} name={"iconNode"} size={[0,0]} at={[-1,116,0]} />
                </Piece>
                <Piece slot={16} name={"wholeNode"} size={[0,0]}>
                    <Piece slot={17} name={"wholeBgEffectNode"} size={[0,0]} at={[0,138,0]} />
                    <Piece slot={19} name={"title"} size={[506,159]} at={[-2,536.5,0]} parts={[{"type":"Sprite","slot":20,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/CardCollect/Reward/kcjq_pic_title01.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={22} name={"iconEffectNode"} size={[0,0]} at={[-6,105.5,0]} />
                </Piece>
                <Piece slot={25} name={"rewardNode"} size={[636,248]} at={[0,-228,0]}>
                    <Piece slot={26} name={"bg"} size={[636,248]} scale={[0.9,0.9]} parts={[{"type":"Sprite","slot":27,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/CardCollect/Common/kpzjm_pic_djjlbg.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                    <Piece slot={29} name={"desc"} size={[129.45,48]} at={[0,52,0]} parts={[{"type":"LabelSDF","slot":30,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"你的奖励","_N$string":"你的奖励","_fontSize":32,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[59,84,128,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.2,"_N$shadowColor":{"rgba":[49,58,136,255]},"_N$thickness":0.2,"_N$softness":0.0625}}]} />
                    <Piece slot={32} name={"rewards"} size={[100,100]} at={[-5,-25,0]} scale={[1.1,1.1]} parts={[{"type":"Layout","slot":33,"props":{"_layoutSize":{"wh":[100,100]},"_resize":1,"_N$layoutType":1,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":15,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]} />
                </Piece>
                <Piece slot={36} name={"startBtn"} size={[289,104]} at={[0,-532,0]} parts={[{"type":"Button","slot":40,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":3,"_N$normalColor":{"rgba":[230,230,230,255]},"_N$pressedColor":{"rgba":[200,200,200,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[120,120,120,200]},"_N$normalSprite":null,"_N$pressedSprite":{"asset":"Creator/image/default_btn_pressed.png"},"_N$hoverSprite":{"asset":"Creator/image/default_btn_normal.png"},"_N$disabledSprite":{"asset":"Creator/image/default_btn_disabled.png"},"_N$target":{"slot":36}}},{"type":"Sprite","slot":41,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/commonTips/btn_ok.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={37} name={"New Node"} size={[92.73,60]} at={[0,8.5,0]} parts={[{"type":"LabelSDF","slot":38,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"领 取","_N$string":"领 取","_fontSize":40,"_lineHeight":0,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0,"_N$enableOutline":true,"_N$outlineColor":{"rgba":[165,93,35,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.3,"_N$softness":0.0625}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
