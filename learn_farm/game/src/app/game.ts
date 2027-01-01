import { workshop,irrigate,machines } from '../production/mill.ts'
import { depart,passenger,portState,voyage } from '../trade/wharf.ts'
import { landscapeState, freshBed, daily, grow } from '../farm/soil.ts'
import { obstruction } from '../farm/plots.ts'
import { tend, type Work } from '../farm/care.ts'
import { success,reject,type Result } from './result.ts'
export type { Result } from './result.ts'
import { Field, cellName } from '../farm/field.ts'
import { dayLength, items, itemName, stepsPerSecond } from '../content/items.ts'
import { initialBag, lookup, consume, give, amount, take, equip, merge, split } from '../bag/stacks.ts'
import { remaining, footprint, type Plant } from '../farm/crops.ts'
import { pay, type Account, type Proposal } from '../trade/checkout.ts'
import type { ActionKind,Channel } from './timeline.ts'

export interface FarmState extends Account {
    tick: number
    nextPlant: number
    crops: Record<number, Plant>
    ponds: number[]
    works: ReturnType<typeof workshop>
    dock: ReturnType<typeof portState>
    bonusUntil:number
    juice:number
    land: ReturnType<typeof landscapeState>
}
export type Snapshot = FarmState & { selected:number, soil:number[] }


export function fresh(): FarmState {
    return { tick:0, cash:0, sales:0, revision:0, bag:initialBag(), nextPlant:1, crops:{}, ponds:[], land:landscapeState(), works:workshop(),
        dock:portState(),bonusUntil:0,juice:0 }
}

