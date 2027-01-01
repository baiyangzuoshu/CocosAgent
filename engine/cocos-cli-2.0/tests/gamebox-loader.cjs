'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const createLoader=require('../packages/gamebox-core/loader.js')

// 控制引擎的回调顺序，不加载可执行的第三方脚本。
async function main() {
    const digest=b=>createHash('sha256').update(Buffer.from(b)).digest('hex')
    const engine={version:'2.4.15',sha256:'e'.repeat(64)}
    const data={id:'sample',version:'1.0.0',orientation:'portrait',resolution:[480,800],textures:{}}
    const config={name:data.id,debug:false,deps:[],redirect:[],uuids:['sample-id']}
    const files={'config.json':JSON.stringify(config),'index.js':'registration'}
    files['manifest.json']=JSON.stringify({api:1,target:'bundle',engine,game:data,textures:0,
        files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,{sha256:digest(v)}]))})
    const game={...data,sha256:digest(files['manifest.json'])}
    const state={mode:'broken',seen:0,released:0}
    const fetchFile=async url=>{
        const key=url.split('/').pop()
        return new Response(state.mode==='broken'&&key==='config.json'?'{}':files[key])
    }
    let active,finish
    const manager={
        assets:new Map(), getBundle(){return active},
        removeBundle(pkg){assert.equal(pkg,active);active=undefined},
        loadBundle(url,options,done){
            state.seen++
            const def={...data,api:1,create(){}}
            if(state.mode==='invalid')loader.register({...def,id:'different'})
            else if(!loader.read().versions)loader.register(def)
            active={name:state.mode==='wrong'?'other':data.id,
                load(name,cls,cb){cb(null,{json:state.mode==='identity'?{...data,version:'2.0.0'}:data})},
                releaseAll(){state.released++}}
            if(state.mode==='delay')finish=()=>done(null,active)
            else done(null,active)
        }
    }
    const loader=createLoader({cc:{assetManager:manager,ENGINE_VERSION:engine.version},
        origin:'http://127.0.0.1',engine:engine.sha256,fetchFile,digest})
    const load=(signal=new AbortController().signal)=>loader.acquire(game,signal)
    await assert.rejects(load(),/摘要不匹配/)
    assert.equal(state.seen,0)
    for(const [mode,error] of [['invalid',/注册失败/],['wrong',/意外的包/],['identity',/分辨率不匹配/]]){
        state.mode=mode
        await assert.rejects(load(),error)
        assert.equal(active,undefined)
        assert.equal(loader.read().active,undefined)
    }
    state.mode='delay'
    const cancel=new AbortController()
    const delayed=load(cancel.signal)
    await new Promise(done=>setImmediate(done))
    await assert.rejects(load(),/尚未释放/)
    cancel.abort()
    finish()
    await assert.rejects(delayed,{name:'AbortError'})
    assert.equal(active,undefined)
    state.mode='ok'
    const pkg=await load()
    assert.equal(pkg.data.id,game.id)
    assert.throws(()=>pkg.url('assets/../game'),/未登记/)
    pkg.release();pkg.release();pkg.verifyReleased()
    assert.equal(loader.read().scripts,1)
    assert.equal(state.released,5)
    assert.equal(active,undefined)
    console.log('GameBox loader · 摘要、错包、注册、取消、回收、重进通过')
}
main().catch(e=>{console.error(e);process.exitCode=1})
