'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { home, directory, tool } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'tsx-'))
const project = path.join(dir, 'demo')
const src = path.join(project, 'src')
const report = { pass: false, checks: [], runs: [] }
const events = []
function ok(text) {
    console.log('PASS', text)
    report.checks.push(text)
}

async function compileChecks() {
    await execute('create', { target: project })
    const invalid = path.join(src, 'Invalid.tsx')
    fs.writeFileSync(invalid, [
        "import { Label, Button } from '@cocos/runtime'",
        'const title = <Label text={false} />',
        'const claim = <Button size={[22, 16]} />',
        'const unknown = <div />'
    ].join('\n'))
    await assert.rejects(prepare(project, {}), err => {
        assert.equal(err.code, 'TYPESCRIPT')
        const errors = err.details.diagnostics.filter(d => d.file === 'src/Invalid.tsx')
        report.diagnostics = errors
        for (const line of [2, 3, 4]) assert(errors.some(d => d.line === line && d.column > 0))
        return true
    })
    fs.unlinkSync(invalid)
    ok('拒绝 Label 类型错误、缺失点击回调和未定义的 HTML 标签')
    const result = await prepare(project, {})
    assert(result.manifest.modules.includes('src/App.tsx'))
    assert(result.manifest.modules.includes('src/runtime/jsx-runtime.ts'))
    for (const name of ['game.js', 'standalone.html']) {
        assert.doesNotMatch(result.files.get(name).toString(), /__COCOS_TSX__|jsxDEV|_jsxFileName|__dev\/events/)
    }
    ok('Web 构建使用自有 JSX 模块，不带开发查询入口和 TSX 源位置')
    // M2 也允许以 main.tsx 为根。只在这个临时项目内更名。
    fs.renameSync(path.join(src, 'main.ts'), path.join(src, 'main.tsx'))
    const alt = await prepare(project, {})
    assert(alt.manifest.modules.includes('src/main.tsx'))
    ok('main.ts 和 main.tsx 两种入口都能生成 Web 构建')
    const file = path.join(src, 'App.tsx')
    const original = fs.readFileSync(file, 'utf8')
    const marker = 'export function App({ page, session }: { page: Page, session: Session }) {'
    assert(original.includes(marker))
    const instrumented = "import { observeScene } from './runtime-probe'\n" +
        original.replace(marker, marker + '\n    observeScene(session)')
    fs.writeFileSync(file, instrumented)
    fs.copyFileSync(path.join(__dirname, 'fixtures/runtime-probe.tsx'), path.join(src, 'runtime-probe.tsx'))
    return instrumented
}

async function waitForEvent(kind) {
    for (let i = 0; i < 400; ++i) {
        const event = events.find(e => e.event === kind || !e.ok)
        if (event?.ok) return event.url
        if (event) throw new Error(event.message)
        await delay(50)
    }
    throw new Error('预览服务超时')
}

