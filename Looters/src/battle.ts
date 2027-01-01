import { OpenTiles, inBox, inEllipse, targetDistance } from './roads'
import { clamp, clock, center, def, structure } from './model'
import type { Point, Def, Structure, Data, Unit, Mission, Village } from './model'
export const rate=20
export const timeLimit=180*rate
const side=44
const key=(x:number,y:number)=>y*side+x
const cell=(p:Point)=>key(Math.floor(p.x),Math.floor(p.y))
const coord=(i:number)=>({x:i%side+.5,y:Math.floor(i/side)+.5})
const length2d=(x:number,y:number)=>Math.sqrt(x*x+y*y)
const snap=(value:number)=>Math.floor(value*1e6+.5)/1e6
const distance=(p:Point,q:Point)=>length2d(q.x-p.x,q.y-p.y)
const near=(p:Point,b:Fort)=>length2d(Math.max(0,Math.abs(p.x-b.x)-b.d.n/2),Math.max(0,Math.abs(p.y-b.y)-b.d.n/2))
const dirs=[[0,-1],[-1,0],[0,1],[1,0],[-1,-1],[-1,1],[1,-1],[1,1]]
const flanks=[[0,1],[2,1],[0,3],[2,3]]
const half=(n:number)=>({x:(n%88+.5)/2,y:(Math.floor(n/88)+.5)/2})
const preferred=(d:Unit,f:Fort)=>d.prefer===200&&[200,201,202,203].includes(f.d.t)||
    d.prefer===300&&f.d.damage>0||d.prefer===400&&f.d.t===400
export type Fort=Point & {b:Structure,d:Def,hp:number,next:number,guards:number[],angle:number,
    hidden?:boolean,victims?:Soldier[],lock?:Soldier,deadline?:number,
    facing?:number,cast?:{start:number,turn:number,launch:number,from:number,to:number}}
export type Soldier=Point & {id:number,d:Unit,hp:number,next:number,route:number[],target?:Fort,guard:boolean,
    opponent?:Soldier,attack:number,dir:number,walking:boolean,flip:boolean,deadline?:number,
    swing?:{start:number,foe?:Soldier,fort?:Fort,damage:number}}
export type Effect=Point & {kind:string,start:number,end:number,tx:number,ty:number,size:number,speed?:number,arc?:boolean}
// Attack::attack_update runs after AI. It makes a skill available only after the deadline.
// Finishing a long animation also restarts the interval from its completion tick.
function beginAttack(owner:Fort|Soldier,tick:number,windup:number){
    const period=Math.floor(owner.d.interval*rate+1e-6)
    const ready=Math.max((owner.deadline??tick+period)+1,tick+windup)
    owner.deadline=ready+period
    owner.next=ready+1
}
export function rating(ra:number,rb:number,stars:number){
    const expected=1/(1+Math.pow(10,Math.trunc((rb-ra)/400)))
    return Math.ceil(stars>0?32*(1-expected)*stars/3:-32*expected)
}
export function mission(v:Village,level:number):Mission{
    const vs=level<0
    const l=v.d.levels[level],p=v.p,last=p.raided[level]||[0,0]
    const reward=500*Math.pow(2,-level)
    return {rules:5,level,...(vs?{ra:p.cups,rb:p.cups,win:rating(p.cups,p.cups,3),loss:rating(p.cups,p.cups,0)}:{}),name:vs?'前哨 '+(-level):l.name,gold:vs?reward:l.gold-last[0],food:vs?reward:l.food-last[1],
        army:{...p.army},ranks:{...p.ranks},orders:[],ticks:0,percent:0,stars:0,loot:[0,0],when:clock(),cups:0}
}

