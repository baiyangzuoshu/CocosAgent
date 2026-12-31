import { Geometry,Model,spatial,type P } from './mesh'
import { beam,post,tau } from './shapes'
import type { Game } from '../app/game'

// 翻板位于两圈轮辋之间。轮轴沿 Z，模型坐标原点就是旋转中心。
function wheel() {
    const g=new Geometry()
    const v=(i:number,r:number,z:number):P=>[Math.cos(i*tau/12)*r,Math.sin(i*tau/12)*r,z]
    for (let i=0;i<12;i++) {
        for(const z of [-.13,.13]) {
            beam(g,v(i,.83,z),v(i+1,.83,z),.047,0x814125)
            if (!(i%2)) beam(g,[0,0,z],v(i,.83,z),.036,0xf0ad56)
        }
        beam(g,v(i,.87,-.19),v(i,.87,.19),.082,i%2?0xc67a38:0xe69542)
    }
    beam(g,[0,0,-.29],[0,0,.31],.132,0x604536)
    beam(g,[0,0,.31],[0,0,.37],.078,0xffd064)
    return g
}
function house() {
    const g=new Geometry()
    g.box(0,-.54,-1.16,2.2,.6,1.29,0x957451)
    g.box(0,.06,-1.22,1.93,1.31,1.22,0xffda95)
    for(const i of [-1,1]) {
        g.box(i*.88,.06,-.57,.131,1.32,.12,0x874827)
        g.face(0x307b70,[0,1.99,-2.02],[0,1.99,-.33],[i*1.29,1.29,-.33],[i*1.29,1.29,-2.02])
        beam(g,[0,1.99,-.33],[i*1.29,1.29,-.33],.063,0xd67534)
        post(g,i*1.04,-.51,.41,.085,1.18,0x804830)
    }
    g.face(0xf5b560,[-1.08,1.34,-.55],[1.08,1.34,-.55],[0,1.94,-.55])
    beam(g,[0,2,-2.09],[0,2,-.27],.07,0x75c7a0)
    g.box(0,.46,-.54,.78,.56,.081,0x75412e)
    g.box(0,.51,-.5,.61,.4,.076,0xffae48)
    g.box(-1.05,.59,.4,2.1,.15,.13,0x8a482c)
    return g
}
export function watermill(parent:cc.Node,material:cc.Material,game:Game) {
    const group=spatial(parent,'Watermill')
    group.setPosition(7.48,0,10.31)
    const models:Model[]=[]
    let angle=0
    function update(dt:number,active:boolean) {
        const w=game.data.works
        group.active=active && w.studied.includes('press')
        if (!group.active) return
        if (!models.length) {
            models.push(new Model(group,'Press',material,house()))
            const blade=wheel()
            for (let i=0;i<2;i++) models.push(new Model(group,'Wheel'+i,material,blade))
        }
        const twin=w.mill.level===2
        models[2].node.active=twin
        if (w.mill.remaining) angle=(angle+dt*(twin?60:35))%360
        for(let k=1;k<=w.mill.level;k++) {
            models[k].node.setPosition(twin?(k===1?-.69:.69):0,.68,0)
            models[k].node.setScale(twin?.7:1,twin?.7:1)
            models[k].node.eulerAngles=cc.v3(0,0,angle)
        }
    }
    return {update,dispose:()=>models.forEach(m=>m.dispose())}
}
