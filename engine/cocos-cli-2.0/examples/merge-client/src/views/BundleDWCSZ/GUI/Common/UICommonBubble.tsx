import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonBubble"} size={[100,100]}>
            <Piece slot={2} name={"cankao"} size={[0,0]} at={[-195,-275,0]} />
            <Piece slot={4} name={"root"} size={[0,0]}>
                <Piece slot={5} name={"touchNode"} size={[1000,2000]} />
                <Piece slot={7} name={"talkNode"} size={[0,0]}>
                    <Piece slot={8} name={"textBg"} size={[30,152.73000000000002]} anchor={[0.88,0.05]} parts={[{"type":"Sprite","slot":9,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/common/common_pic_qp02.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Layout","slot":10,"props":{"_enabled":false,"_layoutSize":{"wh":[350,152.73000000000002]},"_resize":1,"_N$layoutType":2,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":20,"_N$paddingBottom":40,"_N$spacingX":0,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]} />
                    <Piece slot={12} name={"talk"} size={[300,92.73]} at={[-134.048,78.7285,0]} tint={[59,84,128]} parts={[{"type":"LabelSDF","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"再完成10个建造任务，即可领取下一个礼包！","_N$string":"再完成10个建造任务，即可领取下一个礼包！","_fontSize":30,"_lineHeight":34,"_enableWrapText":true,"_N$file":{"asset":"BundleCP/Fonts/3500Chinese-cp-bold.fnt"},"_isSystemFontUsed":false,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":3,"_N$cacheMode":0,"_N$enableOutline":false,"_N$outlineColor":{"rgba":[50,115,203,255]},"_N$enableShadow":false,"_N$shadowOffset":{"xy":[1,0.5]},"_N$shadowSmoothing":0.1,"_N$shadowColor":{"rgba":[0,0,0,255]},"_N$thickness":0.48,"_N$softness":0.0625}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
