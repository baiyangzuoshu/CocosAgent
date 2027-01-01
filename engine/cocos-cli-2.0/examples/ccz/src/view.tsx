import { Piece } from '@cocos/runtime/web'
import { width, height, titleX, titleY } from './layout'

function sprite(asset:string) {
    return {type:'Sprite', props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset}}}
}
export function Theatre() {
    return <Piece name="Theatre" size={[width,height]}>
        <Piece name="Welcome" size={[width,height]} parts={[sprite('WelcomeBg')]}>
            <Piece name="Start" size={[176,93]} at={[titleX-482,titleY-198,0]} parts={[sprite('StartGameBtn'),{type:'Button'}]}/>
            <Piece name="Load" size={[176,93]} at={[titleX-480,titleY-406,0]} parts={[sprite('LoadGameBtn'),{type:'Button'}]}/>
        </Piece>
        <Piece name="Stage" size={[width,height]}/>
        <Piece name="Overlay" size={[width,height]}/>
    </Piece>
}
