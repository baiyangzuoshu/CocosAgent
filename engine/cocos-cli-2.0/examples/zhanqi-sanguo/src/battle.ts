import { Campaign,clamp,ids,type Command,type Row,type War } from './model'
export type Tile={x:number,y:number}
export type Unit=Tile & ReturnType<Campaign['stats']> & {
    hid:number,side:number,lv:number,job:number,hp:number,mp:number,ai:number,dir:number,idx:number,
    hidden:boolean,acted:boolean,kills:number,buff:number,guard:number,poison:number,goal?:Tile
}
export type Order={u:Unit,to:Tile,target?:Unit,skill?:Row,item?:number}
export const remedies=[2000,2001,2002,2020,2009,2003,2004,2021,2022,2005,2008]
export type Line={name:string,face:number,text:string}
export type BattleSave=ReturnType<Battle['snapshot']>
export const at=(a:Tile,b:Tile)=>a.x===b.x&&a.y===b.y
export const distance=(a:Tile,b:Tile)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
export const key=(t:Tile)=>t.x+','+t.y
const cmp=(lhs:number,op:number,rhs:number)=>op===0?lhs>=rhs:op===1?lhs<rhs:lhs===rhs
const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
const faction=(u:Unit,n:number)=>n===6||n===-1||n===u.side||(n===4&&u.side<2)||(n===5&&u.side===2)
export function placement(w:War){
    return w.script[0].flat().filter(([op])=>op===75).map(([,args])=>args).sort((a,b)=>a.out_index-b.out_index)
}
export class Battle {
    board:number[][]
    w:number
    h:number
    round=1
    side=0
    maxRound:number
    units:Unit[]=[]
    lines:Line[]=[]
    vars:Record<number,number>={}
    flags:Set<number>
    join:number[]=[]
    objective='消灭所有敌人'
    loss='我军全部撤退'
    outcome:''|'win'|'lose'=''
    reason=''
    weather=1
    recent=''
    steps=0
    usedItems=0
    maxKills=0
    roundKills=0
    events=new Set<number>()
    terrainChanges=new Map<string,Tile & {land:number}>()
    casualties:{killer:number,hid:number,round:number}[]=[]
    visited=new Map<string,number>()
    question?:{options:string[],answer:(choice:number)=>void}
    currentActor?:Unit
    get active(){return this.units.filter(u=>!u.hidden&&u.hp>0)}
    get live(){return this.active.filter(u=>u.side===0)}
    get enemies(){return this.active.filter(u=>u.side===2)}
    get ready(){
        const list=this.active.filter(u=>u.side===this.side&&!u.acted)
        // Automatic play moves the frontline first so healers can follow it through a choke point.
        return this.side===0?list.sort((a,b)=>Number(a.job===16)-Number(b.job===16)):list
    }
    actor(t:Tile){return this.active.find(v=>at(v,t))}
    name(u:Unit){return this.c.heroes[u.hid].name.replace(/\d+$/,'')}
    terrain(t:Tile){return (this.terrainChanges.get(key(t))?.land??this.board[t.y]?.[t.x]??-2)+1}
    boost(u:Unit,t:Tile=u){return this.c.grounds[u.job]?.[this.terrain(t)]||100}
    constructor(public c:Campaign,public war:War,public team:number[]){
        this.board=c.data.maps[war.map]
        this.w=this.board[0].length
        this.h=this.board.length
        this.maxRound=war.round||30
        this.flags=new Set(c.save.flags)
        const actors=war.script[0].flat().filter(([op])=>op===71).flatMap(([,r])=>r)
        const presets=war.script[0].flat().filter(([op,r])=>op===114&&r.function_id===401).flatMap(([,r])=>String(r.msgData).split('\n').map(t=>ids(t)[0]))
        actors.filter(r=>r.actor_id< -1).forEach((r,i)=>{
            if(presets[i])this.vars[-r.actor_id-2]=presets[i]-1
        })
        for(const section of war.script[0])this.execute(section,true)
        for(const side of [0,2]){
            if(!this.units.some(u=>u.side===side)){
                const op=side?71:75
                const batch=war.script[0].flat().filter(([i])=>i===op)
                if(side===0){
                    for(const [,r] of batch)this.deploy(this.team[r.out_index],0,r,r.out_index)
                    if(!this.units.some(u=>u.side===0))this.team.forEach((id,i)=>this.deploy(id,0,{x:1,y:Math.floor(this.h/2)+i,hide:0},i))
                }else{
                    for(const r of (batch.sort((a,b)=>b[1].length-a[1].length)[0]?.[1]||[]))this.deploy(this.actorId(r),2,r)
                }
            }
            if(!this.active.some(u=>u.side===side))for(const u of this.units)if(u.side===side)u.hidden=false
        }
        this.resolveOverlaps()
        for(const u of this.live)this.visited.set(key(u),1)
        this.check()
    }
    actorId(a:Row){return 1+(a.actor_id< -1?this.vars[-a.actor_id-2]:a.actor_id)}
    // Serialize only battle state, never the scene graph or shared campaign data.
    snapshot(){
        return {
            round:this.round,side:this.side,maxRound:this.maxRound,weather:this.weather,
            objective:this.objective,loss:this.loss,recent:this.recent,steps:this.steps,
            usedItems:this.usedItems,maxKills:this.maxKills,roundKills:this.roundKills,
            units:this.units.map(u=>({...u})),acting:this.units.indexOf(this.currentActor!),
            lines:[...this.lines],vars:{...this.vars},flags:[...this.flags],join:[...this.join],
            events:[...this.events],terrain:[...this.terrainChanges],casualties:[...this.casualties],
            visited:[...this.visited]
        }
    }
    restore(state:BattleSave){
        if(!state.units?.length||!state.units.every(u=>this.c.heroes[u.hid]&&this.board[u.y]?.[u.x]!=null)||
            ![0,1,2].includes(state.side)||state.round<1)throw Error('战场存档与当前地图不匹配')
        const {units,acting,lines,vars,flags,join,events,terrain,casualties,visited}=state
        this.units=units.map(u=>({...u}))
        this.currentActor=this.units[acting]
        this.lines=[...lines];this.vars={...vars};this.flags=new Set(flags);this.join=[...join]
        this.events=new Set(events);this.terrainChanges=new Map(terrain)
        this.casualties=[...casualties];this.visited=new Map(visited)
        this.round=state.round;this.side=state.side;this.maxRound=state.maxRound;this.weather=state.weather
        this.objective=state.objective;this.loss=state.loss;this.recent=state.recent;this.steps=state.steps
        this.usedItems=state.usedItems;this.maxKills=state.maxKills;this.roundKills=state.roundKills
        this.question=undefined
        if(!this.live.length||!this.enemies.length)throw Error('战场存档缺少作战部队')
    }
    // Function 111 defines the count, spawn rectangle and allowed actor pool.
    randomGroup(msg:string){
        const [count,area,actors]=msg.trim().split('\n')
        if(!area||!actors)return
        const [x,y,r,b]=area.split('|').slice(1).flatMap(v=>v.split('&').map(Number))
        const slots:Tile[]=[]
        for(let j=y;j<=b&&j<this.h;j++)for(let i=x;i<=r&&i<this.w;i++){
            if(!this.actor({x:i,y:j}))slots.push({x:i,y:j})
        }
        const limits=actors.split('|').slice(1).flatMap(ids)
        const list=limits.length===2&&limits[1]>limits[0]&&limits[1]-limits[0]<200?
            Array.from({length:limits[1]-limits[0]+1},(_,i)=>limits[0]+i):limits
        for(let i=0;i<Number(count)&&slots.length;i++){
            const cell=slots.splice(Math.floor((.37+i*.618)%1*slots.length),1)[0]
            const hid=list[i%list.length]
            this.deploy(hid,2,{...cell,ai_type:1},this.units.length+1000)
        }
    }
    deploy(hid:number,side:number,r:Row,idx=-1){
        const hero=this.c.heroes[hid]
        if(!hero||this.units.some(u=>u.hid===hid&&u.side===side&&u.idx===idx))return
        const lv=side===0?this.c.save.heroes[hid]?.lv||1:clamp((this.war.enemy_lv||1)+(r.level_add||0),1,150)
        const stats=this.c.stats(hid,lv,side===0)
        const u:Unit={...stats,hid,side,idx,lv,job:hero.jobid,hp:stats.maxHp,mp:stats.maxMp,
            x:clamp(r.x,0,this.w-1),y:clamp(r.y,0,this.h-1),hidden:!!r.hide,dir:r.direction??1,
            ai:r.ai_type,acted:false,kills:0,buff:0,guard:0,poison:0}
        if(r.dest_x>=0&&r.dest_y>=0)u.goal={x:r.dest_x,y:r.dest_y}
        this.units.push(u)
    }
    resolveOverlaps(){
        const taken=new Set<string>()
        for(const u of this.active.sort((a,b)=>a.side-b.side)){
            if(taken.has(key(u))){
                let best=Infinity,tile:Tile|undefined
                for(let x=0;x<this.w;x++)for(let y=0;y<this.h;y++){
                    const t={x,y},d=distance(t,u)
                    if(d<best&&!taken.has(key(t))&&this.cost(u,t)<255){tile=t;best=d}
                }
                if(tile)Object.assign(u,tile)
            }
            taken.add(key(u))
        }
    }
    say(text:string){
        for(const block of text.replace(/\r/g,'').split('&')){
            const pieces=block.trim().split('\n')
            const raw=pieces.length>1?pieces.shift()!:''
            const name=raw.replace(/\d+$/,'')
            if(['刘备','曹操','孙坚','赵云'].includes(name)&&this.war.warid===100&&name!==this.c.heroes[this.c.save.lord]?.name)continue
            const speaker=this.units.find(u=>this.name(u)===name)
            const face=(speaker?this.c.heroes[speaker.hid]:this.c.data.dic_hero.find(h=>h.name===name))?.face_id
            const body=pieces.join(' ').replace(/#[A-Za-z0-9]{1,8}/g,'').trim()
            if(body)for(const line of body.match(/.{1,70}/gu)||[])this.lines.push({name:name||'旁白',face,text:line})
        }
    }
    // Preserve nested EEX action boundaries. A failed test suppresses the rest of its section.
    execute(sec:Command[],opening=false,stack:boolean[]=[],choices:number[]=[]):boolean{
        let ok=true,performed=false,previous=true
        const test=(pass:boolean)=>{ok=ok&&pass}
        const find=(r:Row)=>this.units.find(u=>r.which_index===1?u.side===0&&u.idx===r.out_index:u.hid===this.actorId(r))
        const area=(r:Row)=>this.active.filter(u=>faction(u,r.relation)&&u.x>=r.left_top_x&&u.x<=r.right_bottom_x&&u.y>=r.left_top_y&&u.y<=r.right_bottom_y)
        const relocate=(u:Unit|undefined,t:Tile,dir:number,revive=false)=>{
            if(!u||this.terrain(t)<1)return
            if(revive){
                if(!u.hidden&&u.hp>0)return
                u.hp=u.maxHp;u.mp=u.maxMp;u.hidden=false
                u.buff=u.guard=u.poison=0
            }
            u.x=t.x;u.y=t.y
            if(dir>=0)u.dir=dir
            performed=true
        }
        for(const [index,[op,r]] of sec.entries()){
            if(op===1){stack.push(ok);continue}
            if(op===0){
                previous=ok;ok=stack.pop()??true
                if(choices.length>stack.length+1)choices.length=stack.length+1
                continue
            }
            if(op===3){ok=(stack.at(-1)??true)&&!previous;continue}
            if(!ok)continue
            switch(op){
                case 5:test(r.yes.every((v:number)=>this.flags.has(v))&&r.no.every((v:number)=>!this.flags.has(v)));break
                case 7:test(!!find(r));break
                case 11:if(r.value)this.flags.add(r.id);else this.flags.delete(r.id);break
                case 13:
                    if(!opening&&!this.outcome){this.outcome='win';this.reason=this.objective}
                    return true
                case 14:if(!opening){this.outcome='lose';this.reason=this.loss}break
                case 18:{
                    const options=String(r.info).split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
                    if(!options.length)break
                    const question={options,answer:(choice:number)=>{
                        if(this.question!==question||!options[choice-1])return
                        this.question=undefined
                        choices[stack.length]=choice
                        this.execute(sec.slice(index+1),opening,stack,choices)
                        this.check()
                        if(!this.question&&!this.ready.length)this.endSide()
                    }}
                    this.question=question
                    return true
                }
                case 19:test(choices[stack.length-1]===r.id);break
                case 20:case 21:case 22:case 105:
                    if(r.info){this.say(r.info);performed=true}break
                case 25:case 26:{
                    const parts=String(r.info).split('&lost')
                    this.objective=parts[0].replace('&win','').trim()||this.objective
                    this.loss=parts[1]?.trim()||this.loss
                    break
                }
                case 33:case 88:{
                    const {x,y}=r
                    if(this.board[y]?.[x]==null)break
                    const id=key({x,y})
                    if(op===33?r.elem_id:r.set)this.terrainChanges.delete(id)
                    else this.terrainChanges.set(id,{x,y,land:op===33?26:r.land_id})
                    performed=true
                    break
                }
                case 37:case 38:{
                    test(this.active.some(u=>{
                        if(u.x<(r.x1??r.x)||u.x>(r.x2??r.x)||u.y<(r.y1??r.y)||u.y>(r.y2??r.y))return false
                        switch(r.actor_id){
                            case 1024:return true
                            case 1025:return u.side<2
                            case 1026:return u.side===2
                            case 1027:return u.side===0&&(op===37||this.currentActor===u)
                            default:return u.hid===this.actorId(r)
                        }
                    }))
                    break
                }
                case 46:{
                    const a=this.active.find(v=>v.hid===r.actor_id1+1),q=this.active.find(v=>v.hid===r.actor_id2+1)
                    test(!!a&&!!q&&distance(a,q)<=1)
                    break
                }
                case 49:case 83:{
                    for(const u of r.which_index>0?area(r):[find(r)])if(u){
                        if(op===83&&r.is_leave&&r.which_index<=0)u.hp=0
                        else u.hidden=true
                        performed=true
                    }
                    break
                }
                case 50:relocate(find(r),r as Tile,r.direction);break
                case 51:case 79:{const u=find(r);if(u&&r.direction>=0)u.dir=r.direction;break}
                case 54:{
                    const u=find(r)
                    if(!u||u.hidden){test(false);break}
                    const stat=[u.atk,u.def,u.int,u.burst,u.luck,u.maxHp,u.maxMp,u.hp,u.mp,u.lv,u.atk,u.def,u.int,u.burst,u.luck,this.c.heroes[u.hid].face_id][r.which_state]
                    test(!(r.relation===1&&[7,8].includes(r.which_state)&&!stat)&&cmp(stat,r.relation,r.num))
                    break
                }
                case 56:{
                    const u=find(r)
                    const attrs=['atk','def','int','burst','luck','maxHp','maxMp','hp','mp','lv'] as const
                    const field=attrs[Number(r.set_area)]
                    if(!u||!field)break
                    const max=field==='hp'?u.maxHp:field==='mp'?u.maxMp:field==='lv'?150:999999
                    u[field]=clamp(r.set_type===0?r.set_num:u[field]+(r.set_type===1?1:-1)*r.set_num,0,max)
                    performed=true
                    break
                }
                case 63:test(cmp(this.round,r.relation,r.round_num));break
                case 64:test(this.side===r.actionside);break
                case 65:test(cmp(this.active.filter(u=>faction(u,r.relation)&&(!r.region||(u.x>=r.x1&&u.y>=r.y1&&u.x<=r.x2&&u.y<=r.y2))).length,r.compare_type,r.num));break
                case 66:test(!this.enemies.length);break
                case 67:test(!this.live.length||this.round>this.maxRound);break
                case 69:this.weather=clamp(r.start_air+1,1,5);this.maxRound=this.war.round||r.maxRound||30;break
                case 70:case 71:for(const a of r)this.deploy(this.actorId(a),op===70?1:2,a);break
                case 75:this.deploy(this.team[r.out_index],0,r,r.out_index);break
                case 76:{const u=find(r);if(u){u.hidden=false;performed=true}break}
                case 77:{
                    for(const u of r.which_index===2?area(r):[find(r)])if(u&&!u.hidden&&u.hp>0){
                        u.hp=clamp(u.hp-r.hp_change,1,u.maxHp)
                        u.mp=clamp(u.mp-r.mp_change,0,u.maxMp)
                        if(r.change_item===0)u.buff=r.change_type===2?3:0
                        if(r.change_item===1)u.guard=r.change_type===2?3:0
                        performed=true
                    }
                    break
                }
                case 78:{
                    const targets=r.which_index<=0||r.relation===-1?[find(r)]:this.units.filter(u=>
                        faction(u,r.relation)&&u.x>=r.x1&&u.x<=r.x2&&u.y>=r.y1&&u.y<=r.y2)
                    for(const u of targets)if(u){
                        u.ai=r.ai
                        if(r.desc_x>=0&&r.desc_y>=0)u.goal={x:r.desc_x,y:r.desc_y}
                    }
                    break
                }
                case 85:relocate(find(r),r as Tile,r.direction,true);break
                case 86:this.weather=clamp(r.air_id+1,1,5);break
                case 93:if(r.maxRound>0)this.maxRound=r.maxRound;break
                case 109:{
                    const base=find({actor_id:r.actor_id2})
                    if(base)relocate(find({...r,actor_id:r.actor_id1}),{x:base.x+r.rela_x,y:base.y+r.rela_y},r.direction,!!r.isRevive)
                    break
                }
                case 119:{
                    if(r.value_type1!==2)break
                    const v=this.vars[r.num1]||0
                    const other=r.value_type2===4?this.vars[r.num2]:r.num2
                    if(other!=null)this.vars[r.num1]=[v+other,v-other,other,v*other,other?Math.trunc(v/other):0,other?v%other:0][r.operation_type]??v
                    break
                }
                case 120:{
                    const u=find(r)
                    if(!u)break
                    const fields:Record<number,'atk'|'def'|'int'|'burst'|'luck'|'maxHp'|'maxMp'|'lv'|'x'|'y'|'dir'|'hp'|'mp'>={
                        2:'atk',3:'def',4:'int',5:'burst',6:'luck',7:'maxHp',8:'maxMp',18:'lv',29:'y',30:'x',32:'dir',33:'hp',34:'mp'
                    }
                    const field=fields[r.attr_id]
                    if(r.operation_type===0){
                        if(field)this.vars[r.num]=u[field]
                        if(r.attr_id===21)this.vars[r.num]=this.c.save.heroes[u.hid]?.up[0]||0
                    }else if(field){
                        const v=this.vars[r.num]??0
                        // Script120 encodes two changes of control in the direction field.
                        if(field==='dir'&&(v===7||v===8)){
                            if(v===7&&u.side===1||v===8&&u.side===0){
                                u.side=v===7?0:1
                                u.ai=v===7?1:2
                                this.units.splice(this.units.indexOf(u),1)
                                this.units.push(u)
                            }
                        }else if(field==='hp'||field==='mp')u[field]=clamp(v,0,field==='hp'?u.maxHp:u.maxMp)
                        else if(field==='lv')u.lv=clamp(v,1,150)
                        else if(field!=='x'&&field!=='y')u[field]=v
                    }
                    break
                }
                case 121:{
                    const a=r.value_type1===4?(this.vars[r.num1]??0):r.num1,b=r.value_type2===4?(this.vars[r.num2]??0):r.num2
                    test(a!=null&&b!=null&&[a===b,a>=b,a<=b][r.operation_type])
                    break
                }
                case 114:
                    if(r.function_id===111)this.randomGroup(String(r.msgData))
                    if(r.function_id===100){
                        for(const line of String(r.msgData).split('\n').slice(1)){
                            const hid=ids(line)[0]
                            if(hid&&this.c.book[hid])this.join.push(hid)
                        }
                    }
                    break
            }
        }
        return performed
    }
    check(){
        if(this.outcome||this.question)return
        const events=this.war.script[1]||[]
        for(let i=0;i<events.length;i++){
            const sec=events[i]
            if(this.events.has(i))continue
            if(this.execute(sec))this.events.add(i)
            if(this.outcome||this.question)return
        }
        this.resolveOverlaps()
        if(!this.live.length||this.round>this.maxRound||this.units.some(u=>u.side===1&&!u.hidden&&u.hp<=0&&this.loss.includes(this.name(u)))){
            this.outcome='lose'
            this.reason=this.round>this.maxRound?'超出回合上限':this.loss
        }
        if(this.outcome)return
        const defeated=this.units.find(u=>u.side===2&&u.hp===0&&this.objective.includes(this.name(u)))
        const arrival=this.objective.match(/(\d+)[，,、]\s*(\d+)/)
        const arrived=/到达|抵达|逃脱/.test(this.objective)&&arrival&&this.active.some(u=>u.side<2&&this.objective.includes(this.name(u))&&u.x===+arrival[1]&&u.y===+arrival[2])
        if(!this.enemies.length||arrived||(defeated&&/击退|击败|斩杀/.test(this.objective)&&!/全部|所有/.test(this.objective))){
            this.outcome='win'
            this.reason=this.objective
        }
    }

    cost(u:Unit,p:Tile){
        const t=this.terrain(p)
        return t<1?255:this.c.steps[u.job]?.[t]||255
    }
    // Weighted flood fill. An ally can be passed but its cell cannot be a destination.
    moves(u:Unit,paths?:Map<string,Tile[]>){
        const cells=new Map<string,Tile>(),best=new Map<string,number>()
        const busy=new Map(this.active.filter(x=>x!==u).map(x=>[key(x),x]))
        const queue:{x:number,y:number,left:number,path?:Tile[]}[]=[{x:u.x,y:u.y,left:this.c.job[u.job]?.spe||4,path:paths?[]:undefined}]
        for(let i=0;i<queue.length;i++){
            const {x,y,left}=queue[i],k=x+','+y
            if((best.get(k)??-1)>=left)continue
            best.set(k,left)
            if(paths)paths.set(k,queue[i].path!)
            if(!busy.has(k))cells.set(k,{x,y})
            for(const [dx,dy] of dirs){
                const to={x:x+dx,y:y+dy},cost=this.cost(u,to)
                if(left<cost)continue
                const v=busy.get(key(to))
                if(v&&(v.side===2)!==(u.side===2))continue
                if(left-cost>(best.get(key(to))??-1))queue.push({...to,left:left-cost,path:queue[i].path?.concat(to)})
            }
        }
        return cells
    }
    path(u:Unit,to:Tile):Tile[]{
        if(at(u,to))return []
        const routes=new Map<string,Tile[]>()
        this.moves(u,routes)
        return routes.get(key(to))||[]
    }
    range(u:Unit,skill?:Row):number[][]{
        return this.c.ranges[skill?.atkid||this.c.job[u.job]?.atkid]?.range||dirs
    }
    inRange(u:Unit,from:Tile,v:Unit,skill?:Row){
        if((v.side===2)===(u.side===2)!==!!skill?.object)return false
        const pos=u===v?from:v
        return this.range(u,skill).some(([dx,dy])=>from.x+dx===pos.x&&from.y+dy===pos.y)
    }
    physical(u:Unit,v:Unit,from:Tile=u){
        const mod=this.c.data.dic_job_pk.find(p=>p.cid===u.job&&p.cidpk===v.job)?.hart||100
        const a=(u.atk*(u.buff?1.15:1)+u.lv)*this.boost(u,from)/100
        const d=v.def*(v.guard?1.15:1)*this.boost(v)/100
        const difficulty=u.side===2?(this.war.enemy_lv<=5?.36:.77):1.12
        return Math.max(8,Math.round((a*1.22-d*.61+22)*mod/100*difficulty))
    }
    reinforcementTarget(u:Unit){
        if(u.side!==0||!this.units.some(t=>t.hidden&&t.side===0))return
        for(const [i,section] of (this.war.script[1]||[]).entries()){
            if(this.events.has(i)||!section.some(([op,r])=>op===76&&r.which_index===1))continue
            const trigger=section.find(([op,r])=>op===38&&r.actor_id+1===u.hid)
            if(!trigger)continue
            const r=trigger[1]
            return {x:clamp(u.x,r.x1,r.x2),y:clamp(u.y,r.y1,r.y2)}
        }
    }
    private danger(foes:Unit[]){
        const threats=new Map<string,number>()
        for(const enemy of foes){
            const seen=new Set<string>()
            const from=enemy.ai===2?[enemy]:this.moves(enemy).values()
            for(const t of from)for(const [x,y] of this.range(enemy)){
                const id=(t.x+x)+','+(t.y+y)
                if(!seen.has(id))threats.set(id,(threats.get(id)||0)+1)
                seen.add(id)
            }
        }
        return threats
    }
    order(u:Unit):Order{
        const allies=this.active.filter(v=>(v.side===2)===(u.side===2))
        const foes=this.active.filter(v=>(v.side===2)!==(u.side===2))
        const choices=u.ai===2&&u.side!==0?[{x:u.x,y:u.y}]:[...this.moves(u).values()]
        let best:Order={u,to:{x:u.x,y:u.y}},score=-Infinity
        const actions=this.c.learn(u.hid,u.lv).map(x=>x.skill).filter(s=>s.mp_consume<=u.mp)
        const escort=u.side<2&&this.loss.includes(this.name(u))
        const frontline=allies.filter(v=>v.side===0&&v.idx>=0&&v.job!==16&&v!==u)
        const tank=frontline.sort((a,b)=>b.maxHp-a.maxHp)[0]
        const healer=u.job===16&&u.side===0
        const isolated=frontline.length>0&&frontline.every(v=>distance(v,u)>(this.c.job[u.job]?.spe||4)+1)
        const danger=escort?this.danger(foes):undefined
        const goal=this.objective.match(/(\d+)[，,、]\s*(\d+)/)
        const escape=this.reinforcementTarget(u)||(goal&&u.side<2&&this.objective.includes(this.name(u))&&/到达|抵达|逃脱|逃至/.test(this.objective)?{x:+goal[1],y:+goal[2]}:null)
        for(const p of choices){
            const consider=(points:number,target?:Unit,skill?:Row)=>{
                if(u.side===2&&target){
                    // Vanguards attract melee pressure. Keep ranged units behind the line when possible.
                    points+=target.side===0&&target.idx>=0&&target.job!==16?115:-35
                    points-=distance(u,target)*5
                }
                if(points>score){best={u,to:p,target,skill};score=points}
            }
            if(escort&&(isolated||this.round===1||u.hp<u.maxHp*.77)&&!escape&&allies.length>1){
                const cover=Math.min(...(frontline.length?frontline:allies.filter(v=>v!==u)).map(v=>distance(p,v)))
                const pressure=danger?.get(key(p))||0
                // Once in contact, break out toward the reinforcements instead of waiting on a surrounded tile.
                const surrounded=u.hp<u.maxHp*.75&&(danger?.get(key(u))||0)>2
                consider(50-cover*(surrounded?14:3)+Math.min(7,Math.min(...foes.map(v=>distance(v,p))))*3-pressure*(surrounded?3:12))
                continue
            }
            if(escape){consider(-distance(escape,p));continue}
            const d=Math.min(...foes.map(v=>distance(p,v)))
            const mod=this.boost(u,p)*.08-distance(u,p)*.1+((u.side===1||escort)?Math.min(6,d)*4:0)
                -(escort&&frontline.length?Math.max(0,Math.min(...frontline.map(v=>distance(p,v)))-2)*9:0)
                -(healer&&tank?Math.abs(distance(p,tank)-2)*9:0)
                -(danger?.get(key(p))||0)*14
            const guard=allies.find(v=>v!==u&&v.side<2&&this.loss.includes(this.name(v)))
            if(u.side===0&&guard)consider(-distance(p,guard)*3-d+mod)
            else if(healer){
                consider(tank?Math.min(d,5)+mod:-d*3+mod)
            }else consider(-d*3+mod)
            for(const v of foes){
                if(this.inRange(u,p,v))consider(100+mod+Math.min(this.physical(u,v,p),v.hp)+(this.physical(u,v,p)>=v.hp?100:0)-v.hp*.1,v)
            }
            for(const skill of actions){
                if(skill.skill_type===910){
                    for(const v of allies)if(v.hp<v.maxHp*.91&&this.inRange(u,p,v,skill))consider(220+mod+(1-v.hp/v.maxHp)*100+(this.loss.includes(this.name(v))?90:0),v,skill)
                }else if(!skill.object&&skill.power>0){
                    for(const v of foes)if(this.inRange(u,p,v,skill))consider(140+mod+skill.power-v.hp*.1,v,skill)
                }
            }
        }
        if(u.ai===0&&u.side!==0){
            if(best.target)u.ai=1
            else return {u,to:{x:u.x,y:u.y}}
        }
        return best
    }
    remedy(u:Unit,id:number){
        if(!remedies.includes(id)||!(this.c.save.inventory[id]>0))return
        const item=this.c.items[id]
        if(id===2005||id===2008)return u.poison?{hp:0,mp:0,cleanse:true}:undefined
        const mana=[2003,2004,2021,2022].includes(id)
        const hp=mana?0:Math.min(item.power,u.maxHp-u.hp)
        const mp=mana?Math.min(item.power,u.maxMp-u.mp):0
        if(hp||mp)return {hp,mp,cleanse:false}
    }
    act({u,to,target,skill,item}:Order){
        if(this.outcome||this.question||u.acted||u.hp<=0||u.side!==this.side)return []
        const dose=item&&u.side===0?this.remedy(u,item):undefined
        if(item&&!dose)return []
        const changes:{u:Unit,amount:number}[]=[]
        this.currentActor=u
        const hurt=(victim:Unit,amount:number,source:Unit)=>{
            const prev=victim.hp
            victim.hp=clamp(prev-amount,0,victim.maxHp)
            changes.push({u:victim,amount:victim.hp-prev})
            if(prev>0&&!victim.hp){
                source.kills++
                if(victim.side===2){
                    this.maxKills=Math.max(this.maxKills,++this.roundKills)
                    this.casualties.push({killer:source.hid,hid:victim.hid,round:this.round})
                }
            }
        }
        const factor=(a:Tile,b:Tile)=>Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?b.x>a.x?1:3:b.y>a.y?2:0
        if(!at(u,to))u.dir=factor(u,to)
        u.x=to.x;u.y=to.y
        if(u.side===0&&!this.visited.has(key(to)))this.visited.set(key(to),this.round)
        this.recent=this.name(u)+' 待命'
        if(item&&dose){
            this.usedItems++
            this.c.save.inventory[item]--
            if(dose.hp)hurt(u,-dose.hp,u)
            if(dose.mp)u.mp+=dose.mp
            if(dose.cleanse)u.poison=0
            this.recent=this.name(u)+' 使用'+this.c.items[item].name+(dose.mp?'　策略 +'+dose.mp:'')
        }else if(target&&this.inRange(u,u,target,skill)){
            u.dir=factor(u,target)
            if(skill&&u.mp>=skill.mp_consume){
                u.mp-=skill.mp_consume
                this.recent=this.name(u)+' · '+skill.name
                const area:number[][]=this.c.splash[skill.mpid]?.range||[[0,0]]
                for(const v of this.active){
                    if(((u.side===2)===(v.side===2))!==!!skill.object)continue
                    if(v!==target&&!area.some(([x,y])=>target.x+x===v.x&&target.y+y===v.y))continue
                    if(skill.object){
                        if(skill.skill_type===910)hurt(v,-Math.round(skill.power+u.int*.55),u)
                        else if(skill.seid===20)v.guard=skill.seid_round||3
                        else v.buff=skill.seid_round||3
                    }else{
                        hurt(v,Math.max(12,Math.floor((u.int*.8+skill.power*.8-v.int*.38)*(u.side===2?(this.war.enemy_lv<=5?.42:.67):1))),u)
                        if(/毒/.test(skill.name))v.poison=3
                    }
                }
            }else if(!skill){
                const amount=this.physical(u,target)
                hurt(target,amount,u)
                this.recent=this.name(u)+' 攻击 '+this.name(target)+'  −'+amount
                if(target.hp>0&&this.inRange(target,target,u)){
                    target.dir=factor(target,u)
                    hurt(u,Math.round(this.physical(target,u)*.65),target)
                }
            }
        }
        this.steps++
        u.acted=true
        this.check()
        if(!this.ready.length)this.endSide()
        return changes
    }
    endSide(){
        for(let i=0;i<3&&!this.outcome&&!this.question;i++){
            this.side=(this.side+1)%3
            if(this.side===0){this.round++;this.roundKills=0}
            for(const u of this.active)if(u.side===this.side){
                u.acted=false
                u.mp=Math.min(u.maxMp,u.mp+2)
                u.buff=Math.max(0,u.buff-1)
                u.guard=Math.max(0,u.guard-1)
                if(u.poison){u.hp=Math.max(1,u.hp-10);u.poison--}
            }
            this.check()
            if(this.ready.length)break
        }
    }
    stars(){
        if(this.outcome!=='win')return 0
        const conditions=this.c.conditions(this.war)
        const losses=this.units.filter(u=>u.side===0&&!u.hp).length
        const met=conditions.filter(row=>{
            const [n,...params]=String(row.data).split('&').filter(Boolean).map(Number)
            switch(row.c_type){
                case 100:case 101:return !this.enemies.length
                case 102:return losses<=n
                case 105:return (this.visited.get(params.join(','))??Infinity)<=n
                case 106:return this.round<=n
                case 107:return this.casualties.filter(v=>v.killer===(n===1?this.c.save.lord:n)).length>=params[1]
                case 110:return (n>0?params:[n,...params]).every(id=>this.casualties.some(v=>
                    v.hid===Math.abs(id)&&(n<0||v.killer===(n===1?this.c.save.lord:n))))
                case 111:return this.maxKills>=(params[0]||n)
                case 112:return this.casualties.some(v=>v.hid===params[0]&&v.round<=n)
                case 113:return !this.team.includes(n)
                case 200:return !this.usedItems
                default:return false
            }
        }).length
        return conditions.length?clamp(met,1,3):1+Number(!losses)+Number(this.round<=this.maxRound*.75)
    }
}
