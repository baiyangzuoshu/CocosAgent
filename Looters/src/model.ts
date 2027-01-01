export type Money = 'gold' | 'food' | 'gems'
export const currency = {gold:'金币',food:'粮食',gems:'宝石'}
export type Point = {x:number,y:number}
export type Structure = Point & {id:number,t:number,l:number,bank:number,stamp:number,locked:boolean,
    job?:'build'|'upgrade'|'clear'|'repair',finish:number,queue:number[],trained:number}
export interface Def {
    t:number;l:number;n:number;img:string;name:string;seconds:number;cost:number;currency:Money;hall:number
    gold:number;food:number;space:number;queue:number;rate:number;cap:number;hp:number;damage:number
    radius:number;min:number;interval:number;splash:number
    trigger?:number;blast?:number;power?:number;delay?:number;eject?:number
    windup:number;turn:number;travel:number;arc?:boolean;missileSpeed?:number
    air:boolean;ground:boolean;reveal:number;flight:number;destroyXP:number;loot?:Money;amount?:number
}
export interface Unit {
    t:number;l:number;size:number;name:string;cost:number;seconds:number;level:number;hp:number
    damage:number;speed:number;lab:number;research:number;upgrade:number;radius:number;interval:number
    factor:number;splash:number;anim:string;flying:boolean;hits:number;boost:number
    prefer:number;air:boolean;ground:boolean;windup:number;attackFrames:number
}
export interface Task {
    name:string;t:number;level:number;count:number;train:number;stage:number;reward:Money;amount:number;xp:number;troops:number
    lines:{text:string;tid:string;enemy:boolean;sound:string;delay:number;step:number}[]
}
export interface Data {
    missions:Task[];invaders:number;prices:number[][];plunderRates:number[][]
    achievements:{title:string;t:number;action:string;target:number;resource:string;rank:number;xp:number;gems:number}[]
    screens:Record<string,import('./builder').Layer[]>
    defs:Record<number,Def>;units:Record<number,Unit>;init:number[];xp:number[];shields:number[][]
    hall:{cost:number,max:Record<number,number>}[];villages:number[][][]
    levels:{name:string,gold:number,food:number,layout:number[][]}[]
    anims:Record<string,[string,number,number][]>;keys:string[];audio:string[]
}
export type Army = Record<number,number>
export interface Mission {
    level:number;name:string;gold:number;food:number;army:Army;ranks:Army;rules?:number
    stores?:number[][];ra?:number;rb?:number;win?:number;loss?:number
    layout?:number[][];target?:number;attacker?:number;revenge?:boolean;revenged?:boolean;expired?:boolean
    orders:number[][];ticks:number;percent:number;stars:number;when:number;loot:number[];cups:number
}
export interface Player {
    uid:number;name:string;gold:number;food:number;gems:number;xp:number;level:number;cups:number
    buildings:Structure[];army:Army;ranks:Army;research?:{t:number,finish:number};stars:Army;raided:Record<number,number[]>
    shield:number;cooldown:number[];reports:Mission[];music:boolean;sound:boolean;reward:number[];gift:boolean
    active?:Mission;defense?:Mission[];tutorial:number;prizes:number[];stats:Record<string,number>;drill?:Mission
}
export function resourcePrice(d:Data,n:number){
    for(let i=d.prices.length-1;i>=0;i--){
        const [quantity,price]=d.prices[i]
        if(n>=quantity)return Math.floor(n*price/quantity)
    }
    return 1
}
export const costFor = (seconds:number) => Math.ceil(Math.max(0,seconds)/60 <= 1 ? Math.min(1,Math.max(0,seconds)) :
    seconds <= 3600 ? 1 + (seconds-60)*19/3540 : seconds <= 86400 ? 20 + (seconds-3600)*240/82800 : 260+(seconds-86400)*740/518400)
