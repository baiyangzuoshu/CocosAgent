'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const serve = require('./serve.cjs')
const { work, sha } = require('./prepare.cjs')
const dist = path.join(__dirname, 'dist')
const evidence = path.join(__dirname, 'evidence')
const report = { started: new Date().toISOString(), runs: [], rejected: [], pass: false }
const file = pathToFileURL(path.join(dist, 'standalone.html')).href

// 监听浏览器实际提交，尤其避免把后端枚举、空的首帧或加载面板当成绘制成功。
function observeGraphics() {
    const stats = window.paintStats = { drawImage: 0, drawGL: 0, linked: 0, linkErrors: [] }
    function watch(proto, key, fn) {
        const original = proto[key]
        proto[key] = function (...args) {
            const value = original.apply(this, args)
            if (this.canvas.id === 'harbor') fn(this, args[0])
            return value
        }
    }
    watch(CanvasRenderingContext2D.prototype, 'drawImage', () => stats.drawImage++)
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
        for (const key of ['drawElements', 'drawArrays']) watch(proto, key, () => stats.drawGL++)
        watch(proto, 'linkProgram', (gl, program) => {
            if (gl.getProgramParameter(program, gl.LINK_STATUS)) stats.linked++
            else stats.linkErrors.push(gl.getProgramInfoLog(program))
        })
    }
}

async function openPage(browser, url, { missing, noGL, expectError } = {}) {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1 })
    if (url.startsWith('file:')) await page.context().setOffline(true)
    page.setDefaultTimeout(10000)
    const errors = [], requests = [], external = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 240)) })
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
    await page.route('**/*', route => {
        const u = new URL(route.request().url())
        const local = url.startsWith('file:') ? u.href.split('?')[0] === file : u.origin === new URL(url).origin
        if (!local) { external.push(u.href); return route.abort() }
        requests.push(u.protocol === 'file:' ? 'standalone.html' : u.pathname)
        if (missing && u.pathname.endsWith(missing)) return route.abort()
        return route.continue()
    })
    await page.addInitScript(observeGraphics)
    if (noGL) await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (name, ...args) {
            return /webgl|webkit-3d/.test(name) ? null : get.call(this, name, ...args)
        }
    })
    await page.goto(url)
    await page.waitForFunction(() => {
        const s = document.querySelector('#status')
        return s.hidden || s.dataset.error
    })
    const failure = await page.locator('#status').evaluate(el => el.hidden ? '' : el.textContent)
    assert.deepEqual(external, [])
    if (expectError) {
        assert(failure.includes('启动失败') && failure.includes(expectError), '故障提示不符 ' + failure)
        assert(errors.length, '需要错误证据')
        report.rejected.push({ input: missing || 'webgl-context', failure, errors })
        await page.close()
        return
    }
    assert.equal(failure, '')
    assert.deepEqual(errors, [])
    if (url.startsWith('file:')) assert.deepEqual(requests, ['standalone.html'])
    else {
        assert(requests.includes('/cocos2d-js.js'))
        assert.equal(requests.filter(p => p.endsWith('.png')).length, 8)
    }
    return { page, errors, external, requests }
}

async function scene(page, name) {
    await page.waitForFunction(target => cc.director.getScene()?.name === target, name)
    const frames = await page.evaluate(() => cc.director.getTotalFrames())
    await page.waitForFunction(f => cc.director.getTotalFrames() > f + 1, frames)
}

async function balance(page) {
    return page.evaluate(() => Number((cc.find('Canvas/Wallet/Balance') ||
        cc.find('Canvas/Page/Balance')).getComponent(cc.Label).string))
}

// 只从引擎读取节点位置。后续输入一律走浏览器。
async function point(page, id) {
    const position = await page.evaluate(id => {
        const n = cc.find('Canvas/' + id)
        if (!n?.activeInHierarchy) throw new Error('找不到节点 ' + id)
        const world = n.convertToWorldSpaceAR(cc.v2(0, 0))
        const s = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
        const vp = cc.view.getViewportRect(), rect = cc.game.canvas.getBoundingClientRect()
        const dpr = cc.view.getDevicePixelRatio()
        return [rect.left + (vp.x + s.x * cc.view.getScaleX()) / dpr,
            rect.top + rect.height - (vp.y + s.y * cc.view.getScaleY()) / dpr]
    }, id)
    assert(position.every(Number.isFinite))
    return position
}

async function screenshot(page, name) {
    const bytes = await page.screenshot({ path: path.join(evidence, name + '.png') })
    return bytes.toString('base64')
}

