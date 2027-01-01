'use strict'
const path = require('node:path')
const fs = require('node:fs')
const { isDeepStrictEqual } = require('node:util')
const { check, tool, sha, problem, CliError, directory } = require('./common.cjs')
const { serve } = require('./server.cjs')
const { viewport } = require('./project.cjs')
const { prepare } = require('./build.cjs')
const { decode } = require('./png.cjs')
const { localInput } = require('./simulate.cjs')

function locate(snap, query, type) {
    check(query && (query.id || query.path || query.type || query.key != null), 'SELECTOR', '需要 id、path、type 或 key')
    const matches = snap.nodes.filter(n =>
        (query.type ?? type ?? n.type) === n.type &&
        (query.id == null || query.id === n.id) && (query.path == null || query.path === n.path) &&
        (query.key == null || String(n.key) === String(query.key)))
    check(matches.length === 1, 'SELECTOR', '匹配 ' + matches.length + ' 个实例，请指定明确的类型、路径或 key',
        { matches: matches.map(m => ({ uid: m.uid, path: m.path, type: m.type, key: m.key })) })
    return matches[0]
}
const read = page => page.evaluate(() => window.__COCOS_BRIDGE__.snapshot())
async function settle(page, module) {
    await page.waitForFunction(name => {
        const status = document.querySelector('#status')
        if (status?.dataset.error) return true
        if (!status?.hidden) return false
        const snapshot = window.__COCOS_BRIDGE__?.snapshot()
        return snapshot && !snapshot.state.launching &&
            (!name || snapshot.scene !== 'Activity' || snapshot.state.module.status === 'active')
    }, module, { timeout: 45000 })
    const error = await page.evaluate(() => document.querySelector('#status[data-error]')?.textContent)
    check(!error, 'GAME_START', error)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

function expect(snap, expected) {
    for (const [key, value] of Object.entries(expected || {})) {
        const actual = key.split('.').reduce((obj, k) => obj?.[k], snap)
        check(isDeepStrictEqual(actual, value), 'ASSERT', key + ' 预期 ' + JSON.stringify(value) +
            '，实际 ' + JSON.stringify(actual))
    }
}

function difference(before, after, { rect, min }) {
    const a = decode(before), b = decode(after)
    const [x, y, w, h] = rect
    check(rect.length === 4 && rect.every(Number.isInteger) && x >= 0 && y >= 0 && w > 0 && h > 0 &&
        x + w <= a.w && y + h <= a.h && a.w === b.w && a.h === b.h && Number.isInteger(min) && min > 0,
        'CASE', '像素断言区域或阈值无效')
    let count = 0
    for (let row = y; row < y + h; row++) {
        for (let col = x; col < x + w; col++) {
            const i = (row * a.w + col) * 4
            if (Math.max(...[0, 1, 2].map(c => Math.abs(a.rgba[i + c] - b.rgba[i + c]))) > 50) count++
        }
    }
    return count
}

async function cover(page, point) {
    await page.evaluate(({ x, y }) => {
        const shield = document.createElement('div')
        shield.id = 'input-blocker'
        shield.style.cssText = 'position:fixed;z-index:99999;width:130px;height:60px;background:#243044ee;' +
            'left:' + (x - 65) + 'px;top:' + (y - 30) + 'px'
        document.body.append(shield)
    }, point)
}

async function click(page, snap, query, step, blocked = false) {
    const target = step.target = locate(snap, query, 'Button')
    check(target.active && target.interactable && target.screen, 'INACTIVE', '按钮当前不可用')
    const { x, y } = target.screen
    if (blocked) await cover(page, target.screen)
    step.hit = await page.evaluate(({ session, uid, x, y }) => {
        const current = window.__COCOS_BRIDGE__.inspect(session, uid)
        if (!current?.screen || Math.hypot(current.screen.x - x, current.screen.y - y) > 2) return null
        const el = document.elementFromPoint(x, y)
        return { canvas: el === cc.game.canvas, element: el?.id || el?.tagName }
    }, { session: snap.session, uid: target.uid, x, y })
    check(step.hit, 'STALE_INSTANCE', '重载、销毁或位移后实例失效')
    await page.mouse.click(x, y)
    await settle(page, true)
    const after = step.after = await read(page)
    check(snap.session === after.session, 'STALE_INSTANCE', '页面会话已改变')
    step.events = after.events.filter(e => e.seq > (snap.events.at(-1)?.seq || 0))
    if (!step.hit.canvas && !step.events.length) throw new CliError('OCCLUDED', '目标被遮挡 · ' + step.hit.element)
    check(step.hit.canvas && step.events.length === 1 && step.events[0].uid === target.uid, 'INPUT_MISMATCH',
        '点击未命中预期按钮、重复触发或穿透遮挡层')
    return after
}

async function runBrowser(root, options, input) {
    const scenario = input?.scenario || input
    const module = scenario?.module ?? options.module
    const renderer = options.renderer || input?.renderer || 'canvas'
    check(['canvas', 'webgl'].includes(renderer), 'USAGE', 'renderer 仅支持 canvas 或 webgl')
    if (scenario) {
        check(scenario.kind === 'interaction' && scenario.format === 1 && Array.isArray(scenario.steps) &&
            scenario.steps.length && scenario.steps.length <= 100, 'CASE', '交互用例格式错误')
    }
    const built = await prepare(root, { ...options, module }, true)
    const size = viewport(root)
    const dir = fs.mkdtempSync(path.join(directory(path.join(root, '.cocos')), 'run-'))
    const output = path.join(dir, 'report.json')
    const report = { pass: false, kind: 'interaction', scenario, renderer, viewport: size, build: sha(JSON.stringify(built.manifest)),
        steps: [], logs: [], requests: [], errors: [], screenshots: [] }
    const host = await serve(0, name => built.files.get(name))
    let browser, page, control
    const abort = () => { void browser?.close().catch(() => {}) }
    async function open() {
        const p = await browser.newPage({ viewport: size, deviceScaleFactor: 1, serviceWorkers: 'block' })
        p.setDefaultTimeout(20000)
        p.on('console', msg => {
            if (msg.type() === 'error') report.errors.push(msg.text().slice(0, 512))
            if (report.logs.length < 200) report.logs.push([msg.type(), msg.text().slice(0, 512)])
        })
        p.on('pageerror', e => report.errors.push(e.message))
        p.on('response', r => {
            if (!r.url().startsWith(host.url)) return
            report.requests.push([r.status(), new URL(r.url()).pathname])
            if (r.status() >= 400) report.errors.push('HTTP ' + r.status() + ' ' + r.url())
        })
        await p.route('**/*', route => route.request().url().startsWith(host.url) ? route.continue() : route.abort())
        // DOM 加载完成之前就可能拿到首帧。以运行时场景与模块状态判定就绪。
        await p.goto(host.url + '?renderer=' + renderer, { waitUntil: 'commit', timeout: 45000 })
        await settle(p, module)
        check(await p.evaluate(() => cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) === (renderer === 'webgl'),
            'RENDERER', '渲染后端不符')
        return p
    }
    async function shot(label, p = page) {
        const file = path.join(dir, label + '.png')
        const bytes = await p.screenshot({ path: file })
        report.screenshots.push(file)
        return bytes
    }
    try {
        browser = await tool('playwright').chromium.launch({
            args: ['--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
        })
        options.signal?.addEventListener('abort', abort, { once: true })
        options.signal?.throwIfAborted()
        page = await open()
        const start = report.initial = await read(page)
        let result
        if (scenario) {
            control = await open()
            expect(start, scenario.initial)
            const baseline = report.controlBefore = await read(control)
            expect(baseline, scenario.initial)
            for (const [i, action] of scenario.steps.entries()) {
                const step = { before: await read(page) }
                report.steps.push(step)
                const before = await shot(i + '-before')
                const next = await click(page, step.before, action.click, step, action.block)
                const after = await shot(i + '-after')
                expect(next, action.expect)
                if (action.label) check(locate(next, action.label, 'Label').text === action.label.text,
                    'LABEL', '标签内容不符 ' + action.label.id)
                if (action.pixels) {
                    step.changed = difference(before, after, action.pixels)
                    check(step.changed >= action.pixels.min, 'PIXELS', '关键区域画面变化不足')
                }
            }
            const idle = report.idle = await read(control)
            expect(idle, scenario.initial)
            check(!idle.events.length && isDeepStrictEqual(idle.state, baseline.state), 'CONTROL', '无输入对照页发生变化')
            await shot('control', control)
            const blocked = report.blocked = {}
            try {
                await click(control, idle, scenario.steps[0].click, blocked, true)
                throw new CliError('OCCLUSION', '按钮穿透了遮挡层')
            } catch (e) {
                if (e.code !== 'OCCLUDED') throw e
            }
            check(blocked.hit.element === 'input-blocker' && isDeepStrictEqual(blocked.after.state, idle.state),
                'OCCLUSION', '遮挡后状态变化')
            await shot('blocked', control)
            result = { steps: report.steps.length, session: start.session, blocked: true,
                state: report.steps.at(-1).after.state, idle: idle.state }
        } else {
            switch (options.target) {
                case 'tree': result = start.nodes; break
                case 'inspect': result = locate(start, options); break
                case 'logs': result = report.logs; break
                case 'screenshot': await shot('scene'); result = report.screenshots[0]; break
                case 'click': {
                    const item = { before: start }
                    report.steps.push(item)
                    await shot('before')
                    const next = await click(page, start, options, item)
                    await shot('after')
                    result = { events: item.events, state: next.state }
                    break
                }
                case 'profile': {
                    await page.waitForFunction(frame => cc.director.getTotalFrames() >= frame + 15, start.profile.frame)
                    const next = await read(page)
                    result = { ...next.profile, frames: next.profile.frame - start.profile.frame, assets: next.state.assets }
                    break
                }
                default: throw new CliError('USAGE', '未知运行时操作')
            }
        }
        check(!report.errors.length, 'BROWSER_ERROR', report.errors.join('\n'))
        report.pass = true
        report.result = result
        return { result, session: start.session, report: output, screenshots: report.screenshots,
            message: JSON.stringify(result, null, 2) + '\n报告 ' + output }
    } catch (err) {
        if (page) await shot('failed').catch(() => {})
        report.failure = problem(err)
        throw new CliError(options.signal?.aborted ? 'CANCELLED' : err.code || 'BROWSER_ERROR',
            err.message, { report: output })
    } finally {
        options.signal?.removeEventListener('abort', abort)
        await browser?.close()
        await host.close()
        fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
    }
}
module.exports = { runBrowser, locate, localInput }
