// Exercise the real wire protocol, including retries and a process restart.
// All players are new local sessions in a unique throwaway directory.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {listen,endpoint,socketUrl} from './skynet-host.mjs'
import {P,packet,numbers,longs} from './client-protocol.mjs'
import {orders} from './skynet-orders.mjs'

const require=createRequire(import.meta.url)
const chain=new URL('../../../.local/toolchain.json',import.meta.url)
const playwright=existsSync(chain)&&JSON.parse(readFileSync(chain)).playwright||'playwright'
const core=createRequire(require.resolve(playwright+'/package.json')).resolve('playwright-core/package.json')
const {ws:Socket}=require(resolve(dirname(core),'lib/utilsBundle.js'))
const api=endpoint+'/koigame/merge/'
const sockets=new Set()
const report={transport:'native-skynet',checks:[]}
const passed=message=>{report.checks.push(message);console.log('PASS',message)}
let host
async function post(user,key,param={},code=200) {
    const res=await fetch(api+key,{
        method:'POST', headers:{origin:endpoint,'Content-Type':'application/json',cookie:user.cookie||''},
        body:JSON.stringify({param,token:user.token}),signal:AbortSignal.timeout(30000)
    })
    assert.equal(res.status,200,key)
    const result=await res.json()
    assert.equal(result.code,code,key)
    if(key==='login'){
        user.cookie=res.headers.get('set-cookie').split(';')[0]
        user.token=result.data.token
        assert.ok(result.data.servers[0].url===endpoint)
    }
    return result.data
}
function wire(id,route,body) {
    return Buffer.concat([Buffer.from('$'+id+';default;;'+route+';0;0;'),
        P.encodeSocketPacket({requestID:String(id),type:'PacketRequest',body})])
}
const req=(key,data)=>P['encodeC2S_'+key+'_Req'](longs(data))
async function connect(user){
    const ws=new Socket(socketUrl,{headers:{cookie:user.cookie,origin:endpoint},handshakeTimeout:30000})
    sockets.add(ws)
    const inbox=[]
    let notify
    ws.on('message',(data,binary)=>{inbox.push(binary?packet(data):data.toString());notify?.()})
    const receive=async()=>{
        if(!inbox.length)await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('WebSocket timed out')),30000)
            notify=()=>{clearTimeout(timeout);notify=null;resolve()}
        })
        return inbox.shift()
    }
    await once(ws,'open')
    ws.send('M')
    assert.ok((await receive())==='A')
    return async function send(id,route,body,code=0,fragment=false) {
        const data=wire(id,route,body)
        if(fragment){
            ws.send(data.subarray(0,11),{fin:false})
            ws.send(data.subarray(11),{fin:true})
        }else ws.send(data)
        let response=await receive(),patch
        if(response.type==='PacketPush'){
            assert.equal(response.route,'StatePatch')
            patch=numbers(P.decodeS2C_StatePatch_Notify(response.body))
            assert.equal(patch.request_id,String(id))
            response=await receive()
        }
        assert.equal(response.type,'PacketResponse')
        assert.equal(response.requestID,String(id))
        assert.equal(response.code,code,route)
        assert.equal(response.route,!code&&route==='Ping'?'Pong':route)
        if(code)assert.equal(patch,undefined)
        return {response,patch}
    }
}
async function signin(user,id=1) {
    const send=await connect(user)
    const {response}=await send(id,'Login',P.encodeC2S_EnterGame_Req({token:user.token}),0,true)
    const login=numbers(P.decodeS2C_EnterGame_Res(response.body))
    assert.equal(login.result,'ServerSuccess')
    assert.ok(login.config.bubble.length>0)
    return send
}
const cell=(board,guid)=>board.maps.find(v=>v.guid===guid)
const power=board=>board.items.find(v=>v.id===10003).num
const snapshot=user=>post(user,'stage/enter')

