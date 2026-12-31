import { Game } from './game.ts'
import { give } from '../bag/stacks.ts'
import { dayLength } from '../content/items.ts'

// 可反复重建的展台局，完全留在内存，不属于任意个人槽位。
export function showcase() {
    const g=new Game()
    for (const id of [26,27]) { g.select(id);g.till();g.sow() }
    g.advance(60)
    const s=g.data
    s.cash=36
    s.sales=20
    s.juice=5
    s.tick=2*dayLength+1
    s.bonusUntil=s.tick+200
    for (const [key,n] of Object.entries({pond:1,greensSeed:5,greens:10,bean:2,amaranth:2,oilseed:6,oilseedSeed:3,compost:1}))
        give(s.bag,key,n)
    g.select(9)
    g.build()
    g.select(27)
    return g.snapshot()
}
