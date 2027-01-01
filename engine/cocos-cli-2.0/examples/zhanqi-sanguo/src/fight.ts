import type {Game} from './main'
import {at,distance,key,remedies,type Battle,type Unit,type Tile,type Order} from './battle'
import {clamp,type Row} from './model'
import {gold,paper,red,green,muted,wrap} from './layout'

const colors=['#48b8ff','#80eb6c','#ff553b']
export class Fight {
    selected?:Unit
    dest?:Tile
    skill?:Row
    menu=''
    menuPage=0
    running=false
    auto=false
    wait=0
    zoom=48
    x=0
    y=0
    preview?:Unit
    last=''
    private checkpoint=''
    private sprites=new Map<Unit,cc.Node>()
    constructor(public g:Game,public b:Battle){
        this.center(b.ready[0]||b.live[0])
    }
    center(cell:Tile){
        this.x=480-(cell.x+.5)*this.zoom
        this.y=248-(cell.y+.5)*this.zoom
        this.clampView()
    }
    clampView(){
        const w=this.b.w*this.zoom,h=this.b.h*this.zoom
        this.x=w<960?(960-w)/2:clamp(this.x,960-w,0)
        this.y=h<540?(540-h)/2:clamp(this.y,490-h,47)
    }
    clear(){this.selected=undefined;this.dest=undefined;this.skill=undefined;this.preview=undefined;this.menu=''}
    redraw(){this.g.render()}
    tap(t:Tile){
        const b=this.b,u=this.selected,v=b.actor(t)
        if(b.side||this.auto||this.running||this.menu||b.question||b.lines.length||b.outcome||b.terrain(t)<1)return
        if(u&&!u.acted){
            const from=this.dest||u
            if(v&&this.skill&&b.inRange(u,from,v,this.skill))return this.perform({u,to:from,target:v,skill:this.skill})
            if(v?.side===2&&!this.skill){
                const point=this.dest?b.inRange(u,from,v)?from:undefined:[...b.moves(u).values()].filter(to=>b.inRange(u,to,v)).sort((a,q)=>distance(u,a)-distance(u,q)||b.boost(u,q)-b.boost(u,a))[0]
                if(point)return this.perform({u,to:point,target:v})
                this.preview=v
                this.last='超出攻击范围'
                return this.redraw()
            }
            if(!v&&b.moves(u).has(key(t))&&!this.skill){
                this.dest=t;this.preview=undefined;this.last='选择攻击目标或待命'
                return this.redraw()
            }
        }
        this.clear()
        if(v){
            this.preview=v
            if(v.side===0&&!v.acted){this.selected=v;this.last='选择蓝色地块移动，或直接点击红色目标'}
            else this.last=v.acted?'已经行动':'查看部队情报'
        }else this.last=''
        this.redraw()
    }
    unitKey(u:Unit,kind:string){
        const {c,p}=this.g
        const h=c.heroes[u.hid],job=c.job[h.jobid],suffix='_'+[1,2,3][u.side]+'_'+kind
        return 'units/'+([h.job_img>1?h.job_img:null,job?.imgid,1].find(id=>id&&p.get('units/'+id+suffix))||1)+suffix
    }
    private async effect(skill:Row,target:Tile,speed:number){
        const {g,zoom}=this,p=g.p
        const clip=g.c.effects[Number(String(skill.animation).split('&')[1])]
        if(!clip)return
        const layer=p.group('Effect',this.x+(target.x+.5)*zoom,this.y+(target.y+.5)*zoom,0,0)
        const tracks=clip.layers as {cues:[number,string?,number?,number?,number?,number?][]}[]
        const ids=new Set(tracks.flatMap(t=>t.cues.map(c=>c[1])).filter(id=>!!id))
        await Promise.all([...ids].map(id=>p.load('effects/'+id)))
        if(!cc.isValid(layer,true))return
        const nodes=tracks.map((_,i)=>p.group('Layer'+i,0,0,1,1,layer))
        const start=performance.now(),duration=Math.max(230,Math.min(750,clip.ticks*14))/speed
        await new Promise<void>(done=>{
            const step=()=>{
                if(!cc.isValid(layer,true))return done()
                const tick=(performance.now()-start)/duration*clip.ticks
                if(tick>=clip.ticks){layer.destroy();done();return}
                tracks.forEach(({cues},i)=>{
                    const n=nodes[i],cue=cues.filter(c=>c[0]<=tick).at(-1)
                    n.active=!!cue?.[1]
                    if(!cue?.[1])return
                    const [,k,x=0,y=0,w=1,h=1]=cue
                    n.setContentSize(Math.abs(w),Math.abs(h))
                    n.setPosition(x*zoom/48,y*zoom/48)
                    n.setScale(Math.sign(w)*zoom/48,Math.sign(h)*zoom/48)
                    p.frame(n,'effects/'+k)
                })
                requestAnimationFrame(step)
            }
            step()
        })
    }
    perform(order:Order){
        const {b,g}=this,{u,to,target,skill}=order
        if(this.running||g.route!=='combat'||b.outcome)return
        clearTimeout(this.wait)
        this.running=true
        this.clear()
        if(this.auto||b.side||this.x+to.x*this.zoom<50||this.x+to.x*this.zoom>883||this.y+to.y*this.zoom<46||this.y+to.y*this.zoom>442)this.center(to)
        this.redraw()
        const sprite=this.sprites.get(u)
        const speed=g.s.speed*(this.auto?1.65:1)
        const route=b.path(u,to)
        const pause=(n:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,n))
        const active=()=>g.route==='combat'&&g.battle===this
        void (async()=>{
            if(sprite&&route.length){
                const duration=Math.min(.48,route.length*.092)/speed
                const view=sprite.getChildByName('Troop')!
                const x=sprite.x,y=sprite.y
                const walk=cc.tween(sprite)
                route.forEach((cell,i)=>{
                    const prev=route[i-1]||u
                    walk.call(()=>{
                        view.scaleX=cell.x<prev.x?-1:1
                        g.p.frame(view,this.unitKey(u,'mov'),(cell.y>prev.y?0:cell.y<prev.y?2:4)+i%2)
                    }).to(duration/route.length,{x:x+(cell.x-u.x)*this.zoom,y:y-(cell.y-u.y)*this.zoom})
                })
                walk.start()
                await pause(duration*1000)
            }
            if(!active())return
            if(target){
                const sound='effects/sound'+skill?.mp3
                g.play(skill?(g.p.get(sound)?sound:skill.object?'skill_26':'skill_1'):'Se16')
                if(sprite&&cc.isValid(sprite)){
                    const view=sprite.getChildByName('Troop')!
                    const start=target.y>to.y?0:target.y<to.y?4:8
                    const frame=(i:number)=>g.p.frame(view,this.unitKey(u,'atk'),start+i)
                    frame(0)
                    view.scaleX=(target.x<to.x?-1:1)*1.3
                    view.scaleY=1.3
                    const x=sprite.x,y=sprite.y
                    const dx=Math.sign(target.x-to.x)*17,dy=-Math.sign(target.y-to.y)*17
                    cc.tween(sprite).to(.06/speed,{x:x+dx*.5,y:y+dy*.5}).call(()=>frame(1))
                        .to(.07/speed,{x:x+dx,y:y+dy}).call(()=>frame(2))
                        .to(.09/speed,{x,y}).call(()=>frame(3)).start()
                }
                await pause(115/speed)
                if(skill&&active())await this.effect(skill,target,speed)
            }
            if(!active())return
            const changes=b.act(order)
            this.last=b.recent
            for(const change of changes){
                const v=change.u,n=change.amount
                const t=g.p.text((n>0?'+':'')+n,this.x+(v.x+.5)*this.zoom,this.y+v.y*this.zoom-5,24,n<0?'#ff8061':green)
                cc.tween(t).to(.39/speed,{y:t.y+35,scale:1.13}).start()
            }
            await pause((changes.length?455:95)/speed)
            if(!active())return
            this.running=false
            if(this.auto)b.lines=[]
            this.redraw()
        })()
    }
    schedule(){
        const {b,g}=this
        clearTimeout(this.wait)
        if(!this.running&&!b.question&&!b.outcome&&g.s.pending){
            const tag=[b.steps,b.round,b.side,b.lines.length,b.events.size].join('/')
            if(tag!==this.checkpoint||g.c.unsaved){
                g.s.pending.position=b.snapshot()
                g.c.persist()
                this.checkpoint=tag
            }
        }
        if(this.running||this.menu||b.lines.length||b.question)return
        if(b.outcome)return g.finish()
        if(!this.auto&&b.side===0)return
        this.wait=window.setTimeout(()=>{
            if(g.route!=='combat'||g.battle!==this||this.menu||this.running)return
            const u=b.ready[0]
            if(!u){b.endSide();this.redraw();return}
            this.perform(b.order(u))
        },(this.auto?190:410)/g.s.speed)
    }
    draw(){
        const {g,b}=this,{p,c,s}=g
        const z=this.zoom,X=(x:number)=>(x+.5)*z,Y=(y:number)=>(y+.5)*z
        this.sprites.clear()
        const layer=p.group('Terrain',this.x+b.w*z/2,this.y+b.h*z/2,b.w*z,b.h*z)
        p.image(p.packs.fields[b.war.map]+'/'+b.war.map,b.w*z/2,b.h*z/2,b.w*z,b.h*z,layer,'Land')
        for(const t of b.terrainChanges.values()){
            if(t.land===26)p.image('effects/fire'+((b.round+t.x+t.y)%4),X(t.x),Y(t.y),z,z,layer)
            else p.box(X(t.x),Y(t.y),z-1,z-1,'#8d552942','#e4bf7e',1,layer)
        }
        const dest=b.objective.match(/(\d+)[，,、]\s*(\d+)/)
        if(dest){
            const x=X(+dest[1]),y=Y(+dest[2])
            p.box(x,y,z,z,'#ffd13655','#ffed95',4,layer,'Destination')
            p.text('目标',x,y-z*.6,15,gold,55,layer)
        }
        for(const unit of b.live){
            const t=b.reinforcementTarget(unit)
            if(!t)continue
            p.box(X(t.x),Y(t.y),z,z,'#5acf9a77','#98ffe0',4,layer)
            p.text(b.name(unit)+'接应',X(t.x),Y(t.y)-z*.65,14,green,108,layer)
        }
        const u=this.selected,from=this.dest||u
        if(s.grid||u){
            for(let i=1;i<b.w;i++)p.box(i*z,b.h*z/2,1,b.h*z,'#33221655','',0,layer)
            for(let i=1;i<b.h;i++)p.box(b.w*z/2,i*z,b.w*z,1,'#33221655','',0,layer)
        }
        if(u&&from){
            const tiles=b.moves(u)
            const mark=(t:Tile,color:string,edge:string)=>p.box(X(t.x),Y(t.y),z-2,z-2,color,edge,4,layer)
            if(!this.skill)for(const t of tiles.values())mark(t,'#007cdd70','#a4e7ff')
            for(const v of b.active){
                if((this.dest||this.skill)?b.inRange(u,from,v,this.skill):[...tiles.values()].some(t=>b.inRange(u,t,v))){
                    mark(v,this.skill?.object?'#74da7580':'#d21c2488',this.skill?.object?green:'#ffb297')
                }
            }
            mark(from,'#ffca434a','#fff485')
        }
        for(const unit of b.active.sort((a,v)=>a.y-v.y)){
            const t=unit===u&&from?from:unit
            const n=p.group('Unit'+unit.hid,X(t.x),Y(t.y),z,z,layer)
            this.sprites.set(unit,n)
            const color=colors[unit.side]
            p.box(z/2,z*.82,z*.81,z*.27,'#13170977',color,z*.13,n)
            const idx=unit.dir===0?2:unit.dir===2?0:4
            const view=p.image(this.unitKey(unit,'mov'),z/2,z*.41,z*1.13,z*1.13,n,'Troop',idx)
            if(unit.dir===3)view.scaleX=-1
            if(unit.acted)view.color=cc.color(151,151,151)
            if(unit===this.preview||unit===u){
                p.image('Public_icon_select',z/2,z/2,z*1.18,z*1.18,n)
                p.text(b.name(unit),z/2,-17,14,gold,86,n)
            }
            p.bar(z/2,z*.97,z*.96,6,unit.hp/unit.maxHp,color,n)
            if(unit.buff||unit.guard)p.text('↑',z-3,6,19,green,19,n)
        }
        let ox=this.x,oy=this.y
        p.touch(layer,(dx,dy)=>{
            if(this.running)return
            this.x+=dx;this.y+=dy;this.clampView()
            layer.x+=this.x-ox;layer.y+=oy-this.y;ox=this.x;oy=this.y
        },q=>this.tap({x:Math.floor((q.x-this.x)/z),y:Math.floor((q.y-this.y)/z)}),()=>{})
        p.box(480,23,960,46,'#1f120eeb','#835532')
        p.image('weather'+b.weather,30,23,42,39)
        p.text(c.title(b.war),129,22,18,gold,151)
        p.text('第 '+b.round+' / '+b.maxRound+' 回合',281,22,17,paper,138)
        p.text(['我军','友军','敌军'][b.side]+'行动',403,22,17,colors[b.side],86)
        p.text('敌 '+b.enemies.length,487,22,17,paper,68)
        p.button('Goal','目标',567,23,76,()=>{if(!this.running){this.menu='goal';this.redraw()}},3,34)
        p.button('Zoom',z===48?'全景':'近看',652,23,74,()=>{if(!this.running){
            const old={x:(480-this.x)/z-.5,y:(270-this.y)/z-.5}
            this.zoom=z===48?Math.min(42,960/b.w,444/b.h):48
            this.center(old);this.redraw()
        }},3,34)
        p.button('Fast','×'+s.speed,729,23,62,()=>{s.speed=s.speed===3?1:s.speed+1;c.persist();if(!this.running)this.redraw()},3,34)
        p.button('Auto',this.auto?'手动':'自动',809,23,80,()=>{this.auto=!this.auto;this.clear();if(!this.running)this.redraw()},this.auto?1:3,34)
        p.button('Exit','撤退',908,23,78,()=>{if(!this.running){this.menu='retreat';this.redraw()}},2,34)
        const who=this.preview||u||b.ready[0]||b.live[0]
        p.box(480,514,960,52,'#1a110fe8','#745637')
        if(who){
            const tile=who===u&&from?from:who
            p.box(134,484,260,105,'#251817ef','#c2975d',5)
            p.head(c.heroes[who.hid].face_id,53,480,78,p.layer,c.heroes[who.hid].quality)
            p.text(b.name(who)+'  Lv.'+who.lv,176,448,16,gold,152)
            p.bar(177,470,145,14,who.hp/who.maxHp,'#bf4526')
            p.bar(177,490,145,14,who.mp/who.maxMp,'#348bbb')
            p.text(who.hp+' / '+who.maxHp,177,469,13)
            p.text(who.mp+' / '+who.maxMp,177,489,13)
            p.text((c.job[who.job]?.name||'士兵')+'   '+(c.data.map_terrain[b.terrain(tile)-1]?.name||'')+' '+b.boost(who,tile)+'%',175,516,15,paper,156)
        }
        const active=!this.running&&!this.auto&&!b.side
        if(u&&active){
            p.button('Supply','道具',332,513,111,()=>{this.menu='items';this.menuPage=0;this.redraw()},3,40)
            p.button('Skill',this.skill?.name||'策略',470,513,112,()=>{this.menu='skills';this.menuPage=0;this.redraw()},3,40)
            p.button('Wait','待命',608,513,112,()=>this.perform({u,to:this.dest||u}),1,40)
            p.button('Cancel','取消',740,513,112,()=>{this.clear();this.last='';this.redraw()},3,40)
        }else p.text(this.last||(active?'点击蓝方武将行动，拖动地图查看战场':'部队行动中'),510,513,17,paper,464)
        if(active)p.button('End','结束回合',875,513,132,()=>{this.clear();b.endSide();this.redraw()},1,40)
        if(b.lines.length&&!this.running)this.dialog()
        else if(b.question&&!this.running)this.choice()
        else if(this.menu)this.popup()
        this.schedule()
    }

    dialog(){
        const {g,b}=this,{p}=g
        const line=b.lines[0]
        const mask=p.box(480,270,960,540,'rgba(20,10,5,.24)','',0,p.layer,'Story')
        mask.on('touchstart',()=>{})
        mask.on('touchend',()=>{b.lines.shift();this.redraw()})
        p.box(480,445,936,164,'#1b100ff5','#dbb574',9)
        p.image('UI_Public_frame01',480,368,762,4)
        if(line.face&&p.get('portraits/'+line.face))p.image('portraits/'+line.face,151,361,264,330)
        p.image('Public_title_bg_01',405,389,264,39)
        p.text(line.name,404,388,22,gold)
        wrap(line.text,29).slice(0,3).forEach((v,i)=>p.text(v,601,427+i*28,20,paper,605))
        p.text('点击继续  ▾',865,506,14,muted)
        p.button('Skip','跳过剧情',864,85,140,()=>{b.lines=[];this.redraw()},3,40)
    }
    choice(){
        const {g,b}=this,p=g.p,q=b.question!
        const mask=p.box(480,270,960,540,'rgba(13,8,5,.55)')
        mask.on('touchstart',()=>{})
        p.panel(480,270,570,350)
        p.text('请主公决断',480,139,24,gold)
        q.options.forEach((label,i)=>p.button('Choice'+(i+1),label,480,286+(i-(q.options.length-1)/2)*61,490,()=>{
            q.answer(i+1)
            this.clear()
            this.redraw()
        },3,50))
    }
    popup(){
        const {g,b}=this,{p}=g
        const mask=p.box(480,270,960,540,'rgba(13,8,5,.46)')
        mask.on('touchstart',()=>{})
        p.panel(480,270,558,330)
        p.text(this.menu==='retreat'?'撤退确认':this.menu==='skills'?'选择策略':this.menu==='items'?'使用道具':'作战目标',480,146,25,gold)
        const close=()=>{this.menu='';this.redraw()}
        if(this.menu==='retreat'){
            p.text('撤退后本次战斗结束，出征消耗的粮草不返还。',480,237,18,paper,492)
            p.button('ConfirmRetreat','撤退',598,360,150,()=>{b.outcome='lose';b.reason='主动撤退';g.finish()},2)
            p.button('Stay','继续作战',368,360,150,close)
        }else if(this.menu==='items'){
            const u=this.selected!,items=remedies.filter(i=>g.s.inventory[i]>0)
            if(!items.length)p.text('暂无可用道具，可在主城商店补充。',480,264,18,paper,486)
            items.slice(this.menuPage*3,this.menuPage*3+3).forEach((id,i)=>{
                const r=g.c.items[id],dose=b.remedy(u,id),y=210+i*74
                p.image('items/'+r.image_id,263,y,55,55)
                p.text(r.name+' ×'+g.s.inventory[id],444,y-13,18,gold,285)
                p.text(dose?(dose.cleanse?'解除中毒':dose.hp?'恢复生命 '+dose.hp:'恢复策略 '+dose.mp):'当前无需使用',444,y+12,15,paper,292)
                p.button('Use'+id,'使用',676,y,104,()=>{
                    if(!dose)return g.toast('当前无需使用')
                    this.perform({u,to:this.dest||u,item:id})
                },dose?1:3,39)
            })
            if(items.length>3)p.button('More','换页',480,406,111,()=>{this.menuPage=(this.menuPage+1)%Math.ceil(items.length/3);this.redraw()},3,33)
        }else if(this.menu==='skills'){
            const u=this.selected!
            const list=g.c.learn(u.hid,u.lv)
            if(!list.length)p.text('尚未习得策略，可在武将界面查看解锁等级。',480,247,18,paper,488)
            list.slice(this.menuPage*3,this.menuPage*3+3).forEach(({skill:r},i)=>{
                const y=210+i*74
                p.image('skills/'+r.imgid,263,y,55,55)
                p.text(r.name+'　消耗 '+r.mp_consume+' 策略',444,y-13,18,gold,285)
                p.text(r.info,444,y+12,15,paper,292)
                p.button('Skill'+r.skid,'使用',676,y,104,()=>{
                    if(r.mp_consume>u.mp)return g.toast('策略值不足')
                    this.skill=r;close()
                },u.mp>=r.mp_consume?1:3,39)
            })
            if(list.length>3)p.button('More','换页',480,406,111,()=>{this.menuPage=(this.menuPage+1)%Math.ceil(list.length/3);this.redraw()},3,33)
        }else{
            p.text('胜利　'+b.objective.replace(/\n/g,' '),480,203,18,green,502)
            p.text('失败　'+b.loss.replace(/\n/g,' '),480,240,18,red,502)
            g.c.conditions(b.war).slice(0,4).forEach((r,i)=>p.text('★  '+r.describe,480,282+i*27,16,gold,490))
            const hero=b.live.find(v=>b.reinforcementTarget(v))
            if(hero){
                const t=b.reinforcementTarget(hero)!
                p.text(b.name(hero)+'到达（'+t.x+'，'+t.y+'）附近，接应援军',480,397,16,green,460)
            }
        }
        g.close(close,724,140)
    }
}
