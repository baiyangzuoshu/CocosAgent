import {gameContext} from '@cocos/runtime/web'

// 桌面盒子的游客模式。沿用游戏的真实开局和结算逻辑，存档仅在当前游戏分区内。
const context=gameContext!
export const guest=gameContext?.data?.kind==='local'
const record=context?.checkpoint
let stage=record?.read()?.value.stage || record?.progress()?.stage || 4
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
    if(record!.read()?.runId!==active)record!.save(active,{stage})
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

export function bindBoard(snapshot:()=>unknown){
    if(!guest)return
    context.lifecycle({exit(){
        if(!active)return
        const board=snapshot()
        if(board)record!.save(active,{stage,board,items,casual})
    }})
}

const layouts=[31,32,33,34,35,36,3493,3494,3495,3496,3497]
let casual=!!record?.read()?.value.casual
const items:{id:number,num:number}[]=record?.read()?.value.items || [{id:10007,num:balance},{id:10008,num:5},{id:10012,num:5}]
export async function local(key:string,p:any):Promise<any>{
    const max=layouts.length+3,now=clock()
    switch(key){
        case 'login':return {role:{role_id:1,stage,max_stage:stage-1,casual_stage:stage,casual_max_stage:stage-1,mode_type:+casual,
            on_off:0,new_user:1,guide_new_role:1,share_game:0,guide:1,first_guide:1,cha_guide:1,stage_guide:51,
            guide2:1,guide3:1,guide4:1,guide5:1,guide6:1,guide11:1,unlock_other_mode_stage:50,last_win:0,power_time:0,
            casual_cake_time:0,reset_time:0,ad:0,friends:[],friend_items:[],item:0},items,boxs:[],casual_boxs:[],token:''}
        case 'role/vip':return {level:0}
        case 'stage':return {max_stage:max,wx_stage_max:max,stage_list:[]}
        case 'stage/play':case 'stage/playtest':case 'stage/casual/play':case 'stage/casual/playtest':{
            casual=key.includes('casual')
            const n=Math.max(4,Math.min(max,Number(p.id)||stage))
            const map=await file('BundleHRD/Table/Map/'+layouts[n-4])
            begin(n)
            const saved=record?.read()?.value.board
            if(saved && saved.id===map.id && saved.blocks?.length && saved.time>0){
                map.blockData=saved.blocks
                map.time=saved.time
            }
            return {stage,current_stage:n-1,max_stage:max,map:JSON.stringify(map),ad_count:0,ad_max:0,day_max:0,
                last_lose:0,end_time:now+900,level:0,guide_level:0,start_time:0}
        }
        case 'stage/result':case 'stage/casual/result':{
            const result=settle(p,max)
            items[0].num=balance
            return {...result,items,item:0,ad:0,auto_guide:0,auto_count:0,last_win:0,pass_time:0,percent:0,boxs:[]}
        }
        case 'role/heartbeat':case 'stage/casual/restore':return {power:5,power_time:0,items}
        case 'stage/op':case 'stage/casual/op':return {last_lose:0}
        case 'stage/dailyshow':return {members:0,reset_time:0,stage:0,reward_tag:0}
        case 'shop/show':return Object.fromEntries((await file('BundleHRD/Table/json/tbshop')).map((v:any)=>[v.id,{...v,shop_id:v.id,count:0,show_reward:v.showReward,img:v.packageImg,end_time:0}]))
        case 'stage/use':case 'stage/use2':{
            const pairs=key==='stage/use'?[[p.id,p.count]]:[[p.id1,p.count1],[p.id2,p.count2]]
            for(const [id,count] of pairs){
                const item=items.find(v=>v.id===id)
                if(!item||!Number.isInteger(count)||count<0||item.num<count)throw Error('道具不足')
                item.num-=count
            }
            return {items}
        }
        case 'stage/eliminate':case 'stage/casual/eliminate':return {items}
        case 'role/report':case 'role/guild':case 'stage/report':return {}
        default:throw Error('游客模式不支持此功能')
    }
}
