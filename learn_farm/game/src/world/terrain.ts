import type { Game } from '../app/game'
import { column,row } from '../farm/plots'
import { fixtures } from './fixtures'
import { Geometry, Model, spatial, tone, type P } from './mesh'
import { join, noise, tuft, type Style } from './shapes'
import { neighbors,maskFor,quarter,innerCorner } from './dual'
import { inFrame } from './visibility'
import type { Orbit } from './camera'

function corners(x:number,y:number,z:number,r:number,cut:number):P[] {
    const d=r-cut
    return [[x+d,y,z+r],[x-d,y,z+r],[x-r,y,z+d],[x-r,y,z-d],
        [x-d,y,z-r],[x+d,y,z-r],[x+r,y,z-d],[x+r,y,z+d]]
}

// 地表分区保留原格坐标。显示片按交点归属分区，避免边界上两个批次重复画面。
function terrain(field:Game,ids:number[],patches:number[][],style:Style) {
    const g=new Geometry()
    for(const [x,z,soil,road] of patches) {
        for (const mask of [soil,road]) {
            if (!mask) continue
            const height=mask===soil?.009:.035
            const color=mask===soil?0x9d5b36:0xd1ab74
            const corner=innerCorner(mask)
            for(const polygon of [...[0,1,2,3].map(i=>quarter(mask,i)),corner.slice(0,3),corner.slice(3)]) {
                if (polygon.length) g.face(color,...polygon.map(([a,b]):P=>[x+a,height,z+b]))
            }
        }
    }
    for(const i of ids) {
        const x=column(i)+.5,z=row(i)+.5
        g.box(x,-.135,z,1,.07,1,0x6a9144)
        const wet=1-.09*(field.data.land.beds[i]?.water??0)
        fixtures(g,field,i,style)
        const soil=field.soil.has(i),rand=noise(541+i*321)
        const c=tone((i+row(i))%2 ? 0xb2d856 : 0xa9d052, .98+.04*rand())
        const a=corners(x,-.085,z,.5,.017), b=corners(x,-.025,z,.498,.026), t=corners(x,0,z,.468,.048)
        join(g,a,b,0x7dab43)
        join(g,b,t,c,.095)
        g.face(c,...t)
        if (soil) {
            for (let j=0;j<4;j++) {
                const u=x+(j-1.5)*.224
                const ridge=corners(u,.014,z,.1,.035)
                for (const p of ridge) p[2]=z+(p[2]-z)*4.22
                const top=ridge.map(([a,_,b]):P=>[u+(a-u)*.53,.063,z+(b-z)*.91])
                join(g,ridge,top,tone(0xc37740,wet),.21)
                g.face(tone(0xd78c52,wet*(.90+.1*rand())),...top)
                for (let n=0;n<4;n++) {
                    const v=z+(rand()-.5)*.61
                    g.box(u+(rand()-.5)*.05,.063,v,.03,.013,.03,n%2?0xb66539:0xe29b59)
                }
            }
        } else if (!field.data.land.roads.includes(i)) {
            for(let j=0;j<5;j++) {
                const u=x+(rand()-.5)*.81,v=z+(rand()-.5)*.81
                g.face(tone(c,j%2?1.07:.94),[u-.05,.003,v],[u+.05,.003,v+.02],[u,.003,v+.055])
                if(j===0 || (j===1 && rand()>.46)) tuft(g,u,.002,v,.07+rand()*.08,0x97c947)
            }
        }
    }
    return g
}

export function ground(parent:cc.Node,material:cc.Material,game:Game,style:Style) {
    const root=spatial(parent,'Plots')
    const blocks=new Map<number,{model:Model,key:string,data:Geometry}>()
    function sync() {
        const l=game.data.land,w=game.data.works,t=w.track
        const chunks=Array.from({length:l.extended?6:4},()=>({ids:[] as number[],patches:[] as number[][]}))
        const chunk=(x:number,z:number)=>Math.min(x>>2,l.extended?2:1)*2+Math.min(z>>2,1)
        for(let i=0;i<game.limit;i++) chunks[chunk(column(i),row(i))].ids.push(i)
        for(let z=0;z<=8;z++) for(let x=0;x<=(l.extended?10:8);x++) {
            const ids=neighbors(x,z,l.extended)
            const soil=maskFor(ids,i=>game.soil.has(i)),road=maskFor(ids,i=>l.roads.includes(i))
            if (soil || road) chunks[chunk(x,z)].patches.push([x,z,soil,road])
        }
        for(const [k,b] of blocks) if (k>=chunks.length) {
            b.model.dispose()
            b.model.node.destroy()
            blocks.delete(k)
        }
        chunks.forEach(({ids,patches},i)=>{
            const key=JSON.stringify([style,patches,ids.map(id=>{
                const b=l.beds[id],tree=l.trees[id]
                return [id,b?.water,b?.weeds,b?.feed,l.litter[id],tree && [tree.branches,tree.fruit],
                    l.bushes.find(p=>p.cell===id)?.ready===0,l.bushes.some(p=>p.cell===id),l.racks.includes(id),
                    l.well===id,w.channels.includes(id),t.start>=0 && !!t.links[id-t.start]]
            })])
            const old=blocks.get(i)
            if (old?.key===key) return
            const data=terrain(game,ids,patches,style)
            const model=old?.model??new Model(root,'Block'+i,material,data)
            if (old) model.replace(data)
            blocks.set(i,{key,model,data})
        })
    }
    function visibility(orbit:Orbit,cull:boolean) {
        for(const {model,data} of blocks.values()) model.node.active=orbit.stop<0 && (!cull || inFrame(orbit,data))
    }
    return {sync,visibility,dispose:()=>blocks.forEach(b=>b.model.dispose())}
}

export function rim(hover=false) {
    const g=new Geometry(), y=hover?.078:.085
    const ring=(r:number,dy:number)=>corners(0,y+dy,0,r,.075)
    const outer=ring(.508,0), inner=ring(hover?.482:.448,0)
    join(g,ring(.508,-.052),outer,hover?0xc9e684:0xd88f24,0)
    join(g,outer,inner,hover?0xfaffbd:0xfff47a,0)
    if(!hover){
        for(const x of [-1,1])for(const z of [-1,1]){
            g.box(x*.392,y,z*.491,.215,.035,.078,0xffffec)
            g.box(x*.491,y,z*.392,.078,.035,.215,0xffffec)
        }
    }
    return g
}
