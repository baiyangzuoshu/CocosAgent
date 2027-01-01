import { clamp } from './model'
import type { Point } from './model'

export const white=0xffffff, cream=0xffecae, yellow=0xffd354, brown=0x542f15, black=0x2b190f, green=0x90f447, red=0xff8058
const colors=new Map<number,cc.Color>()
function rgb(c:number){
    if(!colors.has(c))colors.set(c,cc.color(c>>16,c>>8&255,c&255))
    return colors.get(c)!
}
export type Hit=Point & {w:number,h:number,id:string,run:()=>void}
type Item={node:cc.Node,frame?:string,s?:cc.Sprite,l?:cc.Label,edge?:cc.LabelOutline,seen:number,tint?:number}
export class Screen {
    items=new Map<string,Item>()
    hits:Hit[]=[]
    layer=0
    seq=0
    w=960
    h=640
    pressed=''
    constructor(public root:cc.Node,public frames:Map<string,cc.SpriteFrame>){
        for(const node of root.children)this.items.set(node.name,{node,seen:-1})
    }
    begin(){
        this.seq++;this.hits=[];this.layer=0
        this.w=cc.winSize.width||960;this.h=cc.winSize.height||640
        if(this.root.width!==this.w||this.root.height!==this.h)this.root.setContentSize(this.w,this.h)
    }
    end(){
        for(const [key,it] of this.items)if(it.seen!==this.seq){
            if(it.node.active)it.node.active=false
            if(this.seq-it.seen>60&&it.seen>0&&!['Attack','Shop','Settings','Mail','Close'].includes(key)){
                it.node.destroy();this.items.delete(key)
            }
        }
    }
    private item(id:string,x:number,y:number,c:number,a:number){
        let it=this.items.get(id)
        if(!it){
            const node=new cc.Node(id)
            node.parent=this.root
            this.items.set(id,it={node,seen:this.seq})
        }
        const n=it.node
        if(!n.active)n.active=true
        it.seen=this.seq
        if(it.tint!==c){it.tint=c;n.color=rgb(c)}
        if(n.opacity!==a)n.opacity=a
        if(n.zIndex!==++this.layer)n.zIndex=this.layer
        const xx=x-this.w/2,yy=this.h/2-y
        if(n.x!==xx||n.y!==yy)n.setPosition(xx,yy)
        return it
    }
    img(id:string,key:string,x:number,y:number,w=0,h=0,a=255,c=white,flip=false,rot=0){
        const f=this.frames.get(key)
        if(!f)throw Error('找不到精灵 '+key)
        const it=this.item(id,x,y,c,a),n=it.node
        if(!it.s){
            it.s=n.addComponent(cc.Sprite)
            it.s.sizeMode=cc.Sprite.SizeMode.CUSTOM
        }
        if(it.frame!==key){it.s.spriteFrame=f;it.frame=key}
        const size=f.getRect()
        if(!h)h=w?w*size.height/size.width:size.height
        if(!w)w=h*size.width/size.height
        if(n.width!==w||n.height!==h)n.setContentSize(w,h)
        const scale=this.pressed===id?.92:1
        if(n.scaleX!==(flip?-scale:scale)||n.scaleY!==scale)n.setScale(flip?-scale:scale,scale)
        if(n.angle!==rot)n.angle=rot
        return n
    }
    fit(id:string,key:string,x:number,y:number,w:number,h:number,a=255,c=white){
        const r=this.frames.get(key)!.getRect(),factor=Math.min(w/r.width,h/r.height)
        return this.img(id,key,x,y,r.width*factor,r.height*factor,a,c)
    }
    text(id:string,value:string|number,x:number,y:number,size=22,c=white,edge=3,max=500,align=0.5){
        const it=this.item(id,x,y,c,255),n=it.node,text=String(value)
        if(!it.l){
            it.l=n.addComponent(cc.Label)
            it.l.fontFamily='Microsoft YaHei, PingFang SC, Arial, sans-serif'
            it.l.enableBold=true
            it.l.horizontalAlign=cc.Label.HorizontalAlign.CENTER
            it.l.verticalAlign=cc.Label.VerticalAlign.CENTER
            it.l.enableWrapText=false
        }
        if(edge&&!it.edge){it.edge=n.addComponent(cc.LabelOutline);it.edge.color=rgb(black)}
        if(it.edge&&it.edge.width!==edge)it.edge.width=edge
        if(n.anchorX!==align)n.anchorX=align
        const len=Array.from(text).reduce((s,t)=>s+(t.charCodeAt(0)>255?1:.61),0)
        const px=Math.min(size,Math.floor(max/Math.max(len,.1)))
        if(it.l.fontSize!==px){it.l.fontSize=px;it.l.lineHeight=px+8}
        if(it.l.string!==text)it.l.string=text
        return n
    }
    rect(id:string,x:number,y:number,w:number,h:number,c:number,a=255){
        return this.img(id,'local7',x,y,w,h,a,c)
    }
    bar(id:string,x:number,y:number,w:number,h:number,value:number,c=green){
        this.rect(id+'Frame',x,y,w,h,0x20170c,224)
        const v=clamp(value,0,1)*(w-4)
        if(v>0)this.rect(id+'Fill',x-(w-4-v)/2,y,v,h-4,c)
    }
    hit(id:string,x:number,y:number,w:number,h:number,run:()=>void){
        this.hits.push({id,x,y,w,h,run})
    }
    pick(p:Point){
        for(let i=this.hits.length-1;i>=0;i--){
            const b=this.hits[i]
            if(Math.abs(p.x-b.x)<=b.w/2&&Math.abs(p.y-b.y)<=b.h/2)return b
        }
        return undefined
    }
    button(id:string,key:string,x:number,y:number,w:number,h:number,fn:()=>void,enabled=true){
        this.img(id,key,x,y,w,h,255,enabled?white:0x909090)
        this.hit(id,x,y,w,h,fn)
    }
    action(id:string,title:string,x:number,y:number,w:number,fn:()=>void,enabled=true,h=56){
        this.button(id,'greenPanel',x,y,w,h,fn,enabled)
        this.text(id+'Txt',title,x,y-3,22,0x314604,0,w-24)
    }
}
export class Camera {
    x=0;y=0;z=1
    constructor(public s:Screen){}
    get lower(){return Math.max(.48,this.s.w/3280,this.s.h/2020)}
    constrain(){
        this.z=clamp(this.z,this.lower,1.65)
        this.x=clamp(this.x,(-1664+10)+this.s.w/2/this.z,1654-this.s.w/2/this.z)
        this.y=clamp(this.y,(-1024+10)+this.s.h/2/this.z,1014-this.s.h/2/this.z)
    }
    xy(p:Point){
        return {x:this.s.w/2+((p.x-p.y)*32-this.x)*this.z,y:this.s.h/2+((p.x+p.y-44)*16+74-this.y)*this.z}
    }
    tile(p:Point){
        const u=(this.x+(p.x-this.s.w/2)/this.z)/32,v=(this.y-74+(p.y-this.s.h/2)/this.z)/16+44
        return {x:(u+v)/2,y:(v-u)/2}
    }
    zoom(at:Point,value:number){
        const center=this.tile(at)
        this.z=clamp(value,this.lower,1.65)
        const after=this.xy(center)
        this.x+=(after.x-at.x)/this.z;this.y+=(after.y-at.y)/this.z
        this.constrain()
    }
    focus(x:number,y:number,z=1){
        this.x=(x-y)*32;this.y=(x+y-44)*16+74-30;this.z=z;this.constrain()
    }
}
