'use strict'

// A single foreground scene. Only the host owns the engine, layout and transitions.
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory
    else root.createBoxRuntime = factory
})(globalThis, function createBoxRuntime(host) {
    const { cc, acquire, show, lobby, services } = host
    const check = (value, reason) => { if (!value) throw new Error(reason) }
    const frame = host.frame || (() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    const reasons = new Set()
    const audit = { entries:0, exits:0, cancelled:0, errors:0, releases:0, cleanups:0, textures:0, dropped:0 }
    let state = 'lobby', session, opening, closing, serial = 0, fault
    function read() {
        return { state, id:session?.game.id, serial, reasons:[...reasons], timers:session?.timers.size || 0,
            pending:session?.pending.size || 0, fault, ...audit }
    }
    function change(value) {
        state = value
        host.changed?.(read())
    }
    function make(game) {
        const abort = new AbortController(), stack = [], timers = new Set(), pending = new Set()
        const owned = new Set(), textures = new Map(), effects = new Set(), sounds = new Set()
        const s = { game, abort, timers, pending, hooks:{}, serial:++serial }
        const {signal} = abort
        const live = () => session === s && !signal.aborted
        const valid = () => { signal.throwIfAborted(); check(session === s,'会话已过期') }
        const defer = cleanup => {
            check(typeof cleanup === 'function' && !s.disposed,'无效或过期的会话清理函数')
            stack.push(cleanup)
        }
        const guard = fn => function (...args) { if (live()) return fn.apply(this,args) }
        function track(work) {
            valid()
            const item = Promise.resolve(work).finally(() => pending.delete(item))
            pending.add(item)
            return item
        }
        const ctx = {
            id:game.id, version:game.version, signal, defer, guard, track,
            lifecycle(hooks) {
                valid()
                check(!s.bound && !ctx.mounted,'请在启动前绑定一次生命周期')
                s.hooks = hooks
                s.bound = true
            },
            on(target, type, fn, owner) {
                valid()
                const cb = guard(fn)
                if (target.addEventListener) {
                    target.addEventListener(type,cb)
                    defer(() => target.removeEventListener(type,cb))
                } else {
                    target.on(type,cb,owner)
                    defer(() => target.off(type,cb,owner))
                }
                return cb
            },
            style(css) {
                valid()
                const node = document.createElement('style')
                node.textContent = css
                document.head.append(node)
                // 样式会改变主画布尺寸，必须在宿主重新计算大厅布局前撤下。
                signal.addEventListener('abort', () => node.remove(), {once:true})
            },
            timeout(fn,ms,...args) {
                if (!live()) return 0
                check(typeof fn === 'function','会话计时器只接受函数')
                const token = setTimeout(() => {
                    timers.delete(token)
                    if (live()) fn(...args)
                },ms)
                timers.add(token)
                return token
            },
            clear(token) { if (timers.delete(token)) clearTimeout(token) },
            own(asset) { valid(); owned.add(asset); return asset },
            url(path) { valid(); return s.pkg.url(path) },
            async texture(path) {
                valid()
                const tex = await track(s.pkg.texture(path))
                valid()
                check(tex?.width && tex?.height,'无效纹理 '+path)
                textures.set(tex,(textures.get(tex)||0)+1)
                audit.textures++
                return tex
            },
            drop(tex) {
                const count = textures.get(tex)
                check(count>0,'不能释放其他会话的纹理')
                textures.set(tex,count-1)
                tex.decRef(false)
                audit.dropped++
            },
            sound() {
                valid()
                const sound = new AudioContext()
                sounds.add(sound)
                if (s.muted) sound.suspend().catch(()=>{})
                defer(() => sound.state !== 'closed' && sound.close())
                return sound
            },
            effect(id) { valid(); effects.add(id); return id },
            start(options) {
                valid()
                check(!ctx.mounted,'重复挂载')
                ctx.mounted = Promise.resolve().then(async () => {
                    valid()
                    await s.hooks.init?.(ctx)
                    valid()
                    if (options.launch) {
                        cc.view.setResizeCallback(() => {})
                        await options.launch()
                    } else await show({...options,size:game.resolution,signal})
                    valid()
                    if (options.ready?.length) {
                        const until = Date.now()+180000
                        while (!options.ready.some(path=>cc.find(path)?.activeInHierarchy)) {
                            valid()
                            const status = document.getElementById('status')
                            check(!status?.dataset.error,status?.textContent)
                            check(Date.now()<until,'等待可交互场景超时')
                            await frame()
                        }
                    }
                    await s.hooks.enter?.()
                    valid()
                })
                // A factory throwing after requesting a mount must still be drainable.
                ctx.mounted.catch(() => {})
                return ctx.mounted
            },
            exit:() => live() ? exit() : Promise.resolve(false)
        }
        s.ctx = ctx
        s.pauseAudio = paused => {
            for (const id of effects) {
                if (paused && cc.audioEngine.getState(id)===cc.audioEngine.AudioState?.PLAYING) {
                    ;(s.pausedSounds ||= new Set()).add(id)
                    cc.audioEngine.pause(id)
                } else if (!paused && s.pausedSounds?.delete(id)) cc.audioEngine.resume(id)
            }
            for (const sound of sounds) {
                if (paused && sound.state === 'running') {
                    ;(s.pausedContexts ||= new Set()).add(sound)
                    sound.suspend().catch(()=>{})
                } else if (!paused && s.pausedContexts?.delete(sound)) sound.resume().catch(()=>{})
            }
        }
        s.mute = enabled => {
            s.muted = enabled
            if (!reasons.size) s.pauseAudio(enabled)
        }
        s.dispose = async () => {
            if (s.disposed) return
            s.disposed = true
            const failures = []
            const run = async fn => { try { await fn() } catch (error) { failures.push(error) } }
            abort.abort()
            for (const key of timers) ctx.clear(key)
            await Promise.allSettled([...pending])
            for (const id of effects) await run(() => cc.audioEngine.stopEffect(id))
            await run(() => s.hooks.destroy?.())
            for (const fn of stack.reverse()) await run(fn)
            for (const asset of owned) await run(() => {
                if (!asset._uuid && asset.refCount === 0 && cc.isValid(asset,true)) asset.destroy()
            })
            for (const [tex,balance] of textures) await run(() =>
                check(!balance && tex.refCount===0,'仍有纹理引用 '+tex._uuid))
            if (s.pkg) await run(async () => { await s.pkg.release(); audit.releases++ })
            if (s.classes) {
                cc.js._registeredClassIds = s.classes.ids
                cc.js._registeredClassNames = s.classes.names
            }
            await run(frame)
            await run(() => s.pkg?.verifyReleased?.())
            audit.cleanups++
            if (failures.length) throw new AggregateError(failures,failures.map(e=>e.message).join(' / '))
        }
        return s
    }

    async function retire(s) {
        const errors = []
        reasons.clear()
        s.abort.abort()
        if (s.ctx.mounted) await Promise.allSettled([s.ctx.mounted])
        if (s.started) {
            if (cc.director.isPaused()) cc.director.resume()
            try {
                await s.restore?.()
                await lobby()
            } catch (err) { errors.push(err) }
        }
        try { await s.dispose() } catch (err) { errors.push(err) }
        session = undefined
        if (errors.length) {
            fault = errors.map(err=>err.message).join(' / ')
            change('quarantined')
            throw new AggregateError(errors,fault)
        }
        change('lobby')
    }
    async function open(s) {
        try {
            const {signal} = s.abort
            signal.throwIfAborted()
            s.pkg = await acquire(s.game,signal)
            signal.throwIfAborted()
            const {data,definition} = s.pkg
            check(definition.api===1 && definition.id===s.game.id && definition.version===s.game.version &&
                data.id===s.game.id && data.version===s.game.version,'分包身份不符')
            s.classes = {ids:cc.js._registeredClassIds,names:cc.js._registeredClassNames}
            Object.assign(s.ctx,services(s.game,s.ctx),{ index:data.index })
            s.started = true
            s.restore = host.layout?.(s.game)
            change('entering')
            signal.throwIfAborted()
            const created = definition.create(s.ctx)
            check(s.ctx.mounted,'游戏入口没有启动场景')
            await created
            await s.ctx.mounted
            signal.throwIfAborted()
            audit.entries++
            change('playing')
            return true
        } catch (err) {
            const cancelled = s.abort.signal.aborted
            if (cancelled) audit.cancelled++
            else { audit.errors++; fault = err.message }
            await retire(s)
            if (!cancelled) throw err
            return false
        }
    }
    function enter(game) {
        if (state!=='lobby') return Promise.resolve(false)
        fault = undefined
        const s = session = make(game)
        opening = Promise.resolve().then(() => open(s))
        change('loading')
        return opening
    }
    function cancel() {
        if (!['loading','entering','cancelling'].includes(state)) return Promise.resolve(false)
        session.abort.abort()
        change('cancelling')
        return opening
    }
    function pause(reason='menu') {
        if (!['playing','paused'].includes(state) || reasons.has(reason)) return
        const s = session
        if (!reasons.size) {
            s.hooks.pause?.()
            s.pausedByHost = !cc.director.isPaused()
            if (s.pausedByHost) cc.director.pause()
            s.pauseAudio(true)
        }
        reasons.add(reason)
        change('paused')
    }
    function resume(reason='menu') {
        if (state!=='paused' || !reasons.delete(reason)) return
        if (reasons.size) return change('paused')
        if (session.pausedByHost) cc.director.resume()
        if (!session.muted) session.pauseAudio(false)
        session.hooks.resume?.()
        change('playing')
    }
    function exit() {
        if (state==='leaving') return closing
        if (!['playing','paused'].includes(state)) return cancel()
        const s = session, before = state
        closing = Promise.resolve().then(async () => {
            try {
                // Saving can fail. The player must still be able to retry with the same session.
                await s.hooks.exit?.()
                await s.ctx.flush?.()
            } catch (err) {
                audit.errors++
                fault = err.message
                change(before)
                throw err
            }
            fault = undefined
            audit.exits++
            await retire(s)
            return true
        })
        change('leaving')
        return closing
    }
    return { enter,exit,cancel,pause,resume,read,setMuted:value=>session?.mute(!!value) }
})
