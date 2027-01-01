'use strict'

// 仅加载纯逻辑模块，游戏页面不包含这些测试。
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')
const { tool } = require('../../../tools/common.cjs')
const ts = tool('typescript')
const modules = new Map()
for (const name of ['maps', 'roster', 'battle', 'progress', 'player', 'local-sdk']) {
    const filename = join(__dirname, '..', 'src', name + '.ts')
    const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    })
    const target = {}
    compileFunction(outputText, ['exports', 'require'], {filename})(target, id => {
        assert.ok(modules.has(id), id)
        return modules.get(id)
    })
    modules.set('./' + name, target)
}
const { Keeper, calendar, market, refillTime } = modules.get('./player')
const { LocalSDK, offers } = modules.get('./local-sdk')
const { heroes, combined, fighter } = modules.get('./roster')
const { Battle } = modules.get('./battle')
const { restore } = modules.get('./progress')
const stamp = new Date(2026, 6, 10, 17, 20).getTime()
const day = i => new Date(2026, 6, 10 + i, 17, 20).getTime()
const copy = v => JSON.parse(JSON.stringify(v))
const rejectsUnchanged = (k, fn, pattern) => {
    const before = copy(k.p)
    assert.throws(fn, pattern)
    assert.deepEqual(copy(k.p), before)
}

