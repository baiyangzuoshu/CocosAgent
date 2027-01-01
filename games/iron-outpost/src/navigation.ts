export const W = 19, H = 13, STEP = 1/60
export const DX = [0,1,0,-1], DY = [-1,0,1,0]
export type Point = { x:number, y:number }
export const near = (a: Point, b: Point, r:number) => Math.abs(a.x-b.x)<r && Math.abs(a.y-b.y)<r
export const next = (a: Point, d:number, n=1) => ({ x:a.x+DX[d]*n, y:a.y+DY[d]*n })
export const cell = (p:Point) => ({ x:Math.round(p.x), y:Math.round(p.y) })
const index = (p:Point) => Math.round(p.y)*W+Math.round(p.x)
const steps = [-W,1,W,-1]
const adjacent = Array.from({length:W*H},(_,i)=>steps.map((step,d)=>{
    const x=i%W+DX[d], j=i+step
    return x<0 || x>=W || j<0 || j>=W*H ? -1:j
}))

// 每类目的地只保留一张逆向距离表。重新定位或修改地图才需要再遍历。
type Field = { target:number, revision:number, cost:Int16Array }
export class Navigator {
    private fields = new Map<string,Field>()
    private queue = new Uint16Array(W*H)
    private map:string[][]
    searches = 0
    constructor(map:string[][]) { this.map=map }

    private field(key:string, destination:Point, revision:number, amphibious:boolean) {
        const target=index(destination)
        let field=this.fields.get(key)
        if (!field) {
            field={ target:-1,revision:-1,cost:new Int16Array(W*H) }
            this.fields.set(key,field)
        }
        const cost=field.cost
        if (field.target===target && field.revision===revision) return cost
        this.searches++
        field.target=target
        field.revision=revision
        cost.fill(-1)
        cost[target]=0
        this.queue[0]=target
        let end=1
        for(let i=0;i<end;i++) {
            const cur=this.queue[i]
            for(const to of adjacent[cur]) {
                if (to<0 || cost[to]!==-1) continue
                const ch=this.map[Math.floor(to/W)][to%W]
                if ('X@T%'.includes(ch) || (ch==='~' && !amphibious)) continue
                cost[to]=cost[cur]+1
                this.queue[end++]=to
            }
        }
        return cost
    }

    direction(actor:Point & { id:number, dir:number }, goal:Point, name:string,
              revision:number, others:Point[], amphibious=false) {
        const cost=this.field(name+(amphibious?'-water':''),goal,revision,amphibious)
        const cur=index(actor), side=actor.id%2?1:3
        let best=-1, bestCost=Infinity
        for (const d of [actor.dir,2,side,4-side,0]) {
            const to=adjacent[cur][d]
            if (to<0 || cost[to]<0) continue
            const q=next(actor,d)
            if (others.some(t=>t!==actor && near(t,q,.84))) continue
            // 优先保持车道，遇到正面拥堵允许走另一侧，避免追尾。
            if (cost[to]<bestCost) { bestCost=cost[to]; best=d }
        }
        return best
    }
}
