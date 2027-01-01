import { maps, chapterOf, road, type Point } from './maps'
import { combined, heroes, type Fighter } from './roster'

export const towers = [
    {name:'芽弹塔', kind:'速射', cost:70, power:14, delay:.44, range:180, splash:0, speed:620},
    {name:'冰晶塔', kind:'群体减速', cost:85, power:12, delay:.92, range:168, splash:64, speed:530},
    {name:'火菇炮', kind:'范围爆破', cost:120, power:40, delay:1.55, range:202, splash:87, speed:355}
]
const bugs = [
    {hp:54, speed:82, loss:1, reward:5},
    {hp:35, speed:132, loss:1, reward:5},
    {hp:148, speed:63, loss:2, reward:8},
    {hp:710, speed:57, loss:10, reward:40},
    {hp:110, speed:67, loss:2, reward:9}, // 石甲虫
    {hp:52, speed:103, loss:1, reward:7}, // 疾风蛾
    {hp:83, speed:79, loss:2, reward:8}   // 萤灯虫
]
export type Tower = {kind:number, rank:number, spent:number, cooldown:number, kick:number}
export type Enemy = {id:number, kind:number, distance:number, x:number, y:number, hp:number, max:number,
    slow:number, stun:number, flash:number, speed:number, angle:number, armor:boolean, age:number}
export type Bolt = {kind:number,x:number,y:number,to:Enemy,damage:number,hero?:number,area?:number}
export type Guard = {unit:Fighter,pad:number,rank:number,cooldown:number}
export type Fx = {kind:'hit'|'heal'|'coins'|'leak'|'build'|'thunder'|'shoot', x:number, y:number, value:number}
export type Phase = 'ready'|'battle'|'won'|'lost'
export type Save = {level:number, cleared:number, gold:number, lives:number, kills:number, slots:([number,number]|null)[],
    paid?:boolean,pollen?:number,boosts?:number[],guards?:Guard[],damage?:Record<string,number>,elapsed?:number}
export function cost(kind:number, rank:number) {
    return Math.round(towers[kind].cost*[1,.9,1.45][rank]/5)*5
}
export function stats(t:Tower){
    const s=towers[t.kind]
    return {range:s.range+14*(t.rank-1),damage:Math.round(s.power*[1,1.83,3.05][t.rank-1]),
        delay:s.delay*[1,.93,.85][t.rank-1],sell:Math.floor(t.spent*.7)}
}
const dist=(x:number,y:number,b:Enemy)=>Math.hypot(b.x-x,b.y-y)
const make=(kind:number,rank=1):Tower=>({kind,rank,spent:Array.from({length:rank},(_,i)=>cost(kind,i)).reduce((a,b)=>a+b,0),cooldown:0,kick:0})

// 每一小队按次序从入口生成。0 瓢虫、1 飞虫、2 甲虫、3 蜂蜜大盗。
// 新关按小队出动。章节决定可混编的虫群，关内轮换先头兵和增援顺序。
export const tactics=[
    '瓢虫成群出击，在弯道布置火菇炮',
    '飞虫速度快，冰晶塔为后排争取时间',
    '厚壳甲虫领队，升级芽弹塔集中火力',
    '石甲虫抵挡速射，用火菇炮击碎护甲',
    '疾风蛾会冲刺，冰晶减速可阻止冲刺',
    '萤灯虫能治疗附近同伴，优先用范围攻击'
]
const formations=['000110','011101','020120','040214','051150','062016']
export function bossWave(level:number,wave:number){
    return wave===maps[level].waves || ((level+1)%10===0 && wave===4)
}
export function lineup(level:number,wave:number){
    const map=maps[level],last=wave===map.waves
    if(level>=3){
        const chapter=chapterOf(level)
        const allowed=[3,4,5,5,6,6][chapter]
        const groups=[map.squad,(level+wave)%allowed,(wave*3+Math.floor(level/2))%allowed]
        const amount=8+wave+Math.floor(wave/3)+Math.floor(chapter*.75)+(level+wave)%3
        const pack=Array.from({length:amount},(_,i)=>{
            const team=groups[(Math.floor(i/6)+(wave%3===0?1:0))%3]
            return Number(formations[team][(i+level+2*wave)%6])
        })
        if(bossWave(level,wave))pack.splice(Math.floor(pack.length*.58),0,3)
        return pack
    }

    const deck=[
        '0000000','001100110','0200011020','111100220011','2200112200110','1122110221102200','2211122201122211'
    ]
    const pack=deck[wave-1].split('').map(Number)
    if(level>0)pack.push(1,0)
    if(level>1)pack.splice(2,0,2,1)
    if(last)pack.splice(Math.floor(pack.length*.62),0,3)
    return pack
}

