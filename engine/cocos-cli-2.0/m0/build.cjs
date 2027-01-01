'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const { prepare, engine, work, sha } = require('./prepare.cjs')

function checkToolchain() {
    const versions = {}
    for (const [name, expected] of Object.entries(require('./package.json').devDependencies)) {
        if (name === 'playwright') continue
        const pkg = fs.realpathSync(path.join(__dirname, 'node_modules', name, 'package.json'))
        const { version } = JSON.parse(fs.readFileSync(pkg))
        if (!pkg.startsWith(__dirname + path.sep) || version !== expected) {
            throw new Error('需要独立的构建依赖 ' + name + '@' + expected)
        }
        versions[name] = version
    }
    return versions
}

async function build() {
    const source = prepare()
    const tools = checkToolchain()
    const { minify } = require('terser')
    const fromEngine = createRequire(path.join(engine, 'package.json'))
    const out = path.join(__dirname, 'dist')
    fs.mkdirSync(out, { recursive: true })
    // 上游调试表生成器和 Browserify 转换都使用 cwd。仅在已经校验的副本中运行。
    process.chdir(engine)
    fromEngine('./gulp/tasks/buildDebugInfos')()
    const bundle = fromEngine('./gulp/util/create-bundler')('./index.js', { sourcemaps: false })
    for (const file of [
        'cocos2d/core/platform/deserialize-editor.js',
        'cocos2d/core/3d/physics/exports/physics-builtin.ts',
        'cocos2d/core/3d/physics/exports/physics-cannon.ts',
        'cocos2d/core/3d/physics/exports/physics-framework.ts',
        'cocos2d/core/3d/physics/framework/assets/physics-material.ts',
        'external/cannon/cannon.js'
    ]) bundle.exclude(path.join(engine, file))
    const modules = new Set()
    bundle.on('file', file => {
        const relative = path.relative(engine, file)
        if (relative.startsWith('..') || path.isAbsolute(relative)) {
            throw new Error('引擎打包意外引用外部文件 ' + relative)
        }
        modules.add(relative.split(path.sep).join('/'))
    })
    const content = await new Promise((resolve, reject) => {
        bundle.bundle((error, data) => error ? reject(error) : resolve(data))
    })
    const opts = fromEngine('./gulp/util/utils').getUglifyOptions('build', { debug: true })
    // 采用 Terser 5 的异步接口，保留版权与授权声明。
    opts.output.comments = /copyright|permission is hereby granted|@license|@preserve/i
    const { code } = await minify(content.toString(), opts)
    if (!code || !modules.has('cocos2d/renderer/build/mappings/index.js')) {
        throw new Error('没有生成完整的引擎或类型映射未被打入')
    }
    // 同时检查构建进程实际加载的 CommonJS 依赖，避免借用上层项目或全局包。
    for (const file of Object.keys(require.cache)) {
        if (!file.startsWith(__dirname + path.sep)) throw new Error('构建进程加载了外部模块 ' + file)
    }
    fs.writeFileSync(path.join(out, 'cocos2d-js.js'), code)
    fs.cpSync(path.join(engine, 'licenses'), path.join(out, 'licenses'), { recursive: true })
    require('./pack.cjs')()
    const report = {
        source, node: process.version, tools, flags: opts.compress.global_defs,
        bytes: Buffer.byteLength(code), sha256: sha(code), modules: [...modules].sort()
    }
    fs.writeFileSync(path.join(work, 'build.json'), JSON.stringify(report, null, 2) + '\n')
    console.log('cocos2d-js.js', report.bytes, 'bytes,', modules.size, 'modules, SHA-256', report.sha256)
}

build().catch(error => { console.error(error.stack || error); process.exitCode = 1 })
