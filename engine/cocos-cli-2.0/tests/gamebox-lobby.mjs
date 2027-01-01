import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { engine } from '../tools/project.cjs'
import { home,tool } from '../tools/common.cjs'
import { host,openBox } from '../tools/box-host.cjs'
import { inspect } from '../tools/box-store.cjs'
import { checkLobbyViewport } from '../tools/box-test.mjs'
const ids = process.argv.slice(2)
if(!ids.length) ids.push('honey-guard','car')
const directory=path.join(home,'.local/gamebox-lobby')
fs.mkdirSync(directory,{recursive:true})
const core=engine({})
const packages=new Map(ids.map(id=>[id,inspect(path.join(home,'examples',id,'dist/bundle'),core)]))
const build=await host({packages,revision:0},core)
const requests=[]
const server=openBox(build,0,name=>{requests.push(name)})
let browser,page
try{
    const {url}=await server
    browser=await tool('playwright').chromium.launch({headless:true,args:['--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
    const context=await browser.newContext({viewport:{width:1320,height:820},serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',r=>{
        if(r.request().url().startsWith(url))return r.continue()
        errors.push('external')
        return r.abort()
    })
    page=await context.newPage()
    page.setDefaultTimeout(100000)
    page.on('pageerror',e=>{console.error(e.stack?.slice(0,550));errors.push(e.name)})
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,150));errors.push('console')}})
    const state=s=>page.waitForFunction(s=>{
        if(document.querySelector('#retry')||document.querySelector('#status[data-error]')) throw Error(document.querySelector('#info')?.textContent||document.querySelector('#status')?.textContent)
        return document.body.dataset.state===s
    },s,{timeout:120000})
    const shot=async id=>{await page.waitForTimeout(350);await page.screenshot({path:path.join(directory,id+'.png')})}
    await page.goto(url)
    await state('lobby')
    const hit=async id=>{
        const loc=page.locator('[data-hit="'+id+'"]')
        await loc.waitFor({timeout:30000})
        const b=await loc.boundingBox()
        assert.ok(b?.height>8 && b.width>8)
        await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
    }
    for(const [width,height,label] of [[1320,820,'desk'],[640,1334,'device'],[390,844,'phone'],[375,667,'short'],[320,640,'narrow'],[1334,640,'landscape'],[820,380,'wide'],[820,1080,'tablet']]){
        await page.setViewportSize({width,height})
        console.log('检查布局',label)
        await page.waitForFunction(()=>Math.abs(cc.view.getFrameSize().width-innerWidth)<2)
        await shot(label)
        await checkLobbyViewport(page)
        assert.equal(await page.locator('canvas').count(),1)
        await page.waitForFunction(()=>!!cc.find('Canvas/Lobby/Cards/honey-guard'),null,{timeout:45000})
        const overlap=await page.evaluate(()=>[...document.querySelectorAll('[data-hit]')].some(el=>{
            const r=el.getBoundingClientRect(),nav=document.querySelector('nav').getBoundingClientRect()
            return r.left<0 || r.top<document.querySelector('#filters').getBoundingClientRect().bottom-1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
                (nav.width===innerWidth && r.bottom>nav.top+1)
        }))
        assert.equal(overlap,false,label)
        if((label==='device'||label==='landscape')&&ids.length===5){
            for(const id of ids){
                const card=await page.locator('[data-hit="'+id+'"]').boundingBox()
                const first=await page.locator('[data-hit="honey-guard"]').boundingBox()
                assert.ok(card&&Math.abs(first.height-card.height)<1,id+' 卡片未完整显示')
            }
        }
        if(label==='short'&&ids.includes('happy-life')){
            const last=page.locator('[data-hit="happy-life"]')
            await page.mouse.move(215,535)
            await page.mouse.wheel(0,900)
            await page.waitForFunction(()=>document.querySelector('[data-hit="happy-life"]')?.getBoundingClientRect().height>100)
            await checkLobbyViewport(page)
            await shot('scrolled')
            const b=await last.boundingBox()
            await page.mouse.move(b.x+b.width/2,b.y+12)
            await page.mouse.down()
            await page.mouse.move(160,590,{steps:10})
            await page.mouse.up()
            await page.waitForFunction(()=>!!document.querySelector('[data-hit="Featured"]'))
            await page.waitForTimeout(150)
            assert.equal(await page.getAttribute('body','data-state'),'lobby')
            await checkLobbyViewport(page)
        }
    }
    assert.equal(requests.some(n=>n.startsWith('games/')),false)
    await page.setViewportSize({width:390,height:844})
    await page.waitForTimeout(350)
    await hit('Like-honey-guard')
    await page.locator('[aria-label="取消收藏 蜜林守卫"]').waitFor({timeout:30000})
    await page.locator('[data-page="saved"]').click()
    await page.locator('#search').fill('蜜林')
    await page.waitForTimeout(300)
    await hit('honey-guard')
    await state('playing')
    await page.waitForFunction(()=>!!cc.find('Canvas/Forest/Grove/Depart'))
    console.log('游戏首屏',await page.evaluate(()=>[innerWidth,innerHeight,cc.game.canvas.width,cc.game.canvas.height,cc.director.getTotalFrames()]))
    await shot('game')
    console.log('首屏就绪')
    await page.locator('#menu').click()
    await state('paused')
    await page.locator('#resume').click()
    await state('playing')
    await page.setViewportSize({width:1334,height:640})
    await page.locator('#back').click()
    await state('lobby')
    await page.waitForFunction(()=>cc.game.canvas.clientHeight===innerHeight && cc.game.canvas.clientWidth===innerWidth,null,{timeout:30000})
    await shot('returned')
    await checkLobbyViewport(page)
    assert.equal(await page.locator('#search').inputValue(),'蜜林')
    assert.equal(await page.locator('[data-page="saved"]').getAttribute('aria-pressed'),'true')
    await hit('honey-guard')
    await state('playing')
    await page.setViewportSize({width:640,height:1334})
    await page.locator('#back').click()
    await state('lobby')
    await shot('portrait-return')
    await checkLobbyViewport(page)
    assert.equal(await page.locator('canvas').getAttribute('data-scripts'),'1')
    assert.deepEqual(errors,[])
    console.log('PASS GameBox M5 · 八种尺寸、按需加载、收藏、搜索、真实点击、菜单、返回、重进',directory)
}catch(error){
    if(page){
        console.error(await page.evaluate(()=>({state:document.body.dataset.state,buttons:cc.find("Canvas/Lobby/Cards")?.children.map(e=>e.name),info:document.querySelector('#info')?.textContent,status:document.querySelector('#status')?.textContent})).catch(()=>null))
        await page.screenshot({path:path.join(directory,'failed.png')}).catch(()=>{})
    }
    throw error
}finally{await browser?.close();await (await server).close()}
