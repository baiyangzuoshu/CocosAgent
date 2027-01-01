import { column,row,parcel } from '../farm/plots.ts'

// 每个显示片以整数交点为心，按西北、东北、东南、西南读取四个逻辑格。
export const offsets=[[-1,-1],[1,-1],[1,1],[-1,1]] as const
export function neighbors(x:number,z:number,extended:boolean) {
    return offsets.map(([a,b])=>parcel(x+a*.5,z+b*.5,extended))
}
export function cornersOf(id:number) {
    return offsets.map(([a,b])=>[column(id)+(a+1)/2,row(id)+(b+1)/2])
}
export const maskFor=(ids:number[],belongs:(i:number)=>boolean)=>
    ids.reduce((mask,id,i)=>id>=0 && belongs(id)?mask | (1<<i):mask,0)

// 沿已有的共边拼接，空边留出一条草带。对角格互不连通。三格相接时补内角。
export function quarter(mask:number,index:number) {
    if (!(mask & 1<<index)) return []
    const [sx,sz]=offsets[index]
    const x=(mask & 1<<(index^1))?0:.048
    const z=(mask & 1<<(index^3))?0:.048
    const polygon=[[.5,.5],[x,.5]]
    if (x && z) polygon.push([x,z+.105],[x+.029,z+.029],[x+.105,z])
    else polygon.push([x,z])
    polygon.push([.5,z])
    return polygon.map(([u,v])=>[u*sx,v*sz])
}

export function innerCorner(mask:number) {
    const missing=[0,1,2,3].find(i=>mask===(15^(1<<i)))
    if (missing===undefined) return []
    const [x,z]=offsets[missing]
    // 缺口两侧各有一条草带，用两块三角面把草带收尖，三片在中心连续。
    return [[0,0],[x*.18,-z*.048],[0,-z*.048],[0,0],[-x*.048,0],[-x*.048,z*.18]]
}
