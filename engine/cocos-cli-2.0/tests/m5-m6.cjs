'use strict'
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { home, tool, directory, json } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')
const { serve } = require('../tools/server.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'modules-'))
const project = path.join(dir, 'demo')
const file = name => path.join(project, name)
const report = { pass: false, runs: [] }

async function exercise(page, mode, url, simulation) {
    const errors = []
    const run = { mode, errors }
    report.runs.push(run)
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    const snapshot = () => page.evaluate(() => __COCOS_BRIDGE__.snapshot())
    const wait = (scene, status) => page.waitForFunction(({ scene, status }) => {
        const snap = window.__COCOS_BRIDGE__?.snapshot()
        return snap?.scene === scene && !snap.state.launching && snap.state.module.status === status
    }, { scene, status })
    const point = async id => (await snapshot()).nodes.find(n => n.id === id && n.type === 'Button').screen
    const click = async id => {
        const { x, y } = await point(id)
        await page.mouse.click(x, y)
    }
    await page.goto(url + '?renderer=' + mode)
    await wait('Activity', 'active')
    const first = await snapshot()
    run.lifecycle = await page.evaluate(async () => {
        const trace = []
        const root = cc.find('Canvas/Host')
        let mode = 'fail', resume
        const slot = new window.TestSlot('probe', () => ({
            async onLoad(scope) {
                trace.push('load')
                scope.defer(() => trace.push('release'))
                if (mode === 'fail') throw Error('load')
                if (mode === 'pending') {
                    await new Promise(resolve => { resume = resolve })
                    scope.defer(() => trace.push('late'))
                }
            },
            onEnter(node, scope) {
                trace.push('enter')
                scope.defer(() => trace.push('destroy'))
                if (mode === 'error') throw Error('enter')
            },
            onExit() { trace.push('exit') },
            onUnload() { trace.push('unload') },
            state() { return {} }
        }))
        await slot.enter(root).catch(e => trace.push(e.message + '-failed'))
        mode = 'pending'
        const old = slot.enter(root)
        await slot.enter(root).catch(() => trace.push('duplicate'))
        slot.exit()
        mode = 'error'
        await slot.enter(root).catch(e => trace.push(e.message + '-failed'))
        mode = 'retry'
        await slot.enter(root)
        resume()
        await old
        trace.push(slot.snapshot().status)
        slot.unload()
        slot.unload()
        return trace
    })
    assert.deepEqual(run.lifecycle, ['load', 'release', 'unload', 'load-failed',
        'load', 'duplicate', 'release', 'unload', 'load', 'enter', 'destroy', 'exit', 'enter-failed',
        'enter', 'late', 'active', 'destroy', 'exit', 'release', 'unload'])
    assert(!first.nodes.some(n => n.id === 'Collect'))
    assert.equal(first.nodes.filter(n => n.type === 'Star' && n.module === 'merge').length, 4)
    await page.screenshot({ path: path.join(dir, mode + '-board.png') })
    await click('Cell0')
    await click('Cell2')
    const rejected = await snapshot()
    assert.deepEqual(rejected.state.module.state.state, first.state.module.state.state)
    assert.equal(rejected.state.module.state.events[0].reason, 'different')
    await click('Cell0')
    await click('Cell1')
    const a = await point('Cell2'), b = await point('Cell3')
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(b.x, b.y, { steps: 10 })
    await page.mouse.up()
    const done = await snapshot()
    const { recording, state, events } = run.game = done.state.module.state
    assert.deepEqual(recording, simulation.recording)
    assert.deepEqual({ state, events }, simulation.result)
    assert.deepEqual(done.nodes.filter(n => n.type === 'Label' && /^Level/.test(n.id)).map(n => n.text),
        state.cells.map(n => 'Lv. ' + n))
    await page.screenshot({ path: path.join(dir, mode + '-result.png') })
    console.log('PASS M6 ·', mode, '真实点选、拖动和 Node 模拟得到相同状态和事件')
    let idle
    for (let i = 0; i < 3; i++) {
        await click('Back')
        await wait('Harbor', 'idle')
        const home = await snapshot()
        assert(!home.nodes.some(n => n.module === 'merge'))
        if (!idle) idle = home.state.assets
        assert.deepEqual(home.state.assets, idle)
        assert.equal(home.state.subscriptions, 1)
        await click('OpenMerge')
        await wait('Activity', 'active')
        const back = await snapshot()
        assert.deepEqual(back.state.assets, first.state.assets)
        assert.deepEqual(back.state.module.state, run.game)
        assert.equal(back.nodes.length, first.nodes.length)
        assert(!back.nodes.some(n => done.nodes.some(old => old.uid === n.uid)))
    }
    await click('Back')
    await wait('Harbor', 'idle')
    await page.evaluate(() => window.unload())
    await wait('Harbor', 'unloaded')
    const clean = await snapshot()
    assert.equal(clean.state.assets.textures, idle.textures)
    const released = idle.frames.map((item, i) => item.refs - clean.state.assets.frames[i].refs)
    assert.equal(released.filter(delta => delta === 1).length, 5)
    assert(clean.state.assets.frames.every(item => item.refs > 0 && item.native === item.refs + 1))
    await click('Collect')
    assert.equal((await snapshot()).state.balance, 110)
    await click('OpenMerge')
    await wait('Activity', 'active')
    const again = await snapshot()
    assert.deepEqual(again.state.module.state, first.state.module.state)
    assert.deepEqual(again.state.assets, first.state.assets)
    assert.deepEqual(errors, [])
    run.released = released
    console.log('PASS M5 ·', mode, '单模块启动、重入、重复卸载、共享纹理可用与重新初始化')
}

async function main() {
    console.log('Evidence', dir)
    await execute('create', { target: project })
    const simulation = report.simulation = await execute('simulate', { project })
    assert.deepEqual(simulation.result.state, { cells: [1, 2, 1, 3], score: 12, seed: 1956174090, clock: 2 })
    fs.writeFileSync(file('record.json'), JSON.stringify(simulation))
    assert.deepEqual(await execute('replay', { project, input: 'record.json' }), simulation)
    const altered = json(file('record.json'))
    altered.recording.seed = 27
    fs.writeFileSync(file('record.json'), JSON.stringify(altered))
    await assert.rejects(execute('replay', { project, input: 'record.json' }), { code: 'REPLAY_DIVERGENCE' })
    const rules = file('src/modules/merge/gameplay/rules.ts')
    const raw = fs.readFileSync(rules, 'utf8')
    for (const bad of ['window.alert("x")', 'Math.random()', 'import { game } from "../../../../game.config"']) {
        fs.writeFileSync(rules, raw + '\n' + bad)
        await assert.rejects(prepare(project, {}), { code: 'RULE_BOUNDARY' })
    }
    fs.writeFileSync(rules, raw)
    const app = file('src/App.tsx')
    fs.writeFileSync(app, "import { ModuleSlot as TestSlot } from '@cocos/runtime'\n" +
        fs.readFileSync(app, 'utf8').replace('    session.onBack',
            '    Object.assign(window, { TestSlot, unload() { session.slot.unload(); session.slot.unload() } })\n    session.onBack'))
    const { files } = await prepare(project, { module: 'merge' }, true)
    const host = await serve(0, name => files.get(name))
    let browser
    try {
        browser = await tool('playwright').chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
        for (const mode of ['canvas', 'webgl']) {
            const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
            await exercise(page, mode, host.url, simulation)
            await page.close()
        }
        report.pass = true
    } finally {
        await browser?.close()
        await host.close()
    }
}
main().catch(e => {
    console.error(e, report.runs.map(r => r.errors))
    report.error = e.stack
    process.exitCode = 1
}).finally(() => fs.writeFileSync(path.join(dir, 'm5-m6.json'), JSON.stringify(report, null, 2)))
