import { Piece } from '@cocos/runtime/web'
import { size } from './layout'

export function Board(){
    return <Piece name="Board" size={size}>
        <Piece name="Field" size={size}/>
        <Piece name="Brand" size={[345,177]} at={[0,146,0]} parts={[{type:'Sprite',
            props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'titleMark'}}}]}/>
        <Piece name="Start" size={[246,64]} at={[0,-151,0]} parts={[{type:'Button'}]}/>
    </Piece>
}
