'use strict'

// Every URL is served by the CLI's read-only, digest-checked local snapshot.
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory
    else root.createBoxLoader = factory
})(globalThis, function createBoxLoader({cc, origin, engine, progress=()=>{}, fetchFile=fetch, digest}) {
    digest ||= hash
    const manager = cc.assetManager, registry = new Map(), valid = new Map()
    const check = (value,message) => { if(!value) throw Error(message) }
    const urlKey = game => game.id+'@'+game.version
    const cache = { downloads:0, hits:0, scripts:0, loaded:0, released:0 }
    let expected, occupied
    async function hash(input) {
        const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',input))
        return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
    }
    function register(definition) {
        const key = urlKey(definition)
        if (!expected || key!==expected.key || definition.api!==1 || typeof definition.create!=='function' || registry.has(key)) {
            if (expected) expected.invalid = true
            return
        }
        registry.set(key,{definition,hash:expected.hash})
        cache.scripts++
    }
    const callback = start => new Promise((resolve,reject)=>start((err,value)=>err ? reject(err) : resolve(value)))
    async function preflight(game,base,signal) {
        if (valid.has(game.sha256)) {
            const item = valid.get(game.sha256)
            check(item.key===urlKey(game),'缓存与游戏版本不匹配')
            cache.hits++
            return item
        }
        async function read(path,expected) {
            const res = await fetchFile(base+'/'+path,{signal,redirect:'error'})
            check(res.ok,'缺少 '+path)
            const data = await res.arrayBuffer()
            check(await digest(data)===expected,'摘要不匹配 '+path)
            return data
        }
        const json = data => JSON.parse(new TextDecoder().decode(data))
        const meta = json(await read('manifest.json',game.sha256))
        check(meta.target==='bundle' && meta.api===1 && urlKey(meta.game)===urlKey(game) &&
            meta.engine.version===cc.ENGINE_VERSION && meta.engine.sha256===engine,'分包与宿主不兼容')
        const [config] = await Promise.all(['config.json','index.js'].map(file=>read(file,meta.files[file].sha256)))
        const cfg = json(config)
        check(cfg.name===game.id && !cfg.deps.length && !cfg.redirect.length && cfg.debug===false &&
            cfg.uuids.length===meta.textures+1 && new Set(cfg.uuids).size===cfg.uuids.length,'原生配置无效')
        const item = {key:urlKey(game),files:meta.files,uuids:cfg.uuids}
        valid.set(game.sha256,item)
        cache.downloads++
        return item
    }
    async function acquire(game,signal) {
        check(!occupied,'另一个游戏尚未释放')
        const key = urlKey(game)
        check(/^[a-z][a-z0-9-]*$/.test(game.id) && /^[0-9a-f]{64}$/.test(game.sha256),'目录项无效')
        const base = origin+'/games/'+game.sha256+'/'+game.id
        const id = game.id
        const known = registry.get(key)
        check(!known || known.hash===game.sha256,'同版本内容发生变化，请提升版本号')
        check(!manager.getBundle(id),'同名包仍在使用')
        occupied = key
        let bundle, disposed = false
        function release() {
            if (disposed) return
            disposed = true
            if (bundle) {
                bundle.releaseAll()
                manager.removeBundle(bundle)
                check(!manager.getBundle(id),'移除分包失败')
                cache.released++
            }
            occupied = undefined
        }
        try {
            signal.throwIfAborted()
            progress(3,'校验游戏')
            const item = await preflight(game,base,signal)
            signal.throwIfAborted()
            for (const uuid of item.uuids) check(!manager.assets.has(uuid),'资产身份冲突')
            progress(10,'加载入口')
            expected = {key,hash:game.sha256}
            const result = await callback(done=>manager.loadBundle(base,{maxRetryCount:0},done))
            bundle = result
            check(result?.name===id,'加载了意外的包')
            cache.loaded++
            signal.throwIfAborted()
            const record = registry.get(key)
            check(!expected.invalid && record?.hash===game.sha256,'入口注册失败')
            const asset = await callback(done=>bundle.load('game',cc.JsonAsset,done))
            signal.throwIfAborted()
            const data = asset.json
            check(data.id===id && data.version===game.version && data.orientation===game.orientation &&
                JSON.stringify(data.resolution)===JSON.stringify(game.resolution),'游戏身份或分辨率不匹配')
            const loaded = new Set()
            const total = Math.max(1,item.uuids.length-1)
            function url(path) {
                check(typeof path==='string' && /^(?:assets|public)\//.test(path),'非法资源名')
                const name = data.textures[path]?.native ?? path
                check(Object.hasOwn(item.files,name) && !name.split('/').includes('..'),'资源未登记 '+path)
                return base+'/'+name.split('/').map(encodeURIComponent).join('/')
            }
            async function texture(path) {
                signal.throwIfAborted()
                const entry = data.textures[path]
                check(entry,'分包没有纹理 '+path)
                const tex = await callback(done=>bundle.load(entry.name,cc.Texture2D,done))
                signal.throwIfAborted()
                check(manager.assets.get(tex._uuid)===tex,'纹理归属错误')
                loaded.add(tex._uuid)
                if (loaded.size===total || loaded.size%8===0) progress(12+Math.floor(85*loaded.size/total),'准备资源')
                return tex
            }
            return { definition:record.definition,data,texture,url,release,verifyReleased(){
                for(const uuid of item.uuids) check(!manager.assets.has(uuid),'仍有分包资产 '+uuid)
            }}
        } catch(err) {
            release()
            throw err
        } finally { expected = undefined }
    }
    return { register,acquire,read:()=>({...cache,active:occupied,versions:registry.size}) }
})
