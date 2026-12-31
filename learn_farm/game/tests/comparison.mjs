import assert from 'node:assert/strict'
import { Game } from '../src/app/game.ts'
import { give } from '../src/bag/stacks.ts'
import { daily } from '../src/farm/soil.ts'
import { operate } from '../src/production/mill.ts'
import { preflight } from '../src/save/preflight.ts'
const ok=r=>assert.ok(r.ok,r.message)

function twoBeds() {
    const game=new Game()
    for (const i of [26,27]) {
        game.select(i)
        ok(game.till())
        ok(game.sow())
    }
    return game
}
// 叶菜留田 40 秒。手工壶与自动支渠都在低水位时处理。
function compare(auto) {
    const g=twoBeds(),s=g.data,l=s.land
    s.sales=5
    if (auto) {
        ok(operate(g,'canal'))
        ok(operate(g,'left'))
        ok(operate(g,'right'))
    }
    for (let i=0;i<40;i++) {
        if (!auto) for(const k of [26,27]) {
            if (l.beds[k].water>1) continue
            if (!l.can) ok(g.work('fill'))
            ok(g.work('water',k))
        }
        g.advance(10)
        assert.equal(l.upper+l.lower+l.used,6)
    }
    ok(g.harvest(26));ok(g.harvest(27))
    assert.equal(preflight(g.snapshot()),'')
    return {harvest:g.quantity('greens'),trips:l.trips,used:l.used,upper:l.upper,lower:l.lower}
}
const hand=compare(false),auto=compare(true)
assert.deepEqual(hand,{harvest:2,trips:1,used:0,upper:4,lower:2})
assert.deepEqual(auto,{harvest:2,trips:0,used:4,upper:0,lower:2})
console.log({hand,auto})
{
    const g=twoBeds(),l=g.data.land
    l.beds[26].feed=2
    g.advance(200)
    assert.equal(l.beds[26].water,3)
    assert.equal(l.beds[27].water,1)
    l.beds[26].weeds=2
    g.select(28);ok(g.work('road'))
    g.select(29);ok(g.till())
    daily(l)
    assert.equal(l.beds[27].weeds,1)
    daily(l)
    assert.equal(l.beds[27].weeds,2)
    assert.equal(l.beds[29].weeds,0)
}
{
    const g=new Game()
    give(g.data.bag,'beanSeed',2)
    ok(g.stock('equip',2))
    ok(g.till());ok(g.sow());ok(g.work('rack'))
    g.select(28);ok(g.till());ok(g.work('rack'));ok(g.sow())
    assert.equal(preflight(g.snapshot()),'')
    const bad=g.snapshot()
    bad.crops[28].seed='greensSeed'
    assert.match(preflight(bad),/支架/)
}
{
    // 三处可采蜜花源。中断前后的产出、损耗与库存必须能还原总产。
    for (const level of [1,2]) {
        const g=new Game(),s=g.data,h=s.works.hive
        give(s.bag,'oilseedSeed',3);ok(g.stock('equip',2))
        s.cash=5
        if (level===2) ok(operate(g,'hive'))
        for(const i of [0,1,2]) {g.select(i);ok(g.till());ok(g.sow())}
        g.advance(100)
        assert.equal(h.made,level+1)
        ok(operate(g,'interrupt'))
        const start=h.made
        let trips=0
        for (let k=0;k<30;k++) {
            for (const i of [0,1,2]) {
                const bed=s.land.beds[i]
                if (bed.weeds) ok(g.work('pull',i))
                if (bed.water===1) {
                    if (!s.land.can) ok(g.work('fill'))
                    ok(g.work('water',i))
                }
            }
            g.advance(20)
            if (h.bottles===level*3) {ok(operate(g,'bottle'));trips++}
        }
        assert.equal(h.made-start,(level+1)*30)
        assert.equal(preflight(g.snapshot()),'')
        console.log({level,bottles:h.collected+h.bottles,trips,lost:h.lost})
    }
}
