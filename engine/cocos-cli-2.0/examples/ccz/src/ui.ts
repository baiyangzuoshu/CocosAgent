import { gameContext, gameTimeout, clearGameTimeout } from '@cocos/runtime/web'
import { cream, gold } from './layout'
import type { Pos } from './army'

type Art = Record<string,[string,number,number,number,number,number,number,number,number]>
type Page = {texture?: cc.Texture2D,frames: Map<string,cc.SpriteFrame>,ready:Promise<void>,stamp:number}
export type Callback = ()=>void
export const hex = (color: string) => cc.Color.fromHEX(cc.color(255,255,255),color)
const url = (p: string) => gameContext?.url(p) || window.embeddedImages?.[p] || window.cocosFiles?.[p] || p

export class Sound {
    muted=false
    music?: HTMLAudioElement
    track=''
    sounds=new Set<HTMLAudioElement>()
    loops=new Map<string,HTMLAudioElement>()
    constructor() {
        const pause=()=>{this.music?.pause(); for (const p of this.sounds) p.pause()}
        const resume=()=>{if (!this.muted) this.music?.play().catch(()=>{})}
        cc.game.on(cc.game.EVENT_HIDE,pause)
        cc.game.on(cc.game.EVENT_SHOW,resume)
        gameContext?.defer(()=>{pause(); this.stop(); cc.game.off(cc.game.EVENT_HIDE,pause); cc.game.off(cc.game.EVENT_SHOW,resume)})
    }
    bgm(file:string) {
        if (this.muted) file=''
        if (this.track===file) return
        this.track=file
        this.music?.pause()
        this.music=undefined
        if (!file) return
        const p=this.music=new Audio(url('public/sound/'+file))
        p.loop=true
        p.volume=0.34
        p.play().catch(()=>{})
    }
    play(file:string,loop=false,end=false) {
        const old=this.loops.get(file)
        if (old) { old.pause(); this.sounds.delete(old); this.loops.delete(file) }
        if (this.muted || end || !file || file==='255' || this.sounds.size>=8) return
        const p=new Audio(url('public/sound/'+file))
        p.volume=loop?0.2:0.42
        p.loop=loop
        this.sounds.add(p)
        if (loop) this.loops.set(file,p)
        const release=()=>{this.sounds.delete(p)}
        p.onended=p.onerror=release
        p.play().catch(release)
    }
    stop() {
        this.loops.clear()
        for (const p of this.sounds) p.pause()
        this.sounds.clear()
    }
}

