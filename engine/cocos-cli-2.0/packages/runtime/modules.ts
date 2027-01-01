type Stop = () => void

export class Scope {
    private readonly controller = new AbortController()
    private readonly cleanups: Stop[] = []
    readonly signal = this.controller.signal

    defer(stop: Stop) {
        if (this.signal.aborted) stop()
        else this.cleanups.push(stop)
    }
    close() {
        if (this.signal.aborted) return
        this.controller.abort()
        for (const stop of this.cleanups.reverse()) {
            try { stop() } catch (error) { console.error(error) }
        }
        this.cleanups.length = 0
    }
}

export interface Module {
    onLoad(scope: Scope): void | Promise<void>
    onEnter(root: cc.Node, scope: Scope): void | Promise<void>
    onExit(): void
    onUnload(): void
    state(): object
}

export class ModuleSlot {
    private module?: Module
    private loading?: Scope
    private loaded?: Scope
    private view?: Scope
    private entered = false
    constructor(readonly name: string, private readonly create: () => Module) {}

    async enter(root: cc.Node) {
        if (this.view) throw new Error('模块已进入 · ' + this.name)
        const view = this.view = new Scope()
        try {
            if (!this.module) {
                const loading = this.loading = new Scope()
                const instance = this.create()
                loading.defer(() => instance.onUnload())
                await instance.onLoad(loading)
                loading.signal.throwIfAborted()
                this.module = instance
                this.loaded = loading
                this.loading = undefined
            }
            const instance = this.module
            if (!cc.isValid(root, true)) throw new Error('模块宿主已销毁')
            view.defer(() => instance.onExit())
            await instance.onEnter(root, view)
            view.signal.throwIfAborted()
            this.entered = true
        } catch (error) {
            if (view.signal.aborted) return
            this.exit()
            throw error
        }
    }
    exit() {
        this.entered = false
        const view = this.view, loading = this.loading
        this.view = this.loading = undefined
        view?.close()
        loading?.close()
    }
    unload() {
        this.exit()
        const loaded = this.loaded
        this.module = this.loaded = undefined
        loaded?.close()
    }
    snapshot() {
        const status = this.entered ? 'active' : this.view ? 'entering' : this.loaded ? 'idle' : 'unloaded'
        return { name: this.name, status, state: this.module?.state() }
    }
}
