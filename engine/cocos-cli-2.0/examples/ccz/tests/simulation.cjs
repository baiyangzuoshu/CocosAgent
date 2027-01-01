'use strict'
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict')
const ts = require(require('../../../.local/toolchain.json').typescript)
require.extensions['.ts'] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),
    {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,file)
const {Campaign}=require('../src/campaign.ts')
const db=require('../public/campaign.json')
const art=require('../public/artwork.json')
const {orders,toggles,route,alternate,reply,victoryFlag}=require('./route.cjs')
function skip(g,pick=1) {
    for (let i=0;g.s.message;i++) {
        assert.ok(i<100)
        g.advance(g.choices.length?pick:0,true)
    }
}
function auto(g,limit=4000) {
    const s=g.s, f=g.f
    let steps=0
    while (s.phase==='battle') {
        assert.ok(++steps<limit)
        const u=g.ready[0]
        if (u) {
            const action=g.bot(u)
            assert.ok(g.act(action))
            g.check(true)
        } else g.nextSide(true)
        skip(g)
    }
    return {stage:s.at,name:f.name,round:f.round,phase:s.phase,steps,players:s.selected.length,
        enemies:g.living.filter(u=>u.owner===2).map(u=>u.id),money:s.money,items:s.rewards}
}
function prepare(g,plan=orders[g.s.at]) {
    if (!plan) return
    for (const [kind,num,qty] of plan.sell||[]) assert.ok(g.trade(kind,num,false,qty))
    for (const [kind,num,qty] of plan.buy||[]) assert.ok(g.trade(kind,num,true,qty))
    for (const [who,kind,num] of plan.gear||[]) {
        const o=g.officer(who)
        assert.ok(kind ? g.equip(o,kind,num) : g.use(o,num))
    }
    for (const who of toggles(g.s,plan)) g.toggle(who)
    assert.deepEqual(g.s.selected,plan.formation)
    if (plan.money!==undefined) assert.equal(g.s.money,plan.money)
}
module.exports={Campaign,db,art,skip,auto,prepare}
if (require.main===module) {
const other = new Campaign(db)
other.start()
assert.equal(other.s.message.Message.trim(),'队长，咱们得快点！')
other.advance(0,true)
assert.deepEqual(other.choices,['正是吾心所愿','似乎言之过早'])
other.advance(2,true)
assert.equal(other.s.ambition,40)
const coverage=[]
const outcomes=[]

for (let i=0;i<db.S.length;i++) {
    const g=new Campaign(db)
    g.practice(i)
    g.march()
    skip(g)
    const f=g.f
    assert.ok(f && art['Map'+f.map] && f.name && f.max && f.units.length)
    assert.equal(g.map.tiles.length,g.map.w*g.map.h)
    assert.ok(f.units.some(u=>u.owner===0))
    const missing=[]
    for (const u of f.units) {
        assert.ok(Number.isFinite(u.hp) && Number.isFinite(u.mp))
        if (!art['Unit'+g.skin(u)+'MOV-7']) missing.push(g.skin(u))
    }
    coverage.push({id:i,name:f.name,units:f.units.length,missing:[...new Set(missing)],goals:f.win})
    if (process.argv.includes('--all')) {
        const result=auto(g)
        outcomes.push(result)
        console.log(i,result.phase,result.round)
    }
}
console.log('deployments',coverage.length,'missing skins',coverage.filter(c=>c.missing.length).length,'missing goals',coverage.filter(c=>!c.goals).length)
const g=new Campaign(db)
g.start()
skip(g)
assert.equal(g.s.ambition,60)
assert.equal(g.s.selected[0],0)
assert.equal(g.officer(0).equip[1],23)
const count=Number(process.argv[2])||route.length
assert.ok(Number.isInteger(count) && count>0 && count<=route.length)
for (let i=0;i<count;i++) {
    if (g.s.phase==='camp') prepare(g)
    assert.equal(g.s.at,route[i])
    if (g.s.phase==='camp') { g.march(); skip(g,orders[g.s.at]?.choice) }
    if (g.s.phase==='end') break
    if (i===0) {
        assert.ok(g.unit(0).hidden)
        assert.equal(g.f.name,'颍川之战')
    }
    const result=auto(g)
    console.log(JSON.stringify(result))
    if (result.phase!=='victory') break
    assert.ok(g.s.flags[600+g.s.at])
    if (i===0) {
        assert.equal(g.s.flags[600],true)
        assert.ok(g.stock(3,23)>0)
    }
    g.continueCampaign()
    skip(g)
    if (i===0) {
        assert.equal(g.s.phase,'camp')
        assert.ok(g.trade(0,0,true))
        assert.ok(g.trade(0,0,false))
    }
}
assert.deepEqual(g.s.history,route.slice(0,count))
if (count===route.length) {
    assert.equal(g.s.phase,'end')
    assert.equal(g.s.at,58)
    assert.equal(g.s.flags[645],true)
}
const low=new Campaign(db)
if (process.argv.includes('--all')) {
    assert.equal(outcomes.length,58)
    assert.ok(outcomes.every(r=>['victory','defeat'].includes(r.phase)))
    low.start()
    for(const stage of alternate) {
        while(low.s.message) low.advance(low.choices.length?reply(low.s.message):0,true)
        assert.equal(low.s.at,stage)
        if (low.s.phase==='camp') {
            prepare(low)
            low.march()
            skip(low,orders[stage]?.choice)
        }
        const result=auto(low)
        assert.equal(result.phase,'victory',result.name)
        assert.equal(low.s.flags[victoryFlag(stage)],true)
        low.continueCampaign()
    }
    skip(low)
    assert.deepEqual(low.s.history,alternate)
    assert.equal(low.s.phase,'end')
    assert.equal(low.s.at,58)
    assert.equal(low.s.ambition,0)
    console.log('alternate',low.s.history.length,low.s.phase,low.s.at)
}
if (process.argv.includes('--report')) fs.writeFileSync(path.join(__dirname,'../coverage.json'),JSON.stringify({
    coverage,cleared:g.s.history,phase:g.s.phase,story:g.s.at,ambition:g.s.ambition,
    alternate:outcomes.length?{cleared:low.s.history,phase:low.s.phase,story:low.s.at,ambition:low.s.ambition}:undefined,
    practice:outcomes.map(({stage,name,phase,round})=>({stage,name,phase,round}))
},null,2)+'\n')
}