// 输入按调用顺序结算，只有完整指令才产生可保存的状态。这里不读墙钟和渲染节点。
export class Game extends Field {
    onAction?:(kind:ActionKind,item?:string,channel?:Channel,cell?:number)=>void
    data = fresh()
    get limit() { return this.data.land.extended?70:64 }
    get bed() { return this.data.land.beds[this.selected] }
    get alive() { return !!this.bed?.health }
    work(op:Work,id=this.selected,watered?:Set<number>) {
        const result=tend(this,op,id,watered)
        if (result.ok) {
            this.data.revision++
            if (result.terrain) this.clearHistory()
        }
        return result
    }
    get plant() { return this.data.crops[this.selected] }
    get day() { return 1+Math.floor(this.data.tick/dayLength) }
    get seed() { return lookup(this.data.bag,this.data.bag.equipped) }
    pondAt(id:number) { return this.data.ponds.find(origin=>footprint(origin).includes(id)) }
    snapshot():Snapshot {
        return structuredClone({...this.data,soil:[...this.soil],selected:this.selected})
    }
    load(saved:Snapshot) {
        const {soil,selected,...data}=structuredClone(saved)
        this.data=data
        this.data.land.fallow??={}
        const dock=this.data.dock
        dock.lastShow??=dock.entry?{trip:voyage(this.data.tick),pear:{...dock.entry}}:null
        const land=this.data.land
        land.litter??={}
        for (const [id,tree] of Object.entries(land.trees)) {
            if (tree.leaves) land.litter[+id]=tree.leaves
            delete tree.leaves
        }
        this.restoreGround(selected,soil)
    }
    till() {
        if (this.plant || obstruction(this,this.selected)) return reject('这里已有作物或设施')
        if (this.bed && (this.bed.weeds || this.bed.feed)) return reject('先清根或用完肥料')
        const {beds,fallow}=this.data.land,id=this.selected,old=beds[id],rest=fallow[id]
        // 只撤销这一格。草地也记住上次的水量与耗水进度，避免反复开垦凭空补水。
        this.edit(()=>{
            if (old) beds[id]=old
            else delete beds[id]
            if (rest) fallow[id]=rest
            else delete fallow[id]
        })
        if (old) {
            fallow[id]={water:old.water,elapsed:old.elapsed}
            delete beds[id]
        } else {
            beds[id]=freshBed()
            if (rest) {
                beds[id].water=rest.water
                beds[id].elapsed=rest.elapsed
            }
            delete fallow[id]
        }
        if (this.soil.has(this.selected)) this.onAction?.('开垦')
        return success(this.soil.has(this.selected)?'土地已开垦':'已恢复草地',true)
    }
    sow(stackId=this.data.bag.equipped,cell=this.selected) {
        const s=this.data
        const stack=lookup(s.bag,stackId)
        if (!this.soil.has(cell)) return reject('请先开垦一格草地')
        if (s.crops[cell] || this.pondAt(cell)!==undefined) return reject('地块已占用')
        if (!stack || !items[stack.item].crop) return reject('请从背包选择种子')
        if (s.land.racks.includes(cell) && stack.item!=='beanSeed') return reject('藤架只容纳藤豆')
        if (!consume(s.bag,stack.id)) return reject('没有可用种子')
        s.land.beds[cell].health=100
        s.crops[cell]={id:s.nextPlant++,seed:stack.item,age:0,picked:0}
        this.clearHistory()
        s.revision++
        this.onAction?.('播种',stack.item,undefined,cell)
        return success(cellName(cell)+' 已播下'+itemName(stack.item),false,true)
    }
    harvest(cell=this.selected,plantId=this.data.crops[cell]?.id) {
        const s=this.data, p=s.crops[cell]
        if (!p || plantId!==p.id || remaining(p)>0 || !s.land.beds[cell].health) return reject('没有成熟作物')
        const {product,growth,repeat}=items[p.seed].crop!
        const n=s.bonusUntil>s.tick?2:1
        if (!give(s.bag,product,n)) return reject('背包已满，作物仍在田里')
        if (repeat) {
            p.picked++
            // 藤架让下一批果荚早一秒成熟。采后拆装不追溯改变已经开始的这一批。
            p.age=growth-repeat+(p.seed==='beanSeed' && s.land.racks.includes(cell)?stepsPerSecond:0)
        } else delete s.crops[cell]
        s.revision++
        this.onAction?.('采收',product,undefined,cell)
        return success(itemName(product)+' +'+n+'  ·  已放进背包',false,true)
    }
    trade(q:Proposal) {
        if (!pay(this.data,q)) return reject('库存或价格已变，请重新选择')
        if (q.kind==='sell' && items[q.item+'Seed']?.crop) this.onAction?.('卖菜',q.item,'菜社')
        if (q.kind==='buy' && items[q.item].crop) this.onAction?.('买种',q.item,'菜社')
        return success((q.kind==='sell'?'售出':'买入')+itemName(q.item)+' × '+q.units)
    }
    stock(action:'equip'|'split'|'merge',id:number) {
        const b=this.data.bag, stack=lookup(b,id)
        if (!stack) return reject('这份物品已移动')
        if (action==='equip') {
            if (!equip(b,id)) return reject('请选择种子')
        } else if (action==='split') {
            if (!split(b,id,Math.floor(stack.count/2))) return reject('数量或空位不足')
        } else {
            const into=b.slots.find(t=>t.item===stack.item && t!==stack)
            if (!into || !merge(b,id,into.id)) return reject('没有可合并的同类堆')
        }
        this.data.revision++
        return success(({equip:'已装备',split:'已拆分',merge:'已合并'})[action]+itemName(stack.item))
    }
    preview(cell=this.selected) {
        const tiles=footprint(cell)
        const ok=tiles.length===4 && tiles.every(i=>!this.data.crops[i] && !obstruction(this,i))
        return {tiles,ok}
    }
    build() {
        const {tiles,ok}=this.preview()
        if (!tiles.length) return reject('水池限主田，请在 A1–G7 选择左上角')
        if (!ok) return reject('请在田内选择空闲的 2 × 2 区域')
        if (!take(this.data.bag,'pond',1)) return reject('请先购买蓄水池')
        this.data.ponds.push(this.selected)
        this.clearHistory()
        this.data.revision++
        return success('蓄水池已安放',true,true)
    }
    reclaim() {
        const origin=this.pondAt(this.selected)
        if (origin===undefined || !give(this.data.bag,'pond')) return reject('没有设施或没有空位')
        this.data.ponds=this.data.ponds.filter(i=>i!==origin)
        this.data.revision++
        return success('蓄水池已收回',true,true)
    }
    quantity(item:string) { return amount(this.data.bag,item) }
    // 返回是否跨越了模型阶段。多个时间步可合并到一次绘制。
    advance(steps:number) {
        if (!Number.isSafeInteger(steps) || steps<0) throw Error('步数无效')
        let changed=false
        const s=this.data
        for (let i=0; i<steps; i++) {
            s.tick++
            if (s.tick%dayLength===0) { daily(s.land);changed=true }
            if (s.tick%(3*dayLength)===0) depart(this)
            if (s.tick%10===0 && irrigate(this)) changed=true
            if (grow(this)) changed=true
            if (machines(this)) changed=true
            if (passenger(this)) changed=true
        }
        return changed
    }
}

export class Clock {
    private fraction=0
    speed=1
    pause=false
    consume(seconds:number) {
        if (this.pause || !Number.isFinite(seconds) || seconds<=0) return 0
        this.fraction+=seconds*stepsPerSecond*this.speed
        const n=Math.floor(this.fraction+1e-8)
        this.fraction-=n
        return n
    }
    reset() { this.fraction=0 }
}
