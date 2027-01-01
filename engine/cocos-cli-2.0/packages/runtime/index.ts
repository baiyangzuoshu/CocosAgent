import { gameContext } from './game-context'
export { gameContext, isBundle } from './game-context'
import { configure, type RuntimeOptions } from './cocos'
import { kinds, type NodeProps } from './elements'
import { createHooks, render } from './hooks'
import { Instances } from './instances'
import { Fragment, type Child, type Element, type Key } from './jsx-runtime'

export { ModuleSlot, Scope } from './modules'
export { Keyed } from './keyed'
export type { Module } from './modules'
export { AssetPool } from './assets'
export type { Lease, Catalog } from './assets'
export { signal, computed, batch } from './signals'
export type { Bind, Readable, Signal } from './signals'
export { Scene, Canvas, Node, Sprite, Label, Button } from './elements'
export type { Props, NodeProps, ButtonProps, LabelProps, CanvasProps, SpriteProps, Size } from './elements'
export { createRef, onMount, onUpdate, onDestroy } from './hooks'
export type { NodeRef } from './hooks'
export type { Instance } from './instances'
export type { Element, Key, Child } from './jsx-runtime'
export type { RuntimeOptions } from './cocos'

interface Driver extends cc.Component {
    activate: () => void
    release: () => void
}

const Life = cc.Class<Driver>({
    name: 'CocosTsxLife',
    extends: cc.Component,
    onEnable() { this.activate() },
    onDestroy() { this.release() }
})

gameContext?.defer(() => (cc as any).js.unregisterClass(Life))

function childrenOf(input: Child) {
    const result: Element[] = []
    const keys = new Set<Key>()
    function visit(child: Child) {
        if (child == null || typeof child === 'boolean') return
        if (!('type' in child)) {
            for (const item of child) visit(item)
            return
        }
        if (child.type === Fragment) return visit((child.props as NodeProps).children)
        if (child.key != null) {
            if (keys.has(child.key)) throw new Error('同级 key 重复 · ' + child.key)
            keys.add(child.key)
        }
        result.push(child)
    }
    visit(input)
    return result
}

export interface Mount {
    readonly node: cc.Node
    readonly disposed: boolean
    destroy(): void
}

interface Binding extends Mount {
    owner?: string
    path: string
    children: Set<Binding>
    activate(): void
    release(): void
}

function cleanup(callbacks: Array<() => void>) {
    // 一项用户清理逻辑失败不能阻止后续解绑或资源释放。
    for (const cb of callbacks.reverse()) {
        try { cb() } catch (error) { console.error(error) }
    }
    callbacks.length = 0
}

