import assert from 'node:assert/strict'
import { Game } from '../src/app/game.ts'
import { edges } from '../src/farm/plots.ts'
import { stage } from '../src/farm/crops.ts'
import { items } from '../src/content/items.ts'
import { quote } from '../src/trade/checkout.ts'
import { present,ranking } from '../src/trade/wharf.ts'
import { preflight,missingContent } from '../src/save/preflight.ts'
import { Slots } from '../src/save/slots.ts'
import { generate,sources } from '../tools/crops.mjs'

const ok=r=>assert.ok(r.ok,r.message)
const reload=g=>{
    const copy=new Game()
    assert.equal(preflight(g.snapshot()),'')
    copy.load(g.snapshot())
    return copy
}
for(const extended of [false,true]) {
    const fence=edges(extended)
    assert.equal(fence.length,extended?36:32)
    assert.equal(fence.filter(e=>e.dz && e.x===8 && e.z>=2 && e.z<5).length,extended?0:3)
    assert.ok(fence.some(e=>e.x===(extended?10:8) && e.z===3 && e.dz && e.gate))
    assert.ok(fence.some(e=>e.x===0 && e.z===8 && e.gate))
}
{
    const g=new Game()
    g.data.cash=36
    ok(g.work('annex'))
    assert.equal(g.work('annex').ok,false)
    assert.equal(g.data.cash,24)
    for (const id of [23,64,65]) ok(g.work('tree',id))
    ok(g.work('chop',65))
    g.advance(240)
    assert.equal(g.quantity('wood'),1)
    assert.deepEqual(g.data.land.litter,{23:2,64:2})
    ok(g.work('chop',23))
    ok(g.work('sweep',23))
    assert.equal(g.quantity('leaves'),4)
    assert.equal(g.work('sweep',23).ok,false)
    assert.equal(g.work('chop',23).ok,false)
    const old=g.snapshot()
    old.land.trees[64].leaves=3
    delete old.land.litter
    const before=JSON.stringify(old)
    assert.equal(preflight(old),'')
    g.load(old)
    ok(g.work('rake',64))
    assert.equal(g.quantity('leaves'),7)
    assert.equal(JSON.stringify(old),before)
    reload(g)
}
{
    const g=new Game(),d=g.data.dock
    const tie=ranking({trip:1,pear:{id:2,grams:250}}).find(p=>p.id===1).grams
    d.next=3;d.pears=[{id:1,grams:125},{id:2,grams:tie}]
    ok(present(g,1,false,1));ok(present(g,2,true,1))
    const board=ranking(d.lastShow)
    assert.deepEqual(board.map(x=>x.rank),[1,2,2,4])
    assert.deepEqual(board.map(x=>x.id),[2,1,3,0])
    assert.equal(d.medals,1)
    const copy=reload(g)
    assert.equal(present(copy,2,true,1).ok,false)
    copy.advance(1800)
    const next=reload(copy)
    assert.equal(next.data.dock.entry,null)
    assert.deepEqual(ranking(next.data.dock.lastShow),board)
    assert.equal(next.data.dock.medals,1)
    const bad=next.snapshot()
    bad.dock.lastShow.pear.grams=0
    assert.match(preflight(bad),/品评榜/)
}
{
    const [a,b]=sources()
    for(const input of [[a,a],[a,{...b,name:a.name}],{...a,id:'greens'},{...b,icon:'#000'}])
        assert.throws(()=>generate(input))
    assert.equal(generate(sources()),generate(sources()))
    const g=new Game()
    g.data.cash=8
    for(const crop of [a,b]) {
        const seed=crop.id+'Seed'
        g.select(crop===a?26:27)
        ok(g.till())
        ok(g.trade(quote(g.data,'buy',seed,1)))
        const stack=g.data.bag.slots.find(t=>t.item===seed)
        ok(g.sow(stack.id))
        const seen=new Set()
        for(let i=0;i<=crop.growth;i++) {seen.add(stage(g.plant));g.advance(1)}
        assert.deepEqual([...seen],[0,1,2,3,4])
        ok(g.harvest())
    }
    const noCrops={...items}
    delete noCrops.amaranth;delete noCrops.radish
    const s=g.snapshot()
    assert.deepEqual(missingContent(s,noCrops),['amaranth','radish'])
    const old=JSON.stringify({schema:2,content:2,stamp:1,state:s})
    const inspect=raw=>new Slots({getItem:k=>k==='valley-farm.a.0'?raw:null,setItem(){assert.fail('检查时误写档')}}).inspect()
    assert.ok(inspect(old).state)
    assert.match(inspect(old.slice(0,-2)).error,/损坏/)
    const bad=old.replace('"amaranth"','"lostA"').replace('"radish"','"lostB"')
    assert.deepEqual(inspect(bad).missing,['lostA','lostB'])
    const copy=reload(g)
    for(const crop of [a,b])ok(copy.trade(quote(copy.data,'sell',crop.id,1)))
    assert.equal(copy.data.cash,16)
}
console.log('M10 地权、扫叶、同重并列、读档回看、多品种五阶段与缺失清单通过')
