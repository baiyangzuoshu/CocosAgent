'use strict'

// 只读研究。执行本地 2.4.15 的控制流，用替身隔离 DOM、GPU、资源 IO、调度器和场景对象。
// 从仓库根目录运行 node engine/cocos-cli-2.0/research/m0-probe.cjs
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { existsSync, readFileSync, statSync } = require('node:fs')
const { createRequire } = require('node:module')
const path = require('node:path')
const vm = require('node:vm')

const engine = path.resolve(__dirname, '../../2.4.15engine')
const fromEngine = createRequire(path.join(engine, 'package.json'))
const pkg = fromEngine('./package.json')
assert.equal(pkg.version, '2.4.15')
const utils = fromEngine('./gulp/util/utils.js')

// 可选的语法树扫描。排除列表对应当前快照 gulp/tasks/engine.js 的两个 Web 构建列表。
// 不展开宏，不执行扫描到的模块，不替代 Browserify、类型检查或浏览器测试。
function scanImports(ts) {
    const skip = new Set([
        'cocos2d/core/platform/deserialize-editor.js',
        'cocos2d/core/3d/physics/exports/physics-builtin.ts',
        'cocos2d/core/3d/physics/exports/physics-cannon.ts',
        'cocos2d/core/3d/physics/exports/physics-framework.ts',
        'cocos2d/core/3d/physics/framework/assets/physics-material.ts',
        'external/cannon/cannon.js'
    ])
    const todo = ['index.js']
    const seen = new Set()
    const files = {}
    const unresolved = []
    const syntaxErrors = []
    const extensions = ['', '.js', '.json', '.ts', '/index.js', '/index.ts', '.d.ts']
    while (todo.length) {
        const name = todo.pop()
        if (seen.has(name) || skip.has(name)) continue
        seen.add(name)
        const ext = path.extname(name)
        files[ext] = (files[ext] || 0) + 1
        if (ext === '.json') continue
        const text = readFileSync(path.join(engine, name), 'utf8')
        const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest)
        for (const error of source.parseDiagnostics) {
            syntaxErrors.push({ name, offset: error.start, message: ts.flattenDiagnosticMessageText(error.messageText, ' ') })
        }
        function visit(node) {
            let specifier
            if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier
            if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') {
                specifier = node.arguments[0]
            }
            if (specifier && ts.isStringLiteral(specifier) && specifier.text.startsWith('.')) {
                const base = path.posix.join(path.posix.dirname(name), specifier.text)
                const target = extensions.map(suffix => base + suffix)
                    .find(file => statSync(path.join(engine, file), { throwIfNoEntry: false })?.isFile())
                if (!target) unresolved.push({ name, specifier: specifier.text })
                else if (!target.endsWith('.d.ts')) todo.push(target)
            }
            ts.forEachChild(node, visit)
        }
        visit(source)
    }
    return { typescript: ts.version, files, unresolved, syntaxErrors }
}

function inspectBuild() {
    const declared = Object.keys(pkg.devDependencies)
    function unresolved(name) {
        try { fromEngine.resolve(name); return false }
        catch (error) {
            if (error.code === 'MODULE_NOT_FOUND') return true
            throw error
        }
    }
    const missing = declared.filter(unresolved)
    const renderer = path.join(engine, 'cocos2d/renderer')
    const hasModule = base => ['', '.js', '.ts', '.json', '/index.js', '/index.ts']
        .some(ext => existsSync(path.join(renderer, 'build', base + ext)))
    const typeKeys = [...new Set(Array.from(
        readFileSync(path.join(renderer, 'enums.js'), 'utf8').matchAll(/\btypeMap\.(\w+)/g),
        match => match[1]
    ))]
    const variants = [
        ['dev', 'build', { debug: true }],
        ['min-default', 'build', null],
        ['min-explicit', 'build', {}],
        ['preview', 'preview', { physics_cannon: true }]
    ]
    const macros = {}
    for (const [name, platform, flags] of variants) {
        try {
            const { CC_BUILD, CC_PREVIEW, CC_DEBUG, CC_DEV } =
                utils.getUglifyOptions(platform, flags).compress.global_defs
            macros[name] = { CC_BUILD, CC_PREVIEW, CC_DEBUG, CC_DEV }
        } catch (error) {
            if (name !== 'min-default' || !/force_setting_support_jit/.test(error.message)) throw error
            macros[name] = { error: error.message }
        }
    }
    return {
        declared: declared.length, missing: missing.length, gulpMissing: missing.includes('gulp'),
        extraMissing: ['fs-extra', 'through'].filter(unresolved),
        mappings: hasModule('mappings'), mappingGenerator: hasModule('build-mapping'),
        chunkGenerator: hasModule('build-chunks'), typeKeys, macros
    }
}

