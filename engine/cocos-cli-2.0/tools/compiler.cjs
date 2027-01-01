'use strict'
const path = require('node:path')
const { runtimeSources } = require('./project.cjs')
const { check, CliError, tool, slash, entry, walk, json } = require('./common.cjs')

function diagnostics(ts, root, errors) {
    if (!errors.length) return
    const list = errors.map(d => {
        const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n')
        const result = { code: 'TS' + d.code, message: msg }
        if (d.file && d.start !== undefined) {
            const pos = d.file.getLineAndCharacterOfPosition(d.start)
            Object.assign(result, {
                file: slash(path.relative(root, d.file.fileName)), line: pos.line + 1, column: pos.character + 1
            })
        }
        return result
    })
    const text = list.map(d => (d.file ? [d.file, d.line, d.column].join(':') + ' ' : '') +
        d.code + ' ' + d.message).join('\n')
    throw new CliError('TYPESCRIPT', text, { diagnostics: list })
}

// 发射到内存，Rollup 只从 TypeScript 已检查过的项目模块中解析依赖。
function emit(root, dev, runtime) {
    const ts = tool('typescript')
    const configPath = path.join(root, 'tsconfig.json')
    check(entry(configPath)?.isFile(), 'MISSING_CONFIG', '缺少 tsconfig.json')
    const input = ts.readConfigFile(configPath, ts.sys.readFile)
    if (input.error) diagnostics(ts, root, [input.error])
    check(!input.config.extends && !input.config.references, 'UNSUPPORTED_CONFIG',
        '当前仅支持项目内独立的 tsconfig.json')
    const files = new Set(walk(path.join(root, 'src'), 'src/').filter(p => /\.tsx?$/.test(p)))
    for (const name of ['game.config.ts', 'assets.config.ts']) {
        if (entry(path.join(root, name))?.isFile()) files.add(name)
    }
    const entries = ['src/main.ts', 'src/main.tsx'].filter(name => files.has(name))
    check(entries.length === 1, 'MISSING_ENTRY', '请提供唯一入口 src/main.ts 或 src/main.tsx')
    const [main] = entries
    const allowed = new Set([...files].map(f => path.resolve(root, f)))
    const result = ts.parseJsonConfigFileContent(input.config, ts.sys, root, {}, configPath)
    diagnostics(ts, root, result.errors)
    const options = {
        ...result.options, rootDir: root, types: [], module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: false, noEmitOnError: true,
        allowJs: false, emitDeclarationOnly: false, declaration: false, declarationMap: false,
        sourceMap: dev, inlineSourceMap: false, inlineSources: dev, incremental: false, composite: false
    }
    if ([...files].some(name => name.endsWith('.tsx'))) {
        options.jsx = dev ? ts.JsxEmit.ReactJSXDev : ts.JsxEmit.ReactJSX
        options.jsxImportSource = '@cocos/runtime'
    }
    const roots = result.fileNames.map(f => path.resolve(f))
    check(roots.includes(path.join(root, main)) && roots.every(f => allowed.has(f)),
        'PROJECT_FILES', 'tsconfig.json 应包含游戏入口，且只包含 src 下的 TS、TSX 和工程配置')
    // 仓库样例可直接使用 CLI 的 Web 源码。映射到与独立工程相同的模块 ID，保持源映射和发布裁剪一致。
    const virtual = new Map(), dirs = new Set()
    if (runtime === 'builtin-web') {
        check(![...files].some(f => /^src\/runtime\//i.test(f)), 'RUNTIME_CONFLICT',
            '内置 Web 运行时不能与 src/runtime 下的 TS 源码同时使用')
        options.paths = { ...options.paths, '@cocos/runtime/*': [path.join(root, 'src/runtime/*')] }
        for (const [id, file] of runtimeSources(true)) {
            const name = path.resolve(root, id)
            virtual.set(name, file)
            dirs.add(path.dirname(name))
            allowed.add(name)
        }
    }
    const libDir = path.dirname(path.resolve(ts.getDefaultLibFilePath(options)))
    const host = ts.createCompilerHost(options)
    const readable = name => allowed.has(path.resolve(name)) ||
        (path.dirname(path.resolve(name)) === libDir && /^lib\..*\.d\.ts$/.test(path.basename(name)))
    const original = host.getSourceFile.bind(host)
    const source = file => virtual.get(path.resolve(file)) || file
    host.directoryExists = dir => dirs.has(path.resolve(dir)) || ts.sys.directoryExists(dir)
    host.fileExists = file => readable(file) && ts.sys.fileExists(source(file))
    host.readFile = file => readable(file) ? ts.sys.readFile(source(file)) : undefined
    host.getSourceFile = (file, ...args) => readable(file) ? original(file, ...args) : undefined
    const program = ts.createProgram(roots, options, host)
    diagnostics(ts, root, ts.getPreEmitDiagnostics(program))
    const modules = new Map()
    const output = program.emit(undefined, (file, text, bom, onError, sources) => {
        if (!sources?.length) return
        const id = slash(path.relative(root, sources[0].fileName))
        const unit = modules.get(id) || {}
        if (file.endsWith('.js.map')) {
            unit.map = JSON.parse(text)
            unit.map.sources = [path.posix.basename(id)]
        } else if (file.endsWith('.js')) {
            unit.code = text.replace(/^\/\/# sourceMappingURL=.*$/m, '')
            if (dev && id.endsWith('.tsx')) {
                // JSX 开发转换默认带有本机绝对路径，记录项目内路径即可。
                unit.code = unit.code.replace(/^((?:const|var) _jsxFileName\w* = )".*";/m,
                    (_, prefix) => prefix + JSON.stringify(id) + ';')
            }
        }
        modules.set(id, unit)
    })
    diagnostics(ts, root, output.diagnostics)
    check(!output.emitSkipped && modules.get(main)?.code, 'EMIT', 'TypeScript 未生成入口')
    return { ts, host, options, modules, main }
}

async function compile(root, dev, assets, indexed = false, split = false, target = 'web') {
    const hosted = target === 'bundle'
    check(target === 'web' || hosted && !split && !dev, 'USAGE', '无效的编译目标')
    const config = path.join(root, 'cocos.json')
    const project = entry(config)?.isFile() ? json(config) : {}
    const { ts, host, options, modules, main } = emit(root, dev, project.runtime)
    const allowCycles = project.allowCircularImports === true
    const { rollup } = tool('rollup')
    let bundle
    try {
        bundle = await rollup({
            input: main,
            plugins: [{
                name: 'project-typescript',
                resolveId(source, importer) {
                    if (!importer && source === main) return source
                    const builtin = /^@cocos\/runtime(?:\/(?:jsx(?:-dev)?-runtime|bridge|web))?$/.test(source)
                    if (!importer || (!builtin && !/^\.{1,2}\//.test(source))) {
                        this.error('仅支持相对模块和 @cocos/runtime · ' + source)
                    }
                    if (source.endsWith('.png')) {
                        const id = path.posix.join(path.posix.dirname(importer), source)
                        if (!assets.has(id)) this.error('图片不存在或位于 assets 外 · ' + importer + ' → ' + source)
                        return id
                    }
                    const name = ts.resolveModuleName(source, path.resolve(root, importer), options, host)
                        .resolvedModule?.resolvedFileName
                    const key = name && slash(path.relative(root, name))
                    if (!modules.has(key)) this.error('无法打包模块 ' + source + '，引用方 ' + importer)
                    return key
                },
                load(id) {
                    // 只替换已类型检查的绑定模块。业务和运行时均无需拼接或重写源文件。
                    if (hosted && id === 'src/runtime/game-context.ts') {
                        return 'export const isBundle = true; export const gameContext = __cocosGameContext'
                    }
                    if (assets.has(id)) {
                        if (indexed) return 'export default ' + JSON.stringify(id)
                        if (hosted) return 'export default __cocosGameContext.url(' + JSON.stringify(id) + ')'
                        const url = id.split('/').map(encodeURIComponent).join('/')
                        return 'export default globalThis.embeddedImages?.[' + JSON.stringify(id) + '] ?? ' + JSON.stringify(url)
                    }
                    if (!dev && id === 'src/runtime/bridge.ts') return 'export function connect(){}'
                    if (split && id === 'game.config.ts') return 'export const game = globalThis.cocosConfig'
                    const unit = modules.get(id)
                    if (!unit) this.error('未检查的模块 ' + id)
                    return unit
                }
            }],
            onwarn(warning) {
                // Creator 的 CommonJS 模块及旧装饰器辅助函数会读取顶层 this，转到 ESM 后为 undefined。
                if (project.creator2 === true && warning.code === 'THIS_IS_UNDEFINED' &&
                    warning.id?.startsWith('src/game/')) return
                if (allowCycles && warning.code === 'CIRCULAR_DEPENDENCY') return
                throw new Error(warning.message)
            }
        })
        if (split) {
            const { output } = await bundle.generate({
                format: 'es', preserveModules: true,
                entryFileNames: chunk => 'script/' + chunk.facadeModuleId.replace(/\.tsx?$/, '') + '.js',
                minifyInternalExports: false, hoistTransitiveImports: false
            })
            return { chunks: output.map(c => ({
                file: c.fileName, code: c.code, entry: c.isEntry,
                dependencies: [...c.imports, ...c.dynamicImports].sort()
            })) }
        }
        const { output } = await bundle.generate({
            format: 'iife', inlineDynamicImports: true, sourcemap: dev && 'inline',
            sourcemapPathTransform: name => slash(name)
        })
        return { code: output[0].code, modules: Object.keys(output[0].modules).filter(id => !assets.has(id)).sort() }
    } catch (err) {
        throw new CliError('BUNDLE', err.message, { file: err.id, frame: err.frame })
    } finally {
        await bundle?.close()
    }
}

module.exports = { compile }
