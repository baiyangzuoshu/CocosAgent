import { Battle, DX, DY, H, W } from './battle'
import { gridX, gridY, palette, tile } from './layout'

export const pad = (n:number, size=2) => String(n).padStart(size,'0')
export function child(root:cc.Node, path:string) {
    let n = root
    for (const key of path.split('/')) {
        const found = n.getChildByName(key)
        if (!found) throw Error('缺少界面节点 '+path)
        n = found
    }
    return n
}
export function caption(node:cc.Node, s:string) {
    const label = node.getComponent(cc.Label)!
    if (label.string !== s) label.string = s
}

// 复用 Cocos 精灵。地面只在切关时铺设，运动层复用已创建的节点和图集。
class Layer {
    private sprites: cc.Sprite[] = []
    private used = 0
    readonly node: cc.Node
    readonly atlas: cc.SpriteAtlas
    constructor(root:cc.Node, name:string, atlas:cc.SpriteAtlas) {
        this.node = new cc.Node(name)
        this.node.parent = root
        this.atlas = atlas
    }
    put(key:string, x:number, y:number, size=tile, angle=0, opacity=255, name=key) {
        let sprite = this.sprites[this.used++]
        if (!sprite) {
            const n = new cc.Node(name)
            n.parent = this.node
            sprite = n.addComponent(cc.Sprite)
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM
            this.sprites.push(sprite)
        }
        const node = sprite.node
        node.active = true
        node.name = name
        const frame = this.atlas.getSpriteFrame(key)
        if (!frame) throw Error('图集没有精灵帧 '+key)
        if (frame !== sprite.spriteFrame) sprite.spriteFrame = frame
        node.setContentSize(size,size)
        node.angle = angle
        node.setPosition(Math.round(gridX(x)),Math.round(gridY(y)))
        node.opacity = opacity
        return node
    }
    end() {
        for (let i=this.used; i<this.sprites.length && this.sprites[i].node.active;i++) this.sprites[i].node.active = false
        this.used = 0
    }
}

export class Display {
    private floor: Layer
    private terrain: Layer
    private actors: Layer
    private embers: Layer
    private hud: cc.Node
    private bars: { nodes: cc.Node[], on: cc.Color, off: cc.Color }[]
    private scenery = -1
    private revision = 0
    private shake = 0
    private field: cc.Node

    constructor(root:cc.Node, atlas:cc.SpriteAtlas) {
        this.field = child(root,'Arena/Field')
        this.floor = new Layer(this.field,'Ground',atlas)
        this.terrain = new Layer(this.field,'Terrain',atlas)
        this.actors = new Layer(this.field,'Units',atlas)
        this.embers = new Layer(child(root,'Home/Embers'),'Dust',atlas)
        this.hud = child(root,'Arena/HUD')
        function bar(hud:cc.Node, name:string, count:number, on:[number,number,number]) {
            return { nodes:Array.from({length:count},(_,i)=>child(hud,name+'/'+name+i)),
                on:cc.color(...on),off:cc.color(...palette.dim) }
        }
        this.bars = [bar(this.hud,'HP',3,palette.gold),bar(this.hud,'Base',4,palette.aqua),bar(this.hud,'Energy',8,palette.aqua)]
    }

    home(t: number) {
        for (let j=0; j<33; j++) {
            const u = (t*(.08+(j%7)*.016)+j*.618)%1
            const x = 9+(j*31%140)/10+Math.sin(u*4+j)*.5-u*2
            const n = this.embers.put('ally',x,13-u*5,8+j%5*2,-29,Math.round(Math.sin(u*Math.PI)*210))
            n.scaleX = .82
        }
        this.embers.end()
    }

