import { Piece } from "@cocos/runtime/web"

export default function View_CBJ3D_Block_light() {
    return (
        <Piece slot={1} name={"light"} size={[115,124]}>
            <Piece slot={2} name={"dengpao_01"} size={[125,122]} parts={[{"slot":3,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Block/dengpao_01.png#dengpao_01"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            <Piece slot={5} name={"dengpao_02"} size={[78,112]} at={[3,-6,0]} parts={[{"slot":6,"type":"Sprite","props":{"_srcBlendFactor":770,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/ui/Block/dengpao_02.png#dengpao_02"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
        </Piece>
    )
}
