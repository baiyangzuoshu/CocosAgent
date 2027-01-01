import { Battle, facing, owned, within } from './battle'
import { alive, clamp, copyOfficer, distance, groups, initial, position } from './army'
import type { Pos, Row, Unit } from './army'

function compare(n: number, c: Row) {
    return [n===c.Value,n>c.Value,n<c.Value,n>=c.Value,n<=c.Value][c.SymbolType-4] || false
}
function arithmetic(n: number,op: number,v: number) {
    return [n+v,n-v,n*v,v?Math.trunc(n/v):n,v][op] ?? n
}
const lines = (scenes: Row[]) => scenes.flatMap(scene=>scene.Dramas)
const flag = (vars: Record<number,boolean>,c: Row) =>
    c.TrueVariables.every((i:number)=>vars[i]) && !c.FalseVariables.some((i:number)=>vars[i])

export class Campaign extends Battle {
    animate=false
    sound: (file:string,loop:boolean,end:boolean)=>void = ()=>{}
    get r(): Row { return this.db.R[this.s.at] }
    get council(): Row[] { return this.r.Council }
    get choices(): string[] {
        const c=this.s.message
        return c?.InstructType===3 ? [c.Word1,c.Word2,c.Word3].filter(t=>t && t!=='-1') : []
    }
    start() { this.s=initial(); this.story(0); this.advance() }
    story(index: number) {
        const s=this.s
        s.at=index
        s.next=index+1
        s.field=undefined
        s.result=undefined
        s.message=undefined
        s.duel=undefined
        s.arena=undefined
        s.phase='story'
        s.queue=lines(this.r.Story)
        s.cast={}
        s.pins={}
        s.place=''
        s.event=''
        s.background=''
    }
    localReset() {
        for (const k of Object.keys(this.s.flags)) if (+k<256) delete this.s.flags[+k]
    }
    talk(id: number) {
        const page=this.council.find(c=>c.HeroID===id)
        if (!page || this.s.phase!=='camp') return
        this.s.phase='chat'
        this.s.queue=[...page.Dramas]
        this.advance()
    }
    march() {
        if (this.s.phase!=='camp' || !this.s.selected.length) return
        this.s.phase='march'
        this.s.queue=lines(this.r.SpecialStory)
        this.advance()
    }
    enter() {
        const s=this.s
        this.localReset()
        s.result=undefined
        s.rewards=[]
        s.phase='intro'
        s.queue=lines(this.stage.Story)
        this.deploy()
    }
    private testUnit(id: number,u: Unit) {
        return id===513 || (id===514 && u.owner!==2) || (id===515 && u.owner===2) ||
            (id===516 && u.id===this.f.last) || (id<513 && id===u.id)
    }
    private test(c: Row): boolean {
        const s=this.s, f=this.f
        switch(c.TestType) {
            case 0: case 1:
                return this.living.some(u=>this.testUnit(c.UnitID,u) && (c.TestType===0 ? !distance(u,position(c)) : within(u,c)))
            case 2: {
                const all=this.living
                return all.some(u=>this.testUnit(c.UnitID1,u) && all.some(t=>this.testUnit(c.UnitID2,t) && t!==u && Math.abs(t.x-u.x)<=1 && Math.abs(t.y-u.y)<=1))
            }
            case 3: {
                const u=this.unit(c.UnitID)
                if (!u || u.hidden || u.out) return false
                const values=[...this.abilities(u),this.hp(u),this.mp(u),u.hp,u.mp,u.lv]
                const h=this.hero(u.id)
                return compare([...values,h.Force,h.Command,h.Intelligence,h.Agile,h.Luck,s.face[u.id]??h.NumHead][c.AttributeType],c)
            }
            case 4: return compare(this.living.filter(u=>owned(u,c.Owner) && within(u,c)).length,c)
            case 5: return compare(f.round,c)
            case 6: return f.side===c.Owner
            case 7: return flag(s.flags,c)
            case 8: return !this.living.some(u=>u.owner===2)
            case 9: return f.round>f.max
            case 10: return compare([s.money,s.at,s.ambition][c.PropertyType],c)
            case 11: return true
            default: return false
        }
    }
    private targets(c: Row): Unit[] {
        const d=c.Data || c.UnitDic
        const type=c.DataType ?? (c.IsZone ? 2 : 1)
        if (type===2) return this.living.filter(u=>within(u,d) && owned(u,c.Owner ?? d.Owner))
        const u=this.unit(type===0 ? this.s.selected[d.BFIndex] : d.UnitID)
        return u ? [u] : []
    }
    private result(c: Row) {
        const s=this.s
        if (s.result) return
        s.result='victory'
        const coins=c.Money+1000
        s.money+=coins
        s.rewards.unshift('金钱  '+coins)
        for (const obj of Object.values<Row>(c.ItemDic)) {
            const k=groups.indexOf(obj.Type)
            const level=this.average(this.f.units.filter(u=>!u.owner).map(u=>u.id))
            if (k>=0 && this.item(k,obj.Num) && this.add(k,obj.Num,1,this.equipmentLevel(k,obj.Num,level))) s.rewards.push(this.item(k,obj.Num).Name)
        }
    }
    private fieldCommand(c: Row, fast: boolean) {
        const s=this.s,f=this.f
        const id=c.BFIndex>=0 ? s.selected[c.BFIndex] : c.UnitID
        const u=this.unit(id)
        switch(c.InstructType) {
            case 42:
                for (const v of this.targets(c)) { v.ai=c.Type; v.target=c.TargetDic }
                break
            case 49:
                for (const p of Object.values<Row>(c.DataDic)) {
                    const v=this.unit(s.selected[p.BFIndex])
                    if (v) Object.assign(v,position(p),{dir:p.Direction,hidden:p.IsHidden})
                }
                break
            case 51: f.max=arithmetic(f.max,c.SymbolType,c.MaxTurns); break
            case 52: {
                const v=this.unit(c.UnitID1), t=this.unit(c.UnitID2)
                if (v) v.dir=t ? facing(v,t) : c.Direction
                break
            }
            case 53: if (u) u.pose=c.SActionType; break
            case 54: if (u) { u.hidden=false; this.focus(u) }; break
            case 55:
                for (const v of this.targets(c)) {
                    v.hp=clamp(v.hp+c.HPDelta,0,this.hp(v))
                    v.mp=clamp(v.mp+c.MPDelta,0,this.mp(v))
                    for (const n of c.States) this.status(v,n)
                }
                break
            case 56: f.objects[c.CoordY*this.map.w+c.CoordX]=c; break
            case 57: case 58:
                for (const v of this.targets(c)) {
                    if (c.InstructType===57) v.out=true
                    else v.hidden=true
                }
                break
            case 59: f.zones.push(c); this.focus({x:c.OriginX,y:c.OriginY}); break
            case 60: if (u) { f.targets.push(u.id); this.focus(u) }; break
            case 61:
                f.targets=[]
                f.zones=[]
                f.win=c.WinMsg
                f.lose=c.LoseMsg
                if (!fast) s.message=c
                break
            case 62: s.result='defeat'; break
            case 63: this.result(c); break
            case 64: this.focus(position(c)); break
            case 65: this.focus(position(c)); if (!fast) s.message=c; break
            case 66: case 75:
                if (!u) break
                if (c.InstructType===75) {
                    u.out=u.hidden=false
                    u.hp=this.hp(u)
                    u.mp=this.mp(u)
                    u.states.fill(0)
                }
                Object.assign(u,position(c),{dir:c.Direction,pose:1})
                this.focus(u)
                break
            case 67:
                s.duel=[c.UnitIDPlayer,c.UnitIDEnemy]
                s.arena=[-1,1].map(dir=>({x:-dir*202,dir,pose:1,visible:false,fallen:false}))
                if (!fast) s.message=c
                break
            case 68: s.duel=undefined; s.arena=undefined; break
            case 69: case 70: case 71: case 72: case 73: case 74:
                if (!fast && s.duel && s.arena) {
                    const index=c.IsEnemy?1:0, a=s.arena[index], b=s.arena[1-index]
                    const before=s.arena.map(fighter=>({...fighter}))
                    if (c.InstructType===69) a.visible=true
                    if (c.InstructType===70) a.fallen=true
                    if (c.ArenaActionTag) {
                        const tag=c.ArenaActionTag
                        if (tag===13) a.dir*=-1
                        if (tag===17) a.visible=false
                        if (tag>=14 && tag<=16) a.x+=a.dir*[132,66,-66][tag-14]
                        a.pose=tag<=12 ? tag : 1
                    }
                    if (c.InstructType===73 || c.InstructType===74) {
                        const dir=Math.sign(b.x-a.x)||a.dir
                        a.dir=dir
                        b.dir=-dir
                        if (c.ArenaAttack1ActionTag===4 || c.ArenaAttack2ActionTag===2) {
                            const mid=(a.x+b.x)/2
                            a.x=mid+dir*129
                            b.x=mid-dir*129
                        } else if (c.ArenaAttack2ActionTag===1) a.x=b.x-dir*150
                        else if ([2,3].includes(c.ArenaAttack1ActionTag)) b.x+=dir*125
                        a.pose=b.pose=1
                    }
                    for (const actor of s.arena) actor.x=clamp(actor.x,-335,335)
                    s.message={...c,UnitID:s.duel[index],before}
                }
                break
            case 76:
                if (!s.result && (s.flags[0] || s.flags[600+s.at])) s.result='victory'
                break
        }
    }

