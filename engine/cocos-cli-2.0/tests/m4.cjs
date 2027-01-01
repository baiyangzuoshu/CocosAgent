'use strict'
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { home, tool, sha, directory } = require('../tools/common.cjs')
const { prepare } = require('../tools/build.cjs')
const { execute } = require('../tools/core.cjs')
const { serve } = require('../tools/server.cjs')
const { decode, encode } = require('../tools/png.cjs')

async function main() {
    const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'assets-'))
    const project = path.join(dir, 'game')
    await execute('create', { target: project })
    const file = name => path.join(project, name)
    const bytes = encode(2, 2, Buffer.alloc(16, 241))
    fs.writeFileSync(file('assets/remote.png'), bytes)
    fs.copyFileSync(file('assets/star.png'), file('assets/copy.png'))
    const requests = []
    let built, bad = false, browser
    const host = await serve(0, (name, res) => {
        if (name === 'mirror.png') {
            requests.push(name)
            res.writeHead(200, { 'Content-Type': 'image/png' })
            setTimeout(() => res.end(bad ? Buffer.alloc(bytes.length) : bytes), 80)
            return
        }
        return built.files.get(name)
    })
    try {
        const config = file('assets.config.ts')
        fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace('"remote": {}',
            '"remote": ' + JSON.stringify({ reward: { source: 'assets/remote.png', url: host.url + 'mirror.png' } })))
        fs.appendFileSync(file('src/main.ts'), '\nObject.assign(window, { Pool: AssetPool })\n')
        const get = async target => (await execute('asset', { project, target })).result
        assert.deepEqual(await get('duplicate'), [['assets/copy.png', 'assets/star.png']])
        assert.deepEqual((await get('deps'))['assets/star.png'], ['assets.config.ts'])
        assert((await get('unused')).every(entry => entry.status === 'dynamic-review'))
        const index = await get('inspect')
        assert.equal(index.keys['assets/star.png'], index.keys['icons/copy'])
        assert.equal(index.keys.reward, index.keys['icons/remote'])
        const first = await prepare(project, {})
        built = await prepare(project, {})
        assert.deepEqual(first.manifest, built.manifest)
        const sheet = (await get('atlas'))[0]
        const { w, rgba } = decode(built.files.get(sheet.file))
        for (const name of sheet.sources) {
            const [x, y, width, height] = index.objects[index.keys[name]].rect
            const original = decode(fs.readFileSync(file(name)))
            assert.deepEqual([original.w, original.h], [width, height])
            for (let row = 0; row < height; row++) {
                const p = ((row + y) * w + x) * 4
                assert(rgba.subarray(p, p + width * 4).equals(original.rgba.subarray(
                    row * width * 4, (row + 1) * width * 4)))
                assert.equal(rgba.readUInt32BE(p), rgba.readUInt32BE(p - 4))
            }
        }
        console.log('PASS M4 · 两次重建、依赖分析、别名去重、合图逐行比对与边缘挤出')
        browser = await tool('playwright').chromium.launch({ headless: true })
        const page = await browser.newPage()
        await page.goto(host.url + '?renderer=canvas')
        await page.waitForFunction(() => document.querySelector('#status').hidden)
        const result = await page.evaluate(async () => {
            const pool = window.pool = new Pool(cocosAssets)
            const c = new AbortController()
            const aborting = pool.acquire('icons/remote', c.signal).then(() => false, e => e.name === 'AbortError')
            const work = Promise.all(['reward', 'assets/remote.png', 'icons/copy', 'icons/star', 'icons/sun']
                .map(k => pool.acquire(k)))
            c.abort()
            const [a, b, star, copy, sun] = await work
            const shared = a.frame === b.frame && star.frame === copy.frame &&
                sun.frame !== copy.frame && sun.frame.getTexture() === star.frame.getTexture()
            const active = pool.snapshot()
            const tex = sun.frame.getTexture()
            a.release(); a.release(); copy.release(); star.release()
            const alive = cc.isValid(tex, true) && cc.isValid(b.frame, true) && !cc.isValid(copy.frame, true)
            b.release(); sun.release()
            return { cancelled: await aborting, active, alive, shared, released: !cc.isValid(tex, true),
                final: pool.snapshot() }
        })
        assert.equal(requests.length, 1)
        assert(result.shared && result.cancelled && result.alive && result.released)
        assert.equal(result.active.textures, 2)
        assert.deepEqual(result.final, { textures: 0, frames: [] })
        bad = true
        const failure = await page.evaluate(async () => {
            try { await pool.group(['reward', 'icons/star']) } catch (e) {
                return { error: e.message, pool: pool.snapshot() }
            }
        })
        assert.match(failure.error, /校验失败/)
        assert.deepEqual(failure.pool, result.final)
        bad = false
        await page.evaluate(async () => (await pool.acquire('reward')).release())
        assert.equal(requests.length, 3)
        const report = { pass: true, index: sha(built.files.get('assets.json')), stats: await get('analyze'),
            result, failure, requests }
        fs.writeFileSync(path.join(dir, 'm4.json'), JSON.stringify(report, null, 2))
        console.log('PASS M4 · 远程单次请求、取消、原生帧与纹理释放、损坏拒绝及重试', dir)
    } finally {
        await browser?.close()
        await host.close()
    }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
