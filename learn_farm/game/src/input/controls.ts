import { Stroke } from './actions'
import type { Landscape } from '../world/scene'
import type { Hud } from '../ui/hud'

interface Touch {
    start: cc.Point
    point: cc.Point
    pan: boolean
    moving: boolean
}
interface Commands {
    stroke(id:number,watered:Set<number>):void
    target(id:number):{key:number,tiles:number[]}
    beginWork(active:boolean):void
    delay():number
    select(id: number): void
    move(dx: number, dz: number): void
    edit(): void
    undo(): void
    use(): void
    hotkey(code:string): void
}

// 从左上角 CSS 像素到左下角 Cocos 设计坐标。缩放后的画布尺寸不一定等于窗口尺寸。
function screen(e: MouseEvent): cc.Point {
    const canvas = cc.game.canvas, rect = canvas.getBoundingClientRect()
    const vp = cc.view.getViewportRect()
    const x = (e.clientX - rect.left) * canvas.width / rect.width
    const y = (rect.bottom - e.clientY) * canvas.height / rect.height
    return cc.v2((x - vp.x) / cc.view.getScaleX(), (y - vp.y) / cc.view.getScaleY())
}

export function controls(world: Landscape, ui: Hud, commands: Commands) {
    const { orbit, highlight } = world
    const canvas = cc.game.canvas
    const stroke=new Stroke()
    function endStroke() {
        stroke.cancel()
        ui.progress(0)
        commands.beginWork(false)
    }
    function point(id:number,pressed=false) {
        const {key,tiles}=commands.target(id)
        highlight(key,tiles)
        ui.hover(key)
        if (pressed) {
            // 移到工具栏或田外后不再进入 work。只清当前计时，保留这笔已经处理的格子。
            if (key!==stroke.cell) ui.progress(0)
            stroke.visit(key,performance.now())
            commands.beginWork(stroke.pending)
        }
    }
    function work() {
        if (stroke.cell<0) return
        if (ui.mode.brush==='off' || fingers.size!==1 || ui.sheet.active || ui.panel.active || ui.mode.stop>=0 ||
            !document.hasFocus() || document.querySelector('dialog[open]')) {
            endStroke()
            return
        }
        const now=performance.now(),delay=commands.delay()
        ui.progress(stroke.progress(now,delay))
        const id=stroke.due(now,delay)
        if (id>=0) {
            commands.beginWork(false)
            ui.progress(0)
            commands.stroke(id,stroke.watered)
        }
    }
    cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,work)
    const events = new AbortController(), signal = events.signal
    const fingers = new Map<number, Touch>()
    const clearHover = () => { highlight(-1);ui.hover(-1) }
    function cancel() {
        endStroke()
        fingers.clear()
        clearHover()
    }
    function help(open: boolean) {
        cancel()
        ui.panel.active = open
    }
    function rotate(deg: number) {
        clearHover()
        orbit.turn(deg, 0)
    }
    function zoom(by: number) {
        clearHover()
        orbit.magnify(by)
    }
    ui.bind('Tools/Edit', commands.edit)
    ui.bind('Tools/Use', commands.use)
    ui.bind('Tools/Undo', commands.undo)
    ui.bind('Navigation/TurnLeft', () => rotate(-45))
    ui.bind('Navigation/TurnRight', () => rotate(45))
    ui.bind('Navigation/Home', () => { cancel(); orbit.reset() })
    ui.bind('Zoom/Plus', () => zoom(1.17))
    ui.bind('Zoom/Minus', () => zoom(1/1.17))
    ui.bind('Help', () => help(true))
    ui.bind('HelpPanel/Backdrop', () => help(false))
    ui.bind('HelpPanel/Card/Close', () => help(false))

    function down(e: PointerEvent) {
        const p = screen(e)
        clearHover()
        if (ui.mode.stop>=0) {
            if (e.button===0 && !ui.blocks(p) && world.dock()?.hit(p,orbit.camera)) commands.hotkey('KeyV')
            return
        }
        if (ui.blocks(p) || fingers.size >= 2 || (e.button !== 0 && e.button !== 2)) return
        // 只捕获从世界开始的指针。交给 Cocos Button 的按下不会在田里生成抬起动作。
        canvas.setPointerCapture(e.pointerId)
        fingers.set(e.pointerId, { start:p, point:p, pan:e.button === 2 || e.shiftKey, moving:false })
        if (ui.mode.brush!=='off' && e.button===0 && !e.shiftKey && fingers.size===1) point(orbit.pick(p),true)
        if (fingers.size > 1) { endStroke();fingers.forEach(f => {f.moving=true;f.pan=true}) }
    }
    const distance = (a: cc.Point, b: cc.Point) => Math.hypot(a.x-b.x,a.y-b.y)
    function move(e: PointerEvent) {
        if (ui.mode.stop>=0) return
        const f = fingers.get(e.pointerId)
        const p = screen(e)
        if (f && !f.pan && ui.mode.brush!=='off' && fingers.size===1) {
            point(ui.blocks(p)?-1:orbit.pick(p),true)
            f.moving=true
            return
        }
        if (!f) {
            if (e.pointerType === 'mouse' && !e.buttons && !fingers.size)
                point(ui.blocks(p) ? -1 : orbit.pick(p))
            return
        }
        if (!f.moving && distance(p, f.start) < 6) return
        f.moving = true
        const dx = p.x-f.point.x, dy = p.y-f.point.y
        const other = [...fingers.values()].find(o => o !== f)
        if (other) {
            const before = distance(other.point,f.point), after = distance(other.point,p)
            if (Math.min(before,after) > 8) orbit.magnify(after / before)
            orbit.pan(dx/2, dy/2)
        } else if (f.pan) orbit.pan(dx,dy)
        else orbit.turn(-dx*.32,dy*.21)
        f.point = p
    }
    function up(e: PointerEvent) {
        const f = fingers.get(e.pointerId)
        if (!f) return
        endStroke()
        fingers.delete(e.pointerId)
        const p = screen(e)
        if (!f.moving && !f.pan && ui.mode.brush==='off' && distance(p,f.start) < 6 && !ui.blocks(p)) {
            const id = orbit.pick(p)
            if (id >= 0) commands.select(id)
            else ui.pin(-1)
        }
    }
    function key(e: KeyboardEvent) {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        if (fingers.size || e.code==='KeyT' || e.code==='Escape') cancel()
        if (e.code === 'Escape') {
            if (ui.sheet.active) ui.back()
            else if (ui.panel.active) help(false)
            else commands.hotkey(e.code)
            return
        }
        if (ui.panel.active || ui.sheet.active) return
        if (ui.mode.stop>=0) { if (!e.repeat) commands.hotkey(e.code);return }
        switch (e.code) {
            case 'ArrowLeft': commands.move(-1,0); break
            case 'ArrowRight': commands.move(1,0); break
            case 'ArrowUp': commands.move(0,-1); break
            case 'ArrowDown': commands.move(0,1); break
            case 'Space': if (!e.repeat) commands.edit(); break
            case 'KeyF': if (!e.repeat) commands.use(); break
            case 'KeyQ': rotate(-45); break
            case 'KeyE': rotate(45); break
            default:
                if (!e.repeat) commands.hotkey(e.code)
                return
        }
        e.preventDefault()
    }
    canvas.addEventListener('pointerdown', down, {signal})
    canvas.addEventListener('pointermove', move, {signal})
    canvas.addEventListener('pointerup', up, {signal})
    canvas.addEventListener('pointercancel', cancel, {signal})
    canvas.addEventListener('lostpointercapture', e => { if (fingers.has(e.pointerId)) cancel() }, {signal})
    canvas.addEventListener('pointerleave', clearHover, {signal})
    canvas.addEventListener('contextmenu', e => e.preventDefault(), {signal})
    canvas.addEventListener('wheel', e => {
        e.preventDefault()
        cancel()
        if (ui.mode.stop<0 && !ui.blocks(screen(e))) zoom(Math.exp(-Math.sign(e.deltaY)*.12))
    }, {passive:false,signal})
    // 画布获得焦点后，2.4.15 的键盘监听会阻止冒泡，在捕获阶段统一读取按键。
    window.addEventListener('keydown', key, {capture:true,signal})
    window.addEventListener('blur', cancel, {signal})
    document.addEventListener('visibilitychange', cancel, {signal})
    return () => { cancel(); events.abort();cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,work) }
}
