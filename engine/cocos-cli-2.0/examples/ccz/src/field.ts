import type { Unit, Pos, Row } from './army'
import { alive, distance, clamp, hostile } from './army'
import { sides, weatherNames, stateNames, range } from './battle'
import type { Action, Move, Playback } from './battle'
import { banner, cream, gold, jade, sideInk, ink } from './layout'
import type { Game } from './main'

export function portraitFrame(skin:number,dir:number,pose=1,weak=false) {
    const group='Unit'+skin
    const index=dir===2?0:dir===3?1:2
    if (pose===8 || pose===9 || pose===7) return group+'ATK-'+(index*4+(pose===7?1:3))
    if (pose===4 || pose===5) return group+'SPC-'+(pose===5?4:1)
    return group+'MOV-'+(weak || pose===6 ? 10 : index+7)
}

export class FieldView {
    constructor(readonly app:Game) {}
    get g() { return this.app.g }
    get ui() { return this.app.ui }
    world!: cc.Node
    tile=64
    full=false
    grid=false
    selected?: Unit
    destination?: Move
    moves: Move[]=[]
    spell?: number
    item?: number
    hovering?: Pos
    hint=''
    camera?: Pos
    auto=false
    quick=false
    speed=1
    locked=false
    private replay?:Unit[]
    position(p:Pos) {
        return {x:(p.x+.5-this.g.map.w/2)*this.tile,y:(this.g.map.h/2-p.y-.5)*this.tile}
    }
    reset() {
        this.selected=this.destination=this.spell=this.item=this.hovering=undefined
        this.hint=''
        this.moves=[]
    }
    ready() {
        const u=this.selected
        return !!u && !u.done && !u.states[15] && u.owner===0 && this.g.f.side===0
    }
    choose(u:Unit) {
        this.reset()
        this.selected=u
        this.hovering=u
        this.moves=this.g.moves(u)
        this.app.draw()
    }
    validTarget(t:Unit) {
        const g=this.g,u=this.selected!
        const from=this.destination||u
        if (this.spell!==undefined) return g.validSpell(u,from,t,g.db.MagicData[this.spell])
        if (this.item!==undefined) return !hostile(u,t) && (u===t || range(1,from,t))
        return g.attackable(u,from,t)
    }
    tap(p:Pos) {
        const g=this.g,t=g.at(p),u=this.selected
        if (this.locked || this.auto || g.s.phase!=='battle' || g.f.side!==0 || !g.inside(p)) return
        if (u && this.ready()) {
            if (t && this.validTarget(t)) {
                this.confirm(t,this.destination||this.moves[0])
                return
            }
            if (this.spell!==undefined || this.item!==undefined) {
                this.hint='这里无法使用，请选择高亮部队'
                this.app.draw()
                return
            }
            const m=this.moves.find(q=>!distance(p,q))
            if (m) {
                this.destination=m
                this.hovering=p
                this.hint=''
                this.app.draw()
                return
            }
            if (t && hostile(u,t)) {
                const dest=this.moves.find(o=>g.attackable(u,o,t))
                if (!this.destination && dest) { this.confirm(t,dest); return }
            }
        }
        if (t) this.choose(t)
        else { this.reset(); this.hovering=p; this.app.draw() }
    }
    confirm(t:Unit,dest:Move) {
        const {g,ui}=this,u=this.selected!,m=g.db.MagicData[this.spell??-1]
        const item=g.item(0,this.item??-1)
        const n=ui.modal(m?.Name || item?.Name || '攻击确认',()=>this.app.draw(),632,330)
        for (const [v,x] of [[u,-205],[t,205]] as const) {
            ui.image(g.face(v.id),x,16,90,113,n)
            ui.text('Name',g.name(v.id),x,-60,20,sideInk[v.owner],n)
            ui.text('HP',v.hp+' / '+g.hp(v),x,-91,18,cream,n)
        }
        const preview=m ? '消耗  '+g.mpCost(u,m)+' MP\n影响  '+g.spellTargets(u,t,m,dest).length+' 支部队' : item?'持有  '+g.stock(0,this.item!):
            '预计伤害  '+g.damage(u,t,dest)+'\n命中  '+g.accuracy(u,t)+'%\n'+
            (range(g.attackRange(t),t,dest) && !g.effect(u,25) && !t.states[15] ? '可能受到反击' : '对方无法反击')
        ui.text('Forecast',preview,0,1,20,gold,n)
        ui.button('Confirm',m?'施策':item?'使用':'攻击',0,-111,164,55,()=>this.perform({unit:u,move:dest,target:t,spell:this.spell,item:this.item}),n,1,23)
    }
    options(magic:boolean,page=0) {
        const g=this.g,ui=this.ui,u=this.selected!
        const entries:Row[]=magic ? g.availableSpells(u,this.destination||u) : Object.values(g.db.ItemData[0]).filter(q=>g.stock(0,q.Num)>0)
        const n=ui.modal(magic?'策略　'+u.mp+' / '+g.mp(u)+' MP':'使用道具',()=>this.app.draw(),845,520)
        if (!entries.length) ui.text('Empty',magic?'尚未习得策略':'没有可用道具',0,-10,24,cream,n)
        entries.slice(page*4,page*4+4).forEach((m,i)=>{
            const y=143-i*91
            const usable=(!magic || g.canCast(u,m))
            ui.image('Item'+m.NumIcon,-353,y,53,53,n)
            const label=magic?g.mpCost(u,m)+' MP　'+g.castLimit(u,m):'持有 '+g.stock(0,m.Num)
            ui.text('Name',m.Name+'　'+label,-308,y+23,19,gold,n,0,'left')
            ui.text('Desc',m.Dspt,-29,y-16,16,cream,n,556,'left')
            ui.button('Select'+m.Num,'选择',328,y,120,50,()=>{
                if (magic && m.Target===2) {
                    this.spell=m.Num
                    this.confirm(u,this.destination||this.moves[0])
                    return
                }
                if (magic) this.spell=m.Num
                else this.item=m.Num
                this.hint=m.Name+'　选择目标'
                this.app.draw()
            },n,usable?2:3)
        })
        if (page) ui.button('Prev','上一页',-135,-216,150,45,()=>this.options(magic,page-1),n)
        if (entries.length>page*4+4) ui.button('Next','下一页',135,-216,150,45,()=>this.options(magic,page+1),n)
    }
    condition(close:()=>void) {
        const {g,ui}=this, f=g.f
        ui.dismiss()
        ui.bind(ui.box('Dim',0,0,1050,760,'#0d0b08',155,ui.overlay),close,false)
        const bg=ui.image('WinConditionBg',0,0,758,516,ui.overlay)
        ui.bind(bg,close,false)
        ui.text('Win',f.win,94,111,21,ink,bg,435,'left')
        ui.text('Lose',f.lose,94,-90,21,ink,bg,435,'left')
        ui.text('Round','第 '+f.round+' / '+f.max+' 回合　　轻触继续',0,-204,18,'#79512e',bg)
    }
    overview(side=0,page=0) {
        const {ui,g}=this
        const window=ui.modal(g.f.name+'　战况',()=>this.app.draw(),915,587)
        const {w,h}=g.map
        const t=Math.min(454/w,452/h)
        const chart=ui.image('SmlMap'+g.f.map,-201,-27,w*t,h*t,window,'Map')
        const jump=(p:Pos)=>{
            this.camera=undefined
            this.full=false
            g.focus(p)
            this.app.draw()
        }
        const touchChart=chart as any
        touchChart.on('touchend',(e:cc.TouchEvent)=>{
            const point=ui.point(chart,e)
            jump({x:clamp(Math.floor(w/2+point.x/t),0,w-1),y:clamp(Math.floor(h/2-point.y/t),0,h-1)})
        })
        for (const u of g.living) {
            const x=t*(u.x+.5-w/2),y=t*(h/2-u.y-.5)
            const sz=Math.max(6,t*.68)
            ui.box('Edge',x,y,sz+3,sz+3,g.f.targets.includes(u.id)?gold:'#1d130c',255,chart)
            ui.box('Point'+u.id,x,y,sz,sz,banner[u.owner],255,chart)
        }
        sides.forEach((name,i)=>{
            const count=g.living.filter(u=>u.owner===i).length
            ui.button('Side'+i,name+' '+count,113+i*126,188,116,47,()=>this.overview(i),window,i===side?2:0,18)
        })
        const army=g.living.filter(u=>u.owner===side)
        army.slice(6*page,6*page+6).forEach((u,i)=>{
            const row=ui.panel(239,125-i*58,371,53,window,'#36271b','#77512e','Find'+u.id)
            ui.image(g.face(u.id),-154,0,35,45,row)
            ui.text('Name',g.name(u.id),-122,0,18,sideInk[u.owner],row,0,'left')
            ui.text('Level','Lv.'+u.lv,5,0,17,gold,row)
            ui.text('Health',u.hp+'/'+g.hp(u),114,0,17,cream,row)
            ui.bind(row,()=>jump(u))
        })
        if (page) ui.button('Prev','上一页',113,-234,116,45,()=>this.overview(side,page-1),window)
        if (army.length>page*6+6) ui.button('Next','下一页',365,-234,116,45,()=>this.overview(side,page+1),window)
        ui.text('Tip','点选小地图或将领，返回战场定位',-201,-269,16,cream,window)
    }
    constrain(x:number,y:number) {
        const dx=Math.max(0,(this.world.width-960)/2),dy=Math.max(0,(this.world.height-492)/2)
        this.world.setPosition(clamp(x,-dx,dx),clamp(y-14,-dy,dy)+14)
    }
    private drag() {
        const ui=this.ui,world=this.world
        const touch=ui.node('Surface',0,14,960,492)
        let start:Pos,base:Pos,moved=false
        const bind=(type:string,fn:(e:cc.TouchEvent)=>void)=>(touch as any).on(type,fn)
        bind('touchstart',e=>{
            start=ui.point(ui.root,e)
            base={x:world.x,y:world.y}
            moved=false
        })
        bind('touchmove',e=>{
            if (!start || this.locked) return
            const p=ui.point(ui.root,e)
            if (distance(start,p)>8) moved=true
            if (moved) {
                this.constrain(base.x+p.x-start.x,base.y+p.y-start.y)
                this.camera={x:world.x,y:world.y}
            }
        })
        bind('touchend',e=>{
            if (moved || !start || this.locked || !cc.isValid(world,true)) return
            const p=ui.point(world,e)
            this.tap({x:Math.floor((p.x+world.width/2)/this.tile),y:Math.floor((world.height/2-p.y)/this.tile)})
        })
    }
    drawMap() {
        const {g,ui}=this, f=g.f, map=g.map
        const t=this.tile=this.full ? Math.min(960/map.w,494/map.h) : 64
        const world=this.world=ui.node('World',0,14,t*map.w,t*map.h)
        ui.image('Map'+f.map,0,0,world.width,world.height,world,'Terrain')
        const focus=this.position(f.focus)
        if (this.camera) this.constrain(this.camera.x,this.camera.y)
        else this.constrain(-focus.x,14-focus.y)
        if (this.grid && !this.full) {
            for (let i=1;i<map.w;i++) ui.box('Column',i*t-world.width/2,0,1,world.height,'#19150d',96,world)
            for (let i=1;i<map.h;i++) ui.box('Row',0,i*t-world.height/2,world.width,1,'#19150d',96,world)
        }
        for (const o of Object.values(f.objects)) {
            const p=this.position({x:o.CoordX,y:o.CoordY})
            if (o.ObjectType===3) {
                const key='Gate'+o.GateIndex
                const a=ui.art[key]
                if (a) ui.image(key,p.x,p.y,t*a[7]/96,t*a[8]/96,world)
            } else if (o.TileType!==13) {
                const keys=[[22,23,24,25],[26,27],[65,66]][o.ObjectType].map(v=>'Mark'+v)
                const frames=keys.map(k=>ui.image(k,p.x,p.y,t,t,world))
                const show=(i:number)=>frames.forEach((n,j)=>n.active=j===i)
                const seq=cc.tween(world)
                for (let i=0;i<frames.length;i++) seq.call(()=>show(i)).to(.50,{})
                show(0)
                seq.union().repeatForever().start()
            }
        }
        if (g.s.phase==='battle') {
            for (const area of f.zones) {
                if (area.DstX<0) continue
                const p=this.position({x:(area.DstX+area.OriginX)/2,y:(area.DstY+area.OriginY)/2})
                ui.box('Zone',p.x,p.y,t*(1+area.DstX-area.OriginX),t*(1+area.DstY-area.OriginY),'#ffd051',90,world)
            }
            if (this.selected && !this.destination && this.spell===undefined && this.item===undefined) {
                for (const m of this.moves) {
                    const p=this.position(m)
                    ui.box('Go'+m.x+'_'+m.y,p.x,p.y,t-2,t-2,this.selected.owner===2?'#fa6b48':'#44aaff',108,world)
                }
            }
        }
        for (const u of (this.replay||g.living).sort((a,b)=>a.y-b.y)) {
            const chosen=this.selected===u
            const p=this.position(chosen && this.destination ? this.destination : u)
            const team=u.owner
            const tint=chosen ? '#ffdf54' : banner[team]
            if (this.ready() && this.validTarget(u)) ui.box('Target',p.x,p.y,t-1,t-1,hostile(this.selected!,u)?'#ff3119':'#61f2a0',136,world)
            if (chosen) ui.box('Cursor',p.x,p.y,t-1,t-1,tint,110,world)
            const n=ui.node('Unit'+u.id,p.x,p.y,t,t,world)
            const skin=g.skin(u)
            const key=portraitFrame(skin,u.dir,u.pose,g.hpRatio(u)<.25)
            const sprite=ui.image(key,0,t*.075,t*1.34,t*1.34,n,'Body')
            if (u.dir===0) sprite.scaleX=-1
            if (u.done && u.owner===f.side) sprite.opacity=147
            ui.bar(n,0,-t*.4,t*.88,Math.max(3,t*.106),g.hpRatio(u),tint)
            if (f.targets.includes(u.id)) ui.text('Goal','◆',t*.36,t*.4,Math.max(10,t*.27),gold,n)
            if (!this.full) {
                const icon=[15,14,16,17].find(i=>u.states[i])
                if (icon) ui.image('Seff'+icon,-t*.32,t*.32,26,26,n,'Ailment')
            }
        }
        if (g.s.phase==='battle') this.drag()
    }

