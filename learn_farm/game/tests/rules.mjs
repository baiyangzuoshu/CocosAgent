// Node 22.16+ 通过 --experimental-strip-types 运行。这里不引入 cc 或浏览器。
import assert from 'node:assert/strict'
import { cellAt, cellName, Field, side } from '../src/farm/field.ts'

assert.equal(side, 8)
for (let z=0; z<8; z++) for (let x=0; x<8; x++) {
    const id = z*8+x
    assert.equal(cellAt(x,z),id)
    assert.equal(cellAt(x+.999999,z+.999999),id)
    assert.equal(cellName(id),'ABCDEFGH'[x]+(z+1))
}
for (const v of [-1e-7,8,8.01,Infinity,NaN]) {
    assert.equal(cellAt(v,3),-1)
    assert.equal(cellAt(5,v),-1)
}
const field = new Field()
assert.equal(cellName(field.selected),'D4')
for (const id of [-1,.4,64,NaN]) field.select(id)
assert.equal(field.selected,27)
assert.equal(field.undo(),false)
for (let i=0; i<64; ++i) {
    field.select(i)
    field.edit()
    assert.equal(field.soil.size,i+1)
}
field.select(0)
field.edit()
assert.equal(field.soil.size,63)
assert.equal(field.soil.has(0),false)
field.undo()
assert.equal(field.soil.size,64)
for (let i=63; i>=0; --i) {
    field.select((i+7)%64)
    assert.equal(field.undo(),true)
    assert.equal(field.selected,i)
    assert.equal(field.soil.size,i)
}
assert.equal(field.canUndo,false)
for (let i=0; i<129; ++i) field.edit()
for (let i=0; i<128; ++i) assert.equal(field.undo(),true)
assert.equal(field.undo(),false)
assert.equal(field.soil.size,1)
console.log('通过 · 64 格映射、半开边界、逐格开垦与恢复、跨格撤销、128 条历史上限')
