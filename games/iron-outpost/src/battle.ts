// 坐标以格心为整数。逻辑不依赖渲染帧率，浏览器和关卡回归都按 60 Hz 推进。
import { W,H,STEP,DX,DY,near,next,cell,Navigator, type Point } from './navigation.ts'
export { W,H,STEP,DX,DY, type Point } from './navigation.ts'
import {validate, points, mapOf, supplies, isRoad, type Supply, type Level, type Kind} from './rules.ts'
export type { Level,Kind } from './rules.ts'
export type Input = { dir: number, fire: boolean, pulse: boolean, aimOnly?: boolean }
export type Tank = Point & {
    id: number, kind: Kind, dir: number, hp: number, cooldown: number, flash: number,
    distance: number, tread: number, shield: number, recoil: number, rethink: number
}
export type Bullet = Point & { dir: number, friendly: boolean, speed: number, rocket?:boolean, pierce?:boolean, last?:number }
export type Effect = Point & { age: number, kind: 'spark' | 'blast' | 'pulse' | 'heal' }
export type Sound = 'fire' | 'shot' | 'break' | 'hit' | 'boom' | 'alarm' | 'pulse' | 'pick' | 'win' | 'lose' | 'click'
type Order = { gate: Point, kind: Kind }
const stats = {
    p: { speed: 4.85, hp: 3, reload: .235, points: 0 },
    r: { speed: 1.48, hp: 1, reload: 2.25, points: 100 },
    s: { speed: 2.36, hp: 1, reload: 1.74, points: 150 },
    h: { speed: 1.12, hp: 3, reload: 1.86, points: 300 },
    n: { speed: 1.25, hp: 1, reload: 2.55, points: 200 },
    a: { speed: 2, hp: 2, reload: 1.68, points: 220 },
    g: { speed: 1.05, hp: 4, reload: 2.28, points: 360 },
    w: { speed: 1.67, hp: 2, reload: 2.1, points: 210 },
    v: { speed: 1.78, hp: 2, reload: 1.95, points: 245 },
    m: { speed: 1.2, hp: 2, reload: 2.6, points: 245 },
    d: { speed: 1.18, hp: 3, reload: 2.36, points: 330 },
    f: { speed: 1.41, hp: 2, reload: 2.55, points: 285 },
    c: { speed: 1.29, hp: 5, reload: 2.1, points: 430 },
    b: { speed: 1.35, hp: 8, reload: .96, points: 1000 }
}
function tank(p: Point, kind: Kind, id: number): Tank {
    return { ...p, kind, id, dir: kind === 'p' ? 0 : 2, hp: stats[kind].hp,
        cooldown: id ? 1.1 : 0, flash: 0, distance: 0, rethink: 0, tread: 0, shield: id ? 0 : 2, recoil: 0 }
}

export class Battle {
    readonly nav:Navigator
    readonly gates:Point[]
    private fireBuffer=0
    private heldShot=false
    private moving=-1
    readonly map: string[][]
    readonly player: Tank
    readonly base: Point
    readonly orders: Order[]
    readonly enemies: Tank[] = []
    readonly fx: Effect[] = []
    readonly sounds: Sound[] = []
    readonly drops: (Point & { kind: Supply, life: number })[] = []
    readonly level: Level
    bullets: Bullet[] = []
    time = 0
    created = 0
    killed = 0
    broken = 0
    score = 0
    baseHP = 4
    private warped=false
    private skid=0
    readonly portals:Point[]
    loot=0
    spares=0
    gun=1
    pierce=0
    rockets=0
    damage=0
    baseFlash = 0
    rapid = 0
    freeze = 0
    charge = 1
    untilSpawn = .85
    result: 'won' | 'lost' | '' = ''
    note = ''
    noteTime = 0

    constructor(level: Level) {
        this.level = level
        const error=validate(level)
        if(error) throw Error(level.title+' · '+error)
        const at=(mark:string)=>points(level.map,mark)[0]
        this.gates=['1','2','3'].map(at)
        this.player=tank(at('p'),'p',0)
        this.base=at('@')
        this.orders=level.wave.trim().split(/ +/).map(code=>({gate:at(code[0]),kind:code[1] as Kind}))
        this.map=mapOf(level)
        this.nav=new Navigator(this.map)
        this.portals=points(level.map,'O')
        this.gun=level.startGun??1
        for(const key of Object.keys(supplies)) {
            for (const p of points(level.map,key)) this.drops.push({...p,kind:key as Supply,life:Infinity})
        }
    }