export class UI {
    private pages=new Map<string,Page>()
    private stamp=0
    private timer=0
    private scene: cc.Node
    private top: cc.Node
    root: cc.Node
    overlay: cc.Node
    welcome: cc.Node
    sound=new Sound()
    constructor(public board: cc.Node,readonly art: Art,readonly white:cc.SpriteFrame) {
        this.scene=board.getChildByName('Stage')!
        this.top=board.getChildByName('Overlay')!
        this.welcome=board.getChildByName('Welcome')!
        this.root=this.node('Content',0,0,960,640,this.scene)
        this.overlay=this.node('Modal',0,0,960,640,this.top)
    }
    clear(n: cc.Node) { n.active=false; n.parent=null; n.destroy() }
    reset(title: boolean) {
        this.cancel()
        this.dismiss()
        this.clear(this.root)
        this.root=this.node('Content',0,0,960,640,this.scene)
        this.welcome.active=title
        // Keep recently used atlases for the next dialogue. Discard old maps and cast pages.
        this.stamp++
        if (this.pages.size>16) {
            for (const [name,page] of this.pages) {
                if (!page.texture || this.stamp-page.stamp<3) continue
                for (const frame of page.frames.values()) frame.destroy()
                if (!gameContext) page.texture.destroy()
                else gameContext.drop(page.texture)
                this.pages.delete(name)
            }
        }
    }
    dismiss() {
        this.clear(this.overlay)
        this.overlay=this.node('Modal',0,0,960,640,this.top)
    }
    cancel() { clearGameTimeout(this.timer); this.timer=0 }
    later(ms:number,fn:Callback) { this.cancel(); this.timer=gameTimeout(fn,ms) }
    node(name:string,x:number,y:number,w:number,h:number,parent=this.root) {
        const n=new cc.Node(name)
        n.setContentSize(w,h)
        n.setPosition(x,y)
        n.parent=parent
        return n
    }
    private page(file:string) {
        let p=this.pages.get(file)
        if (!p) {
            const load=async()=>{
                if (gameContext) return gameContext.texture(file)
                const img=new Image()
                img.src=url(file)
                await img.decode()
                const texture=new cc.Texture2D()
                texture.initWithElement(img)
                return texture
            }
            const entry: Page={frames:new Map(),stamp:this.stamp,ready:load().then(tex=>{entry.texture=tex})}
            this.pages.set(file,entry)
            p=entry
        }
        p.stamp=this.stamp
        return p
    }
    async warm(keys: string[]) {
        await Promise.all(keys.map(k=>this.art[k] && this.page(this.art[k][0]).ready))
    }
    image(key:string,x:number,y:number,w?:number,h?:number,parent=this.root,name=key) {
        const a=this.art[key]
        const root=this.node(name,x,y,w??a?.[7]??1,h??a?.[8]??1,parent)
        if (!a) return root
        const [file,left,top,rw,rh,dx,dy,width,height]=a
        const page=this.page(file)
        const draw=()=>{
            if (!cc.isValid(root,true) || !page.texture) return
            let f=page.frames.get(key)
            if (!f) {
                f=new cc.SpriteFrame(page.texture,cc.rect(left,top,rw,rh))
                page.frames.set(key,f)
            }
            const sx=root.width/width, sy=root.height/height
            const n=this.node('Art',(dx+rw/2-width/2)*sx,(height/2-dy-rh/2)*sy,rw*sx,rh*sy,root)
            n.setSiblingIndex(0)
            const sprite=n.addComponent(cc.Sprite)
            sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
            sprite.spriteFrame=f
        }
        if (page.texture) draw()
        else void page.ready.then(draw)
        return root
    }
    box(name:string,x:number,y:number,w:number,h:number,color:string,opacity=255,parent=this.root) {
        const n=this.node(name,x,y,w,h,parent)
        const sprite=n.addComponent(cc.Sprite)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sprite.spriteFrame=this.white
        n.color=hex(color)
        n.opacity=opacity
        return n
    }
    panel(x:number,y:number,w:number,h:number,parent=this.root,fill='#271d18',border='#b68a48',name='Panel') {
        const n=this.node(name,x,y,w,h,parent)
        this.box('Edge',0,0,w,h,border,245,n)
        this.box('Lacquer',0,0,w-3,h-3,fill,255,n)
        for (const dx of [-1,1]) for (const dy of [-1,1]) {
            this.box('Corner',dx*(w/2-5),dy*(h/2-5),5,5,'#f6ca72',255,n).angle=45
        }
        return n
    }
    text(name:string,s:string,x:number,y:number,size=22,color=cream,parent=this.root,width=0,align:'left'|'center'|'right'='center',bold=false) {
        const n=this.node(name,x,y,width,size+6,parent)
        const label=n.addComponent(cc.Label)
        label.fontFamily='"Microsoft YaHei", "PingFang SC", sans-serif'
        label.fontSize=size
        label.lineHeight=size+6
        label.enableBold=bold
        label.verticalAlign=cc.Label.VerticalAlign.CENTER
        const style=label as any
        style.horizontalAlign={left:0,center:1,right:2}[align]
        if (!width && align!=='center') n.setAnchorPoint(align==='left'?0:1,.5)
        if (width) {
            style.overflow=(cc.Label as any).Overflow.RESIZE_HEIGHT
            style.enableWrapText=true
            n.setContentSize(width,size+6)
        }
        label.string=String(s || ' ')
        n.color=hex(color)
        return n
    }
    bind(n:cc.Node,fn:Callback,feedback=true) {
        const btn=n.getComponent(cc.Button) || n.addComponent(cc.Button)
        btn.target=n
        if (feedback) { btn.transition=cc.Button.Transition.SCALE; btn.zoomScale=.95; btn.duration=.06 }
        n.on('click',()=>{ if (cc.isValid(n,true) && n.activeInHierarchy) fn() })
        return n
    }
    button(name:string,caption:string,x:number,y:number,w:number,h:number,fn:Callback,parent=this.root,tone=0,size=20) {
        const n=this.panel(x,y,w,h,parent,['#35271f','#693122','#1b443c','#34312f','#19354b'][tone],
            tone===3?'#6d655b':tone===2?'#76bb9c':'#c29250',name)
        this.text('Caption',caption,0,0,size,tone===3?'#948c7e':tone===0?gold:cream,n)
        if (tone!==3) this.bind(n,fn)
        return n
    }
    modal(title:string,close:Callback,w=840,h=550) {
        this.dismiss()
        this.bind(this.box('Dim',0,0,1152,820,'#100c08',175,this.overlay),close,false)
        const body=this.panel(0,0,w,h,this.overlay,'#241b16','#daa760','Window')
        this.bind(body,()=>{},false)
        this.text('Heading',title,0,h/2-33,26,gold,body,0,'center',true)
        this.box('Rule',0,h/2-63,w-40,1,'#996e3f',255,body)
        this.button('Close','返回',w/2-64,h/2-33,96,42,close,body)
        return body
    }
    bar(parent:cc.Node,x:number,y:number,w:number,h:number,p:number,col:string) {
        this.box('Base',x,y,w,h,'#100d0c',245,parent)
        const n=(w-2)*Math.min(1,Math.max(0,p))
        if (n>0) this.box('Value',x-(w-2-n)/2,y,n,h-2,col,255,parent)
    }
    point(node:cc.Node,event:cc.TouchEvent):Pos { return node.convertToNodeSpaceAR(event.getLocation()) }
}
