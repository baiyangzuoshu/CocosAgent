import { Piece } from '@cocos/runtime/web'

// Cocos nodes for the camera surface and the permanent HUD controls.
// Positions are updated when the visible area changes.
export function VillageView(){
    return <Piece name="Village" size={[960,640]}>
        <Piece name="Attack" size={[106,111]} parts={[{type:"Button"}]} />
        <Piece name="Shop" size={[118,123]} parts={[{type:"Button"}]} />
        <Piece name="Settings" size={[68,64]} parts={[{type:"Button"}]} />
        <Piece name="Mail" size={[68,64]} parts={[{type:"Button"}]} />
        <Piece name="Close" size={[70,62]} parts={[{type:"Button"}]} />
    </Piece>
}
