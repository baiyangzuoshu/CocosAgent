// Independent native-function comparisons, not a headless build of the complete old client.
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
require('./simulation.cjs')
const root=path.resolve(__dirname,'../.cocos/model')
const {Battle}=require('../.cocos/model/battle')
const {inEllipse}=require('../.cocos/model/roads')
const {resourcePrice}=require('../.cocos/model/model')
const data=require('../public/game.json')
const levels=require('../.cocos/model/simulation.json')
const cases=[]
for(const n of [1,99,100,251,999,1000,9999,10000,99000,100000,500000,1000000,3500000]){
    cases.push({type:'price',label:n,input:'P '+n,expected:[resourcePrice(data,n)]})
}
for(const range of [4,6,7,9,11]){
    for(let x=-12;x<13;x+=.5)for(let y=0;y<13;y+=.5){
        cases.push({type:'ellipse',label:[x,y,range],input:['E',x,y,range].join(' '),expected:[Number(inEllipse({x,y},{x:0,y:0},range))]})
    }
}
for(const d of Object.values(data.defs).filter(d=>d.t===202)){
    for(const damage of [1,Math.floor(d.hp/2),d.hp-1,d.hp,d.hp+1]){
        const battle=new Battle(data,{rules:5,army:{},layout:[[202,d.l,10,10],[100,1,20,20]],stores:[[1,1,873,0]]})
        const f=battle.forts[0]
        battle.hit(f,damage)
        cases.push({type:'health',label:[d.hp,damage],input:['H',d.hp,damage,873].join(' '),
            expected:[f.hp,Number(f.hp<=0),battle.plunder(873,true)]})
    }
}
for(const row of levels){
    const layout=row.index>=0?data.levels[row.index].layout:data.villages[-row.index]
    const battle=new Battle(data,{rules:5,army:{},layout})
    const buildings=battle.forts.filter(f=>f.d.t<600&&!f.d.trigger&&!f.hidden)
    const dst=buildings.find(f=>f.d.t===100)
    for(const t of [1,2,3,4,5,7,10]){
        const src={...row.drop,d:data.units[t*100+1],target:dst}
        const path=battle.search(src,dst)
        const map=buildings.map(f=>[f.b.id,f.b.t,f.d.n,f.x,f.y].join(' ')).join('\n')
        cases.push({type:'path',label:[row.index,t],input:['A',buildings.length,dst.b.id,src.x,src.y,src.d.radius,src.d.prefer].join(' ')+'\n'+map,
            expected:[src.target.b.id,...path]})
        const unit={...row.drop,d:src.d}
        battle.choose(unit,true)
        const initial=unit.target.b.id
        const route=battle.search(unit,unit.target)
        cases.push({type:'target',label:[row.index,t],input:['A',buildings.length,0,src.x,src.y,src.d.radius,src.d.prefer].join(' ')+'\n'+map,
            expected:[initial,unit.target.b.id,...route]})
    }
}
// Use a fixed victim to isolate the source AI and its command, animation and missile clock.
function compareHits(type,key,dx,dy,ticks,battle,victim){
    const expected=[0]
    for(let t=0;t<ticks;t++){
        const hp=victim.hp
        battle.advance()
        if(victim.hp!==hp)expected.push(t,hp-victim.hp)
    }
    cases.push({type,label:[key,dx,dy],input:['T',key,dx,dy,ticks].join(' '),expected})
}
for(const d of Object.values(data.defs).filter(d=>d.t>=300&&d.t<=305)){
    for(const [dx,dy] of [[0,0],[.5,-.5],[2,1],[3,3],[3,-3],[-4,-4],[5,5],[-6,0],[0,-6],[6,0],[0,6],[-3,6],[8,1],[8,8],[-10,-7],[12,-12]]){
        const battle=new Battle(data,{rules:5,army:{},orders:[],ranks:{},layout:[[d.t,d.l,18,18],[100,1,30,30]]})
        const f=battle.forts[0]
        f.hidden=false
        const victim={id:1,d:data.units[d.t===303?901:101],x:f.x+dx,y:f.y+dy,hp:10000000,guard:false}
        battle.troops=[victim]
        battle.soldier=()=>{}
        compareHits('tower',d.t*100+d.l,dx,dy,270,battle,victim)
    }
}
for(const d of Object.values(data.units).filter(d=>d.t<=5)){
    const battle=new Battle(data,{rules:5,army:{},orders:[],ranks:{},layout:[[100,1,18,18]]})
    const f=battle.forts[0]
    f.hp=10000000
    battle.troops=[{id:1,d,x:f.x-2.25,y:f.y,hp:d.hp,next:0,guard:false,attack:0,route:[],walking:false}]
    compareHits('soldier',d.t*100000+d.l,2.25,0,d.t===5?20:270,battle,f)
}
const exe=path.join(root,process.platform==='win32'?'reference.exe':'reference')
const text=execFileSync(exe,[],{input:cases.map(v=>v.input).join('\n')+'\n',encoding:'utf8',timeout:45000,maxBuffer:1024*1024})
const lines=text.trim().split(/\r?\n/)
assert.equal(lines.length,cases.length)
const report={inputs:require('../.cocos/model/reference-inputs.json'),rules:5,cases:{},clockMs:50,timelines:[],mismatch:[]}
for(const [i,a] of cases.entries()){
    report.cases[a.type]=(report.cases[a.type]||0)+1
    const actual=lines[i].split(' ').map(Number)
    if(a.type==='tower'&&a.label[0]%100===1&&a.label[1]+a.label[2]===6&&a.label.includes(0)||a.type==='soldier'&&a.label[0]%100000===1){
        assert.ok(actual.length>1)
        report.timelines.push({key:a.label[0],dx:a.label[1],dy:a.label[2],hits:Array.from({length:(actual.length-1)/2},(_,i)=>actual.slice(i*2+1,i*2+3))})
    }
    if(JSON.stringify(actual)!==JSON.stringify(a.expected))report.mismatch.push({type:a.type,label:a.label,actual,expected:a.expected})
}
fs.writeFileSync(path.join(root,'reference-result.json'),JSON.stringify(report,null,2))
console.log('C++ comparisons',report.cases,'differences',report.mismatch.length,report.mismatch.slice(0,2))
assert.equal(report.mismatch.length,0)
