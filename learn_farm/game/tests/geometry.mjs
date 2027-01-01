import assert from 'node:assert/strict'
import { cornersOf, neighbors, maskFor, quarter, innerCorner } from '../src/world/dual.ts'
import { illuminate,projectShade,swayVertices } from '../src/world/light.ts'
for (let mask=0;mask<16;mask++) {
    const full=neighbors(1,1,false)
    assert.equal(maskFor(full,id=>mask & 1<<full.indexOf(id)),mask)
    const parts=full.map((_,i)=>quarter(mask,i))
    const count=mask.toString(2).split('1').length-1
    assert.equal(parts.filter(p=>p.length).length,count)
    assert.equal(!!innerCorner(mask).length,count===3)
    parts.forEach((part,i)=>{
        if (!part.length) return
        assert.ok(part.every(p=>p.every(n=>Math.abs(n)<=.5)))
        for (const axis of [0,1]) {
            const adjacent=i^(axis?3:1)
            const seam=part.filter(p=>p[axis]===0).map(p=>p[1-axis]).sort()
            assert.equal(seam.length>0,!!parts[adjacent].length)
            if (seam.length) {
                const other=parts[adjacent].filter(p=>p[axis]===0).map(p=>p[1-axis]).sort()
                assert.ok(seam.includes(other.find(t=>Math.abs(t)===.5)))
            }
        }
    })
}
for (let id=0;id<70;id++) {
    const changed=[]
    for (let x=0;x<=10;x++) for (let z=0;z<=8;z++)
        if (maskFor(neighbors(x,z,true),i=>i===id)) changed.push([x,z])
    assert.deepEqual(changed.sort(),cornersOf(id).sort())
}
const vertices=[1,.08,2,1,.95,2]
assert.deepEqual(swayVertices(vertices,undefined),vertices)
const wind=swayVertices(vertices,2)
assert.equal(wind[0],vertices[0])
assert.ok(Math.abs(wind[3]-1)>0 && Math.abs(wind[3]-1)<.05)
const mesh={positions:[0,0,0,1,0,0,0,1,1, 0,0,0,0,1,1,-1,0,1],indices:[0,1,2,3,4,5],
    colors:Array.from({length:6},(_,k)=>[120+k,80,92,255]).flat()}
illuminate(mesh,0,0)
assert.deepEqual(mesh.colors.slice(0,4),mesh.colors.slice(12,16))
assert.notEqual(mesh.colors[4],mesh.colors[20])
const tip=[4,1.08,2]
const shadow=projectShade(tip,.08)
assert.ok(Math.abs(shadow[0]-4.58)<1e-8 && Math.abs(shadow[2]-1.64)<1e-8)
assert.deepEqual(projectShade(shadow,.08),shadow)
console.log('16 种四邻、70 格各影响 4 片、两面法线、摇摆权重和固定光向通过')
