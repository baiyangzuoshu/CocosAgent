import { Piece } from '@cocos/runtime/web'
import { W, H, maps } from './maps'

const cream:[number,number,number]=[255,244,201]
const dark:[number,number,number]=[75,39,24]
const click={type:'Button'}
const art=(asset:string)=>({type:'Sprite',props:{sizeMode:cc.Sprite.SizeMode.CUSTOM,spriteFrame:{asset}}})
const text=(fontSize:number,string='')=>({type:'Label',props:{fontSize,lineHeight:fontSize+7,fontFamily:'Microsoft YaHei',enableBold:true,string}})
const pos=(x:number,y:number):[number,number,number]=>[x-W/2,H/2-y,0]

export const portals=[
    ['Pack','背包','pack'],['Recruit','招募','gacha'],['Book','图鉴','book'],
    ['SignIn','签到','quest'],['Gift','礼包','gift'],['Guide','指引','compass']
]
export const tabs=[
    ['Shop','商店','shop'],['Heroes','英雄','blade'],['Home','大厅','village'],
    ['Smith','工坊','smith'],['Jobs','任务','quest']
]
function Grove(){
    return <Piece name="Grove" size={[750,1334]} parts={[art('grove'),click]}>
        <Piece name="Profile" size={[220,94]} at={pos(133,54)} parts={[click]}>
            <Piece name="Frame" size={[83,85]} at={[-65,0,0]} parts={[art('seal')]}>
                <Piece name="Face" size={[78,78]} parts={[art('hero0')]}/>
            </Piece>
            <Piece name="Name" size={[0,0]} at={[42,16,0]} tint={cream} parts={[text(24)]}/>
            <Piece name="Level" size={[0,0]} at={[42,-15,0]} tint={[255,207,90]} parts={[text(21)]}/>
        </Piece>
        <Piece name="Wallet" size={[0,0]}>
            {['coin','gem','leaf'].map((key,i)=>
                <Piece key={i} name={'Fund'+i} at={pos([320,481,646][i],56)} size={[156,86]} parts={[click]}>
                    <Piece name="Coin" at={[-55,0,0]} size={[63,63]} parts={[art('icon'+key)]}/>
                    <Piece name="Total" size={[0,0]} at={[18,-2,0]} tint={cream} parts={[text(26)]}/>
                </Piece>
            )}
        </Piece>
        <Piece name="Portals" size={[0,0]}>
            {portals.map(([key,name,icon],i)=>
                <Piece key={i} name={key} at={pos(i<3?80:670,362+i%3*154)} size={[128,144]} parts={[click]}>
                    <Piece name="Disc" size={[105,108]} parts={[art('seal')]}/>
                    <Piece name="Icon" size={[80,80]} at={[0,4,0]} parts={[art('icon'+icon)]}/>
                    <Piece name="Strip" size={[114,48]} at={[0,-47,0]} parts={[art('banner')]}>
                        <Piece name="Title" size={[0,0]} tint={cream} parts={[text(24,name)]}/>
                    </Piece>
                    <Piece name="Dot" size={[32,32]} at={[40,38,0]} parts={[art('notice')]}/>
                </Piece>
            )}
        </Piece>
        <Piece name="Wander" size={[59,54]} parts={[art('bee')]}/>
        <Piece name="Party" size={[0,0]}>
            {[0,1,2].map(i=>
                <Piece key={i} name={'Member'+i} size={[173,173]} parts={[art('hero'+i),click]}/>
            )}
        </Piece>
        <Piece name="Route" size={[488,73]} at={pos(375,922)} parts={[art('banner'),click]}>
            <Piece name="Map" size={[48,46]} at={[-195,0,0]} parts={[art('mapIcon')]}/>
            <Piece name="Title" size={[0,0]} at={[20,0,0]} tint={cream} parts={[text(27)]}/>
        </Piece>
        <Piece name="Depart" size={[432,121]} at={pos(375,1028)} parts={[art('launch'),click]}>
            <Piece name="Go" size={[0,0]} at={[0,6,0]} tint={dark} parts={[text(43)]}/>
        </Piece>
        <Piece name="Advice" size={[464,62]} at={pos(375,1126)} parts={[art('banner'),click]}>
            <Piece name="Tip" size={[0,0]} tint={cream} parts={[text(23)]}/>
        </Piece>
        <Piece name="Tabs" size={[0,0]}>
            {tabs.map(([key,name,icon],i)=>
                <Piece key={i} name={key} at={pos(75+i*150,1255)} size={[146,152]} parts={[click]}>
                    <Piece name="Mark" active={i===2} size={[134,137]} at={[0,32,0]} parts={[art('seal')]}/>
                    <Piece name="Icon" size={i===2?[117,117]:[86,86]} at={[0,i===2?27:17,0]} parts={[art('icon'+icon)]}/>
                    <Piece name="Label" size={[0,0]} at={[0,-42,0]} tint={i===2?[255,219,82]:cream} parts={[text(28,name)]}/>
                    <Piece name="Dot" size={[32,32]} at={[46,48,0]} parts={[art('notice')]}/>
                </Piece>
            )}
        </Piece>
    </Piece>
}

