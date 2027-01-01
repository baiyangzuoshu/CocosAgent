import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import server from '../../../tools/server.cjs'
import common from '../../../tools/common.cjs'
import * as web from '../../../tools/web-test.mjs'
import { forest } from './ui.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, 'dist/web')
const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'))
const folder = mkdtempSync(join(root, '.cocos/touch-'))
const host = await server.serveBuild(dist, manifest)
let browser
try {
    browser = await common.tool('playwright').chromium.launch({
        args: ['--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    })
    const page = await browser.newPage({ viewport:{width:390,height:844},
        isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block' })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.route('**/*', route => {
        if (route.request().url().startsWith(host.url)) return route.continue()
        errors.push('外部请求')
        return route.abort()
    })
    await page.goto(host.url + '?campaign=6')
    const backend = await web.ready(page, undefined, 'Canvas/Forest/Ready')
    const { point } = web.createUI('Canvas/Forest')
    const { expect, visible } = forest(page, web)
    const tap = async key => {
        const p = await point(page, key)
        await page.touchscreen.tap(p.x,p.y)
        await page.waitForTimeout(135)
    }
    await expect('Atlas/Page', '6 / 6')
    await page.screenshot({path:join(folder,'book.png')})
    await tap('Atlas/Close')
    await tap('Cards/Card2')
    await tap('Plots/Pad4')
    await expect('Gold', '85')
    await tap('Plots/Pad3')
    await tap('Cards/Card1')
    await expect('Gold', '0')
    await tap('Ready')
    await expect('Wave', '1 / 5')
    await page.waitForFunction(() => cc.find('Canvas/Forest/Swarm').children.length >= 5, null, {timeout:15000})
    await page.screenshot({path:join(folder,'portrait.png')})
    // 在行动途中进演练，离开后需回到同一波，而非重置战役。
    await tap('Sign')
    await expect('Atlas/Page', '1 / 6')
    const save = () => page.evaluate(() => localStorage.getItem('honeygrove-defense-v1'))
    const before = await save()
    const cursor = () => page.evaluate(() => cc.find('Canvas/Forest/Swarm').children.map(n => [n.x,n.y]))
    const paused = await cursor()
    await tap('Atlas/List/Entry3')
    await expect('Overlay/Heading', '自由演练')
    await tap('Overlay/Options/Option0')
    await expect('Sign/Region', '04 演练 花铃山道')
    await tap('Ready')
    await expect('Wave', '1 / 6')
    await tap('Pause')
    await tap('Overlay/Options/Option3')
    await expect('Wave', '1 / 5')
    await expect('Sign/Region', '01 / 60  晴露林地')
    assert.equal(await save(), before)
    const resumed = await cursor()
    assert.ok(paused.length>0 && resumed.length>0)
    assert.notDeepEqual(resumed, paused)
    await tap('Ready')
    await tap('Pause')
    await expect('Overlay/Heading', '蜜林守卫')
    await page.setViewportSize({width:844,height:390})
    await page.waitForTimeout(500)
    await tap('Overlay/Options/Option0')
    assert.equal(await visible('Overlay'), false)
    await tap('Speed')
    await expect('Speed/Value', '×2')
    await page.screenshot({path:join(folder,'landscape.png')})
    assert.deepEqual(errors, [])
    const report = {pass:true, backend, touch:true, campaignLink:true, resumeBattle:true, deviceScaleFactor:2, viewports:[[390,844],[844,390]], errors}
    writeFileSync(join(folder,'report.json'), JSON.stringify(report,null,2))
    console.log(folder, report)
} finally {
    await browser?.close()
    await host.close()
}
