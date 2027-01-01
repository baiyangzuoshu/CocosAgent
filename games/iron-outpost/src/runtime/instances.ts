import type { Element, Key, Source } from './jsx-runtime'

export interface Instance {
    readonly module?: string
    readonly uid: number
    readonly type: string
    readonly id: string
    readonly path: string
    readonly key?: Key
    readonly source?: Source
}

let nextId = 0
type Observer = (uid: number, describe: () => Instance & { active: boolean }, node: cc.Node) => () => void
let observer: Observer | undefined
export function observe(fn: Observer) { observer = fn }

export function observeNode(element: Element, type: string, path: string, node: cc.Node) {
    if (!observer) return
    const uid = ++nextId
    observer(uid, () => ({
        uid, type, path, key: element.key, id: node.name, source: element.source, active: node.activeInHierarchy
    }), node)
}

export class Instances {
    private live = new Map<number, { data: Instance, node: cc.Node }>()

    register(element: Element, type: string, path: string, node: cc.Node, owner?: string) {
        const uid = ++nextId
        const data: Instance = { uid, type, module: owner, id: node.name, path, key: element.key, source: element.source }
        this.live.set(uid, { data, node })
        const detach = observer?.(uid, () => ({
            ...data, active: node instanceof cc.Scene ? cc.director.getScene() === node : node.activeInHierarchy
        }), node)
        return () => {
            this.live.delete(uid)
            detach?.()
        }
    }

    find(query: Partial<Pick<Instance, 'type' | 'id' | 'key' | 'path'>> = {}): Instance[] {
        const matches: Instance[] = []
        for (const { data } of this.live.values()) {
            if (query.id !== undefined && query.id !== data.id) continue
            if (query.key !== undefined && query.key !== data.key) continue
            if (query.type !== undefined && query.type !== data.type) continue
            if (query.path !== undefined && query.path !== data.path) continue
            matches.push({ ...data })
        }
        return matches
    }

    resolve(uid: number) {
        const node = this.live.get(uid)?.node
        return node && cc.isValid(node, true) ? node : null
    }
}
