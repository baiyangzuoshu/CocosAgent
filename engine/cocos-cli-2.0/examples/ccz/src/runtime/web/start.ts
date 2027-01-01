import { gameContext, isBundle } from '../game-context'
import { installMaterials } from './material'
import { installCanvas } from './canvas'
import { connect } from '../bridge'

export type ScreenFit = 'portrait' | 'landscape' | 'contain'

export interface WebOptions {
    scene: string
    size?: [number, number]
    fit?: ScreenFit | (() => void)
    pauseOnHide?: boolean
    signal?: AbortSignal
    // 分包入口可指定异步控制器首个可交互节点。独立游戏仍由原启动器管理。
    ready?: string[]
    mount(root: cc.Node, progress: (percent: number) => void): void | Promise<void>
    snapshot?(): object
}

// 供布局控制器查询同一套适配结果。查询本身不改变 Canvas。
export function screenResolution(width: number, height: number, fit: ScreenFit = 'portrait') {
    const frame = cc.view.getFrameSize()
    const ratio = frame.width / frame.height
    const design = width / height
    const policy = cc.ResolutionPolicy
    if (fit === 'landscape' && ratio >= 1.3 && ratio <= design * 2) {
        return ratio > design
            ? { width: height * ratio, height, policy: policy.FIXED_HEIGHT }
            : { width, height: width / ratio, policy: policy.FIXED_WIDTH }
    }
    if (fit === 'portrait' && ratio >= 0.45 && ratio <= design + 0.001) {
        return { width, height: width / ratio, policy: policy.FIXED_WIDTH }
    }
    return { width, height, policy: policy.SHOW_ALL }
}

// 平台矩形是浏览器坐标。换算为当前 Cocos 可见区域各边需要留出的设计单位。
export function screenInsets() {
    const safe = gameContext?.platform?.getSafeArea()
    if (!safe) return
    const canvas = cc.game.canvas
    const box = canvas.getBoundingClientRect()
    if (!box.width || !box.height) return
    const rotated = (canvas.width > canvas.height) !== (box.width > box.height)
    const dx = canvas.width / (rotated ? box.height : box.width) / cc.view.getScaleX()
    const dy = canvas.height / (rotated ? box.width : box.height) / cc.view.getScaleY()
    const left = Math.max(0, safe.left - box.left), right = Math.max(0, box.right - safe.right)
    const top = Math.max(0, safe.top - box.top), bottom = Math.max(0, box.bottom - safe.bottom)
    return rotated
        ? { left: top * dx, right: bottom * dx, top: right * dy, bottom: left * dy }
        : { left: left * dx, right: right * dx, top: top * dy, bottom: bottom * dy }
}

// 只恢复本场景主动暂停的游戏，切换场景时解绑。
function pauseWhenHidden() {
    let paused = false
    function hide() {
        if (cc.director.isPaused()) return
        cc.director.pause()
        paused = true
    }
    function show() {
        if (paused) cc.director.resume()
        paused = false
    }
    cc.game.on(cc.game.EVENT_HIDE, hide)
    cc.game.on(cc.game.EVENT_SHOW, show)
    cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH, () => {
        cc.game.off(cc.game.EVENT_HIDE, hide)
        cc.game.off(cc.game.EVENT_SHOW, show)
        show()
    })
}

let installed = false

