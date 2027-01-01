import { gameContext } from '@cocos/runtime/web'
import { chapters, fieldFile, maps, perChapter, stageNo, unlocked } from './maps'
import { child, label, picture, type Frames } from './painter'

// 第 1–3 关沿用旧版常驻资源。后续地图在进入前解码，切换成功后释放上一张。
export class Scenery {
    private current=-1
    private owned?:cc.SpriteFrame
    constructor(private node:cc.Node,private frames:Frames){}
    async show(level:number){
        if(level===this.current)return
        let fresh:cc.SpriteFrame|undefined
        if(level<3)picture(this.node,'field'+level,this.frames)
        else{
            const image=new Image()
            const path=fieldFile(level)
            image.src=gameContext?.url(path)||window.cocosFiles?.[path]||path
            await image.decode()
            const texture=new cc.Texture2D()
            texture.initWithElement(image)
            fresh=new cc.SpriteFrame(texture)
            fresh.name='field'+level
            this.node.getComponent(cc.Sprite)!.spriteFrame=fresh
        }
        const old=this.owned
        this.owned=fresh
        this.current=level
        if(old){
            const texture=old.getTexture()
            old.destroy()
            texture.destroy()
        }
    }
}
export const atlasKeys=[
    'tilelocked','tileclear','tileopen','tilehere',
    ...chapters.map((_,i)=>'chapter'+i),...maps.map((_,i)=>'route'+i)
]
export function showChapter(book:cc.Node,frames:Frames,page:number,level:number,stars:number[],practice:boolean){
    const put=(id:string,s:string)=>{label(book,id).string=s}
    const total=stars.reduce<number>((a,n)=>a+n,0)
    picture(child(book,'Cover'),'chapter'+page,frames)
    put('Chapter','第 '+(page+1)+' 章  ·  '+chapters[page])
    put('Progress','已通关 '+stars.filter(Boolean).length+' / '+maps.length+'　　★ '+total+' / '+maps.length*3)
    put('Page',(page+1)+' / '+chapters.length)
    put('Note',practice?'演练模式　·　暂停可返回原战役':'点击未解锁的关卡可自由演练')
    child(book,'Prev').opacity=page?255:105
    child(book,'Next').opacity=page+1===chapters.length?105:255
    for(let i=0;i<perChapter;i++){
        const id=i+page*perChapter
        const item=child(child(book,'List'),'Entry'+i)
        const current=id===level,locked=!unlocked(id,stars)&&!practice
        const status=current?'here':locked?'locked':stars[id]?'clear':'open'
        picture(item,'tile'+status,frames)
        picture(child(item,'Path'),'route'+id,frames)
        label(item,'Name').string=stageNo(id)+' '+maps[id].title
        child(item,'Lock').active=locked
        label(item,'Badge').string=locked?'    '+maps[id].waves+' 波':current&&practice?'演练中':
            (stars[id]?'★'.repeat(stars[id])+'☆'.repeat(3-stars[id]):current?'当前关卡':practice?'演练':'挑战')
    }
}
