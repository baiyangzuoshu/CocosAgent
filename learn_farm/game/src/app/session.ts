import { Game, Clock, type Result, type Snapshot } from './game'
import { showcase } from './demo'
import { column,row,parcel,obstruction } from '../farm/plots'
import { remaining } from '../farm/crops'
import { controls } from '../input/controls'
import { browserSlots } from '../save/slots'
import { hud } from '../ui/hud'
import { market } from '../ui/market'
import { fieldbook,type Brush } from '../ui/fieldbook'
import { port } from '../ui/port'
import { storageMenu } from '../ui/storage'
import { landscape } from '../world/scene'
import { feedback } from '../world/feedback'

export function session(view:cc.Node) {
    const game=new Game(), clock=new Clock()
    const slots=browserSlots()
    const initial=slots.inspect()
    if (initial.state) game.load(initial.state)
    const world=landscape(view.parent!,game)
    const ui=hud(view,game,clock),mode=ui.mode
    const fx=feedback(world,ui)
    let preview=false,dirty=false
    let personal:Snapshot|undefined
    let lastWrite=game.data.tick
    let saveError=initial.error
    function save() {
        if (!dirty || mode.demo) return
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
            // 菜社报价还要在订单、设备或回售改变余额后失效。
            game.data.revision++
            redraw(result.terrain)
            save()
        }
        ui.note(result.message)
    }
    function pin() { ui.pin(game.selected);ui.close();ui.refresh(preview) }
    function brush(op:Brush) {
        mode.brush=op
        ui.close()
        preview=false
        redraw()
    }
    function travel(stop:number) {
        fx.clear()
        mode.stop=stop
        ui.pin(-1)
        world.travel(stop)
        brush('off')
    }
    function restart() {
        lastWrite=game.data.tick
        dirty=false
        clock.reset()
        clock.speed=1
        clock.pause=false
        world.orbit.reset()
        world.dock()?.reset()
        travel(-1)
        redraw(true)
    }
    function trial() {
        if (!mode.demo) personal=game.snapshot()
        mode.demo=true
        game.load(showcase())
        restart()
        ui.note('试玩农场 · 存档菜单可重置或离开')
    }
    const storage=storageMenu(game,slots,ui,()=>{saveError=undefined;restart()},trial)
    function saveMenu() {
        if (!mode.demo) {save();storage(saveError);return}
        ui.show({title:'独立试玩',subtitle:'试玩期间暂停写入个人档',system:true,rows:[
            {text:'重置试玩',detail:'恢复收成、货物和船期',act:trial},
            {text:'回到个人农场',detail:'离开前的状态',act:()=>{
                mode.demo=false
                game.load(personal!)
                personal=undefined
                restart()
            }}
        ]})
    }
    let projected=false
    function settings() {
        const names={audio:'动作音效',particles:'粒子和飞入背包',wind:'叶片摆动',shadow:'作物接触阴影'}
        ui.show({title:'画面与声音',subtitle:'偏好只对本次打开有效，不改变收成',rows:[
            ...Object.entries(names).map(([k,text])=>{
                const key=k as keyof typeof names
                return {text,detail:fx.prefs[key]?'开启':'关闭',act:()=>{
                    fx.prefs[key]=!fx.prefs[key]
                    fx.clear()
                    world.plants.style(fx.prefs.shadow,projected)
                    redraw()
                    settings()
                }}
            }),
            {text:'阴影对照',detail:projected?'固定斜投影':'接触阴影',act:()=>{
                projected=!projected
                fx.prefs.shadow=true
                world.plants.style(true,projected)
                redraw()
                settings()
            }}
        ]})
    }
    const counter=market(game,ui,finish,()=>{
        brush('off')
        preview=true
        redraw()
        ui.note('点选左上角，四格蓝框可建造')
    },()=>mode.stop<0,pin)
    const book=fieldbook(game,ui,finish,brush,pin,settings,(kind)=>{
        fx.play(game.selected,kind,1.18)
    })
    const dock=port(game,ui,finish,()=>counter.shop(),book.works)
    const next=(d:number)=>travel((mode.stop+d+3)%3)
    function speed() {
        if (clock.pause) { clock.pause=false;clock.speed=1 }
        else if (clock.speed===1) clock.speed=3
        else clock.pause=true
        ui.refresh(preview)
        ui.note(clock.pause?'时间暂停，点钱袋继续':'时间流速 × '+clock.speed)
    }
    function water() {
        const r=game.work('water')
        finish(r)
        if (r.ok) fx.play(game.selected,'water')
    }
    const commands={
        select(id:number) {
            if (mode.stop>=0 || id<0) return
            game.select(id)
            dirty=true
            redraw()
        },
        move(dx:number,dz:number) {
            this.select(parcel(column(game.selected)+dx,row(game.selected)+dz,game.data.land.extended))
        },
        delay:()=>game.data.land.fast?190:380,
        stroke(id:number) {
            if (mode.stop>=0 || preview || mode.brush==='off') return
            this.select(id)
            if (mode.brush==='water') water()
            else if (!game.bed && !obstruction(game,id)) this.edit()
        },
        edit() {
            if (mode.stop>=0) return
            if (preview) { preview=false;redraw();return }
            if (game.plant) { counter.details();return }
            if (game.pondAt(game.selected)!==undefined) { finish(game.reclaim());return }
            if (obstruction(game,game.selected)) {book.field();return}
            const result=game.till()
            if (!result.ok) {ui.note(result.message);return}
            dirty=true
            redraw(true)
            save()
            if (game.bed) fx.play(game.selected,'soil')
        },
        undo() {
            if (mode.stop<0 && !preview && game.undo()) {
                dirty=true
                redraw(true)
                save()
            }
        },
        use() {
            if (mode.stop>=0) return
            if (preview) {finish(game.build());return}
            const p=game.plant
            if (p && !game.alive) {finish(game.work('clear'));return}
            if (p && !remaining(p)) {
                const r=game.harvest()
                finish(r)
                if (r.ok) fx.play(game.selected,'crop',p.seed==='greensSeed'?.43:.94)
                return
            }
            if (p && !game.bed.water) {water();return}
            if (p || game.pondAt(game.selected)!==undefined) {counter.details();return}
            if (!game.seed) {counter.bag();return}
            finish(game.sow())
        },
        hotkey(code:string) {
            if (code==='KeyT') {travel(mode.stop<0?0:-1);return}
            if (code==='KeyB') counter.bag()
            if (code==='KeyS') counter.shop()
            if (code==='KeyP') speed()
            if (mode.stop>=0) {
                if (code==='ArrowLeft') next(-1)
                if (code==='ArrowRight') next(1)
                if (code==='Enter') dock.enter(mode.stop)
                if (code==='KeyV') dock.visitor()
                if (code==='Escape') travel(-1)
                return
            }
            if (code==='Escape') {ui.pin(-1);brush('off')}
            if (code==='KeyW') water()
            if (code==='KeyI') pin()
            if (/^Digit[1-4]$/.test(code)) {
                const id=game.data.bag.quick[Number(code.slice(-1))-1]
                if (id) counter.stack(id)
            }
        }
    }
    function tick(dt:number) {
        if (document.hidden || !document.hasFocus()) return
        fx.frame(dt)
        world.mill.update(clock.pause||ui.suspended?0:dt*clock.speed,mode.stop<0)
        if (mode.stop>=0) world.dock()?.frame(dt,game.data.tick,ui.sheet.active || ui.suspended || clock.pause,mode.stop)
        if (ui.suspended) return
        if (mode.stop<0) world.plants.frame(dt,fx.prefs.wind)
        // 失去连续帧（系统休眠、断点、长时间阻塞）时按暂停处理，避免画面冻结期间作物枯死。
        if (dt>1) return
        const steps=clock.consume(dt)
        if (!steps) return
        const before=game.data.tick
        const changes=game.advance(steps)
        dirty=true
        if (changes) redraw(true)
        else if (Math.floor(game.data.tick/10)!==Math.floor(before/10)) ui.refresh(preview)
        if (game.data.tick-lastWrite>=50 || changes) save()
    }
    function hide() { if (document.hidden) save() }
    ui.bind('Pockets/Bag',counter.bag)
    ui.bind('Pockets/Shop',()=>counter.shop())
    ui.bind('Pockets/Save',saveMenu)
    ui.bind('Wallet',speed)
    ui.bind('Actions/Field',()=>mode.stop>=0?dock.trade():mode.brush==='off'?book.field():brush('off'))
    ui.bind('Actions/Works',()=>mode.stop>=0?dock.ledger():book.works())
    ui.bind('Actions/Port',()=>travel(mode.stop<0?0:-1))
    ui.bind('WharfBar/West',()=>next(-1))
    ui.bind('WharfBar/East',()=>next(1))
    ui.bind('WharfBar/Enter',()=>dock.enter(mode.stop))
    ui.bind('WharfBar/Talk',dock.visitor)
    function start() {
        // 无焦点时不推进经营，只低频重绘。切回窗口仍按模拟步长结算。
        const gl=cc.game.canvas.getContext('webgl')
        const ext=gl?.getExtension('WEBGL_debug_renderer_info')
        const software=gl && ext && /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
        const frameRate=()=>cc.game.setFrameRate(document.hasFocus()?(software?15:30):6)
        window.addEventListener('focus',frameRate)
        window.addEventListener('blur',frameRate)
        frameRate()
        cc.Camera.main=world.ui
        const detach=controls(world,ui,commands)
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,tick)
        window.addEventListener('pagehide',save)
        document.addEventListener('visibilitychange',hide)
        if (initial.error) ui.note(initial.error+'，请查看存档')
        return ()=>{
            save()
            window.removeEventListener('focus',frameRate)
            window.removeEventListener('blur',frameRate)
            window.removeEventListener('pagehide',save)
            document.removeEventListener('visibilitychange',hide)
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
            detach()
            fx.dispose()
            ui.dispose()
            world.release()
        }
    }
    return {game,world,ui,start}
}
