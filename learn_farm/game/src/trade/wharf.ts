import type { Game } from '../app/game.ts'
import { success,reject } from '../app/result.ts'
import { dayLength, items, itemName } from '../content/items.ts'
import { amount, take, give } from '../bag/stacks.ts'

export const voyage=(tick:number)=>Math.floor(tick/(3*dayLength))+1
export const open=(tick:number)=>tick%(3*dayLength)>=2*dayLength
export const boundary=(tick:number)=> (open(tick)?3:2)*dayLength-tick%(3*dayLength)
export const vegetables=['greens','bean','amaranth']
export const contracts=['greens','bean']
export const promotion=(tick:number)=>1+voyage(tick)%2
type Manifest={item:string,units:number}
type Receipt={trip:number,cash:number,rest:Manifest[]}
type Pear={id:number,grams:number}
export type Fair={trip:number,pear:Pear}
// 对手重量只由班次决定。先按重量，再按稳定编号排序，同重共享名次。
export function ranking({trip,pear}:Fair) {
    const entries=['岭上果园','乌篷船家','河口花圃'].map((name,i)=>({
        name,id:i,grams:150+(trip*31+i*53)%151
    }))
    entries.push({name:'我的山梨 '+pear.id+' 号',id:3,grams:pear.grams})
    entries.sort((a,b)=>b.grams-a.grams || a.id-b.id)
    return entries.map(p=>({...p,rank:1+entries.findIndex(q=>q.grams===p.grams)}))
}
export function portState() {
    return {
        price:6, cargo:[] as Manifest[], due:0,
        deals:[] as {item:string,price:number,tick:number}[],
        receipts:[] as Receipt[], orders:[false,false], combo:false, relief:0,
        next:1,pears:[] as Pear[],entry:null as Pear|null,medals:0,lastShow:null as Fair|null
    }
}
export function bonus(g:Game) {
    const dock=g.data.dock
    return dock.combo && vegetables.every(k=>dock.cargo.some(c=>c.item===k && c.units>0))
}
// 只有已离港的收据可领。本班成交额单列，领取之前都不算现金或累计销售。
export function balance(d:ReturnType<typeof portState>) {
    let ready=0,rest=0
    for (const r of d.receipts) {
        ready+=r.cash
        for (const c of r.rest) rest+=c.units
    }
    return {pending:d.due,ready,rest}
}
// 到达新班次时先清算，再开放新订单。货款与余货一起封存。
export function depart(g:Game) {
    const s=g.data,d=s.dock
    if (d.cargo.length || d.due) d.receipts.push({trip:voyage(s.tick)-1,cash:d.due,rest:d.cargo})
    d.cargo=[]
    d.price=6
    d.due=0
    d.deals=[]
    d.orders=[false,false]
    d.combo=false
    d.entry=null
    s.revision++
}
export function passenger(g:Game) {
    const s=g.data,d=s.dock
    if (!open(s.tick) || s.tick%dayLength===0 || s.tick%100!==0 || !d.cargo.length) return false
    const c=d.cargo[0]
    const price=d.price+(bonus(g)?promotion(s.tick):0)
    d.due+=price
    d.deals.push({item:c.item,price,tick:s.tick})
    if (!--c.units) d.cargo.shift()
    g.onAction?.('卖菜',c.item,'班船')
    return true
}
export function consign(g:Game,item:string,n:number,trip=voyage(g.data.tick)) {
    const s=g.data,d=s.dock
    if (trip!==voyage(s.tick) || !vegetables.includes(item) || !take(s.bag,item,n)) return reject('班次已变或蔬菜不足')
    const c=d.cargo.find(c=>c.item===item)
    if (c) c.units+=n
    else d.cargo.push({item,units:n})
    g.onAction?.('寄售',item,'班船')
    return success(itemName(item)+' × '+n+' 已交船')
}
export function claim(g:Game,trip:number) {
    const s=g.data,d=s.dock,receipt=d.receipts.find(r=>r.trip===trip)
    if (!receipt) return reject('尚未收船或已经领过')
    const copy=structuredClone(s.bag)
    if (!receipt.rest.every(c=>give(copy,c.item,c.units))) return reject('请先清理背包')
    s.bag=copy
    s.cash+=receipt.cash
    s.sales+=receipt.cash
    d.receipts=d.receipts.filter(r=>r!==receipt)
    g.onAction?.('收船','','班船')
    return success('已取余货和 '+receipt.cash+' 枚')
}
export function order(g:Game,index:number,trip:number) {
    const s=g.data,d=s.dock
    if (trip!==voyage(s.tick) || !contracts[index] || d.orders[index] || !take(s.bag,contracts[index],1))
        return reject('请检查班次、库存和交单状态')
    d.orders[index]=true
    const coins=6+(d.orders.every(Boolean)?4:0)
    s.cash+=coins
    s.sales+=coins
    g.onAction?.('卖菜',contracts[index],'茶棚')
    return success('茶棚收货，入账 '+coins+' 枚')
}
export function promote(g:Game,trip:number) {
    const s=g.data,d=s.dock
    if (trip!==voyage(s.tick) || d.combo || s.cash<1) return reject('已购、班次已变或余额不足')
    d.combo=true
    s.cash--
    return success('拼篮已购，三种蔬菜齐备即加价')
}
export function recordPears(g:Game,n:number) {
    const d=g.data.dock
    for(let i=0;i<n;i++) {
        const id=d.next++
        d.pears.push({id,grams:120+(id*73+g.data.tick)%201})
    }
}
export function present(g:Game,id:number,show:boolean,trip:number) {
    const s=g.data,d=s.dock,p=d.pears.find(p=>p.id===id)
    if (!p || trip!==voyage(s.tick) || (show && d.entry)) return reject('本班已评或找不到此梨')
    d.pears=d.pears.filter(p=>p.id!==id)
    if (!show) {
        s.cash+=4
        s.sales+=4
        return success('卖出 '+p.grams+' 克山梨')
    }
    d.entry=p
    d.lastShow={trip,pear:{...p}}
    if (p.grams>=200) d.medals++
    return success(p.grams+' 克山梨'+(p.grams>=200?'获纪念章':'已参评'))
}
export function recovery(g:Game,resell=false) {
    const s=g.data,d=s.dock
    if (resell) {
        if (!take(s.bag,'pond',1)) return reject('请先将池子收回背包')
        s.cash+=4
        return success('回收款 4 枚，不计销售')
    }
    const assets=s.bag.slots.some(t=>items[t.item].sell || items[t.item].crop || t.item==='pond') ||
        s.ponds.length || d.receipts.length || d.pears.length || d.cargo.length || d.due ||
        Object.keys(s.crops).some(i=>s.land.beds[+i].health) || s.works.mill.oil || s.works.mill.reserved ||
        s.works.track.stock || s.works.track.seed || s.works.hive.bottles || s.land.bushes.length || Object.keys(s.land.trees).length
    if (assets || s.cash>=2 || d.relief===voyage(s.tick) || !give(s.bag,'greensSeed')) return reject('有可用资产、已领取或背包已满')
    d.relief=voyage(s.tick)
    return success('本班救济种 +1')
}
