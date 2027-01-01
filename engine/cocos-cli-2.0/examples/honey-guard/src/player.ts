import { heroes, gearNames, fighter, type Gear, type Hero } from './roster'

export const items={
    gold:'金叶',gems:'蜜晶',energy:'体力',nectar:'花蜜',ticket:'招募券',wild:'万能碎片',
    ore:'星砂',rune:'圣印',box:'蜂巢宝箱',juice:'花露饮',xp:'经验'
}
export type Item=keyof typeof items
export type Loot=Partial<Record<Item,number>>
export const describe=(loot:Loot)=>Object.entries(loot).map(([key,n])=>items[key as Item]+' ×'+n).join('　')
export const market:{label:string,goods:Loot,price:Loot,limit:number}[]=[
    {label:'一篮花蜜',goods:{nectar:20},price:{gold:90},limit:3},
    {label:'招募券',goods:{ticket:1},price:{gems:32},limit:3},
    {label:'花露饮',goods:{juice:1},price:{gold:120},limit:2},
    {label:'圣印',goods:{rune:4},price:{gems:35},limit:3},
    {label:'蜂巢宝箱',goods:{box:1},price:{gems:60},limit:2},
    {label:'星砂',goods:{ore:18},price:{gold:125},limit:3}
]
export const calendar:Loot[]=[{gems:60,gold:150},{ticket:2},{box:1},{nectar:50},{wild:8},{rune:10},{ticket:5,box:2}]
export const setsOfTasks=[
    {label:'召唤同伴',key:'draw',target:1,prize:{nectar:18}},
    {label:'培养英雄',key:'train',target:1,prize:{gold:120}},
    {label:'光顾商店',key:'buy',target:1,prize:{gems:18}},
    {label:'守护蜂屋',key:'wins',target:1,prize:{box:1}},
    {label:'开箱寻宝',key:'boxes',target:1,prize:{ore:8}},
    {label:'战役首胜',key:'wins',target:1,prize:{ticket:3},long:true},
    {label:'招募十次',key:'draw',target:10,prize:{wild:8},long:true},
    {label:'点亮圣物',key:'relic',target:1,prize:{gems:60},long:true},
    {label:'装备工匠',key:'forge',target:3,prize:{ore:40},long:true},
    {label:'百虫斩',key:'kills',target:100,prize:{box:2},long:true},
    {label:'蜜林先锋',key:'clears',target:10,prize:{ticket:5},long:true},
    {label:'全境守护者',key:'clears',target:60,prize:{gems:800},long:true}
] satisfies {label:string,key:string,target:number,prize:Loot,long?:boolean}[]
export type Receipt={serial:number,sku:string,status:'paid'|'cancelled'|'failed'|'pending',day:string}
export type Records=Record<string,number>
export type Report={level:number,won:boolean,stars:number,hp:number,kills:number,time:number,damage:Records,
    summons:number,merges:number,loot:string}
function localDay(now:number){
    const d=new Date(now)
    return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
}
const cap=20
export const refillTime=300000
const blankDay=(now:number)=>({date:localDay(now),signed:false,counts:{} as Records,claims:[] as number[],
    bought:market.map(()=>0),ads:0,gift:false})
