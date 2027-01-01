// 工具和面板按需画入小纹理。按钮、文字、布局和命中由 TSX 与 Cocos 组件管理。
type Pen = CanvasRenderingContext2D
import { canIcon } from '../content/watercan'
import { items } from '../content/items'
const ink='#425944'
function round(c:Pen,x:number,y:number,w:number,h:number,r:number,color:string){
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
}
function circle(c:Pen,x:number,y:number,r:number,color:string) {
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,2*Math.PI)
    c.fill()
}
function path(c:Pen, d:string, fill:string, stroke?:string,width=3) {
    const shape=new Path2D(d)
    if(fill){ c.fillStyle=fill; c.fill(shape) }
    if(stroke){
        c.strokeStyle=stroke;c.lineWidth=width
        c.lineJoin='round';c.lineCap='round'
        c.stroke(shape)
    }
}
function panel(c:Pen,w:number,h:number,r=25) {
    c.shadowColor='rgba(46,59,28,.26)'
    c.shadowBlur=11
    c.shadowOffsetY=6
    round(c,8,7,w-16,h-15,r,'#c8ad78')
    c.shadowColor='transparent'
    round(c,8,6,w-16,h-18,r,'#fff5d9')
    round(c,11,8,w-22,h-23,r-3,'#fffef0')
    round(c,11,10,w-22,h-25,r-3,'#fff7e3')
}
function tile(c:Pen,soil:boolean) {
    path(c,'M-24 -3 L-24 10 L0 22 L24 10 L24 -3 Z','#995732','#6d482e',2.3)
    path(c,'M0 10 L23 -2 L23 9 L0 20 Z','#7c472a')
    const dark=soil?'#a66336':'#568c44'
    path(c,'M-24 -7 L0 -19 L24 -7 L24 1 L0 13 L-24 1Z',dark,dark,2.6)
    path(c,'M-24 -7 L0 -19 L24 -7 L0 5Z',soil?'#ce8247':'#a8d656',dark,2)
    if(soil){
        path(c,'M-16 -3 L7 -14 M-8 1 L15 -10','', '#8c542e',3)
    }else{
        path(c,'M-5 -6 Q-4 -15 -11 -16 Q-3 -17 0 -11 Q1 -18 7 -20 L2 -6Z','#66a546')
        path(c,'M-14 -6 L-11 -4 M10 -8 L13 -9','', '#d6f688',2)
    }
}
function hoe(c:Pen) {
    path(c,'M-13 16 L9 -14','','#7e552e',8)
    path(c,'M-14 15 L8 -15','','#f6bb58',5)
    path(c,'M-10 -18 L-4 -19 L17 -7 L20 2 L12 6 L8 -5 L-10 -14Z','#bfdad5','#254c43',2)
    path(c,'M-8 -17 L-4 -17 L14 -7','', '#fffdeb',2)
    path(c,'M12 5 L19 1 L20 4 L13 8Z','#fff3d3')
}
function action(c:Pen,w:number,h:number,soil:boolean) {
    round(c,5,6,w-10,h-9,20,soil?'#526b33':'#21634b')
    round(c,5,4,w-10,h-12,20,soil?'#86b649':'#55ae79')
    round(c,5,7,w-10,h-15,19,soil?'#527627':'#247449')
}
function paint(c:Pen,key:string,w:number,h:number) {
    const cx=w/2,cy=h/2
    if (key.includes('@')) {
        const [style,name]=key.split('@')
        c.save()
        paint(c,style,w,h)
        c.restore()
        c.translate(10,10)
        paint(c,'fruit:'+name,44,44)
        return
    }
    if (key.startsWith('can:')) {
        const id=Number(key.slice(4))
        const rgba=canIcon(id>>1,!!(id%2),w*2)
        const image=c.createImageData(w*2,h*2)
        image.data.set(rgba.pixels)
        c.putImageData(image,0,0)
        return
    }
    if (key.startsWith('meter:')) {
        // 纹理宽度不变，只画进度左侧的部分，斜纹间距始终为 10。
        c.beginPath()
        c.rect(0,0,w*Number(key.slice(6))/100,h)
        c.clip()
        round(c,0,0,w,h,4,'#28825c')
        for(let x=-10;x<w;x+=10) path(c,'M'+x+' 8 l5 -8','','#85ca77',4)
        return
    }
    if (key.startsWith('fruit:')) {
        c.translate(cx,cy)
        circle(c,0,0,21,'#fffae0')
        const kind=key.slice(6)
        if(kind==='bean') {
            path(c,'M-8 -11 Q-3 4 11 6 Q8 14 1 12 Q-14 7 -8 -11Z','#f3c13c','#98712a',2)
            path(c,'M-8 -11L-4 -15','','#44723f',3)
        } else if (kind==='radish') {
            path(c,'M-10 -4 Q0 -11 10 -4 Q11 6 0 15 Q-11 6 -10 -4',items[kind].icon!,'#883332',2)
            path(c,'M0 -6 Q-11 -6 -8 -15 Q-2 -15 0 -9 Q5 -18 9 -14 Q7 -5 0 -6','#529e48')
        } else if (items[kind]?.icon) {
            path(c,'M0 12 Q-20 7 -13 -10 Q1 -9 0 4 Q2 -13 15 -14 Q18 6 0 12',items[kind].icon!,'#315f33',2)
        } else {
            circle(c,0,3,12,kind==='berry'?'#bb3e53':'#f39e32')
            circle(c,-4,-2,3,'#fff2a7')
            path(c,'M0 -7 Q-4 -16 10 -15 Q11 -8 0 -7','#448842')
        }
        return
    }
    switch(key) {
        case 'Field':case 'Works':case 'Port':
            panel(c,w,h,23)
            round(c,15,20,5,32,3,key==='Field'?'#54ad75':key==='Works'?'#e49c44':'#359caa')
            return
        case 'Inspector':
            panel(c,w,h,27)
            round(c,31,115,214,8,4,'#ded3a9')
            return
        case 'Wallet':
            panel(c,w,h,29)
            circle(c,46,37,18,'#c37828')
            circle(c,46,35,16,'#f5b53b')
            circle(c,46,35,12,'#ffda59')
            path(c,'M46 26 L53 35 L46 44 L39 35Z','#e39a20')
            round(c,134,23,2,29,1,'#dfd4ae')
            round(c,w-78,17,58,42,17,'#347663')
            return
        case 'Bag':case 'Shop':case 'Save':
            panel(c,w,h,24)
            c.translate(39,cy-2)
            if (key==='Bag') {
                round(c,-8,-18,16,12,5,'#704333')
                round(c,-15,-14,30,30,8,'#a46233')
                round(c,-14,-13,28,24,7,'#f5b456')
                round(c,-11,0,22,12,4,'#a4663d')
                round(c,-10,-1,20,10,4,'#e58b35')
                circle(c,0,1,2,'#fff5c7')
            } else if (key==='Shop') {
                round(c,-14,-6,28,21,3,'#a27143')
                round(c,-11,-3,22,15,2,'#39785b')
                for(let i=0;i<5;i++) round(c,-16+i*6.4,-12,6.5,13,3,i%2?'#f8e7a2':'#e0653c')
                round(c,-16,8,32,6,2,'#e9a55c')
            } else {
                round(c,-13,-16,27,33,5,'#265749')
                round(c,-11,-15,26,29,4,'#398a68')
                round(c,-8,-10,18,10,2,'#fff5cc')
                path(c,'M-5 6 L-1 10 L8 3','','#f4da77',3)
            }
            return
        case 'Primary': case 'Gold': case 'Quiet':
            round(c,5,7,w-10,h-9,20,key==='Gold'?'#99511e':'#225c48')
            round(c,5,4,w-10,h-11,20,key==='Gold'?'#ae4f13':key==='Quiet'?'#566a44':'#1c7159')
            return
        case 'Desk':
            panel(c,w,h,42)
            round(c,55,131,w-110,2,1,'#ebdfbd')
            return
        case 'Row':case 'Pick':case 'Read':case 'Prev':case 'Next':
            round(c,1,3,w-2,h-4,18,key==='Pick'?'#b9cc77':'#e4d8b7')
            round(c,1,1,w-2,h-5,18,key==='Pick'?'#e2f2b6':key==='Read'?'#f3edd6':'#fffdf0')
            if (key==='Row' || key==='Pick') {
                c.translate(w-28,h/2-1)
                path(c,'M-3 -6 L3 0 L-3 6','','#395732',3.5)
            }
            return
        case 'Hint':case 'Notice':
            round(c,3,2,w-6,h-4,25,'rgba(29,70,55,.94)')
            return
        case 'Brand':
            panel(c,w,h,32)
            return
        case 'Progress':
            panel(c,w,h,31)
            round(c,67,cy+11,132,7,4,'#e8dfbd')
            c.translate(39,cy-3);c.scale(.78,.78);tile(c,true)
            return
        case 'WharfBar':case 'Tools':
            panel(c,w,h,36)
            return
        case 'Navigation':
            panel(c,w,h,35)
            return
        case 'Zoom':
            panel(c,w,h,33)
            round(c,22,cy-3,38,2,1,'#e3dbbb')
            return
        case 'Card':
            panel(c,w,h,38)
            return
        case 'Leave':case 'Close':
            action(c,w,h,false)
            return
        case 'Help':
            panel(c,w,h,32)
            c.translate(cx,cy-3)
            path(c,'M-9 -8 C-9 -20 11 -20 10 -7 Q10 -2 4 0 Q-1 2 -1 6','',ink,4.8)
            circle(c,-1,14,2.8,ink)
            return
        case 'Edit':case 'Restore':
            action(c,w,h,key==='Restore')
            c.translate(39,cy-2)
            if(key==='Restore'){c.scale(.77,.77);tile(c,false)}
            else hoe(c)
            return
    }
    c.translate(cx,cy)
    switch(key) {
        case 'Grass':case 'Soil':tile(c,key==='Soil');break
        case 'Home':
            circle(c,0,0,23,'#e7e1bf')
            circle(c,0,0,20,'#fffdf2')
            c.rotate(.55)
            path(c,'M0 -18 L8 0 L0 18 L-8 0 Z','#42765c')
            path(c,'M0 -18 L8 0 L-8 0Z','#ec7747')
            circle(c,0,0,3.5,'#fff9e3')
            break
        case 'Undo':
            path(c,'M-15 -7 L5 -7 C22 -7 22 14 6 14 L-4 14 M-6 -16 L-16 -7 L-6 2','',ink,4.5)
            break
        case 'TurnRight':case 'TurnLeft':
            if(key==='TurnRight')c.scale(-1,1)
            path(c,'M-16 0 A16 14 0 1 1 4 13 M-18 -12 L-17 1 L-5 -3','',ink,3.8)
            break
        case 'Plus':case 'Minus':
            path(c,'M-11 0 L11 0'+(key==='Plus'?' M0 -11 L0 11':''),'',ink,4.2)
            break
    }
}
export function artwork() {
    const sprites = new Map<string,cc.SpriteFrame>()
    const textures: cc.Texture2D[]=[]
    function apply(node:cc.Node, key=node.name) {
        const id=key+'@'+node.width+'x'+node.height
        let frame=sprites.get(id)
        if (!frame) {
            const canvas=document.createElement('canvas')
            canvas.width=node.width*2
            canvas.height=node.height*2
            const c=canvas.getContext('2d')!
            c.scale(2,2)
            paint(c,key,node.width,node.height)
            const texture=new cc.Texture2D()
            texture.initWithElement(canvas)
            textures.push(texture.addRef())
            frame=new cc.SpriteFrame(texture).addRef()
            sprites.set(id,frame)
        }
        node.getComponent(cc.Sprite)!.spriteFrame=frame
    }
    return { apply, dispose() {
        sprites.forEach(sprite=>sprite.decRef())
        textures.forEach(texture=>texture.decRef())
    }}
}