    get incoming() {
        return this.enemies.length < this.level.limit && this.untilSpawn <= .85 ? this.orders[this.created] : undefined
    }
    private tile(p: Point) { return this.map[Math.round(p.y)]?.[Math.round(p.x)] ?? 'X' }
    private emit(p: Point, kind: Effect['kind'], sound?: Sound) {
        this.fx.push({ kind, age: 0, x: p.x, y: p.y })
        if (sound) this.sounds.push(sound)
    }
    private notify(text: string) { this.note = text; this.noteTime = 1.45 }
    private blocked(p: Point, actor: Tank) {
        if (actor !== this.player && near(p, this.player, .84)) return true
        return this.enemies.some(t => t !== actor && near(p, t, .84))
    }

    private spawn() {
        if (this.created >= this.orders.length || this.enemies.length >= this.level.limit) return
        this.untilSpawn -= STEP
        const order = this.incoming
        if (!order || this.untilSpawn > 0) return
        const available = (gate:Point)=>!this.blocked(gate,this.player) && !near(this.player,gate,1)
        if (!available(order.gate)) {
            const alt=this.gates.find(available)
            if (alt) { order.gate=alt; this.untilSpawn=.85 }
            return
        }
        this.enemies.push(tank(order.gate, order.kind, ++this.created))
        this.untilSpawn = this.level.gap
        if (order.kind === 'b') { this.notify('旗舰出现'); this.sounds.push('alarm') }
    }

    private upgrade() {
        this.gun=Math.min(5,this.gun+1)
        if (this.gun===5) this.pierce=10
        this.notify(['','','快速装填','双管齐射','破甲炮弹','穿透火力 10 秒'][this.gun])
        this.sounds.push('pick')
    }

    private pickup(kind:Supply) {
        this.loot++
        const p=this.player
        this.notify(supplies[kind]+'补给')
        if (kind==='$') this.upgrade()
        if (kind==='A') this.rapid=8
        if (kind==='B') {
            p.hp=Math.min(3,p.hp+1)
            this.baseHP=Math.min(4,this.baseHP+1)
        }
        if (kind==='L') this.spares=Math.min(2,this.spares+1)
        if (kind==='S') p.shield=7
        if (kind==='F') this.freeze=6
        if (kind==='M') this.rockets=8
        if (kind==='*') {
            for (const t of this.enemies.slice()) this.hit(t,t.kind==='b'?3:t.hp)
            this.bullets=this.bullets.filter(b=>b.friendly)
        }
        this.emit(p,'heal',kind==='$'?undefined:'pick')
    }

    private erase(p:Point,replacement='.') {
        const q=cell(p)
        this.map[q.y][q.x]=replacement
        this.broken++
    }
    private blast(point:Point,power:number,friendly:boolean) {
        const center=cell(point)
        const ch=this.tile(center)
        if (ch==='o' || ch==='!') this.erase(center)
        this.emit(center,'blast','boom')
        for (const t of [...this.enemies,this.player]) {
            if (t.hp>0 && (t!==this.player || !friendly) && near(t,center,1.48)) this.hit(t,power)
        }
        for (let d=0;d<4;d++) {
            const q=next(center,d), c=this.tile(q)
            if (c==='#') this.erase(q)
            if (c==='o' || c==='!') this.blast(q,2,false)
        }
    }
    private floor() {
        const p=this.player
        const tile=this.tile(p)
        if (tile==='O' && !this.warped) {
            const destination=this.portals.find(q=>!near(q,p,.55))
            if (destination && !this.blocked(destination,p)) {
                this.emit(p,'heal')
                Object.assign(p,destination)
                this.warped=true
                this.moving=-1
                this.emit(p,'heal','pick')
            }
        } else if (tile!=='O') this.warped=false
        if (tile==='R' && (p.hp<3 || this.baseHP<4)) {
            this.erase(p)
            this.pickup('B')
        }
        if (tile==='!') this.blast(p,1,false)
        for(const e of this.enemies.slice()) {
            if (e.hp>0 && this.tile(e)==='!') this.blast(e,2,false)
        }
    }
    private movePlayer(input:Input) {
        const tile=this.tile(this.player)
        if (input.dir>=0) {
            if (input.aimOnly) this.player.dir=input.dir
            else {
                const speed=stats.p.speed*(tile===':'?.62:tile==='i'?1.16:1)
                this.drive(input.dir,speed)
                this.skid=tile==='i'?.19:0
            }
        } else if (this.skid>0 && this.moving!==-1 && tile==='i') {
            this.drive(this.moving,stats.p.speed*this.skid/.19)
            this.skid-=STEP
        } else this.moving=-1
    }

