import { Piece } from "@cocos/runtime/web"

export default function View_Map_Map_map1() {
    return (
        <Piece slot={1} name={"map1"} size={[640,640]}>
            <Piece slot={2} name={"root"} size={[1000,1000]} tint={[239,231,231]}>
                <Piece slot={3} name={"bg"} size={[640,640]} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
            <Piece slot={7} name={"wall"} size={[2,2]} tint={[234,224,224]}>
                <Piece slot={8} name={"left"} size={[640,640]} at={[-643.104,6.281,0]} tint={[90,23,218]} active={false} parts={[{"slot":9,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={11} name={"right"} size={[640,640]} at={[643.03,5.206,0]} tint={[28,38,193]} active={false} parts={[{"slot":12,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={14} name={"top"} size={[2000,640]} at={[-6.623,649.291,0]} tint={[26,61,220]} active={false} parts={[{"slot":15,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={17} name={"bottom"} size={[2000,640]} at={[-3.483,-646.467,0]} tint={[62,36,218]} active={false} parts={[{"slot":18,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={20} name={"bg"} size={[640,640]} tint={[232,20,20]} active={false} parts={[{"slot":21,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"builtin/white"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
