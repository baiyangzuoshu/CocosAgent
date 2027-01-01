// Read actual HTTP acknowledgements and WS patches. No request interception,
// token logging, access to save files, or server-side test endpoints.
import {P,packet,numbers} from './client-protocol.mjs'
import {socketUrl,endpoint} from './skynet-host.mjs'

const api=endpoint+'/koigame/merge/'
const types={Merge:'StageMerge',Build:'StageBuild',MenuReward:'TaskMenuReward',LineReward:'TaskLineReward',
    Acquire:'StageAcquire',BuildItemOpen:'StageBuildItemOpen',BuildCd:'StageBuildCd'}
const count=(items,id)=>items.find(v=>v.id===id)?.num
export function observe(page) {
    const calls=[], failures=[], receipts=[], sequences=[]
    const state={maps:[],menus:[],guide:0}
    const requests=new Map(), patches=new Map()
    let token
    page.on('request',req=>{
        if(req.method()==='POST'&&req.url().startsWith(api)) calls.push(req.url().slice(api.length))
    })
    page.on('response',async res=>{
        if(!res.url().startsWith(api))return
        const route=res.url().slice(api.length)
        try {
            const result=await res.json()
            if(result.code!==200||res.headers().server!=='Merge-Skynet') throw Error()
            if(route==='login'){
                token=result.data.token
                state.loginGuide=Number(result.data.role.guide)
                state.level=result.data.role.level
            }
            if(route==='role/guide')state.next=Number(result.data.next)
            if(route==='development/buybuilding') {
                receipts.push({route:'BuyBuilding',id:result.data.show[0].id,task:res.request().postDataJSON().param.task_id,
                    coins:count(result.data.items,10002)})
            }
        } catch {failures.push(route)}
    })
    function processPacket(data,sent) {
        if(typeof data==='string')return
        const {route,requestID:id,code,body,type}=packet(data)
        if(sent){
            calls.push('ws/'+route)
            if(types[route]) requests.set(id,numbers(P['decodeC2S_'+types[route]+'_Req'](body)))
            return
        }
        if(code) {failures.push('ws/'+route+'/'+code);return}
        if(route==='StatePatch'){
            const patch=numbers(P.decodeS2C_StatePatch_Notify(body))
            if(type!=='PacketPush'||sequences.length&&patch.server_seq!==sequences.at(-1)+1)failures.push('sequence')
            sequences.push(patch.server_seq)
            patches.set(patch.request_id,patch)
            return
        }
        if(!types[route])return
        const patch=patches.get(id), request=requests.get(id)
        const result=numbers(P['decodeS2C_'+types[route]+'_Res'](body))
        state.guide=result.guide??state.guide
        if(!patch||!request)throw Error()
        patches.delete(id)
        requests.delete(id)
        if(route==='Acquire'||route==='BuildItemOpen'||route==='BuildCd'){
            const {id:after,guid:cell,end_time:until}=result.show_maps.at(-1)
            assertChange(patch,cell,after)
            receipts.push({route,after,cell,guide:result.guide,waiting:until>0})
        } else if(route==='Build'||route==='Merge'){
            const piece=result.show_maps.at(-1)
            if(!patch.maps.some(v=>v.gitemid===piece.gitemid&&v.guid===piece.guid))throw Error()
            receipts.push({route,after:piece.id,cell:piece.guid})
        } else if(route==='MenuReward') {
            if(!patch.maps.every(v=>v.guid===0))throw Error()
            receipts.push({route,order:request.id,coins:count(patch.items,10002)})
        } else receipts.push({route,task:request.id,experience:count(patch.items,10004),level:result.level,
            levelReward:result.level_reward?.map(v=>v.id),newReward:result.new_reward?.map(v=>v.id)})
    }
    page.on('websocket',ws=>{
        if(ws.url()!==socketUrl)failures.push('unexpected socket')
        for(const event of ['framesent','framereceived'])ws.on(event,({payload})=>{
            try{processPacket(payload,event==='framesent')}catch{failures.push(event+' invalid packet')}
        })
    })
    async function snapshot() {
        if(!token)throw Error('Missing HTTP login response')
        async function read(key){
            const res=await page.request.post(api+key,{headers:{origin:endpoint},data:{token,param:{}}})
            const response=await res.json()
            if(response.code!==200)throw Error('Snapshot error '+key)
            return response.data
        }
        const [board,info,line,building]=await Promise.all(['stage/enter','stage/enterinfo','task/line','development/get'].map(read))
        Object.assign(state,{maps:board.maps,menus:info.menus,bagId:info.bag_id,coins:count(board.items,10002),power:count(board.items,10003),
            crystals:count(board.items,10001),bag:info.bag_count,
            experience:count(board.items,10004),line,builds:building.show})
    }
    return {calls,failures,receipts,state,sequences,snapshot}
}
function assertChange(patch,cell,id) {
    if(!patch.maps.some(v=>v.guid===cell&&v.id===id))throw Error('Missing board change')
}
