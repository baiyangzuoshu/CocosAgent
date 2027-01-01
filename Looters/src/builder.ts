import type { Game } from './game'
import { white } from './layout'

export type Layer={
    i:number,parent:number,name:string,key:string,cb:string,x:number,y:number,ax:number,ay:number,
    w:number,h:number,visible:boolean,text:string,size:number,color:number
}
export type Bind={
    id?:string,text?:string|number,run?:()=>void,key?:string,show?:boolean,color?:number,max?:number,
    dx?:number,dy?:number,size?:number,edge?:number,fill?:number,alpha?:number,w?:number,h?:number
}
export type Bindings=Record<string,Bind|false>
export function button(id:string,run:()=>void):Bind{return {id,run}}
export function label(id:string,text:string|number,max?:number,size?:number):Bind{return {id,text,max,size}}

// CCB anchors are measured from the lower left. Keep the group containing a HUD item
// on its own edge when the Creator viewport extends beyond the 960 x 640 design area.
export function drawBuilder(g:Game,screen:string,bindings:Bindings={},prefix=screen,offsetX=0,offsetY=0){
    const {s}=g,layers=g.d.screens[screen]
    const edge=screen==='Map'||screen==='PVP_Map'||screen==='BattleReplay'
    const hidden=new Set<number>()
    for(const layer of layers){
        const {name,key,i,parent,cb,ax,ay}=layer
        const spec=bindings[cb]??bindings[name]??{}
        if(hidden.has(parent)||spec===false||!(spec.show??layer.visible)||(cb&&!spec.run)){
            hidden.add(i)
            continue
        }
        const id=spec.id||prefix+'_'+i
        const title=spec.text??layer.text
        const w=(spec.w??layer.w)*Math.min(1,Math.max(0,spec.fill??1)),h=spec.h??layer.h
        const anchorX=edge?(layer.x<275?0:layer.x>690?1:.5):.5
        const anchorY=edge?(layer.y>380?0:layer.y<260?1:.5):.5
        const x=layer.x+anchorX*(s.w-960)+offsetX+(spec.dx||0)
        const y=640-layer.y+anchorY*(s.h-640)+offsetY+(spec.dy||0)
        if(key){
            if(w<=0||h<=0)continue
            const xx=x+(.5-ax)*w,yy=y+(ay-.5)*h
            s.img(id,spec.key||key,xx,yy,w,h,spec.alpha??255,spec.color??white)
            if(spec.run)s.hit(id,xx,yy,Math.max(42,w),Math.max(42,h),spec.run)
        }else if(title!==''&&title!=='Sample Text'){
            const size=spec.size??layer.size
            const align=ax<.20?0:ax>.8?1:.5
            const color=spec.color??white
            s.text(id,title,x,y+(ay-.5)*size,size,color,spec.edge??(color===white?2:0),spec.max??430,align)
        }
    }
}
