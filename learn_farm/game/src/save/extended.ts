import type { Snapshot } from '../app/game.ts'
import { freshBed,landscapeState } from '../farm/soil.ts'
import { workshop,rank,capacity } from '../production/mill.ts'
import { portState,vegetables,voyage } from '../trade/wharf.ts'
import { footprint } from '../farm/crops.ts'
import { valid,column } from '../farm/plots.ts'

export function migrate(old:Snapshot) {
    const land=landscapeState()
    if (Array.isArray(old.soil)) for (const id of old.soil) if (valid(id,false)) land.beds[id]=freshBed()
    return {...old,land,works:workshop(),dock:portState(),bonusUntil:0,juice:0}
}

const count=(n:number,limit=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n) && n>=0 && n<=limit
const counters=(...numbers:number[])=>numbers.every(n=>count(n))
const flags=(values:boolean[],length:number)=>Array.isArray(values) && values.length===length && values.every(n=>typeof n==='boolean')
export function checkExtended(s:Snapshot,occupied:Set<number>) {
    const l=s.land,d=s.dock,w=s.works,m=w.mill,h=w.hive,t=w.track
    const cell=(id:number)=>valid(id,l.extended)
    const position=(id:number)=>id===-1 || cell(id)
    const claim=(i:number)=>cell(i) && !occupied.has(i) && !s.soil.includes(i) && !!occupied.add(i)
    if (!flags([l.extended,l.fast,l.wide,l.narrow],4) || !count(l.level,2) || !count(l.can,3+l.level*2) ||
        !counters(l.upper,l.lower,l.used,l.quota,l.trips) || l.upper+l.lower+l.used!==6 ||
        l.upper>l.quota || l.lower>6-l.quota || !count(s.juice,10) || !count(s.bonusUntil)) return '渠道或水壶损坏'
    if (Object.keys(l.beds).length!==s.soil.length) return '耕地与湿度数量不符'
    if (l.fallow!==undefined) {
        if (!l.fallow || typeof l.fallow!=='object' || Array.isArray(l.fallow)) return '休耕记录损坏'
        for (const [id,b] of Object.entries(l.fallow)) {
            if (String(+id)!==id || !cell(+id) || s.soil.includes(+id) || !b ||
                !count(b.water,3) || !count(b.elapsed,99)) return '休耕记录损坏'
        }
    }
    for (const id of s.soil) {
        const b=l.beds[id]
        if (!b || !count(b.water,3) || !count(b.elapsed,99) || !count(b.health,100) ||
            !count(b.feed,4) || !count(b.weeds,2) || typeof b.rich!=='boolean') return '土壤记录损坏'
    }
    if (!Array.isArray(l.roads) || !Array.isArray(l.racks) || !Array.isArray(l.bushes) ||
        l.well!==-1 && (column(l.well)!==0 || !claim(l.well)) || !l.roads.every(claim) ||
        new Set(l.racks).size!==l.racks.length ||
        !l.racks.every(i=>s.soil.includes(i) && !occupied.has(i) && (!s.crops[i] || s.crops[i].seed==='beanSeed'))) return '道路或支架冲突'
    if (l.litter!==undefined && (!l.litter || typeof l.litter!=='object' || Array.isArray(l.litter) ||
        Object.entries(l.litter).some(([id,n])=>String(+id)!==id || !cell(+id) || !count(n,4) || !n))) return '落叶记录损坏'
    for (const [id,a] of Object.entries(l.trees)) {
        if (String(+id)!==id || !claim(+id) || !count(a.age) || !count(a.fruit,3) ||
            (l.litter===undefined?!count(a.leaves!,4):a.leaves!==undefined) || !count(a.branches,4)) return '果树损坏'
    }
    for (const b of l.bushes) {
        const cells=footprint(b.cell)
        if (cells.length!==4 || !cells.every(claim) || !count(b.ready,100)) return '浆果丛损坏'
    }
    if (!flags(l.additives,2) || !Array.isArray(l.doses) || l.doses.length!==3 ||
        !l.doses.every(x=>count(x.units,10) && typeof x.rich==='boolean' &&
            (x.recipe===undefined || (x.rich?x.recipe==='both':['base','ash','peat'].includes(x.recipe)))) || !count(l.heap.leaves,2) ||
        !count(l.heap.due) || l.heap.due && l.heap.leaves!==2) return '堆肥记录损坏'
    if (!Array.isArray(w.studied) || new Set(w.studied).size!==w.studied.length || w.studied.length>rank(s.sales) ||
        w.studied.some(k=>k!=='press'&&k!=='canal') || !Array.isArray(w.channels) ||
        w.channels.length!==2 || !w.channels.every(position) || !count(w.watered)) return '研究记录损坏'
    if (m.id!==1 || ![1,2].includes(m.level) || !flags([m.inlet,m.outlet],2) || !count(m.remaining,100) ||
        m.reserved!==Number(!!m.remaining) || m.reserved && !(m.inlet && m.outlet) || !count(m.grain,12) ||
        !count(m.oil,capacity(m)-m.reserved) || !flags(t.links,3) || !position(t.start) ||
        t.start>=0 && column(t.start)>5 || !count(t.stock,3) || !count(t.seed,12) || typeof t.active!=='boolean' ||
        !w.studied.includes('canal') && (t.start>=0 || w.channels.some(i=>i>=0)) ||
        !w.studied.includes('press') && (m.inlet || m.outlet || m.level!==1 || m.oil || m.grain)) return '设备或库存损坏'
    if (![1,2].includes(h.level) || !count(h.nectar,4) || !count(h.bottles,h.level*3) ||
        !counters(h.made,h.lost,h.collected) || h.made!==h.lost+h.nectar+5*(h.bottles+h.collected)) return '蜂场记录损坏'
    if (!flags(d.orders,2) || ![6,8].includes(d.price) || typeof d.combo!=='boolean' ||
        !counters(d.next,d.medals,d.due) || !count(d.relief,voyage(s.tick)) || !d.next ||
        ![d.cargo,d.deals,d.pears,d.receipts].every(Array.isArray)) return '渡口记录损坏'
    const cargo=(list:typeof d.cargo)=>Array.isArray(list) && new Set(list.map(c=>c.item)).size===list.length &&
        list.every(c=>vegetables.includes(c.item) && count(c.units) && c.units>0)
    if (!cargo(d.cargo) || new Set(d.receipts.map(r=>r.trip)).size!==d.receipts.length ||
        d.receipts.some(r=>!r.trip || !count(r.trip,voyage(s.tick)-1) || !cargo(r.rest) || !count(r.cash)) ||
        d.deals.some(x=>!vegetables.includes(x.item)||!count(x.price,10)||!count(x.tick,s.tick)) ||
        d.deals.reduce((sum,x)=>sum+x.price,0)!==d.due) return '寄售账目损坏'
    const fruit=d.entry?[...d.pears,d.entry]:d.pears
    if (fruit.some(p=>!count(p.id,d.next-1) || !p.id || !count(p.grams,320) || p.grams<120) ||
        new Set(fruit.map(p=>p.id)).size!==fruit.length) return '品评篮损坏'
    if (d.lastShow!=null) {
        const {trip,pear}=d.lastShow
        if (!trip || !count(trip,voyage(s.tick)) || !pear?.id || !count(pear.id,d.next-1) ||
            !count(pear.grams,320) || pear.grams<120 || d.pears.some(p=>p.id===pear.id) ||
            (trip===voyage(s.tick)?d.entry?.id!==pear.id || d.entry.grams!==pear.grams:!!d.entry)) return '品评榜损坏'
    }
    return ''
}
