import { dragPath } from '../../../tools/web-test.mjs'
// Test-only reader. Project collider cells into browser coordinates without changing game state.
import { base } from './session.mjs'
export async function snapshot(page) {
    return page.evaluate(base=>{
        const game = cc.find(base+'UIGame'), map = game?.getChildByName('map')
        const grid = map?.getChildByName('map')
        const touch = game?._components.find(c=>typeof c._calcOccupiedCellsNow==='function')
        if (!grid || !touch) return null
        const canvas=cc.game.canvas, rect=canvas.getBoundingClientRect(), vp=cc.view.getViewportRect()
        const project = (node,x=0,y=0)=>{
            const w=node.convertToWorldSpaceAR(cc.v2(x,y))
            const p=cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(w) : w
            return [rect.left+(p.x*cc.view.getScaleX()+vp.x)*rect.width/canvas.width,
                rect.bottom-(p.y*cc.view.getScaleY()+vp.y)*rect.height/canvas.height]
        }
        const unit=project(map,118)[0]-project(map)[0]
        const parts=[], walls=[]
        const creator=game._components.find(c=>c.getModeLevelNode)
        const level=Number(creator?.getModeLevelNode().getComponent(cc.Label).string)
        for(const n of grid.children){
            const b=n._components.find(c=>c.info && c.copyDataFrom)
            if(!b || b.isRemove || !cc.isValid(n,true))continue
            const d=b.info
            // Only query existing colliders. GameTouch would create one for a missing collider.
            if(!n._components.some(c=>c.toMapLocal)) continue
            const occ=touch._calcOccupiedCellsNow(n)
            if(!occ?.length)continue
            const cells=occ.map(c=>c.row*32+c.col)
            if(!/^(box|door)\d+$/.test(n.name)){
                if(!n.name.startsWith('pass'))walls.push(...cells)
                continue
            }
            const a=occ.map(c=>c.col), v=occ.map(c=>c.row)
            const [x,y]=project(n)
            const left=Math.min(...a),top=Math.min(...v)
            const width=Math.max(...a)-left+1,height=Math.max(...v)-top+1
            const anchor=top*32+left
            const attrs={}
            for(const key of ['iceLevel','blackLevel','noColor','lockNum','tangleNum','pinTag',
                'color2','keyTag','starTag','lightState','dirDoor','dir','mergeId','godTag','flowerLockID'])
                if(d[key]>0)attrs[key]=d[key]
            parts.push({id:d.id,name:n.name,color:d.color,cells,anchor,width,height, ...attrs,
                fence:!!(n.name.startsWith('door')&&b.isFence?.()),
                ox:x-((width-1)/2+left)*unit,oy:y-((height-1)/2+top)*unit})
        }
        const boxes=parts.filter(p=>p.name.startsWith('box')).sort((a,b)=>a.id-b.id)
        const doors=parts.filter(p=>p.name.startsWith('door'))
        return {level,unit,walls,boxes,doors,locked:!!touch._inputLocked,time:creator?.time}
    },base)
}
const stride=32, capacity=1024, directions=[-stride,stride,-1,1]
const col = p=>p%stride, row=p=>p>>5
const dirX = dir=>Math.abs(dir)===1?dir:0
const dirY = dir=>Math.abs(dir)===stride?dir/stride:0
export const signature = b=>b.boxes.map(p=>[p.id,p.anchor,p.color,p.iceLevel||0,p.lockNum||0,p.blackLevel||0,p.name].join(',')).join('|')
export function pointer(piece,unit) {
    const x=col(piece.anchor)+(piece.width-1)/2, y=row(piece.anchor)+(piece.height-1)/2
    const dist=c=>(col(c)-x)**2+(row(c)-y)**2
    const cell=piece.cells.reduce((best,c)=>dist(c)<dist(best)?c:best)
    return {x:piece.ox+unit*col(cell),y:piece.oy+unit*row(cell)}
}
function targets(b,doors){
    const goals=new Map()
    if (b.noColor || b.blackLevel || b.lightState===2 || b.flowerLockID) return goals
    for(const d of doors){
        if(!b.godTag && (b.color!==d.color || (b.starTag && !d.starTag)))continue
        if(d.iceLevel || d.lockNum || d.fence || d.dirDoor)continue
        const side=Math.floor((Number(d.name.slice(4))-1)/3)
        const direction=[-stride,-1,stride,1][side]
        if((b.dir===1 && !dirX(direction)) || (b.dir===2 && !dirY(direction)))continue
        if(side===0 || side===2){
            for(let i=0;i<=d.width-b.width;i++)goals.set(d.anchor+i+(side===0?stride:-b.height*stride),direction)
        }else {
            for(let i=0;i<=d.height-b.height;i++)goals.set(d.anchor+i*stride+(side===1?1:-b.width),direction)
        }
    }
    return goals
}
export function plan(board, avoid=new Set(), budget=35000) {
    const {boxes,doors,unit}=board
    if(!boxes.length||!doors.length) return null
    const walls=new Set([...board.walls,...doors.flatMap(d=>d.cells)])
    const all=[...walls,...boxes.flatMap(p=>p.cells)]
    const minX=Math.min(...all.map(col)), maxX=Math.max(...all.map(col))
    const minY=Math.min(...all.map(row)), maxY=Math.max(...all.map(row))
    const base=new Uint8Array(capacity).fill(1)
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const cell=y*stride+x
        if(!walls.has(cell))base[cell]=0
    }
    const shapes=boxes.map(p=>p.cells.map(c=>c-p.anchor))
    const exits=boxes.map(p=>targets(p,doors))
    const options=boxes.map(p=>p.lockNum||p.pinTag||p.iceLevel||p.tangleNum?[]:
        p.dir===1?[-1,1]:p.dir===2?[-stride,stride]:directions)
    const first=boxes.map(p=>p.anchor), queue=[{pos:first}], visited=new Set([String.fromCharCode(...first)])
    const back=new Int16Array(capacity), work=new Int16Array(capacity), occupancy=new Uint8Array(capacity)
    function makeMove(i,start,end,exit) {
        const path=[]
        for(let c=end;c!==start;c=back[c]) path.push(c-back[c])
        path.reverse()
        if(exit)path.push(exit)
        const key=[i,end,exit||0].join(':')
        const from=pointer(boxes[i],unit)
        const points=[]
        let x=from.x,y=from.y
        for(let j=0;j<path.length;j++){
            const d=path[j]
            x+=dirX(d)*unit
            y+=dirY(d)*unit
            if(path[j+1]!==d)points.push({x:Math.max(2,Math.min(373,x)),y:Math.max(2,Math.min(665,y))})
        }
        return {key,id:boxes[i].id,from,points,exit:!!exit,cost:path.length+points.length}
    }
    for(let q=0;q<queue.length && q<budget;q++){
        const {pos,move}=queue[q]
        occupancy.set(base)
        for(let i=0;i<pos.length;i++)for (const delta of shapes[i])occupancy[pos[i]+delta]=1
        let best
        for(let i=0;i<boxes.length;i++){
            if(!options[i].length)continue
            const shape=shapes[i], start=pos[i], goals=exits[i]
            for (const delta of shape)occupancy[start+delta]=0
            back.fill(-1);back[start]=start
            let end=1
            work[0]=start
            for(let k=0;k<end;k++){
                const cell=work[k]
                const goal=goals.get(cell)
                if(goal){
                    if(move)return move
                    const action=makeMove(i,start,cell,goal)
                    if(!avoid.has(action.key)&&(!best||action.cost<best.cost))best=action
                }
                for(const step of options[i]){
                    const dest=cell+step
                    if(back[dest]!==-1)continue
                    let free=true
                    for(const delta of shape){
                        if(occupancy[dest+delta]!==0){free=false;break}
                    }
                    if(!free)continue
                    back[dest]=cell
                    work[end++]=dest
                    if(best || queue.length>budget*2)continue
                    const next=pos.slice()
                    next[i]=dest
                    const key=String.fromCharCode(...next)
                    if(visited.has(key)) continue
                    const nextMove=move||makeMove(i,start,dest)
                    if(avoid.has(nextMove.key))continue
                    visited.add(key)
                    queue.push({pos:next,move:nextMove})
                }
            }
            for(const delta of shape)occupancy[start+delta]=1
        }
        if(best)return best
    }
    return null
}
export async function slide(page,move) {
    await dragPath(page, move.from, move.points, { hold: 45, release: 80 })
}
