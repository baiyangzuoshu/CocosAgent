import { gameContext } from '@cocos/runtime/web'
import type { Sound } from './battle'

// 在首次用户操作后启用声音。炮响和碰撞用短促的噪声与降频脉冲合成。
export class Effects {
    muted = false
    private ctx?: AudioContext
    private rumble?: AudioBuffer

    unlock() {
        if (this.muted) return
        try {
            const ctx = this.ctx ??= gameContext ? gameContext.sound() : new AudioContext()
            if (ctx.state === 'suspended') void ctx.resume().catch(()=>{})
        } catch { this.muted = true }
    }

    play(type:Sound) {
        const ctx = this.ctx
        if (!ctx || this.muted || ctx.state !== 'running') return
        const params: Record<Sound,[number,number,number,number]> = {
            click:[650,840,.062,.036], fire:[255,48,.105,.08], shot:[135,46,.12,.038],
            break:[95,47,.07,.02], boom:[110,23,.28,.14], hit:[450,155,.06,.05],
            alarm:[290,75,.34,.085], pulse:[1100,46,.49,.054], pick:[325,1250,.18,.075],
            win:[280,920,.36,.078], lose:[310,35,.65,.085]
        }
        const [a,b,duration,volume] = params[type]
        const start = ctx.currentTime, end = start+duration
        const osc = ctx.createOscillator(), amp = ctx.createGain()
        osc.type = type==='fire' || type==='click' ? 'square' : 'triangle'
        osc.frequency.setValueAtTime(a,start)
        osc.frequency.exponentialRampToValueAtTime(b,end)
        amp.gain.setValueAtTime(volume,start)
        amp.gain.exponentialRampToValueAtTime(.0001,end)
        osc.connect(amp).connect(ctx.destination)
        osc.start(start); osc.stop(end)
        if (['fire','boom','alarm','break','shot'].includes(type)) {
            if (!this.rumble) {
                this.rumble = ctx.createBuffer(1,ctx.sampleRate*.4,ctx.sampleRate)
                const samples = this.rumble.getChannelData(0)
                for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1
            }
            const noise = ctx.createBufferSource(), f = ctx.createBiquadFilter()
            noise.buffer = this.rumble
            f.type = 'lowpass'
            f.frequency.setValueAtTime(type==='boom'?1900:3700,start)
            f.frequency.exponentialRampToValueAtTime(190,end)
            noise.connect(f).connect(amp)
            noise.start(start); noise.stop(end)
        }
    }
    close() { if (!gameContext && this.ctx) void this.ctx.close() }
}
