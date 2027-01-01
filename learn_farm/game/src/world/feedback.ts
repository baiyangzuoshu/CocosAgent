import type { Hud } from '../ui/hud'
import type { Landscape } from './scene'
import { column,row } from '../farm/plots'

export function feedback(world:Landscape,ui:Hud) {
    let context:AudioContext|undefined
    const sources=new Set<AudioBufferSourceNode>()
    const icon=ui.node('Pickup')
    const flights=icon.children.map(node=>({node,time:0,start:cc.v2(),bend:0}))
    let scrape:AudioBufferSourceNode|undefined
    // 连续工具的摩擦声独立于完成声，只有提交才播放后者。
    function working(active:boolean,fast=false) {
        if (!active) { scrape?.stop();scrape=undefined;return }
        if (scrape || !prefs.audio || !window.AudioContext) return
        try {
            const a=context??=new AudioContext()
            if (a.state==='suspended') void a.resume().catch(()=>{})
            const buffer=a.createBuffer(1,Math.floor(a.sampleRate*.15),a.sampleRate)
            const samples=buffer.getChannelData(0)
            let y=0
            for (let i=0;i<samples.length;i++) {
                y=y*.9+(Math.random()-.5)*.042
                samples[i]=y*Math.sin(i*Math.PI/samples.length)
            }
            const source=a.createBufferSource()
            source.buffer=buffer
            source.loop=true
            source.playbackRate.value=fast?1.6:1
            source.connect(a.destination)
            source.onended=()=>source.disconnect()
            source.start()
            scrape=source
        } catch { prefs.audio=false }
    }
    const prefs={audio:true,particles:true,wind:!matchMedia('(prefers-reduced-motion: reduce)').matches,shadow:true}
    // 原创短噪声，包络随动作类型改变，不依赖外部音频。
    function play(cell:number,kind:'soil'|'water'|'crop',height=.5,product='greens',count=1) {
        if (prefs.particles && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            if (kind==='crop') {
                const {width,height:h}=cc.visibleRect
                for (let i=0;i<count;i++) {
                    const flight=flights.find(f=>!f.node.active)
                    if (!flight) break
                    const dx=product==='berry'?1:.5
                    const p=world.orbit.camera.getWorldToScreenPoint(cc.v3(column(cell)+dx,height,row(cell)+dx))
                    flight.start=cc.v2(p.x/width-.5,p.y/h-.5)
                    flight.time=-.04*i
                    flight.bend=(i-(count-1)/2)*76
                    const n=flight.node
                    ui.paint(n,'fruit:'+product)
                    n.setPosition(flight.start.x*width,flight.start.y*h)
                    n.scale=.72
                    n.active=icon.active=true
                }
            } else world.burst.play(cell,kind==='water')
        }
        if (!prefs.audio || !window.AudioContext) return
        try {
            const a=context??=new AudioContext()
            if (a.state==='suspended') void a.resume().catch(()=>{})
            const seconds=kind==='water'?.22:kind==='crop'?.09:.135
            const buffer=a.createBuffer(1,Math.floor(a.sampleRate*seconds),a.sampleRate)
            const samples=buffer.getChannelData(0)
            let y=0
            for(let i=0;i<samples.length;i++) {
                const t=i/samples.length
                y=y*(kind==='soil'?.94:.61)+(Math.random()-.5)*.12
                samples[i]=y*Math.sin(Math.PI*Math.sqrt(t))*(1-t)
            }
            const source=a.createBufferSource()
            source.buffer=buffer
            source.connect(a.destination)
            sources.add(source)
            source.onended=()=>{ sources.delete(source);source.disconnect() }
            source.start()
        } catch { prefs.audio=false }
    }
    function clear() {
        working(false)
        for(const f of flights) f.node.active=false
        icon.active=false
        world.burst.clear()
        for(const s of sources) s.stop()
        sources.clear()
    }
    function frame(dt:number) {
        world.burst.frame(dt)
        if (!icon.active) return
        const target=ui.node('Pockets')
        const {width,height}=cc.visibleRect
        for (const f of flights) if (f.node.active) {
            f.time+=dt
            const t=Math.min(1,Math.max(0,f.time/.72)),lift=4*t*(1-t)
            const k=Math.max(0,(t-.18)/.82)**2
            f.node.setPosition(f.start.x*width*(1-k)+target.x*k+lift*f.bend,
                f.start.y*height*(1-k)+(target.y+76)*k+lift*85)
            f.node.scale=.72+.34*lift-.28*k
            f.node.active=t<1
        }
        icon.active=flights.some(f=>f.node.active)
    }
    return {play,prefs,working,frame,clear,dispose(){clear();void context?.close()}}
}
