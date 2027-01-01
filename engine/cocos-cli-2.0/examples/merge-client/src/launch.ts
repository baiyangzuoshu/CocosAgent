import { startWebGame, installCreatorMaterials } from '@cocos/runtime/web'

import { installBundles } from './bundle'
import { installCanvasTrail } from './canvas-trail'

interface Project {
    start: string
    scenes: Record<string, string>
    scripts: [string, any][]
    aliases: Record<string, string[]>
    views: Record<string, () => any>
}

export function launch(project: Project) {
    const { scenes, start, scripts, views } = project
    let load: Awaited<ReturnType<typeof installBundles>>
    const engine = cc as any
    for (const [id, type] of scripts) engine.js._setClassId(id, type)
    function fail(err: Error) {
        const status = document.getElementById('status')
        status.hidden = false
        status.dataset.error = 'true'
        status.textContent = '无法载入场景 · ' + err.message
        console.error(err)
    }
    async function open(name: string, callback?: Function) {
        const key = scenes[name]
        if (!key) throw Error('未注册的场景 ' + name)
        const root = cc.instantiate(await load(key) as cc.Prefab)
        const scene = new cc.Scene(name)
        for (const node of root.children.slice()) node.parent = scene
        root.destroy()
        cc.director.runScene(scene, null, () => callback?.(null, scene))
    }
    function install() {
        if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) installCreatorMaterials()
        else installCanvasTrail()
        engine.director.loadScene = (name: string, callback?: Function) => {
            open(name, callback).catch(fail)
            return !!scenes[name]
        }
    }
    startWebGame({
        scene: 'Bootstrap',
        async mount(_, progress) {
            progress(10)
            load = await installBundles(views)
            progress(70)
            await load(scenes[start])
            install()
            progress(100)
            cc.director.once(cc.Director.EVENT_AFTER_SCENE_LAUNCH, () => {
                setTimeout(() => open(start).catch(fail), 0)
            })
        },
        snapshot: () => ({ scene: cc.director.getScene()?.name })
    })
}