try {
    host=await listen()
    const a={},b={},param={openid:'测试玩家🐾'}
    assert.equal((await fetch(endpoint+'/server/config')).status,404)
    assert.equal((await fetch(api+'login',{method:'POST',headers:{origin:'null'}})).status,403)
    await Promise.all([post(a,'login',param),post(b,'login',param)])
    assert.ok(a.token!==b.token && a.cookie!==b.cookie)
    await post({...a,token:b.token},'stage/enter',{},401)
    const pending=await connect(a)
    await pending(1,'Login',P.encodeC2S_EnterGame_Req({token:b.token}),401)
    await pending(2,'Move',req('StageMove',{source:1,dest:1}),401)
    passed('来源、静态文件白名单、同名玩家隔离和双通道鉴权')
    const send=await signin(a)
    const pong=await send(2,'Ping',new Uint8Array())
    assert.equal(pong.response.prefix,'')
    assert.ok(numbers(P.decodeS2C_Pong_Res(pong.response.body)).time>0)
    passed('分段 WebSocket、原客户端解码配置与心跳')
    const initial=await snapshot(a)
    assert.equal(initial.maps.length,63)
    const source=cell(initial,23).gitemid
    await send(3,'Merge',req('StageMerge',{source,dest:source}),400)
    await send(4,'Move',req('StageMove',{source,dest:32}),400)
    await send(5,'MenuReward',req('TaskMenuReward',{id:1,chess:String(source)}),400)
    await post(a,'development/buybuilding',{area:1,id:64,task_id:10001},400)
    await post(a,'development/buyarea',{},400)
    await post(a,'task/info',{},400)
    await post(a,'task/reward',{id:1},400)
    await post(a,'role/times',{level:8},400)
    await post(a,'development/upgrade',{building_id:83,task_id:10001},400)
    await post(a,'development/savebuilding',{building_id:83,x:-1,y:79,area:1},400)
    assert.deepEqual(await snapshot(a),initial)
    passed('拒绝自身合成、锁格移动、错单和余额不足的建造，失败无扣减')
    const merge=req('StageMerge',{source,dest:cell(initial,30).gitemid})
    if(process.platform==='win32'){
        // Hold a read-only handle without FILE_SHARE_DELETE in this test's
        // own save directory. Verify that a failed rename cannot publish a patch.
        const blocker=spawn('python',['-B','-c',
            'from pathlib import Path; files=[p.open("rb") for p in Path(".").glob("*.json")]; assert len(files)==2; print("ready",flush=True); input()'],
            {cwd:host.folder,windowsHide:true,stdio:['pipe','pipe','inherit']})
        try {
            const [ready]=await once(blocker.stdout,'data',{signal:AbortSignal.timeout(10000)})
            assert.equal(ready.toString().trim(),'ready')
            await send(6,'Merge',merge,503)
            assert.deepEqual(await snapshot(a),initial)
        } finally {
            if(blocker.exitCode===null && blocker.pid){
                const stopped=once(blocker,'exit')
                blocker.stdin.end('\n')
                await stopped
            }
        }
        passed('存档被只读句柄占用时拒绝提交，不发推送，允许原请求重试')
    }
    const first=await send(6,'Merge',merge)
    assert.equal(first.patch.server_seq,1)
    assert.equal(first.patch.maps.filter(v=>v.guid===0).length,2)
    const duplicate=await send(6,'Merge',merge)
    assert.deepEqual(duplicate.patch,first.patch)
    await send(6,'Merge',req('StageMerge',{source,dest:source}),409)
    const after=await snapshot(a)
    assert.equal(after.maps.length,62)
    assert.equal(cell(after,30).id,21002)
    assert.deepEqual(await snapshot(b),initial)
    const reconnect=await signin(a,7)
    await send(8,'Ping',new Uint8Array(),401)
    assert.deepEqual((await reconnect(6,'Merge',merge)).patch,first.patch)
    passed('重复请求重放、冲突拒绝、断线重连、旧连接失效和玩家状态独立')
    const stage=async (id,route,data)=>reconnect(id,route,req('Stage'+route,data))
    await stage(8,'Merge',{source:cell(after,30).gitemid,dest:cell(after,31).gitemid})
    const board=await snapshot(a)
    await stage(9,'Merge',{source:cell(board,31).gitemid,dest:cell(board,32).gitemid})
    const build={id:21004,source:32,dest:23}
    const created=await stage(10,'Build',build)
    assert.equal(created.patch.server_seq,4)
    await reconnect(11,'Build',req('StageBuild',build),400)
    const built=await snapshot(a)
    assert.equal(power(built),99)
    const item=cell(built,23).gitemid
    await reconnect(12,'PutIn',req('RolePutIn',{item,source:23}))
    assert.equal((await post(a,'role/store')).store[0].gitemid,item)
    await reconnect(13,'PullOut',req('RolePullOut',{item,dest:30}))
    await stage(14,'Move',{source:item,dest:23})
    await stage(15,'Sell',{source:23,id:31101})
    await stage(16,'Recall',{dest:23})
    const saved=await snapshot(a)
    assert.deepEqual(saved,built)
    passed('生产扣体力、目的格校验、仓库存取、移动、出售和撤销')
    const folder=host.folder, oldToken=a.token
    for(const socket of sockets)socket.terminate()
    await host.close()
    host=await listen(folder)
    await post(a,'login',param)
    assert.ok(a.token!==oldToken)
    await post({...a,token:oldToken},'stage/enter',{},401)
    assert.deepEqual(await snapshot(a),saved)
    const resumed=await signin(a)
    const next=await resumed(2,'Build',req('StageBuild',{...build,dest:30}))
    assert.equal(next.patch.server_seq,10)
    assert.equal(power(await snapshot(a)),98)
    const map=await post(a,'development/get')
    const cafe=map.show.find(v=>v.id===1)
    assert.equal(cafe.level,4)
    const moved=await post(a,'development/savebuilding',{building_id:cafe.gitemid,x:77,y:83,area:1})
    assert.equal(moved.show[0].x,77)
    await post(a,'development/savebuilding',{building_id:cafe.gitemid,x:cafe.x,y:cafe.y,area:1})
    assert.deepEqual(await post(a,'development/get'),map)
    passed('合成后的餐车等级、地图坐标保存和复原')
    passed('重启原生进程后按浏览器会话恢复棋盘、轮换令牌并延续序号')
    const login=()=>post(b,'login',param)
    const other=await login()
    assert.deepEqual(other.role.guide_trigger,[])
    report.continuation=await orders({post:(...args)=>post(b,...args),send:await signin(b),req,passed,login})
    report.pass=true
    report.native=host.log
    const path=folder+'-protocol.json'
    writeFileSync(path,JSON.stringify(report,null,2)+'\n')
    console.log(path)
} finally {
    for(const socket of sockets)socket.terminate()
    await host?.close()
}
