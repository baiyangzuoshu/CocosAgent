// 从 CLI 根执行 node research/gamebox-m0/verify.mjs [--dist] [--cycles 100]
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { home, tool, pkg, sha } from '../../tools/common.cjs'
import { serve } from '../../tools/server.cjs'
import * as web from '../../tools/web-test.mjs'
import { forest } from '../../examples/honey-guard/tests/ui.mjs'
import { login, waitUI, board, dispatchCar, base } from '../../examples/car/tests/session.mjs'
import { intercept } from '../../examples/car/tests/fixtures.mjs'
import { buildLab } from './build.mjs'

const disk = process.argv.includes('--dist')
const args = process.argv.slice(2).filter(a => a!=='--dist')
assert.ok(!args.length || (args.length===2 && args[0]==='--cycles' && /^(0|[1-9]\d{0,2})$/.test(args[1])))
const cycles = Number(args[1] ?? 0)
const output = path.join(home,'.local','gamebox-m1', cycles===100 ? 'full' : 'smoke')
fs.mkdirSync(output,{recursive:true})
const started = Date.now()
const { files, builds } = await buildLab(disk)
const assetURL = (id,file) => builds[id].version+'/'+id+'/'+file
const requests = {}, errors = [], results = [], samples = [], steps = []
const server = await serve(0, name => {
    requests[name] = (requests[name] || 0) + 1
    if (name === assetURL('honey-guard','config.json') && requests[name] === 1) return
    return files.get(name)
})
const origin = new URL(server.url).origin
let browser, page, cdp, calls, blocked = 0, navigations = 0, expected404 = 0, phase = 'boot'
const timings = { 'honey-guard':[], car:[] }
const report = { source:disk?'dist':'memory', cli:pkg.version, node:process.version, builds, cycles, steps, samples, errors, timings,
    engineFile:sha(files.get('cocos2d-js.js')), runtime:'WebGL / SwiftShader',
    lab:Object.fromEntries(['build.mjs','verify.mjs','host.js','index.html','lobby.tsx','retainers.mjs']
        .map(file=>[file,sha(fs.readFileSync(new URL(file,import.meta.url)))])) }
