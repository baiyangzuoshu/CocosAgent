import type { Hud } from '../ui/hud'
import type { Landscape } from './scene'
import { column,row } from '../farm/plots'

export function feedback(world:Landscape,ui:Hud) {
    let context:AudioContext|undefined
    const sources=new Set<AudioBufferSourceNode>()
    const icon=ui.node('Pickup')
    let flight=0,start=cc.v2()
    const prefs={audio:true,particles:true,wind:!matchMedia('(prefers-reduced-motion: reduce)').matches,shadow:true}
    // 原创短噪声，包络随动作类型改变，不依赖外部音频。
    function play(cell:number,kind:'soil'|'water'|'crop',height=.5) {
        if (prefs.particles && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            if (kind==='crop') {
                const p=world.orbit.camera.getWorldToScreenPoint(cc.v3(column(cell)+.5,height,row(cell)+.5))
                start=cc.v2(p.x-cc.visibleRect.width/2,p.y-cc.visibleRect.height/2)
                flight=.52
                icon.active=true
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
        flight=0
        icon.active=false
        world.burst.clear()
        for(const s of sources) s.stop()
        sources.clear()
    }
    function frame(dt:number) {
        if (!flight) return
        flight=Math.max(0,flight-dt)
        const t=1-flight/.52
        const target=ui.node('Pockets')
        icon.setPosition(start.x+(target.x-start.x)*t,start.y+(target.y+76-start.y)*t+360*t*(1-t))
        icon.active=!!flight
    }
    return {play,prefs,frame,clear,dispose(){clear();void context?.close()}}
}
