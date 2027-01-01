const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const d=require('../public/game.json')
const {frames}=require('../public/catalog.json')
const ccbs=require('../reference/ccb.json')
const art=require('../import-report.json').art
require('./simulation.cjs')
const {Battle}=require('../.cocos/model/battle.js')
const {Village,newVillage}=require('../.cocos/model/model.js')
assert.equal(Object.keys(ccbs).length,29)
assert.ok(Object.values(ccbs).every(x=>x.binary&&x.nodes.length))
assert.equal(Object.keys(d.screens).length,13)
for(const layers of Object.values(d.screens))for(const node of layers){
    if(node.key)assert.ok(frames[node.key],node.key)
    assert.ok(Number.isFinite(node.x+node.y+node.w+node.h))
}
assert.equal(art.obstacles.length,21)
for(let j=0;j<21;j++)assert.equal(d.defs[(600+j)*100+1].img,art.obstacles[j])
assert.equal(Object.keys(art.clips).length,81)
assert.equal(Object.keys(art.adaptations).length,8)
for(const u of Object.values(d.units).filter(u=>u.t>=7&&u.t<=10)){
    for(const act of ['run','stand','attack1'])for(const dir of ['lefttop','left','leftbottom']){
        const frameset=d.anims[u.anim+'_'+act+'_'+dir]
        if(u.t===7&&act==='stand')assert.equal(frameset.length,1,'wizard idle is a single frame in the supplied clip')
        else assert.ok(new Set(frameset.map(f=>f[0])).size>1,u.anim+' '+act+' '+dir)
        assert.ok(frameset.every(f=>frames[f[0]]))
    }
}
const atlases=new Set(Object.values(frames).map(f=>f.file))
for(const f of fs.readdirSync(path.resolve(__dirname,'../assets')))assert.ok(atlases.has('assets/'+f),f)
const trapCount=[...d.villages,...d.levels.map(s=>s.layout)].flat().filter(b=>d.defs[b[0]*100+1].trigger).length
assert.equal(trapCount,689)
const combat=(layout,army={1:1})=>new Battle(d,{rules:4,level:0,army,ranks:{},layout:[...layout,[100,1,28,28]],orders:[],ticks:0})
const spot={x:12.5,y:12.5}
for(const trap of [501,502,503]){
    const battle=combat([[trap,1,12,12]],{1:1,9:1})
    assert.ok(battle.forts[0].hidden)
    assert.ok(battle.order(9,spot))
    battle.advance()
    assert.ok(battle.forts[0].hidden)
    assert.ok(battle.order(1,spot))
    battle.advance()
    const f=battle.forts[0]
    assert.equal(f.hidden,false)
    const soldier=battle.troops.find(t=>t.d.t===1)
    soldier.d={...soldier.d,speed:0}
    for(let t=0;t<f.d.delay-1;t++)battle.advance()
    assert.equal(soldier.hp,soldier.d.hp)
    battle.advance()
    assert.equal(f.hp,0)
    assert.equal(soldier.hp,trap===501?0:soldier.d.hp-f.d.power)
    assert.equal(battle.troops[0].hp,battle.troops[0].d.hp)
    assert.equal(battle.percent,0)
}
const spring=combat([[501,1,12,12]],{4:4})
for(let i=0;i<4;i++)spring.order(4,spot)
for(let i=0;i<10;i++)spring.advance()
assert.equal(spring.troops.length,1)
const cannon=combat([[300,1,15,15]])
cannon.order(1,spot)
const u=cannon.troops[0]
for(let t=0;t<13;t++)cannon.advance()
assert.equal(u.hp,u.d.hp)
cannon.advance()
assert.equal(u.hp,u.d.hp-d.defs[30001].damage)
const mortar=combat([[304,1,15,15]])
assert.ok(mortar.order(1,{x:13.5,y:16}))
mortar.advance()
assert.equal(mortar.projectiles.length,0)
const air=combat([[303,1,15,15]],{1:1,9:1})
air.order(1,spot)
air.advance()
assert.equal(air.projectiles.length,0)
air.order(9,spot)
air.advance()
assert.equal(air.projectiles[0].victim.d.t,9)
const tesla=combat([[305,1,15,15]])
assert.ok(tesla.forts[0].hidden)
tesla.order(1,{x:12.5,y:16})
tesla.advance()
assert.equal(tesla.forts[0].hidden,false)
// Rules 5. Keep the old rules 4 examples above as replay guards.
function stationary(t,dx=6,dy=0,type=1){
    const a=new Battle(d,{rules:5,level:0,army:{},ranks:{},layout:[[t,1,18,18],[100,1,28,28]],orders:[]})
    const tower=a.forts[0]
    const unit=d.units[type*100+1]
    const target={id:1,d:unit,x:tower.x+dx,y:tower.y+dy,hp:unit.hp,guard:false}
    a.troops=[target]
    a.soldier=()=>{}
    const until=tick=>{while(a.tick<tick)a.advance()}
    return {a,tower,target,until}
}
for(const [dx,dy,first] of [[6,0,40],[0,6,30]]){
    const {a,tower,target,until}=stationary(304,dx,dy)
    until(2)
    assert.equal(tower.cast.turn,first-30)
    assert.equal(tower.cast.launch,first-17)
    until(first)
    assert.equal(target.hp,target.d.hp)
    const nearby={...target,id:2}
    a.troops.push(nearby)
    target.x+=12
    tower.hp=0
    a.advance()
    assert.equal(target.hp,target.d.hp-tower.d.damage)
    assert.equal(nearby.hp,target.d.hp)
}
for(const [dx,dy] of [[2,1],[3,3],[12,-12]]){
    const {a,target,until}=stationary(304,dx,dy)
    until(180)
    assert.equal(target.hp,target.d.hp)
    assert.equal(a.projectiles.length,0)
}
{
    const {a,tower,target,until}=stationary(300)
    until(2)
    assert.equal(tower.cast.launch,3)
    tower.hp=0
    until(35)
    assert.equal(target.hp,target.d.hp)
    assert.equal(a.projectiles.length,0)
}
{
    const {a,target,until}=stationary(300)
    until(4)
    assert.equal(a.projectiles.length,1)
    const next={...target,id:2}
    target.hp=0
    a.troops.push(next)
    until(17)
    assert.equal(next.hp,next.d.hp)
    assert.equal(target.hp,0)
    until(21)
    assert.equal(next.hp,next.d.hp-d.defs[30001].damage)
}
{
    const {a,tower,target,until}=stationary(303)
    until(30)
    assert.equal(tower.lock,undefined)
    assert.equal(target.hp,target.d.hp)
    const flying={...target,id:2,d:d.units[901],hp:d.units[901].hp}
    a.troops.push(flying)
    until(49)
    assert.equal(flying.hp,flying.d.hp-tower.d.damage)
}
for(const killed of [true,false]){
    const a=new Battle(d,{rules:5,army:{},ranks:{},layout:[[100,1,18,18]],orders:[]})
    const f=a.forts[0],unit=d.units[101]
    const soldier={id:1,d:unit,x:f.x-2.25,y:f.y,hp:unit.hp,next:0,guard:false,attack:0,route:[],walking:false}
    a.troops=[soldier]
    for(let t=0;t<15;t++)a.advance()
    assert.equal(soldier.attack,15)
    assert.equal(f.hp,f.d.hp)
    if(killed)soldier.hp=0
    a.advance()
    assert.equal(f.hp,f.d.hp-(killed?0:unit.damage))
}
console.log('PASS: rules 5 windup, steering, blind zone, unit types, death before release, in-flight tracking and single target damage')
const ledger=combat([[202,1,14,14]])
ledger.forts[0].hp/=2
assert.equal(ledger.plunder(1000,true),250)
assert.equal(ledger.plunder(1000,false),0)
assert.equal(ledger.percent,0)
const {rating}=require('../.cocos/model/battle.js')
const {resourcePrice}=require('../.cocos/model/model.js')
for(const [n,price] of [[1,1],[100,1],[999,9],[1000,5],[10000,25],[100000,125],[1000000,600],[10000000,3000]])assert.equal(resourcePrice(d,n),price)
for(const [a,b,n,delta] of [[0,0,0,-16],[0,0,1,6],[0,0,2,11],[0,0,3,16],[399,0,3,16],[400,0,3,3],[0,400,3,30],[0,400,0,-2]])assert.equal(rating(a,b,n),delta)
const village=new Village(d,newVillage(d,8))
for(const b of village.p.buildings)b.locked=false
for(const q of [203,100,2,4])village.p.buildings.push({t:q,l:q===100?8:10})
for(const [i,item] of d.achievements.entries()){
    const p=village.p
    if(item.action==='npc_stars')p.stars[0]=item.target
    else if(item.action==='destroy')p.stats['destroy'+item.t]=item.target
    else if(item.action==='loot')p.stats['loot'+item.resource]=item.target
    else p.stats[item.action]=item.target
    const before=p.gems
    assert.ok(village.claim(i),item.title)
    assert.equal(p.gems,before+item.gems)
    assert.ok(!village.claim(i))
}
console.log('PASS: CCB inventory, animated clips, atlases, 689 trap locations, eject limit, delayed hit, mortar, air, Tesla, proportional loot, 45 local award tiers')
