import assert from 'node:assert/strict'
import { Game,Clock } from '../src/app/game.ts'
import { Stroke } from '../src/input/actions.ts'
import { toolTarget } from '../src/farm/plots.ts'
import { showcase } from '../src/app/demo.ts'
const game=new Game(),stroke=new Stroke()
game.load(showcase())
const ok=r=>assert.ok(r.ok,r.message)
for (const delay of [380,190]) {
    stroke.visit(20,0)
    assert.equal(stroke.progress(delay/2,delay),.5)
    stroke.visit(21,delay-1)
    assert.equal(stroke.due(delay,delay),-1)
    stroke.cancel()
    assert.equal(stroke.due(3*delay,delay),-1)
    stroke.visit(22,0)
    assert.equal(stroke.due(delay,delay),22)
    assert.equal(stroke.pending,false)
    stroke.cancel()
}
ok(game.work('wide'))
assert.deepEqual(toolTarget(game,23,'water').tiles,[23,22])
ok(game.work('annex'))
assert.deepEqual(toolTarget(game,23,'water').tiles,[23,22,64])
for (const i of [22,23,64]) {
    game.select(i)
    ok(game.till())
    game.bed.water=0
}
ok(game.work('water',23,stroke.watered))
ok(game.work('fill'))
assert.equal(game.work('water',64,stroke.watered).ok,false)
assert.equal(game.data.land.can,3)
stroke.cancel()
ok(game.work('focus'))
ok(game.work('water',64,stroke.watered))
assert.deepEqual([22,23,64].map(i=>game.data.land.beds[i].water),[1,1,2])
for(const i of [9,10,17,18]) assert.deepEqual(toolTarget(game,i,'water'),{key:9,tiles:[9,10,17,18]})
ok(game.work('bush',36))
game.advance(100)
for (const i of [36,37,44,45]) {
    const target=toolTarget(game,i,'harvest')
    assert.equal(target.key,36)
    stroke.visit(target.key,i*10)
}
assert.equal(stroke.due(740,380),36)
ok(game.work('berry',36))
assert.equal(stroke.due(2000,380),-1)
assert.equal(game.quantity('berry'),1)
assert.deepEqual(toolTarget(game,-1,'till'),{key:-1,tiles:[]})
const clock=new Clock()
game.load(showcase())
game.select(36)
ok(game.till())
ok(game.sow())
game.advance(clock.consume(4))
assert.equal(game.plant.age,40)
for(let i=0;i<19;i++)game.advance(clock.consume(.1))
assert.equal(game.plant.age,59)
game.advance(clock.consume(.1))
assert.equal(game.plant.age,60)
console.log('连续作业、双倍速度、跨界重叠、整丛拾取与成熟边界通过')
