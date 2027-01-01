'use strict'

// 仅加载本项目的地图、战斗和进度模块，游戏页面不包含这些测试。
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')
const { tool } = require('../../../tools/common.cjs')
const ts = tool('typescript')
const modules = new Map()
for (const name of ['maps', 'roster', 'battle', 'progress']) {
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
const { Battle, lineup, bossWave } = modules.get('./battle')
const { restore } = modules.get('./progress')
const { maps, road, fieldFile, chapters, perChapter, unlocked } = modules.get('./maps')
const stages = require('./stages.json')
const orders = require('./orders.json')
const frame = 1/60
const observed = { armorBroken:false, dash:false, healed:false, slowedDash:false }

function playWave(b) {
    assert.ok(b.start())
    assert.equal(b.start(), false)
    assert.throws(() => b.snapshot(), /准备阶段/)
    for (let i = 0; i < 90 * 60 && b.phase === 'battle'; i++) {
        const moth = (!observed.dash||!observed.slowedDash) && b.enemies.find(e=>e.kind===5 && e.age%3.6>2.81 && e.age%3.6<3.55)
        const before = moth && moth.distance
        b.step(frame)
        if(moth){
            const moved = (moth.distance-before)/(frame*moth.speed)
            if(moved>2) observed.dash=true
            if(moth.slow>0 && moved<.5) observed.slowedDash=true
        }
        if(!observed.healed && b.events.some(e=>e.kind==='heal')) observed.healed=true
        if(!observed.armorBroken && b.enemies.some(e=>e.kind===4 && !e.armor)) observed.armorBroken=true
        b.events.length = 0
    }
    assert.notEqual(b.phase, 'battle', '波次超时')
    return [b.gold, b.lives, b.wave, b.kills, b.phase]
}

const shop = new Battle(0)
assert.equal(shop.build(2, 0), false)
assert.equal(shop.build(-1, 0), false)
assert.equal(shop.build(0, 4), false)
assert.equal(shop.build(0, 0), true)
assert.equal(shop.improve(0), true)
assert.equal(shop.gold, 70)
assert.equal(shop.build(1, 1), false)
assert.equal(shop.improve(0), false)
assert.equal(shop.sell(0), true)
assert.equal(shop.sell(0), false)
assert.equal(shop.gold, 164)
const fresh = new Battle(0).snapshot()
for (const invalid of [{gold:-1}, {lives:11}, {cleared:5}, {slots:[]},
    {slots:Array(8).fill([1,9])}, {level:2}]) {
    assert.deepEqual(new Battle(0, {...shop.snapshot(), ...invalid}).snapshot(), fresh)
}
const spell = new Battle(0)
assert.equal(spell.thunder(), false)
spell.start()
assert.equal(spell.thunder(), false)
spell.step(frame)
assert.equal(spell.thunder(), true)
assert.equal(spell.recharge, 14)
assert.ok(spell.enemies[0].stun > 0)
assert.equal(spell.thunder(), false)
for (let i=0; i<841; i++) spell.step(frame)
assert.equal(spell.recharge, 0)
assert.ok(spell.thunder())

// 测试旧档时只向纯函数提供普通对象，不写浏览器存档。
const legacy = restore(JSON.stringify({level:2,stars:[3,2,1],sound:false}))
assert.equal(legacy.level, 3)
assert.equal(legacy.sound, false)
assert.deepEqual(legacy.stars, [3,2,1,...Array(57).fill(0)])
assert.ok(unlocked(3,legacy.stars))
assert.equal(unlocked(4,legacy.stars),false)
const retry = new Battle(2).snapshot()
const oldWave = restore(JSON.stringify({level:2,stars:[3,2,1],checkpoint:retry}))
assert.equal(oldWave.level,2)
assert.deepEqual(oldWave.checkpoint,retry)
assert.equal(restore('invalid').level,0)
assert.equal(restore('{"level":59,"stars":[]}').level,0)
assert.equal(restore(JSON.stringify({level:59,stars:Array(60).fill(3)})).level,59)
assert.equal(maps.length,chapters.length*perChapter)
assert.equal(maps.length,60)
assert.equal(orders.length,maps.length)
assert.equal(stages.length,maps.length)
assert.equal(new Set(maps.map(m=>m.title)).size,maps.length)
assert.equal(new Set(maps.map(m=>JSON.stringify(m.paths))).size,maps.length)
const formations=new Set()
let cleared=0,defeated=0,chiefs=0
for (let level = 0; level < orders.length; ++level) {
    const m=maps[level]
    const track=road(m.paths)
    assert.equal(m.pads.length,8)
    assert.equal(new Set(m.pads.map(String)).size,8)
    if (level>=3) {
        const jpg = readFileSync(join(__dirname,'..',fieldFile(level)))
        assert.equal(jpg.readUInt16BE(),0xffd8)
        const samples=Array.from({length:Math.ceil(track.length/5)},(_,i)=>track.at(i*5))
        for(const [x,y] of m.pads){
            const nearest=Math.min(...samples.map(([u,v])=>Math.hypot(u-x,v-y)))
            assert.ok(nearest>117 && nearest<=168,m.title+' 塔位超出射程或占用道路')
            const [homeX,homeY]=m.paths.at(-1)
            assert.ok(Math.abs(x-homeX)>=135 || homeY-y>=245,m.title+' 塔位遮挡蜂屋')
        }
    }
    const teams=[]
    for (let w=1; w<=m.waves; ++w) {
        const pack=lineup(level,w)
        assert.equal(pack.filter(k=>k===3).length,Number(bossWave(level,w)))
        assert.ok(pack.every(k=>Number.isInteger(k)&&k>=0&&k<=6))
        if(bossWave(level,w))chiefs++
        teams.push(pack.join(''))
    }
    formations.add(teams.join('/'))
    assert.deepEqual([m.title,m.waves,teams.join('').length],stages[level])
    const idle = new Battle(level)
    while (!idle.finished) playWave(idle)
    assert.equal(idle.phase, 'lost')
    assert.equal(idle.stars, 0)
    assert.equal(idle.lives, 0)
    assert.equal(idle.start(), false)
    assert.equal(idle.build(0, 0), false)
    const b = new Battle(level)
    while (!b.finished) {
        for (const [i,k] of orders[level]) if (!b.slots[i]) b.build(i,k)
        for (const [i] of orders[level]) b.improve(i)
        const resumed = new Battle(level, JSON.parse(JSON.stringify(b.snapshot())))
        assert.deepEqual(resumed.snapshot(), b.snapshot())
        assert.deepEqual(playWave(b), playWave(resumed), '读档后战斗结果发生变化')
    }
    assert.equal(b.phase, 'won')
    assert.equal(b.kills, stages[level][2])
    cleared+=b.wave; defeated+=b.kills
    assert.equal(b.stars, 3)
    assert.equal(b.lives, 10)
    assert.equal(b.start(), false)
    assert.equal(b.sell(b.map.starter), false)
    console.log(b.map.title, b.wave, '波，击退', b.kills, '只，生命', b.lives)
}
assert.deepEqual(observed,{ armorBroken:true, dash:true, healed:true, slowedDash:true })
assert.equal(formations.size,60)
assert.deepEqual([cleared,defeated,chiefs],[404,6329,66])
console.log('共',cleared,'波，击退',defeated,'只，其中首领',chiefs,'只')
console.log('规则检查通过 · 建造、经济、技能、失败、通关和逐波读档')
