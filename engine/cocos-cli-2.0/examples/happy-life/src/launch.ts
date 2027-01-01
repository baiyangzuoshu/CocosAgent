import { gameContext, gameTimeout, createResources, startWebGame, installCreatorMaterials } from '@cocos/runtime/web'

interface Project {
    start: string
    scenes: Record<string, string>
    scripts: [string, any][]
    aliases: Record<string, string[]>
    views: Record<string, () => any>
}

export function launch(project: Project) {
    const { scenes, start, scripts, views, aliases } = project
    const resources = createResources({ views })
    if (gameContext?.checkpoint) {
        const slot = gameContext.checkpoint
        gameContext.lifecycle({ exit() {
            const scene = cc.director.getScene()?.name
            if (scene === 'scene_Game') slot.save('village', {scene})
        } })
    }
    const engine = cc as any
    for (const [id, type] of scripts) engine.js._setClassId(id, type)
    function fail(err: Error) {
        if (gameContext?.signal.aborted) return
        const status = document.getElementById('status')
        status.hidden = false
        status.dataset.error = 'true'
        status.textContent = '无法载入场景 · ' + err.message
        console.error(err)
    }
    async function open(name: string, callback?: Function) {
        const key = scenes[name]
        if (!key) throw Error('未注册的场景 ' + name)
        const root = await resources.instantiate(key)
        if (gameContext?.signal.aborted) { root.destroy(); return }
        const scene = new cc.Scene(name)
        for (const node of root.children.slice()) node.parent = scene
        root.destroy()
        cc.director.runScene(scene, null, () => callback?.(null, scene))
    }
    function install() {
        if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) installCreatorMaterials()
        const originalRelease = engine.assetManager.releaseAsset
        const originalScene = engine.director.loadScene
        const bundle = new engine.AssetManager.Bundle()
        gameContext?.defer(() => {
            engine.assetManager.releaseAsset = originalRelease
            engine.director.loadScene = originalScene
            if (engine.assetManager.getBundle('resources')===bundle) engine.assetManager.removeBundle(bundle)
        })
        bundle.init({ name: 'resources', paths: {}, uuids: [] })
        async function get(path: string, type: any, dir: boolean) {
            const keys = aliases[path.replace(/^\//, '')] || []
            for (const key of keys) {
                const value = await resources.asset(key)
                if (!type || value instanceof type) {
                    return value
                }
            }
            if (!dir) throw Error('找不到资源 ' + path)
        }
        function load(dir: boolean, path: string | string[], ...args: any[]) {
            const callback = args.pop()
            const type = args[0] === cc.Asset || args[0]?.prototype instanceof cc.Asset ? args[0] : null
            const progress = args[type ? 1 : 0]
            const prefix = String(path).replace(/^\/+|\/+$/g, '')
            const names = dir ? Object.keys(aliases).filter(k => !prefix || k.startsWith(prefix + '/'))
                : Array.isArray(path) ? path : [path]
            Promise.all(names.map(key => get(key, type, dir))).then(results => {
                if (gameContext?.signal.aborted) return
                const items = results.filter(Boolean)
                if (typeof progress === 'function') items.forEach((value, i) => progress(i + 1, items.length, value))
                callback?.(null, dir || Array.isArray(path) ? items : items[0])
            }, err => {
                if (gameContext?.signal.aborted) return
                console.error(err.message)
                callback?.(err)
            })
        }
        bundle.load = load.bind(null, false)
        bundle.loadDir = load.bind(null, true)
        // 此目录在游戏会话内持有资源，场景切换不能释放仍被预制件引用的贴图。
        bundle.release = () => {}
        const release = cc.assetManager.releaseAsset.bind(cc.assetManager)
        engine.assetManager.releaseAsset = (a: cc.Asset) => {
            if (!resources.owns(a)) release(a)
        }
        engine.director.loadScene = (name: string, callback?: Function) => {
            open(name, callback).catch(fail)
            return !!scenes[name]
        }
    }
    startWebGame({
        scene: 'Bootstrap', ready: ['Canvas/Node2/Button'],
        async mount(_, progress) {
            await resources.prepare()
            await resources.preload((n, total) => progress(total ? Math.floor(100*n/total) : 100))
            install()
            cc.director.once(cc.Director.EVENT_AFTER_SCENE_LAUNCH, () => {
                gameTimeout(() => open(start).catch(fail), 0)
            })
        },
        snapshot: () => ({ scene: cc.director.getScene()?.name })
    })
}
