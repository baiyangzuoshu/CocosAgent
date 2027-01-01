import { reject, success } from '../app/result.ts'
import type { Game } from '../app/game.ts'
import { give, take, amount } from '../bag/stacks.ts'
import { remaining,stage } from './crops.ts'
import { near } from './plots.ts'

export interface Bed {
    water:number
    elapsed:number
    health:number
    weeds:number // 1 残根，2 长叶
    feed:number
    rich:boolean
}
export const freshBed = ():Bed=>({water:3,elapsed:0,health:100,weeds:0,feed:0,rich:false})
export type Recipe='base'|'ash'|'peat'|'both'
export type Dose={ units:number, rich:boolean, recipe?:Recipe }
// 旧版只记录浓度，不能从余量反推单料种类。
export const recipeOf=(d:Dose)=>d.recipe??(d.rich?'both':'legacy')
export const doseName=(d:Dose)=>({
    base:'基础肥',ash:'草木灰肥',peat:'腐殖土肥',both:'灰土浓肥',legacy:'旧保湿肥'
})[recipeOf(d)]
export type Tree={age:number,branches:number,leaves?:number,fruit:number}
export function landscapeState() {
    return {
        extended:false, well:-1, roads:[] as number[], racks:[] as number[],
        beds:{} as Record<number,Bed>, fallow:{} as Record<number,Pick<Bed,'water'|'elapsed'>>,
        trees:{} as Record<number,Tree>, litter:{} as Record<number,number>, bushes:[] as {cell:number,ready:number}[],
        can:3, level:0, wide:false, narrow:false, trips:0, fast:false,
        upper:4, lower:2, used:0, quota:4,
        heap:{leaves:0,due:0}, additives:[false,false], doses:[0,1,2].map(():Dose=>({units:0,rich:false}))
    }
}
export type Land=ReturnType<typeof landscapeState>
export const capacityOf=(l:Land)=>3+l.level*2
export function transfer(from:Dose,to:Dose,n:number) {
    if (from===to || !Number.isInteger(n) || n<=0 || n>from.units || n+to.units>10 ||
        (to.units && recipeOf(to)!==recipeOf(from))) return false
    to.rich=from.rich
    if (from.recipe) to.recipe=from.recipe
    else delete to.recipe
    from.units-=n
    to.units+=n
    return true
}

export function compost(game:Game,op:'load'|'seal'|'empty'|'mix'|'apply'|'left'|'right',tank=0) {
    const s=game.data,l=s.land,h=l.heap,d=l.doses[tank]
    switch(op) {
        case 'load':
            if (h.due || h.leaves>=2 || !take(s.bag,'leaves',1)) return reject('需要空位和一份落叶')
            h.leaves++
            return success('落叶已入箱')
        case 'seal':
            if (h.leaves!==2 || h.due) return reject('装满两份落叶后封盖')
            h.due=s.tick+180
            return success('已封盖，18 秒后取肥')
        case 'empty':
            if (!h.due || h.due>s.tick || !give(s.bag,'compost')) return reject('堆肥尚未熟成或背包已满')
            h.leaves=h.due=0
            return success('堆肥 +1，盖板留在箱上')
        case 'mix': {
            const recipe=['compost',...['ash','peat'].filter((_,i)=>l.additives[i])]
            if (d.units || recipe.some(k=>!amount(s.bag,k))) return reject('清空调配桶并备齐配料')
            recipe.forEach(k=>take(s.bag,k,1))
            d.rich=recipe.length===3
            d.recipe=d.rich?'both':l.additives[0]?'ash':l.additives[1]?'peat':'base'
            d.units=recipe.length===2?8:10
            return success(doseName(d)+' '+d.units+' 份')
        }
        case 'left':case 'right': {
            const left=op==='left'
            return transfer(l.doses[0],l.doses[left?1:2],left?3:4) ? success('已完成分装'):reject('余量、容量或品质不合')
        }
        case 'apply': {
            const b=l.beds[game.selected]
            if (!d.units || !b || b.feed) return reject('请检查肥液和田间余肥')
            d.units--
            b.feed=d.rich?4:d.recipe==='ash'||d.recipe==='peat'?3:2
            b.rich=d.rich
            game.clearHistory()
            return success('本格保湿 '+b.feed+' 轮',true)
        }
    }
}

export function symptoms(b:Bed) {
    return [b.water?'':'缺水',b.weeds===2?'杂草':'',!b.health?'枯萎':''].filter(Boolean)
}
export function daily(l:Land) {
    l.upper=l.quota
    l.lower=6-l.upper
    l.used=0
    // 同一清晨新长出的草不能再传播一次。
    const seeds=new Set<number>()
    for (const [id,b] of Object.entries(l.beds)) {
        if (b.weeds===2) {
            const other=near(+id,l.extended).find(i=>l.beds[i] && !l.beds[i].weeds)
            if (other!==undefined) seeds.add(other)
        }
        if (b.weeds===1) b.weeds=2
    }
    for (const id of seeds) l.beds[id].weeds=1
}
export function grow(game:Game) {
    const s=game.data,l=s.land
    let changed=false
    for (const [id,t] of Object.entries(l.trees)) {
        t.age++
        if (t.age%120===0) {
            if (t.branches<3) t.fruit=Math.min(3,t.fruit+1)
            t.branches=Math.min(4,t.branches+1)
            l.litter[+id]=Math.min(4,(l.litter[+id]??0)+1)
            changed=true
        }
    }
    for (const b of l.bushes) if (b.ready && !--b.ready) changed=true
    for (const [id,p] of Object.entries(s.crops)) {
        const b=l.beds[+id]
        if (!b.health || !b.water && !p.age) continue
        if (s.tick%10===0) {
            b.health=Math.max(0,Math.min(100,b.health+(b.water?3:-4)-(b.weeds===2?4:0)))
            if (!b.health) { changed=true;continue }
        }
        if (!b.water) continue
        if (remaining(p)) {
            const before=stage(p)
            p.age++
            if (stage(p)!==before) changed=true
        }
        if (++b.elapsed===100) {
            b.elapsed=0
            if (b.feed) b.feed--
            else b.water--
            changed=true
        }
    }
    // 只让一畦产生新草，便于比较邻田的不同照料。
    if (s.tick%450===0) {
        const i=Object.keys(s.crops).map(Number).find(k=>!l.beds[k].weeds)
        if (i!==undefined) { l.beds[i].weeds=2;changed=true }
    }
    return changed
}
