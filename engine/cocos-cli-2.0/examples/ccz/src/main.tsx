import { createResources, startViewGame } from '@cocos/runtime/web'
import { Theatre } from './view'
import { Campaign } from './campaign'
import { Council, saveGame } from './council'
import { FieldView } from './field'
import { drawDuel } from './duel'
import { UI } from './ui'
import { cream, gold, ink, jade } from './layout'
import { distance } from './army'
import type { Database, Actor, Row, Save, Pos } from './army'

export type { Game }
const resources=createResources({views:{Theatre}})
let current:Game
function stagePoint(p:Pos) {
    // DramaObject.m rotates and reflects the oblique 40 × 50 coordinate system.
    return {x:(p.x-p.y+42)*12-500,y:320-(p.x+p.y-51)*6.4-20}
}
class Game {
    field:FieldView
    council:Council
    title=true
    showError=false
    private previous:Record<number,Actor>={}
    private previousBg=''
    private retry?:Save
    private chapter=-1
    constructor(readonly ui:UI,readonly g:Campaign) {
        this.field=new FieldView(this)
        this.council=new Council(ui,g,()=>this.draw(),start=>this.resume(start),()=>this.retry)
        g.animate=true
        g.sound=(file,loop,end)=>ui.sound.play(file,loop,end)
        ui.bind(ui.welcome.getChildByName('Start')!,()=>{
            this.ui.sound.stop()
            this.g.start()
            this.resume()
        })
        ui.bind(ui.welcome.getChildByName('Load')!,()=>this.council.archive(false))
        this.draw()
    }
    resume(start?:Save) {
        const same=this.g.s.phase==='march' || this.g.s.phase==='intro'
        this.title=false
        this.previous={}
        this.previousBg=''
        this.chapter=start?.at??-1
        this.retry=start
        this.field=new FieldView(this)
        if (!same) this.ui.sound.stop()
        this.draw()
    }
    snapshot() {
        const s=this.g.s
        return {phase:this.title?'title':s.phase,stage:s.at,turn:s.field?.round||0,
            side:s.field?.side??-1,ambition:s.ambition,choices:this.g.choices.length,money:s.money,
            text:s.message?.Message||'',history:s.history.length}
    }
    goTitle() {
        this.title=true
        this.ui.sound.stop()
        this.draw()
    }
    draw() {
        const {g,ui,field}=this, s=g.s
        ui.reset(this.title)
        if (this.title) {
            ui.sound.bgm('AudioTrack-18.mp3')
            ui.button('Practice','战役演练',-380,-273,148,49,()=>this.council.practice())
            this.mute(400,275)
            return
        }
        ui.sound.bgm(s.music)
        if (s.field && this.chapter!==s.at) {
            this.chapter=s.at
            this.retry=structuredClone(s)
        }
        this.showError=!s.practice && !field.locked && !['defeat','end'].includes(s.phase) && !saveGame(g,0,this.retry)
        if (s.phase==='victory' || s.phase==='defeat') this.result()
        else if (s.phase==='end') this.end()
        else if (s.phase==='battle') {
            field.drawMap()
            field.hud()
            if (!field.locked) field.play()
        } else {
            if (s.field) field.drawMap()
            else this.backdrop()
            if (s.phase==='camp') this.camp()
            else if (s.message) this.message(s.message)
        }
        if (this.showError) ui.text('Warning','进度未保存，请检查浏览器存储',0,233,19,gold)
    }
    private mute(x:number,y:number,parent=this.ui.root) {
        const {ui}=this
        ui.button('Audio',ui.sound.muted?'开启声音':'关闭声音',x,y,130,42,()=>{
            ui.sound.muted=!ui.sound.muted
            ui.sound.stop()
            this.draw()
        },parent,0,17)
    }
    menu() {
        const {ui,g,field}=this
        field.auto=false
        ui.cancel()
        const n=ui.modal('系统',()=>this.draw(),512,430)
        const saveable=!g.s.practice
        ui.button('Save','保存进度',-110,82,185,62,()=>this.council.archive(true),n,saveable?2:3)
        ui.button('Load','读取进度',110,82,185,62,()=>this.council.archive(false),n)
        ui.button('Retry','重打此战',-110,-7,185,62,()=>this.retryBattle(),n,this.retry && g.s.field?0:3)
        ui.button('Title','回到标题',110,-7,185,62,()=>this.goTitle(),n,1)
        this.mute(0,-93,n)
        ui.text('SaveInfo',saveable?'自动记录当前进度，手动存档可保留不同路线。':'演练进度独立，不会覆盖存档。',0,-162,17,cream,n)
    }
    private retryBattle() {
        if (!this.retry) return
        this.g.s=structuredClone(this.retry)
        this.resume()
    }
    private backdrop() {
        const {ui,g}=this, s=g.s
        const key=s.background || 'BattleStartBg'
        ui.image(key,0,0,960,640,ui.root,'Backdrop')
        const actors=Object.values(s.cast).sort((a,b)=>a.x+a.y-b.x-b.y)
        const cast:Record<number,Actor>={}
        for (const a of actors) {
            cast[a.id]={...a}
            const p=stagePoint(a)
            const num=s.costume[a.id]??g.hero(a.id)?.NumRAnim
            const prefix='PMapObj'+(num+([1,3].includes(a.dir)?1:0))+'-'
            const sprite=ui.image(ui.art[prefix+a.pose]?prefix+a.pose:prefix+1,p.x,p.y,96,128,ui.root,'Actor'+a.id)
            if (a.dir===0 || a.dir===1) sprite.scaleX=-1
            const from=this.previous[a.id]
            if (from && this.previousBg===key && distance(from,a)>0) {
                sprite.setPosition(stagePoint(from))
                const moving=s.message?.motion?.some((m:Row)=>m.type===20 && m.id===a.id)
                const walking:cc.Node[]=[]
                if (moving) {
                    for (const frame of [2,3]) {
                        const n=ui.image(prefix+frame,0,0,96,128,sprite)
                        walking.push(n)
                        n.active=frame===2
                    }
                    const walk=(i:number)=>{
                        const art=sprite.getChildByName('Art')
                        if (art) art.active=i===-1
                        walking.forEach((n,j)=>n.active=j===i)
                    }
                    cc.tween(sprite).call(()=>walk(0)).to(.1,{}).call(()=>walk(1)).to(.1,{})
                        .call(()=>walk(0)).to(.1,{}).call(()=>walk(1)).to(.1,{}).call(()=>walk(-1)).start()
                }
                cc.tween(sprite).to(moving ? .4 : .25,p).start()
            }
            if (s.phase==='camp' && g.council.some(c=>c.HeroID===a.id)) {
                const hint=ui.image('UI_Tooltip2',p.x+26,p.y+64,35,41)
                ui.bind(hint,()=>{g.talk(a.id);this.draw()})
                ui.bind(sprite,()=>{g.talk(a.id);this.draw()},false)
            }
        }
        this.previous=cast
        this.previousBg=key
        for (const [id,p] of Object.entries(s.pins)) {
            const face=ui.image(g.face(+id),p.x*1.5-432,256-p.y*1.6,96,128)
            const from=s.message?.motion?.find((m:Row)=>m.type===34 && m.id===+id)
            if (from) {
                const dest={x:face.x,y:face.y}
                face.setPosition(from.x*1.5-432,256-from.y*1.6)
                cc.tween(face).to(.48,dest).start()
            }
        }
    }
    private camp() {
        const {g,ui,council}=this, s=g.s
        ui.image('DramaUITopBarBg',0,287,960,66)
        ui.bar(ui.root,-303,286,145,14,s.ambition/100,'#bf4437')
        ui.text('Ambition','野心 '+s.ambition,-303,287,16,cream)
        ui.text('Place',s.practice?'战役演练':s.place,31,287,17,cream)
        ui.text('Story',s.event||g.stage.PreSetting[0].PlaceName,271,287,17,cream)
        ui.bind(ui.image('UI_SettingsButton',438,286,58,64,ui.root,'Menu'),()=>this.menu())
        ui.box('Camp',0,-258,970,124,'#1e1510',240)
        ui.box('Gold',0,-195,960,2,'#bb9256')
        ui.text('StageName',g.stage.PreSetting[0].PlaceName,-454,-227,24,gold,ui.root,0,'left',true)
        ui.text('Treasury','金 '+s.money+'　武将 '+s.roster.length+' 人',-454,-274,19,cream,ui.root,0,'left')
        if (!s.practice) ui.button('Talk','交谈',-174,-258,116,59,()=>this.chatList())
        const icon=(id:string,key:string,x:number,size:number,run:()=>void)=>{
            ui.bind(ui.image(key,x,-258,size,size,ui.root,id),run)
        }
        icon('Roster','HerosButtonOff',-35,87,()=>council.troops())
        icon('Shop','ShopButtonOff',82,87,()=>council.shop())
        if (!s.practice) icon('Save','SaveButtonOff',203,92,()=>council.archive(true))
        icon('Formation','FightButtonOff',365,113,()=>council.formation())
        if (s.practice) {
            ui.button('Return','战役列表',-169,-258,116,59,()=>this.council.practice(Math.floor(s.at/15)),ui.root,0,19)
            ui.panel(0,36,528,179)
            ui.text('PracticeTitle',g.stage.PreSetting[0].PlaceName,0,67,32,gold)
            ui.text('PracticeNote','演练队伍　·　独立进度',0,4,20,cream)
        }
    }
    private chatList() {
        const {ui,g}=this
        const n=ui.modal('帐中议事',()=>this.draw(),g.council.length>6?870:684,460)
        const columns=g.council.length>6?4:3
        g.council.forEach((c,i)=>{
            const id=c.HeroID, x=(i%columns-(columns-1)/2)*208,y=86-Math.floor(i/columns)*166
            const row=ui.panel(x,y,177,146,n,'#3c2a1c','#836541','Talk'+id)
            ui.image(g.face(id),0,15,73,92,row)
            ui.text('Name',g.name(id),0,-48,21,gold,row)
            ui.bind(row,()=>{g.talk(id);this.draw()})
        })
    }

