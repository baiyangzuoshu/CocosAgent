import {gameContext} from '@cocos/runtime/web'

// 桌面盒子的游客模式。沿用游戏的真实开局和结算逻辑，存档仅在当前游戏分区内。
const context=gameContext!
export const guest=gameContext?.data?.kind==='local'
const record=context?.checkpoint
let stage=record?.read()?.value.stage || record?.progress()?.stage || 1
let balance=record?.progress()?.coins ?? 500
let active=record?.read()?.runId || ''
const clock=()=>Math.floor(Date.now()/1000)
async function file(path:string){
    const res=await fetch(context.url('public/'+path+'.json'),{signal:context.signal})
    if(!res.ok)throw Error('本机关卡缺失')
    return res.json()
}
function begin(n:number){
    if(!active || stage!==n)active=crypto.randomUUID()
    stage=n
    const last=record!.read()
    if (last?.runId!==active)record!.save(active,{stage})
}
function settle(param:any,count:number){
    const win=Number(param.win)===1
    const next=win?Math.min(count,stage+1):stage
    const reward=win?20:0
    if(!active || !record!.settle(active,{stage:next,coins:balance+reward}))throw Error('本局已经结算')
    balance+=reward
    active=''
    return {stage_id:stage,next_id:next,show:[],rank_reward:0,stage_time:0,win:+win}
}
export function respond(path:string,input:unknown,done:(data:any)=>void,fail?:(data:any)=>void,finish?:()=>void){
    local(path.replace(/^koigame\/[^/]+\//,''),input||{}).then(data=>{
        finish?.()
        if(!context.signal.aborted)done(data)
    },(err:Error)=>{
        finish?.()
        if(!context.signal.aborted)fail?.({msgId:path,code:1,msg:err.message})
    })
}

export function bindBoard(get:()=>unknown) {
    if (!guest) return
    context.lifecycle({exit(){
        if(!active)return
        const board=get()
        if(board)record!.save(active,{stage,board})
    }})
}
export function savedBoard() { return guest ? record?.read()?.value.board : undefined }

export async function local(key:string,p:any):Promise<any>{
    const max=380
    switch(key){
        case 'login':return {role:{role_id:1,stage,max_stage:stage-1,share_game:0,item:0,friends:0,friend_items:0,
            guide:'',rank_app:0,arena_app:0,rank_reward:0},token:'',items:[],reward_items:[]}
        case 'role/vip':return {level:0}
        case 'stage':return {max_stage:max}
        case 'stage/play':case 'stage/playtest':{
            const n=Math.max(1,Math.min(max,Number(p.id)||stage))
            const [plans,map]=await Promise.all([file('BundleLLK/Tables/json/tbplan'),file('BundleLLK/Tables/map/'+n)])
            const plan=plans.find((v:any)=>v.id===n)
            if(!plan)throw Error('本机关卡未收录')
            begin(n)
            return {stage,current_stage:n,max_stage:max,ad_count:0,ad_max:0,day_max:0,link_count:plan.linkCount,
                end_time:clock()+900,map:JSON.stringify(map),friends:0,
                plan:{...plan,tile_types:plan.tileTypes,flesh_rate1:plan.fleshRate1,flesh_rate2:plan.fleshRate2}}
        }
        case 'stage/result':return {...settle(p,max),items:[]}
        case 'role/rank':{
            const own={name:'岛上游客',rank:1,value:stage,avatar:''}
            return {own,all:[own]}
        }
        case 'role/report':case 'role/guild':case 'role/heartbeat':return {}
        default:throw Error('游客模式不支持此功能')
    }
}
