'use strict'

;(() => {
    const status = document.querySelector('#status')
    const requested = new URLSearchParams(location.search).get('renderer') || 'auto'
    const modes = { auto: 0, canvas: 1, webgl: 2 }
    const images = ['harbor', 'star', 'boat', 'balance', 'sun', 'sea', 'shade', 'paper']
    const frames = new Map()
    let mat = null
    let score = 100
    let entering = false
    let failed = false
    const timer = setTimeout(() => fail('启动超时'), 20000)

    function fail(error) {
        if (failed) return
        failed = true
        clearTimeout(timer)
        console.error(error)
        status.dataset.error = 'true'
        status.hidden = false
        status.textContent = '灯塔启动失败 · ' + (error.message || error)
    }
    window.addEventListener('error', e => fail(e.error || e.message))
    window.addEventListener('unhandledrejection', e => fail(e.reason))
    if (!window.cc || cc.ENGINE_VERSION !== '2.4.15') return fail('需要 2.4.15 引擎')
    if (!Object.hasOwn(modes, requested)) return fail('未知渲染模式')

    const surface = document.getElementById('harbor')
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

    async function loadImage(name) {
        const url = 'assets/' + name + '.png'
        const texture = await new Promise((resolve, reject) => {
            const bad = () => reject(new Error('无法加载 ' + url))
            if (window.harborImages) {
                const img = new Image()
                img.onload = () => {
                    const tex = new cc.Texture2D()
                    tex.initWithElement(img)
                    if (tex.loaded) resolve(tex)
                    else tex.once('load', () => resolve(tex))
                }
                img.onerror = bad
                img.src = window.harborImages[name]
            } else {
                cc.assetManager.loadRemote(new URL(url, location.href).href, { maxRetryCount: 0 },
                    (err, tex) => err || !tex ? bad() : resolve(tex))
            }
        })
        if (!texture.loaded || texture.width <= 0) throw new Error('无效纹理 ' + url)
        // 八张纹理由两张场景共享，生命周期与游戏实例一致。
        const frame = new cc.SpriteFrame(texture.addRef())
        frames.set(name, frame.addRef())
    }

    function node(parent, id, x = 0, y = 0) {
        const n = new cc.Node(id)
        n.parent = parent
        n.setPosition(x, y)
        return n
    }

    function renderComponent(n, Type) {
        const c = n.addComponent(Type)
        if (mat) c.setMaterial(0, mat)
        return c
    }

    function sprite(parent, id, key, x, y, w, h) {
        const n = node(parent, id, x, y)
        const sp = renderComponent(n, cc.Sprite)
        sp.sizeMode = cc.Sprite.SizeMode.CUSTOM
        sp.spriteFrame = frames.get(key)
        n.setContentSize(w, h)
        return n
    }

    function text(parent, id, value, x, y, size, color, bold = false) {
        const n = node(parent, id, x, y)
        n.color = cc.Color.fromHEX(new cc.Color(), color)
        const label = renderComponent(n, cc.Label)
        label.fontFamily = 'Microsoft YaHei'
        label.fontSize = size
        label.lineHeight = Math.ceil(size * 1.22)
        label.verticalAlign = cc.Label.VerticalAlign.CENTER
        label.enableBold = bold
        label.string = value
        return label
    }

    function button(parent, name, skin, x, y, title, onClick) {
        const gold = skin === 'sun'
        const n = sprite(parent, name, skin, x, y, gold ? 238 : 182, 66)
        const control = n.addComponent(cc.Button)
        control.target = n
        control.transition = cc.Button.Transition.SCALE
        control.zoomScale = 0.96
        control.duration = 0.08
        text(n, 'Caption', title, 0, 4, 21, gold ? '#522809' : '#ecf7ff', true)
        n.on('click', () => { if (!entering) onClick() })
        return n
    }

    function harbor(root) {
        text(root, 'Title', '星潮灯塔', -352, 264, 39, '#fff1ca', true)
        text(root, 'Subtitle', 'S T A R   T I D E', -353, 225, 16, '#bed9f4')
        const wallet = sprite(root, 'Wallet', 'balance', 369, 262, 134, 46)
        const icon = sprite(wallet, 'Star', 'star', -36, 2, 28, 28)
        const count = text(wallet, 'Balance', String(score), 14, 2, 25, '#ffeaad', true)
        const boat = sprite(root, 'Sailboat', 'boat', -219, -95, 139, 114)
        const claim = button(root, 'Collect', 'sun', -100, -228, '收集星光   +10', () => {
            score += 10
            count.string = String(score)
            const token = sprite(root, 'FlyingStar', 'star', -100, -194, 48, 48)
            cc.tween(token).to(0.23, { x: -74, y: -78, scale: 1.42, angle: -30 }, { easing: 'quadOut' })
                .to(0.48, { x: 333, y: 264, scale: 0.6, angle: -180 }, { easing: 'quadInOut' })
                .call(() => {
                    token.destroy()
                    cc.tween(icon).to(0.13, { scale: 1.38 }).to(0.19, { scale: 1 }).start()
                }).start()
        })
        claim.getChildByName('Caption').x = 15
        sprite(claim, 'Star', 'star', -78, 3, 30, 30)
        button(root, 'Logbook', 'sea', 120, -228, '航海日志  ›', () => switchScene('Logbook'))
        return () => {
            cc.tween(boat).to(2.2, { y: -89, angle: -2 }, { easing: 'sineInOut' })
                .to(2.2, { y: -95, angle: 0 }, { easing: 'sineInOut' }).union().repeatForever().start()
        }
    }

    function logbook(root) {
        sprite(root, 'Shade', 'shade', 0, 0, 960, 640).opacity = 148
        const paper = sprite(root, 'Page', 'paper', 0, 0, 448, 328)
        text(paper, 'Heading', '航海日志', 0, 105, 32, '#402e49', true)
        text(paper, 'Caption', '已收集的星光', 0, 34, 18, '#815538')
        sprite(paper, 'Star', 'star', -61, -14, 48, 48)
        text(paper, 'Balance', String(score), 25, -14, 45, '#2c3659', true)
        button(paper, 'Return', 'sea', 0, -97, '返回灯塔', () => switchScene('Harbor'))
    }

    function switchScene(name) {
        if (entering) return
        entering = true
        const scene = new cc.Scene(name)
        const root = node(scene, 'Canvas', 480, 320)
        root.setContentSize(960, 640)
        const canvas = root.addComponent(cc.Canvas)
        canvas.designResolution = cc.size(960, 640)
        canvas.fitWidth = canvas.fitHeight = true
        if (mat) {
            // 2.4.15 默认相机只提交 opaque，透明 2D pass 需要显式打开第二个阶段。
            const camera = node(root, 'HarborCamera').addComponent(cc.Camera)
            const flags = cc.Camera.ClearFlags
            camera.clearFlags = flags.COLOR | flags.DEPTH | flags.STENCIL
            camera.renderStages = 1 | 2
        }
        sprite(root, 'Horizon', 'harbor', 0, 0, 960, 640)
        const start = name === 'Harbor' ? harbor(root) : logbook(root)
        cc.director.runScene(scene, null, () => {
            if (start) start()
            cc.director.once(cc.Director.EVENT_BEFORE_DRAW, () => {
                cc.director.once(cc.Director.EVENT_AFTER_DRAW, () => {
                    if (failed) return
                    clearTimeout(timer)
                    status.hidden = true
                    entering = false
                })
            })
        })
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
            if (typeof harborMaterial !== 'function') throw new Error('缺少 WebGL 材质脚本 material.js')
            if (cc.dynamicAtlasManager) cc.dynamicAtlasManager.enabled = false
            mat = harborMaterial().addRef()
        }
        await Promise.all(images.map(loadImage))
        switchScene('Harbor')
    })
})()