// 已启动的引擎可以重复挂载新的场景。公共渲染适配只安装一次。
export async function mountWebScene(options: WebOptions, status: HTMLElement, size: [number, number]) {
    const [width, height] = size
    const scene = new cc.Scene(options.scene)
    const root = new cc.Node('Canvas')
    root.setPosition(width / 2, height / 2)
    root.setContentSize(width, height)
    root.parent = scene
    const canvas = root.addComponent(cc.Canvas)
    const widget = root.addComponent(cc.Widget)
    widget.alignMode = cc.Widget.AlignMode.ON_WINDOW_RESIZE
    widget.isAlignLeft = widget.isAlignRight = widget.isAlignTop = widget.isAlignBottom = true
    widget.left = widget.right = widget.top = widget.bottom = 0
    canvas.designResolution = cc.size(width, height)
    canvas.fitHeight = true
    canvas.fitWidth = false
    if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) {
        if (cc.dynamicAtlasManager) cc.dynamicAtlasManager.enabled = false
        if (!installed) installMaterials()
        const node = new cc.Node('MainCamera')
        node.parent = root
        const camera = node.addComponent(cc.Camera)
        const flags = cc.Camera.ClearFlags
        camera.clearFlags = flags.COLOR | flags.DEPTH | flags.STENCIL
        camera.renderStages = 1 | 2
    } else if (!installed) installCanvas()
    installed = true
    cc.view.resizeWithBrowserSize(true)
    try {
        options.signal?.throwIfAborted()
        await options.mount(root, percent => {
            if (!options.signal?.aborted) status.textContent = '正在加载 ' + percent + '%'
        })
        options.signal?.throwIfAborted()
    } catch (error) {
        scene.destroy()
        throw error
    }
    connect(() => ({ renderer: cc.game.renderType, ...options.snapshot?.() }))
    function fit() {
        if (typeof options.fit === 'function') options.fit()
        else {
            const size = screenResolution(width, height, options.fit)
            cc.view.setDesignResolutionSize(size.width, size.height, size.policy)
        }
        widget.updateAlignment()
    }
    await new Promise<void>((resolve, reject) => {
        cc.director.runScene(scene, null, () => {
            try {
                cc.view.setResizeCallback(fit)
                fit()
                if (options.pauseOnHide && !options.signal) pauseWhenHidden()
                status.hidden = true
                resolve()
            } catch (error) { reject(error) }
        })
    })
}

// 引擎会在启动过程中修改 Canvas 的尺寸，先保存设计分辨率。
async function start(options: WebOptions, status: HTMLElement) {
    const surface = document.getElementById('game')
    if (!(surface instanceof HTMLCanvasElement)) throw new Error('缺少 canvas#game')
    const size: [number, number] = options.size ?? [surface.width, surface.height]
    if (!size.every(n => Number.isFinite(n) && n > 0)) throw new Error('设计分辨率无效')
    if (cc.ENGINE_VERSION !== '2.4.15') throw new Error('需要 Cocos 2.4.15')
    const mode = new URLSearchParams(location.search).get('renderer')
    let renderMode = 1
    if (mode !== 'canvas') {
        const options = { stencil: true, antialias: cc.macro.ENABLE_WEBGL_ANTIALIAS,
            alpha: cc.macro.ENABLE_TRANSPARENT_CANVAS }
        try {
            if (cc.sys.capabilities.opengl && (surface.getContext('webgl', options) ||
                surface.getContext('experimental-webgl', options))) renderMode = 2
        } catch {
            // 浏览器禁用 WebGL 时用 Canvas。
        }
        if (mode === 'webgl' && renderMode !== 2) throw new Error('无法创建 WebGL 上下文')
    }
    cc.assetManager.init({})
    await new Promise<void>((resolve, reject) => {
        cc.game.run({
            id: surface, renderMode, debugMode: cc.debug.DebugMode.WARN, frameRate: 60,
            showFPS: false, registerSystemEvent: true, groupList: ['default'], collisionMatrix: [[true]]
        }, () => { mountWebScene(options, status, size).then(resolve, reject) })
    })
}

export function startWebGame(options: WebOptions) {
    if (isBundle) return gameContext!.start(options)
    return standalone(options)
}

function standalone(options: WebOptions) {
    const status = document.getElementById('status')
    if (!status) throw new Error('缺少 #status')
    return start(options, status).catch((error: unknown) => {
        status.dataset.error = 'true'
        status.hidden = false
        status.textContent = '启动失败 · ' + (error instanceof Error ? error.message : String(error))
        console.error(error)
    })
}
