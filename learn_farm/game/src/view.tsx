import { Piece } from '@cocos/runtime/web'
import { size } from './layout'

const ink:[number,number,number]=[48,70,50]
const muted:[number,number,number]=[109,119,80]
const sprite=()=>({type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM}})
const button=()=>({type:'Button',props:{transition:cc.Button.Transition.SCALE,zoomScale:.94,duration:.08}})
function label(string:string,fontSize:number,bold=true) {
    return {type:'Label',props:{string,fontSize,fontFamily:'Microsoft YaHei, sans-serif',lineHeight:fontSize+8,enableBold:bold}}
}

export function FieldView() {
    return <Piece name="FieldView" size={size}>
        <Piece name="Brand" size={[244,100]} parts={[sprite()]}>
            <Piece name="Sprout" size={[64,64]} at={[-73,2,0]}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'sprout'}}}]}/>
            <Piece name="Title" size={[0,0]} at={[29,9,0]} tint={ink} parts={[label('溪谷农场',30)]}/>
            <Piece name="PlotSize" size={[0,0]} at={[27,-21,0]} tint={muted} parts={[label('试验田  ·  8 × 8',17,false)]}/>
        </Piece>
        <Piece name="Progress" size={[222,90]} parts={[sprite()]}>
            <Piece name="Count" size={[0,0]} at={[20,2,0]} tint={ink} parts={[label('已开垦  0 / 64',20)]}/>
            <Piece name="Fill" size={[1,7]} at={[-44,-15,0]} anchor={[0,.5]} tint={[117,175,75]} active={false}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'builtin/white'}}}]}/>
        </Piece>
        <Piece name="Help" size={[78,80]} parts={[sprite(),button()]}/>
        <Piece name="Tools" size={[442,108]} parts={[sprite()]}>
            <Piece name="PlotIcon" size={[58,58]} at={[-166,1,0]} parts={[sprite()]}/>
            <Piece name="Cell" size={[0,0]} at={[-101,8,0]} tint={ink} parts={[label('D4',26)]}/>
            <Piece name="Kind" size={[0,0]} at={[-101,-20,0]} tint={muted} parts={[label('草地',18)]}/>
            <Piece name="Edit" size={[193,82]} at={[40,2,0]} parts={[sprite(),button()]}>
                <Piece name="Action" size={[0,0]} at={[19,-4,0]} tint={[255,252,226]} parts={[label('开垦地块',23)]}/>
            </Piece>
            <Piece name="Undo" size={[64,70]} at={[169,2,0]} parts={[sprite(),button()]}/>
        </Piece>
        <Piece name="Navigation" size={[218,84]} parts={[sprite()]}>
            <Piece name="TurnLeft" size={[62,62]} at={[-65,2,0]} parts={[sprite(),button()]}/>
            <Piece name="Home" size={[62,62]} at={[0,2,0]} parts={[sprite(),button()]}/>
            <Piece name="TurnRight" size={[62,62]} at={[65,2,0]} parts={[sprite(),button()]}/>
        </Piece>
        <Piece name="Zoom" size={[82,148]} parts={[sprite()]}>
            <Piece name="Plus" size={[62,60]} at={[0,33,0]} parts={[sprite(),button()]}/>
            <Piece name="Minus" size={[62,60]} at={[0,-30,0]} parts={[sprite(),button()]}/>
        </Piece>
        <Piece name="HelpPanel" size={[600,482]} active={false}>
            <Piece name="Backdrop" size={[2800,2000]} opacity={118} tint={[16,48,42]}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'builtin/white'}}},{type:'Button'}]}/>
            <Piece name="Card" size={[586,480]} parts={[sprite(),{type:'Button'}]}>
                <Piece name="Guide" size={[0,0]} at={[0,173,0]} tint={ink} parts={[label('试验田操作',32)]}/>
                <Piece name="GuideText" size={[0,0]} at={[0,12,0]} tint={ink} parts={[label(
                    '点选地块，再点锄头开垦或恢复草地。\n\n拖动画面旋转，右键拖动或双指平移。\n滚轮、双指捏合或加减按钮可缩放。\n点罗盘回到初始视角，弯箭头撤销。\n\n方向键选格，空格操作，Q / E 旋转。',22,false)]}/>
                <Piece name="Close" size={[220,74]} at={[0,-160,0]} parts={[sprite(),button()]}>
                    <Piece name="Dismiss" size={[0,0]} at={[0,-4,0]} tint={[255,255,240]} parts={[label('回到田间',22)]}/>
                </Piece>
            </Piece>
        </Piece>
        <Piece name="Unsupported" size={[0,0]} active={false} parts={[label('',25)]}/>
    </Piece>
}
