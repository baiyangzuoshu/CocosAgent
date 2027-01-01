import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UIAreaUnlockDialogueBubble"} size={[496,193]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[-359,-185.5,0]} />
            <Piece slot={4} name={"bg"} size={[496,167]} anchor={[1,0]} parts={[{"type":"Sprite","slot":5,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/areaUnlockDialogue/img_dhk.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            <Piece slot={7} name={"text"} size={[390,40]} at={[-243.5,87,0]} anchor={[0.5,0]} tint={[59,84,128]} parts={[{"type":"RichTextSDF","slot":11,"props":{"_fontFamily":"","_isSystemFontUsed":false,"_N$string":"是呀，感觉大家都很开心！","_N$horizontalAlign":0,"_N$fontSize":34,"_N$font":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_N$cacheMode":0,"_N$maxWidth":390,"_N$lineHeight":40,"_N$imageAtlas":null,"_N$handleTouchEvent":false}}]} />
        </Piece>
    )
}
