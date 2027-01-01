import type { Game } from '../app/game'
import { symptoms } from '../farm/soil'
import { bushAt,obstruction, type Brush } from '../farm/plots'
import { balance,boundary,open } from '../trade/wharf'
import { cellName } from '../farm/field'
import { items } from '../content/items'
import { remaining } from '../farm/crops'

export interface Mode { stop:number,brush:Brush,demo:boolean }
export function diagnosis(game:Game,node:(key:string)=>cc.Node,mode:Mode,pin:number,hover:number,paint:(n:cc.Node,key:string)=>void) {
    const {stop,brush,demo}=mode
    const s=game.data,l=s.land,port=stop>=0,plant=game.plant
    const label=(key:string)=>node(key).getComponent(cc.Label)!
    node('Tools').active=node('Zoom').active=node('Navigation').active=!port
    node('WharfBar').active=port
    const can=node('Can')
    can.active=!port && brush==='off'
    if (can.active) paint(can,'can:'+(l.level*2+Number(l.wide && !l.narrow)))
    label('Brand/PlotSize').string=demo?'试玩 · 不写档':port?'河湾渡口':l.extended?'溪湾  ·  70 格':'试验田  ·  8 × 8'
    label('WharfBar/Enter/EnterName').string=['菜社','茶棚','修造铺'][stop]??''
    const ferry=(open(s.tick)?'离港 ':'开市 ')+Math.ceil(boundary(s.tick)/10)+' 秒'
    label('Actions/Field/FieldTitle').string=port?'班船寄售':brush==='off'?'田间':'停止连作'
    label('Actions/Field/FieldHint').string=port?ferry:'壶 '+l.can+' · 渠 '+l.upper+' / '+l.lower
    label('Actions/Works/WorksTitle').string=port?'收船账本':'修造铺'
    const bill=balance(s.dock)
    label('Actions/Works/WorksHint').string=port?(s.dock.receipts.length?'可领 '+bill.ready+' 枚 · 余 '+bill.rest:'本班未结 '+bill.pending+' 枚'):
        s.works.mill.remaining?'压榨 '+Math.ceil(s.works.mill.remaining/10)+' 秒':'水磨 · 蜂场'
    label('Actions/Port/PortTitle').string=port?'回到田间':'河湾渡口'
    label('Actions/Port/PortHint').string=port?'返回农场':s.dock.receipts.length?'有货待领':ferry
    const locked=pin>=0?pin:hover
    node('Inspector').active=locked>=0 && !port && (pin>=0 || !!l.beds[locked] || !!l.litter[locked] || !!obstruction(game,locked))
    if (node('Inspector').active) {
        const b=l.beds[locked],p=s.crops[locked],t=l.trees[locked]
        const bush=bushAt(game,locked)
        const progress=p?p.age/items[p.seed].crop!.growth:b?b.health/100:bush?1-bush.ready/100:t?t.fruit/3:0
        label('Inspector/Diagnose').string=cellName(locked)+(pin>=0?' 已锁定 · 点击关闭':' 悬停 · 按 I 锁定')+'\n'+(b?'水 '+b.water+'/3 · 肥 '+b.feed+' · 健康 '+b.health+
            '\n'+(symptoms(b).join('、')||'状态良好')+(p?' · 生长 '+Math.floor(progress*100)+'%':''):
            bush?'浆果丛 · 四格共用一株\n'+(bush.ready?'再等 '+Math.ceil(bush.ready/10)+' 秒':'可采一份浆果'):
            t?'果实 '+t.fruit+' · 落叶 '+(l.litter[locked]??0)+'\n'+(t.branches>=2?'请修剪多余枝条':'枝条正常'):
            l.litter[locked]?'落叶 '+l.litter[locked]+' 份 · 可扫起':obstruction(game,locked)||'草地')
        paint(node('Inspector/Meter'),'meter:'+Math.floor(100*progress))
    }
    const guide=port?'河湾渡口  /  '+['溪谷菜社','河边茶棚','修造铺'][stop]+'  ·  方向键换站，回车进入':
        brush!=='off'?'按住'+({water:'浇水',till:'开垦',harvest:'采收'})[brush]+'，移到下一格继续 · Esc 结束':
        demo?'试玩 · 果露 '+s.juice+'/10 · '+(s.tick<s.bonusUntil?'双收剩 '+Math.ceil((s.bonusUntil-s.tick)/10)+' 秒':'双收已结束'):
        s.works.channels.some(i=>i>=0) && !l.upper?'上渠已用完 · W 可手动浇水':
        l.trees[game.selected]?.branches>=2?'枝条过长 · 田间 → 果木与堆肥 → 修枝':
        plant && !game.alive?'先清除枯株，再选种播种':
        plant && !game.bed.water && remaining(plant)>0?(plant.age?'缺水停长':'干种休眠')+' · 按 W 浇水，壶空时去田间补水':
        plant && game.bed.weeds===2?'杂草影响健康 · 田间 → 田间作业 → 清根':
        s.sales===0?(game.quantity('greens')?'③ 打开菜社，出售小青菜':plant?!remaining(plant)?'② 点击采收，把小青菜放入背包':'等青菜成熟，点钱袋可加速':game.bed?'② 在耕地播下第一粒种子':'① 选一格草地，点下方「开垦地块」'):
        !plant && s.sales===5 && game.quantity('greensSeed')<2?'④ 在菜社买一粒青菜种，完成第一轮':''
    node('Hint').active=!!guide
    label('Hint/Step').string=guide
}
