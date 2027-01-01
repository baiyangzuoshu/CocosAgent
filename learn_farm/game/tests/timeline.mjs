import assert from 'node:assert/strict'
import { timeline } from '../src/app/timeline.ts'
import { Game } from '../src/app/game.ts'
import { claim,consign,order } from '../src/trade/wharf.ts'
import { quote } from '../src/trade/checkout.ts'

const row=(kind,item='',channel)=>({kind,item,channel,view:'测试',hint:'',cash:0,cell:'D4'})
const ok=r=>assert.ok(r.ok,r.message)
for (const ms of [0,299999.99,300000,300000.01]) {
    const t=timeline(),empty=t.report(0)
    assert.equal(empty.firstActionSeconds,null)
    assert.equal(empty.firstHelpSeconds,null)
    assert.equal(empty.completionSeconds,null)
    assert.equal(t.append(0,row('求助')).previousAction,null)
    t.append(0,row('采收','greens'))
    t.append(0,row('买种','greensSeed','菜社'))
    t.append(0,row('卖菜','bean','茶棚'))
    t.append(0,row('买种','greensSeed','菜社'))
    assert.equal(t.report(0).completionSeconds,null)
    t.append(0,row('卖菜','greens','茶棚'))
    assert.equal(t.append(0,row('人工提示')).previousAction,5)
    t.append(ms,row('买种','greensSeed','菜社'))
    assert.equal(t.append(ms+1,row('求助')),undefined)
    const r=t.report(350000)
    assert.equal(r.firstHelpSeconds,0)
    assert.equal(r.firstActionSeconds,0)
    assert.equal(r.completionSeconds,ms>300000?null:Math.floor(ms)/1000)
    assert.equal(r.duration,r.completionSeconds??300)
    assert.equal(r.events.length,ms>300000?7:8)
    assert.equal(r.prompts,1)
    assert.equal(r.firstSale,5)
}
for (const channel of ['菜社','茶棚','班船']) {
    const g=new Game(),t=timeline()
    const append=(kind,item,channel)=>t.append(g.data.tick*100,{...row(kind,item,channel),cash:g.data.cash})
    const report=()=>t.report(g.data.tick*100)
    g.onAction=append
    const deal=(kind,item)=>g.trade(quote(g.data,kind,item,1))
    assert.equal(deal('buy','greensSeed').ok,false)
    assert.equal(order(g,0,1).ok,false)
    assert.equal(report().events.length,0)
    ok(g.till());ok(g.sow());g.advance(60);ok(g.harvest())
    if (channel==='菜社') ok(deal('sell','greens'))
    if (channel==='茶棚') {
        ok(order(g,0,1))
        assert.equal(order(g,0,1).ok,false)
    }
    if (channel==='班船') {
        ok(consign(g,'greens',1))
        g.advance(1239)
        assert.equal(report().firstSale,null)
        assert.equal(claim(g,1).ok,false)
        g.advance(1)
        assert.equal(g.data.dock.due,6)
        assert.equal(g.data.cash,0)
        const e=append('求助')
        assert.equal(report().events[e.previousAction].kind,'寄售')
        g.advance(500)
        ok(claim(g,1))
        assert.equal(claim(g,1).ok,false)
    }
    assert.equal(report().completionSeconds,null)
    ok(deal('buy','greensSeed'))
    const r=report()
    assert.equal(r.events[r.firstSale].channel,channel)
    assert.equal(r.events.filter(e=>e.kind==='卖菜').length,1)
    assert.equal(r.events.at(-1).cash,channel==='菜社'?3:4)
    assert.equal(r.completionSeconds,channel==='班船'?180:6)
    if (channel==='班船') assert.deepEqual(r.events.slice(3).map(e=>e.kind),['寄售','卖菜','求助','收船','买种'])
}
console.log('M11 现实五分钟边界、求助、三条销售路径与收船去重通过')
