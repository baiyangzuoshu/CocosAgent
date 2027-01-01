import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/battle.ts'
import levels from '../public/levels.json' with {type:'json'}
import { command } from './driver.mjs'

const neutral={dir:-1,fire:false,pulse:false}
const idle=(game,n)=>{ for (let i=0;i<n;i++) game.tick(neutral) }

test('首关抵住砖墙不会抖动，开炮后能打通去路',()=>{
    const b=new Battle(levels[0])
    for(let i=0;i<20;i++) {
        b.tick({...neutral,dir:2})
        assert.equal(b.player.y,10)
    }
    b.tick({...neutral,dir:2,fire:true})
    assert.equal(b.map[11][9],'.')
    b.tick({...neutral,dir:2})
    assert.ok(b.player.y>10)
    idle(b,12)
    assert.equal(b.player.recoil,0)
})

test('电磁脉冲冻结位置，充能时不能连续释放',()=>{
    const b=new Battle(levels[0])
    idle(b,98)
    const t=b.enemies[0], y=t.y
    b.tick({...neutral,pulse:true})
    assert.equal(b.freeze,3)
    idle(b,90)
    assert.equal(t.y,y)
    b.tick({...neutral,pulse:true})
    assert.ok(b.freeze<1.6 && b.charge<.1)
    idle(b,120)
    assert.notEqual(t.y,y)
})

test('只朝上连射时侧翼会攻破电台，结算后不再加分或受伤',()=>{
    const b=new Battle(levels[0])
    for(let i=0;i<3600 && !b.result;i++) b.tick({...neutral,fire:true})
    assert.equal(b.result,'lost')
    assert.equal(b.baseHP,0)
    const score=b.score, time=b.time
    idle(b,200)
    assert.equal(b.score,score)
    assert.equal(b.time,time)
})

for (const [i,l] of levels.entries()) {
    test('第 '+(i+1)+' 关 '+l.title+' · 校验路径、正常输入通关、装甲耗尽',()=>{
        const walls=l.map.flatMap((row,y)=>[...row].flatMap((ch,x)=>ch==='X'?[{x,y}]:[]))
        const b=new Battle(l)
        const total=l.wave.split(' ').length
        const seen=new Set()
        for (let turn=0;turn<1100 && !b.result;turn++) {
            const input=command(b.player,[...b.enemies],walls,b.charge>=1)
            for(let frame=0;frame<7 && !b.result;frame++) {
                b.tick({dir:frame>0 && input.tap?-1:input.dir, fire:true, pulse:input.pulse, aimOnly:input.tap})
                for(const t of [b.player,...b.enemies]) {
                    const tile=b.map[Math.round(t.y)]?.[Math.round(t.x)]
                    assert.ok(tile==='.' || tile==='+','进入阻挡格 '+tile)
                    if (t.kind!=='p') seen.add(t.id)
                }
            }
        }
        assert.equal(b.result,'won')
        assert.equal(b.killed,total)
        assert.equal(seen.size,total)
        assert.ok(b.score>=total*100)
        const unattended=new Battle(l)
        idle(unattended,60*60)
        assert.equal(unattended.result,'lost')
    })
}
