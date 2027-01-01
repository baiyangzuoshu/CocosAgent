import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"UICommonRewardFly"} size={[0,0]}>
            <Piece slot={2} name={"mask"} size={[10000,10000]} opacity={125} tint={[0,0,0]} parts={[{"type":"Sprite","slot":3,"props":{"_enabled":false,"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"Creator/image/default_sprite_splash.png"},"_type":0,"_sizeMode":0,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"BlockInputEvents","slot":4,"props":{}}]} />
            <Piece slot={6} name={"top"} size={[0,0]}>
                <Piece slot={7} name={"resBarNode"} size={[0,0]} at={[0,655,0]} />
            </Piece>
            <Piece slot={10} name={"bottom"} size={[0,0]}>
                <Piece slot={11} name={"main"} size={[0,0]}>
                    <Piece slot={12} name={"gameBtn"} size={[130,138]} at={[267.771,-755.14,0]} active={false} parts={[{"type":"Sprite","slot":13,"props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResDWCSZ/ui/shared/reward/zjm_btn_enter.png"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}},{"type":"Button","slot":14,"props":{"duration":0.1,"zoomScale":1.2,"clickEvents":[],"_N$interactable":true,"_N$enableAutoGrayEffect":false,"_N$transition":3,"_N$normalColor":{"rgba":[255,255,255,255]},"_N$pressedColor":{"rgba":[211,211,211,255]},"_N$hoverColor":{"rgba":[255,255,255,255]},"_N$disabledColor":{"rgba":[124,124,124,255]},"_N$normalSprite":null,"_N$pressedSprite":null,"_N$hoverSprite":null,"_N$disabledSprite":null,"_N$target":{"slot":12}}}]} />
                </Piece>
            </Piece>
        </Piece>
    )
}