async function imageCheck(page, before, after, book) {
    return page.evaluate(async ([before, after, book]) => {
        async function pixels(src) {
            const img = new Image()
            img.src = 'data:image/png;base64,' + src
            await img.decode()
            const c = document.createElement('canvas')
            c.width = 960
            c.height = 640
            const ctx = c.getContext('2d')
            ctx.drawImage(img, 0, 0)
            return ctx.getImageData(0, 0, 960, 640).data
        }
        const a = await pixels(before), b = await pixels(after), c = await pixels(book)
        let changes = 0, light = 0
        for (let y = 34; y < 80; y++) for (let x = 838; x < 904; x++) {
            const i = (y * 960 + x) * 4
            if (a[i] > 190 && a[i + 1] > 150) light++
            if (Math.abs(a[i] - b[i]) > 65) changes++
        }
        const rgb = (data, x, y) => Array.from(data.slice((960*y+x)*4, (960*y+x)*4+3))
        return { changes, light, moon: rgb(a,320,220), sky: rgb(a,12,10),
            button: rgb(a,281,548), paper: rgb(c,330,315) }
    }, [before, after, book])
}

async function inspect(page, mode) {
    const info = await page.evaluate(() => {
        const gl = cc.game.renderType === cc.game.RENDER_TYPE_WEBGL ? cc.game._renderContext : null
        const hn = cc.find('Canvas/Horizon').getComponent(cc.Sprite)
        const ext = gl?.getExtension('WEBGL_debug_renderer_info')
        return { version: cc.ENGINE_VERSION, build: window.CC_BUILD, editor: window.CC_EDITOR,
            preview: window.CC_PREVIEW, debug: window.CC_DEBUG,
            renderer: gl ? 'webgl' : 'canvas', drawCalls: cc.renderer.drawCalls,
            gpu: gl && gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
            material: gl && hn.getMaterial(0).effectAsset.name, hasCamera: !!cc.Camera.main,
            glError: gl?.getError(), frameLoaded: hn.spriteFrame.textureLoaded(), ...window.paintStats }
    })
    assert.equal(info.version, '2.4.15')
    assert.equal(info.build, true)
    assert.equal(info.editor, false)
    assert.equal(info.preview, false)
    assert.equal(info.debug, true)
    assert.equal(info.renderer, mode)
    assert(info.frameLoaded)
    assert.deepEqual(info.linkErrors, [])
    if (mode === 'webgl') {
        assert(info.drawGL > 0 && info.drawCalls > 0 && info.linked > 0 && info.hasCamera)
        assert.equal(info.glError, 0)
        assert.equal(info.material, 'StarTide')
    } else assert(info.drawImage > 0 && info.drawGL === 0)
    return info
}

