import { gameStorage, gameContext } from '@cocos/runtime/web'
import { clock, clamp, center, newVillage, Village } from './model'
import type { Point, Data, Player, Structure, Mission, Money } from './model'
import { Screen } from './layout'
import type { Hit } from './layout'
import { World } from './world'
import type { Placement } from './world'
import { Battle, rate, timeLimit, mission, defendVillage } from './battle'
import { drawHUD } from './hud'
import { Online, servedBySkynet } from './online'

export type Page='home'|'shop'|'info'|'upgrade'|'train'|'research'|'attack'|'map'|'settings'|'mail'|'profiles'|
    'guide'|'battle'|'result'|'achieve'|'cancel'|'ranking'|'finish'|'rename'|'shield'|'hurry'|'army'|'social'|'unit'|'tutorial'
const slotKey='looters.web.v1.slot'
const saveKey=(id:number)=>'looters.web.v1.village.'+id
export class Game {
    s:Screen;world:World;v:Village
    slot=0
    net?:Online
    defense=false
    page:Page='home'
    selected=0
    line=0
    inspection=1
    inspectFrom:'army'|'research'='army'
    section=0;index=0;stage=0;pickUnit=0
    plan?:Placement
    battle?:Battle
    result?:Mission
    field?:Battle
    replay=false;paused=false;speed=1
    changed=true
    toast='';until=0
    effects:{x:number,y:number,t:number,name:string}[]=[]
    readOnly=false
    private pointer?:{pos:Point,last:Point,hit?:Hit,building:number,moved:boolean,hold:number}
    private touches=new Map<number,Point>()
    private pinch=0
    private frame=0
    private elapsed=0
    private previous=performance.now()
    private touched=false
    private track=''
    private audio?:HTMLAudioElement
    private fx=new Set<HTMLAudioElement>()
    private lastFx:Record<string,number>={}
    private tickStamp=0
    constructor(public root:cc.Node,public d:Data,frames:Map<string,cc.SpriteFrame>,private sounds:Map<string,cc.AudioClip>){
        this.s=new Screen(root,frames)
        this.world=new World(this.s,d)
        this.v=new Village(d,newVillage(d,0))
        if(servedBySkynet()){
            this.world.home(this.v)
            this.net=new Online(this)
        }else this.localMode()
    }
    localMode(){
        this.net=undefined
        this.tickStamp=0
        try{this.slot=clamp(parseInt(gameStorage().getItem(slotKey)||'0')||0,0,8)}catch{this.readOnly=true}
        this.v=this.load(this.slot)
        this.resume()
        this.save()
    }
    get p(){return this.v.p}
    get active(){return this.p.buildings.find(b=>b.id===this.selected)}
    get cam(){return this.world.cam}
    snapshot(){
        return {page:this.page,slot:this.slot,hall:this.v.hall,gold:this.p.gold,food:this.p.food,gems:this.p.gems,
            buildings:this.p.buildings.length,training:this.v.used(),reports:this.p.reports.length,stars:this.battle?.stars||0,
            selected:this.selected,placing:this.plan?.t||0}
    }
    load(slot:number){
        try{
            const json=gameStorage().getItem(saveKey(slot))
            if(json){
                const p=JSON.parse(json) as Player
                if(!Array.isArray(p.buildings)||!p.buildings.some(b=>b.t===100)||p.buildings.some(b=>!this.d.defs[b.t*100+b.l]))throw Error('存档版本不兼容')
                return new Village(this.d,p)
            }
        }catch{this.readOnly=true}
        return new Village(this.d,newVillage(this.d,slot))
    }
    resume(){
        this.v.tick()
        this.world.home(this.v)
        if(this.p.active){
            this.battle=new Battle(this.d,this.p.active)
            this.battle.restore()
            this.pickUnit=this.firstUnit()
            this.world.seek(this.battle)
            this.page='battle'
        }
    }
    save(){
        if(this.net||this.readOnly)return
        try{
            if(this.p.active&&this.battle&&!this.replay)this.p.active.ticks=this.battle.tick
            gameStorage().setItem(saveKey(this.slot),JSON.stringify(this.p))
            gameStorage().setItem(slotKey,String(this.slot))
        }catch{this.readOnly=true}
    }
    switchSlot(i:number){
        if(this.net)return
        this.save()
        if(this.readOnly)return this.say('存档不可用，无法切换村庄')
        this.slot=i;this.v=this.load(i);this.home();this.resume();this.save()
    }
    start(){
        this.net?.start()
        const e=cc.Node.EventType
        for(const child of this.root.children){
            if(child.getComponent(cc.Button))child.on('click',()=>{
                const hit=this.s.hits.find(h=>h.id===child.name)
                if(!hit||this.net?.blocked)return
                this.cancel();this.touched=true;this.play();hit.run();this.save();this.redraw()
            })
        }
        this.root.on(e.TOUCH_START,this.down,this)
        this.root.on(e.TOUCH_MOVE,this.drag,this)
        this.root.on(e.TOUCH_END,this.up,this)
        this.root.on(e.TOUCH_CANCEL,this.cancel,this)
        this.root.on(e.MOUSE_WHEEL,this.wheel,this)
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,this.update)
        cc.game.on(cc.game.EVENT_HIDE,this.hide)
        cc.game.on(cc.game.EVENT_SHOW,this.show)
        window.addEventListener('pagehide',this.hide)
        window.addEventListener('keydown',this.key)
        this.save()
        gameContext?.defer(()=>this.dispose())
        cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH,()=>{
            if(!cc.isValid(this.root)||this.root.activeInHierarchy)this.dispose()
        })
    }
    dispose(){
        this.net?.dispose()
        this.hide()
        cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,this.update)
        cc.game.off(cc.game.EVENT_HIDE,this.hide)
        cc.game.off(cc.game.EVENT_SHOW,this.show)
        window.removeEventListener('pagehide',this.hide)
        window.removeEventListener('keydown',this.key)
        this.root.targetOff(this)
    }
    hide=()=>{this.save();this.audio?.pause();this.fx.forEach(a=>a.pause());this.cancel()}
    show=()=>{this.net?.refresh();this.previous=performance.now();this.soundtrack(true)}
    key=(e:KeyboardEvent)=>{
        if(this.net?.blocked)return
        if(e.key==='Escape'){this.back();this.redraw()}
        if(['-','=','+'].includes(e.key)&&this.onMap){
            this.cam.zoom({x:this.s.w/2,y:this.s.h/2},this.cam.z*(e.key==='-'?.9:1.1))
            this.redraw()
        }
    }
    player(key:string){
        const clip=this.sounds.get(key)
        const el=(clip as unknown as {_nativeAsset:HTMLAudioElement})?._nativeAsset
        return el
    }
    play(key='button_click'){
        if(!this.p.sound||!this.touched||clock()-(this.lastFx[key]||0)<.12)return
        const audio=this.player(key)
        if(!audio)return
        this.lastFx[key]=clock()
        audio.volume=key==='button_click'?.36:.28
        // Reuse the clip's one playback element. Never create a player for each hit.
        if(!audio.paused&&!audio.ended&&key!=='button_click')return
        this.fx.add(audio)
        if(audio.readyState>0)audio.currentTime=0
        void audio.play().catch(()=>{})
    }
    soundtrack(force=false){
        const track=!this.p.music||!this.touched?'':this.battle?(this.battle.applied?'combat_music':'combat_planning_music'):'home_music'
        if(this.track===track&&!force)return
        this.audio?.pause();this.track=track
        if(!track)return
        this.audio=this.player(track)
        if(this.audio){
            this.audio.loop=true;this.audio.volume=.16
            void this.audio.play().catch(()=>{})
        }
    }
    say(message:string){
        this.toast=message;this.until=clock()+2.1;this.changed=true
    }
    fly(x:number,y:number,name:string){
        this.effects.push({x,y,t:clock(),name})
    }
    open(page:Page){
        if(page==='tutorial')this.line=0
        if(page==='achieve'&&this.p.tutorial===12){
            if(this.net)this.net.act('journal')
            else {this.p.stats.opened=1;this.v.advance()}
        }
        if(page==='mail'||page==='ranking'||page==='social')this.net?.refresh()
        if(page!=='home')this.effects=[]
        this.page=page;this.toast='';this.s.pressed='';this.index=0;this.changed=true
    }
    home(){
        this.battle=undefined;this.field=undefined;this.replay=false;this.result=undefined;this.selected=0;this.plan=undefined
        this.speed=1;this.paused=false;this.elapsed=0;this.toast='';this.world.home(this.v);this.open('home')
    }
    back(){
        if(this.page==='finish')this.open('battle')
        else if(this.page==='battle')this.leave()
        else if(this.page==='result')this.home()
        else if(this.page==='map')this.open('attack')
        else if(this.page==='shop'&&this.section)this.shop(0)
        else if(this.page==='profiles'||this.page==='rename')this.open('settings')
        else if(this.page==='unit')this.open(this.inspectFrom)
        else if(this.page==='home'){this.plan=undefined;this.selected=0}
        else this.open('home')
    }
    shop(section:number){this.section=section;this.open('shop')}
    place(t:number){
        const reason=this.v.cannotBuild(t)
        if(reason)return this.say(reason)
        const at=this.cam.tile({x:this.s.w/2-194,y:this.s.h/2+74}),p=this.v.site(t,at)
        if(!p)return this.say('村庄里没有足够的空地')
        const screen=this.cam.xy(center(p,this.d.defs[t*100+1].n))
        if(screen.x<175||screen.x>this.s.w-175||screen.y<140||screen.y>this.s.h-153)
            this.cam.focus(p.x+1.5,p.y+1.5,this.cam.z)
        this.selected=0;this.plan={t,...p};this.open('home')
    }
    burst(b:Structure){
        const p=this.cam.xy(center(b,this.v.info(b).n))
        this.fly(p.x,p.y-55,'upgrade')
    }
    confirmPlot(){
        const p=this.plan!
        if(!this.v.canPlace(p.t,p.x,p.y,p.existing?.id))return this.say('请换一块空地')
        if(this.net){
            const id=p.existing?.id
            this.net.act(id?'move':'place',{id,t:p.t,x:p.x,y:p.y},()=>{
                this.selected=id||this.p.uid
                this.plan=undefined
                this.play('wall_place_01')
            })
            return
        }
        if(p.existing){
            p.existing.x=p.x;p.existing.y=p.y;this.selected=p.existing.id
        }else{
            const b=this.v.place(p.t,p)
            if(!b)return this.say(this.v.cannotBuild(p.t))
            this.selected=b.id
        }
        this.plan=undefined;this.play('wall_place_01')
    }
    collect(b:Structure){
        if(this.net){
            const m=b.t===202?'gold':'food',before=this.p[m]
            return this.net.act('collect',{t:b.t},()=>this.collected(b,this.p[m]-before))
        }
        this.collected(b,this.v.collect(b.t))
    }
    private collected(b:Structure,n:number){
        if(!n)return this.say(this.v.stored(b)>=1?'仓库已满':'还在生产中')
        const pos=this.cam.xy(center(b,this.v.info(b).n))
        this.fly(pos.x,pos.y-74,'+'+n+(b.t===202?' 金币':' 粮食'))
        this.play(b.t===202?'coins_collect_01':'elixir_collect_02')
    }
    taskLines(){
        const task=this.v.task
        if(!task)return []
        if(this.p.tutorial===1)return task.lines.slice(0,1)
        if(this.p.tutorial===2)return [...this.d.missions[1].lines.slice(1),...task.lines]
        if(this.p.tutorial===12)return [...this.d.missions[11].lines.slice(1),...task.lines]
        if(this.p.tutorial===11)return task.lines.slice(0,1)
        return task.lines
    }
    followTask(){
        const {p,v}=this,task=v.task
        if(!task)return this.open('achieve')
        const lines=this.taskLines()
        if(this.line<lines.length-1){
            this.line++
            this.play(lines[this.line].sound)
            return
        }
        if(p.tutorial===1){
            const watch=()=>{
                if(!this.p.drill)return this.say('请调整加农炮的位置')
                this.begin(this.p.drill,true)
            }
            if(this.net)return this.net.act('drill',{},watch)
            defendVillage(v);watch();return
        }
        if(task.t){
            const job=p.buildings.find(b=>b.t===task.t&&b.job)
            if(job){this.selected=job.id;return this.open('hurry')}
            if(task.level>1){this.selected=v.built(task.t)[0].id;return this.open('upgrade')}
            return this.place(task.t)
        }
        if(task.train){this.selected=v.built(2)[0].id;return this.open('train')}
        if(p.tutorial===10)return this.open('rename')
        if(p.tutorial===12)return this.open('achieve')
        if(!v.used(false,false)){
            const barracks=v.built(2)[0]
            if(barracks){this.selected=barracks.id;return this.open('train')}
            return this.place(2)
        }
        this.open('map');this.stage=task.stage
    }
    purchase(m:Money,n:number,price:number,pack:number){
        if(this.net)return this.net.act('buy',{m,pack},()=>{this.play('coins_collect_01');this.say('已入库 '+n)})
        if(this.p.gems<price)return this.say('宝石不足')
        const inc=this.v.gain(m,n)
        if(!inc)return this.say('仓库已满')
        this.p.gems-=price;this.play('coins_collect_01');this.say('已入库 '+inc)
    }
    firstUnit(){return +(Object.keys(this.battle!.stock).find(t=>this.battle!.stock[+t])||0)}
    fight(level:number,revenge?:number){
        if(!this.v.used(false,false)){this.say('请先在兵营训练士兵');return}
        if(level>=1&&!this.p.stars[level-1])return this.say('请先通过上一关')
        if(this.net)return this.net.act('start',{level:Math.max(-1,level),revenge})
        if(level<0){
            if(this.p.gold<this.v.rules.cost)return this.say('金币不足')
            this.p.gold-=this.v.rules.cost
        }
        this.p.drill=undefined;this.begin(mission(this.v,level),false)
    }
    begin(m:Mission,replay:boolean){
        this.battle=new Battle(this.d,m);this.replay=replay;this.elapsed=0
        this.selected=0;this.pickUnit=this.firstUnit();this.speed=1;this.paused=false
        this.world.seek(this.battle);this.open('battle');this.toast=''
    }
    deploy(p:Point){
        if(this.replay||this.net?.blocked)return
        const a=this.battle!,t=this.pickUnit
        if(!t)return this.say('士兵已全部出战')
        if(!a.order(t,p))return this.say('请在建筑警戒范围外投放')
        if(!this.p.active){this.p.active=a.m;if(a.m.level<0)this.p.shield=0}
        this.p.army[t]--
        if(!a.stock[t])this.pickUnit=this.firstUnit()
        this.play(['','barb_deploy_11','archer_deploy_09','goblin_deploy_14','giant_deploy_04','deploy_skeleton_07'][t]||'barb_deploy_11')
        this.save()
    }
    leave(){
        if(this.replay){
            const drill=this.battle?.m===this.p.drill||this.battle?.m.name==='地精来袭'
            this.home()
            if(drill){
                if(this.p.tutorial===1)this.say('地精突破了防线，请调整加农炮位置')
                else {this.open('tutorial');this.say('守住了村庄，获得 5 名法师')}
            }else this.open('mail')
        }
        else if(!this.battle?.applied){
            if(this.net)this.net.act('withdraw')
            else this.home()
        }
        else this.open('finish')
    }
    finish(){
        const a=this.battle!
        if(this.replay){this.leave();return}
        if(this.net){
            this.paused=true
            this.net.finish()
            return
        }
        a.settle(this.v);this.settled(a.m)
    }
    settled(m:Mission){
        this.result=m;this.field=this.battle;this.battle=undefined
        this.play(m.stars?'winwinwin':'battle_lost_02')
        this.open('result');this.save()
    }
    private get onMap(){return this.page==='home'||this.page==='battle'}
    private pos(e:cc.Event.EventTouch|cc.Event.EventMouse){
        const pt=this.root.convertToNodeSpaceAR(e.getLocation())
        return {x:pt.x+this.s.w/2,y:this.s.h/2-pt.y}
    }
    private wheel(e:cc.Event.EventMouse){
        if(!this.onMap)return
        this.cam.zoom(this.pos(e),this.cam.z*(e.getScrollY()>0?1.125:.889));this.changed=true
    }
    private separation(){
        const [a,b]=[...this.touches.values()]
        return Math.hypot(a.x-b.x,a.y-b.y)||1
    }
    private down(e:cc.Event.EventTouch){
        if(this.net?.blocked)return
        this.touched=true;this.soundtrack(!!this.audio?.paused)
        const p=this.pos(e)
        this.touches.set(e.getID(),p)
        if(this.touches.size>1){
            this.pinch=this.separation();this.pointer=undefined;this.s.pressed='';return
        }
        const hit=this.s.pick(p)
        this.pointer={pos:p,last:p,hit,building:this.world.pick(p),moved:false,hold:clock()+.38}
        this.s.pressed=hit?.id||'';this.changed=true
    }
    private movePlan(p:Point){
        const plan=this.plan!,n=this.d.defs[plan.t*100+1].n
        const q=this.cam.tile(p)
        plan.x=clamp(Math.round(q.x-n/2),4,40-n)
        plan.y=clamp(Math.round(q.y-n/2),4,40-n)
    }
    private drag(e:cc.Event.EventTouch){
        const p=this.pos(e),o=this.pointer
        if(!this.touches.has(e.getID()))return
        this.touches.set(e.getID(),p)
        if(this.touches.size>1&&this.onMap){
            const [a,b]=[...this.touches.values()],gap=this.separation()
            this.cam.zoom({x:(a.x+b.x)/2,y:(a.y+b.y)/2},this.cam.z*gap/this.pinch)
            this.pinch=gap;this.changed=true;return
        }
        if(!o)return
        if(Math.hypot(p.x-o.pos.x,p.y-o.pos.y)>8)o.moved=true
        if(!o.moved||o.hit||!this.onMap)return
        const active=this.active
        if(!this.plan&&this.page==='home'&&active&&o.building===active.id&&active.t<600&&!active.locked)
            this.plan={x:active.x,y:active.y,t:active.t,existing:active}
        if(this.plan){
            const dx=p.x<50?-14:p.x>this.s.w-50?14:0,dy=p.y<45?-14:p.y>this.s.h-45?14:0
            this.cam.x+=dx;this.cam.y+=dy;this.cam.constrain()
            this.movePlan(p)
        }else {
            this.cam.x-=(p.x-o.last.x)/this.cam.z;this.cam.y-=(p.y-o.last.y)/this.cam.z;this.cam.constrain()
        }
        this.changed=true;o.last=p
    }
    private cancel(){this.pointer=undefined;this.touches.clear();this.s.pressed='';this.changed=true}
    private up(e:cc.Event.EventTouch){
        this.touches.delete(e.getID())
        const o=this.pointer,p=this.pos(e)
        this.pointer=undefined;this.s.pressed='';this.changed=true
        if(this.net?.blocked||!o||o.moved||!this.pickUnit&&this.page==='battle'&&!o.hit&&!this.replay)return
        if(o.hit){
            if(this.s.pick(p)?.id!==o.hit.id)return
            this.play();o.hit.run()
        }else if(this.page==='home'){
            if(this.plan)this.movePlan(p)
            else if(o.building<0){
                const b=this.p.buildings.find(k=>k.id===-o.building)
                if(b)this.collect(b)
            }else{
                this.selected=o.building===this.selected?0:o.building
                if(this.selected)this.play()
            }
        }else if(this.page==='battle')this.deploy(this.cam.tile(p))
        this.save();this.redraw()
    }
    redraw(){
        this.s.begin()
        const time=clock()
        this.world.render(this.v,this.battle||this.field,this.selected,this.plan,time)
        drawHUD(this)
        this.net?.drawLogin()
        this.effects=this.effects.filter(e=>time-e.t<1.1)
        this.effects.forEach((e,i)=>{
            const age=(time-e.t)/1.1
            if(e.name==='upgrade'){
                const frames=this.d.anims.upgrade
                this.s.fit('UpFX'+i,frames[Math.floor(age*frames.length)][0],e.x,e.y,215,215)
            }else{
                this.s.text('Fly'+i,e.name,e.x,e.y-age*96,27,0xffdb55)
                for(let k=0;k<5;k++){
                    const r=clamp(age*1.35-k*.07,0,1)
                    const gold=e.name.includes('金币'),frames=this.d.anims.coins
                    if(r<1)this.s.fit('Pickup'+i+'-'+k,gold?frames[Math.floor(r*frames.length)][0]:'ui_public_icon_water',
                        e.x+(this.s.w-45-e.x)*r,e.y+((gold?44:108)-e.y)*r-78*Math.sin(r*Math.PI),34,37)
                }
            }
        })
        if(this.net&&this.battle&&this.paused&&!this.replay){
            this.s.img('SavingBg','ui_public_article7',this.s.w/2,this.s.h/2,280,52)
            this.s.text('Saving','正在核对战斗…',this.s.w/2,this.s.h/2,22)
        }
        if(this.toast&&time<this.until){
            const w=clamp(this.toast.length*24+64,224,820)
            this.s.img('HintBg','ui_public_article7',this.s.w/2,147,w,48,242)
            this.s.text('Hint',this.toast,this.s.w/2,147,22,0xffefae)
        }
        if(this.readOnly)this.s.text('ReadOnly','存档不可用，本次进度仅保留在当前页面',this.s.w/2,118,18)
        if(this.net?.lost){
            this.s.rect('DisconnectMask',this.s.w/2,this.s.h/2,this.s.w,this.s.h,0x261b0d,170)
            this.s.text('Disconnected','连接中断，正在重新同步村庄…',this.s.w/2,this.s.h/2,26)
        }
        this.s.end();this.changed=false;this.soundtrack()
    }
    private update=()=>{
        if(!this.root.activeInHierarchy)return
        const ms=performance.now(),delta=Math.min((ms-this.previous)/1000,.35)
        this.previous=ms
        this.net?.update()
        const now=clock(),a=this.battle
        if(now-this.tickStamp>.4||now<this.tickStamp){
            this.tickStamp=now
            const complete=this.p.buildings.find(b=>b.job&&b.finish<=now)
            const prior=this.p.tutorial
            if(this.v.tick()){
                if(this.page==='tutorial'&&prior!==this.p.tutorial){this.line=0;if(!this.v.task)this.home()}
                if(complete&&this.page==='home')this.burst(complete)
                if((this.page==='upgrade'||this.page==='hurry'||this.page==='cancel')&&(!this.active||this.page!=='upgrade'&&!this.active.job&&!this.active.queue.length&&!this.p.research))this.open('home')
                this.net?.refresh();this.save();this.play('building_finished_01');this.changed=true}
        }
        if(a&&this.page==='battle'&&!this.paused&&!this.net?.lost){
            if(this.replay||a.applied){
                this.elapsed+=delta*this.speed*rate
                while(this.elapsed>=1&&this.battle&&!this.paused){
                    a.advance();this.elapsed--
                    if(!this.replay&&a.tick%rate===0)this.save()
                    if(this.replay?a.tick>=a.m.ticks:a.tick>=timeLimit||a.percent===100||a.exhausted)this.finish()
                }
                for(const key of new Set(a.sounds))this.play(key)
                a.sounds.length=0
            }
            const o=this.pointer
            if(!this.paused&&!this.replay&&o&&!o.hit&&!o.moved&&this.pickUnit&&now>=o.hold){
                this.deploy(this.cam.tile(o.last));o.hold=now+.135
            }
        }
        if(this.changed||ms-this.frame>(a?32:this.page==='home'?65:120)){
            this.frame=ms;this.redraw()
        }
    }
}
