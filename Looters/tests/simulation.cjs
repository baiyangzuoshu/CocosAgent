// Exercise the TypeScript domain modules without a browser or any player save.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const ts=require(require(path.join(root,'../engine/cocos-cli-2.0/.local/toolchain.json')).typescript)
const dir=path.join(root,'.cocos','model')
fs.mkdirSync(dir,{recursive:true})
for(const module of ['model','roads','battle']){
    const source=fs.readFileSync(path.join(root,'src',module+'.ts'),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}})
    fs.writeFileSync(path.join(dir,module+'.js'),js.outputText)
}
const {newVillage,Village,clock}=require(path.join(dir,'model'))
const {Battle,mission}=require(path.join(dir,'battle'))
const data=require('../public/game.json')
const catalog=require('../public/catalog.json')
for(const file of [...Object.values(catalog.frames).map(f=>f.file),...Object.values(catalog.audio)])assert.ok(fs.existsSync(path.join(root,file)),file)
for(const d of Object.values(data.defs))assert.ok(catalog.frames[d.img],d.img)
assert.equal(data.levels.length,50)
assert.equal(data.villages.length,9)
const p=newVillage(data,0),v=new Village(data,p)
assert.deepEqual([p.gold,p.food,p.gems],[750,750,500])
assert.equal(v.collect(202),250)
assert.equal(v.collect(202),0)
assert.ok(!v.canPlace(2,21,20))
const spot=v.site(2,{x:26,y:26})
const b=v.place(2,spot)
assert.equal(v.free,0)
assert.equal(v.place(200,v.site(200,{x:10,y:10})),undefined)
assert.ok(v.hurry(b))
assert.equal(v.free,1)
assert.ok(!v.teach(b,1))
assert.ok(v.teach(b,4))
v.untrain(b)
assert.equal(p.food,550)
for(let i=0;i<15;i++)assert.equal(v.teach(b,1),'')
assert.equal(v.used(),15)
assert.ok(v.hurry(b))
assert.equal(p.army[1],15)
for(let i=1;i<=8;i++){
    const v=new Village(data,newVillage(data,i))
    assert.equal(v.hall,i)
    assert.ok(v.used()<=v.space())
    assert.ok(v.free>0)
    assert.ok(v.p.gold<=v.cap('gold'))
}
const run=[]
for(let index=-8;index<50;index++){
    const m=mission(v,index)
    const a=new Battle(data,m)
    assert.equal(a.forts.filter(f=>f.d.t===100).length,1)
    assert.ok(a.total>0)
    const tower=a.forts.find(f=>f.d.damage>0)||a.forts.find(f=>f.d.t===100)
    const candidates=[]
    for(let x=.5;x<44;x++)for(let y=.5;y<44;y++){
        if(a.canDrop({x,y},1))candidates.push({x,y,d:Math.hypot(x-tower.x,y-tower.y)})
    }
    const drop=candidates.sort((a,b)=>a.d-b.d)[0]
    assert.ok(drop)
    for(let j=0;j<(index===0?15:2);j++)assert.ok(a.order(1,drop))
    assert.ok(!a.canDrop({x:tower.x,y:tower.y},1))
    const ticks=index===0?1500:74
    for(let i=0;i<ticks&&a.percent<100&&!a.exhausted;i++)a.advance()
    m.ticks=a.tick
    const replay=new Battle(data,structuredClone(m))
    replay.restore()
    assert.deepEqual(replay.forts.map(f=>f.hp),a.forts.map(f=>f.hp))
    assert.deepEqual(replay.troops.map(t=>[t.x,t.y,t.hp]),a.troops.map(t=>[t.x,t.y,t.hp]))
    if(index===0){
        assert.equal(a.stars,3)
        p.active=m
        a.settle(v);a.settle(v)
        assert.equal(p.reports.length,1)
        assert.equal(p.stars[0],3)
    }
    run.push({index,name:m.name,objects:a.forts.length,drop,ticks:a.tick,percent:a.percent,replay:true})
}
fs.writeFileSync(path.join(dir,'simulation.json'),JSON.stringify(run,null,2))
console.log('OK: 9 village layouts, 50 campaign and 8 outpost loads, deployment and replay checks. First raid',run[8])