async function exercise(browser, url, mode, { auto = false, noGL = false } = {}) {
    const prefix = (url === file ? 'offline-' : '') + (auto ? (noGL ? 'fallback' : 'auto') : mode)
    const src = auto ? url : url + '?renderer=' + mode
    const active = await openPage(browser, src, { noGL })
    const control = await openPage(browser, src, { noGL })
    const { page } = active
    await scene(page, 'Harbor')
    await scene(control.page, 'Harbor')
    const run = { prefix, graphics: await inspect(page, mode), requests: active.requests }
    report.runs.push(run)
    run.before = await balance(page)
    assert.equal(run.before, 100)
    assert.equal(await balance(control.page), 100)
    const initial = await screenshot(page, prefix + '-start')
    const hit = run.input = await point(page, 'Collect')
    await page.evaluate(() => {
        const root = cc.find('Canvas')
        window.observed = { root, clicks: 0, path: [], iconMax: 1,
            frame: root.getChildByName('Horizon').getComponent(cc.Sprite).spriteFrame }
        observed.refs = [observed.frame.refCount, observed.frame.getTexture().refCount]
        root.getChildByName('Collect').on('click', () => observed.clicks++)
        const sample = () => {
            const spark = root.getChildByName('FlyingStar')
            if (spark) observed.path.push([spark.x, spark.y, spark.scale])
            observed.iconMax = Math.max(observed.iconMax, root.getChildByName('Wallet').getChildByName('Star').scale)
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW, sample)
        observed.stop = () => cc.director.off(cc.Director.EVENT_AFTER_DRAW, sample)
    })
    // 输入负例：禁用时点击、按下后移出再松开。
    await page.evaluate(() => { cc.find('Canvas/Collect').getComponent(cc.Button).interactable = false })
    await page.mouse.click(...hit)
    run.disabled = await balance(page)
    assert.equal(run.disabled, 100)
    await page.evaluate(() => { cc.find('Canvas/Collect').getComponent(cc.Button).interactable = true })
    await page.mouse.move(...hit)
    await page.mouse.down()
    await page.mouse.move(50, 400, { steps: 4 })
    await page.mouse.up()
    run.cancelled = await balance(page)
    assert.equal(run.cancelled, 100)
    assert.equal(await page.evaluate(() => observed.clicks), 0)
    await page.evaluate(() => {
        cc.find('Canvas/Collect').once(cc.Node.EventType.TOUCH_START, event => {
            const p = event.getLocation()
            observed.touch = { target: event.target.name, x: p.x, y: p.y }
        })
    })
    await page.mouse.click(...hit)
    await page.waitForFunction(() => observed.path.length >= 2)
    await screenshot(page, prefix + '-flight')
    await page.waitForFunction(() => !cc.find('Canvas/FlyingStar') && observed.iconMax > 1.2 &&
        Math.abs(cc.find('Canvas/Wallet/Star').scale - 1) < 0.01)
    run.after = await balance(page)
    run.idle = await balance(control.page)
    assert.equal(run.after, 110)
    assert.equal(run.idle, 100)
    run.touch = await page.evaluate(() => { observed.stop(); return observed.touch })
    assert.deepEqual(run.touch, { target: 'Collect', x: 380, y: 92 })
    run.animation = await page.evaluate(() => ({
        frames: observed.path.length, first: observed.path[0], last: observed.path.at(-1),
        iconMax: observed.iconMax, clicks: observed.clicks
    }))
    assert.equal(run.animation.clicks, 1)
    assert(run.animation.last[0] - run.animation.first[0] > 250)
    const updated = await screenshot(page, prefix + '-claimed')
    await screenshot(control.page, prefix + '-control')
    await control.page.close()
    run.returns = []
    for (let i = 0; i < 3; i++) {
        await page.evaluate(() => { observed.scene = cc.director.getScene() })
        await page.mouse.click(...await point(page, 'Logbook'))
        await scene(page, 'Logbook')
        assert.equal(await balance(page), 110)
        assert(await page.evaluate(() => !cc.isValid(observed.scene)))
        if (!i) {
            const book = await screenshot(page, prefix + '-logbook')
            const px = run.pixels = await imageCheck(page, initial, updated, book)
            assert(px.light > 60 && px.changes > 12, JSON.stringify(px))
            assert(px.moon[0] > 205 && px.moon[1] > 180 && px.sky[0] < 50 && px.sky[2] > 45)
            assert(px.button[0] > 210 && px.button[2] < 145 && px.paper[0] > 200 && px.paper[1] > 180)
        }
        await page.evaluate(() => { observed.scene = cc.director.getScene() })
        await page.mouse.click(...await point(page, 'Page/Return'))
        await scene(page, 'Harbor')
        const back = await page.evaluate(() => {
            const frame = cc.find('Canvas/Horizon').getComponent(cc.Sprite).spriteFrame
            return { oldDestroyed: !cc.isValid(observed.scene) && !cc.isValid(observed.root), sameFrame: observed.frame === frame,
                refsStable: observed.refs.join() === [frame.refCount, frame.getTexture().refCount].join() }
        })
        assert(back.oldDestroyed && back.sameFrame && back.refsStable, JSON.stringify(back))
        run.returns.push(back)
    }
    await page.mouse.click(...await point(page, 'Collect'))
    await page.waitForFunction(() => !cc.find('Canvas/FlyingStar'))
    run.final = await balance(page)
    assert.equal(run.final, 120)
    await inspect(page, mode)
    assert.deepEqual([...active.errors, ...control.errors, ...active.external, ...control.external], [])
    assert.deepEqual(active.requests.slice().sort(), control.requests.slice().sort())
    await page.close()
    console.log('PASS', prefix, run.before, run.after, 'control', run.idle, 'reenter', run.final)
}

async function main() {
    fs.mkdirSync(evidence, { recursive: true })
    let browser, server
    try {
        const build = JSON.parse(fs.readFileSync(path.join(work, 'build.json')))
        report.engine = sha(fs.readFileSync(path.join(dist, 'cocos2d-js.js')))
        assert.equal(report.engine, build.sha256)
        report.standalone = sha(fs.readFileSync(path.join(dist, 'standalone.html')))
        assert.equal(report.standalone, sha(require('./pack.cjs').standalone()), '单文件已过期，请重新打包')
        const game = path.join(__dirname, 'game')
        for (const file of fs.readdirSync(game, { recursive: true })) {
            const source = path.join(game, file)
            if (fs.statSync(source).isFile()) {
                assert.equal(sha(fs.readFileSync(path.join(dist, file))), sha(fs.readFileSync(source)), file)
            }
        }
        const host = await serve()
        server = host.server
        const url = host.url
        browser = await chromium.launch({ headless: true, args: [
            '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'
        ] })
        report.chromium = browser.version()
        report.playwright = require('playwright/package.json').version
        for (const mode of ['canvas', 'webgl']) await exercise(browser, url, mode)
        await openPage(browser, url + '?renderer=canvas', { missing: 'boat.png', expectError: 'assets/boat.png' })
        await openPage(browser, url + '?renderer=webgl', { missing: 'material.js', expectError: 'material.js' })
        await openPage(browser, url + '?renderer=webgl', { noGL: true, expectError: 'WebGL 上下文不可用' })
        await new Promise(resolve => server.close(resolve))
        for (const mode of ['canvas', 'webgl']) await exercise(browser, file, mode)
        await exercise(browser, file, 'webgl', { auto: true })
        await exercise(browser, file, 'canvas', { auto: true, noGL: true })
        report.pass = true
    } catch (error) {
        report.failure = error.stack || error.message
        throw error
    } finally {
        if (server?.listening) server.close()
        if (browser) await browser.close()
        report.finished = new Date().toISOString()
        fs.writeFileSync(path.join(evidence, 'report.json'), JSON.stringify(report, null, 2) + '\n')
    }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