    private message(c: Row) {
        const {ui,g,field}=this,s=g.s
        const advance=(choice=0,fast=false)=>{
            field.camera=undefined
            field.quick=fast
            if (fast) ui.sound.stop()
            g.advance(choice,fast)
            this.draw()
        }
        if (c.motion) {
            for (const m of c.motion as Row[]) {
                if (m.type!==66) continue
                const n=field.world.getChildByName('Unit'+m.id)
                if (!n) continue
                const dest={x:n.x,y:n.y}
                n.setPosition(field.position({x:m.x,y:m.y}))
                cc.tween(n).to(.35,dest).start()
            }
            ui.later(c.ms,()=>advance())
        }
        if (s.duel) drawDuel(this,c)
        if (c.InstructType===61) {field.condition(()=>advance());return}
        if (c.InstructType===65) field.magic(g.db.MagicData[c.MagicNum],field.position(g.f.focus),2)
        ui.bind(ui.node('Continue',0,0,960,640),()=>advance(),false)
        if (g.choices.length) {
            ui.box('Shade',0,0,960,640,'#171007',137)
            const h=126+g.choices.length*79
            const panel=ui.panel(0,-4,650,h,ui.root,'#261c14','#d8ac5d','Choice')
            ui.text('Ask','请选择',0,h/2-46,26,gold,panel)
            g.choices.forEach((t,i)=>ui.button('Choice'+(i+1),t,0,h/2-117-i*79,568,61,()=>advance(i+1),panel,0,t.length>19?19:23))
        } else if (c.InstructType===31) {
            ui.image('BattleStartBg',0,0,960,640)
            ui.text('Chapter',c.Message,0,0,48,gold)
        } else if (c.InstructType===23) {
            const lines=c.Message.trim().split('\n').reduce((n:number,l:string)=>n+Math.max(1,Math.ceil(l.length/23)),0)
            if (lines<=1) {
                ui.image('MessageBoxBg',0,0,608,176)
                if (c.icon!==undefined) ui.image('Item'+c.icon,-184,0,64,64)
                ui.text('Narration',c.Message.trim(),0,0,24,ink)
            } else {
                ui.image('MassMessageBg',0,0,674,442)
                ui.text('Narration',c.Message.trim(),0,1,lines>10?17:22,ink,ui.root,536,'left')
            }
        } else if (c.Message) {
            const id=c.UnitID
            const txt=c.Message.trim()
            const count=txt.split('\n').reduce((n:number,l:string)=>n+Math.max(1,Math.ceil(l.length/28)),0)
            const size=count>4 ? 18 : 24
            const h=Math.max(192,Math.min(440,78+count*(size+6)))
            const pane=ui.image('DialogBg',0,-310+h/2,940,h,ui.root,'Dialogue')
            ui.image(g.face(id),-378,0,125,157,pane)
            ui.text('Speaker',g.name(id),-283,h/2-37,25,gold,pane,0,'left',true)
            ui.text('Line',txt,69,-17,size,cream,pane,710,'left')
            const arrow=ui.text('More','▼',430,-h/2+26,18,gold,pane)
            cc.tween(arrow).to(.43,{y:arrow.y-5}).to(.43,{y:arrow.y}).union().repeatForever().start()
        } else if (s.duel || c.InstructType===65) ui.later(c.InstructType===67?1000:750,()=>advance())
        if (!g.choices.length) ui.button('Skip','跳过剧情',371,275,162,50,()=>advance(0,true))
        ui.button('Menu','系统',-408,275,104,46,()=>this.menu())
        if (s.place && !s.field) ui.text('Place',s.place,0,277,20,gold)
    }
    private result() {
        const {ui,g}=this,s=g.s,won=s.phase==='victory'
        this.field.auto=false
        ui.sound.stop()
        ui.image(won?'Win_bg':'DeadBg',0,0,960,640)
        if (won) {
            ui.text('Victory',g.f.name+'　胜利',0,41,30,gold,ui.root,0,'center',true)
            ui.text('Coins',s.rewards[0]?.startsWith('金钱') ? s.rewards[0].slice(2).trim() : '—',-107,-66,27,cream)
            const items=s.rewards.filter(t=>!t.startsWith('金钱'))
            ui.text('Rewards',items.join('、') || '战役完成',284,-65,items.length>3?16:19,cream,ui.root,251)
            ui.text('Summary','第 '+g.f.round+' 回合　　军资金 '+s.money,0,-172,20,jade)
        } else {
            ui.panel(0,228,578,90)
            ui.text('Defeat',g.f.name+'　战败　·　第 '+g.f.round+' 回合',0,228,25,gold)
        }
        ui.button('Title','返回标题',-192,-245,183,56,()=>this.goTitle())
        ui.button('Next',won ? s.practice?'战役列表':'继续剧情' : '重新挑战',159,-245,218,56,()=>{
            if (!won) {this.retryBattle();return}
            if (s.practice) {this.goTitle(); this.council.practice(Math.floor(s.at/15));return}
            this.field=new FieldView(this)
            g.continueCampaign()
            this.draw()
        },ui.root,1,23)
    }
    private end() {
        const {ui,g}=this
        ui.image('WelcomeBg',0,0,960,640)
        ui.panel(188,-58,472,315)
        ui.text('End','全　剧　终',188,27,39,gold)
        ui.text('Journey','历经 '+g.s.history.length+' 战　　野心 '+g.s.ambition,188,-53,21,cream)
        ui.button('Return','回到标题',188,-142,214,59,()=>this.goTitle(),ui.root,1)
    }
}

startViewGame({
    scene:'CaoCao', fit:'contain', size:[960,640], resources, view:'Theatre',
    snapshot:()=>current?.snapshot() || {},
    async setup(board) {
        const [db,art,white]=await Promise.all([resources.asset('campaign',cc.JsonAsset),resources.asset('artwork',cc.JsonAsset),resources.asset('builtin/white',cc.SpriteFrame)])
        const ui=new UI(board,art.json as any,white)
        await ui.warm(['Mmap71','Head0','DialogBg','PMapObj0-1','PMapObj338-1'])
        current=new Game(ui,new Campaign(db.json as Database))
    }
})
