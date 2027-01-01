'use strict'
// 从命令行黑盒验收。每轮写入独立目录，保留失败现场。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const { createInterface } = require('node:readline')
const { setTimeout: delay } = require('node:timers/promises')
const { home, pkg, tool, sha, json, directory } = require('../tools/common.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'verify-'))
const project = path.join(dir, '灯塔 TS')
const cli = path.join(home, 'tools', 'cli.cjs')
const web = path.join(project, 'dist', 'web')
const report = { pass: false, tests: [], commands: [] }
const args = ['--project', project]
const read = file => fs.readFileSync(path.join(project, file), 'utf8')
const write = (file, text) => fs.writeFileSync(path.join(project, file), text)

function run(input, expected, cwd = dir, script = cli) {
    const r = spawnSync(process.execPath, [script, ...input, '--json'], {
        cwd, encoding: 'utf8', timeout: input[0] === 'test' ? 240000 : 60000, windowsHide: true
    })
    if (r.error) throw r.error
    const data = JSON.parse(r.stdout)
    report.commands.push({ args: input, status: r.status, code: data.code, sha256: data.sha256 })
    assert.equal(r.status, expected ? expected === 'USAGE' ? 2 : 1 : 0, r.stdout + r.stderr)
    assert.equal(data.ok, !expected)
    assert.equal(data.code, expected ?? undefined)
    return data
}

function pass(test) {
    report.tests.push(test)
    console.log('PASS', test)
}

async function preview() {
    const proc = spawn(process.execPath, [cli, 'dev', ...args, '--port', '0', '--json'], {
        cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
    })
    const events = report.preview = []
    const closed = new Promise(resolve => proc.once('exit', resolve))
    proc.stderr.on('data', data => process.stderr.write(data))
    const lines = createInterface({ input: proc.stdout })
    lines.on('line', line => events.push(JSON.parse(line)))
    async function next(kind, from = 0) {
        for (let elapsed = 0; elapsed < 400; elapsed++) {
            const item = events.slice(from).find(e => e.event === kind)
            if (item) return item
            if (proc.exitCode !== null) break
            await delay(50)
        }
        throw new Error('没有收到 ' + kind + ' · ' + JSON.stringify(events))
    }
    let browser, url
    const config = read('game.config.ts')
    const wallet = read('src/wallet.ts')
    try {
        url = (await next('ready')).url
        assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/)
        for (const f of ['cocos.json', 'src/main.ts', 'tests/play.mjs', '.cocos/engine.json', 'standalone.html', '%2e%2e%2fpackage.json']) {
            const result = await fetch(url + f)
            assert.equal(result.status, 404, f)
        }
        const js = await (await fetch(url + 'game.js')).text()
        const map = JSON.parse(Buffer.from(js.split('base64,').at(-1), 'base64'))
        assert(map.sources.includes('src/wallet.ts') && map.sources.includes('game.config.ts'))
        assert.equal(map.sourcesContent[map.sources.indexOf('src/wallet.ts')].trim(), wallet.trim())
        pass('dev 只提供构建白名单，Source Map 可定位 TS 源码')
        browser = await tool('playwright').chromium.launch({ headless: true })
        const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
        const errors = []
        page.on('pageerror', e => errors.push(e.message))
        await page.goto(url + '?renderer=canvas')
        const ready = title => page.waitForFunction(t => document.title === t &&
            document.querySelector('#status')?.hidden && window.cc?.director?.getScene()?.name === 'Harbor', title)
        await ready('星潮灯塔')
        const balance = () => page.evaluate(() => cc.find('Canvas/Wallet/Balance').getComponent(cc.Label).string)
        assert.equal(await balance(), '100')
        let pos = events.length
        write('game.config.ts', config.replace('星潮灯塔', '预览复验').replace('reward: 10', 'reward: 25'))
        await next('rebuilt', pos)
        await ready('预览复验')
        await page.mouse.click(380, 548)
        assert.equal(await balance(), '125')
        pass('修改奖励和标题后页面自动加载新编译结果，点击得到 125')
        pos = events.length
        write('src/wallet.ts', wallet + "\nconst broken: number = 'bad'\n")
        const bad = await next('diagnostics', pos)
        assert.equal(bad.diagnostics[0].code, 'TS2322')
        assert.equal(bad.diagnostics[0].file, 'src/wallet.ts')
        await page.waitForFunction(() => document.querySelector('#build-error')?.textContent.includes('TS2322'))
        assert.equal(await balance(), '125')
        await page.screenshot({ path: path.join(dir, 'dev-error.png') })
        pos = events.length
        write('src/wallet.ts', wallet)
        await next('rebuilt', pos)
        await page.waitForFunction(() => document.querySelector('#status')?.hidden &&
            !document.querySelector('#build-error') && cc.find('Canvas/Wallet/Balance').getComponent(cc.Label).string === '100')
        assert.deepEqual(errors, [])
        pass('开发态保留上次成功画面，修复类型错误后自动恢复')
    } finally {
        await browser?.close()
        if (proc.exitCode === null) proc.kill('SIGTERM')
        await closed
        lines.close()
        write('game.config.ts', config)
        write('src/wallet.ts', wallet)
    }
    await assert.rejects(fetch(url))
    pass('开发进程终止后端口释放')
}

