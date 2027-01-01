'use strict'
const path = require('node:path')
const fs = require('node:fs')
const { check, walk, json, sha } = require('./common.cjs')
const { size } = require('./png.cjs')

function valid(ok, message) { check(ok, 'ASSET_CATALOG', message) }
const record = value => value && typeof value === 'object' && !Array.isArray(value)
const tuple = (v, length) => Array.isArray(v) && v.length === length && v.every(Number.isFinite)

// 只解析工程内已有的静态文件。绝不按目录里的任意字符串读取磁盘或访问远程 URL。
function catalogReport(root, file, png, refs) {
    const media = new Set([...png.keys(), ...walk(path.join(root, 'public'), 'public/')])
    valid(media.has(file) && /^public\/.+\.json$/i.test(file), '资源目录应为 public 下的 JSON · ' + file)
    media.delete(file)
    const data = json(path.join(root, file))
    const kinds = ['frames', 'fonts', 'ttfs', 'clips', 'atlases', 'tables', 'audio']
    if (record(data) && data.spines) kinds.push('spines')
    if (record(data) && data.views) kinds.push('views')
    valid(record(data) && Object.keys(data).every(k => kinds.includes(k)), file + ' 包含未知的资源分类')
    const keys = new Map(), deps = new Map(), dimensions = new Map(), counts = {}
    function dependency(id, name, ext) {
        valid(media.has(name) && ext.test(name), id + ' 引用了缺失或类型不符的文件 ' + name)
        if (!deps.has(name)) deps.set(name, [])
        deps.get(name).push(id)
    }
    function visit(value, from) {
        if (!value || typeof value !== 'object') return
        if (typeof value.asset === 'string') refs.push([value.asset, from])
        else for (const child of Object.values(value)) visit(child, from)
    }
    for (const kind of kinds) {
        const group = Object.hasOwn(data, kind) ? data[kind] : {}
        valid(record(group), kind + ' 需要资源键到描述的映射')
        counts[kind] = Object.keys(group).length
        for (const [key, spec] of Object.entries(group)) {
            valid(key && !key.startsWith('builtin/') && !keys.has(key), '资源键冲突或无效 ' + key)
            keys.set(key, kind)
            if (kind === 'tables' || kind === 'audio') {
                dependency(key, spec, kind === 'tables' ? /\.json$/i : /\.(mp3|wav)$/i)
                if (kind === 'tables') json(path.join(root, spec))
                continue
            }
            valid(record(spec), key + ' 需要对象描述')
            if (kind === 'views') continue
            if (kind === 'spines') {
                dependency(key, spec.file, /\.json$/i)
                valid(Array.isArray(spec.pages) && spec.pages.length && typeof spec.atlas === 'string', key + ' 缺少 Spine 图集')
                for (const page of spec.pages) dependency(key, page.file, /\.(png|jpg)$/i)
            } else if (kind === 'clips') visit(spec, key)
            else if (kind === 'atlases') {
                for (const [name, id] of Object.entries(spec)) {
                    valid(keys.get(id) === 'frames', key + '#' + name + ' 引用了未知帧 ' + id)
                }
            } else if (kind === 'ttfs') {
                dependency(key, spec.file, /\.ttf$/i)
                valid(typeof spec.family === 'string' && spec.family.trim(), key + ' 缺少字体族名称')
            } else {
                dependency(key, spec.file, /\.(png|jpg)$/i)
                if (kind === 'fonts') {
                    valid(spec.size > 0 && spec.height > 0 && Array.isArray(spec.chars) &&
                        spec.chars.every(ch => tuple(ch, 8)), key + ' 位图字库描述无效')
                    continue
                }
                for (const [field, length] of [['size', 2], ['offset', 2], ['edges', 4], ['rect', 4]]) {
                    if (field in spec) valid(tuple(spec[field], length), key + ' 的 ' + field + ' 格式错误')
                }
                if (spec.rect) {
                    const [x, y, w, h] = spec.rect
                    valid(x >= 0 && y >= 0 && w > 0 && h > 0, key + ' 裁剪区域无效')
                    if (png.has(spec.file)) {
                        if (!dimensions.has(spec.file)) dimensions.set(spec.file, size(png.get(spec.file)))
                        const [width, height] = dimensions.get(spec.file)
                        valid(x + (spec.rotated ? h : w) <= width && y + (spec.rotated ? w : h) <= height,
                            key + ' 裁剪越界 · ' + spec.file)
                    }
                }
            }
        }
    }
    for (const [id, from] of refs) {
        valid(keys.has(id) || id.startsWith('builtin/'), from + ' 引用了未知资源 ' + id)
    }
    // 只有显式 asset 分析才需要读取所有文件计算重复内容。
    const report = {
        inspect: data, deps: Object.fromEntries(deps), atlas: data.atlases || {},
        unused: [...media].filter(name => !deps.has(name)).map(name => ({ name, status: 'no-catalog-reference' })),
        analyze: { catalog: file, ...counts, keys: keys.size, files: media.size, referenced: deps.size },
        get duplicate() {
            const groups = new Map()
            for (const name of media) {
                const hash = sha(png.get(name) ?? fs.readFileSync(path.join(root, name)))
                if (!groups.has(hash)) groups.set(hash, [])
                groups.get(hash).push(name)
            }
            return [...groups.values()].filter(group => group.length > 1)
        }
    }
    return report
}
module.exports = { catalogReport }
