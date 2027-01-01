'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { tool, home, json, directory, sha } = require('../tools/common.cjs')
const { serve } = require('../tools/server.cjs')
const { execute } = require('../tools/core.cjs')
const { install, location, pin, serveActive } = require('../tools/release.cjs')
const { encode, decode } = require('../tools/png.cjs')
const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'release-'))
const project = path.join(dir, 'game')
const file = name => path.join(project, name)
const base = { module: 'merge', platform: 'web', project }
const run = (target, tag, opts) => execute('module', { ...base, target, tag, ...opts })
const report = { pass: false, failures: [], pages: [], platforms: {} }
const errors = []

async function open(browser, url, digest, heading, title) {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
    const requests = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    page.on('response', res => {
        if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
        if (res.status() === 200 && res.url().startsWith(url)) requests.push(res.url().slice(url.length))
    })
    page.setDefaultTimeout(20000)
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForFunction(() => document.querySelector('#status').dataset.error ||
        (document.querySelector('#status').hidden && cc.find('Canvas/Host/Board/Heading')))
    const data = await page.evaluate(() => ({
        heading: cc.find('Canvas/Host/Board/Heading')?.getComponent(cc.Label)?.string,
        title: document.title, index: cocosAssets.keys['icons/star'],
        bridge: '__COCOS_BRIDGE__' in window || '__COCOS_TSX__' in window
    }))
    assert.equal(data.heading, heading)
    assert.equal(data.title, title)
    assert.equal(data.bridge, false)
    assert(requests.every(r => r.startsWith(digest + '/')))
    assert(requests.some(r => r.endsWith('views/Board.js')))
    assert(requests.some(r => r.endsWith('config.json')))
    assert(requests.some(r => r.endsWith('.png')))
    const shot = path.join(dir, 'version-' + report.pages.length + '.png')
    await page.screenshot({ path: shot })
    report.pages.push({ digest, data, requests, shot })
    return page
}

async function faults(store) {
    const bytesBefore = fs.readFileSync(store.file)
    const { manifest, bytes } = pin(store, '2.0.0')
    const opts = { ...base, tag: '2.0.0', target: 'publish' }
    async function rejected(action, code) {
        await assert.rejects(action, { code })
        assert(fs.readFileSync(store.file).equals(bytesBefore))
        assert(!fs.readdirSync(store.dir).some(n => n.startsWith('.stage-') || n.startsWith('.next-')))
        report.failures.push(code)
    }
    await rejected(install(store, opts, 'http://invalid.local/'), 'ORIGIN')
    await rejected(run('rollback', '2.0.0'), 'ROLLBACK')
    for (const fault of ['manifest', 'storage', 'interrupt', 'digest']) {
        let sent = 0
        const host = await serve(0, (name, res) => {
            if (name === 'manifest.json') return fault === 'manifest' ? Buffer.from('{}') : bytes
            const data = fs.readFileSync(path.join(store.origin, name))
            sent++
            if (fault === 'interrupt' && sent === 2) {
                res.writeHead(200, { 'Content-Length': data.length })
                res.write(data.subarray(0, Math.floor(data.length / 2)))
                setTimeout(() => res.destroy(), 15)
                return
            }
            return fault === 'digest' ? Buffer.alloc(data.length) : data
        })
        try {
            await rejected(install(store, opts, host.url, fault === 'storage' ? 0 : undefined),
                fault === 'storage' ? 'STORAGE' : fault === 'interrupt' ? 'DOWNLOAD' : 'INTEGRITY')
            if (fault === 'interrupt') assert.equal(sent, 2)
        } finally { await host.close() }
    }
    // 模拟由未来版本构建器生成、摘要可信但当前客户端不支持的候选清单。
    for (const [tag, code, mutate] of [
        ['7', 'COMPATIBILITY', m => { m.runtime.min = m.runtime.max = 2 }],
        ['8', 'COMPATIBILITY', m => { m.configSchema = 2 }],
        ['9', 'DEPENDENCY', m => { m.requires.assets = 'not-the-built-assets' }],
        ['10', 'PACKAGE', m => { m.files['boot.js'].deps.push('missing.js') }]
    ]) {
        const candidate = structuredClone(manifest)
        candidate.tag = tag
        mutate(candidate)
        fs.writeFileSync(path.join(store.pins, tag + '.json'), JSON.stringify(candidate), { flag: 'wx' })
        await rejected(run('publish', tag), code)
    }
    console.log('PASS M10 · 来源、清单、空间、真实 HTTP 断流、内容损坏、兼容范围和依赖拒绝，活动指针保持不变')
}

