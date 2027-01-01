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
        <Piece name="Wallet" size={[336,80]} parts={[sprite(),button()]}>
            <Piece name="Cash" size={[0,0]} at={[-80,-4,0]} tint={ink} parts={[label('0',22)]}/>
            <Piece name="Day" size={[0,0]} at={[27,-4,0]} tint={muted} parts={[label('第 1 天',19)]}/>
            <Piece name="Speed" size={[0,0]} at={[120,-4,0]} tint={[255,255,236]} parts={[label('1×',19)]}/>
        </Piece>
        <Piece name="Pockets" size={[136,230]}>
            <Piece name="Bag" size={[136,76]} at={[0,76,0]} parts={[sprite(),button()]}>
                <Piece name="BagTitle" size={[0,0]} at={[18,-3,0]} tint={ink} parts={[label('背包',20)]}/>
            </Piece>
            <Piece name="Shop" size={[136,76]} parts={[sprite(),button()]}>
                <Piece name="ShopTitle" size={[0,0]} at={[18,-3,0]} tint={ink} parts={[label('菜社',20)]}/>
            </Piece>
            <Piece name="Save" size={[136,76]} at={[0,-76,0]} parts={[sprite(),button()]}>
                <Piece name="SaveTitle" size={[0,0]} at={[18,-3,0]} tint={ink} parts={[label('存档',20)]}/>
            </Piece>
        </Piece>
        <Piece name="Tools" size={[626,108]} parts={[sprite()]}>
            <Piece name="PlotIcon" size={[58,58]} at={[-259,1,0]} parts={[sprite()]}/>
            <Piece name="Cell" size={[0,0]} at={[-195,8,0]} tint={ink} parts={[label('D4',26)]}/>
            <Piece name="Kind" size={[0,0]} at={[-195,-20,0]} tint={muted} parts={[label('草地',18)]}/>
            <Piece name="Edit" size={[192,82]} at={[-46,2,0]} parts={[sprite(),button()]}>
                <Piece name="Action" size={[0,0]} at={[19,-4,0]} tint={[255,252,226]} parts={[label('开垦地块',23)]}/>
            </Piece>
            <Piece name="Use" size={[177,82]} at={[136,2,0]} parts={[sprite(),button()]}>
                <Piece name="UseName" size={[0,0]} at={[0,6,0]} tint={[255,255,232]} parts={[label('播种',21)]}/>
                <Piece name="SeedStock" size={[0,0]} at={[0,-17,0]} tint={[255,246,200]} parts={[label('青菜种 × 2',15,false)]}/>
            </Piece>
            <Piece name="Undo" size={[64,70]} at={[257,2,0]} parts={[sprite(),button()]}/>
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
        <Piece name="Actions" size={[164,232]}>
            {['Field','Works','Port'].map((key,i)=>
                <Piece name={key} key={i} at={[0,78-i*78,0]} size={[164,78]} parts={[sprite(),button()]}>
                    <Piece name={key+'Title'} size={[0,0]} at={[0,8,0]} tint={ink} parts={[label('',21)]}/>
                    <Piece name={key+'Hint'} size={[0,0]} at={[0,-14,0]} tint={muted} parts={[label('',15,false)]}/>
                </Piece>)}
        </Piece>
        <Piece name="Can" size={[37,37]} parts={[sprite()]}/>
        <Piece name="WharfBar" active={false} size={[626,108]} parts={[sprite()]}>
            {['West','Enter','East','Talk'].map((key,i)=>
                <Piece name={key} key={i} size={[145,76]} at={[-219+146*i,0,0]} parts={[sprite(),button()]}>
                    <Piece name={key+'Name'} size={[0,0]} at={[0,-3,0]} tint={[255,255,230]}
                        parts={[label(['‹ 上一站','菜社','下一站 ›','问路'][i],20)]}/>
                </Piece>)}
        </Piece>
        <Piece name="Hint" size={[458,56]} active={false} parts={[sprite()]}>
            <Piece name="Step" size={[0,0]} at={[0,-2,0]} tint={[255,252,223]} parts={[label('',18)]}/>
            <Piece name="Work" size={[1,5]} at={[-178,-21,0]} active={false} anchor={[0,.5]} tint={[255,214,97]}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'builtin/white'}}}]}/>
        </Piece>
        <Piece name="Inspector" size={[276,154]} active={false} parts={[sprite(),button()]}>
            <Piece name="Diagnose" size={[0,0]} at={[0,15,0]} tint={ink} parts={[label('',17)]}/>
            <Piece name="Meter" size={[214,8]} at={[0,-42,0]} parts={[sprite()]}/>
        </Piece>
        <Piece name="Pickup" size={[0,0]} active={false}>
            {Array.from({length:12},(_,i)=>
                <Piece key={i} name={'Drop'+i} size={[46,46]} active={false} parts={[sprite()]}/>)}
        </Piece>
        <Piece name="Notice" size={[465,61]} active={false} parts={[sprite()]}>
            <Piece name="Result" size={[0,0]} at={[0,-3,0]} tint={[255,254,232]} parts={[label('',19)]}/>
        </Piece>
        <Piece name="HelpPanel" size={[600,482]} active={false}>
            <Piece name="Backdrop" size={[2800,2000]} opacity={118} tint={[16,48,42]}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'builtin/white'}}},{type:'Button'}]}/>
            <Piece name="Card" size={[586,480]} parts={[sprite(),{type:'Button'}]}>
                <Piece name="Guide" size={[0,0]} at={[0,173,0]} tint={ink} parts={[label('试验田操作',32)]}/>
                <Piece name="GuideText" size={[0,0]} at={[0,12,0]} tint={ink} parts={[label(
                    '选地、开垦、播种，成熟后点采收。\n去菜社卖菜，在背包装备种子。\n田间管水肥，修造铺研究，渡口寄售。\n\n拖动旋转，右键拖动或双指平移。\n滚轮或捏合缩放，点罗盘复位。\n空格开垦，F 收播，W 浇水，T 去渡口。',21,false)]}/>
                <Piece name="Close" size={[220,74]} at={[0,-160,0]} parts={[sprite(),button()]}>
                    <Piece name="Dismiss" size={[0,0]} at={[0,-4,0]} tint={[255,255,240]} parts={[label('回到田间',22)]}/>
                </Piece>
            </Piece>
        </Piece>
        <Piece name="Sheet" size={[658,666]} active={false}>
            <Piece name="Shade" size={[2600,2000]} opacity={130} tint={[15,45,39]}
                parts={[{type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset:'builtin/white'}}},{type:'Button'}]}/>
            <Piece name="Desk" size={[658,666]} parts={[sprite(),{type:'Button'}]}>
                <Piece name="Heading" size={[0,0]} at={[0,266,0]} tint={ink} parts={[label('',30)]}/>
                <Piece name="Summary" size={[0,0]} at={[0,219,0]} tint={muted} parts={[label('',19,false)]}/>
                <Piece name="Rows" size={[600,420]}>
                    {Array.from({length:6},(_,i)=>
                        <Piece name={'Row'+i} size={[572,66]} at={[0,158-i*71,0]} key={i} parts={[sprite(),button()]}>
                            <Piece name={'Left'+i} size={[0,0]} at={[-143,-4,0]} tint={ink} parts={[label('',21)]}/>
                            <Piece name={'Right'+i} size={[0,0]} at={[119,-4,0]} tint={muted} parts={[label('',18,false)]}/>
                        </Piece>)}
                </Piece>
                <Piece name="Prev" size={[136,66]} at={[-212,-264,0]} parts={[sprite(),button()]}>
                    <Piece name="PrevName" size={[0,0]} at={[0,-3,0]} tint={ink} parts={[label('上一页',18)]}/>
                </Piece>
                <Piece name="Leave" size={[217,70]} at={[0,-264,0]} parts={[sprite(),button()]}>
                    <Piece name="LeaveName" size={[0,0]} at={[0,-3,0]} tint={[255,255,236]} parts={[label('回到田间',21)]}/>
                </Piece>
                <Piece name="Next" size={[136,66]} at={[212,-264,0]} parts={[sprite(),button()]}>
                    <Piece name="NextName" size={[0,0]} at={[0,-3,0]} tint={ink} parts={[label('下一页',18)]}/>
                </Piece>
            </Piece>
        </Piece>
        <Piece name="Unsupported" size={[0,0]} active={false} parts={[label('',25)]}/>
    </Piece>
}