function initial(now:number){
    return {
        version:1,name:'小小守林人',face:0,tutorial:0,
        bag:{gold:1200,gems:320,energy:cap,nectar:90,ticket:11,wild:12,ore:55,rune:12,box:2,juice:2,xp:0},
        day:blankDay(now),clock:now,signedDays:0,counts:{} as Records,claims:[] as number[],
        heroes:heroes.map((_,id):Hero=>({lv:id<3?1:0,stars:1,chips:0,skill:1})),
        party:[0,1,2],pity:0,gear:[] as Gear[],nextGear:1,relic:[0,0,0],orders:[] as Receipt[],serial:0,
        last:undefined as Report|undefined
    }
}
export type Player=ReturnType<typeof initial>
const natural=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0
function records(v:Records){
    return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v).every(natural)
}
function validReport(r:Report){
    return !!r&&natural(r.level)&&r.level<60&&typeof r.won==='boolean'&&typeof r.loot==='string'&&
        [r.stars,r.hp,r.kills,r.time,r.summons,r.merges].every(natural)&&r.stars<=3&&records(r.damage)
}
function valid(p:Player){
    return p?.version===1&&typeof p.name==='string'&&p.name.length<=6&&natural(p.tutorial)&&p.tutorial<=4&&natural(p.face)&&p.face<heroes.length&&
        Object.keys(items).every(k=>natural(p.bag?.[k as Item]))&&
        Array.isArray(p.heroes)&&p.heroes.length===heroes.length&&p.heroes.every(h=>h&&natural(h.lv)&&h.lv<=20&&
        natural(h.chips)&&natural(h.skill)&&h.skill>=1&&h.skill<=5&&natural(h.stars)&&h.stars>=1&&h.stars<=5)&&
        natural(p.nextGear)&&Array.isArray(p.gear)&&p.gear.every(g=>g&&natural(g.id)&&g.id<p.nextGear&&natural(g.set)&&natural(g.slot)&&[0,1,2].includes(g.quality)&&gearNames[g.set]?.[g.slot]&&[0,1,2].includes(g.affix)&&
        (g.owner===-1||natural(g.owner)&&p.heroes[g.owner]?.lv)&&natural(g.lv)&&g.lv>=1&&g.lv<=6)&&
        Array.isArray(p.party)&&p.party.length>0&&p.party.length<=3&&new Set(p.party).size===p.party.length&&
        p.party.every(id=>natural(id)&&p.heroes[id]?.lv)&&Array.isArray(p.relic)&&p.relic.length===3&&p.relic.every(n=>natural(n)&&n<=8)&&
        Array.isArray(p.orders)&&p.orders.length<=30&&p.orders.every(o=>o&&natural(o.serial)&&o.serial<=p.serial&&
        typeof o.day==='string'&&typeof o.sku==='string'&&['pending','paid','cancelled','failed'].includes(o.status))&&
        (p.last===undefined||validReport(p.last))&&
        records(p.day?.counts)&&Array.isArray(p.day.claims)&&Array.isArray(p.day.bought)&&p.day.bought.length===market.length&&
        p.day.bought.every(natural)&&natural(p.day.ads)&&Array.isArray(p.claims)&&records(p.counts)&&natural(p.clock)&&natural(p.serial)&&natural(p.pity)&&natural(p.signedDays)
}
export class Keeper {
    p:Player
    restoredChanges=false
    constructor(saved?:Player,now=Date.now(),cleared=0){
        if(saved&&valid(saved)){
            this.p=saved
            for(const order of saved.orders)if(order.status==='pending'){
                order.status='cancelled'
                this.restoredChanges=true
            }
        }else{
            this.p=initial(now)
            this.p.counts.clears=this.p.counts.wins=cleared
            this.p.bag.xp=cleared*40
            this.addGear(0,0);this.addGear(0,1)
        }
        if(this.refresh(now))this.restoredChanges=true
    }
    refresh(now=Date.now()){
        const p=this.p,day=localDay(now)
        const reset=p.day.date!==day
        if(reset)p.day=blankDay(now)
        const n=Math.floor(Math.max(0,now-p.clock)/refillTime)
        const before=p.bag.energy
        if(before<cap&&n){
            p.bag.energy=Math.min(cap,before+n)
            p.clock=p.bag.energy>=cap?now:p.clock+n*refillTime
        }
        return reset||p.bag.energy!==before
    }
    get level(){return 1+Math.floor(this.p.bag.xp/100)}
    gain(loot:Loot){
        for(const [key,n] of Object.entries(loot))this.p.bag[key as Item]+=n
        return describe(loot)
    }
    pay(cost:Loot){
        for(const [key,n] of Object.entries(cost)){
            if(!natural(n)||this.p.bag[key as Item]<n)throw Error(items[key as Item]+'不足')
        }
        for(const [key,n] of Object.entries(cost))this.p.bag[key as Item]-=n
    }
    count(key:string,n=1){
        for(const list of [this.p.day.counts,this.p.counts])list[key]=(list[key]||0)+n
    }
    stamina(now=Date.now()){
        this.refresh(now)
        if(this.p.bag.energy>=cap)this.p.clock=now
        this.pay({energy:2})
    }
    drink(){
        this.pay({juice:1})
        return this.gain({energy:6})
    }
    sign(){
        if(this.p.day.signed)throw Error('今天已经签到')
        this.p.day.signed=true
        return this.gain(calendar[this.p.signedDays++%7])
    }
    task(i:number){
        const t=setsOfTasks[i],target=t.long?this.p:this.p.day
        return {claimed:target.claims.includes(i),value:target.counts[t.key]||0,need:t.target}
    }
    claim(i:number){
        const t=setsOfTasks[i],s=this.task(i)
        if(s.claimed||s.value<s.need)throw Error('暂无可领取奖励')
        ;(t.long?this.p:this.p.day).claims.push(i)
        return this.gain(t.prize)
    }
    get tasksReady(){
        return setsOfTasks.some((_,i)=>{const t=this.task(i);return !t.claimed&&t.value>=t.need})
    }
    buy(i:number){
        const offer=market[i]
        if(!offer||this.p.day.bought[i]>=offer.limit)throw Error('今日已售罄')
        this.pay(offer.price);this.p.day.bought[i]++
        this.count('buy')
        return this.gain(offer.goods)
    }
    openBox(){
        this.pay({box:1})
        this.count('boxes')
        const gear=this.addGear()
        return this.gain({gold:80+Math.floor(Math.random()*81),nectar:12,ore:6,rune:3})+'　'+gearNames[gear.set][gear.slot]
    }
    addGear(set=Math.floor(Math.random()*3),slot=Math.floor(Math.random()*2)){
        const g:Gear={id:this.p.nextGear++,set,slot,owner:-1,lv:1,quality:Math.floor(Math.random()*3),affix:Math.floor(Math.random()*3)}
        this.p.gear.push(g)
        return g
    }
    forge(set:number,slot:number){
        if(!gearNames[set]?.[slot])throw Error('请选择图纸')
        this.pay({ore:15,gold:120})
        this.count('forge')
        this.addGear(set,slot)
        return '锻造成功　'+gearNames[set][slot]
    }
    gearAction(id:number,act:string,owner:number){
        const g=this.p.gear.find(item=>item.id===id)
        if(!g||!this.p.heroes[owner]?.lv)throw Error('未找到装备或英雄')
        if(act==='wear'){
            if(g.owner>=0&&g.owner!==owner)throw Error('请先从原英雄卸下')
            for(const item of this.p.gear)if(item.slot===g.slot&&item.owner===owner)item.owner=-1
            g.owner=owner
            return '已装备到'+heroes[owner].name
        }
        if(act==='remove'){g.owner=-1;return '装备已卸下'}
        if(act==='temper'){
            if(g.lv>=6)throw Error('已满级')
            this.pay({ore:3*g.lv,gold:50*g.lv})
            this.count('forge');g.lv++
            return '强化至 +'+g.lv
        }
        if(act!=='break'||g.owner!==-1)throw Error('已穿戴装备不能分解')
        this.p.gear=this.p.gear.filter(item=>item!==g)
        return this.gain({ore:5+g.quality*2+g.lv})
    }
    raiseRelic(i:number){
        const lv=this.p.relic[i]
        if(!natural(lv)||lv>=8)throw Error('圣物已满级')
        this.pay({rune:4+lv*2,gold:100+lv*30})
        this.count('relic')
        this.p.relic[i]++
        return '全队加成已提升'
    }
    draw(n:number,random=Math.random){
        if(n!==1&&n!==10)throw Error('无效的招募次数')
        const tickets=Math.min(n,this.p.bag.ticket)
        this.pay({ticket:tickets,gems:(n-tickets)*40})
        this.count('draw',n)
        return Array.from({length:n},()=>{
            const roll=random()
            const tier=this.p.pity>=9||roll<.10?2:roll<.4?1:0
            const ids=heroes.map((_,i)=>i).filter(i=>heroes[i].tier===tier)
            const id=ids[Math.floor(random()*ids.length)]
            this.p.pity=tier===2?0:this.p.pity+1
            const h=this.p.heroes[id],fresh=!h.lv
            if(fresh)h.lv=1
            else h.chips+=6
            return {id,fresh}
        })
    }
    price(id:number,act:string):Loot{
        const h=this.p.heroes[id]
        if(act==='star')return {gold:180*h.stars,wild:Math.max(0,8*h.stars-h.chips)}
        if(act==='skill')return {gold:100*h.skill,nectar:10*h.skill}
        return {gold:h.lv*45,nectar:4+h.lv*2}
    }
    train(id:number,act:string){
        const h=this.p.heroes[id]
        if(!h?.lv)throw Error('请先招募这名英雄')
        if(act==='level'&&h.lv>=20||act==='star'&&h.stars>=5||act==='skill'&&h.skill>=5)throw Error('已满级')
        if(!['level','star','skill'].includes(act))throw Error('未知操作')
        this.pay(this.price(id,act))
        if(act==='star'){h.chips=Math.max(0,h.chips-h.stars*8);h.stars++}
        if(act==='level')h.lv++
        if(act==='skill')h.skill++
        this.count('train')
        return heroes[id].name+({level:'升级',skill:'技能强化',star:'升星'}[act]||'培养')+'成功'
    }
    toggle(id:number){
        if(!this.p.heroes[id]?.lv)throw Error('请先招募')
        const lineup=this.p.party
        if(lineup.includes(id)){
            if(lineup.length===1)throw Error('至少保留一名出战英雄')
            lineup.splice(lineup.indexOf(id),1)
            return '已撤下 '+heroes[id].name
        }
        if(lineup.length>=3)throw Error('阵容已满，先点上方头像撤下一名英雄')
        lineup.push(id)
        return heroes[id].name+' 已出战'
    }
    unit(id:number){return fighter(id,this.p.heroes[id],this.p.gear,this.p.relic)}
    finish(result:Omit<Report,'loot'>,first:boolean){
        let loot='本次未获得通关奖励'
        this.count('kills',result.kills)
        if(result.won){
            this.count('wins')
            if(first)this.count('clears')
            const chapter=Math.floor(result.level/10)
            const reward:Loot={gold:90+20*chapter,nectar:6+chapter,ore:3+chapter,xp:40}
            if(first)Object.assign(reward,{energy:2,gems:20,box:1,rune:2})
            const before=this.level
            loot=this.gain(reward)
            if(this.level>before)loot+='　升级奖励 '+this.gain({ticket:1})
        }
        this.p.last={...result,loot}
        return loot
    }
}
