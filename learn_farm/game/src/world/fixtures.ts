import type { Game } from '../app/game'
import { column,row } from '../farm/plots'
import { Geometry } from './mesh'
import { beam,blob,oval,post,tuft,silhouette,type Style } from './shapes'

export function fixtures(g:Geometry,game:Game,id:number,style:Style) {
    const l=game.data.land,w=game.data.works,x=column(id)+.5,z=row(id)+.5
    const b=l.beds[id],t=l.trees[id],bush=l.bushes.find(a=>a.cell===id)
    if (l.roads.includes(id)) {
        for (let j=0;j<3;j++) g.box(x+(j-1)*.28,.035,z,.257,.024,.78,0xead099)
    }
    if (b?.weeds===2) for(const j of [-1,1]) tuft(g,x+j*.31,.08,z+.26,.24,0x879423)
    if (b?.feed) for(const j of [-1,0,1]) g.box(x+j*.2,.074,z-.33,.05,.052,.05,0xefca6a)
    if (t) {
        const start=g.positions.length
        g.smooth=style.smooth
        if(style.shadow && !style.projected) g.face(0x749e46,...oval(x,.012,z,.43,.39))
        post(g,x,.01,z,.075,.85,0x8b4928,.051)
        blob(g,x,1.01,z,.47,.56,.46,0x6cab43)
        blob(g,x+.24,1.32,z,.28,.34,.30,0x8bc340)
        for (let j=0;j<t.fruit;j++) blob(g,x+.36*Math.sin(j*2.1),.91,z+.36*Math.cos(j*2.1),.12,.16,.12,0xffca42)
        for (let j=0;j<t.branches;j++) beam(g,[x,.58,z],[x+.57*Math.sin(j*2),1.26,z+.57*Math.cos(j*2)],.029,0x854531)
        if(style.shadow && style.projected) silhouette(g,start,.012,0x749e46)
        g.smooth=false
    }
    for(let j=0;j<(l.litter[id]??0);j++)
        g.face(0xe48d27,...oval(x+.32*Math.sin(j*2),.079,z+.32*Math.cos(j*2),.087,.04,5))
    if (bush) for(const i of [0,1]) for(const j of [0,1]) {
        blob(g,x+i,.39,z+j,.55,.58,.55,0x428755)
        if (!bush.ready) for(const k of [-1,1]) blob(g,x+i+k*.17,.78,z+j+.22,.11,.12,.11,0xd64b55)
    }
    if (l.racks.includes(id)) {
        for(const k of [-1,1]) post(g,x+k*.28,0,z,.028,1,0xb67341)
        for (const y of [.51,1]) beam(g,[x-.33,y,z],[x+.33,y,z],.032,0xe6bf7b)
    }
    if (l.well===id || w.channels.includes(id)) {
        post(g,x-.38,.08,z-.34,.06,.6,0x4e685e)
        post(g,x-.38,.67,z-.34,.11,.1,0x4bd1dc)
        g.box(x-.29,.69,z-.34,.29,.06,.06,0xfaf2c4)
    }
    const k=id-w.track.start
    if(w.track.start>=0 && w.track.links[k])
        for (const offset of [-.33,.33]) g.box(x,.092,z+offset,.984,.038,.046,0x455451)
}
