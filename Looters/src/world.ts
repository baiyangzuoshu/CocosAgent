import { Camera, Screen, yellow, green, red, white } from './layout'
import { clock, clamp, center, def, duration } from './model'
import type { Point, Data, Structure, Village } from './model'
import type { Battle, Fort, Soldier } from './battle'
export type Placement={t:number,x:number,y:number,existing?:Structure}
type DrawObject={depth:number,render:()=>void}
export class World {
    cam:Camera
    walls=new Set<number>()
    targets:{id:number,p:Point,w:number,h:number}[]=[]
    constructor(public s:Screen,public d:Data){this.cam=new Camera(s)}
    home(v:Village){
        const hall=v.built(100)[0]
        this.cam.focus(hall.x+2,hall.y+2,v.p.buildings.filter(b=>b.t<600).length<=7?1.09:.80)
    }
    seek(a:Battle){
        const forts=a.forts.filter(f=>a.scoring(f))
        const x=forts.map(f=>(f.x-f.y)*32),y=forts.map(f=>(f.x+f.y-44)*16+74)
        const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
        this.cam.x=(r+l)/2;this.cam.y=(t+b)/2+12
        this.cam.z=Math.min(1.1,(this.s.w-132)/(r-l+290),(this.s.h-132)/(b-t+280))
        this.cam.constrain()
    }
    pick(p:Point){
        for(let i=this.targets.length-1;i>=0;i--){
            const a=this.targets[i]
            if(Math.abs(a.p.x-p.x)<=a.w*.46&&Math.abs(a.p.y-p.y)<=a.h*.47)return a.id
        }
        return 0
    }
    private anim(id:string,key:string,x:number,y:number,k:number,time:number,flip=false,frame?:number){
        const frames=this.d.anims[key]
        if(!frames?.length)return
        const index=frame===undefined?Math.floor(time*(frames[0][0].startsWith('sc_')?24:12))%frames.length:
            clamp(frame,0,frames.length-1)
        const [name,ox,oy]=frames[index]
        const size=this.s.frames.get(name)!.getRect()
        this.s.img(id,name,x+(flip?-ox:ox)*k,y-oy*k,size.width*k,size.height*k,255,white,flip)
    }
    person(id:string,at:Point,anim:string,clockTime:number,action:string,dir:number,flip:boolean,k:number,unit=0,hp=1,hostile=false,frame?:number){
        const {s,cam}=this, z=cam.z, {x,y}=cam.xy(at)
        if(x<-80||x>s.w+80||y<-80||y>s.h+80)return
        const m=k*z
        if(unit<7)s.img(id+'Shadow','local6',x,y,34*m,15*m,96,0x392707)
        const suffix=['lefttop','left','leftbottom'][dir]
        const name=anim+'_'+action+'_'+suffix
        const fall=anim+'_stand_'+suffix
        const key=this.d.anims[name]?name:this.d.anims[fall]?fall:anim+'_run_'+suffix
        if(this.d.anims[key])this.anim(id,key,x,y-(unit===6?21*m:0),m,clockTime,unit>=7?!flip:flip,frame)
        else s.img(id,'soldiers_Icon'+unit,x,y-21*m,46*m,46*m)
        if(hp<1||hostile)s.bar(id+'HP',x,y-47*m,38*m,7,hp,hostile?red:green)
    }
    private tower(id:string,f:Fort|undefined,t:number,l:number,x:number,y:number,z:number,tick=0){
        if(t===300&&l<8){
            const dir=f?.angle||2
            this.anim(id,'build_basic_turret_lvl'+Math.min(7,l)+'_base_left'+Math.abs(dir),x,y-12*z,z*1.72,0,dir<0)
        }
        if(t===304&&l<7){
            const prefix='build_mortar_lvl'+Math.min(4,l)+'_',cast=f?.cast
            let key='idle_'+(f?.facing||1),frame=0
            if(cast){
                const elapsed=tick-1-cast.start
                if(elapsed<cast.turn){
                    key='steer'
                    frame=4*(cast.from-1)+Math.sign(cast.to-cast.from)*Math.floor(elapsed/2)
                }else{
                    key='attack_'+['left','middle','right'][cast.to-1]
                    frame=Math.floor((elapsed-cast.turn)/2)
                }
            }
            this.anim(id,prefix+key,x,y-28*z,z*1.64,0,false,frame)
        }
    }
    private dimensions(b:Structure,f?:Fort){
        const d=def(this.d,b)
        const t=b.t
        let img=d.img
        if(t===400){
            const left=this.walls.has(b.x*44+b.y+1)?1:0,right=this.walls.has((b.x+1)*44+b.y)?2:0
            img=d.img.slice(0,-1)+(left+right)
        }
        if(f&&(t===300&&b.l>=8||t===304&&b.l===7)){
            const angle=f.angle>0?9-f.angle:8-f.angle
            if(angle%12)img+='_dir'+(angle%12)
        }
        if(b.locked)img='build_feixu2_3x3'
        const r=this.s.frames.get(img)!.getRect()
        const scale=t===400?0.5:Math.min(d.n*64*(t>=600?.46:t===1?.50:t===300&&b.l<=7?.58:.92)/r.width,
            d.n*64*(t===1?.49:t>=600?.53:.97)/r.height)
        return {img,w:r.width*scale,h:r.height*scale}
    }
    render(v:Village,a:Battle|undefined,selected:number,plan:Placement|undefined,time:number){
        const {s,cam,d}=this
        cam.constrain()
        this.targets=[]
        const z=cam.z
        for(let i=0;i<4;i++){
            const w=i===3?256:1024
            s.img('Ground'+i,'map'+i,s.w/2+(-1664+i*1024+w/2-cam.x)*z,s.h/2-cam.y*z,w*z+.7,2048*z)
        }
        const items:DrawObject[]=[],floats:(()=>void)[]=[]
        const list=a?a.forts.map(f=>f.b):v.p.buildings
        this.walls.clear()
        for(const b of list)if(b.t===400&&(!a||a.forts[b.id-1].hp>0))this.walls.add(b.x*44+b.y)
        const now=clock()
        for(const b of list){
            if(plan?.existing===b)continue
            const f=a?.forts[b.id-1],info=def(d,b),n=info.n,id='B'+b.id,t=b.t
            if(f?.hidden||f&&f.hp<=0&&info.trigger)continue
            const mid=center(b,n),p=cam.xy(mid),{x,y}=p
            if(x<-190*z||x>s.w+190*z||y<-160*z||y>s.h+310*z)continue
            if(f&&f.hp<=0){
                if(n>1)s.img(id+'Ruin','build_destroy_'+n+'_'+n,x,y,n*64*z,n*32*z)
                continue
            }
            const chosen=!a&&!plan&&b.id===selected
            if(chosen&&info.radius>0)s.img('Range','build_attackarea_01',x,y,info.radius*90*z,info.radius*45*z,160)
            if(t<600&&t!==400&&!info.trigger){
                const key='build_'+n+'_'+n
                s.img(id+'Base',key,x,y,n*64*z,n*32*z,230)
                if(chosen||a&&!a.applied)s.img(id+'Grid',key+(a?'_no':'_yes'),x,y,n*64*z,n*32*z,chosen?135:48)
            }
            const {img,w,h}=this.dimensions(b,f)
            const wall=t===400
            const ht=h*z,wd=w*z
            const bottom=y+(t>=600?10:wall?8:n*12)*z
            const yy=bottom-ht/2-(chosen?5:0)
            const top=yy-ht/2
            items.push({depth:mid.x+mid.y+(chosen?100:0),render:()=>{
                if(t<600&&!wall)s.img(id+'Shadow','local6',x,y+5*z,wd*.94,wd*.41,117,0x432f0d)
                if(b.job==='build'&&n>=2){
                    s.img(id,'build_dajian_'+n+'_'+n,x,y-10*z,61*n*z,37*n*z)
                }else{
                    let dx=x
                    if(wall){
                        if(img.endsWith('01'))dx-=12*z
                        if(img.endsWith('02'))dx+=12*z
                    }
                    s.img(id,img,dx,yy,wd,ht,255,chosen?0xdfffab:white)
                    this.tower(id+'Gun',f,t,b.l,x,y,z,a?.tick)
                    if((t===203||t===201)&&b.l===11&&!a){
                        const vkey=t===201?'food':'gold'
                        const step=Math.round(5*v.p[vkey]/v.cap(vkey))
                        if(step>0)s.img(id,img+'_fill'+step,dx,yy,wd,ht,255,chosen?0xdfffab:white)
                    }else if(t===203&&!a&&v.p.gold>0)s.fit(id+'Coins','build_gold_'+clamp(Math.ceil(v.p.gold/v.cap('gold')*5),1,5),x,y-21*z,wd*.72,ht*.6)
                }
                if(b.job&&n>1){
                    s.img(id+'Fence','build_weidang_'+n+'_'+n,x,y,63*n*z,32*n*z)
                    this.anim(id+'Worker','character_worker_lv1_busy_1',x+35*z,y+32*z,z,time)
                }
                if(!a)this.targets.push({id:b.id,p:{x,y:yy},w:Math.max(wd,48*z),h:Math.max(ht,42*z)})
            }})
            if(chosen)floats.push(()=>{
                s.text('BuildingName',info.name+(t<600?'  '+b.l+'级':''),x,top-25,22,white,3)
                for(const sign of [-1,1])s.img('Arrow'+sign,'ui_map_btn_jiantou'+(sign>0?1:2),x+sign*(n*29+7+4*Math.sin(time*5))*z,y,38*z,27*z)
            })
            if(f){
                if(f.hp<info.hp)floats.push(()=>s.bar(id+'Hp',x,top-9,Math.max(44,wd*.71),10,f.hp/info.hp,red))
            }else if(!plan&&!chosen){
                if(b.job||b.queue.length||(t===3&&v.p.research)){
                    const left=(b.job?b.finish:b.queue.length?b.trained:v.p.research!.finish)-now
                    const total=b.job?(b.job==='build'?info:v.next(b)).seconds:b.queue.length?v.unit(b.queue[0]).seconds:v.unit(v.p.research!.t).research
                    floats.push(()=>{
                        s.bar(id+'Job',x,y-62*z,108,13,1-left/total)
                        s.text(id+'Time',duration(left),x,y-62*z-20,18)
                    })
                }else if(info.rate&&v.stored(b)>=1){
                    const cash=Math.floor(v.stored(b))
                    const posY=top-24+4*Math.sin(time*3)
                    floats.push(()=>{
                        s.img(id+'Collect','ui_map_qipao'+(t===202?'G':'P')+(cash>=info.cap?'man':''),x,posY,52,52)
                        this.targets.push({id:-b.id,p:{x,y:posY},w:74,h:76})
                    })
                }
            }
            if(!a&&b.t===1&&!b.job){
                let index=0
                for(const [k,num] of Object.entries(v.p.army)){
                    if(+k>10)continue
                    for(let q=0;q<num&&index<14;q++){
                        const phase=index*2.4+Math.sin(time*.4+index)*.36
                        const at={x:mid.x+2.1*Math.cos(phase),y:mid.y+2.1*Math.sin(phase)}
                        const name=id+'Camp'+index++
                        items.push({depth:at.x+at.y+.1,render:()=>this.person(name,at,v.unit(+k).anim,time+q,'stand',2,at.y>mid.y,.84,+k)})
                    }
                }
            }
        }
        if(a){
            for(const u of a.troops){
                items.push({depth:u.x+u.y+.3,render:()=>this.drawUnit(a,u)})
            }
            for(const [i,e] of a.fields.entries()){
                const p=cam.xy(e.p)
                s.img('Spell'+i,'build_attackarea_02',p.x,p.y,e.u.radius*90*z,e.u.radius*45*z,220,[yellow,green,0xff5ddd,0x73fbfc][e.u.t-11])
            }
        }else{
            const h=v.built(100)[0]
            for(let i=0;i<3;i++){
                const q=time*.32+i*2.09,at={x:h.x+2+3.36*Math.cos(q),y:h.y+2+3.36*Math.sin(q)}
                items.push({depth:at.x+at.y,render:()=>this.person('Villager'+i,at,i?'character_woman_lv1':'character_worker_lv1',time+i,'run',Math.cos(q)-Math.sin(q)>0?2:0,-Math.sin(q)-Math.cos(q)>0,1)})
            }
        }
        items.sort((a,b)=>a.depth-b.depth).forEach(i=>i.render())
        floats.forEach(f=>f())
        if(plan){
            const n=d.defs[plan.t*100+1].n,p=cam.xy(center(plan,n)),ok=v.canPlace(plan.t,plan.x,plan.y,plan.existing?.id)
            const temp=plan.existing?{...plan.existing,x:plan.x,y:plan.y}:{...v.p.buildings[0],...plan,l:1,locked:false}
            const r=this.dimensions(temp)
            s.img('Plot','build_'+n+'_'+n+(ok?'_yes':'_no'),p.x,p.y,n*64*z,n*32*z)
            s.img('Preview',r.img,p.x,p.y+(n*12-r.h/2)*z,r.w*z,r.h*z,199)
            this.tower('PreviewGun',undefined,plan.t,temp.l,p.x,p.y,z)
        }
        if(a)a.effects.forEach((e,i)=>{
            const f=e.speed?clamp((a.tick-e.start-1)*e.speed/20,0,1):(a.tick-e.start)/(e.end-e.start)
            const p=cam.xy({x:e.x+(e.tx-e.x)*f,y:e.y+(e.ty-e.y)*f})
            if(e.kind==='missile'){
                // Missle.cpp projects the height of the tower and the quadratic arc onto screen Y.
                const height=60*(1-f)+(e.arc?300*f*(1-f):0)
                s.fit('FX'+i,'tower_effect_cannon_adv1_bomb_01',p.x,p.y-2*z*height,23*z,23*z)
                return
            }
            const effectKey=e.kind==='ruin'?'destroy':e.kind
            if(d.anims[effectKey]){
                const frames=d.anims[effectKey],frame=frames[Math.min(frames.length-1,Math.floor(f*frames.length))][0]
                const size=(e.kind==='ruin'?e.size*65:e.kind==='blast'?148:e.kind==='die'?51:83)*z
                s.fit('FX'+i,frame,p.x,p.y-38*z,size,size)
            }else if(e.kind==='ruin'||e.kind==='hit')s.img('FX'+i,'ui_info_icon_a',p.x,p.y-31*z,z*(e.kind==='hit'?36:e.size*56)*(f+.6),0,Math.floor((1-f)*255))
            else s.img('FX'+i,'local6',p.x,p.y-z*(28+Math.sin(Math.PI*f)*45*e.size),14*z*e.size,14*z*e.size,255,e.kind==='ball'?0x33241c:e.kind==='heal'?green:yellow)
        })
    }
    private drawUnit(a:Battle,u:Soldier){
        const frame=u.swing?Math.floor((a.tick-1-u.swing.start)*u.d.attackFrames/u.d.windup):undefined
        this.person('U'+u.id,u,u.d.anim,a.tick/20+u.id*.1,u.walking?'run':u.swing||u.attack>a.tick?'attack1':'stand',
            u.dir,u.flip,1.08,u.d.t,u.hp/u.d.hp,u.guard,frame)
    }
}
