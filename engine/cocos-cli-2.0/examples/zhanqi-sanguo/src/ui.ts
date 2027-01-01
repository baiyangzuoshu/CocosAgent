import { gold,paper,shadow } from './layout'
import { clamp } from './model'

type Frame={tex:cc.Texture2D,frame:cc.SpriteFrame,at:number}
type Point=cc.Point
type TouchNode={on(type:string,handler:(event:cc.TouchEvent)=>void):void}
type Group=Record<string,string>
export type Packs=Record<string,Group>
export class Paint {
    cache=new Map<string,Frame>()
    pending=new Map<string,Promise<Frame>>()
    subs=new Map<string,cc.SpriteFrame>()
    n=0
    layer!:cc.Node
    base:cc.Node
    press?:()=>void
    constructor(public board:cc.Node,public packs:Packs){
        this.base=board.getChildByName('Field')!
    }
    reset(){
        if(this.layer){
            this.layer.active=false
            this.layer.destroy()
        }
        this.n++
        this.layer=new cc.Node('Stage')
        this.layer.setContentSize(960,540)
        this.layer.parent=this.base
        if(this.cache.size>380)for(const [k,f] of this.cache){
            if(f.at>=this.n-3)continue
            this.cache.delete(k)
            f.frame.destroy()
            for(const [sub,v] of this.subs)if(sub.startsWith(k+'@')){v.destroy();this.subs.delete(sub)}
            f.tex.destroy()
        }
    }
    group(name:string,x=480,y=270,w=960,h=540,parent=this.layer){
        const node=new cc.Node(name)
        node.parent=parent
        node.setPosition(x-parent.width/2,parent.height/2-y)
        node.setContentSize(w,h)
        return node
    }
    click(n:cc.Node,f:()=>void){
        const x=n.scaleX,y=n.scaleY
        n.on('touchstart',()=>n.setScale(x*.96,y*.96))
        n.on('touchcancel',()=>n.setScale(x,y))
        n.on('touchend',()=>{
            n.setScale(x,y)
            if(n.activeInHierarchy){this.press?.();f()}
        })
        return n
    }
    touch(node:cc.Node,pan:(dx:number,dy:number)=>void,tap:(p:Point)=>void,done:()=>void){
        let start:Point|undefined,prev:Point|undefined,moved=false
        const rel=(e:cc.TouchEvent)=>this.board.convertToNodeSpaceAR(e.getLocation())
        const n=node as unknown as TouchNode
        n.on('touchstart',e=>{start=prev=rel(e);moved=false})
        n.on('touchmove',e=>{
            if(!start||!prev)return
            const p=rel(e)
            if(Math.hypot(p.x-start.x,p.y-start.y)>6)moved=true
            if(moved){pan(p.x-prev.x,prev.y-p.y);prev=p}
        })
        n.on('touchend',e=>{
            const p=rel(e)
            if(moved)done()
            else if(start)tap({x:p.x+480,y:270-p.y})
            start=undefined
        })
        n.on('touchcancel',()=>{if(moved)done();start=undefined})
    }
    private create(k:string,img:HTMLImageElement|HTMLCanvasElement){
        const tex=new cc.Texture2D()
        tex.initWithElement(img)
        const rec={tex,frame:new cc.SpriteFrame(tex),at:this.n}
        this.cache.set(k,rec)
        return rec
    }
    get(k:string){
        const [pack,id]=k.includes('/')?k.split('/'):['interface',k]
        return this.packs[pack]?.[id]
    }
    async load(k:string){
        const old=this.cache.get(k)
        if(old){old.at=this.n;return old}
        let entry=this.pending.get(k)
        if(!entry){
            const image=new Image()
            const src=this.get(k)
            if(!src)throw Error('未找到贴图 '+k)
            image.src=src
            entry=image.decode().then(()=>this.create(k,image)).finally(()=>this.pending.delete(k))
            this.pending.set(k,entry)
        }
        return entry
    }
    private attach(n:cc.Node,f:cc.SpriteFrame){
        const w=n.width,h=n.height
        const sp=n.getComponent(cc.Sprite)||n.addComponent(cc.Sprite)
        sp.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sp.spriteFrame=f
        n.setContentSize(w,h)
    }
    frame(n:cc.Node,k:string,index=-1){
        if(!this.get(k))return
        const apply=(r:Frame)=>{
            if(!cc.isValid(n,true))return
            r.at=this.n
            if(index<0)this.attach(n,r.frame)
            else{
                const sub=k+'@'+index
                let frame=this.subs.get(sub)
                if(!frame){
                    const w=r.tex.width,i=clamp(index,0,Math.floor(r.tex.height/w)-1)
                    frame=new cc.SpriteFrame(r.tex,cc.rect(0,w*i,w,w))
                    this.subs.set(sub,frame)
                }
                this.attach(n,frame)
            }
        }
        const cached=this.cache.get(k)
        if(cached)apply(cached)
        else void this.load(k).then(apply)
    }
    image(k:string,x:number,y:number,w:number,h:number,parent=this.layer,name=k.replace('/','-'),index=-1){
        const n=this.group(name,x,y,w,h,parent)
        this.frame(n,k,index)
        return n
    }
    private surface(k:string,n:cc.Node,fn:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void,ratio=1){
        let frame=this.cache.get(k)
        if(!frame){
            const buffer=document.createElement('canvas')
            buffer.width=Math.ceil(n.width*ratio)
            buffer.height=Math.ceil(n.height*ratio)
            const c=buffer.getContext('2d')!
            c.scale(ratio,ratio)
            fn(c,n.width,n.height)
            frame=this.create(k,buffer)
        }
        frame.at=this.n
        this.attach(n,frame.frame)
        return n
    }
    box(x:number,y:number,w:number,h:number,color:string,edge='',radius=0,parent=this.layer,name='Panel'){
        const n=this.group(name,x,y,w,h,parent)
        return this.surface([color,edge,radius,w,h].join('-'),n,(c,w,h)=>{
            const d=edge?.length?1:0
            c.beginPath();c.roundRect(d,d,w-d*2,h-d*2,radius)
            c.fillStyle=color;c.fill()
            if(edge){c.lineWidth=1.4;c.strokeStyle=edge;c.stroke()}
        })
    }
    text(value:unknown,x:number,y:number,size=18,color=paper,max=900,parent=this.layer,stroke=shadow,name='Text'){
        const str=String(value??'')
        const w=Math.ceil(Math.max(size,Math.min(max,str.length*size+12)))+6,h=Math.ceil(size*1.65)
        const n=this.group(name,x,y,w,h,parent)
        return this.surface('t'+[str,size,color,w,stroke].join('|'),n,(c,w,h)=>{
            c.textAlign='center';c.textBaseline='middle'
            c.font='bold '+size+'px "Microsoft YaHei", "Noto Sans SC", sans-serif'
            c.lineJoin='round'
            const pos=h/2+1
            if(stroke){c.lineWidth=Math.max(2.5,size*.16);c.strokeStyle=stroke;c.strokeText(str,w/2,pos,w-6)}
            c.fillStyle=color;c.fillText(str,w/2,pos,w-6)
        },1.5)
    }
    button(name:string,label:string,x:number,y:number,w:number,fn:()=>void,style=1,h=45,parent=this.layer){
        const n=this.image('UI_Public_btn_0'+style,x,y,w,h,parent,name)
        this.text(label,w/2,h/2-1,h>=44?20:16,style===1?'#ffefac':paper,w-14,n,style===1?'#713311':'#3a1c13')
        return this.click(n,fn)
    }
    panel(x:number,y:number,w:number,h:number,parent=this.layer){
        this.box(x,y,w,h,'rgba(33,21,18,.97)','#b58547',9,parent)
        this.box(x,y,w-10,h-10,'rgba(0,0,0,0)','#69472f',6,parent)
        for(const dy of [-1,1])this.image('UI_Public_frame01',x,y+dy*(h/2-5),Math.min(472,w*.82),3,parent)
    }
    head(face:number,x:number,y:number,w:number,parent=this.layer,star=3){
        this.box(x,y,w,w,'#281919','#be9758',6,parent)
        this.image('heads/'+(this.packs.heads[face]?face:803),x,y,w-4,w-4,parent)
        this.image('Public_head_equip_top0'+clamp(star,1,5),x,y,w+1,w+1,parent)
    }
    bar(x:number,y:number,w:number,h:number,pct:number,color:string,parent=this.layer){
        const fill=Math.floor((w-2)*clamp(pct,0,1))
        this.box(x,y,w,h,'#1b0e0c','',h/4,parent)
        if(fill>0)this.box(x-(w-2-fill)/2,y,fill,h-2,color,'',h/4,parent)
    }
}
