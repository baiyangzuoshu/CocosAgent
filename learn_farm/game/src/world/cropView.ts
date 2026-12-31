import type { Game } from '../app/game'
import { stage, type Plant } from '../farm/crops'
import { side } from '../farm/field'
import { Geometry, Model, spatial, tone, type P } from './mesh'
import { beam, blob, oval, post, tau } from './shapes'

function leaf(g:Geometry, base:P, a:number, length:number, height:number, width:number, color:number) {
    const [x,y,z]=base
    const at=(d:number,h:number,w:number):P => [
        x+Math.cos(a)*d-Math.sin(a)*w, y+h, z+Math.sin(a)*d+Math.cos(a)*w
    ]
    const mid=at(.65*length,height*.76,0)
    const tip=at(length,height,0)
    for (const i of [-1,1]) {
        const edge=at(length*.58,height*.68,width*i)
        const top=at(length*.91,height*1.03,width*i*.62)
        g.face(tone(color,i===1?.81:.94),base,mid,edge)
        g.face(tone(color,i===1?.91:1.03),mid,edge,top,tip)
    }
    g.face(tone(color,1.25),at(length*.12,height*.17,-.012),at(length*.12,height*.17,.012),
        at(length*.66,height*.78,.007),at(length*.75,height*.85,0))
}

function cabbage(g:Geometry,x:number,z:number,phase:number,spin:number) {
    const scale=[0,.38,.61,.82,1][phase]
    const count=phase===1?2:phase===2?5:8
    const base:P=[x,.08,z]
    for(let i=0;i<count;i++) {
        const a=tau*i/count+spin
        const h=(.25+.06*(i%3))*scale
        leaf(g,base,a,.43*scale,h,.146*scale,[0x3f9a4a,0x67bb43,0x459d3e][i%3])
    }
    if (phase>=2) for(let j=0;j<4;j++)
        leaf(g,base,spin+j*1.57+.5,.21*scale,.47*scale,.14*scale,0xb0df50)
    if (phase===4) {
        blob(g,x,.40,z,.125,.18,.125,0xe4f681,6)
        for(let i=0;i<3;i++) leaf(g,[x,.27,z],spin+i*tau/3,.135,.31,.075,0xc2ed73)
    }
}
function beans(g:Geometry,x:number,z:number,phase:number) {
    for(const side of [-1,1]) post(g,x+.28*side,.03,z,.025,1.06,0xc28345,.027,5)
    for(const height of [.51,1.02]) beam(g,[x-.34,height,z],[x+.34,height,z],.02,0xf1bb6f)
    const h=.22+.25*Math.min(phase,3)
    post(g,x,.06,z,.028,h,0x459447,.016,5)
    for(let i=0;i<=Math.min(phase,3);i++){
        const y=.14+i*.22
        for (const s of [0,1]) leaf(g,[x,y,z],.48+i*.81+Math.PI*s,.31,.19,.116,i%2?0x85ce4e:0x49ad5b)
    }
    if (phase===4) for(const a of [-1,1]) for(const b of [-1,1]) {
        const u=x+.17*a,v=z+.11*b
        beam(g,[x,.99,z],[u,.92,v],.018,0x569338)
        beam(g,[u,.94,v],[u+.045,.73,v],.042,0xe9de53)
        beam(g,[u+.045,.73,v],[u-.02,.61,v],.032,0xe4b73a)
    }
}
export function drawPlant(g:Geometry,x:number,z:number,p:Plant) {
    const step=stage(p)
    if (step===0) {
        for (const i of [-1,0,1]) blob(g,x+i*.18,.096,z,.06,.042,.085,0xffd57b,5)
        return
    }
    g.face(0x88492c,...oval(x+.025,.081,z,.14+step*.048,.075+step*.03,8))
    if (p.seed==='beanSeed') beans(g,x,z,step)
    else cabbage(g,x,z,step,p.id*.72)
}
function pond(g:Geometry,x:number,z:number) {
    g.box(x,.04,z,1.92,.24,1.92,0x848e7c)
    g.box(x,.27,z,1.77,.055,1.77,0x35b6c2)
    for(const i of [-1,1]) for(let k=0;k<5;k++) {
        const t=(k-2)*.39,c=k%2?0xd7c899:0xffebbc
        g.box(x+t,.22,z+.89*i,.38,.20,.16,c)
        if(k!==0 && k!==4) g.box(x+.89*i,.22,z+t,.16,.20,.42,c)
    }
    for (let i=-2;i<=2;i++) g.box(x+i*.23,.327,z+Math.sin(i)*.48,.2,.006,.043,0x97f0e1)
}
export function garden(parent:cc.Node,material:cc.Material,game:Game) {
    const group=spatial(parent,'Garden')
    const rows=new Map<number,Model>()
    const keys=new Map<number,string>()
    function sync(preview:boolean) {
        for (let row=0;row<side;row++) {
            const first=row*side
            const plants=Array.from({length:side},(_,i)=>game.data.crops[first+i])
            const signature=plants.map(p=>p ? p.seed+p.id+'/'+stage(p):'').join(',')
            const ponds=game.data.ponds.filter(id=>Math.floor(id/side)===row)
            const key=signature+'|'+ponds.join(',')+(row===0 && preview?'|'+game.selected+game.preview().ok:'')
            if (keys.get(row)===key) continue
            keys.set(row,key)
            const g=new Geometry()
            plants.forEach((p,i)=>{ if (p) drawPlant(g,i+.5,row+.5,p) })
            for (const id of ponds) pond(g,id%side+1,row+1)
            if (!row && preview) {
                const { tiles,ok }=game.preview()
                for (const id of tiles.length ? tiles : [game.selected]) {
                    const x=id%side+.5,z=Math.floor(id/side)+.5
                    for(const k of [-1,1]) {
                        g.box(x+k*.41,.12,z,.048,.045,.864,ok?0x76fff3:0xff6951)
                        g.box(x,.12,z+k*.41,.864,.045,.048,ok?0x76fff3:0xff6951)
                    }
                }
            }
            const model=rows.get(row)
            if (!g.indices.length) {
                if (model) model.node.active=false
            } else if (model) {
                model.replace(g)
                model.node.active=true
            } else rows.set(row,new Model(group,'CropRow'+row,material,g))
        }
    }
    return {sync,dispose:()=>rows.forEach(model=>model.dispose())}
}
