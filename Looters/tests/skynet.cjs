const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {randomBytes}=require('node:crypto')
const {setTimeout:delay}=require('node:timers/promises')
const {createServer}=require('node:net')
const cwd=path.resolve(__dirname,'../server')
const exe=process.platform==='win32'?'.build/skynet.exe':'.build/skynet/skynet'
const random=()=>randomBytes(9).toString('hex')
const base=path.resolve(cwd,'../.cocos')
async function isolated(run){
    fs.mkdirSync(base,{recursive:true})
    const dir=fs.mkdtempSync(path.join(base,'skynet-'))
    const reserve=createServer().listen(0,'127.0.0.1')
    await once(reserve,'listening')
    const port=reserve.address().port
    const url='http://127.0.0.1:'+port
    reserve.close()
    await once(reserve,'close')
    let proc
    async function start(database=path.join(dir,'isolated.sqlite')){
        assert.equal(path.dirname(database),dir)
        proc=spawn(path.resolve(cwd,exe),['config'],{cwd,windowsHide:true,stdio:['ignore','inherit','inherit'],
            env:{...process.env,LOOTERS_DB:database,LOOTERS_PORT:String(port)}})
        proc.on('exit',(code,signal)=>{if(code&&signal==null)console.error('Skynet exited with code',code)})
        for(let i=0;i<300;i++){
            if(proc.exitCode!=null) throw Error('Skynet stopped at startup')
            try{
                const r=await fetch(url+'/health',{signal:AbortSignal.timeout(1500)})
                assert.equal((await r.json()).engine,'skynet')
                return
            }catch{await delay(100)}
        }
        throw Error('Skynet startup timeout')
    }
    async function stop(){
        if(proc && proc.exitCode==null && !proc.signalCode){
            const closed=once(proc,'close')
            proc.kill()
            await closed
        }
    }
    function client(){
        const account=random(),password=random()
        let token='',rev=0
        async function send(op,extra={},negative=false){
            const res=await fetch(url+'/api/game',{method:'POST',headers:{
                'Content-Type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
                body:JSON.stringify({op,rev,...extra}),signal:AbortSignal.timeout(30000)})
            assert.equal(res.status,200)
            const data=await res.json()
            if(negative===false) assert.equal(data.error,undefined,op+' '+(data.error||''))
            else if(negative===true) assert.ok(data.error,'should reject '+op)
            if(data.token) token=data.token
            if(data.rev) rev=data.rev
            return data
        }
        return {account,password,send,register:name=>send('register',{account,password,name}),login:()=>send('login',{account,password})}
    }
    try{await start();await run({url,dir,client,stop,start})}finally{await stop()}
}
module.exports={isolated,random}
async function verify({url,dir,client,stop,start}){
    const a=client(), b=client()
    const r=await a.register('雪原')
    const other=await b.register('河谷')
    assert.notEqual(r.id,other.id)
    const id=r.id
    const initial=r.player
    assert.deepEqual([initial.gold,initial.food,initial.gems,initial.buildings.length],[750,750,500,54])
    assert.ok((await client().send('sync',{},true)).signedOut)
    await b.send('register',{account:a.account,password:b.password,name:'另一个村庄'},true)
    await b.send('login',{account:a.account,password:b.password},true)
    const mine=await a.send('collect',{t:202,gold:9999999})
    assert.equal(mine.player.gold,1000)
    await a.send('place',{t:2,x:21,y:20},true)
    await a.send('place',{t:3,x:8,y:8},true)
    await a.send('save',{player:{gold:9999999}},true)
    await a.send('train',{rev:r.rev,t:1,id:2},true)
    const p=mine.player, data=require('../public/game.json')
    const spot=t=>{
        const n=data.defs[t*100+1].n
        for(let x=4;x<=40-n;x++)for(let y=4;y<=40-n;y++){
            if(!p.buildings.some(k=>{
                const w=data.defs[k.t*100+k.l].n
                return x<k.x+w&&y<k.y+w&&x+n>k.x&&y+n>k.y
            }))return {t,x,y}
        }
        throw Error('no plot')
    }
    const job=await a.send('place',spot(2))
    const barracks=job.player.buildings.at(-1).id
    assert.equal(job.player.food,550)
    assert.equal(job.player.buildings.at(-1).job,'build')
    await a.send('train',{id:barracks,t:1},true)
    await a.send('hurry',{id:barracks})
    for(let i=0;i<3;i++)await a.send('train',{id:barracks,t:1})
    const trained=await a.send('hurry',{id:barracks})
    assert.deepEqual([trained.player.army[1],trained.player.food,trained.player.gems],[3,475,498])
    const concurrent=await Promise.all([a.send('train',{id:barracks,t:1},null),a.send('train',{id:barracks,t:1},null)])
    assert.equal(concurrent.filter(r=>r.error).length,1)
    const queued=concurrent.find(r=>!r.error)
    assert.deepEqual(queued.player.buildings.at(-1).queue,[1])
    await a.send('bonus',{},true)
    await a.send('reward',{index:1},true)
    const last=await a.send('rename',{name:'雪原城'})
    assert.deepEqual((await b.send('sync')).player,other.player)
    await stop()
    await start()
    assert.ok((await a.send('sync',{},true)).signedOut)
    assert.deepEqual((await a.login()).player,last.player)
    assert.deepEqual((await b.login()).player,other.player)
    await a.send('logout')
    assert.ok((await a.send('sync',{},true)).signedOut)
    assert.equal((await a.login()).id,id)
    const same=client()
    await same.send('login',{account:a.account,password:a.password})
    assert.ok((await a.send('sync',{},true)).signedOut)
    const moved=await same.send('move',{id:barracks,...spot(2)})
    assert.equal(moved.player.buildings.at(-1).id,barracks)
    const upgraded=await same.send('upgrade',{id:1})
    assert.equal(upgraded.player.gold,0)
    const stopped=await same.send('cancel',{id:1})
    assert.equal(stopped.player.gold,500)
    const shielded=await same.send('shield',{pack:0})
    assert.ok(shielded.player.shield-shielded.now>=86399)
    await same.send('shield',{pack:0},true)
    await same.send('toggle',{key:'music'})
    const saved=await same.send('buy',{m:'gold',pack:0})
    assert.equal(saved.player.gold,600)
    assert.equal(saved.player.music,false)
    const origin=await fetch(url+'/api/game',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})
    assert.equal(origin.status,403)
    const summary={pass:true,accounts:2,restarted:true,playerIsolation:true,invalidatedOldSession:true,
        rejectedConcurrentWrites:concurrent.filter(x=>x.error).length,queued:queued.player.buildings.at(-1).queue.length,
        goldAfterCancel:stopped.player.gold,goldAfterPurchase:saved.player.gold,foreignOrigin:origin.status}
    fs.writeFileSync(path.join(base,'accounts.json'),JSON.stringify(summary,null,2))
    console.log('OK: native Skynet, isolated accounts, concurrent writes, village economy, rewards, restart and relogin')
}
if(require.main===module) isolated(verify).catch(err=>{console.error(err);process.exitCode=1})