    private execute(c: Row,fast: boolean) {
        const s=this.s, id=c.UnitID, actor=s.cast[id]
        switch(c.InstructType) {
            case 1: case 23:
                if (!fast && c.Message?.trim()) {
                    s.message=c
                    if (s.field && id!==undefined) this.focus(this.unit(id))
                }
                break
            case 2: case 7: case 8: case 40: break
            case 3: s.message=c; break
            case 4: s.flags[c.VariableIndex]=c.Value; break
            case 5: case 16: {
                const yes=c.InstructType===5 ? flag(s.flags,c) : c.Condition.every((x:Row)=>this.test(x))
                s.queue.unshift(...(yes ? c.SubDrama1 : c.SubDrama2) || [])
                break
            }
            case 6: s.place=c.PlaceName; break
            case 9: this.localReset(); break
            case 10:
                if (s.field) s.next=c.Index
                else this.story(c.Index)
                break
            case 11:
                if (c.PropertyType===2) s.ambition=clamp(arithmetic(s.ambition,c.SymbolType,c.Value),0,100)
                if (c.PropertyType===0) s.money=Math.max(0,arithmetic(s.money,c.SymbolType,c.Value))
                break
            case 13: s.music=c.IsEnd ? '' : c.FileName; break
            case 14: if (!fast || c.IsEnd) this.sound(c.FileName,c.IsLoop,c.IsEnd); break
            case 15:
                if (!fast) s.message={InstructType:23,Message:'点选曹操，蓝色方格表示可移动范围。\n移动后选择攻击、策略、道具或待命。\n拖动画面察看战场，击败张宝和张梁。'}
                break
            case 19: s.cast[id]={id,...position(c),dir:c.Direction,pose:c.RActionType}; break
            case 20:
                if (actor) Object.assign(actor,{x:c.DstCoordX,y:c.DstCoordY,dir:c.Direction,pose:1})
                break
            case 21: case 37:
                if (actor) { actor.pose=c.RActionType; actor.dir=c.Direction ?? actor.dir }
                break
            case 22: s.background=c.FileName; break
            case 24: s.face[id]=c.Num; break
            case 26: this.officer(id).lv=clamp(this.officer(id).lv+c.Level,1,50); break
            case 28: this.formation(c.MaxNum,c.UnitsIDLimited,c.UnitsIDUnBattle); break
            case 29:
                this.join(id,c.LevelUp,c.IsExit)
                if (!fast && s.background) s.message={InstructType:23,Message:this.name(id)+(c.IsExit?'离开':'加入')+'我军'}
                break
            case 30: s.event=c.EventName; break
            case 31:
                s.chapter='第'+['','一','二','三','四','五'][c.ChapterNum]+'章　'+c.ChapterName
                if (!fast) s.message={InstructType:31,Message:s.chapter}
                break
            case 32: s.costume[id]=c.Index; break
            case 33: case 34: s.pins[id]=position(c); break
            case 35: delete s.pins[id]; break
            case 36: s.cast={}; s.pins={}; s.background=''; break
            case 38: delete s.cast[id]; break
            case 43:
                if (this.add(c.ItemType,c.ItemID)) {
                    const name=this.item(c.ItemType,c.ItemID).Name
                    if (s.field) s.rewards.push(name)
                    if (!fast) s.message={InstructType:23,Message:'获得  '+name,icon:this.item(c.ItemType,c.ItemID).NumIcon}
                }
                break
            case 45:
                for (const [num,d] of Object.entries<Row>(c.DataDic)) {
                    const o=s.field ? this.unit(+num) : this.officer(+num)
                    if (o) this.setGear(o,d)
                }
                break
            default: if (s.field) this.fieldCommand(c,fast)
        }
    }
    // Each trigger is evaluated at most once per action. Flags set later in the list
    // can unlock an earlier trigger, e.g. the two commanders in Yingchuan.
    private trigger() {
        const s=this.s,f=this.f
        const list: Row[]=this.stage.Trigger
        if (!s.result) {
            const i=list.findIndex((r,index)=>!f.checked.includes(index) && r.Condition.every((c: Row)=>this.test(c)))
            if (i!==-1) {
                f.checked.push(i)
                s.queue=[...list[i].Dramas]
                return
            }
        }
        if (this.unit(0)?.hp===0 || f.round>f.max) s.result='defeat'
        if (s.result) {
            if (s.result==='victory' && !s.history.includes(s.at)) {
                for (const unit of f.units) if (!unit.owner) s.officers[unit.id]=copyOfficer(unit)
                s.history.push(s.at)
                for (const c of this.stage.LastSetting.Dramas) this.execute(c,true)
                while (s.queue.length) this.execute(s.queue.shift()!,true)
            }
            s.phase=s.result
            return
        }
        this.clearOverlap()
        s.phase='battle'
        if (!f.side) this.focus(this.ready[0])
    }
    check(fast: boolean) {
        this.s.phase='trigger'
        this.advance(0,fast)
    }
    nextSide(fast: boolean) {
        this.beginSide()
        this.check(fast)
    }
    advance(choice=0,fast=false) {
        const s=this.s
        if (this.choices.length) {
            if (!choice || !this.choices[choice-1]) return
            s.queue.unshift(...s.message!['SubDrama'+choice])
        }
        s.message=undefined
        for (let fuel=0;fuel<30000;fuel++) {
            const cmd=s.queue.shift()
            if (cmd) {
                // Synchronization applies to the next N actions in the script.
                const actions:Row[]=[cmd]
                if (cmd.InstructType===2) {
                    while (actions.length<=cmd.Nums && s.queue.length &&
                        [19,20,21,33,34,35,37,38,52,53,54,56,66].includes(s.queue[0].InstructType)) {
                        actions.push(s.queue.shift()!)
                    }
                }
                let ms=0
                const movement:Row[]=[]
                for (const c of actions) {
                    if (this.animate && !fast) {
                        const type=c.InstructType
                        if (type===20 || type===34 || type===66) {
                            const actor=type===20?s.cast[c.UnitID]:type===34?s.pins[c.UnitID]:
                                this.unit(c.BFIndex>=0?s.selected[c.BFIndex]:c.UnitID)
                            if (actor) {
                                movement.push({id:'id' in actor?actor.id:c.UnitID,x:actor.x,y:actor.y,type})
                                ms=Math.max(ms,type===34?520:type===66?380:430)
                            }
                        } else if (type===53 && c.SActionType!==1) ms=Math.max(ms,335)
                        else if (type===19 || type===21 || type===54 || type===38) ms=Math.max(ms,145)
                        else if (type===56 && c.IsPlaySound) {
                            this.sound('Se'+[19,29,19,18][c.ObjectType]+'.wav',false,false)
                            this.focus(position(c))
                            ms=280
                        }
                    }
                    this.execute(c,fast)
                    if (s.message) return
                }
                if (ms) {s.message={motion:movement,ms};return}
                continue
            }
            switch(s.phase) {
                case 'story': case 'chat':
                    if (s.at===58) { s.phase='end'; return }
                    if (this.council.length) { s.phase='camp'; return }
                    this.enter()
                    break
                case 'march': this.enter(); break
                case 'intro': this.beginSide(); s.phase='trigger'; break
                case 'trigger':
                    this.trigger()
                    if (s.phase!=='trigger') return
                    break
                default: return
            }
        }
        throw Error('剧本指令超出限制 R/S'+s.at)
    }
    continueCampaign() {
        if (this.s.phase!=='victory' || this.s.practice) return
        this.story(this.s.next)
        this.advance()
    }
    // Standalone practice has its own party and never changes the campaign or its saves.
    practice(index: number) {
        this.s=initial()
        const s=this.s
        s.practice=true
        const scan=(arr: Row[])=>{
            for (const c of arr) {
                if ([24,28,29,32,45].includes(c.InstructType)) this.execute(c,true)
                if (c.InstructType===16 && c.SubDrama1 && c.Condition.every((z:Row)=>z.TestType===11)) scan(c.SubDrama1)
            }
        }
        for (let i=0;i<=index;i++) {
            if (i>=33 && i<46 && index>=46) continue
            scan(lines(this.db.R[i].Story))
        }
        s.at=index
        s.next=index+1
        for (const id of new Set([...s.roster,...s.forced])) {
            const o=this.officer(id),lv=Math.min(50,3+Math.round(index*0.93))
            const preset=this.create(id,lv)
            // Retain story treasures. Match the standard equipment tier to the
            // exercise level, just as the scenario does for allied units.
            for (const k of [1,2,3]) {
                if (this.item(k,o.equip[k])?.Price<0) {
                    preset.equip[k]=o.equip[k]
                    preset.gearLv[k]=this.equipmentLevel(k,o.equip[k],lv)
                }
            }
            s.officers[id]=preset
        }
        s.phase='camp'
        s.background='Mmap62'
    }
}
