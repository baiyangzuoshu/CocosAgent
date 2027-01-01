import type { BattleSave } from './battle'
export type Row = Record<string, any>
export type Command = [number, any]
export interface War extends Row {
    warid:number, city_id:number, map:number, name:string, name_part:string, mode:string,
    script: Command[][][], round:number, enemy_lv:number, number_battle:number
}
export type Table = Record<string,Row[]>
export type Source = { maps:Record<number,number[][]>, wars:War[] } & Table
export const ids = (s:unknown) => String(s || '').split(/[&|,]/).map(Number).filter(n=>n>0)
export const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(v,max))
export const main='征战天下'
export const saveKey='zqsg.sim.v1'
export type Hero={lv:number,xp:number,star:number,slots:number[],up:number[]}
export function enlist(star=1):Hero {return {lv:1,xp:0,star,slots:[0,0],up:[0,0]}}
function newDay(){
    return {date:new Date().toDateString(),counts:{} as Record<number,number>,claimed:[] as number[],points:0,boxes:[] as number[],free:true,
        sweeps:{} as Record<number,number>}
}
function weighted<T>(list:T[],weight:(item:T)=>number):T{
    let roll=Math.random()*list.reduce((sum,item)=>sum+weight(item),0)
    return list.find(item=>(roll-=weight(item))<0)||list[0]
}
export interface Save {
    version:1, lord:number, lv:number, xp:number, gold:number, jade:number, food:number, stamp:number,
    heroes:Record<number,Hero>, inventory:Record<number,number>, clear:Record<number,number>, flags:number[],
    wins:number, tasks:number[], team:number[], sign:string, signs:number, current:number, city:number,
    music:boolean,sound:boolean,speed:number,grid:boolean,daily:ReturnType<typeof newDay>,xpPool:number,month:string,days:number[]
    victories:Record<number,number>,dropHistory:Record<number,{hits:number,misses:number}>
    pending?:{war:number,team:number[],position?:BattleSave}
}
export function newSave():Save {
    return {version:1,lord:0,lv:1,xp:0,gold:1500,jade:100,food:100,stamp:Date.now(),heroes:{},inventory:{1:1,103:1},
        clear:{},flags:[],wins:0,tasks:[],team:[],sign:'',signs:0,current:100,city:153,
        music:true,sound:true,speed:1,grid:false,daily:newDay(),xpPool:0,month:'',days:[],victories:{},dropHistory:{}}
}
function index(list:Row[],key:string):Record<number,Row>{return Object.fromEntries(list.map(x=>[x[key],x]))}
class Tables { constructor(public data:Source){} }
export class Campaign extends Tables {
    save=newSave()
    unsaved=false
    unreadable=false
    heroes=index(this.data.dic_hero,'hid')
    book=index(this.data.net_hero_list,'hid')
    job=index(this.data.dic_job,'jobid')
    items=index(this.data.dic_item,'good_id')
    cities=index(this.data.net_map_city,'id')
    skills=index(this.data.dic_skill,'skid')
    effects=index(this.data.effects,'id')
    learns=index(this.data.net_hero_skill,'skillid')
    steps=index(this.data.dic_jobWalk,'id')
    grounds=index(this.data.dic_jobTerrain,'id')
    ranges=index(this.data.dic_atk_se,'atkid')
    splash=index(this.data.dic_mp_se,'mpid')
    equip=index(this.data.dic_jobItem,'id')
    requires=index(this.data.net_war_premise,'id')
    formations=index(this.data.net_war_hero,'warid')
    levels=index(this.data.wars,'warid') as Record<number,War>
    modes=Array.from(new Set(this.data.wars.map(w=>w.mode)))
    groups=this.modes.map(mode=>this.data.wars.filter(w=>w.mode===mode))
    growth=new Map(this.data.net_hero_grown.map(x=>[x.hid*10+x.quality,x]))
    constructor(data: Source) {
        super(data)
        try {
            const raw=localStorage.getItem(saveKey)
            if(raw){
                const old=JSON.parse(raw)
                if(old.version!==1 || !this.levels[old.current] || (old.lord && !old.heroes[old.lord])) throw Error('version')
                this.save={...this.save,...old,daily:{...this.save.daily,...old.daily}}
            }
        } catch {this.unreadable=true}
        this.markLord()
        this.refill()
    }
    refill(){
        const s=this.save,ticks=Math.floor((Date.now()-s.stamp)/300000)
        this.refreshDay()
        if(ticks>0){s.food=Math.max(s.food,Math.min(100,s.food+ticks));s.stamp+=ticks*300000}
    }
    refreshDay(){
        const s=this.save,now=new Date(),month=now.getFullYear()+'-'+(now.getMonth()+1)
        if(s.daily.date!==now.toDateString())s.daily=newDay()
        if(s.month!==month){s.month=month;s.days=s.sign===now.toDateString()?[now.getDate()]:[]}
        return s.daily
    }
    progress(type:number,n=1){
        const counts=this.refreshDay().counts
        counts[type]=(counts[type]||0)+n
    }
    dailyTasks(){
        const day=this.refreshDay()
        const types=[2,16,6,7,11,12,13,4,1,3]
        const tasks=[]
        for(const type of types){
            for(const task of this.data.net_task_day){
                if(task.order===1||task.open_vip_lower>0||day.claimed.includes(task.id))continue
                const r=this.data.net_task_case.find(x=>x.case===task.case)!
                if(r.type!==type||(type===2&&r.effe!=='99&'))continue
                const value=day.counts[type]||0
                tasks.push({task,desc:r.info.replace('%s-%s','任意'),value,total:r.num,ready:value>=r.num})
                break
            }
        }
        return tasks.sort((a,b)=>Number(b.ready)-Number(a.ready))
    }
    claimTask(id:number){
        const match=this.dailyTasks().find(t=>t.task.id===id)
        if(!match?.ready)return '任务尚未完成'
        const {task}=match,s=this.save
        s.daily.claimed.push(id)
        s.daily.points+=task.lively
        s.xpPool+=task.exp_add
        s.gold+=task.gold
        this.give(ids(task.box)[0],ids(task.num)[0]||1)
        this.persist()
        return '获得活跃度 '+task.lively+'、武将经验 '+task.exp_add+'、铜钱 '+task.gold
    }
    signIn(){
        this.refreshDay()
        const s=this.save,today=new Date()
        if(s.sign===today.toDateString())return '今日已签到'
        const r=this.data.calendar.find(row=>row.month===today.getMonth()+1&&row.date===s.days.length+1)
        if(!r)return '当日没有签到配置'
        this.give(r.goodsID,r.count)
        s.sign=today.toDateString()
        s.days.push(today.getDate())
        s.signs++
        this.persist()
        return '签到获得 '+this.items[r.goodsID].name+' ×'+r.count
    }
    draw(premium:boolean){
        const s=this.save,day=this.refreshDay()
        const price=this.data.draw_hero_sys[0].price
        if(premium){
            if(!s.inventory[10004])return '需要一枚聚将令，可从签到获得'
            s.inventory[10004]--
        }else{
            if(!day.free&&s.gold<price)return '铜钱不足'
            if(!day.free)s.gold-=price
            day.free=false
            this.progress(13)
        }
        const pool=premium?this.data.zzz_net_draw_yb_hero:[...this.data.zzz_net_draw_gold_hero,...this.data.zzz_net_draw_gold_goods]
        const r=weighted(pool,row=>premium?row.YbWeight:row.goldWeight)
        const num=r['num'+weighted([1,2,3],i=>r['odd'+i])]
        this.give(r.goodsID,num)
        this.persist()
        return '聚将获得 '+this.items[r.goodsID].name+' ×'+num
    }
    openChest(id:number){
        const rows=this.data.zzz_openGoods.filter(r=>r.item===id)
        if(!rows.length||!this.save.inventory[id])return '没有可打开的宝箱'
        const drops=rows.filter(r=>r.open_type===1||(r.open_type===2&&Math.random()*100<r.odds))
        const pool=rows.filter(r=>r.open_type===3)
        if(pool.length)drops.push(weighted(pool,r=>r.odds))
        this.save.inventory[id]--
        const rewards=new Map<number,number>()
        for(const r of drops){
            let k=r.goods_id
            if(k>=1997&&k<=1999)k=weighted(this.data.zzz_net_draw_gold_hero.filter(t=>t.color===k-1995),t=>t.goldWeight).goodsID
            rewards.set(k,(rewards.get(k)||0)+r.count)
            this.give(k,r.count)
        }
        this.persist()
        return '获得 '+[...rewards].map(([k,n])=>this.items[k].name+' ×'+n).join('、')
    }
    compose(id:number){
        const r=this.data.net_item_compose.find(o=>o.good_id===id)
        if(!r||!(this.save.inventory[id]>=r.number))return '碎片数量不足'
        this.save.inventory[id]-=r.number
        this.give(r.result_id)
        this.persist()
        return '合成 '+this.items[r.result_id].name
    }
    persist(){
        if(this.unreadable)return
        try{localStorage.setItem(saveKey,JSON.stringify(this.save));this.unsaved=false}
        catch{this.unsaved=true}
    }
    choose(id:number){
        const s=this.save
        s.lord=id
        this.markLord()
        this.recruit(id)
        s.team=[id]
        this.persist()
    }
    private markLord(){
        // S1 writes 9001, 9002 or 9003 at the three lord selection branches.
        const id=this.save.lord
        if(id>=7&&id<=9&&!this.save.flags.includes(8994+id))this.save.flags.push(8994+id)
    }
    recruit(id:number){
        const s=this.save
        if(!this.heroes[id]||s.heroes[id])return false
        s.heroes[id]=enlist(this.book[id]?.quality||1)
        const v=this.book[id]?.var
        if(v && !s.flags.includes(v))s.flags.push(v)
        return true
    }
    roster(){return Object.keys(this.save.heroes).map(Number).sort((a,b)=>a===this.save.lord?-1:b===this.save.lord?1:a-b)}
    formation(w:War){
        const r=this.formations[w.warid]
        const allow=ids(r?.allow_hid),avoid=ids(r?.avoid_hid)
        // A hero recruited by this encounter may be listed as fixed before joining.
        const fixed=[...new Set(ids(r?.fix_hid))].filter(id=>this.save.heroes[id])
        const available=this.roster().filter(id=>fixed.includes(id)||(!avoid.includes(id)&&(!allow.length||allow.includes(id))))
        const info=r?.info&&r.info!=='null'?r.info:''
        return {fixed,available,info}
    }
    arrange(w:War,limit:number,preferred=this.save.team){
        const {fixed,available}=this.formation(w)
        return [...new Set([...fixed,...preferred,...available])].filter(id=>available.includes(id)).slice(0,limit)
    }
    liveCities(){
        const c=new Set([153,2000])
        for(const id of Object.keys(this.save.clear)){
            const w=this.levels[+id]
            if(w?.mode!==main)continue
            c.add(w.city_id)
            for(const n of ids(this.cities[w.city_id]?.adjoin))c.add(n)
        }
        return c
    }
    locked(w:War,open=this.liveCities()):string {
        if(w.mode!==main || this.save.clear[w.warid])return ''
        if(!open.has(w.city_id) && this.cities[w.city_id]?.type===1)return '请先攻克相邻城池'
        const req=this.requires[w.premise]
        const pre=ids(req?.p_warid).find(id=>this.levels[id]&&!this.save.clear[id])
        if(pre)return '请先通过「'+this.title(this.levels[pre])+'」'
        const need=ids(req?.hid).filter(id=>this.book[id]&&!this.save.heroes[id])
        if(need.length)return '需要招募'+need.map(id=>this.heroes[id].name).join('、')
        if(!this.formation(w).available.length)return '没有符合出阵条件的武将'
        return ''
    }
    next(w:War){
        const list=this.groups[this.modes.indexOf(w.mode)]
        const open=this.liveCities()
        const i=list.indexOf(w)
        const allowed=(x:War)=>!this.save.clear[x.warid]&&!this.locked(x,open)&&x.warid!==1
        const later=[...list.slice(i+1),...list.slice(0,i)]
        if(w.mode!==main)return later.find(allowed)
        const next=later.filter(allowed).sort((a,b)=>a.enemy_lv-b.enemy_lv)[0]
        if(!next)return
        // Avoid sending a new army straight into a high-level revisit to the current city.
        return list.find(x=>w.city_id===x.city_id&&x.enemy_lv<=next.enemy_lv+1&&allowed(x))||next
    }
    title(w:War){return w.name_part||w.name||w.scene}
    drops(w:War){return this.data.net_war_good.filter(r=>r.warid===w.warid && r.show!==0)}
    conditions(w:War){return this.data.net_war_conditions.filter(r=>r.warid===w.warid)}
    learn(id:number,lv:number){
        const r=this.learns[this.heroes[id].skill]
        return ids(r?.skid).map((k,i)=>({skill:this.skills[k],at:ids(r?.lv_up)[i]||1})).filter(x=>x.skill&&x.at<=lv)
    }
    stats(hid:number,lv:number,own:boolean){
        const h=this.heroes[hid],unit=own?this.save.heroes[hid]:undefined
        const star=unit?.star||h.quality||1
        const g=this.growth.get((h.qid||hid)*10+star)||this.growth.get(hid*10+star)
        const val=(k:string,f:string=k)=>Math.round(h[k]+(lv-1)*(g?.[f]??h[k]*.043))
        const plus=(slot:number)=>{
            const item=this.items[unit?.slots[slot]||0]
            return item?item.power+item.up_val*(unit?.up[slot]||0):0
        }
        return {atk:val('atk')+plus(0),def:val('def')+plus(1),int:val('ints')+plus(0),
            maxHp:val('hp','hp_up'),maxMp:val('mp','mp_up'),burst:val('burst'),luck:val('fortune')}
    }
    give(id:number,num=1){
        const s=this.save
        if(this.data.net_hero_list.some(r=>r.good_id===id))this.progress(2,num)
        if(id===10001)s.gold+=num
        else if(id===10000)s.jade+=num
        else if(id===10100)s.food+=num
        else if(id===10011)this.playerXP(num)
        else if(id)s.inventory[id]=(s.inventory[id]||0)+num
    }
    playerXP(n:number){
        const s=this.save
        s.xp+=n
        while(s.lv<150&&s.xp>=this.data.net_user_lv[s.lv-1].next_lv_exp){
            s.xp-=this.data.net_user_lv[s.lv-1].next_lv_exp
            s.lv++
            s.food+=5
        }
    }
    sweep(w:War,party:number[]){
        this.refill()
        const s=this.save,size=w.number_battle||party.length,cost=(w.vitality??1)*size
        if(s.clear[w.warid]!==3||!party.length)return '三星通关后可扫荡'
        const ticket=w.sweep_good_id||2018,amount=w.sweep_num||1
        if(!(s.inventory[ticket]>=amount))return '需要'+(this.items[ticket]?.name||'扫荡卷')+' ×'+amount
        if(s.food<cost)return '粮草不足'
        const count=s.daily.sweeps[w.warid]||0
        if(w.number_limit>0&&count>=w.number_limit)return '今日免费扫荡次数已用完'
        s.inventory[ticket]-=amount
        s.daily.sweeps[w.warid]=count+1
        s.food-=cost
        const xp=Math.floor((w.hExp||0)*size*(30-size)/60)
        s.xpPool+=xp
        const r=this.reward(w,[],3,[],[],true)
        return '扫荡完成　铜钱 +'+(w.gold||0)+'　经验池 +'+xp+'　'+r.loot.map(id=>this.items[id].name+' ×'+r.amounts[id]).join('、')
    }
    private warLoot(w:War,first:boolean){
        const s=this.save,amounts:Record<number,number>={}
        const wins=s.victories[w.warid]=(s.victories[w.warid]||0)+1
        const add=(id:number,n:number)=>{
            if(this.items[id]&&n>0)amounts[id]=(amounts[id]||0)+n
        }
        // Server warEndTools.getWarGoods counts dry streaks separately for each drop row.
        for(const r of this.data.zzz_net_war_good){
            if(r.warid!==w.warid)continue
            const history=s.dropHistory[r.id]??={hits:0,misses:0}
            if(r.frequency){
                const part=wins%r.frequency
                if(history.hits>=Math.ceil(wins/r.frequency)||(part&&Math.random()>part/r.frequency))continue
            }else{
                const [cap,kind,k]=r.add.split('&').map(Number)
                const chance=!history.misses?r.pro:Math.min(cap,kind===2?r.pro*Math.pow(k,history.misses):r.pro+k*history.misses)
                if(Math.random()*10000>=chance){history.misses++;continue}
            }
            history.hits++
            history.misses=0
            add(r.goods_id,r.van)
        }
        if(first&&w.war_type===2)for(const id of ids(w.hardest_goodsid))add(id,1)
        if(w.reward)for(const pair of String(w.reward).split('|')){
            const [id,n]=pair.split('&').map(Number)
            add(id,n)
        }
        const loot=Object.keys(amounts).map(Number)
        for(const id of loot)this.give(id,amounts[id])
        return {loot,amounts}
    }
    reward(w:War,party:number[],stars:number,joins:number[],flags:number[],sweep=false){
        const s=this.save,first=!s.clear[w.warid],obtained:number[]=[]
        s.clear[w.warid]=Math.max(s.clear[w.warid]||0,stars)
        s.wins++
        this.progress(sweep?1:16)
        s.gold+=w.gold||0
        if(!sweep)this.playerXP(w.user_exp||0)
        for(const id of party){
            const h=s.heroes[id]
            if(!h)continue
            h.xp+=w.hExp||0
            while(h.lv<150 && h.xp>=this.data.net_hero_exp[h.lv-1].exp){
                h.xp-=this.data.net_hero_exp[h.lv-1].exp
                h.lv++
            }
        }
        const additions=this.data.net_hero_list.filter(h=>ids(h.hero_warid).includes(w.warid)&&h.name===w.name)
        if(first)for(const id of [...joins,...additions.map(h=>h.hid)]){
            if(this.book[id]&&this.recruit(id))obtained.push(id)
        }
        for(const id of flags)if(id>=5000&&!s.flags.includes(id))s.flags.push(id)
        const {loot,amounts}=this.warLoot(w,first)
        const next=this.next(w)
        if(!sweep&&w.mode===main&&(first||s.current===w.warid)&&next){
            s.current=next.warid
            if(next.city_id)s.city=next.city_id
        }
        this.persist()
        return {obtained,loot,amounts,stars,next}
    }
}