export function createRuntime(options: RuntimeOptions) {
    const instances = new Instances()
    const bound = new WeakMap<cc.Node, Binding>()
    let launching = false

    // 2.4.15 只在组件已执行 onLoad 时派发 onDestroy。节点首次激活前，
    // 在引擎的延迟销毁步骤后检查存活状态，集合清空即停止监听。
    const waiting = new Set<Binding>()
    function sweep() {
        for (const item of waiting) {
            if (!cc.isValid(item.node, true)) item.release()
        }
    }
    function doneWaiting(item: Binding) {
        if (waiting.delete(item) && !waiting.size) cc.director.off(cc.Director.EVENT_BEFORE_DRAW, sweep)
    }

    // 一个函数组件链共用一个原生根节点。子树未构造完之前不接入活动场景。
    function build(view: Element, parent: Binding | undefined, asScene: boolean, owner = parent?.owner): Binding {
        const hooks = createHooks()
        const releases: Array<() => void> = []
        const children = new Set<Binding>()
        const chain: Element[] = []
        let mounted = false
        let disposed = false
        let node: cc.Node | undefined
        let binding: Binding
        function release() {
            if (disposed) return
            disposed = true
            if (binding) doneWaiting(binding)
            for (const child of children) child.release()
            children.clear()
            if (node) bound.delete(node)
            parent?.children.delete(binding)
            cleanup(hooks.cleanups)
            cleanup(releases)
        }
        function activate() {
            if (mounted || disposed || !node) return
            mounted = true
            doneWaiting(binding)
            for (const mount of hooks.mounts) {
                const stop = mount(node)
                if (stop) hooks.cleanups.push(stop)
            }
            if (hooks.updates.length && !disposed) {
                const update = (dt: number) => {
                    if (!disposed && node && (asScene ? cc.director.getScene() === node : node.activeInHierarchy)) {
                        for (const fn of hooks.updates) fn(dt)
                    }
                }
                const event = cc.Director.EVENT_BEFORE_UPDATE
                cc.director.on(event, update)
                releases.push(() => cc.director.off(event, update))
            }
        }
        try {
            let element = view
            for (;;) {
                if (!element || element.type === Fragment) {
                    throw new Error('组件需要返回一个根节点，Fragment 可用于子节点列表')
                }
                chain.push(element)
                if (kinds.has(element.type)) break
                if (chain.length > 128) throw new Error('函数组件嵌套过深')
                element = render(hooks, () => element.type(element.props as never))
            }
            const kind = kinds.get(element.type)!
            if (asScene !== (kind === 'Scene')) throw new Error('Scene 只能用作 run 的根节点')
            const props: NodeProps = element.props
            const id = props.id ?? kind
            if (!id || id.includes('/')) throw new Error('节点 id 不能为空或包含斜杠')
            const path = parent ? parent.path + '/' + id : id
            node = asScene ? new cc.Scene(id) : new cc.Node(id)
            const root = node
            binding = {
                node: root, owner, path, children, get disposed() { return disposed }, activate, release,
                destroy() {
                    if (disposed) return
                    release()
                    if (cc.isValid(root, true)) root.destroy()
                }
            }
            parent?.children.add(binding)
            bound.set(root, binding)
            for (const item of chain) {
                const name = kinds.get(item.type) ?? item.type.name
                releases.push(instances.register(item, name, path, root, owner))
            }
            configure(root, kind, props, options, cb => releases.push(cb))
            const ref = props.ref
            if (ref) {
                if (ref.current) throw new Error('ref 已被占用 · ' + path)
                ref.current = root
                releases.push(() => { if (ref.current === root) ref.current = null })
            }
            // 2.4.15 Web 在 deprecated.js 中禁用了 Scene.addComponent。
            if (!asScene) {
                const driver = root.addComponent(Life)
                driver.activate = activate
                driver.release = release
                if (!waiting.size) cc.director.on(cc.Director.EVENT_BEFORE_DRAW, sweep)
                waiting.add(binding)
            }
            for (const child of childrenOf(props.children)) build(child, binding, false).node.parent = root
            return binding
        } catch (error) {
            release()
            if (node && cc.isValid(node, true)) node.destroy()
            throw error
        }
    }

    function mount(view: Element, parent: cc.Node, owner?: string): Mount {
        if (!cc.isValid(parent, true)) throw new Error('挂载目标已经销毁')
        const child = build(view, bound.get(parent), false, owner)
        try {
            child.node.parent = parent
            return child
        } catch (err) {
            child.destroy()
            throw err
        }
    }

    function run(view: Element, ready?: () => void) {
        if (launching) throw new Error('场景切换尚未完成')
        const scene = build(view, undefined, true)
        launching = true
        try {
            cc.director.runScene(scene.node, null, () => {
                cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH, scene.release)
                scene.activate()
                cc.director.once(cc.Director.EVENT_BEFORE_DRAW, () => {
                    cc.director.once(cc.Director.EVENT_AFTER_DRAW, () => {
                        launching = false
                        if (!scene.disposed) ready?.()
                    })
                })
            })
        } catch (error) {
            launching = false
            scene.destroy()
            throw error
        }
    }

    return { run, mount, instances, get launching() { return launching } }
}

export type Runtime = ReturnType<typeof createRuntime>
