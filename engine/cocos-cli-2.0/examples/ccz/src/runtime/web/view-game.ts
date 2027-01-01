import { startWebGame, type WebOptions } from './start'

export interface ViewGameOptions<Key extends string> extends Omit<WebOptions, 'mount' | 'snapshot'> {
    resources: {
        prepare: (progress: (percent: number) => void, view: Key) => Promise<void>
        instantiate: (key: Key) => Promise<cc.Node>
    }
    view: NoInfer<Key>
    controller?: new () => cc.Component
    setup?(view: cc.Node): void | Promise<void>
    loading?: string
    snapshot?(view: cc.Node): object
}

// 单根视图项目的启动顺序固定。控制器的 onLoad 在场景激活时才执行。
export function startViewGame<Key extends string>(options: ViewGameOptions<Key>) {
    const { resources, view, controller, loading, setup, snapshot, ...game } = options
    let ui: cc.Node
    let indicator: cc.Node | undefined
    return startWebGame({
        ...game,
        async mount(root, progress) {
            await resources.prepare(progress, view)
            ui = await resources.instantiate(view)
            ui.parent = root
            if (loading !== undefined) {
                let node: cc.Node = ui
                for (const part of loading.split('/')) {
                    const child = part && node.getChildByName(part)
                    if (!child) throw new Error(view + ' · 未找到加载节点 ' + loading)
                    node = child
                }
                indicator = node
            }
            if (controller) ui.addComponent(controller)
            await setup?.(ui)
        },
        snapshot: () => ({
            view: ui.name,
            launching: !!indicator && cc.isValid(indicator, true) && indicator.activeInHierarchy,
            ...snapshot?.(ui)
        })
    })
}
