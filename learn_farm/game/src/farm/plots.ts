import { side, cellAt } from './field.ts'
import { footprint } from './crops.ts'
import type { Game } from '../app/game.ts'

// 溪湾地 2 × 3 接在 H3–H5 外面。保留旧档 0–63 的编号。
export const column = (id:number)=>id<64?id%side:8+(id-64)%2
export const row = (id:number)=>id<64?Math.floor(id/side):2+Math.floor((id-64)/2)
export const parcel = (x:number,z:number,extended:boolean)=>
    extended && x>=8 && x<10 && z>=2 && z<5 ? 64+(Math.floor(z)-2)*2+Math.floor(x)-8 : cellAt(x,z)
export const valid = (id:number,extended:boolean)=>Number.isInteger(id) && id>=0 && id<(extended?70:64)
export function near(id:number,extended:boolean) {
    return [[1,0],[-1,0],[0,-1],[0,1]].map(([x,z])=>parcel(column(id)+x,row(id)+z,extended))
}
export function bushAt(game:Game,i:number) {
    return game.data.land.bushes.find(b=>footprint(b.cell).includes(i))
}
export function obstruction(game:Game,i:number) {
    const land=game.data.land
    if (!valid(i,land.extended)) return '未购地'
    return game.pondAt(i)!==undefined?'水池':land.well===i?'取水桩':land.roads.includes(i)?'步道':
        land.trees[i]?'果树':bushAt(game,i)?'浆果丛':land.racks.includes(i)?'藤架':''
}

// 两次独立的洪泛。第一遍沿路寻找 A8，第二遍在非路格上寻找地图外缘。
export function pathInfo(start:number,roads:number[],extended=false) {
    const walk=new Set(roads)
    function reaches(route:boolean) {
        const seen=new Set<number>()
        const queue=route ? [start,...near(start,extended)] : [start]
        for (const i of queue) {
            if (i===-1) { if (!route) return true; continue }
            if (seen.has(i) || walk.has(i)!==route) continue
            if (route && i===56) return true
            seen.add(i)
            queue.push(...near(i,extended))
        }
        return false
    }
    return {connected:reaches(true),enclosed:!walk.has(start) && !reaches(false)}
}
