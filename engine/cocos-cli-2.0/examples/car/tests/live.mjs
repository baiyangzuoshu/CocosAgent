import { connectTestServer } from '../../../tools/web-test.mjs'
// 仅供显式运行。真实测试账号会产生正常的登录、对局与上报记录。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { endpoint, waitUI, login, click, board, base, dispatchCar } from './session.mjs'
const require = createRequire(import.meta.url)
const { tool, sha } = require('../../../tools/common.cjs')
const { serveBuild } = require('../../../tools/server.cjs')
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist/web')
const manifest = readFileSync(join(dist, 'manifest.json'))
const dir = join(root, '.cocos/live')
mkdirSync(dir, { recursive:true })
const report = { pass: false, build: sha(manifest), requests: [], errors: [], shots: [] }
const host = await serveBuild(dist, JSON.parse(manifest))
const permitted = new Set(['login','stage','stage/play','stage/result','stage/eliminate','stage/update',
    'role/report','role/rank','role/vip','role/vipred','role/restoreenergy','role/bufa','picture'])
let browser, page
async function shot(name) {
    if (!await page.evaluate(b => !!globalThis.cc?.director?.getScene() && !cc.find(b + 'UILogin')?.activeInHierarchy, base)) return
    await page.screenshot({ path: join(dir, name + '.png') })
    report.shots.push(name)
}
try {
    browser = await tool('playwright').chromium.launch({ args: ['--disable-background-networking', '--enable-unsafe-swiftshader','--use-angle=swiftshader'] })
    page = await browser.newPage({ viewport:{width:1067,height:600}, serviceWorkers:'block' })
    page.setDefaultTimeout(25000)
    page.on('pageerror', err => report.errors.push(err.name))
    const received = await connectTestServer(page, { local: host.url, endpoint, allowed: permitted,
        prefix: '/', requests: report.requests, errors: report.errors })
    await page.goto(host.url + '?renderer=canvas', { waitUntil: 'commit' })
    await waitUI(page,'UILogin/loginBtn')
    await login(page)
    await page.waitForFunction(base => ['UIMain','UIGame'].some(k=>cc.find(base+k)?.activeInHierarchy),base)
    if (await page.evaluate(base=>cc.find(base + 'UIMain')?.activeInHierarchy,base)) {
        await page.waitForTimeout(1650)
        await shot('home')
        await click(page,'UIMain/middleBottom/battleBtn')
    }
    await waitUI(page,'UIGame')
    await page.waitForTimeout(2900)
    await shot('game')
    const before = await board(page)
    console.log({level:before.level, cars:before.cars.length, passengers:before.passengers, head:before.front})
    assert(before.cars.length)
    report.level = before.level
    report.cars = before.cars.length
    received('login', 'stage/play')
    const { car } = await dispatchCar(page)
    await page.waitForTimeout(700)
    await shot('depart')
    await page.waitForTimeout(5400)
    const next = await board(page)
    const vehicle = next.cars.find(other=>other.id===car.id)
    report.play = { before:before.moves, after:next.moves, passengers:[before.passengers,next.passengers],
        seats:car.seats, matched:car.color===before.front, loaded:vehicle?.loaded, state:vehicle?.state }
    console.log(report.play)
    assert.ok(next.moves > before.moves)
    if (car.color === before.front) assert.ok(next.passengers < before.passengers)
    await shot('played')
    assert.deepEqual(report.errors, [])
    report.pass = true
} catch (error) {
    await shot('failed').catch(()=>{})
    console.log(report.errors.slice(0,4))
    throw error
} finally {
    await browser?.close()
    await host.close()
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
}
