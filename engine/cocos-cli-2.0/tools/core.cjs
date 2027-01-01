'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { pkg, check, tool, problem, CliError } = require('./common.cjs')
const { create, engine, projectRoot, withWriteLock } = require('./project.cjs')
const { build, prepare } = require('./build.cjs')
const { develop } = require('./server.cjs')
const { test } = require('./test.cjs')

async function doctor(options) {
    const checks = []
    async function inspect(name, run) {
        try {
            checks.push({ name, ok: true, value: await run() })
            return true
        } catch (err) {
            checks.push({ name, ...problem(err) })
            return false
        }
    }
    const here = options.project || '.'
    const project = options.project || fs.existsSync(path.resolve(here, 'cocos.json'))
    let root
    if (project) await inspect('project', () => (root = projectRoot(here)))
    await inspect('node', () => {
        const [major, minor] = process.versions.node.split('.').map(Number)
        check(major > 22 || (major === 22 && minor >= 16), 'NODE_VERSION', '需要 Node.js 22.16 或更高版本')
        return process.version
    })
    for (const name of Object.keys(pkg.dependencies)) {
        await inspect(name, () => {
            tool(name)
            return pkg.dependencies[name]
        })
    }
    await inspect('chromium', () => {
        const file = tool('playwright').chromium.executablePath()
        check(fs.existsSync(file), 'MISSING_BROWSER', '找不到匹配的 Chromium · ' + file)
        return file
    })
    const validEngine = await inspect('engine', () => {
        const { version, file, sha256 } = engine(options, root)
        return { version, file, sha256 }
    })
    if (root && validEngine) {
        await inspect('compile', async () => (await prepare(root, options, true)).manifest.modules)
        await inspect('test', () => {
            check(fs.statSync(path.join(root, 'tests/play.mjs'), { throwIfNoEntry: false })?.isFile(),
                'MISSING_TEST', '缺少 tests/play.mjs')
            return 'tests/play.mjs'
        })
    }
    const message = checks.map(item => item.ok ? '✓ ' + item.name + '  ' +
        (typeof item.value === 'string' ? item.value : JSON.stringify(item.value)) :
        '× ' + item.name + '  ' + item.message).join('\n')
    if (checks.some(item => !item.ok)) throw new CliError('DOCTOR_FAILED', message, { checks })
    return { checks, message }
}

async function execute(command, options, log = () => {}) {
    if (command === 'box') return require('./box.cjs').box(options,log)
    if (options.scenario !== undefined) check(command === 'test' && options.rounds &&
        /^[a-z][a-z0-9-]{0,47}$/.test(options.scenario), 'USAGE', '--scenario 需要 --rounds 和有效的路线名')
    if (options.soak !== undefined) check(command === 'test' && options.rounds &&
        /^[1-9]\d{0,2}$/.test(options.soak) && Number(options.soak) <= 240,
        'USAGE', '--soak 需要与 --rounds 同用，范围为 1 至 240 分钟')
    if (command === 'test' && options.rounds !== undefined) {
        check(!options.case && /^[1-9]\d{0,2}$/.test(options.rounds), 'USAGE',
            '--rounds 需要 1 至 999 的整数，不能与 --case 同用')
    }
    if (command === 'migrate') return require('./creator2.cjs').migrate(options)
    if (command === 'create') return create(options.target, options)
    if (command === 'doctor') return doctor(options)
    const kit = require('./agent-kit.cjs')
    if (command === 'agent' && options.target === 'context' && options.task === 'migrate' &&
        !options.project && !fs.existsSync('cocos.json')) return kit.builtinContext()
    const root = projectRoot(options.project)
    if (command === 'agent' && options.target === 'install') {
        check(!options.mcp, 'USAGE', '安装资料仅支持 CLI')
        return withWriteLock(root, () => kit.install(root))
    }
    const hooks = require('./workflow.cjs').workflow(root, command, options)
    return hooks.run(() => command === 'agent' ? hooks.agent() : dispatch(root, command, options, log))
}

async function dispatch(root, command, options, log) {
    options.signal?.throwIfAborted()
    if (command === 'module') {
        if (options.target === 'serve') return require('./release.cjs').preview(root, options, log)
        if (options.target === 'create') return withWriteLock(root, () => require('./module.cjs').scaffold(root, options.module))
        return withWriteLock(root, () => require('./release.cjs').release(root, options))
    }
    if (command === 'scene') return require('./scene.cjs').scene(root, options)
    if (command === 'runtime' || (command === 'test' && options.case) || (command === 'replay' && options.input)) {
        const { runBrowser, localInput } = require('./browser.cjs')
        const input = command === 'runtime' ? undefined : localInput(root, options.case || options.input)
        if (command !== 'replay' || input.kind === 'interaction') {
            return withWriteLock(root, () => runBrowser(root, options, input))
        }
    }
    if (command === 'simulate' || command === 'replay') return require('./simulate.cjs').simulate(root, options)
    if (command === 'asset') return require('./assets.cjs').assets(root, options)
    if (command === 'dev') return develop(root, options, log)
    if (command === 'build') return withWriteLock(root, () => build(root, options))
    if (command === 'test') return withWriteLock(root, () => test(root, options))
    throw new CliError('USAGE', '未知命令 ' + command)
}

module.exports = { execute }
