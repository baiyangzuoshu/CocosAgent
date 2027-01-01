import { H,W } from './maps'
import type { Battle, Bolt, Enemy, Fx } from './battle'

export const child=(n:cc.Node,id:string)=>n.getChildByName(id)!
export const label=(n:cc.Node,id:string)=>child(n,id).getComponent(cc.Label)!
export const paint=(n:cc.Node,r:number,g:number,b:number)=>n.color=cc.color(r,g,b)
export const move=(n:cc.Node,x:number,y:number)=>n.setPosition(x-W/2,H/2-y)
export type Frames=Map<string,cc.SpriteFrame>
export function picture(node:cc.Node,key:string,assets:Frames){
    const sprite=node.getComponent(cc.Sprite)!
    const frame=assets.get(key)
    if(!frame)throw Error('插画缺失 '+key)
    if(sprite.spriteFrame!==frame)sprite.spriteFrame=frame
}

function sprite(parent:cc.Node,name:string,key:string,w:number,h:number,assets:Frames){
    const node=new cc.Node(name)
    const art=node.addComponent(cc.Sprite)
    art.sizeMode=cc.Sprite.SizeMode.CUSTOM
    picture(node,key,assets)
    node.setContentSize(w,h)
    node.parent=parent
    return node
}
type Fly={node:cc.Node, x:number, y:number, t:number, duration:number, dx:number, dy:number, start:number, end:number}
export class Painter {
    private actors=new Map<Enemy,cc.Node>()
    private shots=new Map<Bolt,cc.Node>()
    private particles:Fly[]=[]
    private motes:cc.Node[]=[]
    private guardians:cc.Node[]=[]
    private clock=0
    private swarm:cc.Node
    private fx:cc.Node
    constructor(private root:cc.Node,private assets:Frames){
        this.swarm=child(root,'Swarm');this.fx=child(root,'Fx')
        for(let i=0;i<14;i++)this.motes.push(this.image(this.fx,'Dust','spark',12,12))
    }
    private image(n:cc.Node,id:string,key:string,w:number,h:number){
        return sprite(n,id,key,w,h,this.assets)
    }
    reset(){
        for(const n of this.actors.values())n.destroy()
        for(const n of this.shots.values())n.destroy()
        for(const f of this.particles)f.node.destroy()
        for(const n of this.guardians)n.destroy()
        this.guardians=[]
        this.actors.clear();this.shots.clear();this.particles=[]
    }
    private addBug(b:Enemy) {
        const w=[64,56,74,104,70,65,65][b.kind],node=new cc.Node('Bug'+b.id)
        node.parent=this.swarm
        if(b.kind!==3)node.setSiblingIndex(0)
        const shade=this.image(node,'Shadow','shade',w*.89,w*.39)
        shade.y=-w*.32
        this.image(node,'Shell','bug'+b.kind,w,w)
        if(b.kind!==3){
            const hp=this.image(node,'Track','builtin/white',w*.71+4,10)
            hp.y=w*.51;paint(hp,69,35,35)
            const bar=this.image(hp,'Hp','builtin/white',w*.71,6)
            bar.setAnchorPoint(0,.5);bar.x=-w*.355
        }
        this.actors.set(b,node)
        return node
    }
    private effect(e:Fx) {
        const {kind,x,y,value}=e
        if(kind==='shoot'||this.particles.length>120)return
        function resize(node:cc.Node,w:number){node.setContentSize(w,w);return node}
        const add=(node:cc.Node,dx:number,dy:number,duration:number,start=1,end=.2)=>{
            move(node,x,y);node.scale=start
            this.particles.push({node,x,y,t:0,dx,dy,duration,start,end})
        }
        if(kind==='coins'||kind==='leak'){
            const n=new cc.Node('Gain')
            const l=n.addComponent(cc.Label)
            l.fontSize=26;l.enableBold=true;l.lineHeight=35;l.string=(kind==='coins'?'+':'−')+value
            n.parent=this.fx
            if(kind==='leak')paint(n,206,23,28)
            else paint(n,91,50,16)
            add(n,0,-68,.73,1.1,1)
        }
        if(kind==='heal'){
            for(const w of [7,30]){
                const n=this.image(this.fx,'Heal','builtin/white',w,37-w)
                paint(n,105,255,110);add(n,0,-53,.52,1,.7)
            }
            return
        }
        if(kind==='thunder'){
            const ray=this.image(this.fx,'Lightning','builtin/white',7,270)
            paint(ray,255,253,130);ray.setAnchorPoint(.5,0);ray.angle=-7
            add(ray,0,0,.17,1,.02)
            add(this.image(this.fx,'Flash','spark',121,121),0,0,.36)
        }
        if(kind==='hit'&&value){
            const field=this.image(this.fx,'Splash','range',155,155)
            if(value===1)paint(field,124,226,255)
            else paint(field,255,133,36)
            add(field,0,0,.24,.15,1.15)
        }
        const count=kind==='hit'?3:kind==='build'?12:6
        for(let i=0;i<count;i++){
            const a=Math.PI*2*i/count+this.clock*4,d=(kind==='build'?85:43)*(.6+.36*Math.sin(i*73))
            const k=kind==='hit'?'shot'+value:'spark'
            const piece=resize(this.image(this.fx,'Mote',k,18,18),kind==='build'?30:16)
            add(piece,Math.cos(a)*d,Math.sin(a)*d,.25+(i%4)*.052)
        }
    }
    draw(battle:Battle,dt:number){
        this.clock+=dt
        const clock=this.clock
        const end=battle.map.paths[battle.map.paths.length-1]
        const bee=child(this.root,'Bee')
        const hover=Math.sin(clock*1.92)
        move(bee,end[0]+hover*69,end[1]-112+Math.cos(clock*4.3)*16)
        bee.scaleX=Math.cos(clock*1.92)>0?1:-1
        bee.angle=hover*12
        this.motes.forEach((p,i)=>{
            const s=Math.sin(clock*1.7+i*5.25)
            move(p,47+i*48+15*Math.cos(i+clock*2),990-((clock*22+i*173)%830))
            p.opacity=(s+1)*([2,7].includes(battle.map.biome)?115:64);p.scale=(s+1)*.53
        })
        for(const [i,t] of battle.slots.entries())if(t){
            const n=child(child(child(this.root,'Plots'),'Pad'+i),'Plant')
            n.scale=1+.026*Math.sin(clock*3+i)+.055*(t.rank-1)-t.kick*.58
            n.angle=Math.sin(clock*2+i)*2.7
        }
        battle.guards.forEach((g,i)=>{
            const pos=battle.map.pads[g.pad]
            const n=this.guardians[i]??=this.image(this.fx,'Guard'+i,'hero'+g.unit.id,80,80)
            move(n,pos[0]+39,pos[1]-46+Math.sin(clock*3.5+i)*5)
            n.scale=1+(g.rank-1)*.13
            n.angle=Math.sin(clock*2+i*1.5)*6
        })
        const sign=child(this.root,'Sign'),danger=child(sign,'Danger')
        const boss=battle.enemies.find(b=>b.kind===3&&b.hp>0)
        child(sign,'Region').active=!boss
        danger.active=!!boss
        if(boss){
            const pct=boss.hp/boss.max
            const enemy=label(danger,'Enemy')
            const title='蜂蜜大盗  '+Math.ceil(pct*100)+'%'
            if(enemy.string!==title)enemy.string=title
            child(child(danger,'Track'),'Health').scaleX=pct
        }
        for(const [b,n] of this.actors)if(!b.hp){n.destroy();this.actors.delete(b)}
        for(const b of battle.enemies){
            if(!b.hp)continue
            const n=this.actors.get(b)??this.addBug(b)
            move(n,b.x,b.y)
            const body=child(n,'Shell')
            const gait=Math.sin(13*clock+b.id)
            body.y=gait*3+(b.kind===1?7:0)
            body.angle=(b.kind===3?0:b.angle)+gait*6
            body.scale=b.flash?1.12:1
            if(b.stun)paint(body,255,220,64)
            else if(b.slow)paint(body,93,217,255)
            else if(b.kind===4&&!b.armor)paint(body,255,171,137)
            else if(b.kind===5&&b.age%3.6>2.8)paint(body,255,234,85)
            else paint(body,255,255,255)
            if(b.kind===3)continue
            const bar=child(child(n,'Track'),'Hp')
            bar.scaleX=b.hp/b.max
            if(b.slow)paint(bar,83,231,255)
            else if(b.hp/b.max<.35)paint(bar,255,92,53)
            else paint(bar,145,242,83)
        }
        for(const [m,n] of this.shots)if(!battle.bolts.includes(m)){n.destroy();this.shots.delete(m)}
        for(const m of battle.bolts){
            let n=this.shots.get(m)
            if(!n){
                const w=[28,34,48,38][m.kind]
                n=this.image(this.fx,'Shot',m.kind===3?'bolt':'shot'+m.kind,w,w)
                this.shots.set(m,n)
            }
            move(n,m.x,m.y)
        }
        for(const e of battle.events)this.effect(e)
        battle.events.length=0
        this.particles=this.particles.filter(f=>{
            f.t+=dt
            if(f.t>=f.duration){f.node.destroy();return false}
            const k=f.t/f.duration
            move(f.node,f.x+f.dx*k,f.y+f.dy*k)
            f.node.scale=f.start+(f.end-f.start)*k
            f.node.opacity=Math.min(255,510*(1-k))
            return true
        })
    }
}