async function main() {
    console.log('Evidence', dir)
    await execute('create', { target: project })
    const store = location(project, base)
    const assets = file('assets.config.ts')
    fs.writeFileSync(assets, fs.readFileSync(assets, 'utf8').replace('"remote": {}',
        '"remote": {"remote-paper":{"source":"assets/paper.png","url":"http://127.0.0.1:1/not-used.png"}}'))
    const first = await run('build', '1.0.0')
    await assert.rejects(run('build', '1.0.0'), { code: 'VERSION_EXISTS' })
    report.v1 = await run('publish', '1.0.0')
    assert.equal(report.v1.digest, sha(fs.readFileSync(first.manifest)))
    const host = await serveActive(store)
    const board = file('src/modules/merge/views/Board.tsx')
    const source = fs.readFileSync(board, 'utf8')
    let browser
    try {
        browser = await tool('playwright').chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
        const old = await open(browser, host.url, report.v1.digest, '星光合成', '星潮灯塔')
        fs.writeFileSync(board, source.replace('星光合成', '星光工坊'))
        const config = file('game.config.ts')
        fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace('星潮灯塔', '第二航季'))
        const star = file('assets/star.png')
        const { w, h, rgba } = decode(fs.readFileSync(star))
        for (let i = 0; i < rgba.length; i += 4) {
            const red = rgba[i]
            rgba[i] = rgba[i + 2]
            rgba[i + 2] = red
        }
        fs.writeFileSync(star, encode(w, h, rgba))
        await run('build', '2.0.0')
        report.diff = await run('diff', '2.0.0', { from: '1.0.0' })
        assert.deepEqual(report.diff.layers, ['business', 'assets', 'config'])
        await faults(store)
        report.v2 = await run('publish', '2.0.0')
        assert.equal(report.v2.transferred, report.diff.bytes)
        assert(report.v2.transferred < report.v1.transferred)
        assert.equal(report.v2.versions.base, first.versions.base)
        const fresh = await open(browser, host.url, report.v2.digest, '星光工坊', '第二航季')
        assert.notEqual(report.pages[0].data.index, report.pages[1].data.index)
        const title = p => p.evaluate(async () => (await (await fetch('config.json')).json()).title)
        assert.equal(await title(old), '星潮灯塔')
        await old.mouse.click(297, 320)
        await old.mouse.click(419, 320)
        assert.equal(await old.evaluate(() => cc.find('Canvas/Host/Board/Score').getComponent(cc.Label).string), '灯塔亮度   4')
        await old.close()
        // 无源站和版本文件时，仅使用已校验的本地缓存回滚。
        fs.renameSync(store.origin, store.origin + '-offline')
        fs.renameSync(store.pins, store.pins + '-offline')
        report.rollback = await run('rollback', '1.0.0')
        assert.equal(report.rollback.transferred, 0)
        assert.equal(report.rollback.digest, report.v1.digest)
        await open(browser, host.url, report.v1.digest, '星光合成', '星潮灯塔')
        assert.equal(await title(fresh), '第二航季')
        assert.equal(report.pages[0].data.index, report.pages[2].data.index)
        const runtime = file('src/runtime/index.ts')
        fs.appendFileSync(runtime, '\nconsole.info("framework-change")\n')
        await run('build', '3.0.0')
        await assert.rejects(run('publish', '3.0.0'), { code: 'BASE_UPDATE' })
        assert.equal(json(store.file).active, '1.0.0')
        assert.deepEqual(errors, [])
        console.log('PASS M10 · Web 增量、版本固定、旧页仍可玩、无源站回滚和基础包变更拦截')
    } finally {
        await browser?.close()
        await host.close()
    }
    for (const platform of ['mini-game', 'native']) {
        const opts = { platform }
        await run('build', '1', opts)
        const start = await run('publish', '1', opts)
        const config = file('game.config.ts')
        fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace(/reward: \d+/, 'reward: ' + (platform === 'native' ? 35 : 25)))
        await run('build', '2', opts)
        const delta = await run('publish', '2', opts)
        assert.deepEqual((await run('diff', '2', { ...opts, from: '1' })).layers, ['config'])
        assert(delta.transferred < start.transferred)
        fs.writeFileSync(board, source.replace('星光合成', platform))
        await run('build', '3', opts)
        await assert.rejects(run('publish', '3', opts), { code: 'SCRIPT_POLICY' })
        assert.equal(json(delta.pointer).active, '2')
        report.platforms[platform] = { config: delta.transferred, script: 'rejected' }
    }
    console.log('PASS M10 · 小游戏和 Native 策略模拟允许配置，拒绝脚本更新')
    report.pass = true
}

main().catch(e => {
    console.error(e, errors)
    report.error = e.stack
    process.exitCode = 1
}).finally(() => fs.writeFileSync(path.join(dir, 'm10.json'), JSON.stringify(report, null, 2)))
