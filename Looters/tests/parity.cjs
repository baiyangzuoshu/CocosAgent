const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
require('./simulation.cjs')
const dir=path.resolve(__dirname,'../.cocos/model')
const {Battle}=require('../.cocos/model/battle.js')
const levels=require('../.cocos/model/simulation.json')
const d=require('../public/game.json')
const {isDeepStrictEqual}=require('node:util')
const tests=[],victories=[],previous=[],fourth=[]
for(const rules of [5,4,3])for(const ref of levels){
    const level=ref.index
    for(const mode of (level>=0?['foot','mixed','dragons']:['foot','mixed'])){
        const mixed=mode==='mixed',dragons=mode==='dragons'
        const army=dragons?{9:10}:mixed?Object.fromEntries(Array.from({length:14},(_,i)=>[i+1,1])):{1:15}
        const ranks=dragons?{9:3}:{}
        const m={rules,gold:dragons?d.levels[level].gold:8701,food:dragons?d.levels[level].food:8273,level,army,ranks,orders:[],ticks:0}
        const battle=new Battle(d,m)
        const hall=battle.forts.find(f=>f.d.t===100)
        if(dragons){
            assert.ok(army[9]*d.units[903].size<=d.hall.at(-1).max[1]*d.defs[106].space)
            const target=battle.forts.find(f=>f.d.t===303)||hall
            let drop,best=Infinity
            for(let x=.5;x<44;x++)for(let y=.5;y<44;y++){
                const n=(x-target.x)**2+(y-target.y)**2
                if(n<best&&battle.canDrop({x,y},9)){drop={x,y};best=n}
            }
            for(let i=0;i<army[9];i++)assert.ok(battle.order(9,drop))
        }else if(mixed){
            for(let t=1;t<=14;t++)assert.ok(battle.order(t,t===11?hall:ref.drop))
        }else for(let i=0;i<15;i++)assert.ok(battle.order(1,ref.drop))
        while(battle.tick<3600&&!battle.exhausted&&battle.percent<100)battle.advance()
        const expected={gold:battle.plunder(m.gold,true),food:battle.plunder(m.food,false),ticks:battle.tick,percent:battle.percent,stars:battle.stars}
        expected.destroyed={}
        expected.xp=0
        for(const f of battle.forts)if(f.hp<=0&&!f.d.trigger){
            expected.destroyed[f.d.t]=(expected.destroyed[f.d.t]||0)+1
            expected.xp+=f.d.destroyXP||0
        }
        if(dragons){
            assert.equal(battle.stars,3)
            assert.equal(expected.gold,m.gold)
            assert.equal(expected.food,m.food)
            if(rules===5)victories.push({level:level+1,drop:m.orders[0].slice(2),ticks:expected.ticks,stars:battle.stars})
        }
        const row={level,army,mode,ranks,gold:m.gold,food:m.food,orders:m.orders,expected}
        if(rules===3)previous.push(row)
        if(rules===4)fourth.push(row)
        tests.push({rules,...row})
    }
}
// This checksum was captured from the original rules 3 run before adding the new retarget logic.
const legacySha256=require('node:crypto').createHash('sha256').update(JSON.stringify(previous)).digest('hex')
assert.equal(legacySha256,'4ef73a497be9494ed4df2931613a51a9fd41a79eb1ef1861886dcd5df2c2693c')
const fourthSha256=require('node:crypto').createHash('sha256').update(JSON.stringify(fourth)).digest('hex')
assert.equal(fourthSha256,'804162884901c886bfd6c4d479d2f3fff6cd3d8e63cebe70fa04cb0f61e0ec7b')
fs.writeFileSync(path.join(dir,'samples.json'),JSON.stringify(tests))
async function main(){
    const cwd=path.resolve(__dirname,'../server')
    const exe=process.platform==='win32'?'.build/lua.exe':'.build/skynet/3rd/lua/lua'
    const proc=spawn(path.join(cwd,exe),['../tests/parity.lua'],{cwd,windowsHide:true,stdio:'inherit'})
    assert.equal((await once(proc,'exit'))[0],0)
    const results=require('../.cocos/model/parity.json')
    assert.equal(results.length,tests.length)
    const mismatch=results.flatMap((r,i)=>Object.keys(tests[i].expected).some(key=>!isDeepStrictEqual(r[key],tests[i].expected[key]))?
        [{rules:tests[i].rules,level:tests[i].level,mode:tests[i].mode,actual:r,expected:tests[i].expected}]:[])
    assert.equal(victories.length,50)
    const report={rules:5,tests:tests.length,latest:tests.length-previous.length-fourth.length,
        fourth:{rules:4,count:fourth.length,sha256:fourthSha256},legacy:{rules:3,count:previous.length,sha256:legacySha256},campaigns:50,outposts:8,fields:Object.keys(tests[0].expected),perLayout:['15 warriors','10 unit types and 4 spells'],campaignOnly:'10 level 3 dragons, synthetic 200-space army',victories,mismatch}
    fs.writeFileSync(path.join(dir,'comparison.json'),JSON.stringify(report,null,2))
    console.log('Compared',report.tests,'simulations. Differing scores/ticks:',mismatch.length)
    assert.deepEqual(mismatch.slice(0,5),[])
}
main().catch(e=>{console.error(e);process.exitCode=1})
