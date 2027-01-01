'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { pkg, sha, check, json, entry, directory, walk } = require('./common.cjs')
const { engine } = require('./project.cjs')
const { pipeline } = require('./assets.cjs')
const { compile } = require('./compiler.cjs')

function renderStandalone(html, files) {
    const images = {}
    const media = {}
    for (const [name, data] of files) {
        if (name.endsWith('.png')) images[name] = 'data:image/png;base64,' + data.toString('base64')
        if (name.startsWith('public/')) {
            const mime = publicTypes[path.extname(name).toLowerCase()]
            media[name] = 'data:' + mime + ';base64,' + data.toString('base64')
        }
    }
    return html.replace(/<script src="(cocos2d-js|catalog|game)\.js"><\/script>/g, (_, id) => {
        const data = id === 'game' ? 'window.embeddedImages=' +
            JSON.stringify(images).replace(/</g, '\\u003c') + ';\n' +
            (Object.keys(media).length ? 'window.cocosFiles=' + JSON.stringify(media).replace(/</g, '\\u003c') + ';\n' : '') : ''
        return '<script>' + data + files.get(id + '.js').toString().replace(/<\/script/gi, '<\\/script') + '</script>'
    })
}

const publicTypes = { '.json': 'application/json', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' }

function addPublic(root, files) {
    const publicDir = path.join(root, 'public')
    if (entry(publicDir)) {
        for (const name of walk(publicDir)) {
            check(Object.hasOwn(publicTypes, path.extname(name).toLowerCase()), 'UNSUPPORTED_ASSET',
                'public 中只允许 JSON、TTF、WAV、MP3 和 JPG · ' + name)
            files.set('public/' + name, fs.readFileSync(path.join(publicDir, name)))
        }
    }
}

async function prepare(root, options, dev = false) {
    const runtime = engine(options, root)
    const index = path.join(root, 'index.html')
    check(entry(index)?.isFile(), 'MISSING_HTML', '缺少 index.html')
    let html = fs.readFileSync(index, 'utf8')
    const script = id => html.indexOf('<script src="' + id + '.js"></script>')
    check(script('cocos2d-js') >= 0 && script('game') > script('cocos2d-js'), 'HTML_SCRIPTS',
        'index.html 需要依次引入 cocos2d-js.js 和 game.js')
    if (options.module) {
        check(/^[a-z][a-z0-9-]{0,39}$/.test(options.module) &&
            walk(path.join(root, 'src')).includes('modules/' + options.module + '/public.ts'),
            'MODULE', '模块不存在 ' + options.module)
        html = html.replace('<script src="game.js">', '<script>globalThis.cocosModule=' +
            JSON.stringify(options.module) + '</script>\n  <script src="game.js">')
    }
    require('./simulate.cjs').validateRules(root)
    const assets = pipeline(root)
    const { code, modules } = await compile(root, dev, assets.inputs, !!assets.index)
    if (assets.index) {
        html = html.replace('<script src="game.js">', '<script src="catalog.js"></script>\n  <script src="game.js">')
    }
    const files = new Map([
        ['index.html', Buffer.from(html)], ['cocos2d-js.js', runtime.bytes], ['game.js', Buffer.from(code)]
    ])
    for (const [name, bytes] of assets.files) files.set(name, bytes)
    addPublic(root, files)
    if (assets.index) {
        files.set('catalog.js', Buffer.from('globalThis.cocosAssets=' + JSON.stringify(assets.index) + ';\n'))
        files.set('assets.json', Buffer.from(JSON.stringify(assets.index, null, 2) + '\n'))
        files.set('asset-keys.d.ts', Buffer.from('export type AssetKey = ' +
            (Object.keys(assets.index.keys).map(k => JSON.stringify(k)).join(' | ') || 'never') + '\n'))
    }
    if (!dev) {
        files.set('standalone.html', Buffer.from(renderStandalone(html, files)))
        const notices = path.join(path.dirname(runtime.file), 'licenses')
        if (entry(notices)?.isDirectory()) {
            for (const name of walk(notices)) {
                if (/^LICENSE[\w.-]*$/i.test(name)) {
                    files.set('licenses/' + name, fs.readFileSync(path.join(notices, name)))
                }
            }
        }
    }
    if (!dev) {
        for (const [file, data] of files) {
            if (!/\.(js|html)$/.test(file)) continue
            check(!/__COCOS_(?:BRIDGE|TSX)__|__dev\/events|sourceMappingURL=data:|\bjsxDEV\b/.test(data.toString()),
                'DEBUG_LEAK', '发布产物含调试入口 · ' + file)
        }
    }
    const manifest = {
        generator: pkg.name, version: pkg.version, target: 'web',
        engine: { version: runtime.version, sha256: runtime.sha256 },
        modules, files: Object.fromEntries([...files].map(([name, data]) =>
            [name, { sha256: sha(data), bytes: data.length }]))
    }
    return { files, manifest, views: assets.views }
}

function checkPrevious(out, target) {
    if (!entry(out)) return false
    const paths = walk(out)
    const message = '发现非本工具生成或被修改的文件，已保留 ' + out
    check(paths.includes('manifest.json'), 'OUTPUT_CONFLICT', message)
    const previous = json(path.join(out, 'manifest.json'))
    check(previous.generator === pkg.name && previous.target === target && previous.files,
        'OUTPUT_CONFLICT', message)
    for (const name of paths) {
        if (name !== 'manifest.json') {
            check(previous.files[name]?.sha256 === sha(fs.readFileSync(path.join(out, name))),
                'OUTPUT_CONFLICT', message, { file: name })
        }
    }
    return true
}

// Windows 偶尔会短暂占用刚写完的目录。在持有工程写锁的同步切换区间内
// 最多等待 620 ms。目标已存在、文件被修改或其他错误都沿用原有的失败处理。
function renameOutput(from, to, recheck) {
    for (let attempt = 0; ; attempt++) {
        check(!entry(to), 'OUTPUT_CONFLICT', '输出目标已存在 ' + to)
        try {
            fs.renameSync(from, to)
            return
        } catch (error) {
            if (process.platform !== 'win32' || attempt >= 5 ||
                !['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) throw error
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * 2 ** attempt)
            recheck?.()
        }
    }
}

// 完成类型检查和全部生成后才切换输出。旧产物必须有本工具清单，且已有文件的摘要逐项匹配。
function publishLocal(root, { files, manifest }) {
    const parent = directory(path.join(root, 'dist'))
    const { target } = manifest
    check(target === 'web' || target === 'bundle', 'USAGE', '未知构建目标')
    const out = path.join(parent, target)
    const exists = checkPrevious(out, target)
    const stage = fs.mkdtempSync(path.join(parent, '.m1-stage-'))
    const backup = path.join(parent, '.m1-previous-' + randomUUID())
    const removePrivate = dir => {
        check(path.dirname(path.resolve(dir)) === parent && path.basename(dir).startsWith('.m1-') &&
            entry(dir)?.isDirectory(), 'UNSAFE_PATH', '临时目录路径异常')
        fs.rmSync(dir, { recursive: true, maxRetries: 3, retryDelay: 50 })
    }
    const data = Buffer.from(JSON.stringify(manifest, null, 2) + '\n')
    try {
        for (const [name, bytes] of files) {
            const file = path.join(stage, name)
            fs.mkdirSync(path.dirname(file), { recursive: true })
            fs.writeFileSync(file, bytes, { flag: 'wx' })
        }
        fs.writeFileSync(path.join(stage, 'manifest.json'), data, { flag: 'wx' })
        if (exists) renameOutput(out, backup, () => checkPrevious(out, target))
        try {
            renameOutput(stage, out)
        } catch (err) {
            if (exists) renameOutput(backup, out)
            throw err
        }
        if (exists) removePrivate(backup)
    } finally {
        if (entry(stage)) removePrivate(stage)
    }
    if (target === 'bundle') return { output: out, target, game: manifest.game, sha256: sha(data),
        files: files.size + 1, modules: manifest.modules, textures: manifest.textures,
        message: 'Bundle 构建完成 · ' + manifest.game.id + '@' + manifest.game.version + ' · ' + out }
    return { output: out, standalone: path.join(out, 'standalone.html'), sha256: sha(data),
        files: files.size + 1, modules: manifest.modules, message: 'Web 构建完成 · ' + out }
}

async function build(root, options) {
    const artifact = options.target === 'bundle'
        ? await require('./bundle.cjs').prepareBundle(root, options)
        : await prepare(root, options)
    return publishLocal(root, artifact)
}

module.exports = { build, prepare, addPublic }
