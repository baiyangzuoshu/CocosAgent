import { Piece } from "@cocos/runtime/web"

export default function View_Art_prefab_FX_caikuai() {
    return (
        <Piece slot={1} name={"FX_caikuai"} size={[0,0]} at={[146.111,-249.16,0]} parts={[{"slot":11,"type":"Animation","props":{"_defaultClip":null,"_clips":[{"asset":"ResHRD/Art/Animation/caihong.anim"}],"playOnLoad":true}}]}>
            <Piece slot={2} name={"zhezhao"} size={[382,264]} parts={[{"slot":9,"type":"Mask","props":{"_spriteFrame":null,"_type":2,"_segments":64,"_customRect":null,"_N$alphaThreshold":0.5,"_N$inverted":false}}]}>
                <Piece slot={3} name={"caihong"} size={[256,256]} at={[-171.43,-171.43,0]} scale={[1.747,1.747]} angle={45.00000000000001} opacity={200} parts={[{"slot":4,"type":"Sprite","props":{"_srcBlendFactor":1,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/caihong.png#caihong"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
                <Piece slot={6} name={"caihong copy"} size={[256,256]} at={[144.948,144.948,0]} scale={[1.747,1.747]} angle={45.00000000000001} opacity={200} parts={[{"slot":7,"type":"Sprite","props":{"_srcBlendFactor":1,"_dstBlendFactor":771,"_spriteFrame":{"asset":"ResHRD/Art/Texture/caihong.png#caihong"},"_type":0,"_sizeMode":1,"_fillType":0,"_fillCenter":{"xy":[0,0]},"_fillStart":0,"_fillRange":0,"_isTrimmedMode":true,"_atlas":null}}]} />
            </Piece>
        </Piece>
    )
}
