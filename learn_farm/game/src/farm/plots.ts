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
// 主田与溪湾共用一个外轮廓。井旁、农舍门前和河岸留出通道。
export function edges(extended:boolean) {
    const out:{x:number,z:number,dx:number,dz:number,gate:boolean}[]=[]
    for(let id=0;id<(extended?70:64);id++) {
        const x=column(id),z=row(id)
        for (const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]) {
            if (parcel(x+dx,z+dz,extended)>=0) continue
            const gate=dx===1?z===3:dx===-1?z===3 || z===4:
                dz===1?x<=3 || x===9:x===3 || x===4
            out.push({x:x+Number(dx>0),z:z+Number(dz>0),dx:Math.abs(dz),dz:Math.abs(dx),gate})
        }
    }
    return out
}
export function bushAt(game:Game,i:number) {
    return game.data.land.bushes.find(b=>footprint(b.cell).includes(i))
}
export type Brush='off'|'water'|'till'|'harvest'
// 预览、按住计时与实际操作共用占地定义。重复经过同一果丛不会重置计时。
export function toolTarget(game:Game,id:number,brush:Brush) {
    const l=game.data.land
    if (!valid(id,l.extended)) return {key:-1,tiles:[] as number[]}
    const origin=game.pondAt(id)??bushAt(game,id)?.cell
    if (origin!==undefined) return {key:origin,tiles:footprint(origin)}
    const wide=brush==='water' && l.wide && !l.narrow && l.well!==id
    const tiles=wide?[id,parcel(column(id)-1,row(id),l.extended),parcel(column(id)+1,row(id),l.extended)].filter(i=>i>=0):[id]
    return {key:id,tiles}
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
