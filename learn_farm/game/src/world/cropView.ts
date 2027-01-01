import type { Game } from '../app/game'
import { stage, type Plant } from '../farm/crops'
import { items } from '../content/items'
import { side } from '../farm/field'
import { column,row as plotRow } from '../farm/plots'
import { Geometry, Model, spatial, tone, type P } from './mesh'
import { beam, blob, oval, post, tau, silhouette, type Style } from './shapes'
import { illuminate } from './light'
import { inFrame } from './visibility'
import type { Orbit } from './camera'

function leaf(g:Geometry, base:P, a:number, length:number, height:number, width:number, color:number) {
    const [x,y,z]=base
    const at=(d:number,h:number,w:number):P => [
        x+Math.cos(a)*d-Math.sin(a)*w, y+h, z+Math.sin(a)*d+Math.cos(a)*w
    ]
    const mid=at(.65*length,height*.76,0)
    const start=g.positions.length/3,first=g.indices.length
    const tip=at(length,height,0)
    for (const i of [-1,1]) {
        const edge=at(length*.58,height*.68,width*i)
        const top=at(length*.91,height*1.03,width*i*.62)
        g.face(tone(color,i===1?.81:.94),base,mid,edge)
        g.face(tone(color,i===1?.91:1.03),mid,edge,top,tip)
    }
    if (g.smooth) illuminate(g,start,first)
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
function beans(g:Geometry,x:number,z:number,phase:number,rack:boolean) {
    const levels=Math.min(phase,rack?3:1)
    const h=.22+.25*levels
    post(g,x,.06,z,.028,h,0x459447,.016,5)
    for(let i=0;i<=levels;i++){
        const y=.14+i*.22
        for (const s of [0,1]) leaf(g,[x,y,z],.48+i*.81+Math.PI*s,.31,.19,.116,i%2?0x85ce4e:0x49ad5b)
    }
    if (phase===4) for(const a of [-1,1]) for(const b of [-1,1]) {
        const u=x+.17*a,v=z+.11*b
        beam(g,[x,h+.02,z],[u,h-.05,v],.018,0x569338)
        beam(g,[u,h-.03,v],[u+.045,h-.24,v],.042,0xe9de53)
        beam(g,[u+.045,h-.24,v],[u-.02,h-.36,v],.032,0xe4b73a)
    }
}
export function drawPlant(g:Geometry,x:number,z:number,p:Plant,shadow:boolean,dead:boolean,projected:boolean,rack=false) {
    const step=stage(p)
    if(dead) {
        for (const a of [0,2,4]) leaf(g,[x,.08,z],a,.27,.14,.105,0x936635)
        return
    }
    if (step===0) {
        for (const i of [-1,0,1]) blob(g,x+i*.18,.096,z,.06,.042,.085,0xffd57b,5)
        return
    }
    const first=g.positions.length
    if (shadow && !projected)
        g.face(0x764024,...oval(x+.025,.081,z-.014,.14+step*.048,.075+step*.03,8))
    const style=items[p.seed].crop!.model
    if (style==='root') {
        const width=.065+step*.05,height=.048+step*.048
        blob(g,x,.09,z,width,height,width,step===4?0xe64052:0xf79588,8)
        for(let i=0;i<step+2;i++) leaf(g,[x,height+.05,z],i*2.4,.15+step*.055,.16+step*.045,.107,i%2?0x519f46:0x86bb38)
        if(step===4) blob(g,x-.09,.24,z+.123,.05,.035,.05,0xffc9ac,6)
    }
    else if (style==='purple'||style==='bloom') {
        const purple=style==='purple',h=step*.21
        post(g,x,.08,z,.032,h,purple?0x9f2142:0x67a535,.025,5)
        for(let i=0;i<step*2;i++) {
            const y=.1+i*.091,a=i*2.4
            leaf(g,[x,y,z],a,.23+step*.03,.17,.113,purple?(i%2?0xae3962:0x77245a):0x87c446)
        }
        if (step===4) for(const i of [-1,0,1]) {
            const y=h+.18-.12*Math.abs(i),u=x+i*.17
            beam(g,[x,h*.8,z],[u,y,z],.016,purple?0xbe3258:0x85ae33)
            blob(g,u,y,z,.102,purple?.19:.11,.111,purple?0xff79a0:0xffdc31,5)
        }
    }
    else if (style==='pod') beans(g,x,z,step,rack)
    else cabbage(g,x,z,step,p.id*.72)
    if (shadow && projected) silhouette(g,first,.081,0x764024)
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
export function garden(parent:cc.Node,material:cc.Material,game:Game,style:Style) {
    const group=spatial(parent,'Garden')
    const rows=new Map<number,Model>()
    const keys=new Map<number,string>()
    const waving=new Map<number,Geometry>()
    const bounds=new Map<number,Geometry>()
    let phase=0,last=0,blowing=false
    function frame(dt:number,wind:boolean) {
        phase+=dt
        if ((wind===blowing && (!wind || phase-last<.1)) || !waving.size) return
        blowing=wind
        last=phase
        for(const [i,data] of waving) if (!wind || rows.get(i)?.node.active) rows.get(i)?.sway(data,wind?phase*2:undefined)
    }
    function visibility(orbit:Orbit,cull:boolean) {
        for (const [i,g] of bounds) rows.get(i)!.node.active=orbit.stop<0 && (!cull || inFrame(orbit,g))
    }
    function sync(preview:boolean) {
        for (let row=0;row<side;row++) {
            const first=row*side
            const extra=game.data.land.extended && row>=2 && row<=4
            const ids=Array.from({length:extra?10:8},(_,i)=>i<8?first+i:64+(row-2)*2+i-8)
            const plants=ids.map(i=>game.data.crops[i])
            const dead=(i:number)=>!game.data.land.beds[ids[i]]?.health
            const rack=(i:number)=>game.data.land.racks.includes(ids[i])
            const signature=plants.map((p,i)=>p ? p.seed+p.id+'/'+stage(p)+dead(i)+rack(i):'').join(',')
            const ponds=game.data.ponds.filter(id=>plotRow(id)===row)
            const key=signature+'|'+ponds.join(',')+(row===0 && preview?'|'+game.selected+game.preview().ok:'')+JSON.stringify(style)
            if (keys.get(row)===key) continue
            keys.set(row,key)
            const g=new Geometry()
            g.smooth=style.smooth
            plants.forEach((p,i)=>{ if (p) drawPlant(g,i+.5,row+.5,p,style.shadow,dead(i),style.projected,rack(i)) })
            if (g.indices.length && !ponds.length && !(preview && row===0) && !plants.some(p=>p?.seed==='beanSeed')) waving.set(row,g)
            else waving.delete(row)
            for (const id of ponds) pond(g,column(id)+1,row+1)
            if (!row && preview) {
                const { tiles,ok }=game.preview()
                for (const id of tiles.length ? tiles : [game.selected]) {
                    const x=column(id)+.5,z=plotRow(id)+.5
                    for(const k of [-1,1]) {
                        g.box(x+k*.41,.12,z,.048,.045,.864,ok?0x76fff3:0xff6951)
                        g.box(x,.12,z+k*.41,.864,.045,.048,ok?0x76fff3:0xff6951)
                    }
                }
            }
            const model=rows.get(row)
            if (g.indices.length) bounds.set(row,g)
            else bounds.delete(row)
            if (!g.indices.length) {
                if (model) {
                    model.node.active=false
                    model.dispose()
                }
            } else if (model) {
                model.replace(g)
                model.node.active=true
            } else rows.set(row,new Model(group,'CropRow'+row,material,g))
        }
    }
    return {sync,frame,visibility,dispose:()=>rows.forEach(model=>model.dispose())}
}
