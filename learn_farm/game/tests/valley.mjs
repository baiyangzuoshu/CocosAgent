import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Game, Clock } from '../src/app/game.ts'
import { showcase } from '../src/app/demo.ts'
import { compost,transfer } from '../src/farm/soil.ts'
import { pathInfo,parcel } from '../src/farm/plots.ts'
import { Stroke } from '../src/input/actions.ts'
import { visitorAt } from '../src/world/visitor.ts'
import { give, take } from '../src/bag/stacks.ts'
import { audit } from '../src/content/audit.ts'
import { items } from '../src/content/items.ts'
import { generate,sources } from '../tools/crops.mjs'
import { preflight } from '../src/save/preflight.ts'
import { Slots } from '../src/save/slots.ts'
import { quote } from '../src/trade/checkout.ts'
import { balance, bonus, claim, consign, order, present, promote, recovery,recordPears } from '../src/trade/wharf.ts'
import { operate,upgrade,goods,irrigate,reasons } from '../src/production/mill.ts'
const yes=r=>assert.ok(r.ok,r.message)
const no=r=>assert.ok(!r.ok,r.message)
assert.deepEqual([0,2,4.5,7,9,14,21,28].map(t=>visitorAt(t).x),[0,0,2.5,5,5,10,5,0])
for (let i=1;i<=2800;i++) {
    const a=visitorAt((i-1)/100),b=visitorAt(i/100)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.017)
}
const verify=g=>assert.equal(preflight(g.snapshot()),'')
function demo() {
    const g=new Game()
    g.load(showcase())
    verify(g)
    return g
}
function reload(g) {
    verify(g)
    const files=new Map(),slots=new Slots({getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)})
    assert.equal(slots.save(g.snapshot()),'')
    const other=new Game()
    other.load(slots.inspect().state)
    assert.deepEqual(other.snapshot(),g.snapshot())
    return other
}
{
    // 同一块地收菜后还记得上次扣水经过了多少步。恢复草地或存读都不能重置水量。
    const g=new Game()
    yes(g.till());yes(g.sow());g.advance(164);yes(g.harvest())
    const bed=structuredClone(g.bed)
    assert.equal(bed.water,2)
    assert.equal(bed.elapsed,64)
    yes(g.till())
    g.select(29);yes(g.till())
    assert.ok(g.undo());assert.ok(g.undo())
    assert.equal(g.selected,27)
    assert.deepEqual(g.bed,bed)
    yes(g.till())
    const h=reload(g)
    assert.ok(!h.canUndo)
    yes(h.till())
    assert.deepEqual(h.bed,bed)
    yes(h.sow());h.advance(36)
    assert.equal(h.bed.water,1)
    const bad=h.snapshot()
    bad.land.fallow[27]={water:2,elapsed:64}
    assert.match(preflight(bad),/休耕/)
}
{
    // 草木灰和腐殖土均为单料，保湿轮数相同，也不可合罐。
    const g=new Game(),l=g.data.land
    give(g.data.bag,'compost',2);give(g.data.bag,'ash');give(g.data.bag,'peat')
    l.additives=[true,false]
    yes(compost(g,'mix'));yes(compost(g,'left'));yes(compost(g,'right'))
    l.additives=[false,true]
    yes(g.till());yes(compost(g,'apply'))
    assert.equal(g.bed.feed,3)
    assert.ok(!g.canUndo)
    yes(compost(g,'mix'))
    const h=reload(g),tanks=h.data.land.doses
    assert.deepEqual(tanks.map(d=>d.recipe),['peat','ash','ash'])
    const before=h.snapshot()
    no(compost(h,'left'))
    assert.deepEqual(h.snapshot(),before)
    assert.ok(transfer(tanks[1],tanks[2],2))
    assert.deepEqual(tanks.map(d=>d.units),[8,1,6])
    const bad=h.snapshot()
    bad.land.doses[0].recipe='both'
    assert.match(preflight(bad),/堆肥/)
    const old=h.snapshot()
    delete old.land.fallow
    for(const dose of old.land.doses) delete dose.recipe
    assert.equal(preflight(old),'')
    g.load(old);g.select(28);yes(g.till());yes(compost(g,'apply'))
    assert.equal(g.bed.feed,2)
}
{
    // 先种后搭。按采摘时是否有架决定下一批，拆架不回滚已确定的进度。
    const g=new Game()
    give(g.data.bag,'beanSeed');yes(g.stock('equip',2))
    yes(g.till());yes(g.sow());g.advance(90);yes(g.work('rack'));yes(g.harvest())
    const h=reload(g)
    yes(h.work('rack'));h.advance(39);no(h.harvest());h.advance(1);yes(h.harvest())
    h.advance(49);no(h.harvest());h.advance(1);yes(h.harvest())
    assert.equal(h.quantity('bean'),3)
}
{
    const g=new Game(),l=g.data.land
    g.data.cash=28
    yes(g.work('annex'));no(g.work('annex'))
    assert.equal(g.data.cash,16)
    assert.equal(parcel(9.5,4.5,true),69)
    g.select(69);yes(g.till());yes(g.sow())
    g.bed.water=0
    g.advance(400)
    assert.equal(g.plant.age,0)
    assert.equal(g.bed.health,100)
    yes(g.work('water'))
    g.advance(120)
    g.bed.weeds=2
    const health=g.bed.health
    yes(g.work('water'))
    assert.equal(g.bed.health,health)
    yes(g.work('cut'));assert.equal(g.bed.weeds,1)
    yes(g.work('pull'));g.advance(10)
    assert.ok(g.bed.health>health)
    g.advance(500)
    assert.equal(g.bed.health,0)
    yes(g.work('fill'));yes(g.work('water'));g.advance(50)
    no(g.harvest());yes(g.work('clear'))
    g.select(0);yes(g.work('stake'));yes(g.work('water'))
    assert.equal(l.can,3)
    yes(g.work('capacity'));yes(g.work('wide'));yes(g.work('focus'))
    no(g.work('wide'))
    g.select(17);yes(g.work('bush'))
    g.select(26);no(g.till());g.advance(100)
    yes(g.work('berry'));g.select(17);no(g.work('berry'));yes(g.work('shovel'))
    yes(g.work('tree'));g.advance(250);yes(g.work('prune'));yes(g.work('rake'));no(g.work('rake'))
    yes(g.work('pick'));yes(g.work('chop'));no(g.work('chop'))
    yes(compost(g,'load'));yes(compost(g,'load'));yes(compost(g,'seal'))
    no(compost(g,'empty'));g.advance(60)
    const h=reload(g);h.advance(120);yes(compost(h,'empty'));no(compost(h,'empty'))
    h.data.land.additives=[true,true]
    give(h.data.bag,'ash')
    no(compost(h,'mix'));assert.equal(h.quantity('ash'),1)
    give(h.data.bag,'peat');yes(compost(h,'mix'))
    yes(compost(h,'left'));yes(compost(h,'right'))
    const doses=h.data.land.doses
    assert.deepEqual(doses.map(d=>d.units),[3,3,4])
    assert.ok(!transfer({units:2,rich:false},doses[1],1))
    verify(h)
    const roads=[9,10,11,17,19,25,26,27,33,41,49,57,56]
    assert.deepEqual(pathInfo(18,roads),{connected:true,enclosed:true})
    assert.deepEqual(pathInfo(18,roads.slice(0,8)),{connected:false,enclosed:true})
    assert.equal(pathInfo(18,roads.slice(0,7)).enclosed,true)
    assert.equal(pathInfo(18,roads.slice(0,6)).enclosed,false)
    const f=new Stroke()
    f.visit(4,0);assert.equal(f.due(500,400),4);assert.equal(f.due(1000,400),-1)
    f.visit(3,1100);f.cancel();assert.equal(f.due(1800,400),-1)
}
{
    const g=demo(),h=demo()
    for (const [game,sequence] of [[g,['canal','press']],[h,['press','canal']]]) {
        yes(operate(game,sequence[0]));no(operate(game,sequence[0]))
        assert.deepEqual(goods(game),sequence.slice(0,1))
        yes(operate(game,sequence[1]))
    }
    assert.deepEqual(goods(g),goods(h))
    const l=g.data.land,w=g.data.works
    yes(operate(g,'left'));yes(operate(g,'right'))
    g.bed.water=0
    irrigate(g)
    assert.equal(g.bed.water,1)
    assert.equal(l.upper,3)
    yes(g.work('upper'));no(operate(g,'start'))
    assert.equal(reasons(g).length,4)
    yes(operate(g,'inlet'));yes(operate(g,'outlet'))
    no(operate(g,'load','greens'));yes(operate(g,'load'));no(operate(g,'start'))
    assert.equal(w.mill.grain,2)
    yes(g.work('lower'));yes(operate(g,'start'))
    no(operate(g,'outlet'));g.advance(18)
    const old=g.snapshot()
    no(upgrade(g,'hand'));assert.deepEqual(g.snapshot(),old)
    yes(operate(g,'upgrade'));assert.equal(w.mill.remaining,82)
    assert.equal(l.upper+l.lower+l.used,6)
    const copy=reload(g)
    copy.advance(82);g.advance(82)
    assert.deepEqual(g.snapshot(),copy.snapshot())
    assert.equal(w.mill.oil,1)
    w.mill.oil=6
    const snap=g.snapshot()
    no(operate(g,'start'));assert.deepEqual(g.snapshot(),snap)
    yes(operate(g,'collect'));assert.equal(g.quantity('oil'),6)
    g.select(32);yes(operate(g,'setRail'))
    for(const i of [32,33,34]) { g.select(i);yes(g.till());yes(operate(g,'seed')) }
    yes(operate(g,'middle'));yes(operate(g,'auto'));g.advance(20)
    assert.equal(w.track.seed,2)
    yes(operate(g,'middle'));g.advance(20);assert.equal(w.track.seed,0)
    w.track.stock=3;g.advance(120);assert.ok(g.plant)
    yes(operate(g,'empty'));g.advance(20);assert.equal(w.track.stock,3);assert.ok(!g.plant)
    yes(operate(g,'auto'));yes(g.sow(g.data.bag.slots.find(b=>b.item==='oilseedSeed').id))
    g.advance(225);yes(operate(g,'interrupt'));assert.ok(w.hive.bottles)
    yes(operate(g,'bottle'));g.bed.health=0
    const made=w.hive.made
    g.advance(100);assert.equal(w.hive.made,made)
    reload(g)
}
{
    // 头一天即交船，第三天开市边界不可多卖一份。
    const g=new Game(),d=g.data.dock
    give(g.data.bag,'greens',10)
    yes(consign(g,'greens',10));g.advance(1200)
    assert.equal(d.due,0)
    g.advance(300);d.price=8
    assert.deepEqual(balance(d),{pending:18,ready:0,rest:0})
    g.advance(300)
    assert.deepEqual(balance(d),{pending:0,ready:34,rest:5})
    assert.equal(g.data.cash,0)
    g.advance(1800)
    const h=reload(g)
    yes(claim(h,1))
    assert.deepEqual(balance(h.data.dock),{pending:0,ready:0,rest:0})
    assert.deepEqual([h.quantity('greens'),h.data.cash,h.data.sales],[5,34,34])
}
{
    const g=demo(),d=g.data.dock
    yes(consign(g,'greens',10));no(order(g,0,1))
    g.advance(299);assert.equal(d.due,18)
    d.price=8
    g.advance(300);assert.equal(d.receipts[0].cash,34)
    const h=reload(g)
    yes(claim(h,1));no(claim(h,1))
    assert.deepEqual([h.quantity('greens'),h.data.cash,h.data.sales],[5,70,54])
    no(claim(reload(h),1));no(order(h,0,1))
    yes(order(h,0,2));yes(order(h,1,2));no(order(h,1,2));assert.equal(h.data.cash,86)
    const p=demo()
    yes(promote(p,1));no(promote(p,1))
    for(const key of ['greens','bean','amaranth']) yes(consign(p,key,1))
    assert.ok(bonus(p));p.advance(99);assert.ok(!bonus(p));yes(consign(p,'greens',1));assert.ok(bonus(p))
    recordPears(p,2)
    const [small,large]=[...p.data.dock.pears].sort((a,b)=>a.grams-b.grams)
    yes(present(p,small.id,false,1));yes(present(p,large.id,true,1));no(present(p,large.id,true,1))
    assert.equal(reload(p).data.dock.entry.grams,large.grams)
    const x=demo()
    yes(x.harvest());assert.equal(x.quantity('greens'),12)
    x.select(26);x.advance(200);yes(x.harvest());assert.equal(x.quantity('greens'),13)
}
{
    const g=new Game()
    take(g.data.bag,'greensSeed',2)
    yes(recovery(g));take(g.data.bag,'greensSeed',1);no(recovery(g))
    give(g.data.bag,'pond');yes(recovery(g,true));assert.equal(g.data.sales,0)
    assert.equal(quote(g.data,'buy','oilseedSeed',1).units,0)
    g.data.sales=5
    yes(g.trade(quote(g.data,'buy','amaranthSeed',1)));yes(g.till());yes(g.sow())
    g.advance(80);yes(g.harvest());yes(g.trade(quote(g.data,'sell','amaranth',1)))
    assert.equal(g.data.cash,8)
    const state=g.snapshot()
    for (const k of ['dock','land','works','bonusUntil','juice']) delete state[k]
    const file=JSON.stringify({schema:1,content:1,stamp:1,state})
    const load=raw=>new Slots({getItem:k=>k==='valley-farm.a.0'?raw:null,setItem(){assert.fail('预检误写档')}}).inspect()
    assert.ok(load(file).state)
    assert.ok(load(file.slice(0,-1)).error)
    const bad=g.snapshot()
    bad.works.mill.remaining=1
    assert.match(preflight(bad),/设备/)
    bad.bag.slots.push({id:bad.bag.next++,item:'no-such-seed',count:1})
    assert.match(preflight(bad),/no-such-seed/)
    const broken=structuredClone(items)
    broken.amaranthSeed.crop.product='greens'
    assert.throws(()=>audit(broken),/引用/)
    const source=JSON.parse(readFileSync(new URL('../tools/amaranth.json',import.meta.url),'utf8'))
    assert.throws(()=>generate({...source,model:'missing'}))
    assert.throws(()=>generate(source,['amaranth']))
    assert.equal(generate(sources()),readFileSync(new URL('../src/content/extra.ts',import.meta.url),'utf8').replaceAll('\r\n','\n'))
}
{
    const runs=[24,30,60,144].map(fps=>{
        const c=new Clock(),g=demo()
        yes(consign(g,'greens',10))
        for(let f=0;f<fps*90;f++) g.advance(c.consume(1/fps))
        verify(g)
        return g.snapshot()
    })
    for(const r of runs) assert.deepEqual(r,runs[0])
}
console.log('M2–M7 规则通过 · 土地与用水、剂量、回放、交易、生产、迁移及新品种')