export const duration = (seconds:number) => {
    const s=Math.max(0,Math.ceil(seconds))
    if(s>=86400)return Math.floor(s/86400)+'天'+Math.floor(s%86400/3600)+'时'
    if(s>=3600)return Math.floor(s/3600)+'时'+Math.floor(s%3600/60)+'分'
    return s>=60?Math.floor(s/60)+'分'+(s%60?s%60+'秒':''):s+'秒'
}
export const count=(bag:Army)=>Object.values(bag).reduce((s,n)=>s+n,0)
let serverTime:number|undefined
export function syncClock(now?:number){serverTime=now===undefined?undefined:now-performance.now()/1000}
export const clock=()=>serverTime===undefined?Date.now()/1000:serverTime+performance.now()/1000
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export const def=(data:Data,b:{t:number,l:number})=>data.defs[b.t*100+b.l]
export const center=(b:Point,n:number)=>({x:b.x+n/2,y:b.y+n/2})
export function structure(id:number,[t,l,x,y,elapsed,locked]:number[],now=clock()):Structure {
    return {id,t,l,x,y,bank:0,stamp:now-(elapsed||0),locked:!!locked,finish:0,queue:[],trained:0}
}
export function newVillage(d:Data,slot:number):Player {
    const [gold,food,gems,xp]=d.init
    const buildings=d.villages[slot].map((r,i)=>structure(i+1,r))
    const p:Player={tutorial:slot?d.missions.length:0,prizes:[],stats:{},uid:buildings.length,name:slot?'前哨 '+slot:'指挥官',gold,food,gems,xp,level:1,cups:0,
        buildings,army:{},ranks:{},stars:{},raided:{},shield:0,cooldown:[0,0,0],reports:[],music:true,sound:true,reward:[],gift:false}
    if(slot){
        p.gift=true
        const cap=buildings.filter(b=>b.t===1).reduce((v,b)=>v+def(d,b).space,0)
        const max=Math.max(1,...buildings.filter(b=>b.t===2).map(b=>b.l))
        for(let i=0;i<cap;){
            let k=[1,2,4,1,2,3,1,5][i%8]
            if(k>max||i+d.units[k*100+1].size>cap)k=1
            p.army[k]=(p.army[k]||0)+1
            i+=d.units[k*100+1].size
        }
        for(const m of ['gold','food'] as const)p[m]=Math.floor(buildings.reduce((s,b)=>s+def(d,b)[m],0)*0.72)
    }
    return p
}

