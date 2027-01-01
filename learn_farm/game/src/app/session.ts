import { Game, Clock, type Result, type Snapshot } from './game'
import { showcase } from './demo'
import { column,row,parcel,obstruction,bushAt,toolTarget } from '../farm/plots'
import { items } from '../content/items'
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
import { observation } from './observation'

export function session(view:cc.Node) {
    const game=new Game(), clock=new Clock()
    const slots=browserSlots()
    const study=observation(game,()=>{
        const text=(path:string)=>ui.node(path).getComponent(cc.Label)!.string
        if (ui.sheet.active) return {view:text('Sheet/Desk/Heading'),hint:text('Sheet/Desk/Summary')}
        if (ui.panel.active) return {view:'帮助',hint:text('HelpPanel/Card/GuideText')}
        return {view:mode.stop>=0?'渡口':'农场',hint:ui.node('Hint').active?text('Hint/Step'):''}
    })
    const initial=study?{id:slots.id,state:undefined,error:undefined,missing:undefined}:slots.inspect()
    if (initial.state) game.load(initial.state)
    const world=landscape(view.parent!,game)
    const ui=hud(view,game,clock),mode=ui.mode
    const fx=feedback(world,ui)
    let preview=false,dirty=false
    let personal:Snapshot|undefined
    let lastWrite=game.data.tick
    let saveError=initial.error
    function save() {
        if (!dirty || mode.demo || study) return
        lastWrite=game.data.tick
        const error=slots.save(game.snapshot())
        if (error && error!==saveError) ui.note(error)
        saveError=error
        dirty=!!error
    }
    function redraw(terrain=false) {
        // 生长、缺水等变化会重建地表。指针未移动时也要沿用工具的整块占地。
        const target=ui.pointed>=0 && mode.stop<0 && !ui.sheet.active && !ui.panel.active
            ?toolTarget(game,ui.pointed,mode.brush):undefined
        world.render(terrain,preview,target)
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
        fx.working(false)
        mode.brush=op
        ui.hover(-1)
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
        if (study) {study.show();return}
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
    function settings() {
        const names={audio:'动作音效',particles:'粒子和飞入背包',wind:'叶片摆动',shadow:'作物接触阴影'}
        ui.show({title:'画面与声音',subtitle:'偏好只对本次打开有效，不改变收成',rows:[
            ...Object.entries(names).map(([k,text])=>{
                const key=k as keyof typeof names
                return {text,detail:fx.prefs[key]?'开启':'关闭',act:()=>{
                    fx.prefs[key]=!fx.prefs[key]
                    fx.clear()
                    world.style.shadow=fx.prefs.shadow
                    redraw(key==='shadow')
                    settings()
                }}
            }),
            {text:'阴影对照',detail:world.style.projected?'固定斜投影':'接触阴影',act:()=>{
                world.style.projected=!world.style.projected
                fx.prefs.shadow=true
                world.style.shadow=true
                redraw(true)
                settings()
            }},
            {text:'叶面光照',detail:world.style.smooth?'平滑法线':'分面着色',act:()=>{
                world.style.smooth=!world.style.smooth
                redraw(true)
                settings()
            }},
            {text:'视野剔除',detail:world.culling?'开启':'关闭',act:()=>{world.toggleCulling();settings()}}
        ]})
    }
    const counter=market(game,ui,finish,()=>{
        brush('off')
        preview=true
        redraw()
        ui.note('点选左上角，四格蓝框可建造')
    },()=>mode.stop<0,pin)
    const book=fieldbook(game,ui,finish,brush,()=>pin(),settings,(kind,product,count)=>{
        fx.play(bushAt(game,game.selected)?.cell??game.selected,kind,product==='berry'?.78:1.36,product,count)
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
    function water(watered?:Set<number>) {
        const r=game.work('water',game.selected,watered)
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
        target:(id:number)=>toolTarget(game,id,mode.brush),
        beginWork:(active:boolean)=>fx.working(active,mode.brush==='till' && game.data.land.fast),
        delay:()=>mode.brush==='till' && game.data.land.fast?190:380,
        stroke(id:number,watered:Set<number>) {
            if (mode.stop>=0 || preview || mode.brush==='off') return
            this.select(id)
            if (mode.brush==='water') water(watered)
            else if (mode.brush==='harvest') {
                if (game.plant && game.alive && !remaining(game.plant) || game.data.land.trees[id] || bushAt(game,id)) this.use()
            }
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
            const bush=bushAt(game,game.selected),tree=game.data.land.trees[game.selected]
            if (bush || tree) {
                const n=tree?.fruit??1
                const result=game.work(bush?'berry':'pick')
                finish(result)
                if (result.ok) fx.play(bush?.cell??game.selected,'crop',tree?1.36:.78,tree?'pear':'berry',n)
                return
            }
            const p=game.plant
            if (p && !game.alive) {finish(game.work('clear'));return}
            if (p && !remaining(p)) {
                const r=game.harvest()
                finish(r)
                if (r.ok) fx.play(game.selected,'crop',p.seed==='greensSeed'?.43:.94,items[p.seed].crop!.product,game.data.bonusUntil>game.data.tick?2:1)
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
            if (code==='KeyI') {
                const hovered=ui.pointed
                ui.pin(hovered>=0 && ui.node('Inspector').active && ui.pinned<0?hovered:game.selected)
                ui.refresh(preview)
            }
            if (/^Digit[1-4]$/.test(code)) {
                const id=game.data.bag.quick[Number(code.slice(-1))-1]
                if (id) counter.stack(id)
            }
        }
    }
    function tick(dt:number) {
        if (document.hidden || !document.hasFocus() || study?.editing) return
        fx.frame(dt)
        world.mill.update(clock.pause||ui.suspended?0:dt*clock.speed,mode.stop<0)
        if (mode.stop>=0) world.dock()?.frame(dt,game.data.tick,ui.sheet.active || ui.suspended || clock.pause,mode.stop,
            ui.talking)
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
        else if (ui.node('Inspector').active || Math.floor(game.data.tick/10)!==Math.floor(before/10)) ui.refresh(preview)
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
        study?.start()
        const detach=controls(world,ui,commands)
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,tick)
        window.addEventListener('pagehide',save)
        document.addEventListener('visibilitychange',hide)
        if (initial.error) ui.note((initial.missing?'缺 '+initial.missing.length+' 项内容':initial.error)+'，请查看存档')
        return ()=>{
            save()
            window.removeEventListener('focus',frameRate)
            window.removeEventListener('blur',frameRate)
            window.removeEventListener('pagehide',save)
            document.removeEventListener('visibilitychange',hide)
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
            detach()
            study?.dispose()
            fx.dispose()
            ui.dispose()
            world.release()
        }
    }
    return {game,world,ui,start}
}