export function Forest(){
    return <Piece name="Forest" size={[750,1334]}>
        <Piece name="Field" size={[750,1334]} parts={[art('field0'),click]}/>
        <Piece name="Range" active={false} size={[350,350]} parts={[art('range')]}/>
        <Piece name="Ring" active={false} size={[151,118]} parts={[art('select')]}/>
        <Piece name="Plots" size={[0,0]}>
            {maps[0].pads.map(([x,y],i)=>
                <Piece key={i} name={'Pad'+i} at={pos(x,y)} size={[135,105]} parts={[click]}>
                    <Piece name="Base" size={[135,105]} parts={[art('pad')]}/>
                    <Piece name="Plant" active={false} at={[0,30,0]} size={[138,138]} parts={[art('tower0')]}/>
                    <Piece name="Rank" active={false} at={[0,-34,0]} size={[70,31]} parts={[art('banner')]}>
                        <Piece name="Stars" size={[0,0]} tint={[255,234,94]} parts={[text(18,'★')]}/>
                    </Piece>
                </Piece>
            )}
        </Piece>
        <Piece name="Swarm" size={[0,0]}/>
        <Piece name="Fx" size={[0,0]}/>
        <Piece name="Bee" size={[46,43]} parts={[art('bee')]}/>
        <Piece name="Header" at={pos(375,56)} size={[750,112]} parts={[art('hud')]}/>
        <Piece name="Lives" size={[0,0]} at={pos(118,55)} tint={cream} parts={[text(34,'10')]}/>
        <Piece name="Gold" size={[0,0]} at={pos(283,55)} tint={cream} parts={[text(32,'205')]}/>
        <Piece name="Wave" size={[0,0]} at={pos(466,55)} tint={cream} parts={[text(30,'0/5')]}/>
        <Piece name="Speed" size={[85,81]} at={pos(586,51)} parts={[art('small'),click]}>
            <Piece name="Value" at={[0,-1,0]} size={[0,0]} tint={cream} parts={[text(32,'×1')]}/>
        </Piece>
        <Piece name="Pause" size={[85,81]} at={pos(691,51)} parts={[art('small'),click]}>
            <Piece name="Bars" at={[0,4,0]} size={[44,44]} parts={[art('pause')]}/>
        </Piece>
        <Piece name="Exit" size={[150,68]} at={pos(84,140)} parts={[art('page'),click]}>
            <Piece name="Text" size={[0,0]} tint={dark} parts={[text(25,'回大厅')]}/>
        </Piece>
        <Piece name="Summon" size={[152,68]} at={pos(665,140)} parts={[art('wide'),click]}>
            <Piece name="Text" size={[0,0]} tint={dark} parts={[text(24)]}/>
        </Piece>
        <Piece name="Sign" size={[408,66]} at={pos(375,135)} parts={[art('banner'),click]}>
            <Piece name="Map" at={[-116,1,0]} size={[41,39]} parts={[art('mapIcon')]}/>
            <Piece name="Region" at={[19,-1,0]} size={[0,0]} tint={cream} parts={[text(26)]}/>
            <Piece name="Danger" at={[19,0,0]} active={false} size={[0,0]}>
                <Piece name="Enemy" size={[0,0]} tint={[255,236,137]} at={[0,6,0]} parts={[text(23)]}/>
                <Piece name="Track" size={[188,11]} at={[0,-14,0]} tint={[75,30,18]} parts={[art('builtin/white')]}>
                    <Piece name="Health" size={[182,6]} anchor={[0,.5]} at={[-91,0,0]} tint={[255,98,75]} parts={[art('builtin/white')]}/>
                </Piece>
            </Piece>
        </Piece>
        <Piece name="Dock" at={pos(375,1188)} size={[750,292]} parts={[art('dock')]}/>
        <Piece name="Hint" at={pos(375,1092)} size={[0,0]} tint={cream} parts={[text(26)]}/>
        <Piece name="Cards" size={[0,0]}>
            {[0,1,2].map(i=>
                <Piece key={i} name={'Card'+i} at={pos(104+i*180,1225)} size={[168,196]} parts={[art('card'),click]}>
                    <Piece name="Focus" active={false} size={[180,208]} parts={[art('focus')]}/>
                    <Piece name="Icon" size={[87,87]} at={[0,50,0]} parts={[art('tower'+i)]}/>
                    <Piece name="Name" size={[0,0]} at={[0,-14,0]} tint={dark} parts={[text(27)]}/>
                    <Piece name="Cost" size={[0,0]} at={[16,-56,0]} tint={cream} parts={[text(28)]}/>
                </Piece>
            )}
        </Piece>
        <Piece name="Ready" at={pos(645,1225)} size={[168,196]} parts={[art('action'),click]}>
            <Piece name="Symbol" size={[77,71]} at={[0,47,0]} parts={[art('play')]}/>
            <Piece name="Action" size={[0,0]} at={[0,-15,0]} tint={dark} parts={[text(32,'迎战')]}/>
            <Piece name="Next" size={[0,0]} at={[0,-59,0]} tint={dark} parts={[text(24)]}/>
        </Piece>
        {Grove()}
        <Piece name="Overlay" active={false} size={[750,1334]}>
            <Piece name="Block" size={[750,1334]} opacity={174} tint={[15,19,36]} parts={[art('builtin/white'),click]}/>
            <Piece name="Paper" size={[582,624]} parts={[art('window')]}/>
            <Piece name="Heading" at={[0,200,0]} size={[0,0]} tint={dark} parts={[text(46)]}/>
            <Piece name="Detail" at={[0,133,0]} size={[0,0]} tint={dark} parts={[text(25)]}/>
            <Piece name="Medals" active={false} size={[0,0]} at={[0,66,0]}>
                {[0,1,2].map(i=>
                    <Piece key={i} name={'Medal'+i} size={[68,68]} at={[(i-1)*80,i===1?7:0,0]} parts={[art('medal')]}/>
                )}
            </Piece>
            <Piece name="Options" size={[0,0]}>
                {[0,1,2,3].map(i=>
                    <Piece key={i} name={'Option'+i} at={[0,55-i*93,0]} size={[436,87]} parts={[art(i?'row':'wide'),click]}>
                        <Piece name="Title" size={[0,0]} at={[0,-1,0]} tint={dark} parts={[text(29)]}/>
                    </Piece>
                )}
            </Piece>
            <Piece name="Lobby" at={[-123,-384,0]} size={[223,79]} parts={[art('page'),click]}>
                <Piece name="Text" size={[0,0]} tint={dark} parts={[text(29,'回到大厅')]}/>
            </Piece>
            <Piece name="Report" at={[123,-384,0]} size={[223,79]} parts={[art('wide'),click]}>
                <Piece name="Text" size={[0,0]} tint={dark} parts={[text(29,'战斗统计')]}/>
            </Piece>
            <Piece name="Close" at={[264,272,0]} size={[76,76]} parts={[art('cross'),click]}/>
        </Piece>
        <Piece name="Atlas" active={false} size={[750,1334]}>
            <Piece name="Mask" size={[750,1334]} opacity={202} tint={[16,17,33]} parts={[art('builtin/white'),click]}/>
            <Piece name="Book" size={[686,1064]} parts={[art('atlas')]}/>
            <Piece name="Cover" size={[644,172]} at={[0,424,0]} parts={[art('chapter0')]}/>
            <Piece name="Chapter" size={[0,0]} at={[0,451,0]} tint={cream} parts={[text(39)]}/>
            <Piece name="Progress" size={[0,0]} at={[0,398,0]} tint={[255,224,126]} parts={[text(26)]}/>
            <Piece name="List" size={[0,0]}>
                {Array.from({length:10},(_,i)=>
                    <Piece key={i} name={'Entry'+i} at={[i%2?155:-155,267-134*Math.floor(i/2),0]} size={[301,125]} parts={[art('tilelocked'),click]}>
                        <Piece name="Path" at={[-89,3,0]} size={[98,98]} parts={[art('route0')]}/>
                        <Piece name="Name" at={[50,22,0]} size={[0,0]} tint={dark} parts={[text(26)]}/>
                        <Piece name="Badge" at={[47,-20,0]} size={[0,0]} tint={dark} parts={[text(23)]}/>
                        <Piece name="Lock" at={[-9,-18,0]} size={[24,28]} parts={[art('lock')]}/>
                    </Piece>
                )}
            </Piece>
            <Piece name="Note" size={[0,0]} at={[0,-370,0]} tint={dark} parts={[text(25)]}/>
            <Piece name="Prev" at={[-205,-448,0]} size={[168,83]} parts={[art('page'),click]}>
                <Piece name="Text" size={[0,0]} tint={dark} parts={[text(29,'上一章')]}/>
            </Piece>
            <Piece name="Next" at={[205,-448,0]} size={[168,83]} parts={[art('page'),click]}>
                <Piece name="Text" size={[0,0]} tint={dark} parts={[text(29,'下一章')]}/>
            </Piece>
            <Piece name="Page" at={[0,-448,0]} size={[0,0]} tint={dark} parts={[text(30)]}/>
            <Piece name="Close" at={[305,487,0]} size={[83,83]} parts={[art('cross'),click]}/>
        </Piece>
        <Piece name="Transit" active={false} size={[750,1334]}>
            <Piece name="Shield" size={[750,1334]} opacity={198} tint={[12,26,38]} parts={[art('builtin/white'),click]}/>
            <Piece name="Loading" size={[0,0]} tint={cream} parts={[text(32,'正在展开地图…')]}/>
        </Piece>
    </Piece>
}
