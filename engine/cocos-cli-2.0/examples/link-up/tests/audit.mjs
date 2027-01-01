// 不需要编辑器。可选参数是原项目的 assets 路径，仅做逐字节比对。
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
const root = fileURLToPath(new URL('../', import.meta.url))
const source = process.argv[2] && resolve(process.argv[2])
const read = file => readFileSync(join(root, file))
const json = file => JSON.parse(read(file).toString('utf8').replace(/^\uFEFF/, ''))
const list = dir => readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(dir.length + 1).replaceAll('\\', '/'))
const inventory = json('inventory.json')
const catalog = json('public/catalog.json')
const keys = new Set([...Object.keys(catalog.frames), ...Object.keys(catalog.clips), ...Object.keys(catalog.fonts),
    ...Object.keys(inventory.builtins).map(k => 'builtin/' + k), ...Object.keys(catalog.ttfs), ...Object.keys(catalog.atlases)])
const paths = ['assets', 'public', 'src'].flatMap(dir => list(join(root, dir)).map(x => dir + '/' + x))
assert.ok(!paths.some(p => /\.(meta|prefab|fire)$/.test(p)))
const media = paths.filter(p => !p.startsWith('src/') && p !== 'public/catalog.json')
for (const kind of ['frames', 'clips', 'fonts', 'audio', 'tables']) {
    assert.equal(Object.keys(catalog[kind]).length, inventory[kind], kind)
}
for (const item of [...Object.values(catalog.frames), ...Object.values(catalog.fonts)]) assert.ok(media.includes(item.file), item.file)
for (const path of [...Object.values(catalog.audio), ...Object.values(catalog.tables)]) assert.ok(media.includes(path), path)
const atlas = catalog.atlases['Block/lianliankan']
assert.equal(Object.keys(atlas).length, inventory.atlas)
for (const asset of Object.values(atlas)) assert.ok(asset in catalog.frames, asset)
for (const font of Object.values(catalog.ttfs)) assert.ok(media.includes(font.file), font.file)
function refs(value) {
    if (!value || typeof value !== 'object') return
    if (value.asset) assert.ok(keys.has(value.asset), value.asset)
    for (const child of Object.values(value)) refs(child)
}
refs(catalog.clips)
let nodes = 0
const components = {}
for (const view of inventory.views) {
    const text = read('src/views/' + view.key + '.tsx').toString()
    assert.equal((text.match(/<Piece /g) || []).length, view.count)
    nodes += view.count
    for (const [, parts] of text.matchAll(/parts=\{(\[.*?\])\}(?: |\/|>)/g)) {
        const records = JSON.parse(parts)
        refs(records)
        for (const part of records) components[part.type] = (components[part.type] || 0) + 1
    }
}
assert.deepEqual(components, inventory.components)
const stages = json(catalog.tables['Tables/json/tbmap'])
const plans = json(catalog.tables['Tables/json/tbplan'])
const planById = new Map(plans.map(p => [p.id, p]))
const stagePlans = stages.flatMap(s => s.randomID.split(',').map(Number))
for (const id of stagePlans) assert.ok(planById.has(id), '缺少方案 ' + id)
const exceptions = [], fixed = [], dirs = new Set(), local = new Set()
for (const [key, path] of Object.entries(catalog.tables)) {
    if (!key.startsWith('Tables/map/')) continue
    const map = json(path)
    assert.equal(key, 'Tables/map/' + map.id)
    const plan = planById.get(map.id)
    assert.ok(plan)
    local.add(map.id)
    dirs.add(map.dirction)
    const occupied = new Set()
    for (const item of map.items) {
        assert.ok(item.x >= 0 && item.x < map.width && item.y >= 0 && item.y < map.height)
        if (item.type !== 1005 && item.type !== 1008) occupied.add(item.y * map.width + item.x)
    }
    const spaces = map.width * map.height - occupied.size
    const tiles = Array.from({ length: 8 }, (_, i) => 2 * (i + 1) * plan['block' + (i + 1)]).reduce((a, b) => a + b)
    if (!spaces) fixed.push(map.id)
    else if (spaces !== tiles) exceptions.push({ id: map.id, spaces, tiles })
}
const report = {
    source: inventory.source, views: inventory.views.length, gui: inventory.views.filter(v => v.key.startsWith('GUI/')).length,
    nodes, components, audio: inventory.audio, media: media.length, localMaps: local.size, stages: stages.length,
    plans: plans.length, directions: [...dirs].sort((a,b) => a-b), fixed, exceptions,
    stagesWithoutLocalMap: stages.filter(s => s.randomID.split(',').some(p => !local.has(+p))).length
}
if (source) {
    assert.ok(existsSync(join(source, 'BundleLLK')))
    const files = list(source)
    const originals = files.filter(f => /\.(png|jpg|mp3|ttf|json)$/i.test(f))
    assert.equal(media.length, originals.length)
    for (const f of originals) {
        const output = (/\.png$/i.test(f) ? 'assets/' : 'public/') + f
        assert.ok(read(output).equals(readFileSync(join(source, f))), f)
    }
    const prefabs = files.filter(n => n.endsWith('.prefab'))
    assert.equal(prefabs.length, inventory.views.length)
    for (const name of prefabs) {
        const data = JSON.parse(readFileSync(join(source, name), 'utf8').replace(/^\uFEFF/, ''))
        const key = name.replace(/^BundleLLK\//, '').slice(0, -7)
        const view = inventory.views.find(v => v.key === key)
        assert.equal(data.filter(item => item.__type__ === 'cc.Node').length, view.count, key)
        assert.equal(data[data[0].data.__id__]._name, view.name)
        const hierarchy = []
        function visit(slot, depth) {
            const node = data[slot]
            const t = node._trs.array
            hierarchy.push({ slot, depth, name: node._name, size: [node._contentSize.width, node._contentSize.height],
                at: t.slice(0, 3), scale: t.slice(7, 9), anchor: [node._anchorPoint.x, node._anchorPoint.y],
                angle: t[5] ? 360 * Math.atan2(t[5], t[6]) / Math.PI : 0,
                opacity: node._opacity, active: node._active, tint: [node._color.r, node._color.g, node._color.b],
                parts: node._components.map(p => [p.__id__, data[p.__id__].__type__.slice(3)]) })
            for (const child of node._children) visit(child.__id__, depth + 1)
        }
        visit(data[0].data.__id__, 0)
        const lines = read('src/views/' + key + '.tsx').toString().split(/\r?\n/).filter(l => l.includes('<Piece '))
        const offset = lines[0].indexOf('<Piece ')
        const extracted = lines.map(line => {
            const depth = (line.indexOf('<Piece ') - offset) / 4
            const props = Object.fromEntries([...line.matchAll(/ (\w+)=\{(.*?)\}(?= \w+=\{| \/>|>)/g)]
                .map(([, k, v]) => [k, JSON.parse(v)]))
            const { slot, name, size, at = [0, 0, 0], scale = [1, 1], anchor = [0.5, 0.5], angle = 0,
                opacity = 255, active = true, tint = [255, 255, 255], parts = [] } = props
            return { slot, depth, name, size, at, scale, anchor, angle, opacity, active, tint,
                parts: parts.map(p => [p.slot, p.type]) }
        })
        for (let i = 0; i < hierarchy.length; i++) assert.deepEqual(extracted[i], hierarchy[i], key + ' / ' + i)
    }
    report.matchedOriginalFiles = originals.length
    report.matchedPrefabTrees = prefabs.length
}
mkdirSync(join(root, '.cocos'), { recursive: true })
writeFileSync(join(root, '.cocos/audit.json'), JSON.stringify(report, null, 2) + '\n')
console.log(report)
