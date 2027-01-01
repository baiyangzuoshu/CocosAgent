// 逐一加载原工程内置的布局，不改变地图内容或盘面状态。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { base, login, click, waitUI, board } from './session.mjs'
import { intercept, layout } from './fixtures.mjs'
import { ready } from '../../../tools/web-test.mjs'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))
const dir = join(root,'.cocos/layouts')
mkdirSync(dir,{recursive:true})
const { serveBuild } = require('../../../tools/server.cjs')
const { tool } = require('../../../tools/common.cjs')
const host = await serveBuild(join(root,'dist/web'),require('../dist/web/manifest.json'))
const files = Object.keys(require('../public/catalog.json').tables)
    .filter(k=>k.startsWith('Table/Map/')).map(k=>Number(k.split('/').pop())).sort((a,b)=>a-b)
const report = {pass:false, runs:[]}
let browser
try {
    browser = await tool('playwright').chromium.launch({args:['--disable-background-networking']})
    for (const [i,id] of files.entries()) {
        const art = i%2
        const map = layout(id)
        const run = {id,internal:map.id,errors:[]}
        report.runs.push(run)
        const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
        page.setDefaultTimeout(9000)
        page.on('pageerror',e=>run.errors.push(e.stack?.slice(0,460)))
        page.on('console',m=>{if(m.type()==='error')run.errors.push(m.text().slice(0,240))})
        await page.route('**/*',r=>{
            if(r.request().url().startsWith(host.url))return r.continue()
            run.errors.push('外部请求 '+new URL(r.request().url()).origin)
            return r.abort()
        })
        run.calls = await intercept(page,{stage:4,casual:!!art,art,map})
        try {
            await page.goto(host.url+'?renderer=canvas',{waitUntil:'commit'})
            await ready(page,'canvas',base+'UILogin')
            await login(page)
            await waitUI(page,'UIMain/bottom/startBtn')
            await page.waitForTimeout(820)
            await click(page,'UIMain/bottom/startBtn')
            await waitUI(page,'UIGame/map/map/'+map.doorData.at(-1).name)
            await page.waitForTimeout(1250)
            const status = await board(page)
            run.boxes = status.boxes.length
            run.doors = status.doors.length
            run.art = status.art
            assert.equal(run.art,art?'3D':'2D')
            assert.equal(run.boxes,map.blockData.filter(p=>p.name.startsWith('box')).length)
            assert.equal(run.doors,map.doorData.length)
        } catch (err) {
            run.errors.push(err.message)
        } finally {
            await page.screenshot({path:join(dir,id+'.png')})
            await page.close()
        }
        console.log(id,run.art,run.boxes,run.doors,run.errors.slice(0,2))
    }
    assert.ok(report.runs.length>0 && report.runs.every(run=>run.errors.length===0))
    report.pass = true
} finally {
    writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
    await browser?.close()
    await host.close()
}
