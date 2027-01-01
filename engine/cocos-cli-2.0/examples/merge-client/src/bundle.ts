import { createResources, template, type Catalog } from '@cocos/runtime/web'
import { shaders } from './shaders'

type Lookup = typeof cc.Asset | undefined
type View = Parameters<typeof template>[0]
type Part = {type: string, props: Record<string, any>}
const main = 'BundleDWCSZ'
const readTemplates = new Set([
    main + '/Prefab/path.prefab',
    main + '/Prefab/build.prefab',
    main + '/GUI/Guide/UIGuideCommon.prefab'
])
const normalize = (key: string) => key.replace(/^\/+|\/+$/g,'')
const stem = (key: string) => key.slice(key.lastIndexOf('/') + 1).replace(/\.\w+$/, '')
const source = (key: string) => window.embeddedImages?.[key] ?? window.cocosFiles?.[key] ??
    key.split('/').map(encodeURIComponent).join('/')

function loadEffect(key: keyof typeof shaders) {
    const effect = new cc.EffectAsset()
    const {vert,frag,uniforms}=shaders[key]
    const program='merge-'+stem(key)
    const gfx=(cc as any).gfx
    const shader={ name:program,glsl1:{vert,frag},uniforms,extensions:[],
        defines:['CC_USE_MODEL','USE_TEXTURE'].map(name=>({name,type:'boolean'})),
        attributes:['a_position','a_uv0','a_color'].filter(name=>vert.includes(name)).map(name=>({name})) }
    const pass={program,name:program,stage:'transparent',rasterizerState:{cullMode:gfx.CULL_NONE},
        depthStencilState:{depthTest:false,depthWrite:false},blendState:{targets:[{
            blend:true,blendEq:gfx.BLEND_FUNC_ADD,blendAlphaEq:gfx.BLEND_FUNC_ADD,blendSrc:gfx.BLEND_SRC_ALPHA,
            blendDst:gfx.BLEND_ONE_MINUS_SRC_ALPHA,blendSrcAlpha:gfx.BLEND_ONE,blendDstAlpha:gfx.BLEND_ONE_MINUS_SRC_ALPHA
        }]}}
    Object.assign(effect,{name:program,shaders:[shader],techniques:[{name:'ui',passes:[pass]}]})
    if(cc.game.renderType===cc.game.RENDER_TYPE_WEBGL) (effect as any).onLoad()
    return effect
}

