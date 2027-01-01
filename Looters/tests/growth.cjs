// Fresh accounts and a disposable realm. All mutations go through public commands.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {isolated}=require('./skynet.cjs')
require('./simulation.cjs')
const data=require('../public/game.json')
const {Village}=require('../.cocos/model/model.js')
const {Battle,defendVillage}=require('../.cocos/model/battle.js')
const cases=require('../.cocos/model/simulation.json')
isolated(async({client,start,stop})=>{
    const c=client()
    let p=(await c.register('新手村')).player
    const steps=[]
    function step(n){
        steps.push(p.tutorial)
        assert.equal(p.tutorial,n,'tutorial '+n)
    }
    async function send(op,args={},failure=false){
        const result=await c.send(op,args,failure)
        if(!failure)p=result.player
    }
    async function build(t){
        const site=new Village(data,p).site(t,{x:22,y:25})
        await send('place',{...site,t})
        const b=p.buildings.at(-1)
        if(b.job)await send('hurry',{id:b.id})
        return b.id
    }
    async function fight(level,t){
        await send('start',{level})
        const sim=new Battle(data,structuredClone(p.active)),count=p.army[t]
        for(let k=0;k<count;k++)assert.ok(sim.order(t,cases.find(q=>q.index===level).drop))
        while(sim.tick<3600&&!sim.exhausted&&sim.percent<100)sim.advance()
        await send('finish',{ticks:sim.tick,orders:sim.m.orders})
        assert.equal(p.stars[level],sim.stars)
        assert.ok(sim.stars>0)
    }
    step(0)
    await send('drill',{},true)
    await send('reward',{index:0},true)
    await send('collect',{t:202})
    await build(300)
    step(1)
    const offline=defendVillage(new Village(data,structuredClone(p)))
    await send('drill')
    assert.equal(p.drill.ticks,offline.ticks)
    assert.deepEqual(p.drill.orders,offline.orders)
    assert.equal(p.army[7],5)
    await send('drill',{},true)
    step(2)
    await fight(0,7)
    step(3)
    await build(500)
    step(4)
    await build(200)
    step(5)
    const food=p.food
    await build(201)
    assert.equal(p.food,Math.min(2500,food+1500))
    step(6)
    await stop();await start()
    const saved=(await c.login()).player
    assert.deepEqual(saved,p)
    const gold=p.gold
    await build(203)
    assert.equal(p.gold,Math.min(2500,gold+1500))
    step(7)
    const id=await build(2)
    step(8)
    for(let i=0;i<15;i++)await send('train',{id,t:1})
    assert.equal(p.tutorial,8)
    await send('hurry',{id})
    step(9)
    await fight(1,1)
    step(10)
    await send('rename',{name:'青山村'})
    step(11)
    await send('upgrade',{id:1})
    const balance=p.gold
    await send('hurry',{id:1})
    assert.equal(p.gold,Math.min(2500,balance+1000))
    step(12)
    await send('journal')
    step(13)
    await send('journal',{},true)
    const storage=p.buildings.find(b=>b.t===203).id
    await send('upgrade',{id:storage})
    await send('hurry',{id:storage})
    const before=p.gems
    await send('reward',{index:0})
    assert.equal(p.gems,before+2)
    await send('reward',{index:0},true)
    await send('reward',{index:2},true)
    assert.deepEqual(p.prizes,[0])
    const obstacle=p.buildings.find(b=>b.t===608)
    const beforeClear=p.gems
    await send('upgrade',{id:obstacle.id})
    await send('hurry',{id:obstacle.id})
    assert.equal(p.gems,beforeClear-1+data.defs[60801].amount)
    assert.equal(p.stats.clear_obstacles,1)
    assert.ok(!p.buildings.some(b=>b.id===obstacle.id))
    await send('hurry',{id:obstacle.id},true)
    const resumed=(await c.send('sync')).player
    assert.deepEqual(resumed,p)
    const report={obstacleAward:data.defs[60801].amount,steps,dialogue:data.missions.flatMap(m=>m.lines).length,awards:data.achievements.length,
        stars:p.stars,drillTicks:offline.ticks,restart:true,duplicateRejected:true}
    fs.writeFileSync(__dirname+'/../.cocos/growth.json',JSON.stringify(report,null,2))
    console.log('PASS: growth',report)
}).catch(e=>{console.error(e);process.exitCode=1})