    hud() {
        const {g,ui,app}=this, f=g.f
        ui.box('Upper',0,290,996,61,'#201813',255)
        ui.box('Line',0,260,960,2,'#977140')
        ui.box('Lower',0,-275,996,92,'#211913')
        ui.box('Line',0,-229,960,2,'#ae8550')
        ui.image(['Sunny','Cloudy','Rain','Storm','Snow'][f.weather],-453,290,40,40)
        ui.text('Battle',f.name,-423,301,20,gold,ui.root,0,'left',true)
        ui.text('Turn','第 '+f.round+' / '+f.max+' 回合　'+sides[f.side]+'　'+weatherNames[f.weather],-423,275,16,sideInk[f.side],ui.root,0,'left')
        const draw=()=>app.draw()
        const halt=()=>{this.auto=false;ui.cancel()}
        ui.bind(ui.image('UI_HelpButton',-237,290,51,51,ui.root,'MapCheck'),()=>{if(!this.locked){halt();this.overview()}})
        ui.button('Goals','军令',-159,290,85,44,()=>{if(!this.locked){halt();this.condition(draw)}})
        ui.button('Zoom',this.full?'近景':'全景',-63,290,86,44,()=>{if(!this.locked){this.full=!this.full; this.camera=undefined;draw()}})
        ui.button('Grid',this.grid?'藏格':'网格',31,290,84,44,()=>{if(!this.locked){this.grid=!this.grid;draw()}})
        ui.button('Speed',this.speed+' 倍',124,290,84,44,()=>{
            this.speed=this.speed===4?1:this.speed*2
            if (!this.locked) draw()
        })
        ui.button('Auto',this.auto?'停止托管':'自动战斗',247,290,142,44,()=>{
            this.auto=!this.auto
            this.reset()
            this.quick=this.auto
            if (!this.locked) draw()
        },ui.root,this.auto?1:2)
        ui.button('Menu','系统',396,290,130,44,()=>{if(!this.locked){halt();app.menu()}})
        if (this.selected && !this.locked) {
            const u=this.selected,p=this.destination||u
            ui.bind(ui.image(g.face(u.id),-433,-275,60,75,ui.root,'Profile'),()=>app.council.details(u,draw))
            ui.text('Officer',g.name(u.id)+'　Lv.'+u.lv,-390,-252,20,gold,ui.root,0,'left',true)
            ui.text('HP','体 '+u.hp+'/'+g.hp(u)+'　策 '+u.mp+'/'+g.mp(u),-390,-280,16,cream,ui.root,0,'left')
            const terrain=g.db.ConstantDictionary.TileType[g.tile(p)]
            const states=u.states.map((v,i)=>v?stateNames[i]:'').filter(Boolean).join(' ')
            ui.text('Terrain',terrain+' '+g.buff(u,p)+'%　'+(states||g.team(u).Name),-390,-303,15,jade,ui.root,0,'left')
            if (this.ready()) {
                const hint=this.hint || (this.destination ? '选择红色目标攻击，或使用下方指令' : '点击蓝格移动，点击敌军可自动选择攻击位置')
                ui.text('Hint',hint,113,-249,17,cream)
                const can=this.spell===undefined && this.item===undefined
                if (can) {
                    ui.button('Magic','策略',-99,-289,119,46,()=>this.options(true),ui.root,4)
                    ui.button('Item','道具',37,-289,119,46,()=>this.options(false),ui.root,2)
                    ui.button('Wait','待命',173,-289,119,46,()=>this.perform({unit:u,move:p as Move}),ui.root,1)
                }
            } else ui.text('Inspect',u.done?'本回合已行动':'点击头像查看能力、装备与列传',52,-274,20,cream)
            ui.button('Cancel','取消',382,-289,150,46,()=>{
                if (this.item!==undefined || this.spell!==undefined) {this.item=this.spell=undefined;this.hint=''}
                else if (this.destination) this.destination=undefined
                else this.reset()
                draw()
            })
        } else {
            const p=this.hovering
            const waiting=this.auto || f.side!==0 || this.locked || !g.ready.length
            const message=waiting ? sides[f.side]+'行动中' : p ? g.db.ConstantDictionary.TileType[g.tile(p)]+'　('+p.x+', '+p.y+')' : '点选蓝色我军部队，拖动查看战场'
            ui.text('Hint',message,-456,-256,21,cream,ui.root,0,'left')
            ui.text('Progress','我军 '+g.living.filter(u=>!u.owner).length+'　 友军 '+g.living.filter(u=>u.owner===1).length+'　 敌军 '+g.living.filter(u=>u.owner===2).length+'　　　'+(this.hint || '可行动 '+g.ready.length),-456,-293,18,sideInk[f.side],ui.root,0,'left')
            if (!waiting) {
                ui.button('NextUnit','未行动',193,-275,138,56,()=>{this.camera=undefined; g.focus(g.ready[0]);this.choose(g.ready[0])})
                ui.button('EndTurn','结束回合',372,-275,178,56,()=>{
                    const n=ui.modal('结束本回合？',draw,490,230)
                    ui.text('Left','还有 '+g.ready.length+' 支部队未行动',0,7,21,cream,n)
                    ui.button('Confirm','结束回合',0,-60,181,54,()=>{g.nextSide(false);this.camera=undefined;draw()},n,1)
                },ui.root,1)
            }
        }
    }
    play() {
        const {g,ui}=this
        const units=g.ready
        if (!units.length) {
            ui.later((this.quick?65:350)/this.speed,()=>{
                this.reset()
                this.camera=undefined
                g.nextSide(this.quick || this.auto)
                this.app.draw()
            })
        } else if (this.auto || g.f.side!==0) {
            ui.later((this.quick?22:230)/this.speed,()=>{
                if (this.auto && this.speed===4) {
                    // In fast-forward mode, check triggers after every action,
                    // stopping immediately on a choice, side change or result.
                    for (let n=0;n<4 && g.s.phase==='battle';n++) {
                        const next=g.ready[0]
                        if (!next || !g.act(g.bot(next))) break
                        g.check(true)
                    }
                    this.camera=undefined
                    this.app.draw()
                } else this.perform(g.bot(units[0]))
            })
        } else this.quick=false
    }
    private perform(action: Action) {
        const {g,ui}=this,u=action.unit
        if (this.locked) return
        const prev={x:u.x,y:u.y}
        const before=!this.quick && action.target ? g.living : undefined
        const anim=g.act(action)
        if (!anim) {
            this.hint='目标不适用，请重新选择'
            this.app.draw()
            return
        }
        this.locked=true
        this.replay=before
        this.reset()
        this.camera=undefined
        const finish=()=>{
            this.locked=false
            this.replay=undefined
            g.check(this.quick||this.auto)
            this.app.draw()
        }
        if (this.quick && !action.target) {finish();return}
        this.app.draw()
        const delay=(this.quick ? 0.12 : 1)/this.speed
        const path=anim.path
        const node=this.world.getChildByName('Unit'+u.id)
        const step=0.085*delay
        if (node && path.length) {
            node.setPosition(this.position(prev))
            const tween=cc.tween(node)
            let last=prev
            for (const p of path) {
                const dir=p.x!==last.x?(p.x>last.x?0:1):(p.y>last.y?2:3)
                tween.call(()=>this.pose(node,u,'MOV-'+([5,5,1,3][dir]+(p.x+p.y)%2),dir))
                tween.to(step,this.position(p))
                last=p
            }
            tween.start()
        }
        ui.later(path.length*step*1000+10,()=>{
            if (action.target) this.effect(anim,u,delay)
            const magic=g.db.MagicData[anim.spell??-1]
            const duration=!this.quick && magic?.NumAnimCall>=0 ? 1290 : !this.quick && anim.counter!==undefined ? 970 : 535
            ui.later(action.target?duration*delay:18,finish)
        })
    }
    private pose(n:cc.Node,u:Unit,frame:string,dir:number) {
        const old=n.getChildByName('Body')
        if (old) this.ui.clear(old)
        const t=this.tile
        const spr=this.ui.image('Unit'+this.g.skin(u)+frame,0,.075*t,t*1.34,t*1.34,n,'Body')
        if (!dir) spr.scaleX=-1
    }
    effect(anim:Playback,u:Unit,delay:number) {
        const {g,ui}=this
        const node=this.world.getChildByName('Unit'+u.id)
        const spell=g.db.MagicData[anim.spell??-1]
        if (node) {
            const first=[9,9,1,5][u.dir]
            this.pose(node,u,'ATK-'+first,u.dir)
            cc.tween(node).to(.12*delay,{scale:1.08}).call(()=>this.pose(node,u,'ATK-'+(first+2),u.dir))
                .to(.2*delay,{scale:1}).start()
        }
        if (!this.quick) {
            const audio=spell?.NumAnimCall>=0 ? g.db.MagicMusic.Mcall[spell.NumAnimCall] : g.db.MagicMusic.Meff[spell?.NumAnimMeff]
            ui.sound.play(spell?'Se_m_'+(audio??0)+'.wav':'Se35.wav')
        }
        if (spell && anim.target) {
            const p=this.position(anim.target)
            this.magic(spell,p,delay)
        }
        if (anim.counter!==undefined && !this.quick) {
            const v=g.unit(anim.counter), n=this.world.getChildByName('Unit'+anim.counter)
            if (v && n) {
                const k=[9,9,1,5][v.dir]
                cc.tween(n).to(.44*delay,{}).call(()=>this.pose(n,v,'ATK-'+k,v.dir))
                    .to(.11*delay,{scale:1.09}).call(()=>{
                        this.pose(n,v,'ATK-'+(k+2),v.dir)
                        ui.sound.play('Se35.wav')
                    }).to(.17*delay,{scale:1}).start()
            }
        }
        const stack=new Map<Pos,number>()
        for (const e of anim.effects) {
            const p=this.position(e.at)
            const offset=stack.get(e.at)??0
            stack.set(e.at,offset+24)
            const label=ui.text('Damage',e.text,p.x,p.y+12+offset,23,e.heal?'#aeffcb':'#fff0bd',this.world,0,'center',true)
            const wait=!this.quick && e.at===u && anim.counter!==undefined ? .52 : .06
            label.opacity=0
            cc.tween(label).to(wait*delay,{}).call(()=>{label.opacity=255}).to(.38*delay,{y:p.y+53+offset}).start()
            if (this.quick || offset || !('id' in e.at)) continue
            const v=e.at as Unit, unit=this.world.getChildByName('Unit'+v.id)
            if (!unit || e.heal) continue
            cc.tween(unit).to(wait*delay,{}).call(()=>this.pose(unit,v,e.text==='格挡'?'SPC-3':'SPC-1',v.dir))
                .to(.084*delay,{x:p.x-7}).to(.084*delay,{x:p.x})
                .to(.25*delay,{opacity:v.hp?255:0}).start()
        }
    }
    magic(m:Row,p:Pos,delay:number) {
        const ui=this.ui, parent=this.world
        const prefix=m.NumAnimCall>=0?'Mcall'+m.NumAnimCall+'-':'Meff'+m.NumAnimMeff+'-'
        const size=m.NumAnimCall>=0?360:136
        const n=ui.node('MagicFX',p.x,p.y,size,size,parent)
        let prev:cc.Node|undefined
        const seq=cc.tween(n)
        for (let i=1;i<=36;i++) {
            if (!ui.art[prefix+i]) continue
            seq.call(()=>{
                if (prev) ui.clear(prev)
                prev=ui.image(prefix+i,0,0,size,size,n)
            }).to(.033*delay,{scale:1})
        }
        seq.call(()=>ui.clear(n)).start()
    }
}