    private fire(t: Tank) {
        const friendly = t.kind === 'p'
        t.cooldown = friendly ? this.rapid>0?.12:this.gun>=2?.18:stats.p.reload : stats[t.kind].reload
        t.recoil=.1
        const double=friendly && this.gun>=3
        for (const width of double ? [-.145,.145] : [0]) {
            const muzzle=next(next(t,t.dir,.34),(t.dir+1)%4,width)
            this.bullets.push({...muzzle,dir:t.dir,friendly,speed:friendly?12.5:t.kind==='b'?6.6:5.6,
                rocket:friendly && this.rockets>0,pierce:friendly && this.gun===5})
        }
        this.sounds.push(friendly ? 'fire' : 'shot')
    }

    private drive(dir:number, speed=stats.p.speed) {
        // 炮口立即转向，车身沿旧车道补齐余程。总位移限制在一帧的行程内。
        const p=this.player
        const cross=DX[dir]?'y':'x'
        const budget=speed*STEP
        p.dir=dir
        let line=Math.round(p[cross])
        const free=(v:Point)=>isRoad(this.tile(v))
        if (this.moving>=0 && this.moving%2!==dir%2 && !free(next(cell(p),dir))) {
            const ahead=cell(p)
            ahead[cross]=this.moving===1||this.moving===2 ? Math.ceil(p[cross]) : Math.floor(p[cross])
            if (Math.abs(ahead[cross]-p[cross])<=.57 && free(ahead) && free(next(ahead,dir))) line=ahead[cross]
        }
        const delta=Math.min(budget,Math.abs(line-p[cross]))
        const q={x:p.x,y:p.y}
        q[cross]+=Math.sign(line-p[cross])*delta
        if (this.blocked(q,p) || !free(q)) return
        if (delta<budget) {
            this.moving=dir
            const forward=next(q,dir,budget-delta)
            if (free(next(forward,dir,.499)) && !this.blocked(forward,p)) Object.assign(q,forward)
            else if (near(q,cell(q),budget-delta+.001) && !this.blocked(cell(q),p)) Object.assign(q,cell(q))
        }
        p.tread+=Math.abs(q.x-p.x)+Math.abs(q.y-p.y)
        Object.assign(p,q)
    }

    private sight(t: Tank, target: Point, range: number) {
        const x = target.x-t.x, y = target.y-t.y
        if (Math.min(Math.abs(x),Math.abs(y)) > .37 || Math.max(Math.abs(x),Math.abs(y)) > range) return -1
        const dir = Math.abs(x)>Math.abs(y) ? (x>0?1:3) : (y>0?2:0)
        for (let i=1; i<Math.max(Math.abs(x),Math.abs(y))-.4; i++) {
            if ('X#o%T'.includes(this.tile(next(t,dir,i)))) return -1
        }
        return dir
    }
    private hunt(t: Tank) {
        if (this.freeze > 0) return
        t.cooldown -= STEP
        if (!t.distance) {
            if ((t.rethink-=STEP)>0) return
            let aim = this.sight(t, this.player, 7)
            if (aim < 0) aim = this.sight(t, this.base, 5)
            if (aim >= 0 && t.cooldown<=0) {
                t.dir = aim
                this.fire(t)
                return
            }
            if (t.recoil > 0) return
            const hunts = t.kind === 's' || (t.id % 3 === 1 && t.kind === 'r')
            const heading=this.nav.direction(t,hunts?this.player:this.base,hunts?'hunt':'base',this.broken,this.enemies)
            if (heading<0) { t.rethink=.12; return }
            t.dir=heading
            const q = next(t,t.dir)
            if ('#@o'.includes(this.tile(q)) || near(q,this.player,.86)) {
                if (t.cooldown <= 0) this.fire(t)
                t.rethink=Math.min(.11,t.cooldown)
                return
            }
            if (this.blocked(q,t) || !isRoad(this.tile(q))) return
            t.distance = 1
        }
        const step = Math.min(stats[t.kind].speed*STEP,t.distance)
        const q = next(t,t.dir,step)
        if (this.blocked(q,t)) {
            if (t.cooldown <= 0) this.fire(t)
            if (!near(q,this.player,.84)) {
                // 两车在同一车道相遇时各自退回上一格，再次寻路。
                t.dir = (t.dir+2)%4
                t.distance = 1-t.distance
            }
            return
        }
        t.distance -= step
        t.tread += step
        Object.assign(t,t.distance ? q : cell(q))
    }

