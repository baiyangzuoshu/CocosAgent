import { createResources,startViewGame } from '@cocos/runtime/web'
import { isBundle } from './runtime/game-context'
import { Board } from './view'
import { Paint,type Packs } from './ui'
import { Campaign,clamp,main,newSave,saveKey,type Source,type War,type Row } from './model'
import { fit,size,gold,paper,red,green,muted,wrap } from './layout'
import { Battle,placement } from './battle'
import { Fight } from './fight'
import { manage } from './manage'

const resources=createResources({views:{Board}})
async function load(key:string):Promise<unknown>{
    const file='public/'+key+'.json'
    const url=window.cocosFiles?.[file]
    if(!url)return (await resources.asset(key,cc.JsonAsset)).json
    // Large embedded tables should not pass through the browser's data URL fetch pipeline.
    const raw=atob(url.slice(url.indexOf(',')+1))
    if(key!=='campaign'&&key!=='entry')return JSON.parse(raw)
    const bytes=new Uint8Array(raw.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
    return JSON.parse(new TextDecoder().decode(bytes))
}
let session:Game
type Route='login'|'lord'|'world'|'select'|'deploy'|'combat'|'result'|'heroes'|'bag'|'tasks'|'sign'|'shop'|'options'|'forge'|'recruit'|'codex'
export type { Game }
class Game {
    route:Route='login'
    war!:War
    c!:Campaign
    preview=newSave()
    mode=0
    page=0
    hero=7
    choice=7
    team:number[]=[]
    center={x:3515,y:1600}
    selected=153
    battle?:Fight
    prize?:ReturnType<Campaign['reward']>
    tab=0
    item=0
    notice=''
    loading=false
    popup=''
    toastTimer=0
    audio=new Audio()
    track=''
    token=0
    cityOnly=false
    start:cc.Node
    constructor(public lords:Record<number,Row>,public p:Paint){
        this.start=p.board.getChildByName('Start')!
        try{
            const raw=localStorage.getItem(saveKey)
            if(raw){
                const s=JSON.parse(raw)
                if(s.version===1&&this.lords[s.lord])this.preview=s
            }
        }catch{ /* Campaign handles storage errors without overwriting an invalid slot. */ }
        this.start.on('click',()=>{
            if(this.route!=='login'||this.loading)return
            this.play('Se01')
            if(this.s.lord)void this.enter()
            else this.go('lord')
        })
        p.press=()=>this.play('Se00')
    }
    get s(){return this.c?.save||this.preview}
    async enter(){
        if(this.loading)return
        this.loading=true
        this.render()
        try{
            const packs=this.p.packs
            const [raw]=await Promise.all([load('campaign'),...['interface','portraits','heads','fields','world','cities','items','skills'].map(async k=>{
                packs[k]=await load(k) as Record<string,string>
            })])
            const c=new Campaign(raw as Source)
            if(!c.save.lord)c.choose(this.choice)
            this.c=c
            this.war=c.levels[c.save.current]
            this.selected=this.s.city
            this.focus(this.selected)
            await Promise.all(['world/2_4','court','Battle_bg','Main_haed_bg','heads/'+this.lords[this.s.lord].face_id,
                'Main_add_bg','Main_icon_task','Main_icon_dungeon','Main_icon_hero','Public_btn_close','Main_btn_function_bg',
                'cities/200','cities/180','lock','sigh','1_1'].filter(k=>this.p.get(k)).map(k=>this.p.load(k)))
        }catch{
            this.loading=false
            this.toast('载入失败，请重试')
            return
        }
        this.loading=false
        const pending=this.s.pending
        if(pending){
            if(!this.c.levels[pending.war])return this.toast('无法读取未完成战役，已保留原存档')
            this.war=this.c.levels[pending.war]
            this.team=pending.team
            return this.begin(true)
        }
        this.go('world')
    }
    play(name:string){
        const file=this.p.get(name)
        if(!this.s.sound||!file)return
        const fx=new Audio(file)
        fx.volume=.36
        void fx.play().catch(()=>{})
    }
    music(){
        const track=this.route==='combat'?'bg3':this.route==='result'?'bg4':'bg2'
        if(!this.s.music||!this.c||this.route==='login'){this.audio.pause();return}
        if(this.track!==track){
            this.track=track
            this.audio.src=this.p.get(track)
            this.audio.loop=true
            this.audio.volume=.22
        }
        if(this.audio.paused)void this.audio.play().catch(()=>{})
    }
    focus(id:number){
        const c=this.c.cities[id]
        if(c?.x>=0)this.center={x:clamp(c.x+45,480,6144-480),y:clamp(c.y+35,270,4096-270)}
    }
    go(route:Route){
        if(!isBundle&&(this.route==='login'||this.route==='lord')&&route==='world')cc.game.setFrameRate(60)
        this.route=route
        this.tab=0;this.item=0;this.notice='';this.popup='';this.page=0
        this.token++
        this.c?.refill()
        this.music()
        this.render()
    }
    toast(s:string){
        this.notice=s
        this.render()
        clearTimeout(this.toastTimer)
        this.toastTimer=window.setTimeout(()=>{if(this.notice===s){this.notice='';this.render()}},1900)
    }
    title(s:string){
        const p=this.p
        p.image('court',480,270,960,720)
        p.box(480,270,960,540,'rgba(13,9,11,.37)')
        p.image('Public_title_bg_01',480,37,357,55)
        p.text(s,480,35,26,gold,315)
        if(this.route!=='deploy')this.close()
    }
    close(fn:()=>void=()=>this.go('world'),x=917,y=38){
        const p=this.p
        p.click(p.image('Public_btn_close',x,y,46,46,p.layer,'Back'),fn)
    }
    arrows(total:number,count:number,y=480){
        const p=this.p,max=Math.ceil(total/count)
        if(max<=1)return
        p.text((this.page+1)+' / '+max,480,y,17,paper)
        p.click(p.image('Head_arrow_left',414,y,27,34,p.layer,'Previous'),()=>{this.page=(this.page+max-1)%max;this.render()})
        p.click(p.image('Head_arrow_right',546,y,27,34,p.layer,'Next'),()=>{this.page=(this.page+1)%max;this.render()})
    }
    render(){
        const p=this.p
        p.reset()
        this.start.active=this.route==='login'
        this.p.board.getChildByName('Brand')!.active=this.start.active
        p.layer.name=this.route
        switch(this.route){
            case 'login':this.login();break
            case 'lord':this.lord();break
            case 'world':this.world();break
            case 'select':this.select();break
            case 'deploy':this.deploy();break
            case 'combat':this.battle!.draw();break
            case 'result':this.result();break
            default:manage(this)
        }
        if(this.loading){
            const mask=p.box(480,270,960,540,'rgba(10,5,3,.62)')
            mask.on('touchstart',()=>{})
            p.text(this.route==='deploy'?'正在布置战场…':'正在载入山河图…',480,270,24,gold)
        }
        const msg=this.c?.unreadable?'存档不可读取，本次进度不会覆盖原档':this.c?.unsaved?'未能保存进度，请检查浏览器存储':this.notice
        if(msg){
            p.box(480,414,Math.min(880,80+msg.length*19),41,'rgba(22,11,8,.94)','#a97a48',5)
            p.text(msg,480,413,18,gold,830)
        }
    }
    login(){
        const p=this.p
        p.image('Login_bg',480,270,960,720)
        p.image('Login_bg01',480,364,450,40)
        p.text(this.s.pending?'未完战役　·　第 '+(this.s.pending.position?.round||1)+' 回合':this.s.lord?'本地存档　'+this.lords[this.s.lord].name+'　Lv.'+this.s.lv:'本地单机　·　黄巾之乱',480,362,18,paper)
        p.image('UI_Public_btn_01',480,421,246,64)
        p.text(this.s.lord?'继续征战':'进入游戏',480,418,28,'#fff0af',204,p.layer,'#722707')
        p.box(480,521,960,38,'rgba(20,9,6,.68)')
        p.text('抵制不良游戏　拒绝盗版游戏　注意自我保护　谨防受骗上当　适度游戏益脑　沉迷游戏伤身　合理安排时间　享受健康生活',480,521,13,'#ebddc7',935)
    }
    lord(){
        const p=this.p
        p.image('siege',480,270,960,720)
        p.image('Public_title_bg_01',480,42,380,60)
        p.text('选择主公',480,40,29,gold)
        for(const [i,id] of [7,8,9].entries()){
            const h=this.lords[id],x=220+260*i,on=this.choice===id
            const card=p.group('Lord'+id,x,255,226,335)
            p.box(113,167,226,335,on?'#6a3c20':'#231a18',on?'#ffe8a5':'#a57a54',8,card)
            p.image('Hero_card0'+[4,3,2][i],113,167,224,332,card)
            p.image('portraits/'+h.face_id,113,145,220,275,card)
            p.box(113,272,212,101,'#211512e8','#7e5136',4,card)
            p.text(['蜀','魏','吴'][i]+' · '+h.name,113,243,25,on?gold:paper,210,card)
            p.text('武力 '+h.atk+'   统帅 '+h.def+'   智力 '+h.ints,113,278,15,paper,202,card)
            p.text('生命 '+h.hp+'      策略 '+h.mp,113,303,15,muted,200,card)
            if(on)p.image('Public_icon_select',113,167,248,358,card)
            p.click(card,()=>{this.choice=id;this.render()})
        }
        p.button('Confirm','起兵讨贼',480,478,200,()=>void this.enter(),1,54)
    }
    world(){
        const p=this.p,c=this.c,s=this.s
        const open=c.liveCities()
        const group=p.group('Map')
        const {x,y}=this.center
        for(let i=0;i<4;i++)for(let j=0;j<6;j++){
            const u=j*1024+992-x,v=i*1024+782-y
            if(u>-570&&u<1530&&v>-570&&v<1110)p.image('world/'+(i+1)+'_'+(j+1),u,v,1025,1025,group)
        }
        const cities:{city:Row,x:number,y:number}[]=[]
        for(const r of c.data.net_map_city){
            const k='cities/'+r.img
            if(!p.get(k)||r.x<0)continue
            const cx=480+r.x-x+41,cy=270+r.y-y+22
            if(cx<-115||cx>1075||cy<-100||cy>640)continue
            const active=open.has(r.id)
            const node=p.image(k,cx,cy,82,49,group,'City'+r.id)
            if(!active)node.opacity=220
            if(this.selected===r.id){
                const glow=p.image('1_1',cx,cy,112,76,group)
                cc.tween(glow).to(.68,{scale:1.13}).to(.68,{scale:1}).union().repeatForever().start()
            }
            p.text(r.name,cx,cy-32,16,active?gold:paper,118,group)
            if(!active)p.image('lock',cx+28,cy+7,20,24,group)
            else if(c.groups[0].some(v=>v.city_id===r.id&&!s.clear[v.warid]))p.image('sigh',cx+32,cy-18,19,29,group)
            cities.push({city:r,x:cx,y:cy})
        }
        p.touch(group,(dx,dy)=>{
            this.center={x:clamp(this.center.x-dx,480,5664),y:clamp(this.center.y-dy,270,3826)}
            group.setPosition(x-this.center.x,this.center.y-y)
            const dxMap=x-this.center.x,dyMap=y-this.center.y
            for(let i=0;i<4;i++)for(let j=0;j<6;j++){
                const u=j*1024+992-x,v=i*1024+782-y
                const tile=(i+1)+'_'+(j+1)
                if(u+dxMap>-560&&u+dxMap<1520&&v+dyMap>-560&&v+dyMap<1100&&!group.getChildByName('world-'+tile)){
                    p.image('world/'+tile,u,v,1025,1025,group).setSiblingIndex(0)
                }
            }
        },pt=>{
            const hit=cities.filter(t=>Math.abs(t.x-pt.x)<46&&Math.abs(t.y-pt.y+8)<37)
                .sort((a,b)=>Math.hypot(pt.x-a.x,pt.y-a.y)-Math.hypot(pt.x-b.x,pt.y-b.y))[0]?.city
            if(!hit)return
            if(!open.has(hit.id))return this.toast(hit.name+'尚未开放，请先攻克相邻城池')
            const list=c.groups[0].filter(w=>w.city_id===hit.id)
            if(!list.length)return this.toast('该城暂无战役')
            this.selected=s.city=hit.id
            this.focus(hit.id)
            this.pick(list.find(w=>!c.locked(w)&&!s.clear[w.warid])||list[0],true)
        },()=>this.render())
        p.box(480,22,960,44,'rgba(24,14,11,.78)','#71422c')
        p.image('Main_haed_bg',143,36,240,57)
        p.head(c.heroes[s.lord].face_id,49,44,72)
        p.text(c.heroes[s.lord].name,128,24,21,gold)
        p.text('Lv.'+s.lv,207,24,16)
        p.bar(158,46,139,9,s.xp/c.data.net_user_lv[s.lv-1].next_lv_exp,'#61cafb')
        for(const [i,[asset,val]] of [['icon_forage',s.food],['icon_coin',s.gold],['icon_gold',s.jade]].entries()){
            const x=325+161*i
            p.image('Main_add_bg',x+22,21,141,28)
            p.image(String(asset),x-39,20,39,38)
            p.text(val,x+27,20,17,paper)
        }
        const shortcut=(route:Route,id:string,label:string,x:number,y:number,key:string,fn?:()=>void)=>{
            const n=p.group(id,x,y,82,79)
            p.image('Main_btn_function_bg',41,34,66,66,n)
            p.image('Main_icon_'+key,41,31,57,57,n)
            p.text(label,41,62,17,paper,79,n)
            p.click(n,fn||(()=>{this.hero=s.lord;this.go(route)}))
        }
        shortcut('options','Options','设置',910,83,'set')
        shortcut('tasks','Tasks','任务',823,83,'task')
        shortcut('sign','Sign','签到',736,83,'signin')
        p.box(480,523,960,34,'rgba(21,11,8,.74)')
        const tabs: [Route,string,string,string][]=[['heroes','Heroes','武将','hero'],['bag','Bag','军备','equipment'],['forge','Forge','锻造','forge'],['shop','Shop','商店','shop'],['recruit','Recruit','招募','Welfare'],['codex','Codex','图鉴','weapon']]
        tabs.forEach(([route,id,label,asset],i)=>shortcut(route,id,label,53+i*86,492,asset))
        shortcut('select','Modes','副本',658,488,'dungeon',()=>{this.pick(c.groups[1][0])})
        const current=c.levels[s.current]||c.groups[0][0]
        p.box(830,464,217,137,'rgba(39,21,13,.88)','#cf9450',10)
        p.text((c.cities[current.city_id]?.name||current.mode)+' · '+c.title(current),830,422,18,gold,202)
        p.button('Campaign','征　战',830,481,178,()=>this.pick(current),1,61)
        if(!s.wins){
            p.box(480,359,470,40,'rgba(19,13,8,.78)','#ad8050',4)
            p.text('主公，点选城池或点击「征战」，前往颍川平定黄巾。',480,358,17,gold,450)
        }
    }
    pick(w:War,cityOnly=false){
        this.mode=this.c.modes.indexOf(w.mode)
        this.war=w
        this.cityOnly=cityOnly
        this.go('select')
        this.page=Math.max(0,Math.floor(this.list().indexOf(w)/6))
        if(this.page)this.render()
    }
    list(){
        const group=this.c.groups[this.mode]
        return this.cityOnly?group.filter(w=>w.city_id===this.selected):group
    }

    select(){
        const {p,c,s,war:w}=this
        this.title('关卡选择')
        const list=this.list()
        const open=c.liveCities()
        c.modes.forEach((name,i)=>{
            p.button('Mode'+i,name,93,87+i*39,133,()=>{this.mode=i;this.page=0;this.cityOnly=false;this.war=c.groups[i][0];this.render()},this.mode===i?1:3,36)
        })
        p.panel(347,294,352,443)
        list.slice(this.page*6,this.page*6+6).forEach((row,i)=>{
            const on=row===w,stars=s.clear[row.warid],locked=c.locked(row,open)
            const n=p.group('War'+row.warid,347,114+i*62,322,56)
            p.box(161,28,322,55,on?'#76472b':'#302420',on?'#e3b25d':'#5f4631',5,n)
            const cid=c.cities[row.city_id]
            p.text(this.mode===0&&cid?cid.name:'第 '+(i+1+this.page*6)+' 战',48,27,15,muted,76,n)
            p.text(c.title(row),168,26,18,on?gold:paper,145,n)
            if(locked)p.image('Public_lock',282,27,20,24,n)
            else if(stars)for(let j=0;j<stars;j++)p.image('icon_star',256+j*22,27,22,22,n)
            else p.text('Lv.'+(row.enemy_lv||1),280,27,15,green,65,n)
            p.click(n,()=>{this.war=row;this.render()})
        })
        if(list.length>6){
            const max=Math.ceil(list.length/6)
            p.text((this.page+1)+' / '+max,347,481,18)
            for(const n of [-1,1])p.click(p.image('Head_arrow_'+(n>0?'right':'left'),347+84*n,481,26,32,p.layer,n===1?'Next':'Previous'),()=>{
                this.page=(this.page+n+max)%max;this.war=list[this.page*6];this.render()
            })
        }else p.button('All','全部关卡',347,478,176,()=>this.pick(w),3,40)
        p.panel(732,294,396,443)
        p.image('Battle_bg',732,158,368,143)
        const hero=c.data.net_hero_list.find(a=>a.name===w.name)
        if(hero)p.image('portraits/'+hero.image_hid,841,157,115,144)
        p.text(c.title(w),hero?678:732,135,25,gold,hero?215:338)
        p.text('敌军 Lv.'+(w.enemy_lv||1)+'    '+(w.round||30)+' 回合',hero?678:732,178,16,paper,205)
        wrap(w.describe||w.name||w.name_part,21).slice(0,3).forEach((t,i)=>p.text(t,732,250+i*22,16,paper,355))
        const cs=c.conditions(w)
        if(cs.length)cs.slice(0,3).forEach((r,i)=>{p.image('icon_star',574,322+23*i,18,18);p.text(r.describe,738,322+23*i,15,gold,310)})
        else p.text('出战上限  '+(w.number_battle||placement(w).length||1)+' 人',732,344,17,gold)
        const drops=c.drops(w)
        p.text('铜钱 +'+(w.gold||0)+'    武将经验 +'+(w.hExp||0),732,395,16,green)
        p.text(drops.length?'掉落　'+drops.slice(0,3).map(d=>d.txt).join('  '):w.mode,732,420,15,muted,355)
        const lock=c.locked(w)
        const sweep=s.clear[w.warid]===3&&!lock
        if(sweep)p.button('Sweep','扫荡 ×1',641,469,146,()=>{
            const party=c.arrange(w,this.limit())
            this.toast(c.sweep(w,party))
        },3,50)
        p.button('Deploy',lock?'尚未解锁':'布　阵',sweep?812:732,469,sweep?154:186,()=>lock?this.toast(lock):this.prepare(w),lock?3:1,55)
    }
    prepare(w:War){
        this.war=w
        this.team=this.c.arrange(w,this.limit())
        this.go('deploy')
    }
    limit(){
        const n=placement(this.war).length
        return Math.max(1,Math.min(n||16,this.war.number_battle||n||5))
    }
    deploy(){
        const {p,war:w,c,team}=this
        const {fixed,available,info}=c.formation(w)
        const remove=(i:number)=>{
            if(fixed.includes(team[i]))return this.toast(c.heroes[team[i]].name+'是本战指定武将')
            team.splice(i,1)
            this.render()
        }
        this.title('布　阵')
        this.close(()=>this.pick(w),917,38)
        p.panel(480,284,904,421)
        p.image('Battle_bg',255,224,426,267)
        p.text(c.title(w),255,120,24,gold,400)
        
        const cols=Math.min(5,Math.max(2,this.limit()))
        const rows=Math.ceil(this.limit()/cols)
        for(let i=0;i<this.limit();i++){
            const id=team[i],x=255+(i%cols-(cols-1)/2)*76,y=244+(Math.floor(i/cols)-(rows-1)/2)*Math.min(77,183/rows)
            const tile=p.group('Slot'+i,x,y,64,64)
            p.box(32,32,61,61,'#191514c9','#ffda83',4,tile)
            if(id){
                p.head(c.heroes[id].face_id,32,32,60,tile,this.s.heroes[id].star)
                p.text(c.heroes[id].name,32,54,14,paper,60,tile)
                if(fixed.includes(id))p.text('必',7,8,16,gold,24,tile)
                p.click(tile,()=>remove(i))
            }else p.text('＋',32,32,29,muted,40,tile)
        }
        p.text('出战武将  '+team.length+' / '+this.limit()+'       敌军  '+(w.enemy_num||'未知'),255,385,18,gold)
        p.text('粮草  '+this.s.food+'    本次消耗  '+this.cost(),255,419,17,paper)
        p.text(info||(fixed.length?'本战指定　'+fixed.map(id=>c.heroes[id].name).join('、'):'点选右侧武将上阵，点击阵位撤下'),255,455,15,muted,410)
        p.text('我军武将',685,109,21,gold)
        const roster=available
        roster.slice(this.page*12,this.page*12+12).forEach((id,i)=>{
            const u=c.heroes[id],h=this.s.heroes[id],selected=team.indexOf(id)
            const n=p.group('Pick'+id,548+i%4*93,168+Math.floor(i/4)*91,84,84)
            p.head(u.face_id,42,32,64,n,h.star)
            p.text(u.name+' '+h.lv,42,74,15,paper,83,n)
            if(selected>=0){
                p.image('Battle_hint',42,36,65,38,n)
                p.text(selected+1,67,5,14,gold,22,n)
            }
            p.click(n,()=>{
                if(selected>=0)return remove(selected)
                else if(team.length<this.limit())team.push(id)
                else return this.toast('上阵人数已满')
                this.render()
            })
        })
        if(roster.length>12)p.button('More','换页',877,109,68,()=>{this.page=(this.page+1)%Math.ceil(roster.length/12);this.render()},3,34)
        p.button('Sort','推荐布阵',576,442,145,()=>{this.team=c.arrange(w,this.limit(),roster.sort((a,b)=>this.s.heroes[b].lv-this.s.heroes[a].lv));this.render()},3)
        p.button('Fight','出　征',791,441,204,()=>void this.begin(),1,59)
    }
    cost(){return (this.war.vitality??1)*this.team.length}
    async begin(resume=false){
        if(this.loading)return
        this.c.refill()
        if(!this.team.length)return this.toast('请至少选择一名武将')
        if(!resume&&this.s.food<this.cost())return this.toast('粮草不足，可前往商店补充')
        const pack=this.p.packs.fields[this.war.map]
        this.loading=true;this.render()
        try{
            const groups=['units','effects',pack]
            await Promise.all(groups.map(async k=>{if(!this.p.packs[k])this.p.packs[k]=await load(k) as Record<string,string>}))
            const b=new Battle(this.c,this.war,this.team.slice())
            if(resume&&this.s.pending?.position)b.restore(this.s.pending.position)
            if(!b.enemies.length||!b.live.length||b.outcome)throw Error('当前关卡的特殊出战脚本尚未支持')
            await this.p.load(pack+'/'+this.war.map)
            this.prize=undefined
            this.battle=new Fight(this,b)
            if(!resume){
                this.s.team=this.team.slice();this.s.food-=this.cost()
                this.s.pending={war:this.war.warid,team:this.team.slice()}
                this.c.persist()
            }
        }catch(e){
            this.loading=false
            return this.toast(e instanceof Error?e.message:'战役资源不可用')
        }
        this.loading=false
        this.go('combat')
    }
    async finish(){
        if(this.route!=='combat'||this.battle!.running)return
        const fight=this.battle!,b=fight.b
        fight.running=true
        delete this.s.pending
        if(b.outcome==='win'){
            this.prize=this.c.reward(this.war,b.team,b.stars(),b.join,[...b.flags])
            this.selected=this.s.city
            this.focus(this.selected)
        }else this.c.persist()
        const keys=['siege','Result_title_'+(this.prize?'win':'lose'),'icon_star','UI_Public_btn_01','UI_Public_btn_03','UI_Public_frame01']
        for(const id of this.prize?.obtained||[])keys.push('heads/'+this.c.heroes[id].face_id)
        for(const id of this.prize?.loot||[])keys.push('items/'+this.c.items[id].image_id)
        await Promise.allSettled(keys.filter(k=>this.p.get(k)).map(k=>this.p.load(k)))
        if(this.route==='combat'&&this.battle===fight)this.go('result')
    }
    result(){
        const {p,prize:r,war:w,c}=this,b=this.battle!.b
        p.image('siege',480,270,960,720)
        p.panel(480,278,682,448)
        p.image('Result_title_'+(r?'win':'lose'),480,80,488,96)
        p.text(c.title(w)+'　·　第 '+Math.min(b.round,b.maxRound)+' 回合',480,151,22,gold)
        if(r){
            for(let i=0;i<3;i++)p.image('icon_star',410+70*i,i===1?200:209,60,60).opacity=i<r.stars?255:56
            p.text('铜钱 +'+(w.gold||0)+'      主公经验 +'+(w.user_exp||0)+'      武将经验 +'+(w.hExp||0),480,259,19,green)
            p.text(r.obtained.length?'武将加入　'+r.obtained.map(id=>c.heroes[id].name).join('、'):'战利品',480,300,22,gold,585)
            const drops=[...r.obtained.map(id=>({key:'heads/'+c.heroes[id].face_id,name:c.heroes[id].name})),
                ...r.loot.map(id=>({key:'items/'+c.items[id].image_id,name:c.items[id].name+(r.amounts[id]>1?' ×'+r.amounts[id]:'')}))].slice(0,6)
            drops.forEach(({key,name},i)=>{
                const x=480+(i-(drops.length-1)/2)*99
                p.box(x,354,62,62,'#483321','#cd9952',5)
                p.image(key,x,354,58,58)
                p.text(name,x,398,14,paper,95)
            })
            if(!drops.length)p.text('战斗经验已分配给出征武将',480,360,18)
        }else{
            p.text(b.reason||'全军撤退',480,239,24,red,578)
            p.text('提升武将等级、强化装备，或调整出战阵容再试。',480,317,17,paper,570)
        }
        p.button('Home','返回主城',363,453,169,()=>this.go('world'),3,51)
        p.button('Advance',r?.next?'下一战':'再次出征',598,453,169,()=>this.prepare(r?.next||w),1,51)
    }
}
startViewGame({
    scene:'ZhanQi',view:'Board',fit,size,resources,pauseOnHide:true,
    snapshot:()=>({route:session?.route,war:session?.war?.warid||session?.s.current,round:session?.battle?.b.round,wins:session?.s.wins}),
    async setup(board){
        // The title and lord cards are static. Avoid continuously resampling two full-screen layers.
        if(!isBundle)cc.game.setFrameRate(12)
        const entry=await load('entry') as {heroes:Record<number,Row>} & Packs
        const packs:Packs={interface:entry.interface,portraits:entry.portraits}
        const p=new Paint(board,packs)
        await Promise.all(['Login_bg','UI_Public_btn_01','Login_bg01','siege','portraits/803','portraits/804','portraits/805'].map(k=>p.load(k)))
        session=new Game(entry.heroes,p)
        session.render()
    }
})
