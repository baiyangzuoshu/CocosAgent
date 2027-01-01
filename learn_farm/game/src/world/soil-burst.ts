import { column,row } from '../farm/plots'
import { Geometry, Model, spatial } from './mesh'
import { blob, tau } from './shapes'

// 三个独立发射槽，各有六个可重用网格。满池时只替换最早的一束。
export function soilBurst(parent: cc.Node, material: cc.Material) {
    const group=spatial(parent,'SoilBurst')
    const slots=Array.from({length:3},(_,k)=>{
        const root=spatial(group,'Cast'+k)
        const clods=Array.from({length:6},(_,i)=>{
            const g=new Geometry(),r=[.046,.071,.053][i%3]
            blob(g,0,0,0,r,r*.87,r*.92,i%2?0xab6632:0xe69c58,5)
            return new Model(root,'Clod'+i,material,g)
        })
        root.active=false
        return {root,clods,time:0,wet:false}
    })
    group.active=false
    function update(s:typeof slots[number],dt:number) {
        const t=s.time+=dt
        let alive=false
        for (const [i,m] of s.clods.entries()) {
            const angle=tau*i/6+.3
            const speed=[1.35,1.80,2.15][i%3]*(s.wet?1.18:1)
            const y=.07+speed*t-5.6*t*t
            m.node.active=y>.04
            if (!m.node.active) continue
            alive=true
            const d=.11+(.66+.13*(i%2))*t
            m.node.setPosition(d*Math.cos(angle),y,d*Math.sin(angle))
        }
        s.root.active=alive
    }
    function clear() {
        for(const s of slots) s.root.active=false
        group.active=false
    }
    return {
        clear,
        frame(dt:number) {
            if (!group.active) return
            for (const s of slots) if (s.root.active) update(s,dt)
            group.active=slots.some(s=>s.root.active)
        },
        play(id:number,water=false) {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
            const s=slots.find(s=>!s.root.active)??slots.reduce((a,b)=>a.time>b.time?a:b)
            if (s.wet!==water) {
                s.wet=water
                s.clods.forEach((model,i)=>{
                    const g=new Geometry(),r=water?.052:[.046,.071,.053][i%3]
                    blob(g,0,0,0,r,water?.082:r*.87,r*.92,water?0x75e7ff:i%2?0xab6632:0xe69c58,5)
                    model.replace(g)
                })
            }
            s.root.setPosition(column(id)+.5,0,row(id)+.5)
            group.active=true
            s.time=0
            update(s,0)
        },
        dispose() { clear();slots.forEach(s=>s.clods.forEach(c=>c.dispose())) }
    }
}
