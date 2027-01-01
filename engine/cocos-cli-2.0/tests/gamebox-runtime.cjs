'use strict'
const assert = require('node:assert/strict')
const create = require('../packages/gamebox-core/runtime.js')
const game = { id:'puzzle', version:'1.0.0', resolution:[700,1200] }
const next = () => new Promise(resolve => setImmediate(resolve))
function harness(load, show) {
    let paused = false, ids = {Builtin:1}, names = {Root:1}
    const cc = {
        js: {
            get _registeredClassIds() { return {...ids} }, set _registeredClassIds(v) { ids = v },
            get _registeredClassNames() { return {...names} }, set _registeredClassNames(v) { names = v }
        },
        director:{ pause() { paused=true }, resume() { paused=false }, isPaused:()=>paused }
    }
    const calls = [], event = new EventTarget()
    let session, released = 0, failure
    const texture = {width:1,height:1,refCount:0,decRef(){ this.refCount-- }}
    const runtime = create({
        cc,frame:next,services:()=>({}),show:show || (async () => { calls.push('mount') }),
        lobby:async () => { calls.push('lobby') },
        async acquire(current,signal) {
            await load?.(signal)
            return {
                data:current,
                definition:{ ...current,api:1,create(ctx) {
                    session = ctx
                    assert.deepEqual(ids,{Builtin:1})
                    assert.deepEqual(names,{Root:1})
                    names.SameClass = ids.Collision = ctx
                    ctx.lifecycle({
                        async init() {
                            calls.push('init')
                            ctx.on(event,'press',()=>calls.push('press'))
                            ctx.timeout(()=>calls.push('stale'),5000)
                            const asset = await ctx.texture('x')
                            asset.refCount++
                            ctx.defer(()=>ctx.drop(asset))
                        },
                        enter:()=>calls.push('enter'),pause:()=>calls.push('pause'),resume:()=>calls.push('resume'),
                        async exit() { calls.push('save'); if (failure==='save') throw new Error('disk') },
                        destroy:()=>calls.push('destroy')
                    })
                    ctx.defer(()=>{ if(failure==='dispose') throw new Error('dispose') })
                    return ctx.start({})
                }},
                texture:async()=>texture,
                async release(){ released++;calls.push('release') }
            }
        }
    })
    return {runtime,cc,calls,press:()=>event.dispatchEvent(new Event('press')),
        stale:()=>session.guard(()=>calls.push('stale')),released:()=>released,fail:value=>failure=value}
}
async function test() {
    const x = harness(), r = x.runtime
    const open = r.enter(game)
    assert.equal(await r.enter(game),false)
    assert.equal(await open,true)
    x.press()
    const stale = x.stale()
    r.pause('menu')
    r.pause('visibility')
    r.resume('menu')
    assert.ok(x.cc.director.isPaused())
    r.resume('visibility')
    assert.equal(x.cc.director.isPaused(),false)
    x.fail('save')
    await assert.rejects(r.exit(),/disk/)
    assert.equal(r.read().state,'playing')
    assert.equal(x.released(),0)
    x.fail()
    const done = r.exit()
    assert.equal(done,r.exit())
    assert.ok(await done)
    stale()
    x.press()
    assert.deepEqual(x.calls,['init','mount','enter','press','pause','resume','save','save','lobby','destroy','release'])
    assert.equal(r.read().timers,0)
    assert.equal(r.read().dropped,1)
    assert.equal(await r.enter({...game,id:'another'}),true)
    assert.ok(await r.exit())
    assert.equal(x.released(),2)
    const delayed = Promise.withResolvers()
    const y = harness(()=>delayed.promise)
    const entering = y.runtime.enter(game)
    await next()
    const cancel = y.runtime.cancel()
    delayed.resolve()
    assert.deepEqual(await Promise.all([entering,cancel]),[false,false])
    assert.deepEqual(y.calls,['release'])
    assert.equal(y.runtime.read().state,'lobby')
    const half = Promise.withResolvers()
    const m = harness(null,()=>half.promise)
    const starting = m.runtime.enter(game)
    await next()
    m.runtime.exit()
    half.resolve()
    assert.equal(await starting,false)
    assert.deepEqual(m.calls,['init','lobby','destroy','release'])
    const z = harness(null,async()=>{ throw Error('bad scene') })
    await assert.rejects(z.runtime.enter(game),/bad scene/)
    assert.equal(z.runtime.read().state,'lobby')
    assert.equal(z.released(),1)
    x.fail('dispose')
    await r.enter(game)
    await assert.rejects(r.exit(),/dispose/)
    assert.equal(r.read().state,'quarantined')
    assert.equal(x.released(),3)
    assert.equal(await r.enter(game),false)
    console.log('PASS GameBox M2 · 幂等退出、保存重试、暂停原因、回调隔离、取消、同名类、异常清理与隔离')
}
test().catch(err=>{console.error(err);process.exitCode=1})
