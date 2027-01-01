import type { Game } from '../app/game'
import type { Result } from '../app/result'
import { success } from '../app/result'
import type { Work } from '../farm/care'
import { capacityOf,compost,doseName,symptoms } from '../farm/soil'
import { obstruction,pathInfo,bushAt } from '../farm/plots'
import { cellName } from '../farm/field'
import { itemName,items } from '../content/items'
import type { Choice,Hud } from './hud'
import { operate,capacity,rank,points,reasons,type Job } from '../production/mill'

import type { Brush } from '../farm/plots'
export type { Brush } from '../farm/plots'
type Submit=(result:Result)=>void
export function fieldbook(g:Game,ui:Hud,submit:Submit,brush:(op:Brush)=>void,pin:()=>void,settings:()=>void,effect:(kind:'crop'|'water',product?:string,count?:number)=>void) {
    const act=(text:string,detail:string,op:Work,accent=false):Choice=>({text,detail,accent,act:()=>{
        const fruit=g.data.land.trees[g.selected]?.fruit
        const result=g.work(op)
        submit(result)
        if (!result.ok) return
        if (op==='pick' || op==='berry') effect('crop',op==='pick'?'pear':'berry',fruit??1)
        if (op==='water' || op==='irrigate') effect('water')
    }})
    function field() {
        const l=g.data.land,b=g.bed,p=g.plant
        const detail=obstruction(g,g.selected) || (p?itemName(items[p.seed].crop!.product):b?'耕地':'草地')
        const rows:Choice[]=[
            act('浇水','壶 '+l.can+' / '+capacityOf(l)+'  ·  W','water',true),
            act('浅井补水','共往返 '+l.trips+' 次','fill'),
            {text:'锁定详情',detail:'在田边查看实时诊断',act:pin},
            {text:'田间作业',detail:'除草 · 步道 · 连续操作',act:tasks},
            {text:'果木与堆肥',detail:'栽树 · 浆果 · 调肥',act:grove},
            {text:'地契与工具',detail:'扩地 · 改装 · 画质',act:tools}
        ]
        if (p && !b.health) rows[0]=act('移除枯株','腾空后可以补种','clear',true)
        const message=b?'水 '+b.water+'/3   健康 '+b.health+'   '+(symptoms(b).join(' · ')||'适宜'):'在田间选格后作业'
        ui.show({title:cellName(g.selected)+' · '+detail,subtitle:message,rows,live:field})
    }
    function tasks() {
        const l=g.data.land,id=g.selected,info=pathInfo(id,l.roads,l.extended)
        ui.show({title:'田间作业',back:field,subtitle:'步道'+(info.connected?'通向 A8':'未通到 A8')+'   ·   '+(info.enclosed?'已围合':'未围合'),rows:[
            {text:'连续开垦',detail:'按住空地再划过，Esc 停',act:()=>brush('till')},
            {text:'连续浇水',detail:'在每格停留片刻',act:()=>brush('water')},
            act('除叶','清晨可能再长','cut'),act('清根','同时除叶','pull'),
            act(l.roads.includes(id)?'挖去步道':'铺步道','铺在空草地上','road'),
            act(l.racks.includes(id)?'拆除藤架':'搭建藤架','有架采豆，下批早 1 秒','rack'),
            act('设置取水桩','选 A 列草地','stake'),
            act('移除枯株','保留耕地','clear'),
            {text:'连续采收',detail:'整丛吸附，一株只采一次',act:()=>brush('harvest')}
        ]})
    }
    function tools() {
        const l=g.data.land
        ui.show({title:'地契与工具',subtitle:'余额 '+g.data.cash+' 枚  ·  水壶 '+capacityOf(l)+' 份',back:field,rows:[
            {text:l.extended?'已购溪湾':'溪湾地契',detail:'I3–J5  ·  12 枚',act:l.extended?undefined:()=>ui.show({
                title:'购入溪湾六格',subtitle:'保留井旁通道，购地后可以直接开垦',back:tools,rows:[act('确认购地','支付 12 枚','annex',true)]})},
            act('加大水壶',l.level===2?'已满级':'容量 +2 · 3 枚','capacity'),
            act('改装宽嘴',l.wide?'已改装':'加宽至三格 · 5 枚','wide'),
            act('切换范围',!l.wide?'请先改装':l.narrow?'当前单格':'当前三格','focus'),
            act('更换快锄',l.fast?'已升级':'连续开垦提速 · 3 枚','fast'),
            {text:'画面与声音',detail:'特效 · 静音 · 阴影',act:settings}
        ]})
    }
    function grove() {
        const l=g.data.land,t=l.trees[g.selected],b=bushAt(g,g.selected)
        const rows:Choice[]=[{text:'堆肥与配料',detail:'两份落叶制一份肥',act:heap,accent:true}]
        rows.push(act('扫落叶','本格 '+(l.litter[g.selected]??0)+' 份','rake'),act('扫周围','本格与上下左右四格','sweep'))
        if (t) rows.push(act('修枝',t.branches>=2?'请趁早修剪':'多余枝条 '+t.branches,'prune'),
            act('摘山梨',t.fruit+' 份 · 渡口品评','pick'),act('砍树','释放土地，得到木柴','chop'))
        else if (b) rows.push(act('收浆果',b.ready?'还有 '+Math.ceil(b.ready/10)+' 秒':'可以摘了','berry'),act('挖除浆果丛','腾出四格','shovel'))
        else rows.push(act('种山梨树','一格草地 · 3 枚','tree'),act('栽浆果丛','四格草地 · 4 枚','bush'))
        ui.show({title:'果木与堆肥',subtitle:cellName(g.selected)+'  ·  '+(t?'三枝后暂停结果，修剪后恢复':'种在草地上，选中后再次打开'),back:field,rows,live:grove})
    }
    function heap() {
        const l=g.data.land,h=l.heap
        const status=h.due?Math.max(0,Math.ceil((h.due-g.data.tick)/10))+' 秒取出':'落叶 '+h.leaves+' / 2'
        const action=(op:Parameters<typeof compost>[1],i=0)=>()=>submit(compost(g,op,i))
        ui.show({title:'堆肥箱',live:heap,subtitle:status+'    ·    现有堆肥 '+g.quantity('compost')+' 份',back:grove,rows:[
            {text:'装入落叶',detail:'背包 '+g.quantity('leaves')+' 份',act:action('load')},
            {text:'封盖',detail:'熟成需 18 秒',act:action('seal')},
            {text:'取出堆肥',detail:'盖板留在箱上',act:action('empty')},
            ...['ash','peat'].map((k,i)=>({text:itemName(k),detail:(l.additives[i]?'已接入':'未接入')+' · 持有 '+g.quantity(k),
                act:()=>{ l.additives[i]=!l.additives[i];submit(success('配方已更新'));heap() }})),
            {text:'调配与施肥',detail:'保湿 2、3 或 4 轮',act:()=>ui.show({title:'配肥站',back:heap,subtitle:'消耗堆肥和已接入配料各一份，异方不能混装',rows:[
                {text:'调配一桶',detail:['基础 10 份 · 2 轮','单料 8 份 · 3 轮','双料 10 份 · 4 轮'][l.additives.filter(Boolean).length],act:action('mix')},
                {text:'分入左罐',detail:'3 份',act:action('left')},
                {text:'分入右罐',detail:'4 份',act:action('right')},
                ...l.doses.map((d,i)=>({text:['从桶施肥','左罐施肥','右罐施肥'][i],detail:d.units?doseName(d)+' '+d.units+' 份':'空',act:action('apply',i)}))
            ]})}
        ]})
    }
    function job(text:string,detail:string,op:Job,back:()=>void):Choice {
        return {text,detail,act:()=>{
            const result=operate(g,op)
            submit(result)
            back()
            ui.status(result.message)
        }}
    }
    function works() {
        const s=g.data,l=s.land,w=s.works
        const learned=(k:'press'|'canal')=>w.studied.includes(k)
        ui.show({title:'修造铺',subtitle:'销售 '+s.sales+' 枚  ·  等级 '+rank(s.sales)+'  ·  研究点 '+points(g)+'（5、20 枚各一点）',rows:[
            learned('canal')?{text:'支渠和收播机',detail:'已浇 '+w.watered+' 份',act:canals,accent:true}:job('研究灌溉','解锁支渠与收播机','canal',works),
            learned('press')?{text:'水磨制油',detail:w.mill.remaining?'压榨中':'查料筐与油罐',act:mill,accent:true}:job('研究制油','解锁水磨','press',works),
            {text:'分水闸',detail:'上 '+l.upper+' · 下 '+l.lower+' · 用 '+l.used,act:gate},
            {text:'蜂场',detail:'成熟油菜供花蜜',act:hive},
            {text:'画面与声音',detail:'风动 · 阴影 · 静音',act:settings}
        ]})
    }
    function gate() {
        const l=g.data.land
        ui.show({title:'分水闸',subtitle:'上渠 '+l.upper+'  ·  下渠 '+l.lower+'  ·  已用 '+l.used+'  /  6',back:works,rows:[
            act('拨给上渠','移一份去灌溉','upper'),act('拨给下渠','移一份给水磨','lower'),
            act('上渠手动放水',cellName(g.selected)+' 补一份水','irrigate'),
            {text:'明晨配额',detail:'上 '+l.quota+' · 下 '+(6-l.quota)}
        ]})
    }
    function canals() {
        const w=g.data.works,t=w.track,at=(i:number)=>i<0?'未设置':cellName(i)
        ui.show({title:'支渠和收播机',subtitle:cellName(g.selected)+'  ·  各浇左右三格，余水 '+g.data.land.upper+' 份',back:works,rows:[
            job('上游支渠',at(w.channels[0])+' → 选中格','left',canals),
            job('下游支渠',at(w.channels[1])+' → 选中格','right',canals),
            job('关上游',at(w.channels[0]),'disableLeft',canals),job('关下游',at(w.channels[1]),'disableRight',canals),
            {text:'收播轨道',detail:'起点 '+at(t.start),act:rail}
        ]})
    }
    function rail() {
        const t=g.data.works.track,at=(i:number)=>i<0?'未设置':cellName(i)
        ui.show({title:'收播轨道',back:canals,live:rail,subtitle:'选 A–F 列作为起点，向东作业三格',rows:[
                job('铺设或移位','起点 '+at(t.start),'setRail',rail),
                job('拆接中段',t.links[1]?'已接通':'已断开','middle',rail),
                job('投一粒青菜种','料箱 '+t.seed+' / 12','seed',rail),
                job('取出收成','收获箱 '+t.stock+' / 3','empty',rail),
                job(t.active?'暂停':'启动','每 2 秒收或播一次','auto',rail)
        ]})
    }
    function mill() {
        const m=g.data.works.mill,issues=reasons(g)
        ui.show({title:'水磨 '+m.id+'  ·  '+(m.level===1?'单轮':'双轮'),back:works,live:mill,
            subtitle:'料 '+m.grain+'   ·   水 '+g.data.land.lower+'   ·   油 '+m.oil+' / '+capacity(m)+'   ·   剩 '+Math.ceil(m.remaining/10)+' 秒',rows:[
            job(m.inlet?'拆进料筐':'接进料筐','最多 12 份','inlet',mill),
            job(m.outlet?'拆出料罐':'接出料罐','预留 '+m.reserved+' 份','outlet',mill),
            job('投入两份油籽','背包 '+g.quantity('oilseed')+' 份','load',mill),
            job('压榨一批','油籽 2  ·  下渠 2','start',mill),
            job('收油入包','成品 '+m.oil+' 份','collect',mill),
            job('原位升级',m.level===1?'双轮 6 枚':'已装双轮','upgrade',mill),
            ...issues.map(issue=>({text:'停机诊断',detail:issue}))
        ]})
    }
    function hive() {
        const h=g.data.works.hive
        ui.show({title:'山花蜂场',live:hive,subtitle:'花蜜 '+h.nectar+' / 5    ·    已装 '+h.bottles+' 瓶    ·    损耗 '+h.lost,back:works,rows:[
            job('取蜂蜜','累计已取 '+h.collected+' 瓶','bottle',hive),
            job('中断采集','清空散蜜，保留成瓶','interrupt',hive),
            job('扩大蜂箱',h.level===1?'5 枚':'已升级','hive',hive),
            {text:'每 2 秒采蜜',detail:'保留开花的成熟油菜'}
        ]})
    }
    return {field,works,gate}
}
