import { items,type Item } from '../content/items.ts'
import { capacity, quickSize, stackSize } from '../bag/stacks.ts'
import { footprint } from '../farm/crops.ts'
import { checkExtended } from './extended.ts'
import { valid } from '../farm/plots.ts'
import type { Snapshot } from '../app/game.ts'

const natural = (n:number) => Number.isSafeInteger(n) && n>=0

const unique = (values:number[]) => new Set(values).size===values.length

// 兼容没有清单的早期存档。从引用点重新收集依赖，去重后统一显示。
export function missingContent(s:Snapshot,table:Record<string,Item>=items) {
    const missing=new Set<string>()
    function item(id:string) {
        if (typeof id!=='string' || !id) throw Error('物品编号损坏')
        if (!Object.hasOwn(table,id)) missing.add(id)
        else if (table[id].crop && !Object.hasOwn(table,table[id].crop!.product))
            missing.add(table[id].crop!.product)
    }
    for (const t of s.bag.slots) item(t.item)
    for (const plant of Object.values(s.crops)) item(plant.seed)
    if (s.ponds.length) item('pond')
    if (s.land.bushes.length) item('berry')
    if (Object.keys(s.land.trees).length) item('wood')
    if (Object.keys(s.land.litter??{}).length || Object.keys(s.land.trees).length || s.land.heap.leaves) item('leaves')
    if (s.land.heap.due) item('compost')
    if (s.works.track.seed) item('greensSeed')
    if (s.works.track.stock) item('greens')
    if (s.works.mill.grain) item('oilseed')
    if (s.works.mill.oil || s.works.mill.reserved) item('oil')
    if (s.works.hive.bottles) item('honey')
    for (const c of [...s.dock.cargo,...s.dock.deals,...s.dock.receipts.flatMap(r=>r.rest)]) item(c.item)
    return [...missing].sort()
}

// 先在独立副本检查结构、引用和占用，再允许切换当前农场。
export function preflight(s: Snapshot):string {
    try {
        const cell=(n:number)=>valid(n,s.land.extended)
        if (![s.tick,s.cash,s.sales,s.revision,s.nextPlant].every(natural) || !s.nextPlant ||
            !cell(s.selected) || !Array.isArray(s.soil) || !unique(s.soil) || !s.soil.every(cell)) return '地块或账目损坏'
        const b=s.bag
        if (!Array.isArray(b.slots) || b.slots.length>capacity || !natural(b.next) || !b.next ||
            !Array.isArray(b.quick) || b.quick.length>quickSize || !unique(b.quick)) return '背包损坏'
        const ids=new Set<number>()
        for (const t of b.slots) {
            if (!natural(t.id) || !t.id || t.id>=b.next || ids.has(t.id) || !natural(t.count) ||
                !t.count || t.count>stackSize) return '物品数量或编号损坏'
            ids.add(t.id)
        }
        const missing=missingContent(s)
        if (missing.length) return '缺少物品 '+missing.map(i=>i.slice(0,32)).join('、')
        if (!b.quick.every(id=>ids.has(id)) || (b.equipped!==null && (!b.quick.includes(b.equipped) ||
            !items[b.slots.find(t=>t.id===b.equipped)!.item].crop))) return '快捷栏引用损坏'
        if (!Array.isArray(s.ponds) || !s.crops || typeof s.crops!=='object' || Array.isArray(s.crops)) return '田地记录损坏'
        const occupied=new Set<number>(), plants=new Set<number>()
        for (const anchor of s.ponds) {
            const tiles=footprint(anchor)
            if (!tiles.length || tiles.some(i=>occupied.has(i))) return '设施占地冲突'
            tiles.forEach(i=>occupied.add(i))
        }
        for (const [key,p] of Object.entries(s.crops)) {
            if (String(Number(key))!==key || !s.soil.includes(Number(key)) || occupied.has(Number(key))) return '作物占地冲突'
            const spec=items[p.seed]?.crop
            if (!spec) return '缺少作物 '+String(p.seed).slice(0,24)
            if (!natural(p.id) || !p.id || p.id>=s.nextPlant || plants.has(p.id) || !natural(p.age) ||
                p.age>spec.growth || !natural(p.picked) || (p.picked>0 && !spec.repeat)) return '生长记录损坏'
            plants.add(p.id)
        }
        return checkExtended(s,occupied)
    } catch { return '存档结构损坏' }
}