const honey = 'honey-guard', car = 'car'
const ui = web.createUI('Canvas/Lobby')
const state = () => page.evaluate(() => boxM0.read())
const screenshot = file => page.screenshot({path:path.join(output,file+'.png')})
const wait = name => page.waitForFunction(name => {
    const status = document.getElementById('status')
    if (status.dataset.error || status.dataset.retry) throw new Error(status.textContent)
    return window.boxM0?.read().state === name
},name,{timeout:30000})
function shared(s) {
    assert.equal(s.version,'2.4.15')
    assert.equal(s.stable,true)
    assert.equal(s.canvases,1)
    assert.equal(s.frames,0)
    assert.equal(s.renderWebGL,true)
    assert.equal(s.totals.run,1)
    assert.equal(s.totals.init,1)
    assert.equal(navigations,1)
    assert.equal(requests['cocos2d-js.js'],1)
    assert.equal(blocked,0)
    assert.deepEqual(errors,[])
}
async function sample(label) {
    await cdp.send('HeapProfiler.collectGarbage')
    const {metrics} = await cdp.send('Performance.getMetrics')
    const {nodes,jsEventListeners} = await cdp.send('Memory.getDOMCounters')
    const heap = metrics.find(item => item.name==='JSHeapUsedSize').value
    const s = await state()
    shared(s)
    assert.equal(s.scene,'GameBox')
    assert.deepEqual(s.size,[750,1000])
    assert.equal(s.totals.native,s.totals.released)
    assert.equal(s.totals.bundleTextures,s.totals.releasedTextures)
    assert.equal(s.totals.audioOpened,s.totals.audioClosed)
    assert.equal(s.totals.retainedTextures,0)
    assert.equal(s.totals.timerCount,0)
    const alive = await page.evaluate(() => boxM0.surviving())
    const row = { label, heap, domNodes:nodes, jsEventListeners, alive, ...s }
    if (alive.sessions) {
        const {retainingPath} = await import('./retainers.mjs')
        report.retained = {label,alive,reference:await retainingPath(cdp)}
        console.error(JSON.stringify(report.retained))
    }
    assert.equal(alive.sessions,0,'GC 后检测到旧会话')
    assert.equal(alive.scenes,0,'GC 后检测到旧场景')
    assert.equal(alive.glTextures,alive.lobbyLabels,'仍有大厅文字之外的活动纹理')
    samples.push(row)
    console.log(label, { alive, heapMB:(heap/1048576).toFixed(1),dom:nodes,jsEventListeners,
        gl:s.glBalance,nodes:s.nodes,game:s.gameListeners,director:s.directorListeners,scheduler:s.scheduler,audio:s.audio,
        bundles:s.bundles,assets:s.assets,disposed:s.totals.released,sec:Math.round((Date.now()-started)/1000) })
    return s
}
async function enter(id, record=true) {
    phase = 'enter '+id
    await page.setViewportSize(id===honey ? {width:420,height:747} : {width:1067,height:600})
    await page.waitForFunction(() => Math.abs(cc.view.getFrameSize().width-innerWidth)<2)
    const clickTime = Date.now()
    await ui.click(page,id)
    await wait('playing')
    assert.ok(await page.evaluate(() => document.getElementById('back').getBoundingClientRect().bottom <=
        cc.game.canvas.getBoundingClientRect().top),'平台菜单遮挡游戏画面')
    await web.ready(page,'webgl',id===honey ? 'Canvas/Forest/Grove/Depart' : base+'UILogin/loginBtn')
    const s = await state()
    shared(s)
    assert.equal(s.scene,id===honey ? 'HoneyGrove' : 'Car')
    assert.equal(s.bundles, samples[0].bundles+1)
    assert.equal(s.assets,builds[id].textures+1)
    const expected = id===honey ? [750,1334] : [1334,750]
    s.size.forEach((v,i) => assert.ok(Math.abs(v-expected[i])<1,'设计尺寸异常 '+s.size))
    assert.equal(s.registrations[id+'@'+builds[id].version],1)
    if (record) steps.push({phase,scene:s.scene,size:s.size,nodes:s.nodes})
    else timings[id].push(Date.now()-clickTime)
}
async function leave() {
    phase = 'return'
    await page.locator('#back').click()
    await wait('lobby')
    await ui.wait(page,honey)
    const s = await state()
    shared(s)
    for (const key of ['nodes','persistent','fonts','assets','bundles','audio','scheduler','directorListeners','gameListeners'])
        assert.equal(s[key],samples[0][key],'大厅未还原 '+key)
    assert.equal(await page.locator('#lodge').count(),0)
}
const checkpoint = () => page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('m0/local/guest/honey-guard/honeygrove-defense-v1'))
    const { gold,cleared,level,slots,paid } = save.checkpoint
    return {level,cleared,gold,slots,paid,energy:save.player.bag.energy}
})

