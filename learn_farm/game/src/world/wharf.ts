import { Geometry,Model,spatial,tone } from './mesh'
import { beam,blob,post,oval } from './shapes'
import { open } from '../trade/wharf'
import { visitorAt } from './visitor'

// 渡口使用独立节点组。三个视点共享一段弯曲木栈道，田间相机参数在返田时还原。
export function wharf(root:cc.Node,material:cc.Material) {
    const group=spatial(root,'Wharf')
    const g=new Geometry()
    g.box(5,-1,4,64,.5,50,0x45aeb1)
    for (let i=-18;i<40;i++) {
        const x=i*.49,z=3.7+Math.sin(x*.7)*.6
        g.box(x,-.52,z,.48,.45,3.7, i%3===0?0xefba6e:0xdca15b)
        if (i%3===0) {
            post(g,x,-.8,z+1.78,.105,1.18,0x855537)
            post(g,x,.26,z+1.78,.119,.05,0xffdea3)
        }
        for (let j=0;j<5;j++) g.box(x+Math.sin(i+j),-.49,j*1.21+6.66+.36*Math.cos(i*81+j),.33,.01,.068,0x88e3d1)
    }
    g.box(5,-.84,-2.9,40,.69,11,0x96be57)
    for(let i=-6;i<19;i++) {
        const z=-1.8+Math.sin(i*1.74)
        post(g,i,-.2,z,.14,1.6,0x704231)
        blob(g,i,1.55,z,1,1.4+(i%3)*.35,1.3,[0x338858,0x65a947,0x9ac044][(i+6)%3])
        blob(g,i,.05,2.35+Math.sin(i)*.33,.78,.38,.45,0xacac81)
    }
    for (const [j,c] of [0xd65b36,0x168579,0x455c7f].entries()) {
        const x=j*5,z=2.5+Math.sin(x*.7)*.6
        g.box(x,-.22,z,3.54,.28,2.24,0x95512e)
        g.box(x,.09,z-.31,3,1.6,1.1,0xffe4a7)
        g.box(x,.19,z+.28,2.68,1.29,.09,0x57392b)
        for (const s of [-1,1]) {
            post(g,x+s*1.48,.06,z+.8,.081,1.93,0x85432c)
            blob(g,x+s*1.16,1.44,z+.79,.14,.22,.14,0xffc643)
            for (let i=0;i<9;i++) {
                const x1=x+(i-4)*.414, col=i%2?c:tone(c,1.19)
                g.face(col,[x1-.21,2.42,z],[x1+.21,2.42,z],[x1+.21,1.78,z+1.27*s],[x1-.21,1.78,z+1.27*s])
                g.box(x1,1.61,z+1.27*s,.417,.17,.08,i%2?0xffe5ad:c)
            }
        }
        beam(g,[x-2,2.44,z],[x+2,2.44,z],.09,0x874933)
        g.box(x,.07,z+.94,2.72,.52,.56,0xbd7740)
        g.box(x,.59,z+.94,2.86,.10,.62,0xffd382)
        for(let i=0;i<5;i++) {
            const u=x+(i-2)*.48
            if (j===0) blob(g,u,.81,z+.99,.21,.20,.24,i%2?0xff7b36:0x75be49)
            if (j===1) {post(g,u,.69,z+.94,.12,.21,0xf9f3ca,.15);post(g,u,.90,z+.94,.116,.01,0x805332)}
            if (j===2) {post(g,u,.69,z+.94,.138,.27,0x839693);beam(g,[u,.8,z+.94],[u+.24,1.28,z+.85],.036,0xe6af65)}
        }
    }
    const stalls=new Model(group,'Shops',material,g)
    const hull=new Geometry()
    hull.box(0,-.7,0,3.5,.44,1.08,0x75412b)
    for (const s of [-1,1]) {
        hull.box(0,-.36,s*.53,3.67,.22,.09,0xe4a158)
        hull.box(s*1.5,-.28,0,.35,.11,1.06,0xffd585)
        post(hull,s*.91,-.32,0,.06,.95,0xab692c)
    }
    hull.box(0,.57,0,2.21,.18,1.11,0x258476)
    const boat=new Model(group,'Ferry',material,hull)
    const v=new Geometry()
    v.face(0x926446,...oval(0,.01,0,.25,.15))
    post(v,0,.08,0,.17,.5,0x35767e,.12)
    blob(v,0,.68,0,.17,.2,.17,0xffb480)
    for(const side of [-1,1]) blob(v,side*.059,.69,.154,.021,.028,.016,0x392c23)
    v.box(0,.43,.126,.22,.052,.041,0xf69247)
    post(v,0,.79,0,.32,.2,0xf7cb6f,.045)
    beam(v,[-.59,.55,0],[.59,.55,0],.024,0x965726)
    for (const a of [-1,1]) post(v,.5*a,.13,0,.14,.27,0xd78c35,.2)
    const walker=new Model(group,'Visitor',material,v)
    group.active=false
    let progress=0,facing=0,attention=false
    function hit(p:cc.Point,camera:cc.Camera) {
        const {x,z}=visitorAt(progress)
        // scene.travel 只沿 X 把渡口移到田间之外。
        const center=camera.getWorldToScreenPoint(cc.v3(group.x+x,.43,z))
        const scale=cc.visibleRect.height/(2*camera.orthoSize)
        return Math.hypot(p.x-center.x,p.y-center.y)<=Math.max(24,.68*scale)
    }
    function frame(dt:number,tick:number,pause:boolean,stop:number,talking=false) {
        if (!group.active) return
        const direction=progress%28<14?1:-1
        const target=talking?12:progress%7<1.55?0:direction*78
        const delta=target-facing
        const turn=Math.min(1,Math.min(dt,.12)*9)
        facing+=delta*turn
        walker.node.eulerAngles=cc.v3(0,facing,0)
        if (talking) attention=true
        if (!talking && Math.abs(delta)<3) attention=false
        if (!pause && !attention && dt<=1) progress+=dt
        const {x,z}=visitorAt(progress)
        walker.node.setPosition(x,-.065,z)
        boat.node.active=open(tick)
        boat.node.setPosition(5*stop-.8,.04*Math.sin(progress*3),6.33)
    }
    return {group,frame,hit,reset:()=>{progress=facing=0;attention=false},dispose(){[walker,boat,stalls].forEach(m=>m.dispose())}}
}
