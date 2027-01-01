'use strict'
const path = require('node:path')
const { check } = require('../common.cjs')

function encode(value, ref, tree) {
    const convert = v => encode(v, ref, tree)
    if (Array.isArray(value)) return value.map(convert)
    if (!value || typeof value !== 'object') return value
    if (value.__uuid__) return ref(value.__uuid__)
    if (value.__id__ != null) {
        const item = tree?.[value.__id__]
        check(item, 'MIGRATE_SLOT', '找不到序列化对象 ' + value.__id__)
        if (item.__type__ === 'cc.ClickEvent') {
            const { target, _componentId, handler, customEventData, component } = item
            return { clickEvent: { target: convert(target), component, _componentId, handler, customEventData } }
        }
        return { slot: value.__id__ }
    }
    const { r, g, b, a, x, y, z, width, height } = value
    switch (value.__type__) {
        case 'cc.Color': return { rgba: [r, g, b, a] }
        case 'cc.Vec2': return { xy: [x, y] }
        case 'cc.Vec3': return { xyz: [x, y, z] }
        case 'cc.Size': return { wh: [width, height] }
        case 'cc.Rect': return { rect2d: [x, y, width, height] }
    }
    check(!value.__type__, 'MIGRATE_VALUE', '不支持的序列化值 ' + value.__type__)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v)]))
}

const omitted = new Set(['__type__', 'node', '_name', '_id', '_objFlags', '_materials', '_normalMaterial', '_grayMaterial'])
function convertTree(file, tree, ref, scripts, counts, effects) {
    const scene = file.endsWith('.fire')
    const root = (scene ? tree[0].scene : tree[0].data).__id__
    const name = scene ? path.basename(file, '.fire') : tree[root]._name
    const visited = new Set()
    function node(slot, depth) {
        const n = tree[slot]
        check(n && ['cc.Node','cc.Scene'].includes(n.__type__) && !visited.has(slot),
            'MIGRATE_NODE', file + ' 节点引用异常 ' + slot)
        visited.add(slot)
        const t = n._trs?.array ?? [0,0,0,0,0,0,1,1,1,1]
        const props = { slot, name: slot === root ? name : n._name, size: [n._contentSize.width, n._contentSize.height] }
        if (t[0] || t[1] || t[2]) props.at = t.slice(0, 3)
        if (t[7] !== 1 || t[8] !== 1) props.scale = [t[7], t[8]]
        if (t[5]) props.angle = 360 * Math.atan2(t[5], t[6]) / Math.PI
        if (n._anchorPoint.x !== 0.5 || n._anchorPoint.y !== 0.5) props.anchor = [n._anchorPoint.x, n._anchorPoint.y]
        if (n._opacity !== 255) props.opacity = n._opacity
        if ([n._color.r,n._color.g,n._color.b].some(c => c !== 255)) props.tint = [n._color.r,n._color.g,n._color.b]
        if (n._active === false && n.__type__ !== 'cc.Scene') props.active = false
        if (n._components.length) props.parts = n._components.map(link => {
            const c = tree[link.__id__], key = c.__type__
            const custom = scripts.get(key)
            check(custom || key.startsWith('cc.') || key === 'sp.Skeleton', 'MIGRATE_COMPONENT', file + ' 缺少组件 ' + key)
            const type = custom ? 'script:' + key : key.replace(/^cc\./, '')
            counts[custom || type] = (counts[custom || type] || 0) + 1
            const fields = {}
            for (const [k, value] of Object.entries(c)) {
                if (omitted.has(k) || k === '_enabled' && value === true || Object.hasOwn(c, '_N$' + k)) continue
                // CLI 材质使用 transparent 阶段，保留源相机其余阶段位。
                fields[k] = type === 'Camera' && k === '_renderStages' ? value | 2 : encode(value, ref, tree)
            }
            const fragment = type === 'Sprite' ? effects.get(c._materials?.[0]?.__uuid__) : undefined
            return { type, slot: link.__id__, props: fields, fragment }
        })
        const prefix = '    '.repeat(depth)
        const tag = prefix + '<Piece ' + Object.entries(props).map(([k, v]) => k + '={' + JSON.stringify(v) + '}').join(' ')
        if (!n._children.length) return tag + ' />'
        return tag + '>\n' + n._children.map(c => node(c.__id__, depth + 1)).join('\n') + '\n' + prefix + '</Piece>'
    }
    const source = 'import { Piece } from "@cocos/runtime/web"\n\nexport default function View() {\n    return (\n' +
        node(root, 2) + '\n    )\n}\n'
    const count = visited.size - Number(scene)
    check(count === tree.filter(n => n.__type__ === 'cc.Node').length, 'MIGRATE_NODE', file + ' 有游离节点')
    return { name, source, count }
}
module.exports = { convertTree, encode }
