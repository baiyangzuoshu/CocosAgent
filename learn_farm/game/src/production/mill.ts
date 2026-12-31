import type { Game } from '../app/game.ts'
import { success,reject } from '../app/result.ts'
import { give,take,amount } from '../bag/stacks.ts'
import { water } from '../farm/care.ts'
import { column,row,parcel } from '../farm/plots.ts'
import { remaining } from '../farm/crops.ts'

export type Topic='canal'|'press'
export const goods=(game:Game)=> (['canal','press'] as const).filter(k=>game.data.works.studied.includes(k))
export const rank=(sales:number)=>sales>=20?2:sales>=5?1:0
export const points=(game:Game)=>rank(game.data.sales)-game.data.works.studied.length
export function workshop() {
    return {
        studied:[] as Topic[], channels:[-1,-1], watered:0,
        mill:{id:1,level:1,inlet:false,outlet:false,grain:0,oil:0,remaining:0,reserved:0},
        track:{start:-1,links:[true,true,true],seed:0,stock:0,active:false},
        hive:{level:1,nectar:0,bottles:0,collected:0,lost:0,made:0}
    }
}
type Mill=ReturnType<typeof workshop>['mill']
export const capacity=(m:Mill)=>m.level*3
export function reasons(g:Game) {
    const m=g.data.works.mill
    const issues:string[]=[]
    if (!g.data.works.studied.includes('press')) issues.push('先研究制油')
    if (!m.inlet) issues.push('接进料筐')
    if (!m.outlet) issues.push('接出料罐')
    if (m.grain<2) issues.push('补足两份油籽')
    if (g.data.land.lower<2) issues.push('下渠需两份水')
    if (m.oil+m.reserved>=capacity(m)) issues.push('出油罐满，请取油')
    if (m.remaining) issues.push('正在压榨')
    return issues
}
export function startMill(g:Game) {
    const issues=reasons(g)
    if (issues.length) return reject(issues.join(' · '))
    const m=g.data.works.mill, l=g.data.land
    l.lower-=2
    l.used+=2
    m.grain-=2
    m.reserved=1
    m.remaining=m.level===1?100:50
    return success('已投料，预留一份油位')
}
export function upgrade(g:Game,model:'twin'|'hand') {
    const s=g.data, m=s.works.mill
    const next={...m,level:2}
    if (model!=='twin' || capacity(next)<m.oil+m.reserved) return reject('接口或容量不兼容')
    if (!s.works.studied.includes('press') || m.level!==1 || s.cash<6) return reject('需研究制油、原型水磨和 6 枚钱')
    s.cash-=6
    s.works.mill=next
    return success('双轮就位，下批耗时减半')
}
export type Job='load'|'inlet'|'outlet'|'start'|'collect'|'upgrade'|'left'|'right'|'disableLeft'|'disableRight'|
    'setRail'|'middle'|'seed'|'empty'|'auto'|'bottle'|'interrupt'|'hive'|Topic
export function operate(g:Game,op:Job,item='oilseed') {
    const s=g.data,w=s.works,m=w.mill,h=w.hive,t=w.track
    switch(op) {
        case 'canal':case 'press':
            if (points(g)<1 || w.studied.includes(op)) return reject('已研究或研究点不足')
            w.studied.push(op)
            return success('修造铺已更新')
        case 'inlet':case 'outlet':
            if (m.remaining || !w.studied.includes('press')) return reject('需要研究制油并等待停机')
            m[op]=!m[op]
            return success(m[op]?'端口已接通':'端口已分离')
        case 'load':
            if (!m.inlet || item!=='oilseed' || m.grain>10 || !take(s.bag,item,2)) return reject('需要进料筐、两份油籽和空位')
            m.grain+=2
            return success('进料筐 +2')
        case 'start':return startMill(g)
        case 'upgrade':return upgrade(g,'twin')
        case 'collect':
            if (!m.outlet || !give(s.bag,'oil',m.oil)) return reject('请连接有油的罐并留空位')
            m.oil=0
            return success('菜籽油已入包')
        case 'left':case 'right':case 'disableLeft':case 'disableRight':
            if (!w.studied.includes('canal')) return reject('先研究灌溉')
            w.channels[op==='left'||op==='disableLeft'?0:1]=op.startsWith('disable')?-1:g.selected
            return success('支渠范围已更新',true)
        case 'setRail':
            if (column(g.selected)>5 || !w.studied.includes('canal')) return reject('研究灌溉后从 A–F 列向东铺设')
            t.start=g.selected
            return success('三段轨道已就位',true)
        case 'middle':
            if (t.start<0) return reject('先铺设轨道')
            t.links[1]=!t.links[1]
            return success(t.links[1]?'中段已接通':'中段已断开',true)
        case 'seed':
            if (t.seed>=12 || !take(s.bag,'greensSeed',1)) return reject('需要青菜种和空位')
            t.seed++
            return success('料箱 +1')
        case 'empty':
            if (!give(s.bag,'greens',t.stock)) return reject('需要收成和背包空位')
            t.stock=0
            return success('收获箱已清空')
        case 'auto':
            if (t.start<0) return reject('先铺设轨道')
            t.active=!t.active
            return success(t.active?'每两秒作业一次':'收播机已暂停')
        case 'hive':
            if (h.level===2 || s.cash<5) return reject('已升级或余额不足')
            s.cash-=5
            h.level=2
            return success('蜂箱已扩容')
        case 'bottle':
            if (!give(s.bag,'honey',h.bottles)) return reject('需要瓶装蜂蜜和背包空位')
            h.collected+=h.bottles
            h.bottles=0
            return success('蜂蜜已入包')
        case 'interrupt':
            h.lost+=h.nectar
            h.nectar=0
            return success('已中断，本批花蜜损耗已记账')
    }
}

export function irrigate(g:Game) {
    const s=g.data,w=s.works,l=s.land
    // 两条支渠稳定排序。重叠位置每轮只领取一次。
    const cells=new Set<number>()
    for (const center of w.channels) if (center>=0)
        for (const dx of [-1,0,1]) cells.add(parcel(column(center)+dx,row(center),l.extended))
    let changed=false
    for (const id of cells) if (l.beds[id]?.water<=1 && water(g,id,true)) {
        changed=true
        w.watered++
    }
    return changed
}

export function machines(g:Game) {
    const s=g.data,w=s.works,m=w.mill,t=w.track,h=w.hive
    let changed=false
    if (m.remaining && !--m.remaining) {
        m.oil+=m.reserved
        m.reserved=0
        changed=true
    }
    if (s.tick%20) return changed
    const flowers=Object.entries(s.crops).filter(([id,p])=>p.seed==='oilseedSeed' && !remaining(p) && s.land.beds[+id].health>0)
    if (flowers.length && h.bottles<h.level*3) {
        const delta=Math.min(flowers.length,h.level+1)
        h.nectar+=delta
        h.made+=delta
        if (h.nectar>=5) { h.nectar-=5; h.bottles++;changed=true }
    }
    if (t.active && t.start>=0) for (let k=0;k<3 && t.links[k];k++) {
        const i=t.start+k, p=s.crops[i],bed=s.land.beds[i]
        if (!bed || !bed.health || g.pondAt(i)!==undefined || s.land.racks.includes(i)) continue
        if (!p && t.seed) {
            t.seed--
            s.crops[i]={seed:'greensSeed',id:s.nextPlant++,age:0,picked:0}
            g.clearHistory()
            changed=true
        } else if (p?.seed==='greensSeed' && !remaining(p) && t.stock<3) {
            delete s.crops[i]
            t.stock++
            changed=true
        }
    }
    return changed
}
