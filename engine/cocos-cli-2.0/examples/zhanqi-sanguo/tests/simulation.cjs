const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const home=path.resolve(__dirname,'..')
const ts=require(process.env.TYPESCRIPT_PATH||require('../../../.local/toolchain.json').typescript)
const dir=path.join(home,'.cocos','simulation')
fs.mkdirSync(dir,{recursive:true})
for(const name of ['model','battle']){
 const file=fs.readFileSync(path.join(home,'src',name+'.ts'),'utf8')
 fs.writeFileSync(path.join(dir,name+'.js'),ts.transpile(file,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}))
}
global.localStorage={getItem:()=>null,setItem:()=>{}}
const {Battle,placement}=require(path.join(dir,'battle.js'))
const {Campaign}=require(path.join(dir,'model.js'))
const game=new Campaign(JSON.parse(fs.readFileSync(path.join(home,'public','campaign.json'))))
game.choose(7)
const fields=JSON.parse(fs.readFileSync(path.join(home,'public','fields.json')))
const effects=JSON.parse(fs.readFileSync(path.join(home,'public','effects.json')))
for(const skill of game.data.dic_skill){
    const clip=game.effects[Number(skill.animation.split('&')[1])]
    assert(clip&&clip.ticks>0,'missing timeline '+skill.name)
    for(const track of clip.layers)for(const [,frame] of track.cues)if(frame)assert(effects[frame],frame)
}
for(const id of [5,10,4,14,8,9,12,13,17,19,11,6,15,16,18])game.recruit(id)
const problems=[],counts={}
let continued=0,choices=0
for(const w of game.data.wars){
 try{
    const team=game.roster().slice(0,w.number_battle||5)
    const b=new Battle(game,w,team)
    assert(fields[w.map],'map')
    assert(b.live.length,'party')
    assert(b.enemies.length,'enemy')
    assert(!b.outcome,'ended '+b.outcome)
    assert(b.active.every(u=>b.terrain(u)>0 && Number.isFinite(u.hp) && u.hp>0),'unit')
    assert(b.moves(b.live[0]).size>0,'moves')
    if(!b.question){
        const checkpoint=JSON.parse(JSON.stringify(b.snapshot()))
        const copy=new Battle(game,w,team)
        copy.restore(checkpoint)
        assert.deepEqual(JSON.parse(JSON.stringify(copy.snapshot())),checkpoint,'resume')
        continued++
    }else choices++
 }catch(e){problems.push([w.warid,e.message]);counts[e.message]=(counts[e.message]||0)+1}
}
console.log('starts',game.data.wars.length,counts,problems.slice(0,8))
const report={total:game.data.wars.length,problems,continued,choices,clips:game.data.effects.length,tours:[]}
const branches=[]
for(const option of [1,2]){
 const c=new Campaign(game.data)
 c.choose(7)
 c.recruit(32)
 const w=c.levels[442]
 const b=new Battle(c,w,c.arrange(w,w.number_battle))
 assert.equal(b.question?.options.length,2)
 b.question.answer(option)
 assert(!b.question)
 branches.push(b.objective)
}
assert.notEqual(branches[0],branches[1])
report.branches=branches
for(const starter of [7,8,9]){
 const c=new Campaign(game.data)
 c.choose(starter)
 for(let i=0;i<Number(process.argv[2]||6);i++){
    const w=c.levels[c.save.current],party=c.arrange(w,Math.min(w.number_battle||5,placement(w).length||16))
    c.save.team=party
    assert.equal(c.locked(w),'')
    const b=new Battle(c,w,party)
    const first=[b.round,b.live.map(u=>[u.hid,u.x,u.y]),b.enemies.length,b.lines.length]
    let decisions=0
    while(!b.outcome&&b.steps<1500&&decisions++<2000){
        if(b.question){b.question.answer(1);continue}
        const u=b.ready[0];if(!u)throw Error('stalled '+w.warid)
        b.act(b.order(u))
    }
    const result=b.outcome==='win'&&c.reward(w,party,b.stars(),b.join,[...b.flags])
    console.log(starter,w.warid,w.name,JSON.stringify(first),b.outcome,b.reason,b.steps,b.round,result?.obtained)
    report.tours.push({starter,id:w.warid,result:b.outcome,round:b.round,steps:b.steps,join:result?.obtained})
    if(!result?.next)break
 }
}
fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2))
assert.equal(problems.length,0)
for(const starter of [7,8,9]){
 const tour=report.tours.filter(x=>x.starter===starter)
 const expected=[100,101,213,217,105,106].slice(0,Number(process.argv[2]||6))
 assert.deepEqual(tour.slice(0,expected.length).map(x=>x.id),expected)
 assert(tour.slice(0,expected.length).every(x=>x.result==='win'))
}
