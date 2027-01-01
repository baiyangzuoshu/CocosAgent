'use strict'
const assert = require('node:assert/strict')
const create = require('../packages/gamebox-sdk/services.js')
const store = new Map()
const storage = {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
const base = {storage,platform:{menu:()=>1,safe:()=>2},random:()=> 'test-user'}
const abort = new AbortController()
const open = (sdk,id='puzzle') => sdk.services({id},{signal:abort.signal,exit:async()=>true})
async function test(){
    const sdk=create(base), x=open(sdk)
    x.storage.setItem('points','3')
    assert.equal(open(create(base)).storage.getItem('points'),'3')
    for (const other of [open(sdk,'second'),open(create({...base,user:'another'})),open(create({...base,environment:'test'}))])
        assert.equal(other.storage.getItem('points'),null)
    const c = x.checkpoint
    c.save('round1',{stage:1})
    assert.deepEqual(open(create(base)).checkpoint.read().value,{stage:1})
    assert.throws(()=>c.settle('other',{}),/检查点/)
    assert.equal(c.settle('round1',{coins:10}),true)
    assert.equal(c.settle('round1',{coins:20}),false)
    assert.equal(c.save('round1',{}),false)
    assert.equal(c.read(),null)
    assert.equal(c.progress().coins,10)
    c.save('round2',{stage:2})
    const key = [...store.keys()].find(k=>k.endsWith('/puzzle') && k.startsWith('gb/v1/local/test-user/'))
    const raw = JSON.parse(store.get(key))
    raw.current.seq='damaged'
    store.set(key,JSON.stringify(raw))
    assert.deepEqual(c.progress(),{coins:10})
    const migrate=open(sdk,'upgraded').checkpoint
    migrate.save('one',{stage:1})
    migrate.settle('one',{coins:7})
    migrate.save('two',{stage:2})
    assert.throws(()=>migrate.migrate(2,()=>{throw Error('格式错误')}),/格式错误/)
    assert.throws(()=>migrate.migrate(2,()=>({progress:{},checkpoint:null})),/保留检查点/)
    assert.equal(migrate.read().value.stage,2)
    assert.equal(migrate.migrate(2,(from,{progress,checkpoint})=>{
        assert.equal(from,1)
        return {progress:{wallet:progress.coins},checkpoint:{level:checkpoint.stage}}
    }),true)
    const reloaded=open(create(base),'upgraded').checkpoint
    assert.equal(reloaded.migrate(2,()=>assert.fail('重复迁移')),false)
    assert.throws(()=>reloaded.migrate(1,()=>{}),/更新的游戏版本/)
    assert.equal(reloaded.read().runId,'two')
    assert.equal(reloaded.read().value.level,2)
    assert.equal(reloaded.progress().wallet,7)
    assert.equal(reloaded.settle('one',{}),false)
    assert.equal(x.platform.getSafeArea(),2)
    assert.equal(x.platform.getMenuButtonRect(),1)
    const y = open(create({...base,providers:{local:async()=>({n:1})}}))
    const request = y.data.request('status')
    abort.abort()
    await assert.rejects(request,{name:'AbortError'})
    assert.throws(()=>x.storage.setItem('points','4'),{name:'AbortError'})
    console.log('PASS GameBox M4 · 游客、环境、分区、重开、版本迁移、快照恢复、结算防重、过期响应和安全区接口')
}
test().catch(err=>{ console.error(err);process.exitCode=1 })
