import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIGuideCommon"} size={[0,0]}>
            <Piece slot={2} name={"maskRoot"} size={[0,0]} parts={[{"type":"Mask","slot":6,"props":{"_spriteFrame":null,"_type":0,"_segments":64,"_customRect":null,"_N$alphaThreshold":0,"_N$inverted":true}}]}>
                <Piece slot={3} name={"mask"} size={[10000,10000]} opacity={179} tint={[0,0,0]} parts={[{"type":"Sprite","slot":4,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={8} name={"blockHighlightRoot"} size={[0,0]} />
            <Piece slot={10} name={"blockNode"} size={[1000,2000]} parts={[{"type":"BlockInputEvents","slot":11,"props":{}}]} />
            <Piece slot={13} name={"passHighlightRoot"} size={[0,0]} />
            <Piece slot={15} name={"touchNode"} size={[1000,2000]} />
            <Piece slot={17} name={"talkRoot"} size={[0,0]}>
                <Piece slot={18} name={"textBg"} size={[514,200]} at={[46,0,0]} active={false} parts={[{"type":"Sprite","slot":31,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/guide/cxxb_pic_xsyd_dhqp.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={19} name={"talk"} size={[420,92]} at={[0,20,0]} tint={[59,84,128]} parts={[{"type":"RichTextSDF","slot":29,"props":{"_fontFamily":"","_isSystemFontUsed":false,"_N$string":"<color=#2994E7>消耗积分</color>，来一局紧张刺激的对对碰吧！","_N$horizontalAlign":0,"_N$fontSize":32,"_N$font":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_N$cacheMode":0,"_N$maxWidth":420,"_N$lineHeight":46,"_N$imageAtlas":null,"_N$handleTouchEvent":true}}]} />
                </Piece>
                <Piece slot={33} name={"roleBg"} size={[176,177]} at={[-208.836,-183.366,0]} active={false} parts={[{"type":"Sprite","slot":37,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/guide/icon_xinshou3.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]}>
                    <Piece slot={34} name={"role"} size={[135,177]} at={[0,14.303,0]} parts={[{"type":"Sprite","slot":35,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"BundleDWCSZ/build/guide/kuang_cxrw_tx.png"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
                </Piece>
            </Piece>
            <Piece slot={40} name={"fingerRoot"} size={[0,0]} at={[0,-237.181,0]} active={false}>
                <Piece slot={41} name={"quan"} size={[154,155]} scale={[0.5,0.5]} parts={[{"type":"Sprite","slot":42,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/guide/cxxb_tx_lightquan.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={44} name={"shouzhi"} size={[114,118]} scale={[0.5,0.5]} anchor={[0,1]} parts={[{"type":"Sprite","slot":45,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/guide/cxxb_icon_xs_sz.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
