// 编译目标的最小边界。独立 Web 使用浏览器默认值，分包由宿主提供一份会话。
export interface GameLifecycle {
    init?(ctx: GameContext): void | Promise<void>
    enter?(): void | Promise<void>
    pause?(): void
    resume?(): void
    exit?(): void | Promise<void>
    destroy?(): void | Promise<void>
}

export interface GameSavePayload {
    progress: unknown
    checkpoint: unknown | null
}

export interface GameContext {
    readonly id: string
    readonly version: string
    lifecycle(hooks: GameLifecycle): void
    exit(): Promise<boolean>
    guard<T extends (...args: any[]) => any>(fn: T): (...args: Parameters<T>) => ReturnType<T> | undefined
    track<T>(work: Promise<T>): Promise<T>
    on(target: object, type: string, fn: (...args: any[]) => void, owner?: object): void
    readonly user?: { readonly id: string, readonly environment: string }
    readonly data?: { kind: string, request(route: string, input: unknown): Promise<unknown> }
    readonly checkpoint?: {
        read(): { schema: number, runId: string, value: any } | null
        migrate(to: number, convert: (from: number, payload: GameSavePayload) => GameSavePayload): boolean
        save(runId: string, value: unknown): boolean
        settle(runId: string, progress: unknown): boolean
        clear(): boolean
        progress(): any
    }
    readonly platform?: {
        exit(): Promise<boolean>
        getMenuButtonRect(): DOMRect
        getSafeArea(): DOMRect
        onResize(fn: (area: DOMRect) => void): void
    }
    readonly signal: AbortSignal
    readonly index?: unknown
    style(css: string): void
    readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
    readonly timeout: typeof window.setTimeout
    readonly clear: typeof window.clearTimeout
    url(path: string): string
    texture(path: string): Promise<cc.Texture2D>
    own<T extends cc.Asset>(asset: T): T
    drop(texture: cc.Texture2D): void
    defer(cleanup: () => unknown): void
    sound(): AudioContext
    effect(id: number): number
    start(options: object): Promise<void>
    readonly mounted?: Promise<void>
}

// Rollup 对 Bundle 目标提供同一模块的宿主绑定。该常量用于编译时裁剪整个启动分支。
export const isBundle: boolean = false
export const gameContext: GameContext | undefined = undefined
