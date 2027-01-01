import { connectTestServer } from '../../../tools/web-test.mjs'
// 显式运行的测试服验收。仅重放首关，按原游戏流程请求排行、上报和结算。
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { endpoint, screen, click, login, start, tiles, pair, moves, viewport } from './session.mjs'

const require = createRequire(import.meta.url)
const { serveBuild } = require('../../../tools/server.cjs')
const { tool, sha } = require('../../../tools/common.cjs')
const dir = fileURLToPath(new URL('../dist/web', import.meta.url))
const manifest = readFileSync(join(dir, 'manifest.json'))
const standalone = process.argv.includes('--standalone')
const full = process.argv.includes('--settle')
const homeOnly = process.argv.includes('--home')
const level = Number(process.argv.find(arg => arg.startsWith('--stage='))?.slice(8) ?? 1)
assert.ok(Number.isInteger(level) && level >= 1 && level <= 500)
assert.ok(level === 1 || (!full && !homeOnly))
assert.ok(!homeOnly || !full)
const label = (standalone ? 'file-live' : 'live') + (level !== 1 ? '-' + level : '')
const dest = fileURLToPath(new URL('../.cocos/' + label, import.meta.url))
mkdirSync(dest, { recursive: true })
const report = { source: 'Web CP', server: new URL(endpoint).origin, standalone, full,
    build: sha(manifest), requests: [], errors: [], screens: [], remaining: [], pass: false }
let host, browser
try {
    if (!standalone) host = await serveBuild(dir, JSON.parse(manifest))
    const url = host ? host.url + '?renderer=webgl' : pathToFileURL(join(dir, 'standalone.html')).href
    browser = await tool('playwright').chromium.launch({ args: [
        '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'
    ] })
    const page = await browser.newPage({ viewport, serviceWorkers: 'block' })
    page.setDefaultTimeout(18000)
    page.on('pageerror', error => report.errors.push(error.name))
    page.on('console', msg => {
        if (msg.type() === 'error') report.errors.push('console.error at ' + msg.location().lineNumber)
    })
    const received = await connectTestServer(page, { local: url, endpoint, requests: report.requests,
        errors: report.errors, allowed: ['login','stage','stage/playtest','stage/result','role/rank','role/vip',
            'stage/friendreward','role/report','role/guild','role/heartbeat','stage/eliminate'] })
    const shot = async name => {
        if (await page.evaluate(() => cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UILogin')?.activeInHierarchy)) return
        await page.screenshot({ path: join(dest, name + '.png') })
        report.screens.push(name)
    }
    await page.goto(url, { waitUntil: 'commit' })
    await screen(page, 'UILogin')
    await login(page, 'llk_test_a')
    await page.waitForFunction(() => ['UIMain', 'UIGame'].some(n => cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/' + n)))
    if (await page.evaluate(() => !!cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIMain'))) {
        await screen(page, 'UIMain/touch', false)
        await page.waitForTimeout(950)
        await shot('home')
        await click(page, 'UIMain/bottom/rankBtn')
        await screen(page, 'UIRank/own')
        report.screens.push('rank')
        await click(page, 'UIRank/closeBtn')
        await screen(page, 'UIRank', false)
        await page.waitForTimeout(550)
        if (!homeOnly) await start(page, level)
    }
    if (level !== 1) {
        await screen(page, 'UIGame')
        await page.waitForTimeout(3500)
        const title = await page.evaluate(() =>
            cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIGame/top/name').getComponent(cc.Label).string)
        assert.equal(title, '第' + level + '关')
        report.remaining.push((await tiles(page)).length)
        assert.ok(report.remaining[0] > 0)
        await shot('stage-' + level)
    } else if (!homeOnly) {
        await screen(page, 'UIGame/new/guide1')
        await page.waitForTimeout(650)
        report.remaining.push((await tiles(page)).length)
        assert.equal(report.remaining[0], 14)
        await shot('first')
        for (const move of moves.slice(0, full ? 7 : 1)) {
            report.remaining.push(await pair(page, ...move))
            await page.waitForTimeout(630)
            if (report.remaining.length === 2) await shot('match')
        }
    } else {
        assert.ok(report.screens.includes('rank'), '此账号未进入主页')
    }
    if (full) {
        await page.waitForFunction(() => {
            const root = 'Canvas/UIRoot/RootCanvas/MiddlePanel/'
            return !!cc.find(root + 'UIWin/bg')?.activeInHierarchy ||
                cc.find(root + 'UIGame/top/name')?.getComponent(cc.Label).string !== '第1关'
        })
        await page.waitForTimeout(2400)
        await shot('finish')
        received('stage/result')
    }
    received('login', 'role/vip', 'stage', ...(homeOnly ? [] : ['stage/playtest']))
    if (report.screens.includes('rank')) received('role/rank')
    assert.equal(report.errors.length, 0)
    report.pass = true
} finally {
    await browser?.close()
    await host?.close()
    writeFileSync(join(dest, 'report.json'), JSON.stringify(report, null, 2) + '\n')
    console.log(report)
}
