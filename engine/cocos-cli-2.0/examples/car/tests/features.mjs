// 开发构建回归。测试回包只在本地浏览器会话注册。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { mkdirSync,writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { waitUI, login, click, board, base, dispatchCar } from './session.mjs'
import { intercept, special } from './fixtures.mjs'
const require = createRequire(import.meta.url)
const { prepare } = require('../../../tools/build.cjs')
const { serve } = require('../../../tools/server.cjs')
const { tool } = require('../../../tools/common.cjs')
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const dir = join(root,'.cocos/features')
mkdirSync(dir,{recursive:true})
const built = await prepare(root,{},true)
const host = await serve(0,name=>built.files.get(name))
let browser, page
const report = { pass:false, errors:[], screens:[] }
async function shot(id) {
    await page.screenshot({path:join(dir,id+'.png')})
    report.screens.push(id)
}
async function modal(button, panel, close = 'closeBtn') {
    await click(page,'UIMain/'+button)
    await waitUI(page,panel)
    await page.waitForTimeout(1050)
    await shot(panel.toLowerCase())
    await click(page,panel+'/'+close)
    await waitUI(page,panel,false)
    await page.waitForTimeout(580)
    console.log('PASS',panel)
}
try {
    browser = await tool('playwright').chromium.launch({args:['--disable-background-networking']})
    page = await browser.newPage({viewport:{width:1280,height:720}, serviceWorkers:'block'})
    page.setDefaultTimeout(16000)
    page.on('pageerror', e=>report.errors.push(e.stack?.slice(0,320)))
    page.on('console', m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,180))})
    await page.route('**/*',route=>{
        const url=route.request().url()
        if(url.startsWith(host.url))return route.continue()
        report.errors.push('外部请求 ' + new URL(url).origin)
        return route.abort()
    })
    report.calls = await intercept(page,4,special)
    await page.goto(host.url+'?renderer=canvas',{waitUntil:'commit'})
    await waitUI(page,'UILogin/loginBtn')
    report.source = await page.evaluate(()=>{
        const snap=window.__COCOS_BRIDGE__.snapshot()
        return snap.nodes.find(n=>n.id==='loginBtn')?.source
    })
    assert.ok(report.source?.fileName.endsWith('UILogin.tsx'))
    await login(page)
    await waitUI(page,'UIMain')
    await page.waitForTimeout(1500)
    await modal('rightBottom/collectionBtn','UICollection')
    await modal('rightBottom/ownBtn','UIShop')
    await modal('rightBottom/rankBtn','UIRank')
    await modal('middleBottom/dayBtn','UISign')
    for(const [width,height] of [[1280,560],[960,640],[1067,600]]) {
        await page.setViewportSize({width,height})
        await page.waitForTimeout(1100)
        await shot('home-'+width)
        const button = await page.evaluate(()=>{
            const snap=window.__COCOS_BRIDGE__.snapshot()
            return snap.nodes.find(n=>n.path.endsWith('UIMain/middleBottom/battleBtn'))?.screen
        })
        assert.ok(button && button.x>0 && button.x<width && button.y>0 && button.y<height)
    }
    await click(page,'UIMain/middleBottom/battleBtn')
    await waitUI(page,'UIGame')
    await page.waitForTimeout(4200)
    await shot('special')
    const before = await board(page)
    assert.equal(before.cars.length,18)
    const stats = await page.evaluate(()=>{
        const manager=cc.find('Canvas/UIRoot')._components.find(x=>x.activeCars)
        const list=manager.activeCars.flatMap(c=>c._components)
        const belt=list.find(c=>c.showQueue)
        const garage=list.find(c=>c.cars && !c.showQueue)
        return {garage:garage?.cars.length,belt:belt?.cars.length,visible:belt?.showQueue.length}
    })
    report.special = stats
    console.log(stats)
    assert.equal(stats.garage,2)
    assert.equal(stats.belt,10)
    assert.ok(stats.visible>0)
    await dispatchCar(page)
    await page.waitForTimeout(3200)
    await shot('moved')
    const after = await board(page)
    assert.equal(after.moves,1)
    assert.ok(after.passengers<before.passengers)
    report.passengers=[before.passengers,after.passengers]
    assert.deepEqual(report.errors,[])
    report.pass = true
    console.log('PASS', report.passengers)
} catch(err) {
    await shot('failed').catch(()=>{})
    console.log(report.errors.slice(0,5))
    throw err
} finally {
    await browser?.close()
    await host.close()
    writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
}
