'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { home, sha, json, entry, directory, walk, CliError, check } = require('./common.cjs')

const version = '2.4.15'
const webTemplates = {
    portrait: { width: 375, height: 667 },
    landscape: { width: 1067, height: 600 }
}
const templates = ['star-tide', ...Object.keys(webTemplates)]
const webCore = new Set(['game-context.ts', 'jsx-runtime.ts', 'jsx-dev-runtime.ts', 'instances.ts', 'bridge.ts'])

// 脚手架与内置运行时共用同一份文件清单，游戏配置不能指定工程外的源码路径。
function runtimeSources(web) {
    const dir = path.join(home, 'packages', 'runtime')
    const files = new Map()
    for (const name of walk(dir)) {
        if (!name.endsWith('.ts') || name.endsWith('.d.ts')) continue
        if (web ? !webCore.has(name) && !name.startsWith('web/') : name.startsWith('web/')) continue
        files.set('src/runtime/' + name, path.join(dir, name))
    }
    return files
}

function viewport(root) {
    const size = json(path.join(root, 'cocos.json')).viewport ?? { width: 960, height: 640 }
    check([size.width, size.height].every(n => Number.isInteger(n) && n >= 1 && n <= 4096),
        'VIEWPORT', 'cocos.json 的 viewport 宽高应为 1 到 4096 的整数')
    return { width: size.width, height: size.height }
}

const artwork = path.join(home, 'm0', 'game', 'assets')

function engine(options, project) {
    const local = project && path.join(project, '.cocos', 'engine.json')
    const specified = options.engine || process.env.COCOS_ENGINE_JS
    const saved = !specified && local && entry(local) && json(local).file
    const file = path.resolve(specified || saved || path.join(home, 'm0', 'dist', 'cocos2d-js.js'))
    check(fs.statSync(file, { throwIfNoEntry: false })?.isFile(), 'MISSING_ENGINE',
        '找不到本地 2.4.15 Web 引擎。用 --engine 指定已构建的 cocos2d-js.js', { file })
    const bytes = fs.readFileSync(file)
    const digest = sha(bytes)
    if (project) {
        const config = json(path.join(project, 'cocos.json'))
        check(config.format === 1 && config.engine?.version === version, 'PROJECT_VERSION',
            '需要格式 1、引擎版本 2.4.15 的 cocos.json')
        check(config.engine.sha256 === digest, 'ENGINE_MISMATCH',
            '引擎与 cocos.json 记录的版本摘要不一致，请核对 --engine 的目标', { file, actual: digest })
    }
    check(/\bengineVersion\s*=\s*["']2\.4\.15["']/.test(bytes.toString('utf8')),
        'ENGINE_VERSION', '需要带版本标识的 2.4.15 开发版 Web 引擎', { file })
    return { bytes, file, version, sha256: digest }
}

function create(target, options) {
    const name = options.template ?? 'star-tide'
    check(templates.includes(name), 'USAGE', '模板不存在 ' + name)
    const viewport = webTemplates[name]
    // 横竖屏共享玩法、资源和测试。横屏只替换布局相关文件，创建后项目独立。
    const inputs = new Map()
    for (const layer of name === 'landscape' ? ['portrait', name] : [name]) {
        const template = path.join(home, 'templates', layer)
        for (const file of walk(template)) inputs.set(file, path.join(template, file))
    }
    const root = path.resolve(target)
    check(!entry(root), 'PROJECT_EXISTS', '目标已存在，未写入 ' + root)
    const runtime = engine(options)
    fs.mkdirSync(path.dirname(root), { recursive: true })
    // mkdir 的排它创建保证同名工程不会互相覆盖。
    fs.mkdirSync(root)
    const write = (name, data) => {
        const full = path.join(root, name)
        fs.mkdirSync(path.dirname(full), { recursive: true })
        fs.writeFileSync(full, data, { flag: 'wx' })
    }
    const kit = require('./agent-kit.cjs')
    const docs = kit.pack({}, json(inputs.get(kit.workflow)))
    for (const [file, source] of inputs) {
        if (file === kit.workflow) continue
        const bytes = fs.readFileSync(source)
        write(file, file === 'AGENTS.md' ? bytes.toString('utf8').trimEnd() +
            '\n\n用 `cocos agent list` 查看其他任务。按需运行 `cocos agent context --task web`，开发连续测试时改用 rounds。接入游戏盒子时用 `agent context --task gamebox`。\n' : bytes)
    }
    for (const [file, bytes] of docs) if (file === kit.workflow || !inputs.has(file)) write(file, bytes)
    write('src/engine.d.ts', fs.readFileSync(path.join(home, 'packages', 'runtime', 'engine.d.ts')))
    for (const [dest, file] of runtimeSources(!!viewport)) write(dest, fs.readFileSync(file))
    if (!viewport) {
        for (const name of walk(artwork)) {
            if (name.endsWith('.png')) write('assets/' + name, fs.readFileSync(path.join(artwork, name)))
        }
    }
    write('.gitignore', '/dist/\n/.cocos/\n/node_modules/\n')
    const config = { format: 1, engine: { version, sha256: runtime.sha256 } }
    if (viewport) {
        config.catalog = 'public/catalog.json'
        config.viewport = viewport
    }
    const game = require('./bundle.cjs').starter(path.basename(root), name)
    write('game.json', JSON.stringify(game, null, 2) + '\n')
    write('cocos.json', JSON.stringify(config, null, 2) + '\n')
    if (options.engine || process.env.COCOS_ENGINE_JS) {
        write('.cocos/engine.json', JSON.stringify({ file: runtime.file }, null, 2) + '\n')
    }
    return { project: root, template: name, entry: viewport ? 'src/main.tsx' : 'src/main.ts',
        engine: runtime.sha256, message: '已创建 ' + name + ' · ' + root }
}

function projectRoot(dir) {
    const root = path.resolve(dir || '.')
    check(entry(root)?.isDirectory() && entry(path.join(root, 'cocos.json'))?.isFile(),
        'PROJECT_NOT_FOUND', '找不到 cocos.json，请指定 --project <游戏目录> 或先执行 create', { project: root })
    entry(path.join(root, '.cocos'))
    return fs.realpathSync(root)
}

// 只对改写构建产物和测试报告的任务加锁，内存预览不占用写锁。
async function withWriteLock(root, action) {
    const dir = directory(path.join(root, '.cocos'))
    const file = path.join(dir, 'write.lock')
    const pid = String(process.pid)
    try {
        fs.writeFileSync(file, pid, { flag: 'wx' })
    } catch (err) {
        if (err.code !== 'EEXIST') throw err
        throw new CliError('PROJECT_BUSY', '工程已有写任务。若进程异常退出，先核对锁文件中的 PID', { file })
    }
    function release() {
        if (entry(file)?.isFile() && fs.readFileSync(file, 'utf8') === pid) fs.unlinkSync(file)
    }
    process.once('exit', release)
    try {
        return await action()
    } finally {
        process.off('exit', release)
        release()
    }
}

module.exports = { templates, runtimeSources, viewport, create, engine, projectRoot, withWriteLock }
