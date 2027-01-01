// The plist command dictionaries have opcode-dependent fields. Persist only mutable game data.
export type Row = Record<string, any>
export type Table = Record<number, Row>
export interface Database {
    R: Row[], S: Row[], HeroData: Table, TeamData: Table, MagicData: Table, ShopData: Table,
    ItemData: Table[], TerrainData: Row, ConstantDictionary: Row, WeatherData: Row,
    SAnimData: Table, MagicMusic: Row, maps: Record<number, Terrain>
}
export interface Terrain { w: number, h: number, tiles: number[], foreground: number[] }
export interface Pos { x: number, y: number }
export interface Officer {
    id: number, lv: number, exp: number, rank: number, equip: number[], gearLv: number[],
    gearExp: number[], fruit: number[], growth?: number[]
}
export interface Unit extends Officer, Pos {
    owner: number, helper: boolean, ai: number, target: Row, hidden: boolean, out: boolean,
    hp: number, mp: number, done: boolean, states: number[], dir: number, pose: number
}
export interface Actor extends Pos { id: number, dir: number, pose: number }
export interface Duelist { x:number, dir:number, pose:number, visible:boolean, fallen:boolean }
export interface Field {
    units: Unit[], round: number, side: number, max: number, name: string, map: number,
    win: string, lose: string, weather: number, climate: number, objects: Record<number,Row>,
    last: number, targets: number[], zones: Row[], focus: Pos, checked: number[], first: boolean
}
export type Phase = 'story' | 'camp' | 'chat' | 'march' | 'intro' | 'trigger' | 'battle' | 'victory' | 'defeat' | 'end'
export interface Save {
    version: number, phase: Phase, at: number, next: number, money: number, ambition: number,
    roster: number[], officers: Record<number,Officer>, bag: Record<string,number>, gear: Record<string,number[][]>,
    flags: Record<number,boolean>, forced: number[], banned: number[], selected: number[], max: number,
    cast: Record<number,Actor>, pins: Record<number,Pos>, face: Record<number,number>,
    costume: Record<number,number>, background: string, place: string, event: string,
    chapter: string, queue: Row[], message?: Row, field?: Field, duel?: number[], arena?: Duelist[],
    rewards: string[], result?: 'victory' | 'defeat', history: number[], music: string,
    seed: number, practice: boolean
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const key = (kind: number, id: number) => kind + '/' + id
export const kinds = ['道具','武器','防具','辅助']
export const groups = ['Sundry','Weapon','Armor','Assist']
export const distance = (a: Pos,b: Pos) => Math.abs(a.x-b.x) + Math.abs(a.y-b.y)
export const position = (c: Row) => ({x:c.CoordX,y:c.CoordY})
export const alive = (u: Unit) => !u.hidden && !u.out && u.hp > 0
export const hostile = (a: Unit,b: Unit) => (a.owner===2) !== (b.owner===2)
export const copyOfficer = (u: Officer): Officer => ({
    id:u.id, lv:u.lv, exp:u.exp, rank:u.rank, equip:[...u.equip], gearLv:[...u.gearLv],
    gearExp:[...u.gearExp], fruit:[...u.fruit], growth:u.growth?.slice()
})

export function initial(): Save {
    return {version:1,phase:'story',at:0,next:1,money:500,ambition:50,roster:[],officers:{},
        bag:{'0/0':3,'1/0':1,'2/0':1,'3/0':1},gear:{'1/0':[[1,0]],'2/0':[[1,0]],'3/0':[[1,0]]},
        flags:{},forced:[0],banned:[],selected:[0],max:1,cast:{},pins:{},
        face:{},costume:{},background:'',place:'',event:'',chapter:'',queue:[],rewards:[],
        history:[],music:'',seed:0x59ac11,practice:false}
}

export class Army {
    constructor(readonly db: Database, public s = initial()) {}
    random() {
        this.s.seed = (Math.imul(this.s.seed,1664525)+1013904223) >>> 0
        return this.s.seed/4294967296
    }
    hero(id: number) { return this.db.HeroData[id] }
    name(id: number) { return (this.hero(id)?.Name ?? '').replace(/\d+$/,'') }
    face(id: number) { return 'Head'+(this.s.face[id] ?? this.hero(id)?.NumHead) }
    item(k: number,id: number) { return this.db.ItemData[k]?.[id] }
    team(u: Officer) {
        const base = this.db.TeamData[this.hero(u.id).NumTeam]
        const up = this.db.TeamData[base.Num + u.rank - base.Level]
        return up?.Type === base.Type ? up : base
    }
    skin(u: Unit) {
        let n = this.hero(u.id).NumSAnim
        const rank = this.team(u).Level
        if (n<108) n+=3*(rank-1)
        else if (n<=122 || (n>=138 && n<=143)) n+=rank-1
        else n = this.db.SAnimData[u.id]?.['SAnim'+rank] ?? n
        return n<=101 ? n+u.owner : n
    }
    create(id: number,lv=1,limit=2): Officer {
        const rank = 1+Math.min(limit,Math.floor(lv/15))
        const o = {id,lv,exp:0,rank,equip:[-1,-1,-1,-1],gearLv:[1,1,1,1],gearExp:[0,0,0,0],fruit:[0,0,0,0,0]}
        const t = this.team(o), grade=lv>27 ? 2 : lv>=16 ? 1 : 0
        o.equip[1]=t.WeaponType*3+grade
        o.equip[2]=t.ArmorType*3+grade
        o.gearLv[1]=o.gearLv[2]=lv<8 ? 1 : (Math.floor((lv-8)/4)+1)%3+1
        return o
    }
    officer(id: number) { return this.s.officers[id] ??= this.create(id) }
    average(ids: number[]) {
        return Math.max(1,Math.floor(ids.reduce((n,id)=>n+this.officer(id).lv,0)/Math.max(1,ids.length)))
    }
    join(id: number,delta: number,exit: boolean) {
        const s=this.s
        if (exit) { s.roster=s.roster.filter(n=>n!==id); return }
        if (!s.roster.includes(id)) s.roster.push(id)
        const o=this.officer(id)
        o.lv=clamp(this.average(s.roster)+delta,1,50)
        o.rank=1+Math.min(2,Math.floor(o.lv/15))
    }
    formation(max: number, forced: number[], banned: number[]) {
        const s=this.s
        s.max=max
        s.banned=banned
        s.forced=[...new Set([0,...forced])].filter(i=>!banned.includes(i))
        for (const id of s.forced) this.officer(id)
        s.selected=[...s.forced]
        this.fill()
    }
    fill() {
        const s=this.s
        for (const id of s.roster) if (!s.selected.includes(id) && !s.banned.includes(id) && s.selected.length<s.max) s.selected.push(id)
    }
    toggle(id: number) {
        const s=this.s
        if (s.forced.includes(id) || s.banned.includes(id) || !s.roster.includes(id)) return
        if (s.selected.includes(id)) s.selected=s.selected.filter(n=>n!==id)
        else if (s.selected.length<s.max) s.selected.push(id)
    }
    equipmentLevel(k:number,id:number,level:number) {
        if (k===3 || level<8 || id<0) return 1
        const grade=Math.floor((level-8)/4)+2
        return this.item(k,id).Price<0 ? Math.min(9,grade) : (grade-1)%3+1
    }
    setGear(u: Officer,d: Row) {
        for (let k=1;k<=3;k++) {
            const id=d[groups[k]+'ID']
            if (id===-2 || (id!==-1 && !this.item(k,id))) continue
            u.equip[k]=id
            u.gearLv[k]=Math.max(1,d[groups[k]+'Lv']||this.equipmentLevel(k,id,u.lv))
            u.gearExp[k]=0
        }
    }
    effect(u: Officer,n: number) {
        return u.equip.reduce((sum,id,k)=>{
            const e=this.item(k,id)
            return sum+(e?.NumEffect===n ? e.ValueEffect || 1 : 0)
        },0)
    }
    abilities(u: Officer) {
        const t=this.team(u), h=this.hero(u.id)
        return [h.Force,h.Command,h.Intelligence,h.Agile,h.Luck].map((v,i)=>v+u.fruit[i])
            .map((v,i)=>Math.floor(v/2)+[t.Attack,t.Defend,t.Willpower,t.Erupt,t.Morale][i]*u.lv+this.effect(u,7+i)+(u.growth?.[i]||0))
    }
    // Script-set levels use the class base. Earned levels additionally use the
    // aptitude bands from InfoComponent.teamAbilityLevelWithHeroFeature.
    levelUp(u:Officer) {
        const t=this.team(u),h=this.hero(u.id)
        const stats=[h.Force,h.Command,h.Intelligence,h.Agile,h.Luck]
        const offsets=u.growth??=[0,0,0,0,0]
        for (const [i,rating] of [t.Attack,t.Defend,t.Willpower,t.Erupt,t.Morale].entries()) {
            const v=stats[i]+u.fruit[i]
            const aptitude=v>=90?4:v>=70?3:v>=50?2:1
            offsets[i]+=aptitude-rating>=2 ? 1 : aptitude<rating ? -1 : 0
        }
        u.lv++
    }
    strength(u: Officer,i: number) {
        let value=this.abilities(u)[i]
        const k=i===0 || i===2 ? 1 : i===1 ? 2 : 0
        const e=this.item(k,u.equip[k])
        if (e && (k===2 || (i===2)===(e.Type>=5))) value+=e.ValueAbility+u.gearLv[k]*e.Grow
        if ('states' in u) {
            const st=(u as Unit).states
            const b=[0,1,0,2,3][i]
            if (st[b] || st[4]) value*=1.2
            if (st[b+6] || st[10]) value*=0.8
        }
        return Math.floor(value)
    }
    hp(u: Officer) { return this.hero(u.id).HP+this.team(u).HPDelta*u.lv+this.effect(u,12) }
    mp(u: Officer) { return this.hero(u.id).MP+this.team(u).MPDelta*u.lv+this.effect(u,13) }
    spells(u: Officer) {
        const learned=this.team(u).LearnMagicLevel || {}
        return Object.keys(learned).filter(id=>learned[id]<=u.lv && this.db.MagicData[+id]).map(id=>this.db.MagicData[+id])
    }
    caster(u:Officer) { return [8,9,10,11,18,19,20].includes(this.team(u).Type) }
    gain(u: Unit,points: number,k: number,gearPoints=0) {
        if (u.owner!==0) return
        if (u.lv<50) u.exp+=Math.trunc(points*(this.effect(u,14)?1.5:1))
        if (u.exp>=100 && u.lv<50) {
            const hp=this.hp(u),mp=this.mp(u)
            this.levelUp(u)
            u.exp-=100
            u.hp+=this.hp(u)-hp
            u.mp+=this.mp(u)-mp
        }
        if (k && u.equip[k]>=0) {
            const max=this.item(k,u.equip[k]).Price<0?9:3
            if (u.gearLv[k]>=max) return
            u.gearExp[k]+=gearPoints
            if (u.gearExp[k]>=100) {
                u.gearLv[k]++
                u.gearExp[k]-=100
            }
        }
    }
    stock(k: number,id: number) { return this.s.bag[key(k,id)] || 0 }
    add(k: number,id: number,n=1,lv=1,exp=0) {
        if (!this.item(k,id) || this.stock(k,id)+n<0) return false
        if (k) {
            const records=(this.s.gear??={})[key(k,id)]??=[]
            if (n>0) for (let i=0;i<n;i++) records.push([lv,exp])
            else records.splice(0,-n)
        }
        this.s.bag[key(k,id)]=this.stock(k,id)+n
        return true
    }
    shop(k: number): number[] {
        const row = this.db.ShopData[this.s.at]
        return (row?.[k ? groups[k]+'sEnable' : 'SundriesEnable'] || []).filter((id:number)=>this.item(k,id)?.Price>0)
    }
    trade(k: number,id: number,buy: boolean,n=1) {
        const it=this.item(k,id)
        if (!it || it.Price<=0 || !Number.isInteger(n) || n<1) return false
        if (buy && (!this.shop(k).includes(id) || this.s.money<it.Price*n)) return false
        if (!this.add(k,id,buy ? n : -n)) return false
        this.s.money+=n*(buy ? -it.Price : it.Price)
        return true
    }
    canWear(o: Officer,k: number,id: number) {
        const it=this.item(k,id), t=this.team(o)
        return it && (k===3 ? it.TeamEnable===27 || it.TeamEnable===t.Type : it.Type===(k===1 ? t.WeaponType : t.ArmorType))
    }
    equip(o: Officer,k: number,id: number) {
        const [lv,exp]=this.s.gear?.[key(k,id)]?.[0] || [1,0]
        if (k<1 || k>3 || (id!==-1 && (!this.canWear(o,k,id) || !this.add(k,id,-1)))) return false
        this.add(k,o.equip[k],1,o.gearLv[k],o.gearExp[k])
        o.equip[k]=id
        o.gearLv[k]=lv
        o.gearExp[k]=exp
        return true
    }
    use(u: Officer,id: number) {
        const it=this.item(0,id)
        if (!it || !this.stock(0,id)) return false
        const n=it.NumEffect, v=it.ValueEffect
        if (n<=6) {
            if (!('hp' in u)) return false
            const a=u as Unit
            if (n===0) { if (a.hp>=this.hp(a)) return false; a.hp=Math.min(this.hp(a),a.hp+v) }
            if (n===1) { if (a.mp>=this.mp(a)) return false; a.mp=Math.min(this.mp(a),a.mp+v) }
            if (n>=2) {
                const idx=n===6 ? [14,15,16,17] : [[15],[14],[16],[17]][n-2]
                if (!idx.some(i=>a.states[i])) return false
                for (const i of idx) a.states[i]=0
            }
        } else if (n<=11) u.fruit[[0,2,1,3,4][n-7]]+=v
        else if (n===12 && u.lv<50) this.levelUp(u)
        else if (n===13 && u.rank<3 && u.lv>=u.rank*15 && this.team({...u,rank:u.rank+1}).Level>u.rank) u.rank++
        else return false
        return this.add(0,id,-1)
    }
}
