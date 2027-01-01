import {Piece,template} from '@cocos/runtime/web'
import {art,panel,words} from './art'

export type Game = {id:string,version:string,name:string,category:string,orientation:string,resolution:[number,number],tags?:string[],checkpoint?:boolean,sha256:string,artwork?:Record<string,string>}
const $=(id:string)=>document.getElementById(id)!
const names:Record<string,string> = {'tower-defense':'塔防',puzzle:'益智',simulation:'经营',casual:'休闲'}
const copy:Record<string,string> = {'honey-guard':'集结林间伙伴，守住最后一滴蜜。','car':'看准空位，帮小车顺利出发。','link-up':'连起相同的图案，清空棋盘。','happy-life':'种下第一粒种子，建造自己的小院。','color-block-jam':'拖动彩色积木，寻找同色出口。'}
export function shelf(games:Game[],sdk:any,select:(game:Game)=>void) {
    const store = sdk.settings
    let saved:string[]=JSON.parse(store.getItem('saved')||'[]')
    let recent:string[]=JSON.parse(store.getItem('recent')||'[]')
    let page='all', category='', query='', scroll=0, maxScroll=0, focus='', visible=false
    let background:cc.Node|undefined, cards:cc.Node|undefined, image:cc.Texture2D|undefined, frame:cc.SpriteFrame|undefined
    let drag=0, old=0, moved=false, uiScale=1
    const icons=new Map<string,HTMLImageElement>()
    const choose=(g:Game)=>{ focus=g.id; select(g) }
    const like=(id:string)=>{
        saved=saved.includes(id)?saved.filter(k=>k!==id):[id,...saved]
        store.setItem('saved',JSON.stringify(saved)); repaint()
    }
    const hide=()=>{
        visible=false
        $('chrome').hidden=true
        $('hits').replaceChildren()
    }
    function dispose(){
        hide()
        if(background && cc.isValid(background,true)) background.destroy()
        if(cards && cc.isValid(cards,true)) cards.destroy()
        frame?.destroy()
        image?.destroy()
        image=frame=cards=background=undefined
    }
    const texture=(canvas:HTMLCanvasElement,w:number,h:number)=>{
        const tex = new cc.Texture2D()
        tex.initWithElement(canvas)
        const pic = new cc.SpriteFrame(tex)
        const sprite=background!.getComponent(cc.Sprite)!
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sprite.spriteFrame=pic
        background!.setContentSize(w,h)
        frame?.destroy()
        image?.destroy()
        image=tex; frame=pic
    }
    let pending=false
    function repaint() {
        if(!visible || pending) return
        pending=true
        requestAnimationFrame(()=>{pending=false;if(visible)draw()})
    }
    let queue: {node:cc.Node,fn:()=>void}[] = []
    function draw() {
        if(!background || !cc.isValid(background,true) || !cards) return
        const surface=cc.game.canvas
        const widthPx=surface.clientWidth,heightPx=surface.clientHeight
        if(!widthPx||!heightPx||!surface.width)return
        // 一个设计单位在屏幕上占用的 CSS 像素。DOM、插画和按钮使用同一布局坐标系。
        const px=cc.view.getScaleX()*widthPx/surface.width
        const phone=widthPx/heightPx<=.65
        uiScale=phone?Math.max(.88,px*1.4):Math.max(1,px)
        const w=widthPx/uiScale,h=heightPx/uiScale
        $('chrome').style.setProperty('--scale',String(uiScale))
        background.parent!.scale=uiScale/px
        const ratio=Math.min(2,Math.max(1,window.devicePixelRatio),3800/Math.max(widthPx,heightPx))
        const canvas = document.createElement('canvas')
        canvas.width=Math.round(widthPx*ratio);canvas.height=Math.round(heightPx*ratio)
        const c=canvas.getContext('2d')!
        c.scale(canvas.width/w,canvas.height/h)
        c.fillStyle='#f7f8fc';c.fillRect(0,0,w,h)
        const bounds=filters.getBoundingClientRect()
        const nav=document.querySelector('nav')!.getBoundingClientRect()
        const small=w<560
        const pad=parseFloat(getComputedStyle(filters).paddingLeft)
        const left=bounds.left/uiScale+pad
        const width=bounds.width/uiScale-2*pad
        const top=bounds.bottom/uiScale
        const start=top+13
        const end=nav.width>=widthPx-1?nav.top/uiScale:h
        const gap=small?13:18
        const columns=small?2:Math.max(2,Math.min(5,Math.floor((width+gap)/208)))
        const cw=(width-(columns-1)*gap)/columns, cover=Math.round(cw*(small?.56:.6)), ch=cover+(small?62:70)
        const all=page==='recent'?recent.flatMap(id=>games.filter(g=>g.id===id)):games
        const list=all.filter(g=>(page!=='saved'||saved.includes(g.id))&&(!category||(g.category||'casual')===category)&&
            (!query||[g.name,g.id,...(g.tags||[])].join(' ').toLowerCase().includes(query)))
        const hero=(!category&&!query&&page==='all'&&h>475) ? (list.find(g=>g.id==='honey-guard')||list[0]) : undefined
        const rows=Math.ceil(list.length/columns)
        const titleHeight=small?42:49, afterBanner=small?14:22
        // 优先留出完整的游戏行。短屏达到推荐图的最小高度后才滚动。
        const room=end-start-titleHeight-rows*(ch+gap)
        const ideal=small?Math.min(168,width*.4):Math.min(258,width*.27)
        const banner=hero?Math.floor(Math.max(small?140:188,Math.min(ideal,room-afterBanner))):0
        const heading=hero?banner+afterBanner:2
        maxScroll=Math.max(0,heading-room)
        scroll=Math.max(0,Math.min(maxScroll,scroll))
        const y=start-scroll
        const hits=$('hits')
        const oldFocus=document.activeElement?.getAttribute('data-hit')
        hits.replaceChildren()
        hits.style.clipPath='inset('+top+'px 0 '+(h-end)+'px 0)'
        for(const {node,fn} of queue){node.off('click',fn);node.parent=null;node.destroy()}
        queue=[]
        const action=(id:string,name:string,x:number,t:number,bw:number,bh:number,fn:()=>void)=>{
            const first=Math.max(top,t), height=Math.min(t+bh,end)-first
            if(height<1)return
            const node=cc.instantiate(template(()=><Piece name={id} size={[bw,height]}
                at={[x+bw/2-w/2,h/2-first-height/2,0]} parts={[{type:'Button'}]}/>))
            node.parent=cards!
            const run=()=>{if(visible&&!moved)fn()}
            node.on('click',run)
            queue.push({node,fn:run})
            const b=document.createElement('button')
            b.dataset.hit=id
            b.setAttribute('aria-label',name)
            Object.assign(b.style,{left:x+'px',top:first+'px',width:bw+'px',height:height+'px'})
            b.onclick=()=>{if(visible)fn()}
            hits.appendChild(b)
            if(oldFocus===id)b.focus({preventScroll:true})
        }
        const play=(g:Game)=>{
            if(!g.checkpoint)return '开始游戏'
            try{const s=sdk.inspect(g.id);return s.checkpoint?'继续游戏':'开始游戏'}catch{return '开始游戏'}
        }
        c.save()
        c.beginPath();c.rect(0,top,w,Math.max(0,end-top));c.clip()
        if(hero&&y+banner>top){
            art(c,hero.id,left,y,width,banner,true)
            const a=left+(small?18:34)
            words(c,'✦  今日推荐',a,y+banner*.18,small?12:15,'#ffe18a',700)
            words(c,hero.name,a,y+banner*.4,small?26:38,'white',900,width*.45)
            words(c,copy[hero.id]||'随时回来，接着上次玩。',a,y+banner*.59,small?11:16,'#eafff8',500,width*.48)
            const bh=small?32:42
            panel(c,a,y+banner*.795-bh/2,small?102:132,bh,bh/2,'#fff')
            words(c,'▶  '+play(hero),a+(small?13:20),y+banner*.795,small?13:16,'#174334',800)
            action('Featured','推荐 '+hero.name,left,y,width,banner,()=>choose(hero))
        }
        words(c,page==='recent'?'最近打开':page==='saved'?'已收藏':query?'搜索结果':'全部游戏',left,y+heading+17,small?17:20,'#24263d',800)
        c.textAlign='right';words(c,list.length+' 款',left+width,y+heading+17,13,'#858ca7',500);c.textAlign='left'
        if (!list.length) {
            c.textAlign='center'
            words(c,query?'没有找到匹配的游戏':page==='saved'?'点击游戏卡片上的爱心收藏':page==='recent'?'玩过的游戏会出现在这里':'暂时没有游戏',left+width/2,y+heading+100,16,'#848aa2')
        }
        list.forEach((g,i)=>{
            const x=left+(i%columns)*(cw+gap), t=y+heading+titleHeight+Math.floor(i/columns)*(ch+gap)
            if(t+ch<top || t>end)return
            c.shadowColor='#22225510';c.shadowBlur=13;c.shadowOffsetY=5
            panel(c,x,t,cw,ch,17,'white')
            c.shadowColor='transparent'
            const file=g.artwork?.cover
            if(file && !icons.has(g.id)){
                const img=new Image()
                img.onload=repaint
                img.src='/games/'+g.sha256+'/'+g.id+'/'+file.split('/').map(encodeURIComponent).join('/')
                icons.set(g.id,img)
            }
            const coverArt=icons.get(g.id)
            if(coverArt?.naturalWidth){
                c.save();c.beginPath();c.roundRect(x,t,cw,cover,16);c.clip()
                c.drawImage(coverArt,x,t,cw,cover);c.restore()
            }else art(c,g.id,x,t,cw,cover,false)
            const fav=saved.includes(g.id)
            panel(c,x+cw-40,t+8,32,32,16,'#ffffffeb')
            c.textAlign='center';words(c,fav?'♥':'♡',x+cw-24,t+24,20,fav?'#ed4d77':'#32364c',700);c.textAlign='left'
            words(c,g.name,x+13,t+cover+21,small?14:16,'#262944',750,cw-51)
            words(c,(names[g.category]||'休闲')+'  ·  '+(play(g)==='继续游戏'?'继续游戏':g.orientation==='landscape'?'横屏':'竖屏'),x+13,t+cover+43,12,'#8a8fa8',500,cw-44)
            panel(c,x+cw-39,t+cover+15,29,29,14.5,'#eeeaff')
            words(c,'▶',x+cw-29,t+cover+29,12,'#7051e6')
            action(g.id,play(g)+' '+g.name,x,t,cw,ch,()=>choose(g))
            action('Like-'+g.id,(fav?'取消收藏 ':'收藏 ')+g.name,x+cw-47,t+1,46,46,()=>like(g.id))
        })
        c.restore()
        if(maxScroll>0) panel(c,w-5,start+(end-start-60)*scroll/maxScroll,3,60,2,'#c0bdd8')
        texture(canvas,w,h)
    }
    const home=()=>{scroll=0;repaint()}
    const filters=$('filters')
    for(const key of ['',...new Set(games.map(g=>g.category||'casual'))]) {
        const b=document.createElement('button')
        b.textContent=names[key]||key||'全部'
        b.dataset.filter=key
        b.setAttribute('aria-pressed',String(!key))
        b.onclick=()=>{
            category=key
            filters.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===b)))
            home()
        }
        filters.appendChild(b)
    }
    document.querySelectorAll<HTMLButtonElement>('nav button').forEach(b=>b.onclick=()=>{
        page=b.dataset.page!
        document.querySelectorAll('nav button').forEach(item=>item.setAttribute('aria-pressed',String(item===b)))
        document.querySelector('h1')!.textContent=b.textContent
        ;($('search') as HTMLInputElement).value=query=''
        ;(filters.firstElementChild as HTMLButtonElement).click()
    })
    $('search').oninput=()=>{query=($('search') as HTMLInputElement).value.toLowerCase().trim();home()}
    const surface=$('game')
    surface.addEventListener('wheel',e=>{if(visible){e.preventDefault();scroll+=e.deltaY/uiScale;repaint()}},{passive:false})
    surface.addEventListener('pointerdown',e=>{drag=e.clientY;old=scroll;moved=false},true)
    surface.addEventListener('pointermove',e=>{
        if(!visible||!e.buttons)return
        if(Math.abs(e.clientY-drag)>7){moved=true;scroll=old+(drag-e.clientY)/uiScale;repaint()}
    },true)
    return {
        like,hide,dispose, repaint,
        recent(id:string) {recent=[id,...recent.filter(k=>k!==id)].slice(0,30);store.setItem('recent',JSON.stringify(recent))},
        saved:(id:string)=>saved.includes(id),
        mount(root:cc.Node){
            $('chrome').hidden=false
            visible=true
            moved=false
            const tree=cc.instantiate(template(()=><Piece name="Lobby" size={[0,0]}>
                <Piece name="Illustration" size={[1,1]} parts={[{type:'Sprite'}]}/>
                <Piece name="Cards" size={[0,0]}/>
            </Piece>))
            tree.parent=root
            background=tree.getChildByName('Illustration')!
            cards=tree.getChildByName('Cards')!
            repaint()
            if(focus) requestAnimationFrame(()=>{if(visible) $('hits').querySelector<HTMLButtonElement>('[data-hit="'+focus+'"]')?.focus({preventScroll:true})})
        }
    }
}
