import { drawBuilder } from './builder'
import { newVillage, syncClock, Village } from './model'
import type { Player } from './model'
import type { Game } from './game'
import type { Community } from './social'

const sessionKey='looters.skynet.session'
export const servedBySkynet=()=>((location.protocol==='http:'&&location.hostname==='127.0.0.1')||location.protocol==='https:')&&
    document.querySelector('meta[name="looters-server"]')?.getAttribute('content')==='skynet'

interface Reply {
    grants?:{id:number,amount:number}[]
    id?:number;rev?:number;now?:number;player?:Player;token?:string;signedOut?:boolean;error?:string;social?:Community
}
type Args=Record<string,unknown>
export class Online {
    grants:{id:number,amount:number}[]=[]
    id=0
    pending=false
    lost=false
    social?:Community
    private token=''
    private rev=0
    private nextSync=0
    private disposed=false
    private orderCount=0
    private orderTick=0
    private finishing=false
    private switching=false
    private syncing=false
    private queued?:()=>void
    private form?:HTMLDialogElement
    private controller?:AbortController
    constructor(private game:Game){}
    get blocked(){return !this.id||this.lost||this.switching||this.finishing||this.pending&&!this.game.battle&&(!this.syncing||!!this.queued)}
    start(){
        try{this.token=sessionStorage.getItem(sessionKey)||''}catch{}
        if(this.token)this.act('sync')
        else this.login()
    }
    dispose(){
        this.disposed=true
        this.form?.remove()
        this.controller?.abort()
        syncClock()
    }
    private remember(token:string){
        this.token=token
        try{
            if(token)sessionStorage.setItem(sessionKey,token)
            else sessionStorage.removeItem(sessionKey)
        }catch{/* The session remains usable for this page. */}
    }
    private reset(){
        this.remember('')
        this.id=this.rev=0
        this.lost=this.finishing=false
        this.social=undefined;this.grants=[]
        syncClock()
        const g=this.game
        g.defense=false
        g.v=new Village(g.d,newVillage(g.d,0))
        g.effects=[]
        g.home()
    }
    private stage=''
    drawLogin(){
        if(!this.form)return
        const {game:g,form}=this,s=g.s
        const register=form.querySelector<HTMLInputElement>('[name=village]')!.required
        s.rect('LoginShade',s.w/2,s.h/2,s.w,s.h,0x17120c,182)
        const offset=80
        drawBuilder(g,'Account_2',{node3:register?{}:false},'Account',0,offset)
        const cx=s.w/2,cy=s.h/2
        if(!register)s.text('LoginTitle','登录村庄',cx+17,cy-181,35,0xffefad,4)
        const place=(name:string,slot:string,dy=0)=>{
            const node=g.d.screens.Account_2.find(n=>n.name===slot)!
            const x=node.x+(.5-node.ax)*node.w,y=640-node.y+(node.ay-.5)*node.h+offset+dy
            const input=form.querySelector<HTMLInputElement>('[name='+name+']')!
            const style='left:'+x+'px;top:'+y+'px;width:'+node.w+'px;height:'+node.h+'px'
            if(input.getAttribute('style')!==style)input.setAttribute('style',style)
            if(name==='village'&&register){
                s.img('RegisterNameField',node.key,cx+x-480,cy+y-320,node.w,node.h)
                s.text('RegisterNameLabel','村庄',cx-79,cy+y-320,27,0xffefad,3)
            }
        }
        place('account','s_account_tf')
        place('password','s_password_tf')
        place('village','s_password_tf',57)
        const scale=String(Math.min(window.innerWidth/s.w,window.innerHeight/s.h))
        if(this.stage!==scale){form.style.setProperty('--stage',scale);this.stage=scale}
    }
    private login(message=''){
        const dialog=this.form||document.createElement('dialog')
        if(!this.form){
            this.form=dialog;this.stage=''
            dialog.id='village-login'
            dialog.setAttribute('aria-label','部落战争')
            dialog.innerHTML=`
                <style>
                  #village-login::backdrop{background:transparent}
                  #village-login{margin:auto;padding:0;inset:0;width:100vw;height:100dvh;max-height:none;max-width:none;background:transparent;border:0;overflow:hidden;color:#432913}
                  #village-login form{position:absolute;width:960px;height:640px;left:50%;top:50%;transform:translate(-50%,-50%) scale(var(--stage,1));font:bold 22px "Microsoft YaHei",sans-serif}
                  #village-login input,#village-login button,#village-login output{position:absolute;transform:translate(-50%,-50%);font:inherit;box-sizing:border-box;color:inherit;margin:0}
                  #village-login input::placeholder{color:#f7e9ce;opacity:.95}
                  #village-login input{border:0;color:white;background:transparent;padding:1px 8px;outline-color:#97612d;font-size:21px}
                  #village-login button{cursor:pointer;width:175px;height:49px;color:#fff8d9;border-radius:9px;background:linear-gradient(#966d47,#6c4628);border:3px solid #492912;text-shadow:0 2px #302012;box-shadow:0 3px #361e0a}
                  #village-login button:disabled{opacity:.55}
                  #village-login button[type=submit]{background:linear-gradient(#91be35,#46791d);left:401px;top:419px}
                  #village-login #register{left:595px;top:419px}
                  #village-login #local{left:498px;top:544px;width:207px}
                  #village-login output{color:#9f2a08;top:376px;left:495px;font-size:18px;text-align:center;min-width:410px}
                </style>
                <form>
                <input required name="account" aria-label="账号" autocomplete="username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]{3,24}" placeholder="字母、数字或下划线">
                <input required name="password" aria-label="密码" type="password" minlength="8" maxlength="64" autocomplete="current-password" placeholder="至少 8 位">
                <label hidden><input name="village" aria-label="村庄名称" maxlength="10" placeholder="给村庄取个名字"></label>
                <output role="status"></output><button type="submit">进入村庄</button>
                <button type="button" id="register">注册账号</button><button type="button" id="local">本机单人</button>
                </form>`
            dialog.oncancel=e=>e.preventDefault()
            dialog.addEventListener('keydown',e=>e.stopPropagation())
            const form=dialog.querySelector('form')!
            const password=form.querySelector<HTMLInputElement>('[name=password]')!
            const village=form.querySelector<HTMLInputElement>('[name=village]')!
            const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!
            const switcher=form.querySelector<HTMLButtonElement>('#register')!
            switcher.onclick=()=>{
                const reg=village.required=!village.required
                village.parentElement!.hidden=!reg;this.game.changed=true
                submit.textContent=reg?'创建村庄':'进入村庄'
                switcher.textContent=reg?'已有账号，登录':'注册账号'
                password.autocomplete=reg?'new-password':'current-password'
                form.querySelector('output')!.textContent=''
            }
            form.querySelector<HTMLButtonElement>('#local')!.onclick=()=>{
                if(this.pending)return
                this.dispose()
                this.game.localMode()
            }
            form.onsubmit=e=>{
                e.preventDefault()
                if(this.pending)return
                const fields=new FormData(form)
                this.act(village.required?'register':'login',{account:fields.get('account'),password:password.value,name:village.value.trim()})
                password.value=''
                submit.disabled=true
                form.querySelector('output')!.textContent='正在连接村庄…'
            }
            document.body.append(dialog)
            dialog.showModal();this.game.changed=true
        }
        dialog.querySelector('output')!.textContent=message
        dialog.querySelector<HTMLButtonElement>('[type=submit]')!.disabled=false
    }
    private restore(p:Player){
        const g=this.game
        g.v=new Village(g.d,p)
        this.orderCount=p.active?.orders.length||0
        this.orderTick=p.active?.ticks||0
        this.finishing=false
        g.effects=[]
        g.home()
        g.resume()
    }
    private async request(op:string,args:Args){
        this.controller=new AbortController()
        const timer=window.setTimeout(()=>this.controller?.abort(),15000)
        try{
            const res=await fetch('/api/game',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
                headers:{'Content-Type':'application/json',...(this.token?{Authorization:'Bearer '+this.token}:{})},
                body:JSON.stringify({...args,op,rev:this.rev}),signal:this.controller.signal})
            if(!res.ok)throw Error('HTTP')
            return await res.json() as Reply
        }finally{window.clearTimeout(timer)}
    }
    act(op:string,args:Args={},done?:()=>void){
        if(this.disposed)return
        if(this.pending){
            if(this.syncing&&!this.queued&&op!=='sync'){
                const rev=this.rev
                this.queued=()=>{
                    if(this.rev===rev||op==='logout')this.act(op,args,done)
                    else this.game.say('进度已更新，请重新操作')
                }
            }
            return
        }
        this.switching=op==='nextOpponent'
        this.syncing=op==='sync'
        this.pending=true
        void this.run(op,args,done)
    }
    private async run(op:string,args:Args,done?:()=>void){
        const g=this.game
        const orders=op==='orders'||op==='finish'
        const recovering=this.lost
        try{
            const r=await this.request(op,args)
            if(this.disposed)return
            this.nextSync=performance.now()+(g.page==='social'?3500:12000)
            if(r.signedOut){
                this.reset()
                this.login(r.error)
                return
            }
            if(r.token)this.remember(r.token)
            const initial=!this.id
            if(r.player&&r.rev&&r.id&&r.now){
                this.lost=false
                this.rev=r.rev
                this.id=r.id
                syncClock(r.now)
                if(r.social)this.social=r.social
                if(r.grants)this.grants=r.grants
                if(initial||recovering||r.error||op==='start'||op==='nextOpponent'||op==='withdraw'||op==='sync'&&r.player.active){
                    this.form?.remove()
                    this.form=undefined
                    this.restore(r.player)
                }else if(op==='orders'){
                    // The renderer can already be several inputs ahead of this acknowledgement.
                    this.orderCount=r.player.active!.orders.length
                    this.orderTick=r.player.active!.ticks
                }else{
                    g.v=new Village(g.d,r.player)
                    if(g.plan?.existing)g.plan.existing=g.active
                    if(op==='finish'){
                        this.finishing=false
                        g.settled(r.player.reports[0])
                    }
                }
            }
            if(r.error){
                if(!this.id)this.login(r.error)
                else if(orders&&!r.player){this.lost=true;this.nextSync=0}
                else g.say(r.error)
            }else done?.()
        }catch{
            if(this.disposed)return
            if(!this.id&&!this.token)this.login('无法连接服务器，请稍后重试')
            else {this.lost=true;this.nextSync=performance.now()+1800}
        }finally{
            this.pending=this.switching=this.syncing=false
            const queued=this.queued
            this.queued=undefined
            if(!this.lost&&this.id)queued?.()
            g.changed=true
        }
    }
    finish(){
        this.finishing=true
        this.update()
    }
    update(){
        if(this.pending||this.disposed||!this.token)return
        if(this.lost){
            if(performance.now()>=this.nextSync)this.act('sync')
            return
        }
        const g=this.game,a=g.battle
        if(a&&!g.replay){
            if(this.finishing||a.applied>this.orderCount||a.applied&&a.tick-this.orderTick>=100){
                this.act(this.finishing?'finish':'orders',{orders:a.m.orders,ticks:a.tick})
            }
        }else if(!a&&!g.plan&&performance.now()>=this.nextSync)this.act('sync')
    }
    refresh(){this.nextSync=0}
}
