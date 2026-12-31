import { items } from '../content/items.ts'

export interface Stack {
    id: number
    item: string
    count: number
}
export interface Bag {
    next: number
    slots: Stack[]
    quick: number[]
    equipped: number | null
}

export const capacity = 24
export const quickSize = 4
export const stackSize = 999

export function initialBag(): Bag {
    return { next:2, slots:[{id:1,item:'greensSeed',count:2}], quick:[1], equipped:1 }
}
export function lookup(b:Bag,id:number|null) {
    return b.slots.find(s=>s.id===id)
}
export function amount(b:Bag,item:string) {
    return b.slots.reduce((n,s)=>n+(s.item===item?s.count:0),0)
}
export function space(b:Bag,item:string) {
    const room = (capacity-b.slots.length)*stackSize
    return b.slots.reduce((n,s)=>n+(s.item===item?stackSize-s.count:0),room)
}
export function equip(b:Bag,id:number) {
    const s = lookup(b,id)
    if (!s || !items[s.item].crop) return false
    if (!b.quick.includes(id)) {
        if (b.quick.length>=quickSize) b.quick.shift()
        b.quick.push(id)
    }
    b.equipped=id
    return true
}
function append(b:Bag,item:string,count:number) {
    const id=b.next++
    b.slots.push({id,item,count})
    if (b.quick.length<quickSize) b.quick.push(id)
    return id
}
function remove(b:Bag,id:number,to:number|null=null) {
    b.slots=b.slots.filter(s=>s.id!==id)
    if (b.equipped===id) b.equipped=to
    b.quick=[...new Set(b.quick.map(i=>i===id ? to : i).filter((i):i is number=>i!==null))]
}

// 先检查总容量，整批放得下才改动已有堆。
export function give(b:Bag,item:string,n=1) {
    if (!Object.hasOwn(items,item) || !Number.isSafeInteger(n) || n<1 || space(b,item)<n) return false
    for (const s of b.slots) {
        if (s.item!==item || !n) continue
        const delta=Math.min(stackSize-s.count,n)
        s.count+=delta
        n-=delta
    }
    while (n>0) {
        const count=Math.min(n,stackSize)
        append(b,item,count)
        n-=count
    }
    if (b.equipped===null && items[item].crop) equip(b,b.slots.find(s=>s.item===item)!.id)
    return true
}
export function consume(b:Bag,id:number,n=1) {
    const stack=lookup(b,id)
    if (!stack || !Number.isSafeInteger(n) || n<1 || n>stack.count) return false
    stack.count-=n
    if (!stack.count) remove(b,id)
    return true
}
export function take(b:Bag,item:string,n:number) {
    if (!Number.isSafeInteger(n) || n<1 || amount(b,item)<n) return false
    for (const s of b.slots) {
        if (!n) break
        if (s.item!==item) continue
        const part=Math.min(n,s.count)
        consume(b,s.id,part)
        n-=part
    }
    return true
}
export function split(b:Bag,id:number,n:number) {
    const s=lookup(b,id)
    if (!s || !Number.isInteger(n) || n<1 || n>=s.count || b.slots.length>=capacity) return false
    s.count-=n
    return append(b,s.item,n)
}
export function merge(b:Bag,src:number,dst:number) {
    const a=lookup(b,src), d=lookup(b,dst)
    if (!a || !d || a===d || a.item!==d.item || a.count+d.count>stackSize) return false
    d.count+=a.count
    remove(b,src,dst)
    return true
}
