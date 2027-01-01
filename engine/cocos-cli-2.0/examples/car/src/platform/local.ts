import {gameContext} from '@cocos/runtime/web'

// 桌面盒子的游客模式。沿用游戏的真实开局和结算逻辑，存档仅在当前游戏分区内。
const context=gameContext!
export const guest=gameContext?.data?.kind==='local'
const record=context?.checkpoint
let stage=record?.read()?.value.stage || record?.progress()?.stage || 1
let balance=record?.progress()?.coins ?? 500
let active=record?.read()?.runId || ''
export type ParkingSave = {
    vehicles:{id:number,color:number,loaded:number,slot:number}[]
    queue:number[]
    guide:number
    moves:number
}
let pending=record?.read()?.value.board as ParkingSave|undefined
export function takeParking(){
    const board=pending
    pending=undefined
    return board
}
export function bindParking(snapshot:()=>ParkingSave|undefined){
    if(!guest)return
    context.lifecycle({exit(){
        if(!active)return
        const board=snapshot()
        if(board)record!.save(active,{stage,board})
    }})
}
function begin(n:number){
    if(!active || stage!==n){
        active=crypto.randomUUID()
        pending=undefined
        record!.save(active,{stage:n})
    }
    stage=n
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

function parking(n:number){
    const total=n===1?4:Math.min(8,n+4)
    return Array.from({length:total},(_,i)=>{
        const row=total>6?Math.floor(i/4):0, columns=total>6?4:total
        const lane=n>3 && n%2===0 ? columns-1-i%columns : i%columns
        const x=(lane-(columns-1)/2)*(total===4?180:148+(n>3?n%4*8:0))
        const y=total>6?110-row*225+(lane%2===0?n%5*9:0):0
        return {id:i+1,type:1,nodePos:{x,y,z:0},worldRotate:0,level:i+1,
            color:(i+(n-1)*2+Math.floor(n/6))%6+1,parentID:-1,frontID:-1,hideColor:false,hideDir:false,iceState:false,iceLevel:0}
    })
}
export async function local(key:string,p:any):Promise<any>{
    const inventory=()=>[{id:10001,num:balance}]
    const max=24
    switch(key){
        case 'login':return {role:{stage,max_stage:stage-1,role_id:1,on_off:0,share_game:0,share_sign:0,sign_item:0,game_item:1,picture:50010,bufa:0},items:inventory(),token:''}
        case 'stage':return {map:[],max_stage:max}
        case 'role/vip':return {count:0,open:0,red:0,vip_level:0,remain_time:0,start_time:0,end_time:0}
        case 'role/restoreenergy':return {energy:10,power_time:0}
        case 'role/rank':{
            const own={name:'岛上游客',rank:1,pictur:1,pictur_total:max,house:0,house_total:0,avatar:'',coin:balance,end_time:0}
            return {own,all:[own]}
        }
        case 'picture':return {picture:50010,items:[{id:50010}],house:[]}
        case 'role/signinfo':return {show:[],state:0,max_day:15,item_id:0,time:Date.now()/1000|0}
        case 'stage/play':case 'stage/play2':{
            const n=Math.max(1,Math.min(max,Number(p.id)||stage))
            begin(n)
            return {stage,current_stage:stage-1,max_stage:max,end_time:0,map:[{stage_id:n,map:JSON.stringify(parking(n)),gold:20,diff:0,change:0,odd:0}]}
        }
        case 'stage/result':return {...settle(p,max),items:inventory()}
        case 'role/report':case 'stage/eliminate':case 'role/heartbeat':return {}
        default:throw Error('游客模式不支持此功能')
    }
}
