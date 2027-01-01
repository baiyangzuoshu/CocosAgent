// 直接操作试玩入口。传入一个本机试玩 URL 可复验正在提供给玩家的版本。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { startLocal } from './preview.mjs'
import { base, waitUI, click, board, drag } from './session.mjs'
import { ready } from '../../../tools/web-test.mjs'

const require = createRequire(import.meta.url)
const { tool } = require('../../../tools/common.cjs')
const dir = fileURLToPath(new URL('../.cocos/preview/',import.meta.url))
mkdirSync(dir,{recursive:true})
const host = process.argv[2] ? {url:process.argv[2]} : await startLocal()
assert.match(host.url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
const result = {pass:false,runs:[]}
let browser
try {
    browser = await tool('playwright').chromium.launch({args:[
        '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking']})
    for (const casual of [false,true]) {
        const name = casual?'casual':'battle'
        const run = {mode:name,errors:[],calls:[]}
        result.runs.push(run)
        const viewport = casual?{width:1320,height:812}:{width:375,height:667}
        const page = await browser.newPage({viewport, serviceWorkers:'block'})
        page.setDefaultTimeout(12000)
        const shot = label=>page.screenshot({path:join(dir,name+'-'+label+'.png')})
        page.on('pageerror',e=>run.errors.push(e.stack?.slice(0,400)))
        page.on('console',m=>{if(m.type()==='error')run.errors.push(m.text().slice(0,160))})
        page.on('response',r=>{
            if(r.status()>=400)run.errors.push(r.status()+' '+new URL(r.url()).pathname)
            if(r.request().method()==='POST')run.calls.push(new URL(r.url()).pathname)
        })
        await page.route('**/*',r=>{
            if (r.request().url().startsWith(host.url))return r.continue()
            run.errors.push('外部请求 '+new URL(r.request().url()).origin)
            return r.abort()
        })
        try {
            await page.goto(host.url+'?renderer=webgl',{waitUntil:'commit'})
            await ready(page,'webgl',base+'UILogin')
            const address = await page.evaluate(b=>cc.find(b+'UILogin/address/New EditBox').getComponent(cc.EditBox).string,base)
            assert.equal(address,new URL(host.url).origin)
            await click(page,'UILogin/loginBtn')
            await waitUI(page,'UIMain/bottom/startBtn')
            await page.waitForTimeout(1700)
            if(casual) {
                await click(page,'UIMain/bottom/switch/btn')
                await waitUI(page,'UIMain/top/stage')
                await page.waitForTimeout(1400)
            }
            await shot('home')
            await click(page,'UIMain/bottom/startBtn')
            if(!casual) {
                await waitUI(page,'UIGameBagSelect/bg/useBtn')
                await page.waitForTimeout(1000)
                await shot('bag')
                await click(page,'UIGameBagSelect/bg/useBtn')
                await waitUI(page,'UIGameBagSelect',false)
            }
            await waitUI(page,'UIGame/map/map/box1')
            await page.waitForTimeout(1500)
            const before = await board(page)
            assert.equal(before.boxes.length,25)
            assert.equal(before.doors.length,7)
            await shot('playing')
            const target = before.boxes.find(b=>b.id===1)
            const exit = before.doors.find(d=>d.color===target.color && d.y>target.y)
            await drag(page,target,{x:target.x,y:2*exit.y-target.y})
            await page.waitForTimeout(1400)
            const after = await board(page)
            run.blocks = [before.boxes.length,after.boxes.length]
            assert.deepEqual(run.blocks,[25,24])
            assert.ok(!after.boxes.some(b=>b.id===1))
            await shot('drag')
            const prefix = '/koigame/colorblockjam/stage/'
            assert.ok(run.calls.includes(prefix+(casual?'casual/op':'op')))
            assert.ok(run.calls.includes(prefix+'eliminate'))
            if (!casual) {
                await click(page,'UIGame/bottomBtn/bag/timeBtn')
                await waitUI(page,'UIGame/naozhong/FX_xuehua')
                await shot('freeze')
                const timer = ()=>page.evaluate(b=>cc.find(b+'UIGame')._components.find(c=>c.nextMap && typeof c.time==='number').time,base)
                const time = await timer()
                await page.waitForTimeout(1400)
                assert.equal(await timer(),time)
                assert.ok(run.calls.includes(prefix+'use'))
                run.freeze = true
            }
            assert.deepEqual(run.errors,[])
            console.log('PASS',name,run.blocks)
        } catch (err) {
            await shot('failed').catch(()=>{})
            console.error(run.errors.slice(0,4))
            throw err
        } finally {
            await page.close()
        }
    }
    result.pass=true
} finally {
    writeFileSync(join(dir,'report.json'),JSON.stringify(result,null,2)+'\n')
    await browser?.close()
    await host.close?.()
}
