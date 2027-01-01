'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { check, tool, sha, walk, entry, json } = require('./common.cjs')
const { size, atlas } = require('./png.cjs')

function sources(root, visit) {
    const ts = tool('typescript')
    const files = [...walk(path.join(root, 'src'), 'src/'), 'assets.config.ts', 'game.config.ts']
    for (const id of files) {
        const file = path.join(root, id)
        if (!/\.tsx?$/.test(id) || !entry(file)?.isFile()) continue
        visit(ts, ts.createSourceFile(id, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true), id)
    }
}

function scan(root, catalog) {
    const refs = []
    const views = { trees: 0, nodes: 0, components: 0, slots: 0, references: 0, dynamicTrees: 0 }
    const deps = new Map()
    let plan
    sources(root, (ts, src, id) => {
        if (catalog && id.endsWith('.tsx')) require('./pieces.cjs').scanPieces(ts, src, refs, views)
        for (const stmt of src.statements) {
            if (ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) {
                const ref = stmt.moduleSpecifier?.text
                if (!ref?.endsWith('.png')) continue
                const name = path.posix.join(path.posix.dirname(id), ref)
                if (!deps.has(name)) deps.set(name, [])
                deps.get(name).push(id)
            }
            if (id === 'assets.config.ts' && ts.isVariableStatement(stmt)) {
                for (const decl of stmt.declarationList.declarations) {
                    if (decl.name.text !== 'pipeline') continue
                    const init = decl.initializer
                    const node = init && ts.isAsExpression(init) ? init.expression : init
                    try { plan = JSON.parse(node.getText(src)) } catch {
                        check(false, 'ASSET_CONFIG', 'pipeline 需要使用 JSON 字面量')
                    }
                }
            }
        }
    })
    return { deps, plan, refs, views }
}

function pipeline(root) {
    const config = path.join(root, 'cocos.json')
    const catalog = entry(config) && json(config).catalog
    check(catalog === undefined || typeof catalog === 'string' && catalog.length > 0,
        'ASSET_CATALOG', 'cocos.json 的 catalog 需要指定 public 下的 JSON 路径')
    const { plan, deps, refs, views } = scan(root, catalog)
    check(!(plan && catalog), 'ASSET_CONFIG', 'catalog 使用原始路径，不能同时启用指纹合图 pipeline')
    const names = [...walk(path.join(root, 'assets'), 'assets/'),
        ...walk(path.join(root, 'src'), 'src/').filter(n => /^src\/modules\/[^/]+\/assets\/.*\.png$/.test(n))]
    const files = new Map(), groups = new Map(), byName = new Map()
    const keys = Object.create(null), objects = Object.create(null)
    const source = name => {
        check(byName.has(name), 'ASSET_CONFIG', '未找到资源 ' + name)
        return byName.get(name)
    }
    const alias = (key, item) => {
        check(key && !Object.hasOwn(keys, key) && !key.includes('..') && !key.includes('\\') &&
            !['__proto__', 'constructor', 'prototype'].includes(key), 'ASSET_CONFIG', '资源键冲突或无效 ' + key)
        keys[key] = item.hash
    }
    for (const name of names) {
        check(name.endsWith('.png'), 'UNSUPPORTED_ASSET', '目前仅支持 PNG · ' + name)
        const bytes = fs.readFileSync(path.join(root, name))
        if (!plan) { files.set(name, bytes); continue }
        const hash = sha(bytes)
        if (!groups.has(hash)) groups.set(hash, { hash, bytes, size: size(bytes), names: [], bundle: 'main' })
        const item = groups.get(hash)
        item.names.push(name)
        byName.set(name, item)
        alias(name, item)
    }
    const inputs = new Set(names)
    if (catalog) return { inputs, files, views, report: require('./catalog.cjs').catalogReport(root, catalog, files, refs) }
    if (!plan) return { inputs, files }
    for (const [name, refs] of deps) {
        check(inputs.has(name), 'BUNDLE', '图片不存在 · ' + refs.join(',') + ' → ' + name)
    }
    const dynamic = new Set()
    for (const [prefix, dir] of Object.entries(plan.dynamic || {})) {
        const matches = names.filter(name => name.startsWith(dir + '/'))
        check(matches.length, 'ASSET_CONFIG', '动态目录为空 ' + dir)
        for (const name of matches) {
            alias(prefix + '/' + name.slice(dir.length + 1, -4), source(name))
            dynamic.add(name)
        }
    }
    for (const [bundle, list] of Object.entries(plan.bundles || {})) {
        check(/^[a-z][\w-]*$/.test(bundle), 'ASSET_CONFIG', '分包名无效')
        for (const name of list) {
            const item = source(name)
            check(item.bundle === 'main' || item.bundle === bundle, 'ASSET_CONFIG', '同内容跨分包冲突')
            item.bundle = bundle
        }
    }
    for (const [key, spec] of Object.entries(plan.remote || {})) {
        const item = source(spec.source)
        const url = new URL(spec.url)
        check((url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) &&
            !url.username && !url.password && !url.hash && !item.remote, 'ASSET_ORIGIN', '远程资源地址无效')
        item.remote = url.href
        alias(key, item)
    }
    function store(items, bytes) {
        const hash = sha(bytes)
        const bundle = items[0].bundle
        const file = 'assets/' + bundle + '/' + hash + '.png'
        files.set(file, bytes)
        for (const item of items) {
            const [w, h] = item.size
            objects[item.hash] = { type: 'SpriteFrame', file, bundle, sha256: hash,
                bytes: bytes.length, remote: item.remote, rect: item.rect || [0, 0, w, h],
                originalSize: item.size, offset: [0, 0], rotated: false }
        }
    }
    const atlases = []
    for (const list of plan.atlases || []) {
        const items = [...new Set(list.map(source))]
        check(items.length > 1 && items.every(i => !i.remote && !i.rect && i.bundle === items[0].bundle),
            'ASSET_CONFIG', '合图需要同包内至少两张不同的本地图片，且每张只参与一次')
        const bytes = atlas(items)
        store(items, bytes)
        atlases.push({ file: objects[items[0].hash].file, size: size(bytes), sources: list })
    }
    for (const item of groups.values()) if (!item.rect) store([item], item.bytes)
    const index = { format: 1, keys, objects }
    const report = {
        inspect: index, deps: Object.fromEntries(deps), atlas: atlases,
        duplicate: [...groups.values()].filter(i => i.names.length > 1).map(i => i.names),
        unused: names.filter(n => !deps.has(n)).map(name => ({
            name, status: dynamic.has(name) || source(name).remote ? 'dynamic-review' : 'no-static-import'
        })),
        analyze: { sources: names.length, unique: groups.size, textures: files.size,
            bytes: [...files.values()].reduce((n, data) => n + data.length, 0) }
    }
    return { inputs, files, index, report }
}

function assets(root, options) {
    const { report } = pipeline(root)
    check(report && Object.hasOwn(report, options.target), 'ASSET_CONFIG', '需要在 cocos.json 指定 catalog 或在 assets.config.ts 声明 pipeline')
    const result = report[options.target]
    return { result, message: JSON.stringify(result, null, 2) }
}
module.exports = { sources, pipeline, assets }
