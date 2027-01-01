// 测试当前 Web 构建。所有接口均由本地数据响应。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { base, login, click, waitUI } from './session.mjs'
import { intercept, layout } from './fixtures.mjs'
import { ready } from '../../../tools/web-test.mjs'
const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))
const dir = join(root,'.cocos/features')
mkdirSync(dir,{recursive:true})
const { serveBuild } = require('../../../tools/server.cjs')
const { tool } = require('../../../tools/common.cjs')
const host = await serveBuild(join(root,'dist/web'),require('../dist/web/manifest.json'))
const report = {pass:false,errors:[],screens:[]}
let browser, page
async function shot(id) {
    await page.screenshot({path:join(dir,id+'.png')})
    report.screens.push(id)
}
async function open(button, view) {
    await click(page,'UIMain/bottom/'+button)
    await waitUI(page,view)
    await page.waitForTimeout(1250)
    await shot(view.toLowerCase())
}
async function close(view, button) {
    await click(page,view+'/'+button)
    await waitUI(page,view,false)
    await page.waitForTimeout(750)
    console.log('PASS',view)
}
try {
    browser = await tool('playwright').chromium.launch({args:['--disable-background-networking']})
    page = await browser.newPage({viewport:{width:375,height:667}, serviceWorkers:'block'})
    page.setDefaultTimeout(11000)
    page.on('pageerror',e=>{report.errors.push(e.stack?.slice(0,440)); console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,200))})
    await page.route('**/*', route=>{
        if(route.request().url().startsWith(host.url))return route.continue()
        report.errors.push('外部请求 ' + new URL(route.request().url()).origin)
        return route.abort()
    })
    report.calls = await intercept(page,{stage:53,map:layout(3493)})
    await page.goto(host.url+'?renderer=canvas',{waitUntil:'commit'})
    await ready(page,'canvas',base+'UILogin')
    await login(page)
    await waitUI(page,'UIMain')
    await page.waitForTimeout(2000)
    await shot('main')
    await open('setBtn','UISet')
    await click(page,'UISet/bg/music/event')
    await page.waitForFunction(()=>!cc.audioEngine.isMusicPlaying())
    await click(page,'UISet/bg/music/event')
    await page.waitForFunction(()=>cc.audioEngine.isMusicPlaying())
    await click(page,'UISet/bg/skin/event')
    await waitUI(page,'UISet/bg/skin/on')
    await close('UISet','bg/closeBtn')
    await open('shopBtn','UIShop')
    await click(page,'UIShop/top/switch/stageNormal')
    await waitUI(page,'UIShop/stageScrollView')
    await page.waitForTimeout(500)
    await shot('casual-shop')
    await close('UIShop','top/backBtn')
    await open('rankBtn','UIRank')
    await click(page,'UIRank/top/switch/stageNormal')
    await waitUI(page,'UIRank/top/switch/stage')
    await page.waitForTimeout(550)
    await shot('casual-rank')
    await close('UIRank','top/closeBtn')
    await click(page,'UIMain/bottom/switch/btn')
    await waitUI(page,'UIMain/top/stage')
    await page.waitForTimeout(1600)
    await shot('switched')
    await click(page,'UIMain/bottom/startBtn')
    await waitUI(page,'UIGame')
    await page.waitForTimeout(2100)
    await waitUI(page,'UIGame/3D')
    await shot('special')
    for (const key of ['stage/onoff','shop/show','role/rank','role/casual/rank','role/mode','stage/casual/restore','stage/casual/playtest']) {
        assert.ok(report.calls.includes(key),key)
    }
    assert.deepEqual(report.errors,[])
    report.pass=true
    console.log('PASS',report.screens)
} finally {
    if(page && !report.pass) await shot('failed').catch(()=>{})
    writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
    await browser?.close()
    await host.close()
}
