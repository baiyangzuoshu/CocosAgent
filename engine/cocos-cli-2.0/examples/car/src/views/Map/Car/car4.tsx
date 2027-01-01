import { Piece } from "@cocos/runtime/web"

export default function View_Map_Car_car4() {
    return (
        <Piece slot={1} name={"car4"} size={[50,120]} tint={[210,4,206]}>
            <Piece slot={2} name={"point"} size={[0,0]} at={[0,27,0]} scale={[0.5,0.5]} />
            <Piece slot={4} name={"event"} size={[50,120]} parts={[{"slot":5,"type":"Button","props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":0,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":4}}}]} />
            <Piece slot={7} name={"color"} size={[0,0]} scale={[0.4,0.4]} angle={180}>
                <Piece slot={8} name={"open"} size={[0,0]}>
                    <Piece slot={9} name={"hui"} size={[113,292]} />
                    <Piece slot={11} name={"brown"} size={[113,292]} />
                    <Piece slot={13} name={"blue"} size={[113,292]} />
                    <Piece slot={15} name={"purple"} size={[113,292]} />
                    <Piece slot={17} name={"red"} size={[113,292]} />
                    <Piece slot={19} name={"pink"} size={[113,292]} />
                    <Piece slot={21} name={"yellow"} size={[113,292]} />
                    <Piece slot={23} name={"green"} size={[113,292]} />
                    <Piece slot={25} name={"black"} size={[0,0]} />
                    <Piece slot={27} name={"ice"} size={[0,0]} />
                </Piece>
            </Piece>
            <Piece slot={31} name={"level"} size={[16.68,50.4]} at={[1,38,0]} tint={[31,3,3]} parts={[{"slot":32,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"99","_N$string":"99","_fontSize":15,"_lineHeight":40,"_enableWrapText":true,"_N$file":null,"_isSystemFontUsed":true,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
            <Piece slot={34} name={"gray"} size={[50,120]} opacity={119} tint={[128,125,128]} parts={[{"slot":35,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={37} name={"passNode"} size={[0,0]} at={[-20,7,0]} />
            <Piece slot={39} name={"FX_pengzhuang"} size={[0,0]} at={[0.671,61.136,0]} scale={[0.7,0.7]} parts={[{"slot":43,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResSSCW/Effect/Animation/pengzhuang.anim"}],"playOnLoad":true}}]}>
                <Piece slot={40} name={"huozhah_000"} size={[256,256]} scale={[0.5,0.5]} angle={48.74800000000001} parts={[{"slot":41,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResSSCW/Effect/Texture/huozhah/huozhah_000.png#huozhah_000"},"_type":0,"_sizeMode":2,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":false,"_atlas":null}}]} />
            </Piece>
            <Piece slot={45} name={"FX_manzai"} size={[0,0]} at={[-0.641,-4.513,0]} parts={[{"slot":52,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResSSCW/Effect/Animation/manzai.anim"}],"playOnLoad":true}}]}>
                <Piece slot={46} name={"kt (211)"} size={[182,182]} parts={[{"slot":47,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":1,"_spriteFrame":{"asset":"ResSSCW/Effect/Texture/kt (211).png#kt (211)"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={49} name={"t_gq_0114"} size={[124,124]} parts={[{"slot":50,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResSSCW/Effect/Texture/t_gq_0114.png#t_gq_0114"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={54} name={"sp"} size={[0,0]}>
                <Piece slot={55} name={"hide"} size={[22.25,50.4]} parts={[{"slot":56,"type":"Label","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_string":"?","_N$string":"?","_fontSize":40,"_lineHeight":40,"_enableWrapText":true,"_N$file":null,"_isSystemFontUsed":true,"_spacingX":0,"_batchAsBitmap":false,"_styleFlags":0,"_underlineHeight":0,"_N$horizontalAlign":1,"_N$verticalAlign":1,"_N$fontFamily":"Arial","_N$overflow":0,"_N$cacheMode":0}}]} />
                <Piece slot={58} name={"help"} size={[0,0]} />
            </Piece>
        </Piece>
    )
}