// 时间作为纯规则函数的参数。这里不打开网页，也不接触游玩存档。
{
    const old = restore(JSON.stringify({level:2,stars:[3,2,1],sound:false}))
    const k = new Keeper(old.player, stamp, old.stars.filter(Boolean).length)
    assert.equal(old.level, 3)
    assert.equal(k.p.counts.clears, 3)
    assert.equal(k.p.bag.xp, 120)
    assert.equal(k.level, 2)
    assert.deepEqual(k.p.party, [0,1,2])
    const broken = copy(k.p)
    broken.party=[0,0]
    assert.deepEqual(new Keeper(broken, stamp).p.party, [0,1,2])
    const b = new Battle(0)
    const legacy = b.snapshot()
    delete legacy.guards
    delete legacy.paid
    legacy.cleared=1
    assert.equal(new Battle(0,legacy).paid,true)
    assert.deepEqual(new Battle(0,legacy).guards,[])
}
{
    const k = new Keeper(undefined,stamp)
    for(let i=0;i<10;i++) k.stamina(stamp)
    assert.equal(k.p.bag.energy, 0)
    rejectsUnchanged(k, ()=>k.stamina(stamp), /体力不足/)
    k.refresh(stamp+refillTime-1)
    assert.equal(k.p.bag.energy, 0)
    k.refresh(stamp+refillTime)
    assert.equal(k.p.bag.energy, 1)
    const recovered = new Keeper(copy(k.p),stamp+5*refillTime)
    assert.equal(recovered.p.bag.energy,5)
    recovered.refresh(day(1))
    assert.equal(recovered.p.bag.energy,20)
    recovered.drink()
    recovered.refresh(day(3))
    assert.equal(recovered.p.bag.energy,26)
    recovered.stamina(day(3))
    assert.equal(recovered.p.bag.energy,24)
}
{
    const k = new Keeper(undefined,stamp)
    for(let i=0;i<8;i++){
        k.refresh(day(i))
        const before=copy(k.p.bag)
        k.sign()
        for(const [key,n] of Object.entries(calendar[i%7])) assert.equal(k.p.bag[key],before[key]+n)
        rejectsUnchanged(k, ()=>k.sign(), /已经签到/)
    }
    for(let i=0;i<market[0].limit;i++)k.buy(0)
    rejectsUnchanged(k,()=>k.buy(0),/售罄/)
    assert.ok(k.tasksReady)
    k.claim(2)
    rejectsUnchanged(k,()=>k.claim(2),/暂无/)
    const available=k.p.bag.box
    for(let i=0;i<available;i++)k.openBox()
    assert.equal(k.p.gear.length,available+2)
    rejectsUnchanged(k,()=>k.openBox(),/不足/)
    k.refresh(day(8))
    assert.equal(k.p.day.bought[0],0)
    assert.deepEqual(k.p.day.claims,[])
    assert.equal(k.p.counts.boxes,available)
    assert.equal(k.task(4).value,0)
    assert.equal(k.p.day.signed,false)
}
{
    const k = new Keeper(undefined,stamp)
    const rolls=k.draw(10,()=>.99)
    assert.deepEqual(rolls.slice(0,9).map(r=>r.id), Array(9).fill(2))
    assert.equal(rolls[9].id,7)
    assert.equal(rolls[9].fresh,true)
    assert.equal(k.p.pity,0)
    assert.equal(k.p.heroes[2].chips,54)
    rejectsUnchanged(k,()=>k.draw(10),/蜜晶不足/)
    assert.equal(k.p.bag.ticket,1)
    k.draw(1,()=>.99)
    k.draw(1,()=>.01)
    assert.equal(k.p.bag.gems,280)
    assert.equal(k.p.heroes[6].lv,1)
    rejectsUnchanged(k,()=>k.toggle(7),/阵容已满/)
    k.toggle(2);k.toggle(7);k.toggle(0);k.toggle(1)
    rejectsUnchanged(k,()=>k.toggle(7),/至少保留/)
    rejectsUnchanged(k,()=>k.toggle(4),/请先招募/)
    rejectsUnchanged(k,()=>k.train(4,'level'),/请先招募/)
    const stats = k.unit(2)
    k.train(2,'star')
    assert.equal(k.p.heroes[2].chips,52)
    assert.equal(k.p.bag.wild,12)
    k.train(1,'star')
    assert.equal(k.p.bag.wild,4)
    k.train(2,'skill');k.train(2,'level')
    assert.ok(k.unit(2).power>stats.power)
    k.claim(6);k.refresh(day(1))
    rejectsUnchanged(k,()=>k.claim(6),/暂无/)
    const check = new Keeper(copy(k.p),day(1))
    assert.deepEqual(copy(check.p),copy(k.p))
}
{
    const k = new Keeper(undefined,stamp)
    const fox=k.unit(0)
    k.gearAction(1,'wear',0)
    rejectsUnchanged(k,()=>k.gearAction(1,'break',0),/不能分解/)
    rejectsUnchanged(k,()=>k.gearAction(1,'wear',1),/卸下/)
    k.gearAction(2,'wear',0)
    assert.ok(k.unit(0).power>fox.power*1.2)
    k.gearAction(1,'temper',0)
    const before=k.unit(0)
    k.raiseRelic(0)
    assert.ok(k.unit(0).power>before.power)
    k.forge(2,1);k.gearAction(3,'wear',0)
    assert.equal(k.p.gear[1].owner,-1)
    assert.equal(k.p.gear[2].owner,0)
    k.gearAction(3,'remove',0)
    k.gearAction(3,'break',0)
    assert.equal(k.p.gear.length,2)
    rejectsUnchanged(k,()=>k.gearAction(3,'break',0),/未找到/)
    const base=k.p.heroes[0]
    for(let set=0;set<3;set++){
        const gear=[0,1].map(slot=>({id:slot+1,set,slot,owner:0,lv:1,quality:0,affix:set}))
        const u=fighter(0,base,gear,[0,0,0])
        if(set===0)assert.equal(u.power,Math.round(fox.power*1.32))
        if(set===1)assert.ok(Math.abs(u.delay-fox.delay/1.25)<.001)
        if(set===2)assert.equal(u.range,fox.range+60)
    }
}
{
    const k = new Keeper(undefined,stamp)
    for(const [id,partner,type] of [[0,1,'area'],[2,3,'delay'],[0,2,'power'],[1,3,'power']]){
        const first=k.unit(id)
        assert.deepEqual(combined(first,[first]),first)
        const unit=combined(first,[first,k.unit(partner)])
        if(type==='area')assert.equal(unit.area,first.area+35)
        if(type==='delay')assert.equal(unit.delay,first.delay/1.25)
        if(type==='power')assert.equal(unit.power,Math.round(first.power*1.2))
    }
    const b=new Battle(0)
    assert.ok(b.summon(k.unit(0),2))
    assert.equal(b.summon(k.unit(1),2),false)
    assert.ok(b.summon(k.unit(0),1))
    assert.equal(b.guards[0].pad,2)
    assert.ok(b.summon(k.unit(0),1))
    assert.equal(b.guards[0].rank,3)
    assert.equal(b.pollen,0)
    assert.equal(b.boost(0),false)
    const run = game=>{
        assert.ok(game.start())
        for(let i=0;i<60*120&&game.phase==='battle';i++)game.step(1/60)
        assert.notEqual(game.phase,'battle')
    }
    run(b)
    assert.equal(b.pollen,2)
    assert.equal(b.summon(k.unit(0),2),false)
    assert.ok(b.boost(1))
    assert.ok(b.damage['栗栗']>0)
    const cp = b.snapshot()
    const clone = new Battle(0,copy(cp))
    assert.deepEqual(clone.snapshot(),cp)
    run(clone);run(b)
    assert.deepEqual(clone.report(),b.report())
    const r=b.report()
    const original=k.p.bag.energy
    k.stamina(stamp)
    k.finish({...r,won:true,stars:3},true)
    assert.equal(k.p.bag.energy,original)
    assert.equal(k.p.counts.clears,1)
    const crystals=k.p.bag.gems
    k.stamina(stamp)
    k.finish({...r,won:true,stars:3},false)
    assert.equal(k.p.bag.energy,original-2)
    assert.equal(k.p.bag.gems,crystals)
    const balance=copy(k.p.bag)
    k.finish({...r,won:false,stars:0},false)
    assert.deepEqual(copy(k.p.bag),balance)
    assert.equal(k.p.counts.wins,2)
    assert.equal(k.p.counts.clears,1)
}
{
    // 双击、旧订单、商品不匹配、广告未满时长均不能发奖。
    const k = new Keeper(undefined,stamp)
    let ms=0
    const sdk=new LocalSDK(k,()=>ms)
    const [video,seed,crown]=offers
    const pay=o=>sdk.finish({...o,status:'paid'})
    sdk.freeGift()
    rejectsUnchanged(k,()=>sdk.freeGift(),/已领取/)
    const initial=copy(k.p.bag)
    rejectsUnchanged(k,()=>sdk.begin('missing'),/商品无效/)
    const seedOrder=sdk.begin(seed.sku)
    rejectsUnchanged(k,()=>sdk.begin(crown.sku),/待处理/)
    rejectsUnchanged(k,()=>pay({...seedOrder,sku:crown.sku}),/无效/)
    rejectsUnchanged(k,()=>pay({...seedOrder,serial:0}),/无效/)
    rejectsUnchanged(k,()=>sdk.finish({...seedOrder,status:'invalid'}),/无效/)
    pay({...seedOrder,items:{gems:9999}})
    assert.equal(k.p.bag.gems,initial.gems+120)
    rejectsUnchanged(k,()=>pay(seedOrder),/已处理/)
    for(const status of ['cancelled','failed']){
        const o=sdk.begin(crown.sku)
        sdk.finish({...o,status})
        rejectsUnchanged(k,()=>pay(o),/已处理/)
        assert.equal(k.p.bag.gems,initial.gems+120)
    }
    pay(sdk.begin(crown.sku))
    assert.equal(k.p.bag.gems,initial.gems+520)
    const ad=sdk.begin(video.sku)
    ms=2999
    sdk.visibility(false)
    ms+=60000
    assert.equal(sdk.seconds(),3)
    sdk.visibility(true)
    ms+=2000
    rejectsUnchanged(k,()=>pay(ad),/播放未完成/)
    ms+=1
    pay(ad)
    rejectsUnchanged(k,()=>pay(ad),/已处理/)
    assert.equal(k.p.day.ads,1)
    for(let i=0;i<2;i++){const o=sdk.begin(video.sku);ms+=5000;pay(o)}
    assert.equal(k.p.day.ads,3)
    assert.equal(k.p.bag.gems,initial.gems+550)
    rejectsUnchanged(k,()=>sdk.begin(video.sku),/上限/)
    k.refresh(day(1))
    const overnight=sdk.begin(video.sku)
    ms+=5000
    k.refresh(day(2))
    assert.match(pay(overnight),/跨日/)
    assert.equal(k.p.day.ads,0)
    const pending=sdk.begin(crown.sku)
    const restored=new Keeper(copy(k.p),day(2))
    assert.ok(restored.restoredChanges)
    const restarted=new LocalSDK(restored)
    assert.equal(restored.p.orders[0].status,'cancelled')
    rejectsUnchanged(restored,()=>restarted.finish({...pending,status:'paid'}),/已处理/)
    for(let i=0;i<32;i++)restarted.finish({...restarted.begin(seed.sku),status:'cancelled'})
    assert.equal(restored.p.orders.length,30)
    assert.equal(restored.p.bag.gems,initial.gems+550)
}
console.log('通过 · 旧档迁移、离线恢复、八日签到、限购、保底、培养、四组合、装备圣物、战斗结算、订单及广告回执')
