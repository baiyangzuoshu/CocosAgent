// Only starts disposable local servers. No remote target parameter.
const {isolated}=require('./skynet.cjs')
const fs=require('node:fs')
const path=require('node:path')
const {performance,monitorEventLoopDelay}=require('node:perf_hooks')
const assert=require('node:assert/strict')
const users=Number(process.argv[2]||24),rounds=Number(process.argv[3]||40)
assert.ok(Number.isInteger(users)&&users>0&&users<=80&&Number.isInteger(rounds)&&rounds>0&&rounds<=300)
require('./simulation.cjs')
isolated(async({client,stop,start,url})=>{
    const health=await (await fetch(url+'/health')).json()
    assert.deepEqual(health,{engine:'skynet',version:2,rules:5})
    const accounts=Array.from({length:users},()=>client())
    const report={health,users,rounds,platform:process.platform,arch:process.arch,phases:{}}
    const phase=async(name,n,op)=>{
        const timings=[],errors=[],failureTypes={}
        const stalls=monitorEventLoopDelay({resolution:20})
        stalls.enable()
        const start=performance.now()
        await Promise.all(accounts.map(async(c,i)=>{
            for(let r=0;r<n;r++){
                const t=performance.now()
                try{await op(c,i,r)}catch(e){
                    // Classify without serializing requests, responses or account data.
                    const code=e.cause?.code||e.code||e.name||'unknown'
                    failureTypes[code]=(failureTypes[code]||0)+1
                    errors.push(String(e.message).slice(0,96))
                }
                timings.push(performance.now()-t)
            }
        }))
        const elapsed=performance.now()-start
        stalls.disable()
        timings.sort((a,b)=>a-b)
        const at=p=>Math.round(timings[Math.ceil(timings.length*p)-1]*10)/10
        const results={requests:timings.length,failed:errors.length,failureTypes,
            eventLoopMaxMs:Math.round(stalls.max/1e5)/10,elapsedMs:Math.round(elapsed),
            p50:at(.5),p95:at(.95),p99:at(.99),max:at(1),rps:Math.round(10000*timings.length/elapsed)/10}
        report.phases[name]=results
        console.log(name,JSON.stringify(results))
        if(errors.length)fs.writeFileSync(path.join(__dirname,'../.cocos/load-failed-'+Date.now()+'.json'),JSON.stringify(report,null,2))
        assert.equal(errors.length,0,errors[0])
    }
    await phase('register',1,(c,i)=>c.register('本地压测'+i))
    await phase('sync_and_write',rounds,async(c,i,r)=>{
        const value=await (r%4===0?c.send('toggle',{key:'sound'}):c.send('sync'))
        assert.equal(value.player.name,'本地压测'+i)
        assert.equal(value.player.sound,Math.floor(r/4)%2===1)
    })
    await stop();await start()
    await phase('relogin',1,async c=>{
        const p=(await c.login()).player
        assert.equal(p.sound,Math.ceil(rounds/4)%2===0)
    })
    await phase('prepare',1,async c=>{
        const data=require('../public/game.json')
        const p=(await c.send('sync')).player
        const {Village}=require('../.cocos/model/model.js')
        const spot=new Village(data,p).site(300,{x:22,y:25})
        const id=(await c.send('place',{t:300,...spot})).player.uid
        await c.send('hurry',{id})
        await c.send('drill')
        await c.send('start',{level:0})
    })
    await phase('finish',1,async c=>{
        const orders=Array.from({length:5},()=>[0,7,16.5,19.5])
        const m=(await c.send('finish',{orders,ticks:3600})).player.reports[0]
        assert.equal(m.stars,3)
    })
    const output=path.join(__dirname,'../.cocos/load.json')
    if(fs.existsSync(output)){
        const last=JSON.parse(fs.readFileSync(output,'utf8'))
        if(last.health?.rules===health.rules&&last.users===users&&last.rounds===rounds)
            fs.copyFileSync(output,path.join(__dirname,'../.cocos/load-previous.json'))
    }
    fs.writeFileSync(output,JSON.stringify(report,null,2))
}).catch(e=>{console.error(e);process.exitCode=1})