async function exercise(browser, url, mode, tsx) {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1 })
    const record = { mode, errors: [] }
    report.runs.push(record)
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => record.errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') record.errors.push(e.text().slice(0, 500)) })
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin ?
        route.continue() : route.abort())
    const tree = () => page.evaluate(() => window.__COCOS_TSX__.tree())
    const signals = () => page.evaluate(() => window.probe.signals())
    const snapshot = () => page.evaluate(() => window.probe.snapshot())
    async function frames(n = 3) {
        const count = await page.evaluate(() => cc.director.getTotalFrames())
        await page.waitForFunction(f => cc.director.getTotalFrames() >= f, count + n)
    }
    try {
        await page.goto(url + '?renderer=' + mode)
        await page.waitForFunction(() => document.querySelector('#status').hidden && window.probe)
        assert.equal(await page.evaluate(() => cc.game.renderType === cc.game.RENDER_TYPE_WEBGL), mode === 'webgl')
        const initial = await snapshot()
        const start = await tree()
        assert.equal(initial.count, start.length)
        assert.deepEqual(initial.scene, { mounts: 1, destroys: 0, cleanups: 0 })
        const actions = record.actions = start.filter(i => i.type === 'Action')
        assert.deepEqual(actions.map(a => a.key), ['collect', 'logbook'])
        assert.equal(new Set(actions.map(a => a.uid)).size, 2)
        for (const action of actions) {
            const { fileName, lineNumber, columnNumber } = action.source
            assert.equal(fileName, 'src/App.tsx')
            assert(tsx.split('\n')[lineNumber - 1].slice(columnNumber - 1).startsWith('<Action'))
            assert(action.active && action.path === 'Harbor/Canvas/' + action.id)
        }
        ok(mode + ' · 由组件实例定位到原生节点路径和 TSX 行列')
        const failures = record.rejected = await page.evaluate(() => window.probe.failures())
        for (const [index, text] of ['图片尚未就绪', 'key 重复', 'ref 已被占用'].entries()) {
            assert(failures[index].includes(text))
        }
        await frames()
        assert.deepEqual(await snapshot(), initial)
        assert.deepEqual(await tree(), start)
        ok(mode + ' · 构建失败回滚节点、ref、索引和图片持有计数')
        const baseline = { wallet: 1, values: 0, sources: 0 }
        assert.deepEqual(await signals(), baseline)
        assert.deepEqual(await page.evaluate(() => window.probe.list()), {
            reused: true, removed: true, duplicate: true, label: 'new', subscriptions: 0
        })
        await frames()
        assert.deepEqual(await tree(), start)
        ok(mode + ' · M3 按 key 重排保留原生节点、更新属性并释放列表订阅')
        record.cycles = []
        for (const native of [false, true]) {
            await page.evaluate(() => window.probe.mount())
            await frames()
            const pair = await snapshot()
            assert.deepEqual(await signals(), { wallet: 1, values: 2, sources: 1 })
            assert(await page.evaluate(() => {
                const labels = cc.find('Canvas/Pair').children.map(child => child.getChildByName('Value'))
                const original = labels.map(label => label.x)
                window.probe.shift()
                return labels.every((label, i) => label.x === original[i] + 3 &&
                    label === cc.find('Canvas/Pair').children[i].getChildByName('Value'))
            }))
            assert.equal(pair.refs, initial.refs + 2)
            assert.equal(pair.entries.length, 2)
            assert.deepEqual(pair.entries.map(i => i.key), [0, 1])
            assert.notEqual(pair.entries[0].uid, pair.entries[1].uid)
            assert.equal(pair.entries[0].path, pair.entries[1].path)
            assert(pair.rows.every(r => r.ready && r.mounts === 1 && r.updates > 0))
            await page.mouse.click(360, 320)
            let result = await snapshot()
            assert.deepEqual(result.rows.map(r => r.label), ['1', '0'])
            await page.evaluate(() => window.probe.active(false))
            const paused = await snapshot()
            await frames()
            await page.mouse.click(360, 320)
            result = await snapshot()
            assert.equal(result.rows[0].updates, paused.rows[0].updates)
            assert(result.rows[1].updates > paused.rows[1].updates)
            assert.equal(result.rows[0].clicks, 1)
            await page.evaluate(() => window.probe.active(true))
            await frames()
            await page.mouse.click(360, 320)
            await page.mouse.click(600, 320)
            result = await snapshot()
            assert.deepEqual(result.rows.map(r => r.label), ['2', '1'])
            assert(result.rows[0].updates > paused.rows[0].updates)
            await page.evaluate(native => window.probe.destroy(native), native)
            await frames()
            const back = await snapshot()
            assert(back.rows.every(r => r.mounts === 1 && r.cleanups === 1 && r.destroys === 1 && r.label === null))
            assert.deepEqual(back.stale, [])
            assert.equal(back.count, initial.count)
            assert.equal(back.refs, initial.refs)
            assert.deepEqual(await tree(), start)
            await frames()
            assert.deepEqual(await snapshot(), back)
            assert.deepEqual(await signals(), baseline)
            record.cycles.push({ native, rows: back.rows, refs: back.refs, stale: back.stale })
        }
        ok(mode + ' · 同名组件隔离、失活恢复、重复销毁与原生销毁')
        await page.evaluate(() => window.probe.removeBeforeActivation())
        await frames()
        assert.equal(await page.evaluate(() => window.probe.hasHiddenRef()), false, '未激活节点被销毁后 ref 仍然指向旧节点')
        assert.deepEqual(await signals(), baseline)
        assert.equal((await snapshot()).refs, initial.refs)
        assert.deepEqual(await tree(), start)
        ok(mode + ' · 从未激活的原生节点销毁后释放引用和索引')
        for (let n = 1; n <= 3; n++) {
            await page.mouse.click(380, 548)
            await page.waitForFunction(() => window.__COCOS_TSX__.tree().some(x => x.id === 'FlyingStar'))
            await page.mouse.click(600, 548)
            await page.waitForFunction(() => cc.director.getScene().name === 'Logbook')
            await frames()
            const book = await tree()
            assert(!book.some(e => e.id === 'FlyingStar' || e.path.startsWith('Harbor/')))
            await page.mouse.click(480, 417)
            await page.waitForFunction(() => cc.director.getScene().name === 'Harbor')
            await frames()
            const back = await snapshot()
            assert.deepEqual(back.scene, { mounts: 1 + n * 2, cleanups: n * 2, destroys: n * 2 })
            assert.equal(back.count, initial.count)
            assert.equal(back.refs, initial.refs)
            assert(!(await tree()).some(item => start.some(old => old.uid === item.uid)))
            assert.equal(await page.evaluate(() => cc.find('Canvas/Wallet/Balance').getComponent(cc.Label).string),
                String(100 + n * 10))
            assert.deepEqual(await signals(), baseline)
            record.scene = back.scene
        }
        assert.deepEqual(record.errors, [])
        ok(mode + ' · 动画中途切换场景三次，旧实例全部失效且领取不重复')
    } finally {
        if (record.errors.length) console.error(record.errors)
        await page.close()
    }
}