// 以 CLI 的 catalog 和编译后的 TSX 为唯一输入。同一纹理、同一预制件的并发请求共享一次加载。
export async function installBundles(views: Record<string, View>) {
    const response = await fetch(source('public/catalog.json'))
    if (!response.ok) throw Error('读取资源目录失败')
    const catalog: Catalog = await response.json()
    const {frames = {}, atlases = {}, clips = {}, tables = {}, audio = {}, fonts = {}} = catalog
    const basic = createResources({views:{}, catalog:{fonts, audio, tables}})
    await basic.prepare()
    const cache = new Map<string, cc.Asset>()
    const requests = new Map<string, Promise<cc.Asset>>()
    const owned = new WeakSet<cc.Asset>()
    const textures = new Map<string, Promise<cc.Texture2D>>()
    let busy = 0
    const queue: Array<() => void> = []
    async function decode(path: string) {
        if (busy >= 8) await new Promise<void>(done => queue.push(done))
        else busy++
        try {
            const img = new Image()
            img.src = source(path)
            await img.decode()
            const texture = new cc.Texture2D()
            texture.initWithElement(img)
            owned.add(texture)
            texture.addRef()
            return texture
        } catch {
            throw new Error('图片无法解码 ' + path)
        } finally {
            const next = queue.shift()
            if (next) next()
            else busy--
        }
    }
    function image(file: string) {
        if (!textures.has(file)) textures.set(file,decode(file).catch(error => {
            textures.delete(file)
            throw error
        }))
        return textures.get(file)!
    }
    // 只变换 Web 引擎不认识的字段，保持生成文件和原始清单可逐一核对。
    function adapt(part: Part) {
        const data = part.props
        if (part.type === 'RichTextSDF') {
            part.type = 'RichText'
            data._isSystemFontUsed = true
            data._N$font = null
            data._fontFamily = 'Microsoft YaHei'
        }
        if (part.type === 'LabelSDF') data._lineHeight ||= data._fontSize
        if (part.type === 'MotionStreak' && data._texture?.asset) data._texture.asset += '#texture'
    }
    function dependencies(value: any, needs: Set<string>) {
        if (!value || typeof value !== 'object') return
        if (typeof value.asset === 'string') { needs.add(value.asset); return }
        if (Array.isArray(value.parts)) value.parts.forEach(adapt)
        for (const item of Object.values(value)) dependencies(item,needs)
    }
    async function clipValue(value: any): Promise<any> {
        if (!value || typeof value !== 'object') return value
        if (value.asset) return load(value.asset)
        if (value.xy) return cc.v2(value.xy[0],value.xy[1])
        if (value.xyz) return cc.v3(value.xyz[0],value.xyz[1],value.xyz[2])
        if (value.rgba) return cc.color(value.rgba[0],value.rgba[1],value.rgba[2],value.rgba[3])
        if (value.wh) return cc.size(value.wh[0],value.wh[1])
        if (Array.isArray(value)) return Promise.all(value.map(clipValue))
        return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k,v])=>[k,await clipValue(v)])))
    }
    async function resolveAsset(key: string): Promise<cc.Asset> {
        if (Object.hasOwn(shaders,key)) return loadEffect(key as keyof typeof shaders)
        if (Object.hasOwn(views,key)) {
            const tree = views[key]()
            const needs = new Set<string>()
            dependencies(tree, needs)
            await Promise.all([...needs].map(load))
            const prefab = template(() => tree,cache)
            // 放置网格、建筑加载提示和迷雾手指会读取 prefab.data。其余模板按需实例化。
            if (readTemplates.has(key)) {
                const empty = prefab.data
                prefab.data = cc.instantiate(prefab)
                empty.destroy()
            }
            return prefab
        }
        if (Object.hasOwn(frames,key)) {
            const f = frames[key], texture = await image(f.file)
            const [x,y,w,h] = f.rect ?? [0,0,texture.width,texture.height]
            const frame = new cc.SpriteFrame(texture, cc.rect(x,y,w,h), f.rotated ?? false,
                cc.v2(...(f.offset ?? [0,0])),cc.size(...(f.size ?? [w,h])))
            if (f.edges) [frame.insetLeft,frame.insetTop,frame.insetRight,frame.insetBottom] = f.edges
            return frame
        }
        if (key.endsWith('#texture')) return image(frames[key.slice(0,-8)].file)
        if (Object.hasOwn(atlases,key)) {
            const pairs = await Promise.all(Object.entries(atlases[key]).map(async ([name,id])=>[name.replace(/\.png$/i,''),await load(id)]))
            return Object.assign(new cc.SpriteAtlas(),{ _spriteFrames:Object.fromEntries(pairs) })
        }
        if (Object.hasOwn(clips,key)) return Object.assign(new cc.AnimationClip(),await clipValue(clips[key]))
        if (Object.hasOwn(audio,key) || Object.hasOwn(fonts,key)) await basic.preload()
        return basic.asset(key)
    }
    function load(key: string): Promise<cc.Asset> {
        if (cache.has(key)) return Promise.resolve(cache.get(key)!)
        if (requests.has(key)) return requests.get(key)!
        const task = resolveAsset(key).then(asset=>{
            if (!owned.has(asset) && !basic.owns(asset)) asset.addRef()
            owned.add(asset)
            asset.name = stem(key)
            cache.set(key,asset)
            return asset
        }).finally(()=>requests.delete(key))
        requests.set(key,task)
        return task
    }
    // 同一路径可能有 Texture2D、SpriteFrame 和 SpriteAtlas，路径查找必须同时考虑类型。
    const index = new Map<string,Array<{key:string, cls:typeof cc.Asset}>>()
    function register(group: object, cls: typeof cc.Asset) {
        for (let key of Object.keys(group)) {
            if (!key.startsWith(main+'/') || key.includes('#')) continue
            const path = key.slice(main.length+1).replace(/\.[^.]+$/,'')
            const entries = index.get(path) || []
            if (cls === cc.Texture2D) key += '#texture'
            entries.push({ key, cls })
            index.set(path,entries)
        }
    }
    register(views,cc.Prefab)
    register(shaders,cc.EffectAsset)
    register(atlases,cc.SpriteAtlas)
    register(clips,cc.AnimationClip)
    register(tables,cc.JsonAsset)
    register(audio,cc.AudioClip)
    register(fonts,cc.BitmapFont)
    register(frames,cc.SpriteFrame)
    register(frames,cc.Texture2D)
    function select(path: string, type?: Lookup) {
        return index.get(normalize(path))?.find(row=> !type || row.cls === type || row.cls.prototype instanceof type)?.key
    }
    function request(dir:boolean, path:string|string[], ...args:any[]) {
        const onComplete = args.pop()
        const type = args[0] === cc.Asset || args[0]?.prototype instanceof cc.Asset ? args.shift() : undefined
        const progress = args[0]
        const prefix = normalize(String(path))
        const paths = dir ? [...index.keys()].filter(k=>!prefix || k.startsWith(prefix+'/')) :
            Array.isArray(path) ? path : [path]
        const keys = paths.map(p=>{
            const key = select(p,type)
            return key
        })
        const missing = keys.indexOf(undefined)
        if (!dir && missing >= 0) {
            const error = Error('未收录 ' + main + '/' + paths[missing] + ' · ' + (type?.name || 'Asset'))
            queueMicrotask(()=>onComplete?.(error))
            return
        }
        const ids = keys.filter((k): k is string=>!!k)
        let done=0
        Promise.all(ids.map(async key=>{
            const asset = await load(key)
            if (typeof progress === 'function') progress(++done,ids.length,asset)
            return asset
        })).then(items=>onComplete?.(null,dir || Array.isArray(path) ? items : items[0]),error=>onComplete?.(error))
    }
    const manager = cc.assetManager as any
    const bundle = new (cc as any).AssetManager.Bundle()
    bundle.init({name:main,paths:{},uuids:[]})
    bundle.get = (path:string,type:Lookup)=>cache.get(select(path,type) ?? '') ?? null
    bundle.load = request.bind(null,false)
    bundle.loadDir = request.bind(null,true)
    bundle.release = () => {}
    manager.getBundle = (name:string)=>name === main ? bundle : null
    manager.loadBundle = (name:string,...args:any[])=> {
        const callback = args.pop()
        queueMicrotask(()=>name === main ? callback(null,bundle) : callback(Error('未注册分包 ' + name)))
    }
    const release = manager.releaseAsset.bind(manager)
    manager.releaseAsset = (asset:cc.Asset)=>{ if (!owned.has(asset)) release(asset) }
    return load
}
