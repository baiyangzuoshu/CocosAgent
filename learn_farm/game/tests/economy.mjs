import assert from 'node:assert/strict'
import { Game,Clock } from '../src/app/game.ts'
import { give,split,equip,amount,capacity,stackSize } from '../src/bag/stacks.ts'
import { quote } from '../src/trade/checkout.ts'
import { Slots } from '../src/save/slots.ts'
import { preflight } from '../src/save/preflight.ts'

const success = r=>assert.equal(r.ok,true,r.message)
const refusal = r=>assert.equal(r.ok,false,r.message)
const money = (game,kind,key,n=1)=>game.trade(quote(game.data,kind,key,n))
function freshSave() {
    const files=new Map()
    const slots=new Slots({getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)})
    return {files,slots}
}

{
    const g=new Game()
    refusal(g.sow())
    assert.equal(g.quantity('greensSeed'),2)
    success(g.till())
    for (let round=1;round<=2;round++) {
        success(g.sow())
        refusal(g.sow())
        refusal(g.till())
        assert.equal(g.canUndo,false)
        assert.equal(g.quantity('greensSeed'),1)
        g.advance(59)
        refusal(g.harvest())
        g.advance(1)
        const id=g.plant.id
        success(g.harvest(27,id))
        refusal(g.harvest(27,id))
        assert.equal(g.quantity('greens'),1)
        const offer=quote(g.data,'sell','greens',1)
        success(g.trade(offer))
        refusal(g.trade(offer))
        success(money(g,'buy','greensSeed'))
        assert.deepEqual([g.quantity('greensSeed'),g.data.cash,g.data.sales],[2,round*3,round*5])
    }
    const {slots}=freshSave()
    assert.equal(slots.save(g.snapshot()),'')
    assert.deepEqual(slots.inspect().state,g.snapshot())
}
{
    const g=new Game(), b=g.data.bag
    give(b,'greensSeed',123)
    const second=split(b,1,120)
    assert.ok(second)
    success(g.stock('merge',1))
    assert.equal(g.seed.id,second)
    success(g.till())
    refusal(g.sow(1))
    assert.equal(amount(b,'greensSeed'),125)
    success(g.sow(second))
    assert.equal(amount(b,'greensSeed'),124)
    for(let i=0; i<4; i++) split(b,second,1)
    assert.equal(b.quick.length,4)
    g.advance(60)
    success(g.harvest())
    assert.equal(g.quantity('greens'),1)
    assert.equal(b.quick.length,4)
    assert.equal(equip(b,1),false)
}
{
    const g=new Game()
    g.data.cash=36
    const buy=quote(g.data,'buy','greensSeed',23)
    assert.deepEqual([buy.max,buy.units,buy.total],[18,18,36])
    success(g.trade(buy))
    refusal(g.trade(buy))
    assert.equal(g.data.cash,0)
    give(g.data.bag,'greens',7)
    success(money(g,'sell','greens',Math.floor(g.quantity('greens')/2)))
    assert.equal(g.quantity('greens'),4)
    assert.equal(g.data.cash,15)
    success(money(g,'buy','pond'))
    success(g.till())
    success(g.sow())
    for (const anchor of [18,19,26,27,63]) {
        g.select(anchor)
        assert.equal(g.preview().ok,false)
        refusal(g.build())
    }
    assert.equal(g.quantity('pond'),1)
    g.select(0)
    assert.deepEqual(g.preview(),{ok:true,tiles:[0,1,8,9]})
    success(g.build())
    g.select(9)
    refusal(g.till())
    success(g.reclaim())
    assert.equal(g.quantity('pond'),1)
}
{
    const g=new Game()
    give(g.data.bag,'beanSeed')
    success(g.stock('equip',2))
    success(g.till())
    success(g.sow())
    g.advance(90)
    success(g.harvest())
    const reload=new Game()
    reload.load(g.snapshot())
    refusal(reload.harvest())
    reload.advance(49)
    refusal(reload.harvest())
    reload.advance(1)
    success(reload.harvest())
    assert.equal(reload.plant.picked,2)
    assert.equal(reload.quantity('bean'),2)
}
{
    const g=new Game()
    success(g.till())
    success(g.sow())
    g.advance(60)
    assert.ok(give(g.data.bag,'beanSeed',(capacity-1)*stackSize))
    refusal(g.harvest())
    assert.ok(g.plant)
    assert.equal(g.quantity('greens'),0)
}
{
    const c=new Clock()
    for (const fps of [24,30,60,144]) {
        c.reset()
        let n=0
        for (let i=0;i<fps*3;i++) n+=c.consume(1/fps)
        assert.equal(n,30)
    }
    c.pause=true
    assert.equal(c.consume(25),0)
    c.pause=false
    assert.equal(c.consume(.1),1)
    const g=new Game(), h=new Game()
    success(g.till())
    success(g.sow())
    h.load(g.snapshot())
    g.advance(60)
    h.advance(26)
    h.load(h.snapshot())
    h.advance(34)
    assert.deepEqual(g.snapshot(),h.snapshot())
}
{
    const g=new Game(), {slots,files}=freshSave()
    assert.equal(slots.save(g.snapshot(),'a'),'')
    success(g.till())
    assert.equal(slots.save(g.snapshot(),'a'),'')
    assert.equal(slots.save(new Game().snapshot(),'b'),'')
    slots.list()
    assert.deepEqual(slots.switchTo('a').state.soil,[27])
    const good=files.get('valley-farm.b.0')
    files.set('valley-farm.a.1','{')
    assert.ok(slots.inspect().fallback)
    assert.deepEqual(slots.inspect().state.soil,[])
    assert.ok(slots.save(g.snapshot()))
    assert.equal(files.get('valley-farm.a.1'),'{')
    assert.equal(slots.save(slots.inspect().state,'a',true),'')
    files.set('valley-farm.a.0','broken')
    files.set('valley-farm.a.1','{')
    assert.ok(slots.switchTo('a').error)
    assert.deepEqual(slots.switchTo('b').state,new Game().snapshot())
    assert.equal(files.get('valley-farm.b.0'),good)
    const bad=g.snapshot()
    bad.bag.slots[0].item='invalid'
    assert.match(preflight(bad),/invalid/)
    assert.equal(preflight(g.snapshot()),'')
    const full=new Slots({getItem:k=>files.get(k)??null,setItem(){throw Error('quota')}})
    assert.match(full.save(g.snapshot(),'b'),/未保存/)
    assert.equal(files.get('valley-farm.b.0'),good)
}
console.log('M1 通过 · 两轮收支、堆叠引用、柜台、四格占用、藤豆、满包、时钟、双代存档与坏档')