    private hit(t: Tank, power=1) {
        if (t.shield > 0) return
        t.hp=Math.max(0,t.hp-power); t.flash = .12
        if (t === this.player) {
            t.shield=2
            if (!t.hp && this.spares>0) { this.spares--; t.hp=3; t.shield=4; this.notify('备用车出击') }
            this.emit(t,'blast','alarm')
        } else if (t.hp > 0) this.sounds.push('hit')
        else {
            this.emit(t,'blast','boom')
            this.enemies.splice(this.enemies.indexOf(t),1)
            this.score += stats[t.kind].points
            this.charge = Math.min(1,this.charge+.14)
            this.killed++
            if (this.killed%3===0) this.upgrade()
            if (this.killed%3===2 && this.tile(t)!=='~') {
                const cycle:Supply[]=['A','B','S','M','F','L','*','$']
                this.drops.push({...cell(t),kind:cycle[(Math.floor(this.killed/3)+(this.level.chapter??1)-1)%cycle.length],life:12})
            }
        }
    }

    private projectiles() {
        const gone = new Set<Bullet>()
        for (const b of this.bullets) {
            if (gone.has(b)) continue
            b.x+=DX[b.dir]*b.speed*STEP/2
            b.y+=DY[b.dir]*b.speed*STEP/2
            const c = this.tile(b)
            if ('X#@o%!T'.includes(c) || (c==='=' && b.rocket)) {
                if (c==='o' || c==='!') this.blast(b,2,false)
                else if (c==='=' && ![this.player,...this.enemies].some(t=>near(t,b,1))) this.erase(b,'~')
                else if (c==='#' || (c==='%' && b.friendly && this.gun>=4)) {
                    this.erase(b)
                    this.sounds.push('break')
                    if (b.pierce) continue
                } else if (c === '@' && !b.friendly && this.baseFlash<=0) {
                    this.baseHP--; this.damage++; this.baseFlash = 1
                    this.notify('电台受损')
                    this.emit(this.base,'blast','alarm')
                }
            } else {
                const other = this.bullets.find(v => !gone.has(v) && b.friendly !== v.friendly && near(v,b,.25))
                if (other) gone.add(other)
                else {
                    const target = b.friendly ? this.enemies.find(e => e.id!==b.last && near(e,b,.48))
                        : near(this.player,b,.43) ? this.player : undefined
                    if (!target) continue
                    if (b.rocket) this.blast(target,2,b.friendly)
                    else this.hit(target)
                    if (b.pierce && !b.rocket) { b.last=target.id; continue }
                }
            }
            gone.add(b)
            this.emit(b,'spark')
        }
        this.bullets = this.bullets.filter(b => !gone.has(b))
    }

    tick(input: Input) {
        for (let i=this.fx.length-1; i>=0; i--) {
            const f = this.fx[i]
            if ((f.age+=STEP) >= (f.kind==='spark' ? .16 : .48)) this.fx.splice(i,1)
        }
        if (this.result) return
        this.time += STEP
        this.rapid -= STEP; this.noteTime -= STEP; this.freeze -= STEP
        this.baseFlash -= STEP
        this.charge = Math.min(1,this.charge+STEP/21)
        const p = this.player
        this.spawn()
        for (const t of [p,...this.enemies]) {
            t.shield -= STEP; t.flash -= STEP; t.recoil = Math.max(0,t.recoil-STEP)
        }
        if (input.pulse && this.charge >= 1) {
            this.charge = 0
            this.freeze = 3
            this.bullets = this.bullets.filter(b => b.friendly)
            this.emit(p,'pulse','pulse')
        }
        this.rockets-=STEP
        if (this.gun===5 && (this.pierce-=STEP)<=0) this.gun=4
        this.movePlayer(input)
        this.floor()
        p.cooldown-=STEP
        // 缓存装填结束前 105 ms 内的短按，长按松开后不再自动补射。
        if (input.fire && !this.heldShot && p.cooldown<=.105) this.fireBuffer=.11
        this.heldShot=input.fire
        if ((input.fire || this.fireBuffer>0) && p.cooldown<=0) {
            this.fire(p)
            this.fireBuffer=0
        }
        this.fireBuffer-=STEP
        for (const t of this.enemies) this.hunt(t)
        // 两次半步检查迎面弹与贴身目标。
        if (this.bullets.length) this.projectiles()
        if (this.bullets.length) this.projectiles()
        for (let i=this.drops.length-1; i>=0; i--) {
            const drop = this.drops[i]
            if ((drop.life -= STEP) <= 0) this.drops.splice(i,1)
            else if (near(p,drop,.64) && p.hp > 0 && this.baseHP > 0) {
                this.drops.splice(i,1)
                this.pickup(drop.kind)
            }
        }
        if (this.baseHP <= 0 || p.hp <= 0) this.result = 'lost'
        else if (this.killed === this.orders.length) {
            this.result = 'won'
            this.score += (this.baseHP+p.hp)*50
        }
        if (this.result) this.sounds.push(this.result === 'won' ? 'win' : 'lose')
    }
}
