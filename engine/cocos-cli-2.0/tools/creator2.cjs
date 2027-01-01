'use strict'
const path = require('node:path')
const fs = require('node:fs')
const { check, entry, walk, json, home, tool, sha } = require('./common.cjs')
const { engine } = require('./project.cjs')
const { convertTree, encode } = require('./creator2/tree.cjs')
const { spriteFragment } = require('./creator2/sprite.cjs')
const quote = JSON.stringify
const keyOf = name => name.replace(/\.[^/.]+$/, '')
const text = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
const media = src => (src.endsWith('.png') ? 'assets/' : 'public/') + src

function scriptId(uuid) {
    const hex = uuid.replaceAll('-', '')
    check(/^[\da-f]{32}$/i.test(hex), 'MIGRATE_META', '无效的脚本 UUID')
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    let id = hex.slice(0, 5)
    for (let i = 5; i < hex.length; i += 3) {
        const n = parseInt(hex.slice(i, i + 3), 16)
        id += alphabet[n >> 6] + alphabet[n & 63]
    }
    return id
}

// Creator 在导入脚本时以原类名注册装饰器。显式命名，防止打包后同名局部变量被重命名。
function component(ts, source, file) {
    const unit = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    for (const node of unit.statements) {
        if (!ts.isClassDeclaration(node) || !node.name) continue
        const decorator = ts.getDecorators(node)?.find(d => /^ccclass(\(|$)/.test(d.expression.getText(unit)))
        if (!decorator) continue
        const name = node.name.text
        const arg = decorator.expression.arguments?.[0]
        const registered = arg && ts.isStringLiteral(arg) ? arg.text : name
        return { source, name, registered, offset: decorator.expression.getStart(unit) + 'ccclass'.length,
            end: decorator.end, defaultExport: node.modifiers?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword) }
    }
    return { source }
}

