import { jsx, type Element } from '../jsx-runtime'
import { distanceMaterial, spriteMaterial } from './material'
import { observeNode } from '../instances'

interface Part {
    slot?: number
    type: string
    props?: Record<string, unknown>
    fragment?: string
}
export interface PieceProps {
    slot?: number
    name: string
    size: [number, number]
    at?: [number, number, number]
    anchor?: [number, number]
    scale?: [number, number]
    angle?: number
    opacity?: number
    tint?: [number, number, number]
    active?: boolean
    children?: Element | Element[]
    parts?: Part[]
}

export function Piece(props: PieceProps) { return jsx(Piece, props) }
type Assets = ReadonlyMap<string, cc.Asset>
type Slots = Map<number, cc.Node | cc.Component>

// Cocos 组件交叉引用只在当前视图内有效，动画曲线与视图共享资源引用。
export function resolve(value: any, assets: Assets, slots?: Slots): any {
    if (!value || typeof value !== 'object') return value
    if (Array.isArray(value)) return value.map(v => resolve(v, assets, slots))
    if ('asset' in value) {
        const ref = assets.get(value.asset)
        if (!ref) throw new Error('资源未注册 ' + value.asset)
        return ref
    }
    if ('slot' in value) {
        const ref = slots?.get(value.slot)
        if (!ref) throw new Error('节点或组件未注册 ' + value.slot)
        return ref
    }
    if (value.rgba) return cc.color(value.rgba[0], value.rgba[1], value.rgba[2], value.rgba[3])
    if (value.xy) return cc.v2(value.xy[0], value.xy[1])
    if (value.xyz) return cc.v3(value.xyz[0], value.xyz[1], value.xyz[2])
    if (value.rect2d) return (cc as any).rect(...value.rect2d)
    if (value.clickEvent) {
        const event = new (cc.Component as any).EventHandler()
        return Object.assign(event, resolve(value.clickEvent, assets, slots))
    }
    if (value.wh) return cc.size(value.wh[0], value.wh[1])
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, assets, slots)]))
}

function mount(tree: Element, assets: Assets) {
    const slots: Slots = new Map()
    const pending: [cc.Component, Part, string][] = []
    function bind(slot: number | undefined, item: cc.Node | cc.Component, path: string) {
        if (slot === undefined) return
        if (!Number.isSafeInteger(slot) || slots.has(slot)) throw new Error(path + ' · slot 重复或无效 ' + slot)
        slots.set(slot, item)
    }
    let root: cc.Node | undefined
    function create(element: Element, path: string, parent?: cc.Node) {
        if (element.type !== Piece) throw new Error(path + ' · 视图需要 Piece 节点')
        const props = element.props as PieceProps
        const here = path + '/' + props.name
        const node = new cc.Node(props.name)
        if (parent) node.parent = parent
        else root = node
        bind(props.slot, node, here)
        node.setContentSize(...props.size)
        if (props.at) node.setPosition(cc.v3(...props.at))
        if (props.anchor) node.setAnchorPoint(...props.anchor)
        if (props.scale) node.setScale(...props.scale)
        if (props.angle) node.angle = props.angle
        if (props.opacity !== undefined) node.opacity = props.opacity
        if (props.tint) node.color = cc.color(...props.tint)
        node.active = props.active !== false
        for (const part of props.parts || []) {
            const type = part.type === 'LabelSDF' ? 'Label' : part.type
            const ctor = type.startsWith('script:') ? (cc as any).js._getClassById(type.slice(7))
                : type === 'sp.Skeleton' ? (globalThis as any).sp?.Skeleton
                : Object.hasOwn(cc, type) ? (cc as any)[type] : undefined
            if (!(ctor?.prototype instanceof cc.Component)) {
                throw new Error(here + ' · 缺少 Cocos 组件 ' + type)
            }
            const component = node.addComponent(ctor) as cc.Component
            if (!component) throw new Error(here + ' · 无法创建 ' + type)
            bind(part.slot, component, here)
            pending.push([component, part, here])
        }
        if (element.source) {
            const type = node.getComponent(cc.Button) ? 'Button' : node.getComponent(cc.Label) ? 'Label' : 'Node'
            observeNode(element, type, here, node)
        }
        const children = props.children
        if (children) for (const child of Array.isArray(children) ? children : [children]) {
            create(child, here, node)
        }
        return node
    }

    try {
        const result = create(tree, '')
        for (const [component, part, path] of pending) {
            try {
                const data = resolve(part.props ?? {}, assets, slots)
                if (part.type === 'LabelSDF' && cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) {
                    data._materials = [distanceMaterial(data)]
                }
                if (part.fragment && cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) {
                    data._materials = [spriteMaterial(part.fragment)]
                }
                if (part.type === 'sp.Skeleton' && cc.game.renderType !== cc.game.RENDER_TYPE_WEBGL) {
                    // 共享缓存保存的是 WebGL 顶点。Canvas 需要每个实例实时计算的骨骼。
                    data._preCacheMode = data._cacheMode = data._N$_defaultCacheMode = 0
                }
                Object.assign(component, data)
            } catch (error) {
                throw new Error(path + ' · ' + part.type + ' · ' + String(error))
            }
        }
        return result
    } catch (error) {
        root?.destroy()
        throw error
    }
}

// cc.instantiate 每次构造独立的节点树。只定制单个资源，不改引擎原型。
export function template(view: () => Element, assets: Assets = new Map()) {
    const tree = view()
    const prefab = new cc.Prefab()
    prefab.name = (tree.props as PieceProps).name
    prefab.data = new cc.Node(prefab.name)
    Object.defineProperty(prefab, '_instantiate', { value: () => mount(tree, assets) })
    return prefab
}
