import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"Marquee"} size={[672,65.7]} at={[-0.8,515.956,0]} parts={[{"type":"Mask","slot":18,"props":{"_spriteFrame":null,"_type":0,"_segments":64,"_N$alphaThreshold":0.1,"_N$inverted":false}},{"type":"script:e3692J48b9Jbo4AZg4aII+1","slot":19,"props":{"marqueeList":{"slot":15},"lable_marqueeItem":{"slot":6}}}]}>
            <Piece slot={2} name={"img"} size={[672,65.7]} opacity={100} parts={[{"type":"Sprite","slot":3,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Texture/common/bg_toast.png"},"_type":1,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Widget","slot":4,"props":{"alignMode":1,"_target":null,"_alignFlags":45,"_left":0,"_right":0,"_top":0,"_bottom":0,"_verticalCenter":0,"_horizontalCenter":0,"_isAbsLeft":true,"_isAbsRight":true,"_isAbsTop":true,"_isAbsBottom":true,"_isAbsHorizontalCenter":true,"_isAbsVerticalCenter":true,"_originalWidth":0,"_originalHeight":0}}]} />
            <Piece slot={6} name={"lable_marqueeItem"} size={[106.59,50.4]} at={[-310.868,1.683,0]} anchor={[0,0.5]} active={false} parts={[{"type":"RichText","slot":13,"props":{"_fontFamily":"Arial","_isSystemFontUsed":true,"_N$string":"","_N$horizontalAlign":0,"_N$fontSize":28,"_N$font":null,"_N$cacheMode":0,"_N$maxWidth":0,"_N$lineHeight":40,"_N$imageAtlas":null,"_N$handleTouchEvent":true}}]} />
            <Piece slot={15} name={"marqueeList"} size={[0,0]} at={[0,27,0]} anchor={[0,1]} parts={[{"type":"Layout","slot":16,"props":{"_layoutSize":{"wh":[0,0]},"_resize":1,"_N$layoutType":2,"_N$cellSize":{"wh":[40,40]},"_N$startAxis":0,"_N$paddingLeft":0,"_N$paddingRight":0,"_N$paddingTop":0,"_N$paddingBottom":0,"_N$spacingX":0,"_N$spacingY":0,"_N$verticalDirection":1,"_N$horizontalDirection":0,"_N$affectedByScale":false}}]} />
        </Piece>
    )
}