function inspectStartup(mode, bundle, glAvailable = true) {
    const trace = []
    const frames = []
    const noop = () => {}
    const bus = new WeakMap()
    function events(owner) {
        if (!bus.has(owner)) bus.set(owner, new EventEmitter())
        return bus.get(owner)
    }
    function Target() {}
    Target.prototype = {
        on(name, fn, owner) { events(this).on(name, fn.bind(owner || this)) },
        once(name, fn, owner) { events(this).once(name, fn.bind(owner || this)) },
        emit(name, ...args) { events(this).emit(name, ...args) }
    }
    class Element {
        constructor(tagName) { this.tagName = tagName }
        setAttribute() {}
        appendChild(child) { child.parentNode = this }
    }
    class Scene {
        _load() {}
        _activate() { trace.push('activate') }
    }
    const renderer = {
        initWebGL() { this.device = { _gl: glAvailable ? {} : null } },
        initCanvas() { this.device = { _ctx: {} } },
        render(scene) { trace.push(scene ? 'draw:scene' : 'draw:empty') }
    }
    const cc = {
        js: { addon(target, methods) {
            for (const k of Object.keys(methods)) if (!(k in target)) target[k] = methods[k]
        } },
        Scene, SceneAsset: class {}, size: (width, height) => ({ width, height }),
        isValid: Boolean, assertID: assert.ok, macro: {}, error: () => trace.push('loadError'),
        sys: { capabilities: { canvas: true, opengl: true } },
        internal: { inputManager: { registerSystemEvent: () => trace.push('input') } },
        assetManager: {
            bundles: new Set(bundle === 'absent' ? [] : ['internal']),
            _releaseManager: { _autoRelease: noop },
            internal: { loadDir(dir, type, progress, done) {
                trace.push(dir)
                if (bundle === 'broken') return done(new Error('fixture'))
                const name = dir === 'materials' ? 'builtin-2d-sprite' : 'fixture-effect'
                done(null, [{ name, addRef() { return this } }])
            } }
        }
    }
    const globals = {
        ...utils.getMacros('build', {}), cc, HTMLElement: Element, navigator: { userAgent: '' },
        document: { createElement: name => new Element(name) },
        window: { addEventListener: noop, requestAnimationFrame: cb => frames.push(cb) },
        performance: { now: () => 0 }
    }
    function load(file, mocks) {
        const filename = path.join(engine, 'cocos2d/core', file)
        const module = { exports: {} }
        function resolve(name) {
            assert.ok(Object.hasOwn(mocks, name), `Unexpected import ${name} in ${file}`)
            return mocks[name]
        }
        vm.runInNewContext(readFileSync(filename, 'utf8'),
            { ...globals, module, require: resolve }, { filename, timeout: 1500 })
        return module.exports
    }
    const Cache = load('asset-manager/cache.js', { '../platform/js': { createMap: () => Object.create(null) } })
    const builtins = cc.assetManager.builtins = load('asset-manager/builtins.js', {
        './cache': Cache, './releaseManager': { tryRelease: noop },
        './shared': { BuiltinBundleName: { INTERNAL: 'internal' } }
    })
    const game = load('CCGame.js', {
        './event/event-target': Target, '../audio/CCAudioEngine': {}, './renderer/index.js': renderer,
        './CCDebug': { _resetDebugSetting: noop, setDisplayStats: noop },
        '../core/renderer/utils/dynamic-atlas/manager': {}
    })
    const director = load('CCDirector.js', {
        './CCGame': game, './renderer': renderer, './event/event-target': Target,
        './event-manager': { setEnabled: noop, frameUpdateListeners: noop },
        './component-scheduler': class { startPhase() {} updatePhase() {} lateUpdatePhase() {} },
        './node-activator': class {}, './platform/CCObject': { _deferredDestroy: noop },
        './CCScheduler': class { update() {} }
    })
    game.once(game.EVENT_ENGINE_INITED, () => trace.push('engine'))
    game.once(game.EVENT_GAME_INITED, () => trace.push('game'))
    game.run({ id: new Element('CANVAS'), renderMode: mode }, () => {
        trace.push('onStart')
        director.runScene(new Scene())
    })
    frames.shift()(16)
    frames.shift()(32)
    const backend = game.renderType === game.RENDER_TYPE_CANVAS ? 'canvas' : 'webgl'
    const material = Boolean(builtins.getBuiltin('material', 'builtin-2d-sprite'))
    const reads = bundle !== 'absent' && backend === 'webgl'
    const io = []
    if (reads) {
        for (const dir of ['effects', 'materials']) {
            io.push(dir)
            if (bundle === 'broken') io.push('loadError')
        }
    }
    assert.equal(backend, mode === 1 || !glAvailable ? 'canvas' : 'webgl')
    assert.equal(material, reads && bundle === 'ok')
    assert.deepEqual(trace, ['input', 'engine', ...io, 'game', 'onStart', 'draw:empty', 'activate', 'draw:scene'])
    return { mode, bundle, glAvailable, backend, material, trace }
}

const args = process.argv.slice(2)
assert.ok(!args.length || (args.length === 2 && args[0] === '--typescript'),
    'Usage: node m0-probe.cjs [--typescript path/to/typescript.js]')
const imports = args.length ? scanImports(require(path.resolve(args[1]))) : undefined
const build = inspectBuild()
const simulated = [
    inspectStartup(1, 'ok'), inspectStartup(2, 'absent'), inspectStartup(2, 'ok'),
    inspectStartup(2, 'broken'), inspectStartup(2, 'ok', false)
]
console.log(JSON.stringify({ node: process.version, engine: pkg.version, build, imports, simulated }, null, 2))