export function defendVillage(v:Village){
    const {p,d}=v
    const cannon=v.built(300)[0]
    if(!cannon||p.tutorial!==1)return
    const m=mission(v,0)
    m.name='地精来袭';m.gold=m.food=0;m.army={3:d.invaders};m.ranks={}
    m.layout=p.buildings.filter(b=>b.job!=='build').map(b=>[b.t,b.l,b.x,b.y,0,Number(b.locked)])
    const a=new Battle(d,m)
    let drop:Point|undefined,best=Infinity
    for(let j=0;j<44;j++)for(let i=0;i<44;i++){
        const len=(i-cannon.x-1)**2+(j-cannon.y-1)**2
        if(len<25||len>=best)continue
        if(p.buildings.some(b=>{
            const n=v.info(b).n
            return b.t<600&&i>=b.x-1&&i<=b.x+n&&j>=b.y-1&&j<=b.y+n
        }))continue
        drop={x:i+.5,y:j+.5};best=len
    }
    if(!drop)return
    for(let i=0;i<d.invaders;i++)a.order(3,drop)
    while(a.tick<900&&!a.exhausted&&a.percent<100)a.advance()
    m.ticks=a.tick;m.stars=a.stars;m.percent=a.percent
    p.drill=m
    if(!a.stars&&a.tick<900){p.stats.defended=1;v.advance()}
    return m
}
export class Battle {
    forts:Fort[]=[]
    tiles:(Fort|undefined)[]=[]
    troops:Soldier[]=[]
    effects:Effect[]=[]
    fields:{u:Unit,p:Point,until:number,next:number}[]=[]
    stock:Record<number,number>
    special:Fort[]=[]
    projectiles:{f:Fort,victim:Soldier,at:Point,end:number}[]=[]
    get modern(){return this.m.rules===2||this.indexed}
    get timed(){return this.m.rules===5}
    get retarget(){return this.m.rules===4||this.timed}
    get indexed(){return this.m.rules===3||this.retarget}
    tick=0
    applied=0
    total=0
    done=0
    serial=0
    sounds:string[]=[]
    constructor(public data:Data,public m:Mission){
        const layout=m.layout??(m.level>=0?data.levels[m.level].layout:data.villages[-m.level])
        this.stock={...m.army}
        layout.forEach((row,i)=>{
            const b=structure(i+1,row,0),d=def(data,b),guards:number[]=[]
            for(let j=6;j<row.length;j+=2)for(let a=0;a<row[j+1];a++)guards.push(row[j])
            const f:Fort={b,d,...center(b,d.n),hp:d.hp,next:0,guards,angle:2}
            this.forts.push(f)
            if(d.trigger||this.modern&&d.reveal){
                f.hidden=true
                if(this.modern)this.special.push(f)
            }
            if(d.t>=600||d.trigger)return
            for(let x=b.x;x<b.x+d.n;x++)for(let y=b.y;y<b.y+d.n;y++)this.tiles[key(x,y)]=f
            if(this.scoring(f))this.total++
        })
    }
    scoring(f:Fort){return f.d.t<600&&f.d.t!==400&&!(f.d.t>=501&&f.d.t<=503)}
    get percent(){return Math.floor(this.done*100/this.total)}
    get stars(){return Number(this.percent>=50)+Number(this.percent===100)+Number(this.forts.some(f=>f.d.t===100&&f.hp<=0))}
    get exhausted(){
        return !Object.keys(this.stock).some(t=>+t<=10&&this.stock[+t]>0)&&!this.troops.some(u=>!u.guard)&&!this.fields.length
    }
    canDrop(p:Point,t:number){
        return t>0&&this.stock[t]>0&&p.x>=0&&p.y>=0&&p.x<44&&p.y<44&&
            (t>10||!this.forts.some(f=>f.hp>0&&f.d.t<600&&!f.d.trigger&&near(p,f)<1))
    }
    order(t:number,p:Point){
        if(!this.canDrop(p,t))return false
        this.m.orders.push([this.tick,t,p.x,p.y])
        this.dispatch()
        return true
    }
    private dispatch(){
        while(this.applied<this.m.orders.length&&this.m.orders[this.applied][0]===this.tick){
            const [,t,x,y]=this.m.orders[this.applied++]
            this.stock[t]--
            const u=this.data.units[t*100+(this.m.ranks[t]||1)]
            if(t<=10)this.spawn(u,{x,y},false)
            else this.fields.push({u,p:{x,y},until:this.tick+Math.ceil(u.interval*u.hits*rate),next:this.tick})
        }
    }
    private spawn(d:Unit,p:Point,guard:boolean){
        const id=++this.serial
        this.troops.push({id,d,x:snap(p.x+Math.cos(id*2.4)*.16),y:snap(p.y+Math.sin(id*2.4)*.16),
            hp:d.hp,next:0,guard,attack:0,route:[],dir:1,walking:false,flip:false})
    }
    // FindRoad.cpp: half-tile grid, 10/14 step cost, 140 extra for a wall.
    // A popped wall redirects the attack to its near side. Diagonals need one open flank.
    private search(u:Soldier,target:Fort){
        const start=Math.floor(clamp(u.x*2,0,87))+88*Math.floor(clamp(u.y*2,0,87))
        const open=[start],cost=new Map([[start,0]]),score=new Map([[start,0]]),parent=new Map<number,number>()
        const closed=new Set<number>()
        const heap=this.indexed?new OpenTiles(score):undefined
        heap?.insertOrDecrease(start)
        const at=(x:number,y:number)=>this.tiles[key(x>>1,y>>1)]
        let end=start,found=false
        search:while(heap?heap.size:open.length){
            let cell:number
            if(heap)cell=heap.pop()
            else {
                let best=0
                for(let i=1;i<open.length;i++)if(score.get(open[i])!<score.get(open[best])!)best=i
                cell=open[best];open[best]=open[open.length-1];open.pop()
            }
            closed.add(cell)
            const x=cell%88,y=Math.floor(cell/88)
            end=cell
            if(this.indexed?inBox(half(cell),target,target.d.n,u.d.radius):near(half(cell),target)<=Math.max(.26,u.d.radius)){found=true;break}
            const here=at(x,y)
            if(here?.d.t===400&&here.hp>0&&cell!==start){
                u.target=here;end=parent.get(cell)!;found=true;break
            }
            const pass=[false,false,false,false]
            for(let i=0;i<8;i++){
                if(i>=4&&!pass[flanks[i-4][0]]&&!pass[flanks[i-4][1]])continue
                const a=x+dirs[i][0],b=y+dirs[i][1]
                if(a<0||b<0||a>=88||b>=88)continue
                const obstacle=at(a,b),solid=obstacle&&obstacle.hp>0&&!obstacle.hidden
                // Unit::is_love_target accepts any non-wall building when no type is preferred.
                if(solid&&(preferred(u.d,obstacle)||this.retarget&&u.d.prefer===-1&&obstacle.d.t!==400)){
                    u.target=obstacle;found=true;break search
                }
                if(solid&&obstacle.d.t!==400)continue
                if(i<4)pass[i]=true
                const next=b*88+a
                if(closed.has(next))continue
                const g=cost.get(cell)!+(i<4?10:14)+(solid?140:0)
                if(g>=(cost.get(next)??Infinity))continue
                if(!heap&&!cost.has(next))open.push(next)
                parent.set(next,cell);cost.set(next,g)
                score.set(next,g+(Math.abs(a-target.x*2)+Math.abs(b-target.y*2))*10)
                heap?.insertOrDecrease(next)
            }
        }
        if(this.indexed&&!found)return []
        const route:number[]=[]
        while(end!==start&&parent.has(end)){route.push(end);end=parent.get(end)!}
        return route.reverse()
    }
    // Rules v1. A wall can be attacked if a detour is more expensive.
    private path(u:Soldier,f:Fort){
        const start=cell(u),goal=cell(f)
        const open=[start],prev=new Map<number,number>(),dist=new Map([[start,0]])
        const score=new Map([[start,0]])
        const range=Math.max(.51,u.d.radius)
        let current=start
        while(open.length){
            let best=0
            for(let i=1;i<open.length;i++)if(score.get(open[i])!<score.get(open[best])!)best=i
            current=open[best]
            open[best]=open[open.length-1];open.pop()
            if(near(coord(current),f)<=range||current===goal)break
            const x=current%side,y=Math.floor(current/side)
            for(const n of [x>0?current-1:-1,x<43?current+1:-1,y>0?current-side:-1,y<43?current+side:-1]){
                if(n<0)continue
                const b=this.tiles[n]
                if(b&&b.hp>0&&b.d.t!==400&&b!==f)continue
                const cost=dist.get(current)!+1+(b&&b.hp>0&&b!==f?clamp(b.hp/200,5,24):0)
                if(cost>=(dist.get(n)??Infinity))continue
                prev.set(n,current);dist.set(n,cost);score.set(n,cost+distance(coord(n),f))
                if(!open.includes(n))open.push(n)
            }
        }
        const route:number[]=[]
        while(current!==start&&prev.has(current)){route.unshift(current);current=prev.get(current)!}
        for(let i=0;i<route.length;i++){
            const wall=this.tiles[route[i]]
            if(wall?.d.t===400&&wall.hp>0){u.target=wall;return route.slice(0,i)}
        }
        return route
    }
    private choose(u:Soldier,jump:boolean){
        let best=Infinity
        const t=u.d.t
        for(const f of this.forts){
            if(f.hp<=0||f.d.t>=600||f.hidden||f.d.trigger)continue
            if(f.d.t===400&&t!==5)continue
            if(this.modern&&f.d.t===400&&t===5){
                const {x,y}=f.b
                const wall=(i:number,j:number)=>{
                    if(this.retarget&&(i<0||i>=side||j<0||j>=side))return false
                    const o=this.tiles[key(i,j)];return o&&o.d.t===400&&o.hp>0
                }
                // UnitWorld.cpp uses (index.y + 1, index.y) as its second probe.
                const secondX=this.retarget?y+1:x+1
                if(!(wall(x-1,y)&&wall(secondX,y)||wall(x,y-1)&&wall(x,y+1)))continue
            }
            const pref=this.modern?preferred(u.d,f):(t===3&&[200,201,202,203].includes(f.d.t))||([4,6].includes(t)&&f.d.damage>0)||(t===5&&f.d.t===400)
            const score=this.indexed?targetDistance(u,f,f.d.n)+(pref?-1e7:0):near(u,f)+(pref?-90:0)
            if(score<best){best=score;u.target=f}
        }
        if(u.target)u.route=jump?[]:this.modern?this.search(u,u.target):this.path(u,u.target)
    }
    fx(kind:string,p:Point,t:Point,size=1,len=7){
        this.effects.push({kind,x:p.x,y:p.y,tx:t.x,ty:t.y,size,start:this.tick,end:this.tick+len})
    }
    private hit(f:Fort,damage:number){
        if(f.hp<=0||f.d.trigger||f.hidden)return
        f.hp=Math.max(0,f.hp-damage)
        if(f.hp<=0){
            if(this.scoring(f))this.done++
            this.fx('ruin',f,f,f.d.n,13)
            this.sounds.push('building_destroyed_01')
        }
    }
    private walk(u:Soldier,target:Point,amount:number){
        const dx=target.x-u.x,dy=target.y-u.y
        u.flip=dx-dy>0;u.dir=dx+dy>0.45*Math.abs(dx-dy)?2:dx+dy<-.45*Math.abs(dx-dy)?0:1
        const delta=Math.min(1,amount/Math.max(.001,length2d(dx,dy)))
        u.x=snap(u.x+dx*delta);u.y=snap(u.y+dy*delta)
        u.walking=amount>0
    }
    private strike(u:Soldier,damage:number,foe?:Soldier,f?:Fort){
        const d=u.d
        if(foe){
            const healing=d.t===8
            if(healing&&this.modern){
                for(const ally of this.troops)if(!ally.guard&&!ally.d.flying&&ally.hp>0&&distance(ally,foe)<=d.splash)
                    ally.hp=Math.min(ally.d.hp,ally.hp-damage)
            }else foe.hp=Math.min(foe.d.hp,foe.hp-damage)
            this.fx(healing?'heal':'shot',u,foe)
            return
        }
        if(!f)return
        if(d.t===3&&[200,201,202,203].includes(f.d.t)||d.t===5&&f.d.t===400)damage*=d.factor
        this.hit(f,damage)
        if(d.splash>0)for(const other of this.forts)if(other!==f&&other.d.t<600&&near(f,other)<=d.splash)this.hit(other,damage)
        if(d.t===5){u.hp=0;this.fx('blast',u,u,1,19)}
        this.fx(d.radius>1?'shot':'hit',u,f)
        if(d.t===1)this.sounds.push('barbarian_sword_swing_hit_14')
    }
    private startStrike(u:Soldier,damage:number,foe?:Soldier,fort?:Fort){
        if(this.timed){
            beginAttack(u,this.tick,u.d.windup)
            u.attack=this.tick+u.d.windup
            u.swing={start:this.tick,foe,fort,damage}
        }else{
            u.attack=this.tick+8
            u.next=this.tick+Math.max(1,Math.round(u.d.interval*rate))
            this.strike(u,damage,foe,fort)
        }
    }
    private soldier(u:Soldier){
        if(u.swing){
            const {damage,foe,fort}=u.swing
            if((foe||fort)!.hp<=0){
                u.swing=undefined;u.next=0;u.attack=0;u.deadline=undefined
            }else{
                if(this.tick>=u.attack){
                    u.swing=undefined
                    this.strike(u,damage,foe,fort)
                }
                return
            }
        }
        const d=u.d,healing=d.t===8
        let speed=d.speed/rate,damage=d.damage,jump=d.flying
        for(const a of this.fields)if(!u.guard&&distance(a.p,u)<a.u.radius){
            if(a.u.t===13){speed*=1.5;damage*=1+a.u.boost/100}
            if(a.u.t===14)jump=true
        }
        let foe:Soldier|undefined,shortest=healing||u.guard?Infinity:4.5
        // Preserve an active building target while moving or preparing a hit.
        if(u.guard||healing||(!this.timed||!u.target)&&![3,4,5,6].includes(d.t)){
            for(const other of this.troops){
                if(other===u||other.hp<=0||(healing?(other.guard||other.d.t===8):other.guard===u.guard))continue
                if(this.timed&&!u.guard&&!healing&&!(d.flying?other.d.air:other.d.ground))continue
                if(!healing&&other.d.flying&&!(this.modern?d.air:[2,7,9].includes(d.t)))continue
                if(healing&&this.modern&&(other.d.flying||other.hp>=other.d.hp))continue
                const dist=distance(other,u)
                if(dist<shortest){foe=other;shortest=dist}
            }
        }
        if(foe){
            u.target=undefined;u.route=[]
            if(shortest>Math.max(.7,d.radius)){this.walk(u,foe,speed);return}
            this.walk(u,foe,0)
            if(u.next<=this.tick)this.startStrike(u,damage,foe)
            return
        }
        if(u.guard||healing){u.walking=false;return}
        if(!u.target||u.target.hp<=0){
            u.target=undefined;this.choose(u,jump)
            if(this.timed){u.walking=false;return}
        }
        const f=u.target
        if(!f)return
        if(this.indexed?!inBox(u,f,f.d.n,d.radius):near(u,f)>Math.max(.53,d.radius)){
            let dest=f as Point
            if(!jump&&u.route.length){
                dest=this.modern?half(u.route[0]):coord(u.route[0])
                if(distance(u,dest)<speed+.01)u.route.shift()
            }
            this.walk(u,dest,speed)
            return
        }
        this.walk(u,f,0)
        if(u.next<=this.tick)this.startStrike(u,damage,undefined,f)
    }
    private traps(){
        for(const f of this.special){
            const d=f.d
            if(f.hp<=0)continue
            if(f.hidden){
                if(d.reveal&&this.percent>=51||this.troops.some(u=>u.hp>0&&!u.guard&&
                    (d.reveal||!u.d.flying)&&distance(u,f)<=(d.trigger||d.reveal))){
                    f.hidden=false
                    f.next=this.tick+(d.delay||0)
                    if(d.eject)f.victims=this.troops.filter(u=>u.hp>0&&!u.guard&&!u.d.flying&&distance(u,f)<=d.trigger!)
                }
                continue
            }
            if(!d.trigger||this.tick<f.next)continue
            f.hp=0
            let capacity=d.eject||0
            for(const u of f.victims||this.troops){
                if(u.hp<=0||u.guard||u.d.flying)continue
                if(d.eject){
                    if(u.d.size>capacity)continue
                    capacity-=u.d.size;u.hp=0
                    this.fx('eject',u,{x:u.x-3,y:u.y-3},1,12)
                }else if(distance(u,f)<=d.blast!)u.hp-=d.power!
            }
            this.fx(d.eject?'hit':'blast',f,f,1,17)
        }
    }
    private impact(f:Fort,victim:Soldier,at:Point){
        const d=f.d
        if(this.timed){
            // Missle::onarrive keeps the Unit pointer even for the non-following arc.
            if(victim.hp>0)victim.hp=Math.max(0,victim.hp-d.damage)
            if(d.travel)this.fx('tower_effect_cannon_adv1_bomb_explode',at,at,1,12)
            return
        }
        for(const u of this.troops){
            if(u.guard||u.hp<=0||!(u.d.flying?d.air:d.ground))continue
            if(d.splash>0?distance(u,at)<=d.splash:u===victim)u.hp-=d.damage
        }
        if(d.splash)this.fx('blast',at,at,1,8)
    }
    plunder(value:number,gold:boolean){
        if(!this.modern)return Math.floor(value*this.percent/100)
        if(this.m.stores)return this.m.stores.reduce((sum,row)=>{
            const f=this.forts[row[0]-1]
            return sum+Math.round(row[gold?2:3]*(f.d.hp-Math.max(0,f.hp))/f.d.hp)
        },0)
        const targets=this.forts.filter(f=>f.d.t===100||(gold?[202,203]:[200,201]).includes(f.d.t))
        let sum=0
        targets.forEach((f,i)=>{
            const amount=Math.floor(value*(i+1)/targets.length)-Math.floor(value*i/targets.length)
            sum+=Math.round(amount*(f.d.hp-Math.max(0,f.hp))/f.d.hp)
        })
        return sum
    }
    private release(f:Fort,target:Soldier){
        const d=f.d
        if(!d.travel){this.impact(f,target,target);return}
        const at={x:target.x,y:target.y}
        this.projectiles.push({f,victim:target,at,end:this.tick+d.travel})
        this.effects.push({kind:'missile',x:f.x+d.n/2,y:f.y+d.n/2,tx:at.x,ty:at.y,start:this.tick,
            end:this.tick+d.travel,size:1,speed:d.missileSpeed,arc:d.arc})
    }
    private timedTower(f:Fort){
        const d=f.d
        if(f.lock&&f.lock.hp<=0){f.lock=undefined;f.cast=undefined;f.next=0}
        if(f.cast){
            if(this.tick>=f.cast.launch){
                f.facing=f.cast.to
                f.cast=undefined
                this.release(f,f.lock!)
            }
            return
        }
        if(this.tick<f.next)return
        const inside=(p:Point,o:Point)=>inEllipse(p,o,d.radius)&&!inEllipse(p,o,d.min)
        if(!f.lock){
            let best=Infinity
            for(const u of this.troops){
                if(u.hp<=0||u.guard||!(u.d.flying?d.air:d.ground)||!inside(u,f))continue
                const n=targetDistance(u,f,0)
                if(n<best||best===0){f.lock=u;best=n}
            }
            if(f.lock&&f.deadline!==undefined)f.deadline=this.tick+Math.floor(d.interval*rate+1e-6)
            return
        }
        const target=f.lock
        // enumAreaUnits acquires from the centre. Attack::checkRangeTM rechecks from the base.
        const base={x:f.x+d.n/2,y:f.y+d.n/2}
        if(!inside(target,base)){f.lock=undefined;return}
        const dx=target.x-base.x,dy=target.y-base.y
        f.angle=clamp(Math.round(Math.atan2(dx+dy,Math.abs(dx-dy))*1.6+3.5),1,6)*(dx>dy?-1:1)
        const from=f.facing||1
        let to=from
        if(d.t===304){
            const alpha=Math.atan2(-(dx+dy)*8,(dx-dy)*16)
            const right=alpha<0&&alpha>=-Math.PI/3||alpha>0&&alpha<Math.PI*2/3
            to=clamp(from+(right?1:-1),1,3)
        }
        const turn=from!==to?d.turn:0,windup=d.windup+turn
        beginAttack(f,this.tick,windup)
        if(d.t===300||d.t===304){
            this.fx('cannon',f,f,1,11)
            this.sounds.push('cannon_fire3')
        }
        if(windup)f.cast={start:this.tick,turn,launch:this.tick+windup,from,to}
        else this.release(f,target)
    }
    private defend(f:Fort){
        const d=f.d
        if(f.hidden||f.hp<=0||(!d.damage&&!f.guards.length))return
        if(this.timed&&!f.guards.length)return this.timedTower(f)
        if(f.next>this.tick)return
        let nearest:Soldier|undefined,dist=Infinity
        for(const u of this.troops){
            if(u.hp<=0||u.guard)continue
            if(this.modern&&!f.guards.length?!(u.d.flying?d.air:d.ground):u.d.flying?[300,304].includes(d.t):d.t===303)continue
            const tower=this.indexed&&!f.guards.length
            const n=tower?targetDistance(u,f,0):distance(u,f)
            if(tower?inEllipse(u,f,d.radius)&&!inEllipse(u,f,d.min):(this.modern?n>d.min:n>=d.min)&&n<=(f.guards.length?7:d.radius)){
                if(this.modern&&f.lock===u){nearest=u;break}
                if(n<dist){nearest=u;dist=n}
            }
        }
        if(!nearest)return
        if(f.guards.length){
            const id=f.guards.shift()!
            this.spawn(this.data.units[id*100+1]||this.data.units[101],f,true)
            f.next=this.tick+8
            return
        }
        const dx=nearest.x-f.x,dy=nearest.y-f.y
        f.angle=clamp(Math.round(Math.atan2(dx+dy,Math.abs(dx-dy))*1.6+3.5),1,6)*(dx>dy?-1:1)
        this.fx('cannon',f,f,1,11)
        const flight=this.modern?d.flight:d.t===304?13:6
        if(flight)this.fx('ball',f,nearest,d.t===304?2:1,flight)
        this.sounds.push('cannon_fire3')
        f.next=this.tick+Math.max(1,Math.round(d.interval*rate))
        if(this.modern){
            f.lock=nearest
            if(flight)this.projectiles.push({f,victim:nearest,at:{x:nearest.x,y:nearest.y},end:this.tick+flight})
            else this.impact(f,nearest,nearest)
            return
        }
        for(const u of this.troops)if(!u.guard&&(u===nearest||d.splash>0&&distance(u,nearest)<=d.splash))u.hp-=d.damage
    }
    advance(){
        this.dispatch()
        for(const f of this.fields){
            if(f.next>this.tick)continue
            f.next+=Math.max(1,Math.round(f.u.interval*rate))
            if(f.u.t===11)for(const b of this.forts)if(b.d.t<600&&near(f.p,b)<=f.u.radius)this.hit(b,f.u.damage)
            if(f.u.t===12)for(const u of this.troops)if(!u.guard&&distance(f.p,u)<=f.u.radius)u.hp=Math.min(u.d.hp,u.hp-f.u.damage)
        }
        this.traps()
        while(this.projectiles.length&&this.projectiles.some(p=>p.end<=this.tick)){
            const p=this.projectiles.splice(this.projectiles.findIndex(p=>p.end<=this.tick),1)[0]
            this.impact(p.f,p.victim,p.at)
        }
        for(const f of this.forts)this.defend(f)
        for(const u of this.troops)if(u.hp>0)this.soldier(u)
        if(this.timed){
            // UnitWorld::step invalidates incidental wall targets when a breach opens.
            const breach=this.troops.some(u=>u.target?.d.t===400&&u.target.hp<=0)
            for(const u of this.troops){
                const f=u.target
                if(f&&(f.hp<=0||breach&&f.d.t===400&&u.d.prefer!==400)){
                    u.target=undefined;u.route=[];u.swing=undefined;u.attack=0;u.next=0;u.deadline=undefined;u.walking=false
                }
            }
        }
        for(const u of this.troops)if(u.hp<=0)this.fx('die',u,u,1,16)
        this.troops=this.troops.filter(u=>u.hp>0)
        this.tick++
        this.fields=this.fields.filter(a=>a.until>this.tick)
        this.effects=this.effects.filter(a=>a.end>this.tick)
        if(!this.troops.some(u=>!u.guard&&u.d.t!==8)&&!Object.keys(this.stock).some(t=>+t<11&&+t!==8&&this.stock[+t]))
            this.troops=this.troops.filter(u=>u.guard)
    }
    restore(){
        while(this.tick<this.m.ticks){this.advance();this.sounds.length=0}
        this.dispatch()
    }
    settle(v:Village){
        const m=this.m,p=v.p
        if(p.active!==m)return
        m.ticks=this.tick;m.stars=this.stars;m.percent=this.percent
        const loot=[this.plunder(m.gold,true),this.plunder(m.food,false)]
        m.loot=[v.gain('gold',loot[0]),v.gain('food',loot[1])]
        if(m.level>=0){
            const l=p.raided[m.level]||[0,0]
            p.raided[m.level]=[l[0]+loot[0],l[1]+loot[1]]
            p.stars[m.level]=Math.max(p.stars[m.level]||0,m.stars)
        }else{
            m.cups=Math.max(-p.cups,rating(m.ra??p.cups,m.rb??p.cups,m.stars))
            p.cups+=m.cups
        }
        v.record('lootgold',loot[0]);v.record('lootfood',loot[1])
        for(const f of this.forts)if(f.hp<=0&&!f.d.trigger){
            v.record('destroy'+f.d.t);v.experience(f.d.destroyXP||0)
        }
        v.advance()
        p.reports.unshift(m);p.reports=p.reports.slice(0,25)
        p.active=undefined
    }
}
