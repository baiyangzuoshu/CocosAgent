'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { check, tool, pkg, sha, entry, walk } = require('./common.cjs')
const { engine } = require('./project.cjs')
const { compile } = require('./compiler.cjs')
const { pipeline } = require('./assets.cjs')
const { validateRules } = require('./simulate.cjs')

const api = 1
const platforms = { web: true, 'mini-game': false, native: false }
const layers = ['base', 'business', 'assets', 'config']

function validateConfig(game) {
    check(game && typeof game.title === 'string' && typeof game.subtitle === 'string' &&
        ['width', 'height', 'initialBalance', 'reward'].every(k => Number.isSafeInteger(game[k]) && game[k] >= 0) &&
        game.width > 0 && game.height > 0, 'CONFIG_SCHEMA', '星潮灯塔配置不符合模式 1')
}

// 分层更新中的配置只能是数据。禁止把配置表达式当成独立下载的脚本。
function config(root) {
    const ts = tool('typescript')
    const file = path.join(root, 'game.config.ts')
    check(entry(file)?.isFile(), 'CONFIG_SCHEMA', '缺少 game.config.ts')
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    function literal(node) {
        if (ts.isAsExpression(node)) return literal(node.expression)
        if (ts.isNumericLiteral(node)) return Number(node.text)
        if (ts.isStringLiteral(node)) return node.text
        if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) return node.kind === ts.SyntaxKind.TrueKeyword
        if (node.kind === ts.SyntaxKind.NullKeyword) return null
        if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal)
        if (ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.map(p => {
            check(ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)),
                'CONFIG_SCHEMA', '配置需要静态键值')
            return [p.name.text, literal(p.initializer)]
        }))
        check(false, 'CONFIG_SCHEMA', '配置只支持静态数据')
    }
    const declaration = source.statements.filter(ts.isVariableStatement)
        .flatMap(s => Array.from(s.declarationList.declarations)).find(d => d.name.text === 'game')
    check(declaration?.initializer, 'CONFIG_SCHEMA', '需要 game 配置')
    const game = literal(declaration.initializer)
    validateConfig(game)
    return game
}

function layerOf(name, module) {
    if (name === 'config.json') return 'config'
    if (name.startsWith('assets/') || name === 'assets.json') return 'assets'
    if (name.startsWith('script/src/modules/' + module + '/')) return 'business'
    return 'base'
}
function versions(files) {
    return Object.fromEntries(layers.map(layer => {
        const names = Object.keys(files).filter(name => files[name].layer === layer).sort()
        check(names.length, 'PACKAGE', '缺少发布层 ' + layer)
        return [layer, sha(JSON.stringify(names.map(n => [n, files[n].sha256])))]
    }))
}

