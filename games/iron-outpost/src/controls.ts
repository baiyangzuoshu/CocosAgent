import { child } from './renderer'
import type { Input } from './battle'

const keys:Record<string,number> = { KeyW:0,ArrowUp:0,KeyD:1,ArrowRight:1,KeyS:2,ArrowDown:2,KeyA:3,ArrowLeft:3 }

// 键盘采用最后按下的方向。触屏方向盘与开火各自追踪输入，短点也会送到下一次逻辑帧。
export class Controls {
    private held = new Set<string>()
    private touchDir = -1
    private touchFire = false
    private pendingDir = -1
    private pendingShot = false
    private pendingAim = false
    private pulse = false
    private pad: cc.Node
    private fire: cc.Node

    constructor(hud:cc.Node, active:()=>boolean, press:(code:string)=>void, unlock:()=>void, leave:()=>void) {
        const pad = this.pad = child(hud,'Pad')
        const fire = this.fire = child(hud,'Fire')
        const pulse = child(hud,'Pulse')
        const onKey = (e:KeyboardEvent) => {
            if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[data-workshop="open"]')) return
            const code = e.code
            if (!Object.hasOwn(keys,code) && !['KeyJ','KeyK','ShiftLeft','ShiftRight','KeyM','KeyP','Escape','Enter','Space','NumpadEnter'].includes(code)) return
            e.preventDefault()
            if (e.repeat) return
            unlock()
            if (!active() || ['KeyP','Escape','KeyM'].includes(code)) {
                press(code)
                return
            }
            this.held.add(code)
            if (keys[code] !== undefined) {
                this.pendingDir = keys[code]
                this.pendingAim = e.shiftKey
            }
            if (code==='KeyJ'||code==='Space') this.pendingShot = true
            if (code==='KeyK') this.pulse = true
        }
        const up = (e: KeyboardEvent)=>{ this.held.delete(e.code) }
        const release = ()=>{ this.reset(); if (active()) leave() }
        const hide = ()=>{ if (document.hidden) release() }
        const point = (e:cc.TouchEvent)=>{
            if (!active()) return
            const p = pad.convertToNodeSpaceAR(e.getLocation())
            this.touchDir = Math.hypot(p.x,p.y)<10 ? -1 : Math.abs(p.x)>Math.abs(p.y) ? (p.x>0?1:3) : (p.y>0?0:2)
            this.pendingDir = this.touchDir
            pad.opacity = this.touchDir<0 ? 255:195
        }
        const endPad = ()=>{ this.touchDir = -1; pad.opacity = 255 }
        const endFire = ()=>{ this.touchFire = false; fire.scale = 1 }
        pad.on('touchstart',()=>unlock())
        // 运行时的最小声明只为 touchcancel 标注了事件参数。
        const touches = pad as cc.Node & {on(type:string, cb:(e:cc.TouchEvent)=>void):void}
        touches.on('touchstart',point)
        touches.on('touchmove',point)
        fire.on('touchstart',()=>{
            if (!active()) return
            unlock()
            this.touchFire = this.pendingShot = true
            fire.scale = .94
        })
        pulse.on('touchstart',()=>{ if (active()) { unlock(); this.pulse=true } })
        for (const event of ['touchend','touchcancel']) {
            pad.on(event,endPad)
            fire.on(event,endFire)
        }
        // Creator 2.4.15 在 canvas 上阻止键盘事件冒泡，聚焦前后均在捕获阶段读取。
        window.addEventListener('keydown',onKey,true)
        window.addEventListener('keyup',up,true)
        window.addEventListener('blur',release)
        document.addEventListener('visibilitychange',hide)
        this.dispose = ()=>{
            window.removeEventListener('keydown',onKey,true)
            window.removeEventListener('keyup',up,true)
            window.removeEventListener('blur',release)
            document.removeEventListener('visibilitychange',hide)
        }
    }
    dispose:()=>void
    reset() {
        this.held.clear()
        this.pendingAim = false
        this.touchFire = this.pendingShot = this.pulse = false
        this.touchDir = this.pendingDir = -1
        this.pad.opacity = 255
        this.fire.scale = 1
    }
    read():Input {
        let dir = this.touchDir
        for (const key of this.held) if (keys[key] !== undefined) dir = keys[key]
        const state = {
            dir: this.pendingDir>=0 ? this.pendingDir : dir,
            fire:this.pendingShot || this.touchFire || this.held.has('KeyJ') || this.held.has('Space'),
            pulse:this.pulse, aimOnly:this.pendingAim || this.held.has('ShiftLeft') || this.held.has('ShiftRight')
        }
        this.pendingDir = -1
        this.pendingAim = false
        this.pendingShot = this.pulse = false
        return state
    }
}
