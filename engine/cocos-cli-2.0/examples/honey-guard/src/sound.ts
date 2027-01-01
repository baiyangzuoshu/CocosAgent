import { gameContext } from '@cocos/runtime/web'
// Short filtered noise only. Create audio after a player gesture.
export class Sound {
    enabled=true
    private audio?:AudioContext
    private sample?:AudioBuffer
    private last=0
    unlock(){
        if(!this.enabled||!globalThis.AudioContext)return
        try{
            if(!this.audio){
                const a=this.audio=gameContext?.sound()??new AudioContext()
                this.sample=a.createBuffer(1,Math.ceil(a.sampleRate*.25),a.sampleRate)
                const data=this.sample.getChannelData(0)
                for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
            }
            if(this.audio.state==='suspended')void this.audio.resume().catch(()=>{})
        }catch{this.enabled=false}
    }
    pop(kind:'reward'|'summon'|'win'|'lose'|'tap'|'hit'|'build'|'thunder'){
        const a=this.audio
        if(!this.enabled||!a||!this.sample||a.state!=='running')return
        const now=a.currentTime
        if(kind==='hit'&&now-this.last<.12)return
        this.last=now
        const [hz,end,volume]=kind==='reward'?[2900,.18,.14]:kind==='summon'?[1200,.235,.2]:
            kind==='win'?[2200,.24,.24]:kind==='lose'?[130,.24,.35]:kind==='tap'?[1500,.055,.1]:kind==='build'?[800,.13,.17]:
            kind==='thunder'?[180,.245,.35]:[410,.065,.069]
        const src=a.createBufferSource(),b=a.createBiquadFilter(),gain=a.createGain()
        src.buffer=this.sample;b.type='bandpass';b.frequency.value=hz;b.Q.value=1.6
        if(['reward','summon','win','lose'].includes(kind)){
            b.frequency.setValueAtTime(hz,now)
            b.frequency.exponentialRampToValueAtTime(kind==='lose'?55:hz*2.2,now+end)
        }
        gain.gain.setValueAtTime(volume,now)
        gain.gain.exponentialRampToValueAtTime(.001,now+end)
        src.connect(b).connect(gain).connect(a.destination);src.start(now);src.stop(now+end)
    }
}