    begin(b:Battle, stage:number) {
        this.scenery = -1
        this.shake = 0
        caption(child(this.hud,'Stage'),pad(stage+1))
        caption(child(this.hud,'Title'),b.level.title)
        for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
            const v = ((x*7+y*23+(x+1)*(y+3)*13+stage*17)%37)
            this.floor.put('road'+stage%5+(v<27 ? v%3 : v<35 ? 3 : 4),x,y,55)
        }
        this.floor.end()
        this.draw(b)
    }

    draw(b:Battle) {
        const frame = Math.floor(b.time*4)
        const p = b.player
        if (frame !== this.scenery || this.revision !== b.broken) {
            this.scenery = frame
            this.revision = b.broken
            b.map.forEach((row,y)=>row.forEach((ch,x)=>{
                const k = ch==='#' ? 'brick' : ch==='X' ? 'steel' : ch==='+' ? 'tree'+((x+y)%3)
                    : ch==='~' ? 'water'+((frame+y)%4) : ''
                if (k) this.terrain.put(k,x,y,55)
            }))
            this.terrain.end()
        }
        const units = this.actors
        if (b.baseHP>0) units.put('base'+(frame%2),b.base.x,b.base.y,54,0,b.baseFlash>0 && frame%2 ? 120:255,'Radio')
        const warn = b.incoming
        if (warn) units.put('target',warn.gate.x,warn.gate.y,frame%2 ? 56:44)
        for (const d of b.drops) {
            if (d.life>2 || frame%2) units.put(d.kind,d.x,d.y+Math.sin(b.time*6)*.06,48)
        }
        for (const t of [...b.enemies,p]) {
            if (t.hp<=0) continue
            const isPlayer = t===p
            const inLeaves = b.map[Math.round(t.y)]?.[Math.round(t.x)]==='+'
            const size = t.kind==='b' ? 67 : t.kind==='s' ? 42 : isPlayer ? 54 : 49
            const alpha = t.flash>0 && frame%2 ? 122 : inLeaves ? 196 : 255
            const recoil = .75*t.recoil
            units.put(t.kind+(Math.floor(t.tread*5)%2),t.x-DX[t.dir]*recoil,t.y-DY[t.dir]*recoil,
                size,-90*t.dir,alpha,isPlayer?'Player':'Enemy'+t.id)
            if (t.shield>0 || (!isPlayer && b.freeze>0)) {
                units.put('ring',t.x,t.y,Math.round(size+12+Math.cos(b.time*14)*3),0,222)
            }
            if (isPlayer) units.put('move',t.x,t.y-.64+Math.sin(b.time*6)*.025,25,180,248,'Marker')
            if (t.kind==='b'||t.kind==='h') {
                for (let j=0;j<t.hp;j++) units.put('hostile',t.x+(j-(t.hp-1)*.5)*.105,t.y+.52,16)
            }
            if (t.recoil>0) units.put('blast0',t.x+DX[t.dir]*.52,t.y+DY[t.dir]*.52,21)
        }
        for (const s of b.bullets) units.put(s.friendly?'ally':'hostile',s.x,s.y,40,-s.dir*90)
        for (const fx of b.fx) {
            const { x,y,age } = fx
            if (fx.kind==='blast') {
                units.put('blast'+Math.min(4,Math.floor(age*11)),x,y,Math.round(58+age*91),0,Math.round(255-age*420))
                if (age<.1) this.shake = 3
            } else if (fx.kind==='spark') {
                units.put('blast0',x,y,Math.round(26-age*97),0,Math.floor(255-age*1200))
            } else {
                units.put('wave',x,y,Math.round(60+age*(fx.kind==='pulse'?1720:166)),0,Math.round(245-age*490))
            }
        }
        units.end()
        this.field.setPosition(Math.round(Math.sin(b.time*130)*this.shake),0)
        this.shake *= .72

        const set = (name:string, value:string) => caption(child(this.hud,name),value)
        set('Left',pad(b.orders.length-b.killed))
        set('Score',pad(b.score,6))
        set('ChargeLabel',b.charge>=1?'脉冲就绪': '充能 '+Math.floor(b.charge*100)+'%')
        set('Notice',b.noteTime>0 ? b.note : b.freeze>0 ? '敌军冻结  '+Math.ceil(b.freeze)+' 秒'
            : b.rapid>0 ? '速射  '+Math.ceil(b.rapid)+' 秒' : b.level.hint)
        set('Hint','方向键 / WASD 移动      J / 空格 连射      K 电磁脉冲      P 暂停')
        child(this.hud,'Pulse').opacity = b.charge>=1 ? 255:135
        for (const [index,n] of [p.hp,b.baseHP,Math.floor(b.charge*8)].entries()) {
            const bar = this.bars[index]
            bar.nodes.forEach((node,i)=>{node.color = n>i ? bar.on:bar.off})
        }
    }
}