async function pack(root, options) {
    const { module, tag, platform } = options
    const runtime = engine(options, root)
    const html = path.join(root, 'index.html')
    check(entry(html)?.isFile(), 'MISSING_HTML', '缺少启动页')
    const template = fs.readFileSync(html, 'utf8')
    check(template.includes('<script src="game.js"></script>') && template.includes('<script src="cocos2d-js.js"></script>'),
        'HTML_SCRIPTS', '需要模板的启动脚本')
    validateRules(root)
    const assets = pipeline(root)
    check(assets.index, 'PACKAGE', '需要已索引的资源')
    // 同一逻辑键随版本固定到构建时本地副本。旧会话不会去镜像取新资源。
    for (const item of Object.values(assets.index.objects)) delete item.remote
    const { chunks } = await compile(root, false, assets.inputs, true, true)
    const main = chunks.find(c => c.entry).file
    const blobs = new Map(), files = Object.create(null)
    function add(name, raw, deps = []) {
        const data = Buffer.from(raw)
        if (/\.(js|html)$/.test(name)) {
            check(!/__COCOS_(?:TSX|BRIDGE)__|jsxDEV|__dev\/events|sourceMappingURL=data:/.test(data.toString()),
                'DEBUG_LEAK', '正式包含开发入口 ' + name)
        }
        const hash = sha(data)
        blobs.set(hash, data)
        files[name] = { bytes: data.length, sha256: hash, layer: layerOf(name, module), deps }
    }
    add('cocos2d-js.js', runtime.bytes)
    const notices = path.join(path.dirname(runtime.file), 'licenses')
    if (entry(notices)?.isDirectory()) {
        for (const name of walk(notices)) if (/^LICENSE[\w.-]*$/i.test(name)) {
            add('licenses/' + name, fs.readFileSync(path.join(notices, name)))
        }
    }
    add('index.html', template.replace('<script src="game.js"></script>', '<script type="module" src="boot.js"></script>'),
        ['cocos2d-js.js', 'boot.js'])
    const bootstrap = [
        'async function load(file) {',
        '    const res = await fetch(file, { redirect: "error" })',
        '    if (!res.ok) throw Error("无法加载 " + file)',
        '    return res.json()',
        '}',
        'try {',
        '    globalThis.cocosConfig = await load("./config.json")',
        '    globalThis.cocosAssets = await load("./assets.json")',
        '    globalThis.cocosModule = ' + JSON.stringify(module),
        '    await import(' + JSON.stringify('./' + main) + ')',
        '} catch (error) { document.querySelector("#status").textContent = String(error); throw error }'
    ]
    add('boot.js', bootstrap.join('\n'), ['config.json', 'assets.json', main])
    add('config.json', JSON.stringify(config(root)))
    add('assets.json', JSON.stringify(assets.index), [...assets.files.keys()])
    for (const [name, data] of assets.files) add(name, data)
    for (const chunk of chunks) add(chunk.file, chunk.code, chunk.dependencies)
    const ids = versions(files)
    const manifest = { format: 1, module, tag, platform, tool: pkg.version, engine: runtime.version,
        runtime: { min: api, max: api }, configSchema: 1, versions: ids,
        requires: { base: ids.base, assets: ids.assets, config: ids.config }, files }
    validate(manifest, options, runtime.sha256)
    return { manifest, blobs }
}

function validate(m, options, engineHash, previous) {
    check(m.format === 1 && m.tool === pkg.version && m.module === options.module && m.tag === options.tag &&
        m.platform === options.platform && Object.hasOwn(platforms, m.platform), 'VERSION', '模块、目标或版本不匹配')
    check(m.engine === '2.4.15' && m.files['cocos2d-js.js']?.sha256 === engineHash &&
        Number.isInteger(m.runtime.min) && Number.isInteger(m.runtime.max) &&
        m.runtime.min <= api && m.runtime.max >= api && m.configSchema === 1, 'COMPATIBILITY', '引擎、运行时 API 或配置模式不兼容')
    for (const [name, f] of Object.entries(m.files)) {
        check(!name.startsWith('/') && !name.includes('\\') && !name.includes(':') &&
            name.split('/').every(part => part && part !== '..' && part !== '.') &&
            f.layer === layerOf(name, m.module) && /^[a-f0-9]{64}$/.test(f.sha256) &&
            Number.isSafeInteger(f.bytes) && f.bytes > 0 && f.deps.every(d => Object.hasOwn(m.files, d)),
            'PACKAGE', '文件记录或依赖不合法 ' + name)
    }
    const ids = versions(m.files)
    check(layers.every(k => ids[k] === m.versions[k]) &&
        ['assets', 'base', 'config'].every(k => ids[k] === m.requires[k]), 'DEPENDENCY', '层版本或依赖不匹配')
    if (previous) {
        check(ids.base === previous.versions.base, 'BASE_UPDATE', '引擎、框架或启动代码变更，需要新主包')
        check(platforms[m.platform] || previous.versions.business === ids.business, 'SCRIPT_POLICY',
            m.platform + ' 本地策略禁止远程业务脚本更新')
    }
}
module.exports = { pack, validate, validateConfig, platforms, layers }
