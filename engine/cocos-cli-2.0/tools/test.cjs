'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { check, CliError, tool, sha, entry, json, pkg, problem } = require('./common.cjs')
const { viewport: projectViewport } = require('./project.cjs')
const { build } = require('./build.cjs')
const { serveBuild } = require('./server.cjs')
const { writeRounds } = require('./round-report.cjs')

async function continuous({ browser, host, viewport, report, dir, options, rounds, web }) {
    const { runRounds } = await import('./rounds.mjs')
    const count = Number(options.rounds)
    const mode = report.mode
    const local = new URL(host.url).origin
    report.viewport = viewport
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' })
    // 工程自己的 page.route 夹具先处理业务数据，未匹配的请求只允许访问当前静态服务。
    await context.route('**/*', route => {
        if (new URL(route.request().url()).origin === local) return route.continue()
        report.errors.push('拦截非本地请求')
        return route.abort()
    })
    await context.routeWebSocket('**/*', socket => {
        report.errors.push('拦截 WebSocket')
        return socket.close()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror', e => report.errors.push(e.name))
    page.on('console', msg => { if (msg.type() === 'error') report.errors.push('console.error') })
    page.on('response', res => { if (res.status() >= 400) report.errors.push('HTTP ' + res.status()) })
    await page.goto(host.url + '?renderer=' + mode, { waitUntil: 'load', timeout: 45000 })
    await web.ready(page, mode, undefined, 120000)
    options.signal?.throwIfAborted()
    const adapter = await rounds({ page, mode, web, count, signal: options.signal, scenario: options.scenario,
        soakMinutes: options.soak === undefined ? undefined : Number(options.soak) })
    if (options.scenario) {
        check(adapter?.scenario === options.scenario, 'INVALID_TEST', '项目未提供指定路线')
        report.scenario = options.scenario
    }
    const run = { page, count, adapter, report, dir, signal: options.signal, save: () => writeRounds(dir, report) }
    if (options.soak) check(typeof adapter.soak === 'function', 'INVALID_TEST', '项目未提供 soak 适配器')
    // 写出前置轮次时保留未通过状态，长测最终校验后才允许交付。
    await runRounds(options.soak ? { ...run, save: () => writeRounds(dir, { ...report, pass: false }) } : run)
    if (options.soak) {
        report.pass = false
        const { runSoak } = await import('./soak.mjs')
        await runSoak({ ...run, minutes: Number(options.soak) })
    }
    return { completed: report.completed, mode, summary: report.summary, soak: report.soak?.summary, markdown: path.join(dir, 'report.md'),
        message: '连续测试通过 ' + report.completed + '/' + count + ' · ' + path.join(dir, 'report.md') }
}

async function test(root, options) {
    const multiple = options.rounds !== undefined
    const script = multiple ? 'rounds' : 'play'
    const suite = path.join(root, 'tests', script + '.mjs')
    check(entry(path.dirname(suite))?.isDirectory() && entry(suite)?.isFile(),
        'MISSING_TEST', '缺少项目测试 tests/' + script + '.mjs')
    const built = await build(root, options)
    const dir = fs.mkdtempSync(path.join(root, '.cocos', multiple ? 'rounds-' : 'test-'))
    const output = path.join(dir, 'report.json')
    const report = { pass: false, build: built.sha256, playwright: pkg.dependencies.playwright }
    if (multiple) Object.assign(report, { mode: options.renderer || 'webgl', source: 'local',
        requested: Number(options.rounds), completed: 0, rounds: [], errors: [] })
    let host, browser
    try {
        const manifest = json(path.join(built.output, 'manifest.json'))
        for (const [name, info] of Object.entries(manifest.files)) {
            check(sha(fs.readFileSync(path.join(built.output, name))) === info.sha256,
                'STALE_BUILD', '打包后文件被修改 ' + name)
        }
        // test 和 agent verify 仅在本机 CLI 中执行受信任项目的测试文件。
        const { play, rounds, preloadView, serialPages, viewport = projectViewport(root) } =
            await import(pathToFileURL(suite).href + '?sha=' + sha(fs.readFileSync(suite)))
        check(typeof (multiple ? rounds : play) === 'function', 'INVALID_TEST',
            'tests/' + script + '.mjs 需要导出 ' + script + ' 函数')
        const web = await import('./web-test.mjs')
        const { chromium } = tool('playwright')
        host = await serveBuild(built.output, manifest)
        const warm = !multiple && typeof preloadView === 'string' && !!preloadView
        // 首屏资源密集的工程使用单一回环来源，禁止浏览器访问其他主机和端口。
        // 就绪后恢复原有的路由拦截，测试回包与离线单文件继续走相同断言。
        const isolation = warm ? [
            '--disable-accelerated-2d-canvas', '--disable-gpu-compositing', '--disable-gpu-rasterization',
            '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
            '--proxy-server=http://127.0.0.1:1',
            '--proxy-bypass-list=<-loopback>;' + new URL(host.url).host
        ] : []
        browser = await chromium.launch({ headless: true, args: [
            '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...isolation
        ] })
        report.chromium = browser.version()
        if (multiple) {
            const result = await continuous({ browser, host, viewport, report, dir, options, rounds, web })
            return { output: built.output, sha256: built.sha256, report: output, ...result }
        }
        report.runs = []
        const cases = [
            ['canvas', host.url + '?renderer=canvas'],
            ['webgl', host.url + '?renderer=webgl'],
            ['offline', pathToFileURL(built.standalone).href]
        ]
        for (const [mode, url] of cases) {
            const offline = mode === 'offline'
            if (offline) {
                await host.close()
                host = null
            }
            const run = { mode, requests: [], errors: [], screenshots: [] }
            report.runs.push(run)
            async function open(label) {
                const page = await browser.newPage({
                    viewport, deviceScaleFactor: 1, offline, serviceWorkers: 'block'
                })
                page.setDefaultTimeout(warm ? 60000 : 20000)
                page.on('pageerror', e => run.errors.push(e.message))
                page.on('console', msg => { if (msg.type() === 'error') run.errors.push(msg.text().slice(0, 512)) })
                page.on('response', res => { if (res.status() >= 400) run.errors.push(res.status() + ' ' + new URL(res.url()).pathname) })
                await page.routeWebSocket('**/*', socket => {
                    run.errors.push('拦截 WebSocket')
                    return socket.close()
                })
                const preloading = warm && !offline
                if (preloading) {
                    const loaded=new Set()
                    const record = req => {
                        const address = new URL(req.url())
                        if (address.protocol==='data:' || address.protocol==='blob:') return
                        if (address.origin !== new URL(url).origin) run.errors.push('首屏非本地请求')
                        else {
                            const name=decodeURIComponent(address.pathname.slice(1))||'index.html'
                            if(Object.hasOwn(manifest.files,name))loaded.add(name)
                            run.requests.push([label,address.pathname])
                        }
                    }
                    page.on('request',record)
                    try {
                        await page.goto(url,{waitUntil:'load',timeout:45000})
                        // 仅当清单中有新的文件被请求时续等。对同一文件反复重试不能延长时限。
                        for (;;) {
                            const count=loaded.size
                            try {
                                await web.ready(page,mode,preloadView,120000)
                                break
                            } catch (error) {
                                if(error.cause?.name!=='TimeoutError'||run.errors.length||loaded.size===count) throw error
                            }
                        }
                    } finally { page.off('request',record) }
                }
                await page.route('**/*', route => {
                    const req = route.request().url()
                    if (offline ? req !== url : new URL(req).origin !== new URL(url).origin) {
                        run.errors.push('非本地请求 ' + new URL(req).origin)
                        return route.abort()
                    }
                    run.requests.push([label, offline ? 'standalone.html' : new URL(req).pathname])
                    return route.continue()
                })
                if (!preloading) await page.goto(url, { waitUntil: 'load', timeout: 45000 })
                return page
            }
            const page = await open('active')
            let control
            const openControl = async () => control ??= await open('control')
            if (!serialPages) await openControl()
            const capture = async (name, target = page) => {
                check(/^[a-z0-9-]+$/.test(name), 'TEST_SCREENSHOT', '非法截图名')
                const file = mode + '-' + name + '.png'
                const data = await target.screenshot({ path: path.join(dir, file) })
                run.screenshots.push(file)
                return data
            }
            try {
                run.observations = await play({ mode, page, control, openControl, capture, web })
                check(!!control,'TEST_CONTROL','缺少对照页验收')
                check(!run.errors.length, 'BROWSER_ERROR', run.errors.join('\n'))
                if (offline) check(run.requests.length === 2, 'OFFLINE', '离线模式只允许两次主页请求')
                run.pass = true
            } catch (err) {
                const failedPage = page.isClosed() && control ? control : page
                const safe = await failedPage.evaluate(() =>
                    !window.cc?.find?.('Canvas/UIRoot/RootCanvas/MiddlePanel/UILogin')?.activeInHierarchy).catch(()=>false)
                if (safe) await capture('failed',failedPage).catch(() => {})
                throw err
            } finally {
                await Promise.all([page.close(), control?.close()])
            }
        }
        report.pass = true
        return { ...built, report: output, cases: report.runs.map(r => r.mode),
            message: 'Canvas、WebGL、离线单文件测试通过 · ' + output }
    } catch (err) {
        report.pass = false
        report.failure = multiple ? report.failure || { code: err.code || 'TEST_FAILED' } : problem(err)
        const details = { report: output }
        if (multiple) Object.assign(details, {
            completed: report.completed, markdown: path.join(dir, 'report.md'), failure: report.failure
        })
        throw new CliError('TEST_FAILED', err.message, details)
    } finally {
        await browser?.close()
        await host?.close()
        if (multiple) writeRounds(dir, report)
        else fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
    }
}
module.exports = { test }
