// 从本机 CLI 的工具链启动断网单文件。仅通过按钮和拖动操作新档，读取节点及存档验证结果。
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { arena, guideRoot, uiRoot, layout, press, tutorial } from './defense.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const { tool } = createRequire(import.meta.url)('../../engine/cocos-cli-2.0/tools/common.cjs')
const { chromium } = tool('playwright')
mkdirSync(join(root,'.cocos'),{recursive:true})
const dir = mkdtempSync(join(root,'.cocos','menus-'))
console.log(dir)
const browser = await chromium.launch({headless:true, args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const report = {pass:false, chromium:browser.version(), offline:true, checks:[], screenshots:[], errors:[]}
try {
    const page = await browser.newPage({viewport:{width:475,height:844}, offline:true, serviceWorkers:'block'})
    page.setDefaultTimeout(10000)
    page.on('pageerror', err => report.errors.push(err.message.slice(0,200)))
    page.on('console', msg => {
        if (msg.type()==='error') report.errors.push(msg.text().slice(0,200))
    })
    page.on('request', req => {
        if (/^https?:/.test(req.url())) report.errors.push('外部请求 ' + new URL(req.url()).host)
    })
    const capture = async name => {
        await page.screenshot({path:join(dir,name+'.png')})
        report.screenshots.push(name+'.png')
        console.log(name)
    }
    const show = async (name, button) => {
        if (button) await press(page,uiRoot,button)
        const path = 'Canvas/PopBox/'+name
        await page.waitForFunction(p => cc.find(p)?.activeInHierarchy, path)
        await page.waitForTimeout(380)
        return path
    }
    const close = async (path,button) => {
        await press(page,path,button)
        await page.waitForFunction(p => !cc.find(p)?.activeInHierarchy, path)
        report.checks.push(path.split('/').at(-1))
    }
    const position = () => page.evaluate(p => {
        const node = cc.find(p).getChildByName('monsterBox').children[0]
        return [node.x,node.y]
    },arena)
    try {
        await page.goto(new URL('../dist/web/standalone.html?renderer=webgl',import.meta.url).href, {timeout:60000})
        await page.waitForFunction(p => window.cc?.director?.getScene?.() && cc.find(p)?.activeInHierarchy, guideRoot,{timeout:60000})
        await tutorial(page,async()=>{})
        await press(page,uiRoot,'stopBtn')
        await page.waitForTimeout(450)
        const paused = await position()
        const wallet = await show('gameWallet','withdrawBtn')
        assert.equal(await page.evaluate(p=>cc.find(p).getComponent('gameWallet').lable_money.string,wallet),'本地试玩')
        await capture('wallet')
        await close(wallet,'btn_fanHui')
        const settings = await show('gameSet','setBtn')
        for (const [button,key] of [['BGMButton','bgm'],['SoundButton','sound']]) {
            await press(page,settings,button)
            assert.equal(await page.evaluate(k=>localStorage.getItem('monster-defense:'+k),key),'0')
        }
        await capture('settings')
        await close(settings,'close')
        const catalog = await show('gameTuJian','shopBtn')
        await capture('turrets')
        await press(page,catalog,'tab_monster')
        await page.waitForFunction(p=>cc.find(p).getComponent('gameTuJian').monsterView.node.activeInHierarchy,catalog)
        await page.waitForTimeout(400)
        await capture('monsters')
        await close(catalog,'btn_close')
        const tasks = await show('gameTask','taskBtn')
        assert.deepEqual(await page.evaluate(p=>{
            const t = cc.find(p).getComponent('gameTask')
            return [t.DailyData.length,t.AchievementData.length]
        },tasks),[7,4])
        await capture('daily')
        await press(page,tasks,'item2')
        await page.waitForFunction(p=>cc.find(p).getComponent('gameTask').AchievementView.activeInHierarchy,tasks)
        await capture('achievements')
        await close(tasks,'close')
        for (const [name,button,back] of [
            ['gameNewPlayerTask','btn_newPlayerTask','btn_close'],
            ['gameKingPao','paowangBtn','btn_back'],
            ['newBigWheelController','phoneBtn','newBigWheel_btnBack']
        ]) {
            const menu = await show(name,button)
            await capture(name)
            await close(menu,back)
        }
        const before = await layout(page)
        const sign = await show('gameSign','signBtn')
        await press(page,sign,'btn_double')
        const reward = await show('gameSignReward')
        await capture('sign-reward')
        await close(reward,'btn_get')
        await page.waitForFunction(n=>Number(localStorage.getItem('monster-defense:goldhb'))>=n,before.coins+1000)
        // 原项目 btn 组件会临时清空点击回调，等防连点计时结束后再打开。
        await page.waitForFunction(p=>cc.find(p).getComponent(cc.Button).clickEvents.length>0,uiRoot+'/bottomBox/signBtn')
        await show('gameSign','signBtn')
        assert.equal(await page.evaluate(p=>cc.find(p).getComponent('gameSign').isTodaySignOk(),sign),true)
        await capture('signed')
        await close(sign,'btn_close')
        const wheel = await show('gameGoldWheel','turntableBtn')
        await capture('wheel')
        await press(page,wheel,'btn_clickWheel')
        await page.waitForFunction(p=>cc.find(p).getComponent('gameGoldWheel').gameGoldWheelReward.activeInHierarchy,wheel,{timeout:18000})
        await capture('wheel-reward')
        await press(page,wheel,'double_get')
        await page.waitForFunction(n=>Number(localStorage.getItem('monster-defense:product'))===n,before.product+5)
        await close(wheel,'btnCloseNode')
        assert.deepEqual(await position(),paused)
        await press(page,uiRoot,'stopBtn')
        await page.waitForTimeout(480)
        assert.notDeepEqual(await position(),paused)
        report.checks.push('pause-resume')
        await capture('resumed')
        const last = await layout(page)
        await page.reload({waitUntil:'load',timeout:60000})
        await page.waitForFunction(p=>window.cc?.director?.getScene?.() && cc.find(p)?.activeInHierarchy,uiRoot,{timeout:60000})
        const restored = await layout(page)
        assert.deepEqual(restored.turrets,last.turrets)
        assert.equal(restored.product,last.product)
        assert.ok(restored.coins >= last.coins)
        const preferences = await show('gameSet','setBtn')
        assert.equal(await page.evaluate(p=>{
            const s = cc.find(p).getComponent('gameSet')
            return [s.BGMSprite,s.soundSprite].every(sprite=>sprite.spriteFrame===s.switchSpriteFrame[0])
        },preferences),true)
        await capture('restored')
        report.checks.push('offline-reload')
        assert.deepEqual(report.errors,[])
        report.pass = true
    } catch (error) {
        report.last = await page.evaluate(()=>{
            const manager = window.cc?.js?.getClassByName('PageManage')?.singleton
            return {
                current:manager?.nowPage,
                open:manager && [...manager.pageOpenArr.keys()],
                queue:manager?.pageArr.map(item=>item.name),
                popups:cc.find('Canvas/PopBox')?.children.map(node=>node.name)
            }
        }).catch(()=>null)
        report.failure = error.message
        await capture('failed').catch(()=>{})
        throw error
    }
} finally {
    writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
    await browser.close()
}
