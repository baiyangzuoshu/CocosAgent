// 在本进程独占端口，验证双击启动器使用的实际站点及 WS 握手。端口已被占用时直接失败。
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { tool, sha } from '../../../tools/common.cjs'
import * as web from '../../../tools/web-test.mjs'
import { listen, endpoint, socketUrl } from './skynet-host.mjs'
import { observe } from './observe.mjs'
import { firstOrder, ready, verifySession } from './play.mjs'
import { readGuide, viewNextOrder, followHints, secondOrder, buildFirstTask, buildSecondTask, followRewardGuide } from './guide.mjs'

assert.equal(process.env.CREATOR_SERVER_ENV,'local')
assert.equal(process.env.CREATOR_ALLOW_GAME_ACTIONS,'1')
const root=fileURLToPath(new URL('../.cocos/',import.meta.url))
mkdirSync(root,{recursive:true})
const dir=mkdtempSync(join(root,'local-'))
let host=await listen()
console.log('Skynet',dir)
let browser, page
const errors=[]
const followup=process.argv.includes('--followup')
const tutorial=followup||process.argv.includes('--tutorial')
const buildTask=tutorial||process.argv.includes('--construction')
const extended=buildTask||process.argv.includes('--extended')
const capture=name=>page.screenshot({path:join(dir,name+'.png')})
try {
    assert.equal((await fetch(endpoint+'/tests/local-session.mjs')).status,404)
    assert.equal((await fetch(endpoint+'/koigame/merge/login',{method:'POST',headers:{origin:'null'}})).status,403)
    browser=await tool('playwright').chromium.launch({headless:true,args:[
        '--disable-background-networking',...(extended?['--disable-gpu']:['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    ]})
    page=await browser.newPage({viewport:{width:1280,height:860},serviceWorkers:'block'})
    host.latest=observe(page)
    page.setDefaultTimeout(120000)
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,120)) })
    page.on('pageerror',err=>errors.push((err.stack||err.name).replaceAll(endpoint,'').slice(0,600)))
    page.on('response',res=>{ if (res.status()>=400) errors.push('HTTP '+res.status()+' '+new URL(res.url()).pathname) })
    await page.route('**/*',r=>{
        if (new URL(r.request().url()).origin===endpoint) return r.continue()
        errors.push('发现非本机请求')
        return r.abort()
    })
    await page.routeWebSocket(url=>url.href!==socketUrl,s=>{
        errors.push('发现非预期的 WebSocket')
        return s.close()
    })
    await page.goto(endpoint+(extended?'/?renderer=canvas':'/'),{waitUntil:'load'})
    const renderer=await ready(page,web)
    await capture('login')
    const first=await firstOrder(page,web,capture)
    const build=sha(readFileSync(new URL('../dist/web/manifest.json',import.meta.url)))
    await host.latest.snapshot()
    assert.equal(host.latest.state.coins,2)
    assert.equal(host.latest.state.power,98)
    const result={build,renderer,transport:'native-skynet',first,...structuredClone(verifySession(host.latest)),errors}
    console.log('Skynet 首单通过',first)
    if (extended) {
        await page.waitForTimeout(1200)
        await viewNextOrder(page)
        await capture('next')
        const order=await followHints(page,11)
        assert.equal(order.step,12)
        assert.deepEqual(host.latest.failures,[])
        await capture('second')
        const after=await secondOrder(page)
        await host.latest.snapshot()
        assert.equal(host.latest.state.coins,34)
        assert.equal(host.latest.state.guide,13)
        assert.deepEqual(host.latest.failures,[])
        assert.deepEqual(host.latest.receipts.at(-1),{route:'MenuReward',order:2,coins:34})
        result.second={guide:host.latest.state.guide,coins:after.coins,coinLabel:after.coinLabel,active:after.active}
        await capture('task')
        if (buildTask) {
            const guide=await buildFirstTask(page,capture)
            await host.latest.snapshot()
            assert.equal(host.latest.state.coins,8)
            assert.ok(host.latest.state.builds.some(v=>v.id===64&&v.x===77&&v.y===83))
            assert.equal(host.latest.state.experience,15)
            assert.equal(host.latest.state.line[0].task_id,10002)
            const construction=host.latest.receipts.find(v=>v.route==='BuyBuilding')
            assert.deepEqual(construction,{route:'BuyBuilding',id:64,task:10001,coins:8})
            assert.deepEqual(host.latest.failures,[])
            result.construction={guide:guide.id,...construction}
            if(tutorial){
                const final=await buildSecondTask(page,capture)
                await host.latest.snapshot()
                assert.deepEqual(host.latest.failures,[])
                const {coins,builds,line,menus,crystals,bag}=host.latest.state
                assert.equal(coins,0)
                assert.equal(crystals,50)
                assert.equal(bag,4)
                assert.ok(builds.some(v=>v.id===212&&v.x===78&&v.y===79))
                assert.equal(line[0].task_id,10003)
                assert.deepEqual(menus.map(v=>v.id),[4,5])
                assert.equal(host.latest.state.next,25)
                result.pond={coins,crystals,bag,task:line[0].task_id,menus:menus.map(v=>v.id),active:final.active,
                    next:host.latest.state.next}
                if(followup){
                    assert.equal(host.latest.state.bagId,21004)
                    const offset=host.latest.receipts.length
                    await followRewardGuide(page,capture)
                    await host.latest.snapshot()
                    const state=host.latest.state
                    assert.deepEqual(host.latest.failures,[])
                    const changes=host.latest.receipts.slice(offset)
                    assert.deepEqual(changes.map(v=>v.after),[21004,21005,31201,31202,47046,47046,47046])
                    assert.equal(changes[5].waiting,true)
                    assert.equal(changes[6].waiting,false)
                    assert.deepEqual([state.bagId,state.bag,state.crystals],[47047,2,50])
                    result.followup={guides:[31,32,33,34,35,36,37],changes,bag:state.bag,crystals:state.crystals}
                }
            }
        }
        result.extraReceipts=host.latest.receipts.slice(result.receipts.length)
    }
    result.native=host.log
    result.sequences=host.latest.sequences
    result.routes=host.latest.calls
    assert.ok(host.log.some(v=>v.includes('LAUNCH snlua merge_player')))
    if(tutorial){
        const {folder,latest}=host
        const saved=latest.state
        const occupied=saved.maps.map(v=>[v.gitemid,v.id,v.guid])
        console.log('引导 1–24 通过',result.pond)
        await page.goto('about:blank')
        await host.close()
        host=await listen(folder)
        host.latest=observe(page)
        await page.goto(endpoint+'/?renderer=canvas',{waitUntil:'load'})
        await ready(page,web)
        const login='Canvas/UIRoot/RootCanvas/MiddlePanel/UILogin'
        assert.ok(await page.evaluate(p=>cc.find(p+'/user/New EditBox').getComponent(cc.EditBox).string.length>0,login))
        await web.loginForm(page,{endpoint,address:login+'/address/New EditBox',button:login+'/loginBtn',
            submit:()=>web.createUI(login).click(page,'loginBtn')})
        await page.waitForFunction(()=>cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIGame')?.activeInHierarchy ||
            cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIMain')?.activeInHierarchy)
        await page.waitForTimeout(3000)
        await host.latest.snapshot()
        const restored=host.latest.state
        assert.equal(restored.loginGuide,25)
        assert.equal(restored.level,2)
        assert.deepEqual(restored.maps.map(v=>[v.gitemid,v.id,v.guid]),occupied)
        for(const key of ['builds','line','crystals','coins','bag','menus']) assert.deepEqual(restored[key],saved[key])
        assert.deepEqual(host.latest.failures,[])
        result.restart={native:host.log,level:restored.level,guide:restored.loginGuide,board:occupied.length,
            buildings:restored.builds.length,routes:host.latest.calls}
        await capture('restored')
    }
    assert.deepEqual(errors,[])
    writeFileSync(join(dir,'report.json'),JSON.stringify(result,null,2)+'\n')
    console.log('本机 HTTP 与 WebSocket 验收通过',first,result.second||'',dir)
} catch(e) {
    if (page) {
        console.error('页面状态',await readGuide(page).catch(()=>null),'最近请求',host.latest?.calls.slice(-10),host.latest?.failures,errors.slice(0,6))
        await capture('failed').catch(()=>{})
    }
    console.error('截图目录',dir)
    throw e
} finally {
    await browser?.close()
    await host.close()
}
