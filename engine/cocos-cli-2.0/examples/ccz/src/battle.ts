import { Army, alive, clamp, copyOfficer, distance, hostile, position } from './army'
import type { Pos, Row, Unit } from './army'

export interface Move extends Pos { cost: number, path: Pos[] }
export interface Action {
    unit: Unit, move: Move, target?: Unit, spell?: number, item?: number
}
export interface Effect { at: Pos, text: string, heal?: boolean }
export interface Playback {
    id: number, path: Pos[], effects: Effect[], target?: Pos, spell?: number, counter?: number
}
export const weatherNames = ['晴','阴','雨','暴雨','雪']
export const stateNames = ['奋起','坚固','练兵','昂扬','霸气','强行','压迫','咒骂','钝兵','虚脱','衰弱','迟缓','','','中毒','混乱','定身','封咒']
export const sides = ['我军','友军','敌军']
export function range(type: number,a: Pos,b: Pos) {
    const d=distance(a,b),x=Math.abs(a.x-b.x),y=Math.abs(a.y-b.y)
    switch(type) {
        case 0: return d<=1
        case 1: return x<=1 && y<=1
        case 2: case 3: case 4: return d>=2 && d<=type
        case 5: return d>=1 && d<=3 && (!x || !y)
        case 6: return d<=2
        case 7: case 8: return d>=4 && d<=type-3
        case 9: return d===2 && (!x || !y)
        case 10: return true
        case 11: return d===0
        case 12: case 13: return d<=type-9
        default: return false
    }
}
export function facing(a: Pos,b: Pos) {
    return Math.abs(a.x-b.x)>Math.abs(a.y-b.y) ? (b.x>a.x ? 0 : 1) : (b.y>a.y ? 2 : 3)
}
export function owned(u: Unit,k: number) {
    if (k===2) return u.owner===2 && !u.helper
    if (k===3) return u.owner===2 && u.helper
    if (k===4) return u.owner!==2
    if (k===5) return u.owner===2
    return k<0 || k===6 || u.owner===k
}
export function within(u: Pos,c: Row) {
    return c.DstX===-1 || (u.x>=c.OriginX && u.x<=c.DstX && u.y>=c.OriginY && u.y<=c.DstY)
}
export class Battle extends Army {
    get f() { return this.s.field! }
    get stage(): Row { return this.db.S[this.s.at] }
    get map() { return this.db.maps[this.f.map] }
    get living() { return this.f.units.filter(alive) }
    get ready() { return this.living.filter(u=>u.owner===this.f.side && !u.done && !u.states[15]) }
    unit(id: number) { return this.s.field?.units.find(u=>u.id===id) }
    at(p: Pos) { return this.f.units.find(u=>alive(u) && !distance(u,p)) }
    inside(p: Pos) { return p.x>=0 && p.y>=0 && p.x<this.map.w && p.y<this.map.h }
    tile(p: Pos) {
        const i=p.x+p.y*this.map.w
        return this.f.objects[i]?.TileType ?? this.map.tiles[i] ?? 0
    }
    buff(u: Unit,p: Pos=u) { return this.db.TerrainData.Battle[this.team(u).Type]?.[this.tile(p)] ?? 100 }
    cost(u: Unit,p: Pos) {
        const n=this.db.TerrainData.Move[this.team(u).Type]?.[this.tile(p)] ?? 255
        return n<255 && this.effect(u,17) ? 1 : n
    }
    deploy() {
        const s=this.s, pre: Row[]=this.stage.PreSetting
        const cfg=pre.find(x=>x.InstructType===46)!
        const level=this.average(s.selected)+cfg.Level
        s.field={round:0,side:2,name:pre.find(x=>x.InstructType===6)!.PlaceName,
            map:cfg.MapIndex,units:[],max:cfg.MaxTurns,weather:0,climate:cfg.Weather,objects:{},
            targets:[],zones:[],focus:{x:0,y:0},win:'',lose:'',last:-1,checked:[],first:true}
        for (const cmd of pre) {
            const owner=[49,47,48].indexOf(cmd.InstructType)
            if (owner<0) continue
            for (const def of Object.values<Row>(cmd.DataDic)) {
                const id=owner===0 ? s.selected[def.BFIndex] : def.UnitNum
                if (id===undefined || !this.hero(id) || this.unit(id)) continue
                const o=owner===0 ? copyOfficer(this.officer(id)) :
                    this.create(id,clamp(level+def.LevelAdd,1,50),def.TeamLimit)
                this.f.units.push({...o,...position(def),dir:def.Direction,pose:1,owner,helper:def.IsEnemyHelper,
                    ai:def.AIType?.Type ?? 1,target:def.AIType?.Target ?? {},hidden:def.IsHidden,
                    hp:this.hp(o),mp:this.mp(o),done:false,out:false,states:Array(19).fill(0)})
            }
        }
        this.focus(this.living[0] ?? this.f.units[0])
    }
    focus(p?: Pos) { if (p && this.s.field) this.f.focus={x:p.x,y:p.y} }
    clearOverlap() {
        const used=new Set<number>()
        for (const u of this.living) {
            if (!this.inside(u) || used.has(u.x+u.y*this.map.w)) {
                let best=Infinity,point: Pos | undefined
                for (let i=0;i<this.map.tiles.length;i++) {
                    const p={x:i%this.map.w,y:Math.floor(i/this.map.w)}
                    if (!used.has(i) && !this.at(p) && this.cost(u,p)<255 && distance(u,p)<best) {
                        best=distance(u,p)
                        point=p
                    }
                }
                if (point) Object.assign(u,point)
            }
            used.add(u.x+u.y*this.map.w)
        }
    }
    stepRange(u: Unit) {
        return u.states[16] ? 0 : Math.max(1,this.team(u).Move+this.effect(u,15)+(u.states[5]?2:0)-(u.states[11]?2:0))
    }
    // Dijkstra with terrain costs. Allies can be crossed but never share the destination.
    moves(u: Unit): Move[] {
        const start: Move={x:u.x,y:u.y,cost:0,path:[]}, budget=this.stepRange(u)
        const queue=[start], result: Move[]=[], width=this.map.w
        const best=new Map([[u.y*width+u.x,0]])
        const occupied=new Map(this.living.map(v=>[v.x+v.y*width,v]))
        const pass=this.effect(u,16)
        while (queue.length) {
            queue.sort((a,b)=>b.cost-a.cost)
            const here=queue.pop()!,idx=here.x+width*here.y
            if (here.cost!==best.get(idx)) continue
            if (!occupied.has(idx) || occupied.get(idx)===u) result.push(here)
            if (here.cost>=budget) continue
            for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]) {
                const p={x:here.x+dx,y:here.y+dy}, k=p.x+p.y*width
                if (!this.inside(p)) continue
                const other=occupied.get(k)
                if (other && !pass && hostile(u,other)) continue
                const cost=here.cost+Math.max(1,this.cost(u,p))
                if (cost>budget || cost>=(best.get(k)??Infinity)) continue
                best.set(k,cost)
                queue.push({...p,cost,path:here.path.concat(p)})
            }
        }
        return result
    }
    attackRange(u: Unit) { return this.effect(u,23) ? 6 : this.team(u).NumAttackRange }
    attackable(u: Unit,from: Pos,t: Unit) {
        return alive(t) && hostile(u,t) && range(this.attackRange(u),from,t)
    }
    availableSpells(u:Unit,from:Pos=u) {
        const known=this.spells(u)
        if (!this.effect(u,33)) return known
        const all=new Set(known)
        for (const v of this.living) {
            if (v!==u && range(1,from,v)) for (const spell of this.spells(v)) all.add(spell)
        }
        return [...all].sort((a,b)=>a.Num-b.Num)
    }
    mpCost(u: Unit,m: Row) {
        const weapon=this.item(1,u.equip[1])
        return Math.ceil(m.Consume/(weapon?.NumEffect===31 ? Math.max(1,weapon.ValueEffect) : 1))
    }
    castLimit(u:Unit,m:Row) {
        if (u.states[17]) return '封咒中'
        if (u.mp<this.mpCost(u,m)) return '策略值不足'
        if (m.NumEffect===5 && u.hp<50) return '体力不足'
        const w=this.f.weather
        if (m.NumEffect===28 && w!==0) return '需要晴天'
        if (m.NumEffect===26 && w!==1) return '需要阴天'
        if (m.NumEffect===25 && w<2) return '需要雨雪天'
        if (m.Type===1 && w>=2) return '雨雪天禁用'
        return ''
    }
    canCast(u:Unit,m:Row) { return !this.castLimit(u,m) }
    validSpell(u: Unit,from: Pos,t: Unit,m: Row) {
        if (!alive(t) || !this.canCast(u,m)) return false
        if (m.Target===2) return u===t
        if (hostile(u,t)!==(m.Target===0)) return false
        if (m.NumEffect===23 && (u===t || !t.done)) return false
        const dest=u===t ? from : t
        return range(m.NumRangeAttack,from,dest) && !!this.db.TerrainData.Magics[m.Type][this.tile(dest)]
    }
    accuracy(u: Unit,t: Unit) {
        if (t.states[15]) return 100
        const ratio=this.strength(u,3)/Math.max(1,this.strength(t,3))
        return Math.round(clamp(this.hitRate(ratio)+this.effect(u,34)-this.effect(t,36)-this.effect(t,38),0,100))
    }
    // Piecewise curves used by Unit.m and SkillComponet.m.
    hitRate(x:number) {
        return x>=2?100:x>=1?10*x+80:x>=.5?60*x+30:x>=.333?90*x:30
    }
    criticalRate(u:Unit,t:Unit) {
        const x=(this.strength(u,3)+this.strength(u,4))/Math.max(1,this.strength(t,3)+this.strength(t,4))
        return x>=3?100:x>=2?80*x-140:x>=1?18*x-16:1
    }
    experience(u:Unit,t:Unit,magic:boolean) {
        return ((magic?10:8)+Math.max(1,(t.lv-u.lv)*(magic?4:2)))*(t.hp?1:4)
    }
    damage(u: Unit,t: Unit,from: Pos=u) {
        const atk=this.strength(u,0)*this.buff(u,from)/100,def=this.strength(t,1)*this.buff(t)/100
        const a=this.team(u).Type, b=this.team(t).Type
        let scale=1
        if ((a===1 && [2,5].includes(b)) || ([2,4,5].includes(a) && [3,16,17].includes(b))) scale=1.5
        else if (a===1 && b===3) scale=0.6
        if (b===3) scale*=1+this.effect(u,28)/100
        if (distance(from,t)>1) scale*=1-this.effect(t,43)/100
        return Math.max(1,Math.floor(((atk-def)/2+u.lv+25)*scale))
    }
    status(u: Unit,n: number) {
        if (n===12) for (const k of [14,15,16,17]) u.states[k]=0
        else if (n===18) u.done=false
        else if (n!==13 && n>=0 && n<18) {
            if (n<12) u.states[(n+6)%12]=0
            u.states[n]=2
        }
    }
    strike(a: Unit,b: Unit,fx: Playback,counter=false) {
        const rate=this.criticalRate(a,b)
        const critical=this.random()*100<=rate || !!this.effect(a,27)
        const twice=this.random()*100<=rate
        const weaponExp=this.caster(a)?0:(a.lv===b.lv?2:3)
        if (this.random()*100>=this.accuracy(a,b) || (distance(a,b)>1 && this.effect(b,39)) || (critical && this.effect(b,40))) {
            this.gain(a,this.experience(a,b,false),1,Math.min(1,weaponExp))
            this.gain(b,0,2,1)
            fx.effects.push({at:b,text:'格挡'})
            return
        }
        const n=clamp(Math.floor(this.damage(a,b)+this.random()*6-2),1,b.hp)
        if (this.effect(b,44) && b.mp>0) {
            b.mp=Math.max(0,b.mp-n)
            fx.effects.push({at:b,text:'减策'})
        } else {
            b.hp-=n
            fx.effects.push({at:b,text:(critical?'会心 ':'')+'−'+n})
        }
        for (const [i,k] of [[18,15],[19,14],[20,16],[21,17]]) if (this.effect(a,i)) this.status(b,k)
        if (b.hp>0 && b.owner===0 && this.effect(b,45) && b.hp<this.hp(b)/2) this.use(b,0)
        this.gain(b,0,2,a.lv===b.lv?3:4)
        this.gain(a,this.experience(a,b,false),1,weaponExp)
        if (!counter && b.hp>0 && !this.effect(b,41) && twice) this.strike(a,b,fx,true)
    }
    physical(u: Unit,t: Unit,fx: Playback) {
        this.strike(u,t,fx)
        if (this.effect(u,24)) {
            const v=this.at({x:2*t.x-u.x,y:2*t.y-u.y})
            if (v && hostile(u,v)) this.strike(u,v,fx,true)
        }
        if (t.hp>0 && !t.states[15] && !this.effect(u,25) && this.attackable(t,t,u)) {
            fx.counter=t.id
            t.dir=facing(t,u)
            this.strike(t,u,fx,true)
            if (u.hp>0 && this.effect(u,22)) this.strike(u,t,fx,true)
        } else if (!t.hp && this.effect(u,26)) {
            const v=this.living.find(b=>this.attackable(u,u,b))
            if (v) this.strike(u,v,fx,true)
        }
    }
    spellTargets(u:Unit,t:Unit,m:Row,from:Pos=u) {
        const center=t===u ? from : t
        return this.living.filter(v=>{
            if (m.NumEffect===26) return true
            if (m.NumEffect===32) return hostile(u,v) && !!this.db.TerrainData.Magics[m.Type][this.tile(v)]
            if (m.NumEffect>=29 && m.NumEffect<=31) return v===u
            if (hostile(u,v)!==(m.Target===0)) return false
            const p=v===u ? from : v
            switch (m.NumRangeEffect) {
                case 1: return distance(p,center)<=1
                case 2: return range(1,p,center)
                case 3: return (from.x===center.x ? p.x===center.x : p.y===center.y) && distance(p,center)<=1
                case 4: return true
                default: return v===t
            }
        })
    }
    cast(u: Unit,t: Unit,spell: Row,fx: Playback) {
        u.mp-=this.mpCost(u,spell)
        if (spell.NumEffect>=29 && spell.NumEffect<=31) {
            this.f.weather=[3,0,1][spell.NumEffect-29]
            fx.effects.push({at:u,text:spell.Name,heal:true})
            return
        }
        let exp=0,gear=0
        for (const v of this.spellTargets(u,t,spell)) {
            const pick=(ids:number[])=>ids[Math.floor(this.random()*ids.length)]
            const m=spell.NumEffect===24 ? this.db.MagicData[pick([29,31,33,35,17,38,61,70])] : spell
            const type=m.NumEffect===26 ? pick([6,7,8,9,16,22]) : m.NumEffect
            const before=v.hp, mp=v.mp
            const team=this.team(v).Type
            const power=((this.strength(u,2)-this.strength(v,2))/3+u.lv+25)*
                ([13,16,17].includes(team)?1.1:[23,24].includes(team)?1.3:1)
            const value=Math.max(1,Math.floor(power*m.ValueC/100*(1-this.effect(v,42)/100)*
                (1+this.effect(u,m.Type===1?29:m.Type===2?30:-1)/100)))
            const ratio=(this.strength(u,2)+this.strength(u,4))/Math.max(1,this.strength(v,2)+this.strength(v,4))
            const score=(this.hitRate(ratio)+this.effect(u,35))*m.ValueAlpha/100-this.effect(v,37)-this.effect(v,38)
            const blocked=hostile(u,v) && !v.states[15] && this.random()*100>=score
            gear=Math.max(gear,u.lv===v.lv?2:3)
            if (blocked) { fx.effects.push({at:v,text:'未中'}); exp=Math.max(exp,this.experience(u,v,true)); continue }
            if ([0,3,25,28,32].includes(type)) {
                v.hp=Math.max(0,v.hp-(m.Num===19 || m.Num===9 ? v.hp : value))
                if (type===3) u.hp=Math.min(this.hp(u),u.hp+before-v.hp)
            } else if (type===1 || type===27) {
                v.hp=Math.min(this.hp(v),v.hp+Math.floor(m.ValueC+this.strength(u,2)*.5))
                if (type===27) this.status(v,12)
            } else if (type===2 || type===5) {
                if (type===5) u.hp-=50
                v.mp=Math.min(this.mp(v),v.mp+m.ValueC)
            }
            else if (type===4) { v.mp=Math.max(0,v.mp-value); u.mp=Math.min(this.mp(u),u.mp+mp-v.mp) }
            else if (type>=6 && type<=23) {
                if ((type===7 || type===8) && m.ValueC) v.hp=Math.max(0,v.hp-value)
                this.status(v,[15,14,16,17,12,0,1,2,3,5,4,6,7,8,9,11,10,18][type-6])
            }
            exp=Math.max(exp,this.experience(u,v,true))
            this.gain(v,0,2,u.lv===v.lv?2:3)
            const delta=v.hp-before || v.mp-mp
            fx.effects.push({at:v,text:delta ? (delta>0?'+':'')+delta : m.Name,heal:!hostile(u,v)})
        }
        this.gain(u,exp,1,this.caster(u)?gear:0)
    }
    act(a: Action): Playback | undefined {
        const {unit:u,move,target:t,spell,item}=a
        if (!this.ready.includes(u)) return
        const dest=this.moves(u).find(p=>!distance(p,move))
        if (!dest) return
        const fx: Playback={id:u.id,path:dest.path,effects:[],spell,target:t}
        if (spell!==undefined) {
            const m=this.db.MagicData[spell]
            if (!t || !m || !this.availableSpells(u,dest).includes(m) || !this.validSpell(u,dest,t,m)) return
        } else if (item!==undefined) {
            if (!t || !alive(t) || hostile(u,t) || (u!==t && !range(1,dest,t)) || !this.use(t,item)) return
            fx.effects.push({at:t,text:this.item(0,item).Name,heal:true})
        } else if (t && !this.attackable(u,dest,t)) return
        u.done=true
        this.f.last=u.id
        this.f.checked=[]
        if (dest.cost) u.dir=facing(u,dest)
        u.x=dest.x
        u.y=dest.y
        if (t && t!==u) u.dir=facing(u,t)
        if (spell!==undefined) this.cast(u,t!,this.db.MagicData[spell],fx)
        else if (t && item===undefined) this.physical(u,t,fx)
        this.focus(t||u)
        return fx
    }
    beginSide() {
        const f=this.f
        f.side=(f.side+1)%3
        f.checked=[]
        f.last=-1
        if (!f.side) {
            f.round++
            const roll=Math.floor(this.random()*8)
            const row=f.weather+1+Math.sign(roll-f.weather-1)
            f.weather=this.db.WeatherData.WeatherTable[(row+5)%6]?.[f.climate] ?? 0
        }
        for (const u of f.units) if (u.owner===f.side && !u.out) {
            u.done=false
            u.pose=1
            if (!alive(u)) continue
            if (this.effect(u,3)) this.status(u,12)
            const luck=this.hero(u.id).Luck+u.fruit[4]
            for (let i=0;i<u.states.length;i++) if (u.states[i]) {
                if (i>=14) {
                    if (this.random()*100<(i===15 ? Math.max(50,luck)/2-15 : luck/2)) u.states[i]=0
                } else if (u.states[i]>1 || this.random()*100<(i<6?10:50)) u.states[i]--
            }
            if (u.states[14]) u.hp=Math.max(1,u.hp-Math.floor(this.hp(u)/10))
            const rest=[25,20,25,15,20][this.tile(u)-18]||0
            u.hp=Math.min(this.hp(u),u.hp+Math.floor(this.hp(u)*(rest+this.effect(u,1))/100))
            u.mp=Math.min(this.mp(u),u.mp+this.effect(u,2))
            this.gain(u,this.effect(u,4),1,this.effect(u,5))
            this.gain(u,0,2,this.effect(u,6))
        }
        if (!f.side) this.focus(this.ready[0])
    }
    // Reverse terrain search assigns a cost to every possible first move, including detours.
    route(u:Unit,goals:Pos[]) {
        const w=this.map.w, size=w*this.map.h
        const cost=new Float64Array(size).fill(Infinity)
        const occupied=new Map(this.living.map(v=>[v.y*w+v.x,v]))
        const pending:number[]=[]
        for (const p of goals) if (this.inside(p)) {
            const i=p.x+p.y*w
            pending.push(i)
            cost[i]=0
        }
        const move=this.db.TerrainData.Move[this.team(u).Type]
        const trail=this.effect(u,17)
        for (let j=0;j<pending.length;j++) {
            const here=pending[j],p={x:here%w,y:Math.floor(here/w)},other=occupied.get(here)
            const step=move[this.tile(p)]??255
            if (step>=255 && cost[here]) continue
            const next=cost[here]+(trail || !cost[here]?1:Math.max(1,step))+
                (other && other!==u && hostile(other,u) && cost[here]>0 ? 4:0)
            for (const i of [here+1,here-1,here+w,here-w]) {
                if (i<0 || i>=size || Math.abs(i%w-p.x)>1 || next>=cost[i]) continue
                cost[i]=next
                pending.push(i)
            }
        }
        return (p:Pos)=>cost[p.y*w+p.x]
    }
    // Some maps open a passage only while a squad occupies a different room.
    // Use the event rectangles as waypoints. Re-evaluate them after each move
    // so the next squad can walk through the newly opened gate.
    private gateOrder(u:Unit,party:Unit[]) {
        if (u.owner!==0 || !this.f.zones.length) return
        const rooms:Row[]=[]
        for (const event of this.stage.Trigger as Row[]) {
            if (!event.Dramas.some((c:Row)=>c.InstructType===56 && c.ObjectType===3 && c.TileType===0)) continue
            const room=event.Condition.find((c:Row)=>c.TestType===1 && c.UnitID===514)
            if (room) rooms.push(room)
        }
        if (!rooms.length) return
        let nearest=Infinity,route:((p:Pos)=>number)|undefined
        for (const room of rooms) {
            const guard=party.find(v=>!v.owner && v.id && within(v,room))
            if (guard) {
                if (guard===u) return (p:Pos)=>within(p,room)?0:100
                continue
            }
            const cells:Pos[]=[]
            for (let y=room.OriginY;y<=room.DstY;y++) for (let x=room.OriginX;x<=room.DstX;x++)
                if (this.cost(u,{x,y})<255) cells.push({x,y})
            const path=this.route(u,cells)
            if (path(u)<nearest) { route=path; nearest=path(u) }
        }
        return route
    }
    // A cleared chamber may lead to a second encounter. Find an accessible
    // entry rectangle guarded by a friendly unit-count test in the script.
    // The script alone decides when to reveal the next defenders.
    private scout(u:Unit) {
        let nearest=Infinity, waypoint:((p:Pos)=>number)|undefined
        const visit=(commands:Row[])=>{
            for (const c of commands) if (c.InstructType===16) {
                const area=c.Condition.find((z:Row)=>z.TestType===4 && z.Owner===0 &&
                    z.SymbolType===4 && z.Value>0 && z.DstX>=0 && z.DstY>=0)
                if (area && c.SubDrama1.some((cmd:Row)=>cmd.InstructType===54 && this.unit(cmd.UnitID)?.hidden)) {
                    const cells:Pos[]=[]
                    for(let x=area.OriginX;x<=area.DstX;x++) for(let y=area.OriginY;y<=area.DstY;y++)
                        if (this.inside({x,y}) && this.cost(u,{x,y})<255) cells.push({x,y})
                    const path=this.route(u,cells)
                    if (path(u)<nearest) { nearest=path(u); waypoint=path }
                }
                visit(c.SubDrama1||[])
                visit(c.SubDrama2||[])
            }
        }
        for (const event of this.stage.Trigger as Row[]) visit(event.Dramas)
        return waypoint
    }
    bot(u: Unit): Action {
        const living=this.living, enemies=living.filter(t=>hostile(t,u))
        const reach=this.moves(u), stay=reach[0]
        const goal=this.unit(u.target.UnitID)
        const chase=goal && alive(goal) ? goal : undefined
        const order=[4,6].includes(u.ai) ? position(u.target) : [3,5].includes(u.ai) ? chase : undefined
        const aims=u.owner===0 ? enemies.filter(t=>this.f.targets.includes(t.id)) : []
        // When a chamber contains only puppets and their summoners, pursue
        // the visible summoners. Destroying more puppets won't stop a wave.
        const puppets=(v:Unit)=>[23,24].includes(this.team(v).Type)
        const summoners:Unit[]=[]
        if (!u.owner && !this.f.targets.length && !this.f.zones.length && enemies.some(puppets)) {
            for (const t of enemies) {
                if (puppets(t)) continue
                const dismiss=this.stage.Trigger.some((event:Row)=>
                    event.Condition.some((c:Row)=>c.TestType===3 && c.AttributeType===7 && c.UnitID===t.id && c.Value===0) &&
                    event.Dramas.some((c:Row)=>c.InstructType===58))
                if (!dismiss) {summoners.length=0; break}
                summoners.push(t)
            }
            aims.push(...summoners)
        }
        const escort=!u.owner ? living.find(t=>t.owner===1 && this.f.targets.includes(t.id) && t.ai===6) : undefined
        const shield=escort && distance(u,escort)<10 ? this.route(u,[escort]) : undefined
        const exit: Pos[]=[]
        if (!u.owner && this.f.win.split('\n').some(text=>text.includes(this.name(u.id)) && /到达|撤退|攻破|突破/.test(text))) {
            for (const z of this.f.zones) for (let x=z.OriginX;x<=z.DstX;x++)
                for (let y=z.OriginY;y<=z.DstY;y++) exit.push({x,y})
        }
        const destination=exit.length ? this.route(u,exit) : undefined
        const gate=destination && Number.isFinite(destination(u)) ? undefined : this.gateOrder(u,living)
        const travel=gate || destination || (order ? this.route(u,[order]) : undefined)
        // A ranged unit can otherwise sit next to an enemy in a one-tile gate,
        // preventing its own melee troops from reaching the front.
        const ranged=[2,3,4,7,8,9].includes(this.attackRange(u))
        const approach=!u.owner && !travel ? (enemies.length ? this.route(u,aims.length?aims:enemies) : this.scout(u)) : undefined
        const spells=this.spells(u).filter(m=>this.canCast(u,m) && [0,1,3,25,27,28,32].includes(m.NumEffect))
        let best: Action={unit:u,move:stay},score=-Infinity
        for (const p of reach) {
            if (u.ai===2 && p.cost) continue
            let priority=this.buff(u,p)/10-p.cost*0.3
            if (summoners.length && approach) {
                const d=approach(p)
                if (Number.isFinite(d)) priority-=d*14
            }
            if (shield && escort) {
                // Hold the escape corridor after the escorted unit moves. Don't
                // let every melee unit leave in pursuit of the same attacker.
                const d=shield(p)
                if (Number.isFinite(d)) priority+=Math.max(0,4-d)*19
            }
            if ((gate || exit.length) && travel) {
                const d=travel(p)
                if (Number.isFinite(d)) priority-=d*75
            }
            const prefer=(weight: number,t?: Unit,m?: Row,item?: number)=>{
                if (weight+priority<=score) return
                best={unit:u,move:p,target:t,spell:m?.Num,item}
                score=weight+priority
            }
            if (u.owner===0 && u.hp<this.hp(u)*0.43 && this.stock(0,0)) prefer(148,u,undefined,0)
            for (const t of living) {
                const enemy=hostile(u,t)
                const canHit=enemy && this.attackable(u,p,t)
                if (!canHit && !spells.length) continue
                const kill=canHit && t.hp<=this.damage(u,t,p) ? 45 : 0
                const focus=(aims.includes(t) ? 90 : t===chase ? 50 : 0)+
                    (escort && enemy ? Math.max(0,6-distance(t,escort))*6 : 0)
                if (canHit) prefer(100+focus+kill-this.hpRatio(t)*18+(!this.attackable(t,t,{...u,...p})?8:0),t)
                for (const m of spells) {
                    if (m.Target!==2 && (enemy!==(m.Target===0) || (u!==t && !range(m.NumRangeAttack,p,t)))) continue
                    if (!this.validSpell(u,p,t,m)) continue
                    if (enemy) prefer(88+focus+kill+Math.min(35,Math.max(-25,(this.strength(u,2)-this.strength(t,2))/2))-m.Consume/6,t,m)
                    else if (this.hpRatio(t)<0.65) prefer(180-100*this.hpRatio(t),t,m)
                }
            }
            if (gate || exit.length) prefer(0)
            else if (order) prefer((u.ai===6?400:48)-(travel?.(p)??distance(p,order))*5)
            else if (u.ai!==0 || u.owner===0) {
                const goals=aims.length ? aims : enemies
                const dist=goals.length ? Math.min(...goals.map(t=>distance(p,t))) : 0
                const d=approach?.(p)
                if (d!==undefined && Number.isFinite(d)) {
                    const tooClose=ranged && enemies.some(t=>distance(p,t)===1)
                    prefer(20-d*4-(tooClose?40:0))
                } else prefer(20-dist*4)
            } else if (!p.cost) prefer(0)
        }
        return best
    }
    hpRatio(u: Unit) { return u.hp/this.hp(u) }
}