async function main() {
    console.log('Evidence', dir)
    assert.equal(run(['--version']).message, pkg.version)
    run(['build', 'native'], 'USAGE')
    run(['dev', '--port', '65536'], 'USAGE')
    run(['test'], 'PROJECT_NOT_FOUND')
    run(['create', project, '--engine', 'missing.js'], 'MISSING_ENGINE')
    assert(!fs.existsSync(project))
    run(['create', project, '--template', '../portrait'], 'USAGE')
    run(['doctor', '--template', 'portrait'], 'USAGE')
    assert(!fs.existsSync(project))
    assert.equal(run(['create', project]).template, 'star-tide')
    assert(!fs.existsSync(path.join(project, 'src/runtime/web')))
    run(['create', project], 'PROJECT_EXISTS')
    assert(!fs.existsSync(path.join(project, 'cocos2d-js.js')))
    assert(!fs.existsSync(path.join(project, 'dist')))
    pass('命令校验、中文空格路径、创建和拒绝覆盖已有目录')
    const doctor = run(['doctor'], null, project)
    assert(doctor.checks.find(c => c.name === 'compile').value.includes('src/main.ts'))
    const altered = path.join(dir, 'other.js')
    fs.writeFileSync(altered, '/* engineVersion = "2.4.15" */')
    const mismatch = run(['doctor', ...args, '--engine', altered], 'DOCTOR_FAILED')
    assert(mismatch.checks.find(c => c.code === 'ENGINE_MISMATCH'))
    pass('doctor 校验工具链、引擎摘要、工程配置和编译')
    const first = run(['build', 'web', ...args])
    const second = run(['build', 'web'], null, project)
    assert.equal(first.sha256, second.sha256)
    assert.equal(first.sha256, sha(fs.readFileSync(path.join(web, 'manifest.json'))))
    const meta = json(path.join(web, 'manifest.json'))
    assert.equal(meta.engine.sha256, json(path.join(project, 'cocos.json')).engine.sha256)
    const index = json(path.join(web, 'assets.json'))
    assert.equal(Object.keys(index.objects).length, 8)
    assert.equal(Object.keys(meta.files).filter(name => name.startsWith('assets/')).length, 5)
    for (const item of Object.values(index.objects)) assert.equal(meta.files[item.file].sha256, item.sha256)
    for (const name of ['index.html', 'game.js', 'standalone.html']) {
        assert(!/__dev\/events|sourceMappingURL=data:application\/json/.test(read('dist/web/' + name)))
    }
    assert(!/<script src=/.test(read('dist/web/standalone.html')))
    pass('重复 Web 构建摘要一致，产物不含开发连接或内联源码映射')
    const isolated = path.join(dir, 'cli')
    fs.mkdirSync(isolated)
    for (const item of [...pkg.files, 'package.json', 'package-lock.json']) {
        fs.cpSync(path.join(home, item), path.join(isolated, item), { recursive: true })
    }
    const used = path.join(home, '.local', 'toolchain.json')
    const tools = fs.existsSync(used) ? json(used) : Object.fromEntries(
        Object.keys(pkg.dependencies).map(name => [name, path.dirname(require.resolve(name + '/package.json'))]))
    fs.mkdirSync(path.join(isolated, '.local'))
    fs.writeFileSync(path.join(isolated, '.local/toolchain.json'), JSON.stringify(tools))
    assert(!fs.existsSync(path.join(isolated, 'm0/dist')))
    const alt = path.join(dir, 'external')
    const otherCli = path.join(isolated, 'tools/cli.cjs')
    run(['create', alt, '--engine', path.join(web, 'cocos2d-js.js')], undefined, dir, otherCli)
    const fromOutside = run(['build', 'web'], undefined, alt, otherCli)
    assert.equal(fromOutside.sha256, first.sha256)
    pass('仅复制 CLI 声明的文件清单，显式指定外部引擎仍可重建同一产物')
    const portrait = path.join(dir, '竖屏游戏')
    assert(!fs.existsSync(path.join(isolated, 'examples')))
    const starter = run(['create', portrait, '--template', 'portrait', '--engine', path.join(web, 'cocos2d-js.js')],
        undefined, dir, otherCli)
    assert.equal(starter.entry, 'src/main.tsx')
    assert.equal(starter.template, 'portrait')
    run(['doctor'], undefined, portrait, otherCli)
    const landscape = path.join(dir, '横屏游戏')
    const wide = run(['create', landscape, '--template', 'landscape', '--engine', path.join(web, 'cocos2d-js.js')],
        undefined, dir, otherCli)
    assert.equal(wide.template, 'landscape')
    assert.equal(wide.entry, 'src/main.tsx')
    run(['doctor'], undefined, landscape, otherCli)
    pass('隔离 CLI 可以独立创建和编译横竖屏模板，无需原游戏示例')
    const source = read('src/wallet.ts')
    write('src/wallet.ts', source + '\nconst bad: number = "bad"\n')
    const error = run(['build', 'web', ...args], 'TYPESCRIPT').diagnostics[0]
    assert(error.code === 'TS2322' && error.file === 'src/wallet.ts' && error.line && error.column)
    write('src/wallet.ts', source + '\nconst bad = \n')
    assert(run(['build', 'web', ...args], 'TYPESCRIPT').diagnostics[0].code.startsWith('TS1'))
    write('src/wallet.ts', source)
    const assets = read('assets.config.ts')
    write('assets.config.ts', assets.replace('./assets/boat.png', './assets/missing.png'))
    const missing = run(['build', 'web', ...args], 'BUNDLE')
    assert.match(missing.message, /assets\.config\.ts.*missing\.png/)
    write('assets.config.ts', assets)
    assert.equal(sha(fs.readFileSync(path.join(web, 'manifest.json'))), first.sha256)
    assert.equal(sha(fs.readFileSync(first.standalone)), meta.files['standalone.html'].sha256)
    pass('类型、语法错误和缺图均返回诊断及非零退出码，失败保留可运行产物')
    write('.cocos/write.lock', String(process.pid))
    run(['build', 'web', ...args], 'PROJECT_BUSY')
    fs.unlinkSync(path.join(project, '.cocos/write.lock'))
    write('dist/web/user.txt', 'preserve')
    run(['build', 'web', ...args], 'OUTPUT_CONFLICT')
    assert.equal(read('dist/web/user.txt'), 'preserve')
    fs.unlinkSync(path.join(web, 'user.txt'))
    pass('拒绝并发写入与覆盖用户文件')
    await preview()
    assert.equal(sha(fs.readFileSync(first.standalone)), meta.files['standalone.html'].sha256)
    const spec = read('tests/play.mjs')
    write('tests/play.mjs', "export function play() { throw new Error('expected-test-failure') }")
    const failed = run(['test', ...args], 'TEST_FAILED')
    assert.equal(json(failed.report).pass, false)
    assert.match(failed.message, /expected-test-failure/)
    write('tests/play.mjs', spec)
    pass('真实执行工程自带测试，断言失败有失败报告和退出码')
    const result = run(['test', ...args])
    report.browser = result.report
    const evidence = json(result.report)
    assert(evidence.pass && evidence.build === first.sha256)
    assert.deepEqual(evidence.runs.map(r => r.mode), ['canvas', 'webgl', 'offline'])
    for (const r of evidence.runs) {
        assert(r.pass && !r.errors.length && r.observations.after === 110 && r.observations.idle === 100)
        assert.equal(r.observations.final, 120)
        assert(r.screenshots.every(name => fs.statSync(path.join(path.dirname(result.report), name)).size > 1000))
    }
    pass('重建后在 Chromium 中通过 Canvas、WebGL、断网单文件交互')
    report.pass = true
}

main().catch(err => {
    console.error(err)
    report.error = err.stack
    process.exitCode = 1
}).finally(() => fs.writeFileSync(path.join(dir, 'm1.json'), JSON.stringify(report, null, 2) + '\n'))
