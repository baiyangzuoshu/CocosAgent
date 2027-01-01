// 仅用于 CLI 进程内隔离回归。正常试玩和回环测试都连接原生 Skynet。
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { P, longs, numbers, long } from './client-protocol.mjs'

export const endpoint = 'http://127.0.0.1:19837'
export const socketUrl = endpoint.replace('http:','ws:') + '/ws'
const content = file => readFileSync(new URL('../' + file,import.meta.url),'utf8')
const table = (key,group = 'Table/json') => JSON.parse(content('public/BundleDWCSZ/' + group + '/tb' + key + '.json'))
const now = () => Math.floor(Date.now()/1000)
const board = table('board'), itemInfo = table('item'), orders = table('originorder','auditJson')
const guides = table('guide'), generators = table('generator'), base = table('global')[0]
const lineTasks = table('linetask','auditJson')
const buildings = table('building')
const products = new Map([...table('chess'),...generators].map(v=>[v.id,v]))
const island = JSON.parse(content('public/BundleDWCSZ/Table/Map/1.json'))
const config = {
    ad_max:base.ad_max, linetask_max:String(lineTasks.at(-1).id),
    bubble:longs(table('bubble').map(({id,price,discount})=>({id,price,discount}))),
    global:Object.entries(base).filter(([,v])=>Array.isArray(v) && v.every(i=>Number.isInteger(i?.id)&&Number.isInteger(i.num)))
        .map(([id,price])=>({id,price:longs(price)}))
}
function orderAt(id) {
    const spec = orders.find(row=>row.id===id)
    if (!spec) return []
    return [{id,guid:id,bills:spec.chess_ids.split(',').map(bill_id=>({bill_id:Number(bill_id)})),
        show_reward:spec.rewards,state:0,type:0,smile:1,avatar:spec.animal,chess_reward:[]}]
}
function newGame() {
    let serial = 1000
    const maps = board.filter(row=>row.itemid).map(row=>({
        id:row.itemid,guid:row.id,gitemid:++serial,end_time:0,num:1,state:0,type:0
    }))
    return {serial, maps, grids:board.map(row=>({guid:row.id,mask:row.mask})), guide:1, trigger:[],
        items:[10001,10002,10003,10004].map((id,i)=>({id,gitemid:i+1,guid:0,type:0,num:[0,0,100,0][i]})),
        line:[{task_id:10001,count:0,status:1}], menus:orderAt(1),
        builds:island.builds.map(({id,uid,x,y})=>({area:1,id,gitemid:uid,x,y,level:1,upgrade_end_time:0})),
        discovered:new Set(board.filter(v=>v.mask===0).map(v=>v.itemid)),
        store:[], times:1, seq:0, rechargeAt:0,level:1}
}
const next = id => Number(guides.find(row=>row.id===id)?.next || 0)
const header = (request,route) => Buffer.from(request+';default;;'+route+';0;0;')
function frame(request,route,packet) {
    return Buffer.concat([header(request,route),P.encodeSocketPacket(packet)])
}
function parse(data) {
    const bytes = Buffer.from(data)
    let offset = 0
    const fields = []
    for (let i=0;i<6;i++) {
        const end = bytes.indexOf(59,offset)
        if (end<0 || end>256) throw Error('Socket 帧头无效')
        fields.push(bytes.toString('ascii',offset,end))
        offset=end+1
    }
    const packet = P.decodeSocketPacket(bytes.subarray(offset))
    if (packet.type !== 'PacketRequest') throw Error('期望 PacketRequest')
    return {request:fields[0], route:fields[3], id:packet.requestID,body:packet.body||new Uint8Array()}
}
export function createSession() {
    const state = newGame()
    const calls = [], failures = [], receipts = []
    const token = randomUUID()
    const item = id => state.items.find(v=>v.id===id)
    const byId = id=>state.maps.find(v=>v.gitemid===id)
    const byCell = guid=>state.maps.find(v=>v.guid===guid)
    const grid = guid=>state.grids.find(v=>v.guid===guid)
    function award(rewards) {
        for (const {id,num} of rewards) {
            const entry=item(id)
            if (entry) entry.num+=num
            else state.items.push({id,num,gitemid:++state.serial,guid:0,type:0})
        }
    }
    function construct(param) {
        const task=state.line[0]
        const spec=lineTasks.find(t=>t.id===param.task_id)
        const building=buildings.find(b=>b.id===param.id)
        if (!spec || !task || param.area!==1 || task.task_id!==spec.id || task.status!==1 ||
            !building || !spec.Building.includes(building.id) || spec.cate!==1 ||
            !building.coin.every(cost=>item(cost.id)?.num>=cost.num)) return null
        const [x,y]=spec.pos.split(',').map(Number)
        if (!Number.isInteger(x)||!Number.isInteger(y)) return null
        const placed={id:building.id,gitemid:++state.serial,area:1,x,y,level:1,upgrade_end_time:0}
        for (const cost of building.coin) item(cost.id).num-=cost.num
        state.builds.push(placed)
        task.status=2
        task.count=1
        const rule=guides.find(v=>v.id===state.guide)
        if (rule?.cate===3 && rule.value===spec.id) state.guide=next(state.guide)
        receipts.push({route:'BuyBuilding',id:placed.id,task:task.task_id,coins:item(10002).num})
        return {show:[placed],items:state.items,area:1,guide:state.guide}
    }
    function claimLine({id}) {
        const task=state.line[0]
        const spec=lineTasks.find(t=>t.id===id)
        if (!spec || !task || task.task_id!==id || task.status!==2) throw Error('主线任务尚未完成')
        const show=[...spec.exp_rewards,...spec.chess_rewards.map(({id,num})=>({id,num}))]
        award(show)
        award(spec.new_reward)
        state.line=spec.next?[{task_id:spec.next,count:0,status:1}]:[]
        const previous=guides.find(v=>v.cate===3 && v.value===id)
        if (previous && Number(previous.next)===state.guide) state.guide=next(state.guide)
        receipts.push({route:'LineReward',task:id,experience:item(10004).num})
        return {show,level:state.level,task:state.line,guide:state.guide,new_reward:spec.new_reward}
    }
    function recharge() {
        const energy=item(10003)
        const max=base.on_hook_max_energy||100, interval=base.on_hook_time||120
        const time=now()
        if (!state.rechargeAt && energy.num<max) state.rechargeAt=time+interval
        if (state.rechargeAt && state.rechargeAt<=time) {
            const amount=1+Math.floor((time-state.rechargeAt)/interval)
            energy.num=Math.min(max,energy.num+amount)
            state.rechargeAt+=interval*amount
        }
        if (energy.num>=max) state.rechargeAt=0
        return state.rechargeAt
    }
    const piece = (id,guid,num=1)=>({id,guid,num,end_time:0,gitemid:++state.serial,state:0,type:0})
    function http(key,body) {
        calls.push(key)
        const param=body?.param||{}
        const ok=data=>({code:200,time:now(),data,msg:''})
        if (key !== 'login' && body?.token!==token) return {code:401,msg:'请先登录本地试玩'}
        const {items,line,maps,menus,grids,store}=state
        switch(key){
            case 'login': return ok({items,line,boxs:[],role_id:1,role:{
                level:state.level,role_id:1,stage:1,guide:String(state.guide),guide_trigger:state.trigger,guide_action:'',
                times:state.times,login:1,effect_mode:0,ad:0,new_role:state.guide===1?0:1,order_id:menus[0]?.id||0,line_task_version:0
            },token,servers:[{url:endpoint,load:0}],maps:[],generators:[],new_reward:0})
            case 'stage':{
                const target=products.get(param.id)
                const levels=[...state.discovered].map(id=>products.get(id))
                    .filter(v=>v && v.series===target?.series && v.subseries===target?.subseries).map(v=>v.level)
                return ok({max_level:Math.max(0,...levels)})
            }
            case 'stage/enter':return ok({maps,grids,items,store,store_count:5})
            case 'stage/enterinfo':return ok({menus,items,bag_count:0,bag_id:0,card_bag_count:0,card_id:0,
                air_drop:0,air_end_time:0,air_tag:0,good_feedback:0,max_good_feedback:0,pending:[],show_bag:[],
                bubble_count:0,build_count:0,first_enter:0,task_reward:[],heatfire_tag:0,heatfire_count:0,heatfire_end_time:0})
            case 'task/menu':return ok({menus,left_time:0,build:false})
            case 'task/line':return ok(line)
            case 'task/info':return ok({show:[],task:[],point:0,reward:[]})
            case 'shop/show':return ok({shop:[],shop_conf:[]})
            case 'shop/giftinfo':return ok({gift:[]})
            case 'onhook/dailyshareinfo':return ok({count:0,reward_count:0,total_day:0,share_tag:0,
                share_role_id:0,owner_role_id:1,share_index:0,daily:[],reward:[]})
            case 'role/store':return ok({store,store_count:5})
            case 'role/heartbeat':return ok({items,ad:0,power_time:recharge()})
            case 'development/get':return ok({area:1,model:1,show:state.builds,mini_area:[],long_id:0,long_tag:0})
            case 'development/buybuilding':{
                const result=construct(param)
                return result?ok(result):{code:400,msg:'请核对当前主线建筑与动物币'}
            }
            case 'role/guide':{
                const id=Number(param.guide)
                if (id===state.guide) state.guide=next(id)
                return ok({next:String(state.guide)})
            }
            case 'role/guidetrigger':
                if (!state.trigger.includes(param.id)) state.trigger.push(param.id)
                return ok({id:param.id})
            case 'role/dayrefresh':return ok({bubble_count:0,build_count:0,ad:0})
            case 'role/subscribemsg':case 'role/report':case 'role/done':case 'clientreport':return ok({})
            default:failures.push(key);return {code:400,msg:'本地试玩暂不支持此操作'}
        }
    }
    function merge({source,dest}) {
        const a=byId(source), b=byId(dest)
        const upgrade=itemInfo.find(row=>row.id===a?.id)?.update
        if (!a||!b||a===b||a.id!==b.id||!upgrade||grid(a.guid).mask||grid(b.guid).mask>1) throw Error('无法合成')
        const generator=generators.find(row=>row.id===upgrade)
        const result=piece(upgrade,b.guid,generator?.ttl_amount||1)
        if (generator) {
            const building=state.builds.find(v=>v.id===generator.series)
            if (building) building.level=Math.max(building.level,generator.level)
        }
        state.maps=state.maps.filter(x=>x!==a&&x!==b)
        state.maps.push(result)
        state.discovered.add(result.id)
        grid(b.guid).mask=0
        const [y,x]=board.find(r=>r.id===b.guid).pos.split('-').map(Number)
        for (const row of board) {
            const [yy,xx]=row.pos.split('-').map(Number)
            if (Math.abs(yy-y)+Math.abs(xx-x)===1 && grid(row.id).mask===2) grid(row.id).mask=1
        }
        const rule=guides.find(v=>v.id===state.guide)
        if (rule?.cate===5 && rule.value===a.id) state.guide=next(state.guide)
        receipts.push({route:'Merge',from:a.guid,to:b.guid,before:a.id,after:result.id,remaining:state.maps.length})
        return {show_maps:[result],maps:[{...a,guid:0},{...b,guid:0},result],guide:state.guide}
    }
    function generate({id,source,dest}) {
        const cell=byCell(source)
        const spec=generators.find(row=>row.id===id)
        const product=spec?.['chess'+state.times]?.[0]?.id
        const energy=item(10003)
        if (!cell||cell.id!==id||!product||cell.num<1||energy.num<state.times||grid(source).mask||
            grid(dest)?.mask!==0||byCell(dest)) throw Error('无法生成')
        cell.num--
        energy.num-=state.times
        recharge()
        const result=piece(product,dest)
        state.maps.push(result)
        state.discovered.add(result.id)
        receipts.push({route:'Build',source,dest,after:result.id,power:energy.num})
        return {show_maps:[cell,result],maps:[cell,result],guide:state.guide}
    }
    function complete({id,chess}) {
        const menu=state.menus.find(row=>row.guid===id)
        const used=chess.split(',').map(key=>byId(Number(key)))
        if (!menu||used.length!==menu.bills.length||new Set(used).size!==used.length||
            used.some(v=>!v||grid(v.guid).mask!==0)||
            menu.bills.map(v=>v.bill_id).sort().join()!==used.map(v=>v.id).sort().join()) throw Error('订单不符')
        state.maps=state.maps.filter(v=>!used.includes(v))
        award(menu.show_reward)
        state.menus=orderAt(orders.find(v=>v.id===id)?.next)
        const rule=guides.find(v=>v.id===state.guide)
        if (rule?.cate===2 && rule.id!==10 && rule.value===id) state.guide=next(state.guide)
        receipts.push({route:'MenuReward',order:id,coins:item(10002).num})
        return {show:menu.show_reward,maps:used.map(v=>({...v,guid:0})),menus:state.menus,guide:state.guide}
    }
    function business(route,body) {
        const decode=type=>numbers(P['decodeC2S_'+type+'_Req'](body))
        const encode=(type,value)=>P['encodeS2C_'+type+'_Res'](longs(value))
        switch(route) {
            case 'Login':
                if (P.decodeC2S_EnterGame_Req(body).token!==token) throw Error('无效试玩会话')
                return P.encodeS2C_EnterGame_Res({result:'ServerSuccess',config})
            case 'Ping':return P.encodeS2C_Pong_Res({time:long(now())})
            case 'ActivityGet':return P.encodeS2C_ActivityGet_Res({show:[],activity_info:[]})
            case 'GiftInfo':return P.encodeS2C_GiftInfo_Res({gift:[]})
            case 'GiftTrigger':return P.encodeS2C_GiftTrigger_Res({gift:[]})
            case 'GiftInfiniteInfo':return P.encodeS2C_GiftInfiniteInfo_Res({})
            case 'Merge':return encode('StageMerge',merge(decode('StageMerge')))
            case 'Build':return encode('StageBuild',generate(decode('StageBuild')))
            case 'MenuReward':return encode('TaskMenuReward',complete(decode('TaskMenuReward')))
            case 'LineReward':return encode('TaskLineReward',claimLine(decode('TaskLineReward')))
            case 'Move':{
                const {source,dest}=decode('StageMove'), a=byId(source), b=byCell(dest)
                if (!a||grid(a.guid).mask||grid(dest)?.mask!==0) throw Error('目标不可用')
                if (b) b.guid=a.guid
                a.guid=dest
                return encode('StageMove',{show_maps:b?[a,b]:[a],maps:b?[a,b]:[a]})
            }
            default:throw Error('本地试玩未提供此接口')
        }
    }
    function message(bytes,send) {
        if (bytes==='M') return send('A')
        const {request,route,id,body}=parse(bytes)
        calls.push('ws/'+route)
        if (route==='_OnNamespaceConnect') return
        const packet={type:'PacketResponse',requestID:id,route}
        const previous=['Build','Move','Merge','MenuReward','LineReward'].includes(route)?state.maps.map(v=>({...v})):null
        try {
            const result=business(route,body)
            if (previous) {
                const gone=previous.filter(v=>!byId(v.gitemid)).map(v=>({...v,guid:0}))
                const changed=state.maps.filter(v=>!previous.some(p=>v.gitemid===p.gitemid && v.guid===p.guid && v.num===p.num))
                const change={request_id:id,server_seq:++state.seq,maps:[...gone,...changed]}
                if (route==='Build'||route==='MenuReward'||route==='LineReward') change.items=state.items
                if(route==='MenuReward') change.menus=state.menus
                const body=P.encodeS2C_StatePatch_Notify(longs(change))
                send(frame('','StatePatch',{type:'PacketPush',route:'StatePatch',body}))
            }
            if (route==='Ping') send(frame('','Pong',{...packet,route:'Pong',body:result}))
            else send(frame(request,route,{...packet,body:result}))
        } catch (error) {
            failures.push('ws/'+route)
            send(frame(request,route,{...packet,code:long(400),msg:'本地试玩暂不支持此操作'}))
        }
    }
    return {http,message,calls,failures,receipts,state}
}
export async function attach(page) {
    const session=createSession()
    await page.route(endpoint+'/koigame/merge/**',async route=>{
        const req=route.request()
        const key=new URL(req.url()).pathname.slice('/koigame/merge/'.length)
        const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type'}
        if (req.method()==='OPTIONS') return route.fulfill({status:204,headers})
        if (req.method()!=='POST') return route.abort()
        await route.fulfill({headers,json:session.http(key,req.postDataJSON())})
    })
    await page.routeWebSocket(socketUrl,ws=>ws.onMessage(bytes=>session.message(bytes,data=>ws.send(data))))
    return session
}
