'use strict'

// 研究宿主。仅由本机实验页使用，不改游戏引擎文件。
window.boxM0 = (() => {
    const manager = cc.assetManager
    const status = document.getElementById('status')
    const back = document.getElementById('back')
    const factories = new Map(), registrations = {}, entries = {}
    const totals = { init:0, run:0, native:0, released:0, returns:0, audioOpened:0, audioClosed:0,
        bundleTextures:0, releasedTextures:0, glCreated:0, glDeleted:0, ownedTextures:0, retainedTextures:0, timerCount:0, ignored:0, fallbacks:0 }
    const retired = [], handles = new Set()
    let state = 'boot', current, engine, canvas, gl, ticket = 0, checks
    const check = (ok, message) => { if (!ok) throw new Error(message) }
    const base = (id, version) => location.origin + '/' + version + '/' + id
    const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    for (const [obj, key] of [[cc.game,'run'],[manager,'init']]) {
        const original = obj[key]
        obj[key] = function(...args) { totals[key]++; return original.apply(this,args) }
    }

    function register({api,id,version,create}) {
        check(api===1 && typeof create==='function','不支持的分包入口')
        const key = id + '@' + version
        registrations[key] = (registrations[key] || 0) + 1
        check(!factories.has(key),'重复注册 '+key)
        factories.set(key,create)
    }
    const load = (id, version) => new Promise((resolve,reject) =>
        manager.loadBundle(base(id,version), {maxRetryCount:0}, (err,bundle) => err ? reject(err) : resolve(bundle)))
    const descriptor = bundle => new Promise((resolve,reject) =>
        bundle.load('game',cc.JsonAsset,(err,asset) => err ? reject(err) : resolve(asset)))
    function unload(bundle) {
        if (!bundle) return
        const name = bundle.name
        bundle.releaseAll()
        manager.removeBundle(bundle)
        check(!manager.getBundle(name),'包未移除 '+name)
    }
    async function acquire(id, version, serial) {
        const bundle = await load(id,version)
        if (ticket !== serial) {
            unload(bundle)
            totals.ignored++
            return null
        }
        const create = factories.get(id+'@'+version)
        if (bundle.name !== id || !create) {
            unload(bundle)
            throw new Error('包名或入口不符 '+id)
        }
        return { bundle,create }
    }

    // 同名包、版本切换、过期回调。另由首张游戏卡片触发配置 404 与重试。
    async function diagnostics() {
        const first = await load('check','v1')
        const same = await load('check','v2')
        check(same === first && !factories.has('check@v2'),'同名包命中预期有变')
        unload(first)
        const second = await load('check','v2')
        check(second !== first && factories.has('check@v2'),'版本切换失败')
        unload(second)
        const loading = acquire('check','v1',++ticket)
        ++ticket
        check(await loading === null && !manager.getBundle('check'),'已取消的回调挂载了包')
        checks = { sameNameCached:true, switchedAfterRemoval:true, cancelled:true }
    }

    function makeSession(id, version, serial, pkg) {
        const abort = new AbortController(), stack = [], timers = new Set(), owned = new Set(), effects = new Set()
        const native = new Map()
        const prefix = 'm0/local/guest/'+id+'/'
        const active = () => ticket === serial && !abort.signal.aborted
        const defer = fn => stack.push(fn)
        const ctx = {
            id, ...pkg, defer, signal:abort.signal,
            index:undefined,
            url(path) {
                check(/^(assets|public)\//.test(path) && !path.split('/').includes('..'),'非法资源路径')
                const file = ctx.asset.json.textures[path]?.native ?? path
                return base(id,version)+'/'+file.split('/').map(encodeURIComponent).join('/')
            },
            async texture(path) {
                const key = ctx.asset.json.textures[path]?.name
                check(active() && key,'目录未收录纹理 '+path)
                const tex = await new Promise((resolve,reject) => pkg.bundle.load(key,cc.Texture2D,
                    (err,item) => err ? reject(err) : resolve(item)))
                check(active() && tex.width>0 && tex.height>0 && manager.assets.get(tex._uuid)===tex,'无效的包纹理')
                native.set(tex._uuid,tex)
                totals.bundleTextures++
                return tex
            },
            drop(tex) {
                check(native.get(tex._uuid)===tex,'目录释放了外部纹理')
                tex.decRef(false)
            },
            storage: {
                getItem:key => localStorage.getItem(prefix+key),
                setItem(key,value) {
                    check(active(),'过期会话写入')
                    localStorage.setItem(prefix+key,value)
                }
            },
            style(css) {
                const style = document.createElement('style')
                style.textContent = css
                document.head.append(style)
                defer(() => style.remove())
            },
            layout() {
                document.body.dataset.game = id
                const [w,h] = ctx.asset.json.resolution
                document.body.style.setProperty('--ratio',String(w/h))
                ctx.restoreLayout = () => {
                    delete document.body.dataset.game
                    document.body.style.removeProperty('--ratio')
                }
            },
            own(asset) { owned.add(asset); return asset },
            sound() {
                const audio = new AudioContext()
                totals.audioOpened++
                defer(async () => {
                    await audio.close()
                    check(audio.state === 'closed','音频上下文尚未关闭')
                    totals.audioClosed++
                })
                return audio
            },
            effect(n) { effects.add(n); return n },
            timeout(fn,ms,...args) {
                if (!active()) return 0
                const n = window.setTimeout(() => {
                    timers.delete(n)
                    totals.timerCount--
                    if (active()) fn(...args)
                },ms)
                timers.add(n)
                totals.timerCount++
                return n
            },
            clear(n) {
                if (timers.delete(n)) totals.timerCount--
                clearTimeout(n)
            },
            start(options) {
                check(active() && !ctx.mounted,'重复或过期的挂载')
                if (options.launch) {
                    cc.view.setResizeCallback(() => {})
                    return ctx.mounted = options.launch()
                }
                return ctx.mounted = window.boxM0.show({ ...options, size:ctx.asset.json.resolution })
            },
            async dispose() {
                if (abort.signal.aborted) return
                abort.abort()
                for (const n of timers) ctx.clear(n)
                for (const n of effects) cc.audioEngine.stopEffect(n)
                for (const fn of stack.reverse()) await fn()
                const textures = [...owned].filter(v => v instanceof cc.Texture2D)
                totals.ownedTextures += textures.length
                // 只有该实例独占、未注册到原生资产表且引用为零的对象才允许补充销毁。
                for (const asset of owned) {
                    if (!asset._uuid && asset.refCount === 0 && cc.isValid(asset,true)) asset.destroy()
                }
                const uuid = ctx.asset?._uuid
                for (const tex of native.values()) check(tex.refCount===0,'包纹理仍有使用者')
                unload(pkg.bundle)
                await frames()
                if (uuid) {
                    check(!manager.assets.has(uuid) && !cc.isValid(ctx.asset),'原生 JsonAsset 仍存在')
                    totals.released++
                }
                for (const [key,tex] of native) {
                    check(!manager.assets.has(key) && !cc.isValid(tex),'原生纹理仍存在')
                    totals.releasedTextures++
                }
                const retained = textures.filter(tex => cc.isValid(tex,true)).length
                totals.retainedTextures += retained
                check(!retained,'目录纹理仍存在 '+retained)
            }
        }
        return ctx
    }

    async function leave() {
        const exiting = current
        state = 'leaving'
        back.hidden = true
        ++ticket
        const old = cc.director.getScene()
        retired.push({ id:exiting.id, session:new WeakRef(exiting), scene:new WeakRef(old) })
        exiting.restoreLayout?.()
        await window.boxM0.show()
        check(!cc.isValid(old),'旧场景尚未销毁')
        await exiting.dispose()
        current = null
        totals.returns++
        state = 'lobby'
    }
    function fail(error) {
        state = 'error'
        status.hidden = false
        status.dataset.error = 'true'
        status.textContent = String(error)
        console.error(error)
    }
    async function select(id) {
        if (state !== 'lobby') return
        state = 'loading'
        status.hidden = true
        delete status.dataset.retry
        try {
            if (id === 'Check') {
                await diagnostics()
                state = 'lobby'
                return
            }
            const serial = ++ticket, version = window.gameVersions[id].version
            const pkg = await acquire(id,version,serial)
            if (!pkg) return
            current = makeSession(id,version,serial,pkg)
            current.asset = await descriptor(pkg.bundle)
            totals.native++
            const data = current.asset.json
            check(data.id === id && data.version === version && manager.assets.has(current.asset._uuid),'原生清单错误')
            // 数据属性避免每个对象的 getter 闭包通过 V8 属性描述表保留整份会话。
            current.index = data.index
            current.layout()
            await current.create(current)
            check(current.mounted && serial === ticket,'工厂未挂载')
            entries[id] = (entries[id] || 0) + 1
            state = 'playing'
            back.hidden = false
        } catch (error) {
            try {
                if (current) await leave()
                check(cc.director.getScene().name==='GameBox','未回到大厅')
                state = 'lobby'
                totals.fallbacks++
                status.dataset.retry = id
                status.textContent = '加载失败，点击卡片重试'
                status.hidden = false
            } catch (cleanupError) { fail(cleanupError) }
        }
    }
    back.onclick = () => {
        if (state === 'playing') leave().catch(fail)
    }
    const nodes = root => root.children.reduce((sum,node) => sum+nodes(node),1)
    const listeners = target => Object.values(target._callbackTable)
        .reduce((n,list) => n+list.callbackInfos.filter(Boolean).length,0)
    function read() {
        const scene = cc.director.getScene()
        const size = cc.view.getDesignResolutionSize()
        return { state,scene:scene.name,size:[size.width,size.height],version:cc.ENGINE_VERSION,
            renderWebGL:cc.game.renderType===cc.game.RENDER_TYPE_WEBGL,
            stable:cc.game===engine && canvas===cc.game.canvas && document.getElementById('game')===canvas &&
                gl===cc.game._renderContext && gl===canvas.getContext('webgl') && !gl.isContextLost(),
            canvases:document.querySelectorAll('canvas').length, frames:document.querySelectorAll('iframe').length,
            glBalance:totals.glCreated-totals.glDeleted,nodes:nodes(scene),persistent:Object.keys(cc.game._persistRootNodes).length,
            directorListeners:listeners(cc.director), gameListeners:listeners(cc.game),
            scheduler:cc.director.getScheduler()._arrayForTimers.length,
            fonts:document.fonts.size, audio:Object.keys(cc.audioEngine._id2audio).length,
            bundles:manager.bundles.count,assets:manager.assets.count,entries:{...entries},registrations:{...registrations},
            checks,totals:{...totals} }
    }
    function ready() {
        if (status.dataset.error) return
        engine = cc.game
        canvas = engine.canvas
        gl = engine._renderContext
        // 只数启动后的 WebGL 分配与主动删除，不持有纹理对象。
        const live = new WeakMap()
        const create = gl.createTexture.bind(gl), remove = gl.deleteTexture.bind(gl)
        gl.createTexture = () => {
            const texture = create()
            if (texture) {
                const ref = new WeakRef(texture)
                live.set(texture,ref)
                handles.add(ref)
                totals.glCreated++
            }
            return texture
        }
        gl.deleteTexture = texture => {
            if (handles.delete(live.get(texture))) totals.glDeleted++
            live.delete(texture)
            return remove(texture)
        }
        state = 'lobby'
    }
    function surviving() {
        const alive = {sessions:0,scenes:0,glTextures:0,lobbyLabels:0}
        // 直接读已存在的 WebGL 句柄。getImpl() 可能分配新纹理，不在采样中调用。
        const labels = new Set(cc.find('Canvas/Lobby').children.map(node =>
            node.getComponent(cc.Label)?._ttfTexture?._texture?._glID).filter(Boolean))
        for (const ref of handles) {
            const tex = ref.deref()
            if (tex && gl.isTexture(tex)) {
                alive.glTextures++
                if (labels.has(tex)) alive.lobbyLabels++
            }
        }
        for (const [number,{session,scene,id}] of retired.entries()) {
            if (session.deref()) {
                alive.sessions++
                ;(alive.history ??= []).push({number:number+1,id})
            }
            if (scene.deref()) alive.scenes++
        }
        return alive
    }
    return { read,register,ready,select,surviving }
})()
window.CocosGameBox = { register:window.boxM0.register }