async function run() {
    browser = await tool('playwright').chromium.launch({headless:true,args:[
        '--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
    report.chromium = browser.version()
    const context = await browser.newContext({viewport:{width:420,height:747},serviceWorkers:'block'})
    await context.route('**/*',route => {
        if (new URL(route.request().url()).origin===origin) return route.continue()
        blocked++
        return route.abort()
    })
    page = await context.newPage()
    page.setDefaultTimeout(20000)
    cdp = await context.newCDPSession(page)
    await cdp.send('Performance.enable')
    page.on('framenavigated',frame => { if(frame===page.mainFrame()) navigations++ })
    page.on('pageerror',err => { errors.push({phase,kind:err.name});console.error('异常',phase,err.stack?.slice(0,550)) })
    page.on('console',msg => {
        if (msg.type() !== 'error') return
        if (phase==='fault' && (msg.text().includes('honey-guard/config.json') ||
            (msg.location().url.includes('honey-guard/config.json') && msg.text().includes('404')))) return
        errors.push({phase,kind:'console'})
        console.error('引擎错误',phase,msg.text().slice(0,260))
    })
    page.on('response',res => {
        if (res.url()===origin+'/'+assetURL(honey,'config.json') && res.status()===404) expected404++
    })
    page.on('request',req => {
        if (req.method()==='POST' && new URL(req.url()).pathname==='/stage/result')
            results.push(req.postDataJSON().param.win)
    })
    calls = await intercept(page)
    await page.goto(server.url+'?renderer=webgl')
    await web.ready(page,'webgl','Canvas/Lobby/'+honey)
    await wait('lobby')
    assert.ok(Object.keys(requests).every(key => !Object.keys(builds).some(id=>key.startsWith(assetURL(id,'')))))
    await sample('boot')
    await screenshot('01-lobby')
    phase = 'diagnostics'
    await ui.click(page,'Check')
    await page.waitForFunction(() => {
        const status = document.getElementById('status')
        if (status.dataset.error) throw new Error(status.textContent)
        return !!boxM0.read().checks
    })
    phase = 'fault'
    await ui.click(page,honey)
    await page.locator('#status[data-retry="honey-guard"]').waitFor({timeout:10000})
    assert.equal(expected404,1)
    assert.equal(requests[assetURL('honey-guard','config.json')],1)
    assert.equal(requests[assetURL(honey,'index.js')],1)
    const failed = await sample('faults')
    assert.equal(failed.registrations[honey+'@'+builds[honey].version],1)
    assert.equal(failed.totals.fallbacks,1)
    assert.equal(failed.bundles,0)
    assert.equal(failed.totals.native,0)
    await screenshot('01-retry')
    await enter(honey)
    assert.equal(requests[assetURL('honey-guard','config.json')],2)
    assert.equal(requests[assetURL(honey,'index.js')],1)
    steps.push({phase:'retry', config404:true, scriptReused:true})
    assert.ok(!requests[assetURL(car,'index.js')])
    phase = 'defend'
    const h = forest(page,web)
    await h.click('Grove/Tabs/Heroes')
    await page.waitForFunction(()=>{
        const images = Array.from(document.querySelectorAll('#lodge img'))
        return images.length>0 && images.every(img=>img.complete && img.naturalWidth>0) &&
            images.some(img=>new URL(img.src).pathname.includes('/native/'))
    })
    // 面板 img 和 Cocos 纹理共用同一份 native 文件，浏览器会为面板单独请求图片。
    const panel = new Set(await page.locator('#lodge img').evaluateAll(images => images
        .map(img => decodeURIComponent(new URL(img.src).pathname.slice(1))).filter(name => name.includes('/native/'))))
    assert.ok(panel.size>0)
    for (const name of panel) {
        assert.ok(name.startsWith(assetURL(honey,'native/')) && files.has(name))
        assert.equal(requests[name],2,'纹理和面板应各取一次 '+name)
    }
    await page.locator('#lodge [data-do="close"]').click()
    steps.push({phase:'hosted-panel',nativeImages:panel.size})
    await h.click('Grove/Depart')
    await h.expect('Gold','205')
    await h.pad(4)
    await h.card(2)
    await h.expect('Gold','85')
    await h.click('Ready')
    await h.expect('Wave','1 / 5')
    await h.expect('Ready/Action','闪电')
    await page.waitForFunction(() => cc.find('Canvas/Forest/Swarm').children.length>0)
    const paid = await checkpoint()
    assert.ok(paid.paid && paid.slots[4][0]===2 && paid.gold===85 && paid.cleared===0)
    steps.push({phase,paid})
    await screenshot('02-battle')
    await leave()
    await sample('after-honey')
    await enter(car)
    phase = 'drive'
    await login(page)
    await waitUI(page,'UIGame/node/new/guide')
    await page.waitForFunction(() => cc.find('Canvas/UIRoot')._components.some(m=>m.activeCars?.length===4))
    await page.waitForTimeout(1050)
    const initial = await board(page)
    assert.equal(initial.guide,1)
    assert.equal(initial.cars.length,4)
    await screenshot('03-drive')
    for (let i=1;i<=4;i++) {
        const {before} = await dispatchCar(page)
        assert.equal(before.guide,i)
        await page.waitForTimeout(1100)
    }
    await waitUI(page,'UIWin')
    assert.deepEqual(results,[1])
    assert.deepEqual(calls.filter(k=>['login','stage/play','stage/result'].includes(k)),['login','stage/play','stage/result'])
    steps.push({phase,level:initial.level,vehicles:4,win:results[0],localFixture:true})
    await page.waitForTimeout(1000)
    await screenshot('04-win')
    await leave()
    await sample('after-car')
    assert.deepEqual(await checkpoint(),paid)
    await enter(honey)
    phase = 'restore'
    await h.click('Grove/Depart')
    await h.expect('Gold','85')
    await h.expect('Wave','0 / 5')
    assert.ok(await h.visible('Plots/Pad4/Plant'))
    await screenshot('05-restore')
    await h.click('Ready')
    await h.expect('Wave','1 / 5')
    assert.deepEqual(await checkpoint(),paid)
    steps.push({phase,restartedWave:1,doubleCharge:false})
    await leave()
    const warm = await sample('warm')
    assert.ok(warm.totals.audioOpened>0 && warm.totals.ownedTextures>0)
    for (let i=1;i<=cycles;i++) {
        await enter(i%2 ? car : honey,false)
        await leave()
        assert.equal((await state()).glBalance,warm.glBalance,'WebGL 纹理收支变化')
        if (i===1 || i%10===0 || i===cycles) await sample('cycle-'+i)
    }
    for (const id of [car,honey]) {
        assert.equal(requests[assetURL(id,'index.js')],1)
        assert.equal(requests[assetURL(id,'config.json')],(await state()).entries[id]+(id===honey?1:0))
    }
    assert.deepEqual(results,[1])
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k=>!k.startsWith('m0/local/guest/')).length),0)
    report.end = await state()
    const count = [car,honey].reduce((n,id)=>n+report.end.entries[id]*builds[id].textures,0)
    assert.equal(report.end.totals.bundleTextures,count)
    const nativeReads = Object.entries(requests).filter(([key])=>key.includes('/native/'))
    report.importReads = Object.entries(requests).filter(([key])=>key.includes('/import/')).reduce((n,[,v])=>n+v,0)
    assert.equal(report.importReads,count+cycles+3)
    report.nativeReads = nativeReads.reduce((n,[,v])=>n+v,0)
    report.panelReads = panel.size
    assert.equal(report.nativeReads,count+panel.size)
    for (const id of [car,honey]) {
        const textures = nativeReads.filter(([key])=>key.startsWith(assetURL(id,'native/')))
        assert.equal(textures.length,builds[id].textures)
        for (const [key,n] of textures) assert.equal(n,report.end.entries[id]+Number(panel.has(key)),key)
    }
    assert.equal(report.end.totals.returns,cycles+3)
    assert.equal(report.end.totals.init,1)
    assert.equal(report.end.totals.run,1)
    assert.equal(report.end.totals.ignored,1)
    assert.equal(report.end.totals.fallbacks,1)
    assert.equal(report.end.totals.released,cycles+3)
    shared(report.end)
    report.ok = true
}
try {
    await run()
} catch (err) {
    report.ok = false
    report.failure = phase
    console.error('失败步骤',phase,err.stack?.slice(0,1100))
    if (page) console.error(await state().catch(()=>null))
    process.exitCode = 1
} finally {
    await browser?.close()
    await server.close()
    Object.assign(report,{navigations,blocked,expected404,elapsedMs:Date.now()-started,
        requests:Object.fromEntries(Object.entries(requests).filter(([key])=> !key.includes('/assets/') && !key.includes('/public/') &&
            !key.includes('/native/') && !key.includes('/import/')))})
    const file = path.join(output,report.ok ? 'report.json' : 'failed.json')
    fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n')
    console.log('报告',file)
}
