import { Game, Clock, type Result } from './game'
import { cellAt, side } from '../farm/field'
import { remaining } from '../farm/crops'
import { controls } from '../input/controls'
import { browserSlots } from '../save/slots'
import { hud } from '../ui/hud'
import { market } from '../ui/market'
import { storageMenu } from '../ui/storage'
import { landscape } from '../world/scene'

export function session(view:cc.Node) {
    const game=new Game(), clock=new Clock()
    const slots=browserSlots()
    const initial=slots.inspect()
    if (initial.state) game.load(initial.state)
    const world=landscape(view.parent!,game)
    const ui=hud(view,game,clock)
    let preview=false
    let lastWrite=game.data.tick
    let dirty=false
    let saveError=initial.error
    function save() {
        if (!dirty) return
        lastWrite=game.data.tick
        const error=slots.save(game.snapshot())
        if (error && error!==saveError) ui.note(error)
        saveError=error
        dirty=!!error
    }
    function redraw(terrain=false) {
        world.render(terrain,preview)
        ui.refresh(preview)
    }
    function finish(result:Result) {
        ui.close()
        if (result.ok) {
            preview=false
            dirty=true
            redraw(result.terrain)
            save()
        }
        ui.note(result.message)
    }
    const counter=market(game,ui,finish,()=>{
        preview=true
        ui.close()
        redraw()
        ui.note('点选左上角，四格蓝框可建造')
    })
    const storage=storageMenu(game,slots,ui,()=>{
        lastWrite=game.data.tick
        dirty=false
        preview=false
        saveError=undefined
        clock.reset()
        redraw(true)
    })
    const commands={
        select(id:number) {
            game.select(id)
            dirty=true
            redraw()
        },
        move(dx:number,dz:number) {
            this.select(cellAt(game.selected%side+dx,Math.floor(game.selected/side)+dz))
        },
        edit() {
            if (preview) { preview=false;redraw();return }
            if (game.plant) { counter.details();return }
            if (game.pondAt(game.selected)!==undefined) { finish(game.reclaim()); return }
            const result=game.till()
            if (!result.ok) { ui.note(result.message); return }
            dirty=true
            redraw(true)
            save()
            if (game.soil.has(game.selected)) world.burst.play(game.selected)
        },
        undo() {
            if (!preview && game.undo()) {
                dirty=true
                redraw(true)
                save()
            }
        },
        use() {
            if (preview) { finish(game.build()); return }
            if (game.plant && !remaining(game.plant)) { finish(game.harvest()); return }
            if (game.plant || game.pondAt(game.selected)!==undefined) { counter.details();return }
            if (!game.seed) { counter.bag();return }
            finish(game.sow())
        },
        hotkey(code:string) {
            if (code==='KeyB') counter.bag()
            if (code==='KeyS') counter.shop()
            if (code==='KeyP') speed()
            if (code==='Escape') { preview=false;redraw() }
            if (/^Digit[1-4]$/.test(code)) {
                const id=game.data.bag.quick[Number(code.slice(-1))-1]
                if (id) counter.stack(id)
            }
        }
    }
    function speed() {
        if (clock.pause) { clock.pause=false;clock.speed=1 }
        else if (clock.speed===1) clock.speed=3
        else clock.pause=true
        ui.refresh(preview)
        ui.note(clock.pause?'时间暂停，点钱袋继续':'时间流速 × '+clock.speed)
    }
    function tick(dt:number) {
        if (ui.suspended || document.hidden || !document.hasFocus()) return
        const steps=clock.consume(dt)
        if (!steps) return
        const before=game.data.tick
        const changes=game.advance(steps)
        dirty=true
        if (changes) redraw()
        else if (Math.floor(game.data.tick/10)!==Math.floor(before/10)) ui.refresh(preview)
        if (game.data.tick-lastWrite>=50 || changes) save()
    }
    function hide() {
        if (document.hidden) save()
    }
    ui.bind('Pockets/Bag',counter.bag)
    ui.bind('Pockets/Shop',()=>counter.shop())
    ui.bind('Pockets/Save',()=>{ save();storage(saveError) })
    ui.bind('Wallet',speed)
    function start() {
        cc.Camera.main=world.ui
        const detach=controls(world,ui,commands)
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,tick)
        window.addEventListener('pagehide',save)
        document.addEventListener('visibilitychange',hide)
        if (initial.error) ui.note(initial.error+'，请查看存档')
        return ()=>{
            save()
            window.removeEventListener('pagehide',save)
            document.removeEventListener('visibilitychange',hide)
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
            detach()
            ui.dispose()
            world.release()
        }
    }
    return {game,world,ui,start}
}
