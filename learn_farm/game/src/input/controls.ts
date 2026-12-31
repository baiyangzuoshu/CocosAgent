import type { Landscape } from '../world/scene'
import type { Hud } from '../ui/hud'

interface Touch {
    start: cc.Point
    point: cc.Point
    pan: boolean
    moving: boolean
}
interface Commands {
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
    const events = new AbortController(), signal = events.signal
    const fingers = new Map<number, Touch>()
    const clearHover = () => highlight(-1)
    function cancel() {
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
        if (ui.blocks(p) || fingers.size >= 2 || (e.button !== 0 && e.button !== 2)) return
        // 只捕获从世界开始的指针。交给 Cocos Button 的按下不会在田里生成抬起动作。
        canvas.setPointerCapture(e.pointerId)
        fingers.set(e.pointerId, { start:p, point:p, pan:e.button === 2 || e.shiftKey, moving:false })
        if (fingers.size > 1) fingers.forEach(f => f.moving = true)
    }
    const distance = (a: cc.Point, b: cc.Point) => Math.hypot(a.x-b.x,a.y-b.y)
    function move(e: PointerEvent) {
        const f = fingers.get(e.pointerId)
        const p = screen(e)
        if (!f) {
            if (e.pointerType === 'mouse' && !e.buttons && !fingers.size)
                highlight(ui.blocks(p) ? -1 : orbit.pick(p))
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
        fingers.delete(e.pointerId)
        const p = screen(e)
        if (!f.moving && !f.pan && distance(p,f.start) < 6 && !ui.blocks(p)) {
            const id = orbit.pick(p)
            if (id >= 0) commands.select(id)
        }
    }
    function key(e: KeyboardEvent) {
        if (e.ctrlKey || e.metaKey || e.altKey) return
        if (e.code === 'Escape') {
            if (ui.sheet.active) ui.back()
            else if (ui.panel.active) help(false)
            else commands.hotkey(e.code)
            return
        }
        if (ui.panel.active || ui.sheet.active) return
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
    canvas.addEventListener('lostpointercapture', e => fingers.delete(e.pointerId), {signal})
    canvas.addEventListener('pointerleave', clearHover, {signal})
    canvas.addEventListener('contextmenu', e => e.preventDefault(), {signal})
    canvas.addEventListener('wheel', e => {
        e.preventDefault()
        if (!ui.blocks(screen(e))) zoom(Math.exp(-Math.sign(e.deltaY)*.12))
    }, {passive:false,signal})
    // 画布获得焦点后，2.4.15 的键盘监听会阻止冒泡，在捕获阶段统一读取按键。
    window.addEventListener('keydown', key, {capture:true,signal})
    window.addEventListener('blur', cancel, {signal})
    document.addEventListener('visibilitychange', cancel, {signal})
    return () => { fingers.clear(); events.abort() }
}
