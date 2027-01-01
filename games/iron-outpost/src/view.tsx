import { Piece } from '@cocos/runtime/web'
import { pos, width, height, palette as c } from './layout'

function image(asset: string) {
    return { type: 'Sprite', props: { sizeMode: cc.Sprite.SizeMode.CUSTOM, spriteFrame: { asset } } }
}
function label(fontSize: number, string: string, digits = false) {
    return { type: 'Label', props: { fontFamily: digits ? 'Consolas, monospace' : 'Microsoft YaHei, sans-serif',
        fontSize, lineHeight: fontSize+8, verticalAlign:cc.Label.VerticalAlign.CENTER, string, enableBold: true } }
}
function text(name:string, x:number, y:number, size:number, s:string, tint = c.white, digits = false) {
    return <Piece name={name} key={name} at={pos(x,y)} size={[0,0]} tint={tint} parts={[label(size,s,digits)]} />
}
function icon(name:string, asset:string, x:number, y:number, size:number) {
    return <Piece key={name} name={name} at={pos(x,y)} size={[size,size]} parts={[image(asset)]}/>
}
function button(name:string, x:number, y:number, s:string, w=366, h=72, font=32) {
    return <Piece key={name} name={name} at={pos(x,y)} size={[w,h]} parts={[image('plain'), {type:'Button'}]}>
        <Piece name="Caption" at={[0,4,0]} size={[0,0]} tint={c.white} parts={[label(font,s)]} />
    </Piece>
}
function toggle(name:string, x:number, y:number, asset:string, s:string) {
    return <Piece name={name} at={pos(x,y)} size={[150,54]} parts={[image('keycap'),{type:'Button'}]}>
        <Piece name="Icon" size={[30,30]} at={[-41,4,0]} parts={[image(asset)]} />
        <Piece name="Caption" at={[18,4,0]} size={[0,0]} tint={c.white} parts={[label(21,s)]} />
    </Piece>
}
function segment(name:string, x:number, y:number, w:number, h:number) {
    return <Piece key={name} name={name} at={pos(x,y)} size={[w,h]} tint={c.dim} parts={[image('builtin/white')]} />
}

function hud() {
    return <Piece name="HUD" size={[width,height]}>
        {text('StageLabel',99,77,20,'关 卡',c.muted)}
        {text('Stage',99,122,54,'01',c.gold,true)}
        {text('Title',99,172,25,'落日哨站')}
        {icon('ArmorIcon','p0',65,245,38)}
        {text('ArmorLabel',121,245,23,'装甲')}
        <Piece name="HP" size={[width,height]}>{[0,1,2].map(i=>segment('HP'+i,57+i*42,293,36,22))}</Piece>
        {icon('Radio','base1',65,368,38)}
        {text('BaseLabel',121,368,23,'电台')}
        <Piece name="Base" size={[width,height]}>{[0,1,2,3].map(i=>segment('Base'+i,51+i*32,415,26,22))}</Piece>
        {icon('Pad','pad',99,560,174)}
        {text('MoveLabel',99,672,22,'WASD 移动',c.muted)}
        {toggle('Pause',99,740,'pause','暂停 P')}
        {text('EnemyLabel',1341,77,21,'剩余敌军',c.muted)}
        {icon('EnemyIcon','r0',1304,136,48)}
        {text('Left',1370,136,44,'06',c.red,true)}
        {text('ScoreLabel',1341,241,21,'得 分',c.muted)}
        {text('Score',1341,283,32,'000000',c.gold,true)}
        {text('ChargeLabel',1341,364,21,'脉冲就绪',c.aqua)}
        <Piece name="Energy" size={[width,height]}>{[0,1,2,3,4,5,6,7].map(i=>segment('Energy'+i,1285+i*16,413,12,23))}</Piece>
        <Piece name="Pulse" size={[144,108]} at={pos(1341,517)}>
            <Piece name="Disc" size={[108,108]} parts={[image('skill')]} />
            <Piece name="Text" size={[0,0]} at={[0,6,0]} parts={[label(20,'脉冲 K')]} />
        </Piece>
        <Piece name="Fire" size={[150,129]} at={pos(1341,635)}>
            <Piece name="Disc" size={[129,129]} parts={[image('fire')]} />
            <Piece name="Text" size={[0,0]} at={[0,7,0]} parts={[label(25,'开火 J')]} />
        </Piece>
        {toggle('Sound',1341,740,'sound','音效 M')}
        {text('Notice',720,18,23,'',c.white)}
        {text('Hint',720,792,22,'',c.muted)}
    </Piece>
}

function help() {
    return <Piece name="Guide" size={[width,height]} active={false}>
        {text('Head',720,180,44,'作战手册',c.gold)}
        {text('Goal',720,251,28,'守住蓝色电台，击毁本关全部敌车')}
        {text('Keys',720,304,24,'方向键移动　Shift 原地瞄准　按住 J 或空格连射',c.muted)}
        {text('EMP',720,354,24,'K 清除敌弹，冻结敌车 3 秒　　P 暂停',c.aqua)}
        {icon('Brick','brick',478,426,42)}
        {text('Break',567,426,23,'砖墙可破')}
        {icon('Steel','steel',797,426,42)}
        {text('Block',884,426,23,'钢墙挡弹')}
        {icon('Repair','repair',478,490,46)}
        {text('Heal',592,490,23,'修复装甲和电台')}
        {icon('Rapid','rapid',797,490,46)}
        {text('Boost',898,490,23,'限时速射')}
        {text('Touch',720,548,22,'触屏可按住左侧方向盘，右侧开火或释放脉冲',c.muted)}
        {button('Back',720,627,'返 回')}
    </Piece>
}

export function Outpost() {
    return <Piece name="Outpost" size={[width,height]}>
        <Piece name="Home" size={[width,height]} parts={[image('outpost')]}>
            <Piece name="Embers" size={[width,height]} />
            {button('Start',306,441,'开始作战')}
            {button('Select',306,530,'选择关卡')}
            {button('Help',306,619,'操作说明')}
            {text('Keys',306,729,22,'↑ ↓  选择     ENTER  确认',c.muted)}
            {toggle('Audio',1337,61,'sound','音效 M')}
        </Piece>
        <Piece name="Arena" size={[width,height]} parts={[image('cockpit')]} active={false}>
            <Piece name="Field" size={[1026,702]}/>
            {hud()}
        </Piece>
        <Piece name="Overlay" size={[width,height]} active={false}>
            <Piece name="Shade" size={[width,height]} tint={[6,5,20]} opacity={174} parts={[image('builtin/white')]} />
            <Piece name="Panel" size={[756,606]} parts={[image('panel')]} />
            {help()}
            <Piece name="Choose" size={[width,height]} active={false}>
                {text('Head',720,174,42,'选择关卡',c.gold)}
                <Piece name="List" size={[width,height]}>{[1,2,3,4,5].map(i=>button('Stage'+i,720,181+i*78,'',534,68,28))}</Piece>
                {button('Back',720,641,'返回主菜单',288,64,26)}
                {button('Prev',485,641,'前页',140,64,24)}
                {button('Next',955,641,'后页',140,64,24)}
            </Piece>
            <Piece name="Result" size={[width,height]} active={false}>
                {text('Tag',720,182,25,'',c.muted)}
                {text('Head',720,254,57,'',c.gold)}
                {text('Summary',720,337,27,'')}
                {button('Primary',720,432,'')}
                {button('Retry',720,519,'重新挑战')}
                {button('Home',720,606,'返回主菜单')}
            </Piece>
        </Piece>
    </Piece>
}
