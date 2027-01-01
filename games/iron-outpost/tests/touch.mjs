// 使用本机 CLI 同一套 Chromium 在断网单文件上检查双指输入。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createUI, ready } from '../../../engine/cocos-cli-2.0/tools/web-test.mjs'

const {tool} = createRequire(import.meta.url)('../../../engine/cocos-cli-2.0/tools/common.cjs')
const {chromium} = tool('playwright')
const browser = await chromium.launch({headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const root='Canvas/Outpost'
const ui=createUI(root)
try {
    const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:true,viewport:{width:844,height:390}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(new URL('../dist/web/standalone.html',import.meta.url).href)
    await ready(page,'offline',root+'/Home')
    const tap=async name=>{
        const p=await ui.point(page,name)
        await page.touchscreen.tap(p.x,p.y)
    }
    await tap('Home/Start')
    await ui.wait(page,'Arena/HUD')
    const pad=await ui.point(page,'Arena/HUD/Pad')
    const fire=await ui.point(page,'Arena/HUD/Fire')
    const cdp=await page.context().newCDPSession(page)
    const touches=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const left={x:pad.x-27,y:pad.y,id:1}
    await touches('touchStart',[left])
    await touches('touchStart',[left,{...fire,id:2}])
    await page.waitForFunction(base=>{
        const units=cc.find(base+'/Arena/Field/Units')
        return units.getChildByName('Player')?.x < -55 && units.children.some(n=>n.name==='ally' && n.activeInHierarchy)
    },root,{timeout:3000})
    await page.screenshot({path:fileURLToPath(new URL('../.cocos/touch.png',import.meta.url))})
    await touches('touchEnd',[])
    await tap('Arena/HUD/Pulse')
    await page.waitForFunction(base=>cc.find(base+'/Arena/HUD/Notice').getComponent(cc.Label).string.includes('冻结'),root,{timeout:2000})
    await tap('Arena/HUD/Pause')
    await ui.wait(page,'Overlay/Result')
    await tap('Overlay/Result/Retry')
    await ui.wait(page,'Overlay',false)
    await page.waitForFunction(base=>cc.find(base+'/Overlay/Result').activeInHierarchy,root,{timeout:26000})
    const loss=await page.evaluate(base=>cc.find(base+'/Overlay/Result/Head').getComponent(cc.Label).string,root)
    assert.equal(loss,'装甲耗尽')
    await tap('Overlay/Result/Primary')
    await ui.wait(page,'Overlay',false)
    assert.equal(await page.evaluate(base=>cc.find(base+'/Arena/HUD/Left').getComponent(cc.Label).string,root),'06')
    await tap('Arena/HUD/Sound')
    await page.reload()
    await ready(page,'offline',root+'/Home')
    assert.equal(await page.evaluate(base=>cc.find(base+'/Home/Audio/Caption').getComponent(cc.Label).string,root),'静音 M')
    assert.deepEqual(errors,[])
    console.log('断网单文件 · Chromium 模拟双指移动和射击、脉冲、暂停、失败重试、重载静音通过')
} finally {
    await browser.close()
}
