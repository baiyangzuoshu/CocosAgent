// 依赖只在有观察者时持有。先向整张依赖图标脏，再执行最终的属性写入。
export interface Readable<T> {
    readonly value: T
    readonly subscribers: number
    subscribe(listener: (value: T) => void): () => void
}
export interface Signal<T> extends Readable<T> { value: T }
export type Bind<T> = T | Readable<T>
type Job = () => void
type Source = { watch: (job: Job) => Job }
let tracking: ((input: Source) => void) | undefined
let depth = 0
const pending = new Set<Job>()

export function batch<T>(action: () => T): T {
    depth++
    try {
        return action()
    } finally {
        if (!--depth) {
            const errors: unknown[] = []
            depth++
            try {
                let rounds = 0
                while (pending.size) {
                    if (++rounds > 1000) throw new Error('Signal 循环写入')
                    for (const job of Array.from(pending)) {
                        if (!pending.delete(job)) continue
                        try { job() } catch (e) { errors.push(e) }
                    }
                }
            } finally {
                pending.clear()
                depth--
            }
            if (errors.length) throw errors[0]
        }
    }
}

function observable<T>(read: () => T, reset?: Job, guard?: Job) {
    const watchers = new Set<Job>()
    const source: Source = {
        watch(job) {
            watchers.add(job)
            return () => {
                if (watchers.delete(job) && !watchers.size) reset?.()
            }
        }
    }
    return {
        get value() { guard?.(); tracking?.(source); return read() },
        get subscribers() { return watchers.size },
        notify() { for (const job of watchers) job() },
        subscribe(listener: (value: T) => void) {
            let last: T
            const flush = () => {
                const next = read()
                if (!Object.is(last, next)) listener(last = next)
            }
            const detach = source.watch(() => pending.add(flush))
            try { last = read() } catch (error) { detach(); throw error }
            return () => { pending.delete(flush); detach() }
        }
    }
}

export function signal<T>(initial: T): Signal<T> {
    let current = initial
    const state = observable(() => current)
    return {
        get value() { return state.value },
        get subscribers() { return state.subscribers },
        subscribe: state.subscribe,
        set value(value: T) {
            if (tracking) throw new Error('computed 内禁止写入')
            if (Object.is(current, value)) return
            current = value
            batch(state.notify)
        }
    }
}

export function computed<T>(derive: () => T): Readable<T> {
    let cached: T, dirty = true, evaluating = false
    const deps = new Map<Source, Job>()
    function invalidate() {
        dirty = true
        state.notify()
    }
    function reset() {
        dirty = true
        for (const stop of deps.values()) stop()
        deps.clear()
    }
    function read(): T {
        if (evaluating) throw new Error('computed 循环依赖')
        if (!dirty) return cached
        const outer = tracking
        const inputs = new Set<Source>()
        evaluating = true
        tracking = source => {
            inputs.add(source)
            if (state.subscribers && !deps.has(source)) deps.set(source, source.watch(invalidate))
        }
        try {
            cached = derive()
            if (state.subscribers) {
                for (const [source, stop] of deps) {
                    if (!inputs.has(source)) { stop(); deps.delete(source) }
                }
                dirty = false
            }
            return cached
        } finally {
            tracking = outer
            evaluating = false
        }
    }
    const state = observable(read, reset, () => {
        if (evaluating) throw new Error('computed 循环依赖')
    })
    return state
}
