// HTTP against a disposable local Skynet. Host and Origin model the TLS proxy.
const {isolated}=require('./skynet.cjs')
const http=require('node:http')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const dir=path.resolve(__dirname,'..')
const sha=s=>createHash('sha256').update(s).digest('hex')
const manifest=fs.readFileSync(path.join(dir,'dist/web/manifest.json'))
const host='village.example.invalid'
const build=sha(manifest).slice(0,16)
process.env.LOOTERS_WEB=path.join(dir,'dist/realms',build)
process.env.LOOTERS_ORIGIN='https://'+host
assert.ok(fs.existsSync(process.env.LOOTERS_WEB))
isolated(async({url,client})=>{
    function request(route,customHost=host,origin=process.env.LOOTERS_ORIGIN){
        return new Promise((resolve,reject)=>{
            const post=route==='/api/game'
            const req=http.request(url+route,{method:post?'POST':'GET',headers:{
                Host:customHost,Origin:origin,'Content-Type':'application/json',
            },timeout:5000},res=>{
                const chunks=[]
                res.on('data',chunk=>chunks.push(chunk))
                res.on('end',()=>resolve({code:res.statusCode,content:Buffer.concat(chunks)}))
            })
            req.on('timeout',()=>req.destroy(Error('timeout')))
            req.on('error',reject)
            req.end(post?'{"op":"sync"}':undefined)
        })
    }
    const health=JSON.parse((await request('/health')).content)
    assert.deepEqual(health,{engine:'skynet',version:2,rules:5})
    const r=await request('/')
    assert.equal(r.code,200)
    assert.ok(r.content.includes('looters-server'))
    const remote=await request('/api/game')
    assert.equal(remote.code,200)
    assert.ok(JSON.parse(remote.content).signedOut)
    assert.equal((await request('/api/game',host,'http://'+host)).code,403)
    assert.equal((await request('/api/game','other.example.invalid')).code,403)
    for(const pathname of ['/ops.html','/ops.py','/config','/data/world.sqlite','/server/config','/backup','/standalone.html']){
        assert.equal((await request(pathname)).code,404,pathname)
    }
    let count=0
    for(const [name,file] of Object.entries(JSON.parse(manifest).files)){
        if(name.startsWith('licenses/')||['index.html','standalone.html'].includes(name))continue
        const res=await request('/'+name)
        assert.equal(res.code,200,name)
        assert.equal(sha(res.content),file.sha256,name)
        count++
    }
    assert.equal((await client().register('部署测试')).player.tutorial,0)
    const report={build,health,assets:count,httpsHeaders:true,privateRoutesRejected:true,tlsTested:false,platform:process.platform}
    fs.writeFileSync(path.join(dir,'.cocos/deployment.json'),JSON.stringify(report,null,2))
    console.log('PASS: isolated reverse proxy header simulation',report)
}).catch(e=>{console.error(e);process.exitCode=1})
