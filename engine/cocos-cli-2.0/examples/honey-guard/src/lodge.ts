import { gameContext, gameTimeout, clearGameTimeout } from '@cocos/runtime/web'
import * as ui from './panels'
import type { Page } from './panels'
import { refillTime, type Keeper } from './player'
import { offers, LocalSDK, type Reply } from './local-sdk'
import type { Battle } from './battle'
import type { Sound } from './sound'

interface Context {
    keeper: Keeper
    sound: Sound
    battle: ()=>Battle
    picked: ()=>number
    practice: ()=>boolean
    reportLive: ()=>boolean
    update: (battleChanged:boolean)=>void
}
type Entry={page:Page,scroll:number,hero:number}
function lodgeRoot() {
    if (!gameContext) return document.getElementById('lodge')!
    const panel = document.createElement('div')
    panel.id = 'lodge'
    panel.hidden = true
    document.getElementById('stage')!.append(panel)
    gameContext.defer(() => panel.remove())
    return panel
}

export class Lodge {
    private root=lodgeRoot()
    private sdk:LocalSDK
    private stack:Entry[]=[]
    private rolls:{id:number,fresh:boolean}[]=[]
    private actor=0
    private item=0
    private ask=false
    private receipt?:Pick<Reply,'sku'|'serial'>
    private toastTimer=0
    private get k(){return this.ctx.keeper}
    private get current(){return this.stack[this.stack.length-1]}
    get active(){return this.stack.length>0}
    constructor(private ctx:Context){
        this.sdk=new LocalSDK(this.k)
        document.addEventListener('visibilitychange',()=>this.sdk.visibility(!document.hidden),{signal:gameContext?.signal})
        this.root.addEventListener('click',ev=>{
            const btn=(ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-do]')
            if(!btn||btn.disabled||!this.active)return
            this.ctx.sound.unlock()
            this.ctx.sound.pop('tap')
            try{
                if(!this.ctx.practice()&&this.k.refresh())this.ctx.update(false)
                this.act(btn.dataset.do!)
            }catch(e){
                this.notice(e instanceof Error?e.message:'请重试')
            }
        })
    }
    open(page:Page,id=this.k.p.party[0]){
        this.stack=[]
        this.actor=id
        this.go(page,id)
    }
    private go(page:Page,hero=this.actor){
        if(this.active)this.current.scroll=this.root.querySelector('main')!.scrollTop
        const previous=this.stack.findIndex(item=>item.page===page&&item.hero===hero)
        if(previous>=0)this.stack.length=previous
        this.stack.push({page,hero,scroll:0})
        this.root.hidden=false
        this.render(0)
    }
    private back(all=false){
        this.stack.pop()
        if(all)this.stack=[]
        if(!this.active){
            this.root.hidden=true
            this.root.replaceChildren()
        }else this.render(this.current.scroll)
        this.ctx.update(false)
    }
    private notice(s:string){
        const el=this.root.querySelector<HTMLElement>('.toast')
        if(!el)return
        el.textContent=s;el.hidden=false
        clearGameTimeout(this.toastTimer)
        this.toastTimer=gameTimeout(()=>el.hidden=true,2600)
    }
    refresh(){
        if(this.active)this.render()
    }
    clock(){
        if(!this.active)return
        if(this.current.page==='Checkout'&&this.receipt?.sku===offers[0].sku){
            const pay=this.root.querySelector<HTMLButtonElement>('[data-do="paid"]')!
            const left=this.sdk.seconds()
            const meter=this.root.querySelector<HTMLElement>('.ad .meter i')!
            meter.style.width=(5-left)*20+'%'
            pay.disabled=left>0
            pay.textContent=left?'观看中 · '+left+' 秒':'领取模拟广告奖励'
        }
        if(this.current.page==='Energy'){
            const p=this.k.p,secs=Math.ceil((p.clock+refillTime-Date.now())/1000)
            this.root.querySelector('#refill')!.textContent=p.bag.energy>=20?'自然恢复已满':'每 5 分钟恢复 1 点 · 下次恢复 '+Math.max(0,secs)+' 秒'
        }
    }
    private content():string{
        const k=this.k,p=k.p,{page,hero}=this.current
        switch(page){
            case 'Profile':return ui.profile(k,this.ctx.sound.enabled)
            case 'Pack':return ui.inventory(k)
            case 'Heroes':return ui.team(k)
            case 'Hero':return ui.heroInfo(k,hero)
            case 'Recruit':return ui.recruit(k)
            case 'Draw':return ui.drawResult(this.rolls)
            case 'Smith':return ui.smith(k,this.actor)
            case 'Gear':return ui.gearDetail(k,p.gear.find(v=>v.id===this.item)!,this.actor,this.ask)
            case 'Forge':return ui.forge(k)
            case 'Relics':return ui.relicPage(k)
            case 'Shop':return ui.shop(k)
            case 'Energy':return ui.energy(k)
            case 'Jobs':return ui.jobs(k)
            case 'SignIn':return ui.signIn(k)
            case 'Gift':return ui.gifts(k)
            case 'Checkout':return ui.checkout(k)
            case 'Orders':return ui.orders(k)
            case 'Guide':return ui.guide(k)
            case 'Book':return ui.book(k)
            case 'Summon':return ui.summon(k,this.ctx.battle(),this.ctx.picked())
            case 'Report':{
                if(!this.ctx.reportLive())return ui.report(p.last)
                const b=this.ctx.battle()
                return ui.report({...b.report(),loot:''},!b.finished)
            }
        }
    }
    private render(scroll=this.root.querySelector('main')?.scrollTop??0){
        const {page}=this.current
        const left=this.stack.length>1?ui.btn('back','返回','pale'):'<span></span>'
        this.root.innerHTML='<article role="dialog" aria-modal="true"><header>'+left+'<b>'+ui.titles[page]+'</b>'+
            ui.btn('close','关闭','red')+'</header>'+ui.wallet(this.k)+'<main>'+this.content()+
            '</main></article><div class="toast" role="status" hidden></div>'
        this.root.querySelector('main')!.scrollTop=scroll
        this.clock()
    }
    private settle(status:Reply['status']){
        if(!this.receipt)return
        const message=this.sdk.finish({...this.receipt,status})
        this.receipt=undefined
        this.back()
        if(status==='paid'&&this.k.p.orders[0].status==='paid')this.ctx.sound.pop('reward')
        this.notice(message)
    }
    private act(key:string){
        const [a,b,c]=key.split(':'),id=Number(b),k=this.k,p=k.p,battle=this.ctx.battle()
        if(this.current.page==='Checkout'){
            if(a==='paid'||a==='failed'||a==='cancelled')this.settle(a)
            else if(a==='back'||a==='close')this.settle('cancelled')
            return
        }
        if(a==='close'||a==='back'){this.back(a==='close');return}
        if(Object.hasOwn(ui.titles,a)){this.go(a as Page);return}
        let changed=false,msg='',back=false
        switch(a){
            case 'hero':this.go('Hero',id);return
            case 'smith':this.actor=id;this.go('Smith');return
            case 'owner':this.actor=id;this.render();return
            case 'gear':this.item=id;this.ask=false;this.go('Gear');return
            case 'checkBreak':this.ask=true;this.render();return
            case 'rename':{
                const name=this.root.querySelector<HTMLInputElement>('input')!.value.trim()
                if(!name||name.length>6)throw Error('请输入 1 到 6 个字符')
                p.name=name;msg='昵称已保存';break
            }
            case 'face':if(p.heroes[id]?.lv)p.face=id;break
            case 'audio':this.ctx.sound.enabled=!this.ctx.sound.enabled;this.ctx.sound.unlock();break
            case 'drink':msg=k.drink();break
            case 'open':msg=k.openBox();break
            case 'sign':msg=k.sign();break
            case 'claim':msg=k.claim(id);break
            case 'buy':msg=k.buy(id);break
            case 'toggle':msg=k.toggle(id);break
            case 'train':msg=k.train(id,c);break
            case 'relic':msg=k.raiseRelic(id);break
            case 'forge':msg=k.forge(id,Number(c));break
            case 'wear':case 'remove':case 'temper':case 'break':
                if(a==='break'&&!this.ask)return
                msg=k.gearAction(this.item,a,this.actor)
                back=a!=='temper';this.ask=false;break
            case 'draw':
                this.rolls=k.draw(id)
                this.ctx.sound.pop('reward')
                this.ctx.update(false);this.go('Draw');return
            case 'free':msg=this.sdk.freeGift();break
            case 'order':
                this.receipt=this.sdk.begin(offers[id].sku)
                this.ctx.update(false);this.go('Checkout');return
            case 'tutorial':case 'skip':p.tutorial=a==='skip'?4:0;this.back(true);return
            case 'summon':{
                const merging=battle.guards.some(g=>g.unit.id===id)
                if(!battle.summon(k.unit(id),ui.autoPad(battle,this.ctx.picked())))throw Error('花粉或可用位置不足')
                if(!this.ctx.practice()&&p.tutorial===2)p.tutorial=3
                changed=true;msg=merging?'合成进化成功':'英雄已加入战场';break
            }
            case 'boost':
                if(!battle.boost(id))throw Error('无法继续强化')
                changed=true;msg='本关英雄强化成功';break
            default:return
        }
        if(msg)this.ctx.sound.pop(changed?'summon':'reward')
        if(back)this.back()
        else {this.ctx.update(changed);this.render()}
        if(msg)this.notice(msg)
    }
}
