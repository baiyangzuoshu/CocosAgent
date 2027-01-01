// Exercise the actual single-file delivery with no HTTP server or external network.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import * as web from '../../engine/cocos-cli-2.0/tools/web-test.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const dir=fileURLToPath(new URL('../.cocos/offline/',import.meta.url))
mkdirSync(dir,{recursive:true})
const mode=process.argv[2]||'canvas'
assert(['canvas','webgl'].includes(mode))
const browser=await chromium.launch({headless:true,timeout:180000,args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-compositing']})
const report={mode,pass:false,requests:[],errors:[],steps:[]}
const root='Canvas/Village'
const ui=web.createUI(root)
const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:864,height:486}})
page.setDefaultTimeout(240000)
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,160))})
page.on('request',r=>{if(!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))report.requests.push(r.url().split('/').pop())})
const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('looters.web.v1.village.0')))
const tap=async(...list)=>{for(const id of list){await ui.click(page,id);report.steps.push(id)}}
const capture=async label=>page.screenshot({path:dir+mode+'-'+label+'.jpg',quality:92})
const ready=()=>web.ready(page,mode,root+'/Chief',240000)
try{
    const url=new URL('../dist/web/standalone.html',import.meta.url)
    url.searchParams.set('renderer',mode)
    await page.goto(url.href,{waitUntil:'commit'})
    await ready()
    await tap('B2Collect','Shop','Category4','Buy2','ConfirmPlot','Actionhurry','Accelerate','Actiontrain',...Array(16).fill('Type1'),'TrainAll','Close','B55','Settings','Profiles','Slot3')
    await ui.wait(page,'Chief')
    await capture('outpost')
    await tap('Settings','Profiles','Slot0')
    const before=await read()
    assert.equal(before.gold,1000)
    assert.equal(before.army[1],16)
    await page.reload({waitUntil:'commit'})
    await ready()
    assert.deepEqual(await read(),before)
    report.reloaded=true
    await tap('Attack','Campaign','StartBattle')
    const a=await ui.point(page,'B2'),b=await ui.point(page,'ArmyStrip')
    await page.mouse.move(a.x,a.y+(b.y-a.y)*.39)
    await page.mouse.down()
    try{
        await page.waitForFunction(()=>cc.find('Canvas/Village/Stock1')?.getComponent(cc.Label)?.string==='×0')
    }finally{await page.mouse.up()}
    if(!await page.evaluate(()=>!!cc.find('Canvas/Village/Return')?.activeInHierarchy))await tap('Speed','Speed')
    await ui.wait(page,'Return')
    await capture('win')
    const after=await read()
    assert.equal(after.reports[0].stars,3)
    assert.equal(after.reports[0].orders.length,16)
    report.stars=after.reports[0].stars
    await tap('Return','Mail','Replay0')
    await ui.wait(page,'Pause')
    await tap('Speed','Speed')
    await ui.wait(page,'Replay0')
    assert.deepEqual(await read(),after)
    report.replay=true
    assert.deepEqual(report.errors,[])
    assert(report.requests.every(r=>r.startsWith('standalone.html')))
    report.pass=true
} catch(e){
    report.reason=e.message
    await capture('failed').catch(()=>{})
    process.exitCode=1
} finally{
    writeFileSync(dir+mode+'.json',JSON.stringify(report,null,2))
    console.log(report)
    await browser.close()
}
