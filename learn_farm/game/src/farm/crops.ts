import { items } from '../content/items.ts'
import { side } from './field.ts'

export interface Plant {
    id: number
    seed: string
    age: number
    picked: number
}

export function remaining(p:Plant) {
    return Math.max(0,items[p.seed].crop!.growth-p.age)
}
export function stage(p:Plant) {
    const elapsed = p.age/items[p.seed].crop!.growth
    return !remaining(p) ? 4 : p.picked ? 3 : Math.min(3,Math.floor(elapsed*4))
}
export const phase = (p:Plant) => p.picked && remaining(p) ? '再结果' :
    ['种子','发芽','幼苗','生长','成熟'][stage(p)]

export function footprint(id:number,w=2,h=2) {
    if (!Number.isInteger(id) || id<0 || id%side+w>side || Math.floor(id/side)+h>side) return []
    return Array.from({length:w*h},(_,i)=>id+(i%w)+Math.floor(i/w)*side)
}
