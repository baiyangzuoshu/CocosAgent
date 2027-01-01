export interface NodeRef { current: cc.Node | null }
export const createRef = (): NodeRef => ({ current: null })

type Cleanup = () => void
type Mount = (root: cc.Node) => void | Cleanup
type Update = (dt: number) => void
type Hooks = { mounts: Mount[], updates: Update[], cleanups: Cleanup[] }

let rendering: Hooks | undefined
function scope(): Hooks {
    if (!rendering) throw new Error('生命周期函数只能在函数组件执行期间注册')
    return rendering
}

export function onMount(callback: Mount) { scope().mounts.push(callback) }
export function onUpdate(callback: Update) { scope().updates.push(callback) }
export function onDestroy(callback: Cleanup) { scope().cleanups.push(callback) }

export function render<T>(hooks: Hooks, create: () => T): T {
    const previous = rendering
    rendering = hooks
    try {
        return create()
    } finally {
        rendering = previous
    }
}

export function createHooks(): Hooks {
    return { mounts: [], updates: [], cleanups: [] }
}
