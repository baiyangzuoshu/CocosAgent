import { gameContext, isBundle, AssetPool, type Catalog } from '@cocos/runtime'
import { game } from '../game.config'
import { images } from '../assets.config'
import { harborMaterial } from './material'
import { startGame } from './App'

if (isBundle) {
    const ctx = gameContext!
    ctx.start({ launch: async () => {
        const assets = new AssetPool(ctx.index as Catalog)
        const mat = cc.game.renderType === cc.game.RENDER_TYPE_WEBGL ? harborMaterial().addRef() : null
        if (mat) ctx.defer(() => mat.decRef())
        ctx.defer(await assets.group(Object.values(images),ctx.signal))
        await new Promise<void>(ready => startGame(assets,mat,ready))
    } })
} else standalone()

function standalone() {
    const status = document.querySelector<HTMLElement>('#status')!
    const surface = document.querySelector<HTMLCanvasElement>('#harbor')!
    const timer = setTimeout(() => fail('启动超时'), 20000)
    let failed = false

    function fail(reason: unknown) {
        if (failed) return
        failed = true
        clearTimeout(timer)
        console.error(reason)
        status.dataset.error = 'true'
        status.hidden = false
        status.textContent = '灯塔启动失败 · ' + (reason instanceof Error ? reason.message : String(reason))
    }
    window.addEventListener('error', e => fail(e.error || e.message))
    window.addEventListener('unhandledrejection', e => fail(e.reason))

    function boot() {
        document.title = game.title
        if (typeof cc === 'undefined' || cc.ENGINE_VERSION !== '2.4.15') return fail('需要 2.4.15 引擎')
        const requested = new URLSearchParams(location.search).get('renderer') || 'auto'
        const modes = { auto: 0, canvas: 1, webgl: 2 }
        if (requested !== 'auto' && requested !== 'canvas' && requested !== 'webgl') return fail('未知渲染模式')
        const assets = new AssetPool((window as Window & typeof globalThis & { cocosAssets: Catalog }).cocosAssets)
        let mat: cc.Material | null = null
        let renderMode = modes[requested]
        if (requested !== 'canvas') {
            // 2.4.15 的 Device 在取不到上下文时仍可能读取 GL 扩展。
            // 在同一画布上用引擎的属性预检，成功后由引擎复用该上下文。
            const options = { stencil: true, antialias: cc.macro.ENABLE_WEBGL_ANTIALIAS,
                alpha: cc.macro.ENABLE_TRANSPARENT_CANVAS }
            let supported = false
            try {
                supported = cc.sys.capabilities.opengl && !!(surface.getContext('webgl', options) ||
                    surface.getContext('experimental-webgl', options))
            } catch {
                // 浏览器也可能直接拒绝创建上下文。
            }
            if (!supported && requested === 'webgl') return fail('WebGL 上下文不可用')
            if (!supported) renderMode = modes.canvas
        }

        cc.assetManager.init({})
        cc.game.run({
            id: surface, renderMode,
            debugMode: cc.debug.DebugMode.WARN, showFPS: false, frameRate: 60,
            registerSystemEvent: true, groupList: ['default'], collisionMatrix: [[true]]
        }, async () => {
            const gl = cc.game.renderType === cc.game.RENDER_TYPE_WEBGL
            if (requested !== 'auto' && requested !== (gl ? 'webgl' : 'canvas')) throw new Error('渲染后端不符')
            cc.view.resizeWithBrowserSize(true)
            if (gl) {
                if (cc.dynamicAtlasManager) cc.dynamicAtlasManager.enabled = false
                mat = harborMaterial().addRef()
            }
            await assets.group(Object.values(images))
            startGame(assets, mat, () => {
                if (failed) return
                clearTimeout(timer)
                status.hidden = true
            })
        })
    }

    boot()
}
