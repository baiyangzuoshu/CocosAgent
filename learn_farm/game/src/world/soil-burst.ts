import { column,row } from '../farm/plots'
import { Geometry, Model, spatial } from './mesh'
import { blob, tau } from './shapes'

// 短促的翻土反馈。只在开垦时播放，已有结果不等待动画结束。
// 重用六块小土粒，按世界坐标计算抛物线，镜头转动时仍由三维相机投影。
export function soilBurst(parent: cc.Node, material: cc.Material) {
    const group = spatial(parent,'SoilBurst')
    const clods = Array.from({length:6}, (_,i) => {
        const g = new Geometry()
        const r = [.046,.071,.053][i%3]
        blob(g,0,0,0,r,r*.87,r*.92,i%2 ? 0xab6632 : 0xe69c58,5)
        return new Model(group,'Clod'+i,material,g)
    })
    group.active = false
    let elapsed = 0, wet=false
    function tick(dt: number) {
        elapsed += dt
        let alive = false
        for (let i=0; i<clods.length; i++) {
            const n = clods[i].node
            const angle = tau*i/clods.length + .3
            const speed = [1.35,1.80,2.15][i%3]
            const y = .07 + speed*elapsed - 5.6*elapsed*elapsed
            n.active = y > .04
            if (!n.active) continue
            alive = true
            const distance = .11 + (.66 + .13*(i%2))*elapsed
            n.setPosition(distance*Math.cos(angle),y,distance*Math.sin(angle))
        }
        if (!alive) {
            group.active = false
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
        }
    }
    return {
        clear() {
            group.active=false
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
        },
        play(id: number,water=false) {
            if (wet!==water) {
                wet=water
                clods.forEach((model,i)=>{
                    const g=new Geometry()
                    blob(g,0,0,0,.052,water?.082:.052,.052,water?0x75e7ff:i%2?0xab6632:0xe69c58,5)
                    model.replace(g)
                })
            }
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
            if (!group.active) cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,tick)
            group.setPosition(column(id)+.5,0,row(id)+.5)
            group.active = true
            elapsed = 0
            tick(0)
        },
        dispose() {
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
            clods.forEach(c => c.dispose())
        }
    }
}
