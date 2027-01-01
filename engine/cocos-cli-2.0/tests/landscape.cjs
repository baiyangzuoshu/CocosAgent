'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { home, directory, json, walk, tool } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')
const { serve } = require('../tools/server.cjs')
const { pipeline } = require('../tools/assets.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'landscape-'))
const project = path.join(dir, 'game')
const file = name => path.join(project, name)
const run = (command, target, options) => execute(command, { project, target, ...options })

async function slots() {
    const src = file('src/view.tsx')
    const original = fs.readFileSync(src, 'utf8')
    const sample = `
function Forward() {
    return <Piece name="Root" slot={1} size={[10, 10]} parts={[
        { type: 'Button', slot: 2, props: { target: { slot: 3 } } },
        { type: 'Widget', props: { ref: { slot: 2 } } }
    ]}>
        <Piece name="Child" size={[1, 1]} slot={3} />
    </Piece>
}
function Other() {
    return <Piece name="Other" slot={3} size={[2, 2]} />
}`
    const write = text => fs.writeFileSync(src, original + text)
    const before = pipeline(project).views
    write(sample)
    const stats = pipeline(project).views
    assert.equal(stats.trees - before.trees, 2)
    assert.equal(stats.slots - before.slots, 4)
    assert.equal(stats.references - before.references, 2)
    assert(before.dynamicTrees > 0)
    for (const [bad, message] of [
        [sample.replace('slot={3}', 'slot={2}'), '重复 2'],
        [sample.replace('slot={3}', 'slot={4}'), '未声明 slot 3'],
        [sample.replace('slot: 2, props', 'slot: 1.1, props'), '安全整数']
    ]) {
        write(bad)
        await assert.rejects(prepare(project, {}), e => e.code === 'VIEW_SLOT' &&
            e.message.includes('src/view.tsx:') && e.message.includes(message))
    }
    write(sample.replace('slot={3}', 'slot={Number(3)}'))
    assert.equal(pipeline(project).views.dynamicTrees, before.dynamicTrees + 1)
    write('')
    console.log('PASS 节点与组件共享槽位、前向引用、跨树隔离、动态声明和错误定位')
}

// 用隔离项目测试前后台和浏览器工具的边界，游戏源码不需要导出任何测试对象。
async function session() {
    const { createUI, ready, mockPost } = await import('../tools/web-test.mjs')
    const { files } = await prepare(project, {})
    const host = await serve(0, key => files.get(key))
    let browser
    try {
        browser = await tool('playwright').chromium.launch({ args: ['--disable-background-networking'] })
        const page = await browser.newPage({ viewport: { width: 1067, height: 600 },
            deviceScaleFactor: 2, serviceWorkers: 'block' })
        await page.route('**/*', r => r.request().url().startsWith(host.url) ? r.continue() : r.abort())
        await page.goto(host.url + '?renderer=canvas')
        await ready(page, 'canvas', 'Canvas/Board')
        const ui = createUI('Canvas/Board')
        await ui.click(page, 'Stars/Star0')
        assert.equal(await page.evaluate(() => cc.find('Canvas/Board/Count').getComponent(cc.Label).string), '1 / 7')
        const status = await page.evaluate(() => {
            const cycle = () => {
                cc.game.emit(cc.game.EVENT_HIDE)
                const hide = cc.director.isPaused()
                cc.game.emit(cc.game.EVENT_SHOW)
                return [hide, cc.director.isPaused()]
            }
            const first = cycle()
            cc.director.pause()
            const second = cycle()
            cc.director.resume()
            return [first, second]
        })
        assert.deepEqual(status, [[true, false], [true, true]])
        const calls = await mockPost(page, host.url + 'local/api', (path, body) => {
            if (path === 'read') return { count: body.count }
        })
        const response = await page.evaluate(async () => {
            const post = path => fetch(path, { method: 'POST', body: JSON.stringify({ count: 3 }) })
            return [await (await post('/local/api/read?page=1')).json(), (await post('/local/api/other')).status,
                (await post('/local/api2/read')).status, (await fetch('/local/api/read')).status]
        })
        // /local/api2/ 不属于夹具范围，静态服务器拒绝 POST。
        assert.deepEqual(response, [{ count: 3 }, 400, 403, 405])
        assert.deepEqual(calls, ['read', 'other'])
        page.setDefaultTimeout(300)
        await assert.rejects(ui.wait(page, 'Unknown'), /Canvas\/Board\/Unknown.*浏览器记录的资源请求/)
        console.log('PASS 双倍像素、切后台与手动暂停、接口路径隔离和等待超时诊断')
    } finally {
        await browser?.close()
        await host.close()
    }
}

// 只在隔离工程的临时输出切换点注入异常。其他文件操作仍由 Node 实际执行。
async function outputSwap() {
    const rename = fs.renameSync
    const out = file('dist/web')
    const manifest = file('dist/web/manifest.json')
    const before = fs.readFileSync(manifest)
    const previous = fs.readFileSync(file('dist/web/game.js'))
    let failures = 0, persistent = true
    fs.renameSync = function (from, to) {
        if (to === out && path.basename(from).startsWith('.m1-stage-') && (persistent || failures < 1)) {
            failures++
            throw Object.assign(new Error('temporary lock'), { code: 'EPERM' })
        }
        return rename(from, to)
    }
    try {
        await assert.rejects(run('build', 'web'), { code: 'EPERM' })
        assert.equal(failures, process.platform === 'win32' ? 6 : 1)
        assert.deepEqual(fs.readFileSync(manifest), before)
        assert.deepEqual(fs.readFileSync(file('dist/web/game.js')), previous)
        assert.deepEqual(fs.readdirSync(file('dist')), ['web'])
        if (process.platform === 'win32') {
            persistent = false
            failures = 0
            await run('build', 'web')
            assert.equal(failures, 1)
            assert.deepEqual(fs.readFileSync(manifest), before)
        }
    } finally {
        fs.renameSync = rename
    }
    console.log('PASS 输出切换重试与旧产物恢复')
}

async function main() {
    const result = await execute('create', { target: project, template: 'landscape' })
    assert.equal(result.entry, 'src/main.tsx')
    assert.deepEqual(json(file('cocos.json')).viewport, { width: 1067, height: 600 })
    for (const name of walk(project)) {
        if (!name.endsWith('.png') && name !== '.cocos/engine.json') {
            assert.doesNotMatch(fs.readFileSync(file(name), 'utf8'), /hlddz|BundleLLK|BundleSSCW|llk_test_|CarClient|[A-Z]:\\/i)
        }
    }
    await slots()
    const entry = file('src/main.tsx')
    const text = fs.readFileSync(entry, 'utf8')
    fs.writeFileSync(entry, text.replace("view: 'Board'", "view: 'Missing'"))
    await assert.rejects(prepare(project, {}), e => e.code === 'TYPESCRIPT' && e.message.includes('Missing'))
    fs.writeFileSync(entry, text.replace("view: 'Board'", "view: 'Board', loading: 'Missing'"))
    await assert.rejects(run('runtime', 'tree'), e => e.code === 'GAME_START' && e.message.includes('Missing'))
    fs.writeFileSync(entry, text.replace("view: 'Board'", "view: 'Board', pauseOnHide: true"))
    await session()
    fs.writeFileSync(entry, text)
    const verified = await run('agent', 'verify', { task: 'play', renderer: 'webgl' })
    const log = json(verified.browser)
    assert.deepEqual(log.viewport, { width: 1067, height: 600 })
    assert.equal(log.initial.state.view, 'Board')
    assert.equal(log.initial.state.launching, false)
    assert.equal(log.steps.at(-1).after.state.count, 0)
    assert(log.steps[0].changed >= 80)
    console.log('PASS 横屏视图键、加载节点、点击和遮挡', verified.report)
    await outputSwap()
    const tested = await run('test')
    const { runs } = json(tested.report)
    assert.equal(verified.build, tested.sha256)
    assert.deepEqual(tested.cases, ['canvas', 'webgl', 'offline'])
    for (const r of runs) {
        assert.equal(r.observations.landscape, true)
        assert(r.screenshots.includes(r.mode + '-wide.png'))
    }
    console.log('PASS 横屏、宽屏、转竖屏与断网单文件', tested.report)
}
main().catch(error => { console.error(dir, error); process.exitCode = 1 })
