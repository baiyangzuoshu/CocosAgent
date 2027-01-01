const {isolated,random}=require('./skynet.cjs')
const assert=require('node:assert/strict')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs')
const path=require('node:path')
const server=path.resolve(__dirname,'../server')
isolated(async({client,dir,stop,start,url})=>{
    const a=client(),b=client()
    const village=await a.register('竹林')
    await b.register('松谷')
    const key=random()+random()
    const proc=spawn('python',['-u','ops.py','--db',path.join(dir,'isolated.sqlite'),'--port','0'],{
        windowsHide:true,cwd:server,env:{...process.env,LOOTERS_ADMIN_KEY:key},stdio:['ignore','pipe','inherit']})
    try{
        const root=(await Promise.race([once(proc.stdout,'data').then(([data])=>data.toString().trim()),
            once(proc,'exit').then(()=>{throw Error('admin not available')})]))
        const admin=async(op,data={},status=200,auth=key,origin=root.slice(0,-1))=>{
            const r=await fetch(root+op,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+auth,
                'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(5000)})
            assert.equal(r.status,status,op)
            return r.json()
        }
        assert.match(await (await fetch(root)).text(),/运营管理/)
        await admin('status',{},401,'bad')
        await admin('status',{},403,key,'https://example.invalid')
        assert.equal((await admin('status')).counts.players,2)
        const ticket={player:village.id,ticket:'QA-0001',amount:18}
        await admin('grant',{...ticket,amount:501},400)
        await admin('grant',ticket)
        await admin('grant',ticket,409)
        const grant=(await a.send('sync')).grants[0].id
        await b.send('claimGrant',{grant},true)
        assert.equal((await a.send('claimGrant',{grant})).player.gems,518)
        await a.send('claimGrant',{grant},true)
        const name=(await admin('backup')).details
        const db=path.join(dir,'backups',name)
        const report=JSON.parse(execFileSync('python',['world.py','status','--db',db],{cwd:server,windowsHide:true}))
        assert.equal(report.integrity,'ok')
        assert.equal(report.players,2)
        assert.equal((await admin('status')).changes.length,2)
        assert.equal((await fetch(url+'/ops.html')).status,404)
        await stop();await start()
        const resumed=await a.login()
        assert.equal(resumed.player.gems,518)
        assert.equal(resumed.grants.length,0)
        await a.send('claimGrant',{grant},true)
        await stop()
        const copy=path.join(dir,'restored.sqlite')
        fs.copyFileSync(db,copy,fs.constants.COPYFILE_EXCL)
        await start(copy)
        const restored=await a.login()
        assert.equal(restored.player.gems,518)
        assert.deepEqual(restored.grants,[])
        await a.send('claimGrant',{grant},true)
        assert.equal((await b.login()).player.gems,500)
        console.log('PASS operator auth, transaction, audit, duplicate, isolation, backup, restart and separate restored server')
        fs.writeFileSync(path.join(__dirname,'../.cocos/operations.json'),JSON.stringify({
            auth:true,origin:true,scope:true,duplicateRejected:true,restart:true,restoreAndLogin:true,backup:report},null,2))
    }finally{
        if(proc.exitCode==null){const close=once(proc,'close');proc.kill();await close}
    }
}).catch(e=>{console.error(e);process.exitCode=1})
