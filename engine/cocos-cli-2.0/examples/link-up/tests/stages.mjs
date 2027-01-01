// 在 CLI 开发构建中借助原管理器执行建盘检查。测试过程中不访问外部服务器。
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { intercept, playData } from './fixtures.mjs'
import { screen, login, start, click, pair, tiles } from './session.mjs'

const require = createRequire(import.meta.url)
const { tool } = require('../../../tools/common.cjs')
const { prepare } = require('../../../tools/build.cjs')
const { serve } = require('../../../tools/server.cjs')
const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const dir = join(root, '.cocos/stages')
mkdirSync(dir, { recursive: true })
const dev = await prepare(root, {}, true)
const host = await serve(0, path => dev.files.get(path))
const report = { pass: false, errors: [], levels: [] }
let browser
try {
    browser = await tool('playwright').chromium.launch({ args: ['--disable-background-networking'] })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })
    page.setDefaultTimeout(30000)
    page.on('pageerror', e => report.errors.push(e.stack?.slice(0, 320)))
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text().slice(0, 180)) })
    await page.route('**/*', route => {
        if (route.request().url().startsWith(host.url)) return route.continue()
        report.errors.push('非本地请求')
        return route.abort()
    })
    await intercept(page, 12)
    await page.goto(host.url + '?renderer=canvas', { waitUntil: 'commit' })
    await screen(page, 'UILogin')
    const shot = name => page.screenshot({ path: join(dir, name + '.png') })
    await shot('desktop')
    const bridge = await page.evaluate(() => {
        const box = cc.game.canvas.getBoundingClientRect()
        const snapshot = window.__COCOS_BRIDGE__.snapshot()
        const login = snapshot.nodes.find(n => n.id === 'loginBtn')
        return { x: box.x, width: box.width, height: box.height,
            engine: cc.ENGINE_VERSION, view: login?.source?.fileName, button: login?.screen }
    })
    console.log(bridge)
    report.bridge = bridge
    assert.ok(bridge.view?.endsWith('UILogin.tsx'))
    assert.ok(Math.abs(bridge.x + bridge.width / 2 - 640) < 2)
    assert.ok(Math.abs(bridge.width / bridge.height - 750 / 1334) < 0.005)
    await login(page, 'llk_test_a')
    await screen(page, 'UIMain')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(1300)
    await shot('tall')
    const levels = process.argv.slice(2).map(Number)
    const ids = levels.length ? levels : [2,3,4,5,6,7,8,9,10,11,14,21,31,39,41,45,49,380]
    for (const id of ids) {
        await start(page, id)
        const map = JSON.parse(playData(id).map)
        await page.waitForFunction(size => {
            const manager = cc.find('Canvas/UIRoot')._components.find(c => c.mapTitles)
            return manager?.mapTitles.flat().filter(cc.isValid).length === size
        }, map.width * map.height)
        await page.waitForTimeout(1350)
        const board = await tiles(page)
        assert.ok(board.length && board.every(t => t.x >= 0 && t.x <= 390 && t.y >= 0 && t.y <= 844))
        const stats = await page.evaluate(() => {
            const manager = cc.find('Canvas/UIRoot')._components.find(c => c.mapTitles)
            const cells = manager.mapTitles.flat()
            return { direction: manager.dirction, cells: cells.length,
                invalid: cells.filter(n => !Number.isInteger(n._components.find(c => c.baseData)?.baseData.id)).length }
        })
        const entry = { id, ...stats, playable: board.length }
        report.levels.push(entry)
        await shot('stage-' + id)
        assert.equal(stats.direction, map.dirction)
        assert.equal(stats.cells, map.width * map.height)
        assert.equal(stats.invalid, 0)
        await screen(page, 'UIGame/touch', false)
        await screen(page, 'UIGame/startAction', false)
        const controlsVisible = await page.evaluate(() => {
            const buttons = window.__COCOS_BRIDGE__.snapshot().nodes.filter(n =>
                n.active && ['matchBtn', 'cleanBtn', 'refreshBtn'].includes(n.id) && n.path.startsWith('/UIGame/'))
            return buttons.length >= 3 && buttons.every(n => n.screen.y > 0 && n.screen.y + 22 <= innerHeight)
        })
        assert.ok(controlsVisible, '道具按钮应在可见区域')
        if (id === 31) {
            await screen(page, 'UIGame/new/guide31')
            await page.waitForTimeout(550)
            const current = await tiles(page)
            const [a, b] = [2, 5].map(col => current.find(t => t.row === 0 && t.col === col))
            assert.equal(a.id, b.id)
            await shot('swipe')
            await page.mouse.move(a.x, a.y)
            await page.mouse.down()
            await page.mouse.move(b.x, b.y, { steps: 10 })
            await page.mouse.up()
            await page.waitForTimeout(1150)
            entry.afterDrag = (await tiles(page)).length
            assert.equal(entry.afterDrag, board.length - 2)
        } else {
            const plain = board.filter(t => !t.type && t.id < 100)
            const adjacent = plain.map(a => [a, plain.find(b => a.id === b.id &&
                Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1)]).find(([,b]) => b)
            if (adjacent) {
                const [a, b] = adjacent
                entry.afterPair = await pair(page, a.row, a.col, b.row, b.col)
                await page.waitForTimeout(750)
            }
        }
        console.log(entry)
        if (id === ids.at(-1)) break
        await click(page, 'UIGame/top/setBtn')
        await screen(page, 'UISet/bg/mainBtn')
        await page.waitForTimeout(380)
        await click(page, 'UISet/bg/mainBtn')
        await click(page, 'UISet/bg2/mainBtn')
        await screen(page, 'UIGame', false)
        await screen(page, 'UIMain')
    }
    assert.deepEqual(report.errors, [])
    report.pass = true
} finally {
    await browser?.close()
    await host.close()
    if (report.errors.length) console.log(report.errors.slice(0, 3))
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
}