async function main() {
    console.log('Evidence', dir)
    const source = await compileChecks()
    const controller = new AbortController()
    const service = execute('dev', { project, port: 0, signal: controller.signal }, e => events.push(e))
    let browser
    try {
        const url = await Promise.race([service, waitForEvent('ready')])
        const js = await (await fetch(url + 'game.js')).text()
        const map = JSON.parse(Buffer.from(js.split('base64,').at(-1), 'base64'))
        assert.equal(map.sourcesContent[map.sources.indexOf('src/App.tsx')], source)
        assert(!js.includes(project.replaceAll('\\', '/')))
        browser = await tool('playwright').chromium.launch({ headless: true,
            args: ['--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
        for (const mode of ['canvas', 'webgl']) await exercise(browser, url, mode, source)
        const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
        await page.goto(url + '?renderer=canvas')
        await page.waitForFunction(() => document.querySelector('#status').hidden)
        fs.writeFileSync(path.join(src, 'App.tsx'), source.replace('text={game.title}', 'text="TSX 已重载"'))
        await waitForEvent('rebuilt')
        await page.waitForFunction(() => window.cc?.find('Canvas/Title')?.getComponent(cc.Label)?.string === 'TSX 已重载')
        ok('修改 .tsx 自动编译重载，源映射包含原始 TSX')
        report.pass = true
    } finally {
        controller.abort()
        await browser?.close()
        await service
    }
}

main().catch(err => {
    report.failure = err.stack
    console.error(err)
    process.exitCode = 1
}).finally(() => fs.writeFileSync(path.join(dir, 'm2.json'), JSON.stringify(report, null, 2) + '\n'))