function migrate(options) {
    check(options.target === 'creator2' && options.source && options.output, 'USAGE', '需要 creator2、--source 和 --output')
    const src = path.resolve(options.source), out = path.resolve(options.output)
    check(entry(src)?.isDirectory() && entry(path.join(src, 'project.json'))?.isFile(), 'MIGRATE_INPUT', '找不到 project.json')
    check(!entry(out), 'PROJECT_EXISTS', '输出已存在，未覆盖 ' + out)
    const root = fs.realpathSync(src)
    let parent = out
    while (!entry(parent)) {
        check(parent !== path.dirname(parent), 'MIGRATE_INPUT', '找不到输出目录所在磁盘')
        parent = path.dirname(parent)
    }
    const rel = path.relative(root, fs.realpathSync(parent))
    check(path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep), 'MIGRATE_INPUT', '输出目录须在原工程外')
    const project = json(path.join(root, 'project.json'))
    check(/^2\.4\.\d+$/.test(project.version), 'PROJECT_VERSION', '仅支持 Creator 2.4.x')
    const runtime = engine(options)
    const ts = tool('typescript')
    const dir = path.join(root, 'assets')
    const list = walk(dir)
    const files = new Set(list)
    const read = name => json(path.join(dir, name))
    const manifest = new Map(), ids = new Map(), meta = new Map(), bindings = [], imports = []
    const data = { frames: {}, clips: {}, ttfs: {}, audio: {}, tables: {}, spines: {}, views: {} }
    const inventory = { sourceVersion: project.version, views: [], components: {}, scripts: 0, ignored: [], warnings: [] }
    const aliases = Object.create(null), scenes = Object.create(null)
    function put(name, value) {
        check(!manifest.has(name), 'MIGRATE_CONFLICT', '输出路径冲突 ' + name)
        manifest.set(name, value)
    }
    function asset(id, name) {
        check(id && !ids.has(id) && (!meta.has(id) || meta.get(id).name === name), 'MIGRATE_META', '缺失或重复的资源 UUID · ' + name)
        ids.set(id, name)
        if (name.startsWith('resources/')) {
            const key = keyOf(name.slice(10))
            ;(aliases[key] ??= []).push(name)
        }
    }
    for (const name of list) {
        if (name.endsWith('.meta')) continue
        check(files.has(name + '.meta'), 'MIGRATE_META', '缺少 ' + name + '.meta')
        const m = read(name + '.meta')
        check(m.uuid && !meta.has(m.uuid), 'MIGRATE_META', '缺失或重复 UUID · ' + name)
        meta.set(m.uuid, { name, m })
    }
    // 脚本副本也会在打包时执行。同名文件持有字符串查找入口，其他副本保留自己的 UUID。
    const parsed = new Map(), owners = new Map()
    for (const { name } of meta.values()) {
        if (!name.endsWith('.ts')) continue
        const c = component(ts, text(path.join(dir, name)), name)
        parsed.set(name, c)
        if (!c.name) continue
        if (!owners.has(c.registered) || path.posix.basename(name, '.ts') === c.registered)
            owners.set(c.registered, name)
    }
    const scripts = new Map(), effects = new Map()
    for (const [id, { name, m }] of meta) {
        const file = path.join(dir, name)
        if (name.endsWith('.ts')) {
            const c = parsed.get(name)
            if (c.name) {
                const duplicate = owners.get(c.registered) !== name
                const registered = duplicate ? c.registered + '_' + scriptId(id) : c.registered
                if (duplicate) inventory.warnings.push('重名组件已独立注册 · ' + name + ' → ' + registered)
                c.source = c.source.slice(0, c.offset) + '(' + quote(registered) + ')' + c.source.slice(c.end)
            }
            put('src/game/' + name, c.source)
            inventory.scripts++
            if (c.name) {
                const tag = 'Script' + scripts.size
                const key = scriptId(id)
                scripts.set(key, c.name)
                imports.push('import ' + (c.defaultExport ? tag : '{ ' + c.name + ' as ' + tag + ' }') +
                    ' from ' + quote('./game/' + name.slice(0, -3)))
                bindings.push('    [' + quote(key) + ', ' + tag + ']')
            }
        } else if (/\.(png|jpg)$/.test(name)) {
            put(media(name), fs.readFileSync(file))
            const entries = Object.values(m.subMetas || {}).filter(a => a.importer === 'sprite-frame')
            check(entries.length <= 1, 'MIGRATE_FRAME', '暂不支持一图多帧 ' + name)
            const f = entries[0]
            const frame = data.frames[name] = { file: media(name) }
            if (f) {
                asset(f.uuid, name)
                if (f.width && f.height) Object.assign(frame, {
                    rect: [f.trimX, f.trimY, f.width, f.height], offset: [f.offsetX, f.offsetY],
                    rotated: !!f.rotated, size: [f.rawWidth, f.rawHeight],
                    edges: [f.borderLeft, f.borderTop, f.borderRight, f.borderBottom]
                })
            }
        } else if (/\.(wav|mp3|json|ttf)$/i.test(name)) {
            asset(id, name)
            put(media(name), fs.readFileSync(file))
            if (m.importer === 'spine') {
                const atlasName = keyOf(name) + '.atlas'
                check(files.has(atlasName), 'MIGRATE_SPINE', '找不到图集 ' + atlasName)
                const atlas = text(path.join(dir, atlasName))
                const pages = m.textures.map(uuid => {
                    const file = meta.get(uuid)?.name
                    check(file && atlas.includes(path.posix.basename(file)), 'MIGRATE_SPINE', '图集纹理缺失 ' + name)
                    return { file: media(file), name: path.posix.basename(file) }
                })
                data.spines[name] = { file: media(name), atlas, pages, scale: m.scale || 1 }
            } else if (name.toLowerCase().endsWith('.ttf')) data.ttfs[name] = { family: 'creator-' + id, file: media(name) }
            else if (name.endsWith('.json')) data.tables[name] = media(name)
            else data.audio[name] = media(name)
        } else if (/\.(anim|fire|prefab)$/.test(name)) asset(id, name)
        else if (name.endsWith('.manifest')) {
            ids.set(id, null)
            inventory.ignored.push(name)
        } else if (/\.(effect|mtl)$/.test(name)) {
            put('materials/' + name, fs.readFileSync(file))
            if (name.endsWith('.mtl')) {
                const material = read(name)
                const effect = meta.get(material._effectAsset?.__uuid__)?.name
                const fragment = effect?.endsWith('.effect') && spriteFragment(text(path.join(dir, effect)), material)
                if (fragment) effects.set(id, fragment)
                else inventory.warnings.push('保留原文件，未转换自定义材质 · ' + name)
            }
        } else if (!/\.(pac|atlas|md)$/.test(name)) inventory.ignored.push(name)
    }
    const builtin = { a23235d1: 'white', '67e68bc9': 'track', '88e79fd5': 'panel', '9bbda31e': 'panel',
        ff0e91c7: 'toggle', f0048c10: 'button', e9ec654c: 'pressed', '29158224': 'disabled', e7aba14b: 'check' }
    function ref(id) {
        if (ids.has(id)) return ids.get(id) === null ? null : { asset: ids.get(id) }
        const name = builtin[id.slice(0, 8)]
        check(name, 'MIGRATE_ASSET', '无法解析的资源 ' + (meta.get(id)?.name || id))
        return { asset: 'builtin/' + name }
    }
    const settings = path.join(root, 'settings')
    check(entry(settings)?.isDirectory(), 'MIGRATE_INPUT', '缺少 settings')
    const setting = name => entry(path.join(settings, name)) ? json(path.join(settings, name)) : {}
    const start = setting('builder.json').startScene || setting('project.json')['start-scene']
    let first, resolution
    const entries = []
    for (const [id, { name }] of meta) {
        if (name.endsWith('.anim')) {
            const a = read(name)
            data.clips[name] = { name: a._name, _duration: a._duration, sample: a.sample, speed: a.speed,
                wrapMode: a.wrapMode, curveData: encode(a.curveData, ref), events: encode(a.events || [], ref) }
        }
        if (!/\.(fire|prefab)$/.test(name)) continue
        const tree = read(name)
        const index = entries.length
        const file = 'views/' + keyOf(name)
        const result = convertTree(name, tree, ref, scripts, inventory.components, effects)
        put('src/' + file + '.tsx', result.source)
        imports.push('import View' + index + ' from ' + quote('./' + file))
        entries.push('    ' + quote(name) + ': View' + index)
        data.views[name] = {}
        inventory.views.push({ key: name, file: 'src/' + file + '.tsx', count: result.count, name: result.name,
            sha256: sha(result.source), clicks: tree.filter(c => c?.__type__ === 'cc.ClickEvent').length })
        if (name.endsWith('.fire')) {
            check(!scenes[result.name], 'MIGRATE_SCENE', '场景重名 ' + result.name)
            scenes[result.name] = name
            if (start === id || !start && !first) {
                first = result.name
                resolution = tree.find(v => v.__type__ === 'cc.Canvas')?._designResolution
            }
        }
    }
    check(first, 'MIGRATE_SCENE', '找不到启动场景')
    const width = resolution?.width || 960, height = resolution?.height || 640
    const scale = Math.min(1, 844 / height, 1280 / width)
    const viewport = { width: Math.round(width * scale), height: Math.round(height * scale) }
    inventory.spriteMaterials = effects.size
    inventory.start = first
    inventory.assets = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Object.keys(v).length]))
    put('src/main.ts', imports.join('\n') + '\nimport { launch } from "./launch"\n\nlaunch({\n' +
        '  views: {\n' + entries.join(',\n') + '\n  },\n  scripts: [\n' + bindings.join(',\n') + '\n  ],\n' +
        '  scenes: ' + quote(scenes) + ',\n  start: ' + quote(first) + ',\n  aliases: ' + quote(aliases) + '\n})\n')
    const dts = path.join(root, 'creator.d.ts')
    check(entry(dts)?.isFile(), 'MIGRATE_TYPES', '需要工程的 creator.d.ts')
    // Creator 导出的 Layout 枚举在部分版本中全被写成 0，按 2.4.15 CCLayout 的顺序补齐。
    const types = text(dts).replace(/namespace Layout\s*\{[^{}]*enum (?:Type|ResizeMode|AxisDirection|VerticalDirection|HorizontalDirection)\s*\{[^}]+\}/g, block => {
        let i = 0
        return block.replace(/(\b[A-Z_]+\s*=\s*)0\b/g, (_, lead) => lead + i++)
    })
    put('src/creator.d.ts', types)
    put('src/compat.d.ts', text(path.join(__dirname, 'creator2', 'compat.d.ts')))
    for (const name of ['launch.ts', 'play.mjs']) {
        put(name.endsWith('.ts') ? 'src/' + name : 'tests/' + name, text(path.join(__dirname, 'creator2', name)))
    }
    const html = text(path.join(home, 'templates/portrait/index.html'))
        .replace('width="750" height="1334"', 'width="' + width + '" height="' + height + '"')
        .replace('56.222vh', (100 * width / height).toFixed(4) + 'vh')
        .replace('点亮北斗', () => (project.name || first).replace(/[<&>]/g, ''))
        .replace('正在载入星图', '正在载入游戏')
    put('index.html', html)
    put('public/catalog.json', quote(data) + '\n')
    const writeJSON = (file, data) => put(file, quote(data, null, 2) + '\n')
    for (const [file, content] of require('./agent-kit.cjs').pack({creator2:true})) put(file, content)
    writeJSON('inventory.json', inventory)
    writeJSON('cocos.json', { format: 1, engine: { version: runtime.version, sha256: runtime.sha256 },
        runtime: 'builtin-web', creator2: true, viewport, catalog: 'public/catalog.json', allowCircularImports: true })
    writeJSON('tsconfig.json', { compilerOptions: { target: 'ES2020', lib: ['ES2022', 'DOM'], module: 'ESNext',
        moduleResolution: 'Bundler', experimentalDecorators: true, useDefineForClassFields: false,
        skipLibCheck: true, strict: false, jsx: 'react-jsx', jsxImportSource: '@cocos/runtime' },
        include: ['src/**/*.ts', 'src/**/*.tsx'] })
    put('.gitignore', '/dist/\n/.cocos/\n/node_modules/\n')
    if (options.engine || process.env.COCOS_ENGINE_JS) writeJSON('.cocos/engine.json', { file: runtime.file })
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.mkdirSync(out)
    fs.mkdirSync(path.join(out, 'assets'))
    for (const [name, bytes] of manifest) {
        const dest = path.resolve(out, name)
        check(dest.startsWith(out + path.sep), 'UNSAFE_PATH', '迁移路径越界')
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.writeFileSync(dest, bytes, { flag: 'wx' })
    }
    return { project: out, start: first, scripts: inventory.scripts, assets: inventory.assets, warnings: inventory.warnings,
        message: '已迁移 ' + inventory.scripts + ' 份脚本和 ' + entries.length + ' 棵视图 · ' + out }
}

module.exports = { migrate }
