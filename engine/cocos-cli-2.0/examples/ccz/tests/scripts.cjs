'use strict'
// Isolated source-data tests. These never read, patch or create a player save.
const {Campaign,db,art,skip}=require('./simulation.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const result={scenes:db.R.length,battles:db.S.length,duels:0,duelCommands:0,stories:[],endings:[],spells:0}
function readScene(g,choice) {
    let n=0,lines=0,last=''
    g.advance()
    while (g.s.message) {
        assert.ok(++n<4000)
        const m=g.s.message
        if(m.Message) {lines++;last=m.Message.trim()}
        if (g.s.background) assert.ok(art[g.s.background],g.s.background)
        const next=g.choices.length ? Math.min(choice,g.choices.length) : 0
        g.advance(next)
    }
    return {lines,last}
}
// Traverse the imported R files directly, independently of battle results.
// Also enter council dialogue and check both response policies at R32.
for (const choice of [1,2]) {
    const g=new Campaign(db)
    g.animate=true
    let chats=0,dialogues=0
    for(let i=0;i<58;i++){
        g.story(i)
        dialogues+=readScene(g,choice).lines
        if (i===32) assert.equal(g.s.at,choice===1?32:46)
        if (g.s.phase==='camp') {
            for (const c of g.council) {
                g.talk(c.HeroID)
                skip(g,choice)
                assert.equal(g.s.phase,'camp')
                chats++
            }
        } else assert.equal(g.s.phase,'battle')
    }
    result.stories.push({choice,chats,dialogues})
}
// Feed both documented inputs to the last R file as interpreter unit tests.
for(const value of [false,true]) {
    const g=new Campaign(db)
    g.s.flags[645]=value
    g.story(58)
    const ending=readScene(g,1)
    assert.equal(g.s.phase,'end')
    assert.ok(ending.lines>5)
    result.endings.push({flag645:value,...ending})
}
assert.notEqual(result.endings[0].last,result.endings[1].last)

function walk(o,stage) {
    if (!o || typeof o!=='object') return
    if (o.InstructType===1) assert.ok(art['Head'+db.HeroData[o.UnitID].NumHead])
    if (o.InstructType===22) assert.ok(art[o.FileName],o.FileName)
    if (o.InstructType===24) assert.ok(art['Head'+o.Num])
    if (Array.isArray(o)) {
        for (let i=0;i<o.length;i++) if (o[i]?.InstructType===67) {
            const stop=o.findIndex((c,j)=>j>i && c.InstructType===68)
            assert.ok(stop>i)
            const g=new Campaign(db)
            g.practice(stage)
            g.march()
            skip(g)
            g.s.queue=o.slice(i,stop+1)
            g.advance()
            assert.ok(g.s.duel && g.s.arena)
            while(g.s.duel) {
                assert.ok(g.s.message)
                assert.ok(g.s.arena.every(a=>Number.isFinite(a.x)))
                result.duelCommands++
                g.advance()
            }
            assert.ok(!g.s.arena)
            result.duels++
        }
    }
    for (const v of Object.values(o)) walk(v,stage)
}
db.R.forEach(walk)
db.S.forEach(walk)
assert.equal(result.duels,52)

// Verify each effect function on fresh test units. This is separate from
// clicking a learned spell on a legal tile, which the Web suite checks.
for(const m of Object.values(db.MagicData)) {
    const g=new Campaign(db)
    g.practice(1); g.march(); skip(g)
    const caster=g.unit(0)
    const target=m.Target===0?g.living.find(t=>t.owner===2):caster
    const fx={effects:[]}
    caster.mp=80
    g.cast(caster,target,m,fx)
    assert.ok(g.f.units.every(u=>Number.isFinite(u.hp+u.mp) && u.hp>=0 && u.mp>=0))
    if (m.Num===60) assert.equal(caster.hp,g.hp(caster)-50)
    if (m.Num===56) assert.equal(g.f.weather,3)
    if (m.Num===57) assert.equal(g.f.weather,0)
    if (m.Num===58) assert.equal(g.f.weather,1)
    if (m.NumAnimCall>=0) assert.ok(art['Mcall'+m.NumAnimCall+'-1'])
    if (m.NumAnimMeff>=0) assert.ok(art['Meff'+m.NumAnimMeff+'-1'])
    result.spells++
}
const g=new Campaign(db)
g.start();skip(g)
assert.equal(g.stock(3,0),1)
assert.equal(g.canWear(g.officer(0),3,4),false)
assert.ok(g.equip(g.officer(0),3,0))
assert.equal(g.stock(3,0),0)
assert.ok(g.equip(g.officer(0),3,-1))
assert.equal(g.stock(3,0),1)
assert.equal(g.trade(0,0,true,-1),false)
fs.writeFileSync(path.join(__dirname,'../script-checks.json'),JSON.stringify(result,null,2)+'\n')
console.log(result)