export class Battle {
    readonly map
    readonly track
    readonly pressure:number
    slots:(Tower|null)[]
    enemies:Enemy[]=[]
    bolts:Bolt[]=[]
    events:Fx[]=[]
    phase:Phase='ready'
    wave=0
    gold:number
    lives=10
    kills=0
    elapsed=0
    paid=false
    pollen=6
    boosts=[0,0,0]
    guards:Guard[]=[]
    damage:Record<string,number>={}
    recharge=0
    queue:number[]=[]
    private untilNext=0
    private nextId=0
    constructor(readonly level:number,save?:Save){
        this.map=maps[level]
        this.track=road(this.map.paths)
        // 原来的教学三关保留旧参数。后续按章节和本章内的进度缓慢增长。
        this.pressure=level<3?level:1.08+chapterOf(level)*.19+(level%10)*.035
        this.gold=this.map.gold
        this.slots=this.map.pads.map((_,i)=>i===this.map.starter?make(0):null)
        if(save&&save.level===level&&Number.isInteger(save.cleared)&&save.cleared>=0&&save.cleared<this.map.waves
            &&[save.gold,save.lives,save.kills].every(n=>Number.isSafeInteger(n)&&n>=0&&n<100000)
            &&save.lives>0&&save.lives<=10&&Array.isArray(save.slots)&&save.slots.length===this.slots.length
            &&save.slots.every(s=>s===null||Array.isArray(s)&&[0,1,2].includes(s[0])&&[1,2,3].includes(s[1]))){
            this.slots=save.slots.map(s=>s?make(s[0],s[1]):null)
            this.gold=save.gold;this.lives=save.lives;this.wave=save.cleared;this.kills=save.kills
            this.restoreSquad(save)
        }
    }
    private restoreSquad(save:Save){
        this.paid=typeof save.paid==='boolean'?save.paid:save.cleared>0
        const valid=(x:number,max:number)=>Number.isInteger(x)&&x>=0&&x<=max
        if(save.pollen!==undefined&&valid(save.pollen,100))this.pollen=save.pollen
        if(Array.isArray(save.boosts)&&save.boosts.length===3&&save.boosts.every(v=>valid(v,3)))this.boosts=[...save.boosts]
        if(Array.isArray(save.guards))for(const g of save.guards){
            if(!g||!g.unit||!valid(g.unit.id,heroes.length-1)||!valid(g.pad,this.slots.length-1)||!valid(g.rank-1,2)||
                this.guards.length>=3||this.guards.some(x=>x.pad===g.pad||x.unit.id===g.unit.id))continue
            if([g.unit.power,g.unit.range,g.unit.delay,g.unit.area].some(v=>!Number.isFinite(v)||v<0||v>1500)||g.unit.delay<.1)continue
            this.guards.push({unit:{...g.unit,color:heroes[g.unit.id].color},rank:g.rank,pad:g.pad,cooldown:0})
        }
        for(const [name,n] of Object.entries(save.damage||{})){
            if(valid(n,1e9)&&[...heroes,...towers,{name:'闪电'}].some(t=>t.name===name))this.damage[name]=n
        }
        if(typeof save.elapsed==='number'&&Number.isFinite(save.elapsed)&&save.elapsed>=0)this.elapsed=save.elapsed
    }
    summon(unit:Fighter,pad:number){
        if(this.finished||this.pollen<2||!this.map.pads[pad])return false
        const current=this.guards.find(g=>g.unit.id===unit.id)
        if(current){
            if(current.rank>=3)return false
            current.rank++;current.unit={...unit};pad=current.pad
        }else{
            if(this.guards.length===3||this.guards.some(g=>g.pad===pad))return false
            this.guards.push({unit:{...unit},rank:1,pad,cooldown:0})
        }
        this.pollen-=2
        this.emit('build',this.map.pads[pad],1)
        return true
    }
    boost(i:number){
        if(this.finished||this.pollen<2||!Number.isInteger(i)||i<0||i>2||this.boosts[i]>=3)return false
        this.pollen-=2
        this.boosts[i]++
        return true
    }
    private cast(g:Guard){
        const unit=combined(g.unit,this.guards.map(v=>v.unit))
        const [x,y]=this.map.pads[g.pad]
        let target:Enemy|undefined
        for(const enemy of this.enemies){
            if(enemy.hp<=0||dist(x,y,enemy)>unit.range+this.boosts[2]*24)continue
            if(!target||enemy.distance>target.distance)target=enemy
        }
        if(!target)return
        const power=Math.round(unit.power*(1+(g.rank-1)*.65)*(1+.16*this.boosts[0]))
        g.cooldown=unit.delay/(1+.13*this.boosts[1])
        const kind=[2,1,0,3][unit.color]
        this.bolts.push({kind,x:x+39,y:y-51,to:target,damage:power,hero:unit.id,area:unit.area})
    }
    report(){
        return {level:this.level,won:this.phase==='won',stars:this.stars,hp:this.lives,kills:this.kills,
            time:Math.round(this.elapsed),damage:{...this.damage},summons:this.guards.length,
            merges:this.guards.reduce((s,g)=>s+g.rank-1,0)}
    }
    get stars(){return this.phase!=='won'?0:this.lives===10?3:this.lives>=6?2:1}
    get finished(){return this.phase==='won'||this.phase==='lost'}
    snapshot():Save{
        if(this.phase!=='ready')throw Error('仅在准备阶段存档')
        return {level:this.level,cleared:this.wave,gold:this.gold,lives:this.lives,kills:this.kills,
            slots:this.slots.map(t=>t?[t.kind,t.rank]:null),paid:this.paid,pollen:this.pollen,boosts:[...this.boosts],
            guards:this.guards.map(g=>({...g,unit:{...g.unit},cooldown:0})),damage:{...this.damage},elapsed:this.elapsed}
    }
    start(){
        if(this.phase!=='ready')return false
        this.phase='battle'
        this.wave++
        // 编号只在当前波内有效，保证从检查点恢复后的小虫走位一致。
        this.nextId=0
        this.queue=lineup(this.level,this.wave)
        this.untilNext=0;this.recharge=0
        return true
    }
    build(i:number,k:number){
        if(this.finished||!Number.isInteger(i)||!Number.isInteger(k)||this.slots[i]!==null||!towers[k]||this.gold<cost(k,0))return false
        this.slots[i]=make(k)
        this.gold-=cost(k,0)
        this.emit('build',this.map.pads[i],k)
        return true
    }
    improve(i:number){
        const t=this.slots[i]
        if(this.finished||!t||t.rank===3)return false
        const fee=cost(t.kind,t.rank)
        if(this.gold<fee)return false
        this.gold-=fee;t.spent+=fee;t.rank++
        this.emit('build',this.map.pads[i],t.kind)
        return true
    }
    sell(i:number){
        const t=this.slots[i]
        if(this.finished||!t)return false
        const value=stats(t).sell
        this.gold+=value;this.slots[i]=null
        this.emit('coins',this.map.pads[i],value)
        return true
    }
    private emit(kind:Fx['kind'],[x,y]:Point,value:number){
        this.events.push({kind,x,y,value})
    }
    private hit(b:Enemy,power:number,kind:number,hero?:number){
        if(b.hp<=0)return
        if(b.armor){
            if(kind===0)power=Math.ceil(power*.5)
            if(kind===2)b.armor=false
        }
        const source=hero===undefined?(kind===3?'闪电':towers[kind].name):heroes[hero].name
        if(hero!==undefined&&heroes[hero].color===2&&b.kind===3)power*=2
        this.damage[source]=(this.damage[source]||0)+Math.min(b.hp,power)
        b.hp=Math.max(0,b.hp-power)
        b.flash=.075
        if(kind===1)b.slow=1.85
        if(kind===3)b.stun=b.kind===3?.5:1.2
        if(!b.hp){
            const coins=bugs[b.kind].reward
            this.gold+=coins;this.kills++
            this.emit('coins',[b.x,b.y],coins)
        }
    }
    thunder(){
        if(this.phase!=='battle'||this.recharge>0||!this.enemies.some(b=>b.hp>0))return false
        this.recharge=14
        for(const b of this.enemies){
            if(!b.hp)continue
            this.emit('thunder',[b.x,b.y],3)
            this.hit(b,30+this.wave*5+Math.round(this.pressure*9),3)
        }
        return true
    }
    private spawn(kind:number){
        const [x,y]=this.track.at(0),unit=bugs[kind]
        const chief=this.level<3?[.72,.86,1.04][this.level]:
            (this.wave===this.map.waves?.71+chapterOf(this.level)*.026:.43)*Math.min(1.05,this.track.length/1950)
        const max=Math.round(unit.hp*(this.level<3?1:.90)*(kind===3?chief:1)*(1+.225*(this.wave-1)+this.pressure*.34))
        this.enemies.push({kind,x,y,id:++this.nextId,hp:max,max,distance:0,speed:unit.speed*(1+this.pressure*.055),age:0,armor:kind===4,
            slow:0,stun:0,flash:0,angle:0})
    }
    private fire(t:Tower,pad:Point){
        const s=stats(t)
        let to:Enemy|undefined
        for(const b of this.enemies){
            if(!b.hp||dist(...pad,b)>s.range)continue
            if(!to||b.distance>to.distance)to=b
        }
        if(!to)return
        t.cooldown=s.delay;t.kick=.14
        const [x,y]=pad
        this.bolts.push({kind:t.kind,x,y:y-27,to,damage:s.damage})
        this.emit('shoot',pad,t.kind)
    }
    step(dt:number){
        if(this.phase!=='battle')return
        this.elapsed+=dt
        this.recharge=Math.max(0,this.recharge-dt)
        this.untilNext-=dt
        if(this.queue.length&&this.untilNext<=0){
            const kind=this.queue.shift()!
            this.spawn(kind)
            this.untilNext=kind===3?1.15:Math.max(.39,.87-.055*this.wave-.05*this.pressure)
        }
        for(const b of this.enemies){
            if(!b.hp)continue
            b.slow=Math.max(0,b.slow-dt);b.stun=Math.max(0,b.stun-dt);b.flash=Math.max(0,b.flash-dt)
            if(!b.stun){
                const before=b.age
                b.age+=dt
                if(b.kind===6&&Math.floor(before/3)<Math.floor(b.age/3)){
                    for(const ally of this.enemies){
                        if(ally===b||!ally.hp||ally.kind===3||ally.hp===ally.max||dist(b.x,b.y,ally)>118)continue
                        ally.hp=Math.min(ally.max,ally.hp+Math.ceil(ally.max*.12))
                        this.emit('heal',[ally.x,ally.y],0)
                    }
                }
                const dash=b.kind===5&&b.age%3.6>2.8
                b.distance+=dt*b.speed*(b.slow?(b.kind===3?.78:.48):dash?2.1:1)
            }
            const [x,y]=this.track.at(b.distance),[u,v]=this.track.at(b.distance+6)
            // 交错行进，减速时也尽量看清相邻的小虫。瞄准与画面使用同一坐标。
            const a=Math.atan2(u-x,v-y)
            const side=b.kind===3?0:Math.min(13,b.distance/3,Math.max(0,this.track.length-b.distance)/3)*(b.id%2?1:-1)
            b.x=x+Math.cos(a)*side;b.y=y-Math.sin(a)*side;b.angle=a*180/Math.PI
            if(b.distance>=this.track.length){
                this.lives=Math.max(0,this.lives-bugs[b.kind].loss)
                this.emit('leak',[x,y],bugs[b.kind].loss)
                b.hp=0
                if(!this.lives){this.phase='lost';return}
            }
        }
        for(const [i,t] of this.slots.entries()){
            if(!t)continue
            t.cooldown=Math.max(0,t.cooldown-dt);t.kick=Math.max(0,t.kick-dt)
            if(!t.cooldown)this.fire(t,this.map.pads[i])
        }
        for(const g of this.guards){
            g.cooldown=Math.max(0,g.cooldown-dt)
            if(!g.cooldown)this.cast(g)
        }
        this.bolts=this.bolts.filter(m=>{
            const def=towers[m.kind],b=m.to,d=dist(m.x,m.y,b),step=(m.hero===undefined?def.speed:670)*dt
            const radius=m.area??def.splash
            if(!b.hp&&!radius)return false
            if(d>step+4){m.x+=(b.x-m.x)*step/d;m.y+=(b.y-m.y)*step/d;return true}
            this.hit(b,m.damage,m.kind,m.hero)
            if(radius)for(const other of this.enemies){
                if(other!==b&&dist(b.x,b.y,other)<=radius)this.hit(other,Math.round(m.damage*.76),m.kind,m.hero)
            }
            this.emit('hit',[b.x,b.y],m.kind===3?1:m.kind)
            return false
        })
        this.enemies=this.enemies.filter(b=>b.hp>0)
        if(!this.queue.length&&!this.enemies.length){
            this.bolts=[]
            this.gold+=30+this.wave*4
            this.pollen+=2
            for(const g of this.guards)g.cooldown=0
            this.phase=this.wave===this.map.waves?'won':'ready'
            for(const t of this.slots)if(t){t.kick=0;t.cooldown=0}
        }
    }
}
