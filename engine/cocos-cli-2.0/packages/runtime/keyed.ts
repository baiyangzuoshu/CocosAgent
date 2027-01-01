import { Node } from './elements'
import { onMount } from './hooks'
import type { Runtime, Mount } from './index'
import type { Element, Key } from './jsx-runtime'
import type { Readable } from './signals'

// keys 描述顺序和成员，行内可变属性由独立 Signal 持有。
export function Keyed<K extends Key>({ id, runtime, keys, item }: {
    id?: string, runtime: Runtime, keys: Readable<readonly K[]>, item(key: K): Element
}) {
    onMount(host => {
        let rows = new Map<K, Mount>()
        function sync(order: readonly K[]) {
            if (new Set(order).size !== order.length) throw new Error('列表 key 重复')
            const next = new Map<K, Mount>()
            const added: Mount[] = []
            try {
                for (const key of order) {
                    let row = rows.get(key)
                    if (!row || row.disposed) {
                        row = runtime.mount({ ...item(key), key }, host)
                        added.push(row)
                    }
                    next.set(key, row)
                }
            } catch (error) {
                for (const row of added) row.destroy()
                throw error
            }
            for (const [key, row] of rows) if (!next.has(key)) row.destroy()
            let index = 0
            for (const row of next.values()) row.node.setSiblingIndex(index++)
            rows = next
        }
        sync(keys.value)
        const off = keys.subscribe(sync)
        return () => { off(); rows.clear() }
    })
    return Node({ id: id || 'Keyed' })
}
