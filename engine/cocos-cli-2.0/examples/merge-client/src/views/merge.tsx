import { Piece } from "@cocos/runtime/web"

export default function View() {
    return (
        <Piece slot={1} name={"merge"} size={[0,0]} anchor={[0,0]}>
            <Piece slot={2} name={"Canvas"} size={[750,1334]} at={[375,667,0]} parts={[{"type":"Canvas","slot":5,"props":{"_designResolution":{"wh":[750,1334]},"_fitWidth":false,"_fitHeight":true}},{"type":"Widget","slot":6,"props":{"alignMode":1,"_target":null,"_alignFlags":45,"_left":0,"_right":0,"_top":0,"_bottom":0,"_verticalCenter":0,"_horizontalCenter":0,"_isAbsLeft":true,"_isAbsRight":true,"_isAbsTop":true,"_isAbsBottom":true,"_isAbsHorizontalCenter":true,"_isAbsVerticalCenter":true,"_originalWidth":0,"_originalHeight":0}},{"type":"script:5d7e5DvdcxN6IDqS9WUZlx1","slot":7,"props":{}}]}>
                <Piece slot={3} name={"MainCamera"} size={[750,1334]} at={[0,0,498.0524795239561]} parts={[{"type":"Camera","slot":4,"props":{"_cullingMask":4294967295,"_clearFlags":7,"_backgroundColor":{"rgba":[0,0,0,255]},"_depth":-1,"_zoomRatio":1,"_targetTexture":null,"_fov":60,"_orthoSize":10,"_nearClip":1,"_farClip":4096,"_ortho":true,"_rect":{"rect2d":[0,0,1,1]},"_renderStages":3,"_alignWithScreen":true}}]} />
            </Piece>
        </Piece>
    )
}
