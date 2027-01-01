'use strict'
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { home, directory, json, tool } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')
const { serve } = require('../tools/server.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'bridge-'))
const project = path.join(dir, 'game')
const file = name => path.join(project, name)
const run = (cmd, opts) => execute(cmd, { project, ...opts })
async function main() {
    console.log('Evidence', dir)
    await execute('create', { target: project })
    const scene = await run('scene', { target: 'validate' })
    assert(scene.nodes.find(n => n.type === 'Action' && n.id === 'Collect'))
    assert(scene.dynamic.find(d => d.expression.includes('positions.map')))
    let built = await prepare(project, {}, true)
    const host = await serve(0, name => built.files.get(name))
    let browser
    try {
        browser = await tool('playwright').chromium.launch()
        const page = await browser.newPage({ viewport: { width: 1200, height: 820 }, deviceScaleFactor: 2 })
        const load = async () => {
            await page.goto(host.url + '?renderer=canvas')
            await page.waitForFunction(() => document.querySelector('#status').hidden)
        }
        await load()
        const initial = await page.evaluate(() => __COCOS_BRIDGE__.snapshot())
        const button = initial.nodes.find(n => n.type === 'Button' && n.id === 'Collect')
        assert.equal(button.path, 'Harbor/Canvas/Collect')
        assert(button.active && button.interactable && button.width > 0 && button.height > 0)
        assert.equal(button.source.fileName, 'src/App.tsx')
        const line = fs.readFileSync(file(button.source.fileName), 'utf8').split('\n')[button.source.lineNumber - 1]
        assert(line.slice(button.source.columnNumber - 1).startsWith('<Button'))
        await page.mouse.click(button.screen.x, button.screen.y)
        const after = await page.evaluate(() => {
            const old = __COCOS_BRIDGE__.snapshot()
            old.state.balance = -100
            old.nodes.length = 0
            return __COCOS_BRIDGE__.snapshot()
        })
        assert.equal(after.state.balance, 110)
        assert.equal(after.events.length, 1)
        assert.equal(after.events[0].uid, button.uid)
        assert.equal(after.nodes.find(n => n.id === 'Balance').text, '110')
        await load()
        assert.equal(await page.evaluate(([s, u]) => __COCOS_BRIDGE__.inspect(s, u), [initial.session, button.uid]), null)
        built = await prepare(project, {})
        for (const [name, bytes] of built.files) {
            if (/\.(js|html)$/.test(name)) assert.doesNotMatch(bytes.toString(), /__COCOS_(BRIDGE|TSX)__|jsxDEV|_jsxFileName/)
        }
        await load()
        assert(await page.evaluate(() => !('__COCOS_BRIDGE__' in window) && !('__COCOS_TSX__' in window)))
        fs.appendFileSync(file('src/main.ts'), '\nconsole.log("__COCOS_BRIDGE__")\n')
        await assert.rejects(prepare(project, {}), { code: 'DEBUG_LEAK' })
        fs.writeFileSync(file('src/main.ts'), fs.readFileSync(file('src/main.ts'), 'utf8').split('\nconsole.log(')[0])
    } finally {
        await browser?.close()
        await host.close()
    }
    console.log('PASS M7 · 静态声明、源码、DPR 2 坐标、事件、快照隔离、过期实例和正式包无桥接')
    const report = {}
    for (const target of ['tree', 'inspect', 'click', 'logs', 'screenshot', 'profile']) {
        const { result, report: evidence } = await run('runtime', { target, id: 'Collect', type: 'Button' })
        assert(json(evidence).pass)
        if (target === 'inspect') assert.equal(result.path, 'Harbor/Canvas/Collect')
        if (target === 'tree') assert(result.some(n => n.id === 'Balance'))
        if (target === 'click') assert.equal(result.state.balance, 110)
        if (target === 'logs') assert(Array.isArray(result))
        if (target === 'screenshot') assert(fs.statSync(result).size > 1000)
        if (target === 'profile') assert(result.frames >= 15 && result.assets.textures > 0)
        report[target] = evidence
    }
    for (const [name, renderer] of [['claim', 'canvas'], ['board', 'webgl']]) {
        const success = await run('test', { case: 'tests/' + name + '.json', renderer })
        report[name] = success.report
        const data = json(success.report)
        assert(data.pass && data.steps.at(-1).changed >= 12 && data.errors.length === 0)
        assert(data.steps.every(s => s.events.length === 1 && s.hit.canvas && s.target.source.lineNumber > 0))
        assert(!data.idle.events.length && !data.blocked.events.length && !data.blocked.hit.canvas)
        if (name === 'claim') assert.deepEqual([data.initial.state.balance, data.steps[0].after.state.balance,
            data.idle.state.balance, data.blocked.after.state.balance], [100, 110, 100, 100])
    }
    const fixture = json(file('tests/claim.json'))
    fixture.steps[0].block = true
    fs.writeFileSync(file('blocked.json'), JSON.stringify(fixture))
    for (const cmd of ['test', 'replay']) {
        await assert.rejects(run(cmd, cmd === 'test' ? { case: 'blocked.json' } : { input: report.test }), e => {
            assert.equal(e.code, 'OCCLUDED')
            const evidence = json(e.details.report)
            assert.equal(evidence.pass, false)
            assert.equal(evidence.steps[0].target.path, 'Harbor/Canvas/Collect')
            assert.equal(evidence.steps[0].hit.element, 'input-blocker')
            assert(evidence.screenshots.length >= 2 && evidence.screenshots.every(f => fs.existsSync(f)))
            report[cmd] = e.details.report
            return true
        })
    }
    assert.notEqual(report.test, report.replay)
    assert.notEqual(json(report.test).initial.session, json(report.replay).initial.session)
    fs.writeFileSync(path.join(dir, 'm7-m8.json'), JSON.stringify({ pass: true, report }, null, 2))
    console.log('PASS M8 · 六个运行命令、操作和对照、遮挡、关键区域像素变化及失败重放')
}
main().catch(e => { console.error(e); process.exitCode = 1 })