export class Village {
    constructor(public d:Data,public p:Player){
        p.stats??={};p.prizes??=[];p.tutorial??=p.gift?d.missions.length:0
    }
    get task(){return this.d.missions[this.p.tutorial]}
    record(key:string,n=1){this.p.stats[key]=(this.p.stats[key]||0)+n}
    advance(){
        const p=this.p,s=p.stats
        s.victory_points=Math.max(s.victory_points||0,p.cups)
        const before=p.tutorial
        while(this.task){
            const a=this.task
            const done=a.t?this.built(a.t).filter(b=>b.l>=a.level).length>=a.count:
                a.train?s.trained>=a.train:p.tutorial===1?s.defended:p.tutorial===10?s.renamed:
                p.tutorial===12?s.opened:p.stars[a.stage]
            if(!done)break
            if(a.amount)this.gain(a.reward,a.amount)
            if(a.xp)this.experience(a.xp)
            if(a.troops){p.gift=true;s.support=a.troops}
            p.tutorial++
        }
        if(s.support){
            const n=Math.min(s.support,Math.floor((this.space()-this.used())/this.unit(7).size))
            if(n>0){p.army[7]=(p.army[7]||0)+n;s.support-=n}
        }
        return before!==p.tutorial
    }
    progress(i:number){
        const a=this.d.achievements[i],p=this.p,s=p.stats
        if(a.action==='upgrade')return Math.max(0,...this.built(a.t).map(b=>b.l))
        if(a.action==='npc_stars')return count(p.stars)
        if(a.action==='unit_unlock')return Number(this.built(2).some(b=>b.l>=this.unit(a.t).level))
        const key=a.action==='destroy'?'destroy'+a.t:a.action==='loot'?'loot'+a.resource:a.action
        return s[key]||0
    }
    claim(i:number){
        const a=this.d.achievements[i],p=this.p
        if(!a||p.prizes.includes(i)||this.progress(i)<a.target)return false
        if(a.rank>0&&!p.prizes.includes(i-1))return false
        p.prizes.push(i);p.gems+=a.gems;this.experience(a.xp)
        return true
    }
    info(b:Structure){return def(this.d,b)}
    unit(t:number){return this.d.units[t*100+(this.p.ranks[t]||1)]}
    built(t:number){return this.p.buildings.filter(b=>b.t===t&&b.job!=='build'&&!b.locked)}
    get hall(){return this.built(100)[0].l}
    get rules(){return this.d.hall[this.hall-1]}
    get workers(){return this.built(500).length}
    get free(){return this.workers-this.p.buildings.filter(b=>b.job).length}
    cap(m:Money){
        return m==='gems'?99999999:this.p.buildings.reduce((s,b)=>s+(b.job==='build'?0:this.info(b)[m]),0)
    }
    space(magic=false){
        return this.built(magic?5:1).reduce((s,b)=>s+this.info(b).space,0)
    }
    used(magic=false,queued=true){
        let n=0
        for(const [t,a] of Object.entries(this.p.army))if((+t>10)===magic)n+=a*this.unit(+t).size
        if(queued)for(const b of this.p.buildings)for(const t of b.queue)if((t>10)===magic)n+=this.unit(t).size
        return n
    }
    gain(m:Money,n:number){
        const inc=clamp(Math.floor(n),0,Math.max(0,this.cap(m)-this.p[m]))
        this.p[m]+=inc
        return inc
    }
    experience(n:number){
        const p=this.p
        p.xp+=n
        while(p.level<this.d.xp.length&&p.xp>=this.d.xp[p.level-1]){
            p.xp-=this.d.xp[p.level-1]
            p.level++
        }
    }
    canPlace(t:number,x:number,y:number,ignore=-1){
        const n=this.d.defs[t*100+1].n
        return x>=4&&y>=4&&x+n<=40&&y+n<=40&&!this.p.buildings.some(b=>{
            const w=this.info(b).n
            return b.id!==ignore&&x<b.x+w&&y<b.y+w&&x+n>b.x&&y+n>b.y
        })
    }
    site(t:number,at:Point){
        let best=Infinity,result:Point|undefined
        const n=this.d.defs[t*100+1].n
        for(let y=4;y<=40-n;y++)for(let x=4;x<=40-n;x++){
            const dist=(x+n/2-at.x)**2+(y+n/2-at.y)**2
            if(dist<best&&this.canPlace(t,x,y)){result={x,y};best=dist}
        }
        return result
    }
    stored(b:Structure,now=clock()){
        const d=this.info(b)
        return Math.min(d.cap,b.bank+Math.max(0,now-b.stamp)*d.rate/3600)
    }
    collect(t:number,now=clock()){
        const m=t===202?'gold':'food'
        let total=0
        for(const b of this.built(t)){
            const value=this.stored(b,now)
            const n=this.gain(m,value)
            b.bank=value-n;b.stamp=now;total+=n
        }
        return total
    }
    limit(t:number){return t>=600?10:this.rules.max[t]||0}
    cost(t:number){return t>=600?100:t===500?[0,250,500,1000,2000][this.workers]:this.d.defs[t*100+1].cost}
    number(t:number){return this.p.buildings.filter(b=>b.t===t).length}
    need(d:Def,price=d.cost){
        if(d.hall>this.hall)return '需要 '+d.hall+' 级城镇大厅'
        if(this.free<=0&&d.t!==500)return '工人正在忙碌'
        if(this.p[d.currency]<price)return currency[d.currency]+'不足'
        return ''
    }
    cannotBuild(t:number){
        if(t>=600)return this.p.gold<100?'金币不足':this.number(t)>=10?'数量已达上限':''
        if(this.number(t)>=this.limit(t))return this.limit(t)?'建造数量已达上限':'升级城镇大厅后解锁'
        return this.need(this.d.defs[t*100+1],this.cost(t))
    }
    place(t:number,point:Point){
        if(this.cannotBuild(t)||!this.canPlace(t,point.x,point.y))return
        const b=structure(++this.p.uid,[t,1,point.x,point.y,0,0])
        const d=this.info(b)
        if(t>=600)this.p.gold-=100
        else this.p[d.currency]-=this.cost(t)
        this.p.buildings.push(b)
        if(t>=600)return b
        b.finish=clock()+d.seconds;b.job='build';b.stamp=b.finish
        this.tick()
        return b
    }
    next(b:Structure){return b.t>=600||b.locked?this.info(b):this.d.defs[b.t*100+b.l+1]}
    check(b:Structure){
        if(b.job||b.queue.length||b.t===3&&this.p.research)return '请先完成当前任务'
        const d=this.next(b)
        return !d?'已达到最高等级':this.need(d)
    }
    upgrade(b:Structure){
        if(this.check(b))return false
        const d=this.next(b)
        this.p[d.currency]-=d.cost
        b.job=b.locked?'repair':b.t>=600?'clear':'upgrade'
        b.finish=clock()+d.seconds
        this.tick()
        return true
    }
    cancel(b:Structure){
        if(!b.job)return
        const d=b.job==='build'?this.info(b):this.next(b)
        this.gain(d.currency,d.cost/2)
        if(b.job==='build')this.p.buildings=this.p.buildings.filter(v=>v!==b)
        b.job=undefined;b.finish=0
    }
    teach(b:Structure,t:number){
        const u=this.unit(t),magic=t>10, m=magic?'gold':'food'
        if(b.job||b.t!==(magic?5:2)||b.l<u.level)return '需要 '+u.level+' 级'+(magic?'魔法屋':'兵营')
        if(this.p[m]<u.cost)return currency[m]+'不足'
        if(b.queue.reduce((s,v)=>s+this.unit(v).size,0)+u.size>this.info(b).queue)return '训练队列已满'
        if(this.used(magic)+u.size>this.space(magic))return magic?'法术已满':'营地已满'
        this.p[m]-=u.cost
        if(!b.queue.length)b.trained=clock()+u.seconds
        b.queue.push(t)
        return ''
    }
    untrain(b:Structure){
        const t=b.queue.pop()
        if(t)this.gain(t>10?'gold':'food',this.unit(t).cost)
        if(!b.queue.length)b.trained=0
    }
    trainingTime(b:Structure){
        return Math.max(0,b.trained-clock())+b.queue.slice(1).reduce((s,t)=>s+this.unit(t).seconds,0)
    }
    study(b:Structure,t:number){
        const u=this.unit(t)
        if(!this.d.units[t*100+u.l+1])return '研究已达上限'
        if(b.t!==3||b.job||this.p.research)return '实验室正在忙碌'
        if(u.lab>b.l)return '需要 '+u.lab+' 级实验室'
        if(!this.built(t>10?5:2).some(a=>a.l>=u.level))return '请先解锁该单位'
        if(this.p.food<u.upgrade)return '粮食不足'
        this.p.food-=u.upgrade
        this.p.research={t,finish:clock()+u.research}
        return ''
    }
    hurry(b:Structure){
        const study=b.t===3?this.p.research:undefined
        const time=b.job?b.finish-clock():study?study.finish-clock():this.trainingTime(b)
        const price=costFor(time)
        if(this.p.gems<price)return false
        this.p.gems-=price
        if(b.job)b.finish=clock()
        else if(study)study.finish=clock()
        else b.trained-=time+1
        this.tick()
        return true
    }
    tick(now=clock()){
        const p=this.p
        let changed=false
        for(const b of p.buildings){
            if(b.job&&b.finish<=now){
                const d=b.job==='build'?this.info(b):this.next(b)
                if(b.job==='clear'){
                    p.buildings=p.buildings.filter(v=>v!==b)
                    if(d.loot)this.gain(d.loot,d.amount||0)
                    this.record('clear_obstacles')
                }else if(b.job==='upgrade'){
                    b.bank=this.stored(b,b.finish); b.stamp=b.finish; b.l++
                }else if(b.job==='build')b.stamp=b.finish
                else b.locked=false
                this.experience(Math.floor(Math.sqrt(d.seconds)))
                b.job=undefined;b.finish=0;changed=true
            }
            while(b.queue.length&&b.trained<=now){
                const t=b.queue.shift()!
                p.army[t]=(p.army[t]||0)+1
                if(t<=10)this.record('trained')
                b.trained=b.queue.length?b.trained+this.unit(b.queue[0]).seconds:0
                changed=true
            }
        }
        if(p.research&&p.research.finish<=now){
            const t=p.research.t
            p.ranks[t]=(p.ranks[t]||1)+1;p.research=undefined;changed=true
        }
        return this.advance()||changed
    }
}
