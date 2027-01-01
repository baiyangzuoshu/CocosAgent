import { gameContext } from '../game-context'
import type { Element } from '../jsx-runtime'
import { resolve, template } from './layout'

type Dict<T> = Record<string, T>
interface Frame {
    file: string
    rect?: [number, number, number, number]
    rotated?: boolean
    offset?: [number, number]
    size?: [number, number]
    edges?: [number, number, number, number]
}
interface Font { file: string, chars: number[][], size: number, height: number }

export interface Catalog {
    frames?: Dict<Frame>
    fonts?: Dict<Font>
    ttfs?: Dict<{ family: string, file: string }>
    clips?: Dict<object>
    atlases?: Dict<Dict<string>>
    tables?: Dict<string>
    audio?: Dict<string>
    spines?: Dict<{ file: string, atlas: string, scale: number, pages: { name: string, file: string }[] }>
}

type Views = Dict<() => Element>
type Progress = (done: number, total: number) => void
export interface ResourceOptions<V extends Views> {
    views: V
    startup?: readonly (keyof V & string)[]
    catalog?: string | Catalog
    concurrency?: number
}

declare global {
    interface Window {
        embeddedImages?: Dict<string>
        cocosFiles?: Dict<string>
    }
}

function url(path: string) {
    if (!/^(assets|public)\//.test(path) || path.split('/').some(p => !p || p === '.' || p === '..')) {
        throw new Error('资源路径无效 ' + path)
    }
    if (gameContext) return gameContext.url(path)
    return window.embeddedImages?.[path] || window.cocosFiles?.[path] ||
        path.split('/').map(encodeURIComponent).join('/')
}
async function json(path: string) {
    const response = await fetch(url(path))
    if (!response.ok) throw new Error(path + ' 加载失败 ' + response.status)
    try { return await response.json() } catch { throw new Error('JSON 无法解析 ' + path) }
}
function texture(source: HTMLImageElement | HTMLCanvasElement) {
    const tex = new cc.Texture2D()
    tex.initWithElement(source)
    return gameContext?.own(tex) ?? tex
}

function controls(put: (key: string, item: cc.Asset) => void) {
    const colors: Dict<string> = { white: '#fff', button: '#fff', pressed: '#d2d2d2', disabled: '#ccc',
        toggle: '#182d49', panel: '#ddd', track: '#aaa', knob: '#eee', field: '#2a8c48', check: '#fff', spark: '#fff' }
    for (const [name, color] of Object.entries(colors)) {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 32
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = color
        if (name === 'white') ctx.fillRect(0, 0, 32, 32)
        else if (name === 'field') {
            ctx.strokeStyle = color
            ctx.lineWidth = 4
            ctx.beginPath()
            ctx.moveTo(6, 16)
            ctx.lineTo(13, 24)
            ctx.lineTo(27, 7)
            ctx.stroke()
        } else if (name === 'spark') {
            const halo = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
            halo.addColorStop(0, '#fff')
            halo.addColorStop(1, 'rgba(255,255,255,0)')
            ctx.fillStyle = halo
            ctx.fillRect(0, 0, 32, 32)
        } else {
            ctx.beginPath()
            ctx.roundRect(1, 1, 30, 30, 6)
            ctx.fill()
            ctx.strokeStyle = '#737881'
            ctx.stroke()
        }
        const frame = new cc.SpriteFrame(texture(canvas))
        frame.insetLeft = frame.insetBottom = frame.insetTop = frame.insetRight = 8
        put('builtin/' + name, frame)
    }
}

function bitmapFont(info: Font, image: cc.Texture2D) {
    const font = new cc.BitmapFont()
    const fontDefDictionary: Dict<object> = {}
    for (const [code, x, y, width, height, xOffset, yOffset, xAdvance] of info.chars) {
        fontDefDictionary[code] = { rect: cc.rect(x, y, width, height), xOffset, yOffset, xAdvance }
    }
    Object.assign(font, {
        fontSize: info.size, spriteFrame: new cc.SpriteFrame(image),
        _fntConfig: { fontSize: info.size, commonHeight: info.height, fontDefDictionary, kerningDict: {} }
    })
    ;(font as any).onLoad()
    return font
}

// 一份目录对应一组缓存。prepare 只解码首屏所需的图片，preload 补齐其余资源，表格按键请求。
export function createResources<V extends Views>(options: ResourceOptions<V>) {
    const { views, startup = [], catalog = 'public/catalog.json', concurrency = 8 } = options
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
        throw new Error('纹理解码并发数应为 1 到 32 的整数')
    }
    const cache = new Map<string, cc.Asset>()
    const pending = new Map<string, Promise<cc.JsonAsset>>()
    const images = new Map<string, cc.Texture2D>()
    const faces: FontFace[] = []
    let index: Catalog
    let prepared: Promise<void> | undefined, loaded: Promise<void> | undefined
    let disposed = false
    gameContext?.defer(dispose)

    function active() {
        if (disposed) throw new Error('资源目录已释放')
    }
    function put(key: string, asset: cc.Asset) {
        active()
        if (cache.has(key)) throw new Error('资源键冲突 ' + key)
        gameContext?.own(asset)
        cache.set(key, asset.addRef())
    }
    function frame(key: string) {
        const item = cache.get(key)
        if (!(item instanceof cc.SpriteFrame)) throw new Error('图集引用了未加载的精灵帧 ' + key)
        return item
    }
    async function loadImages(paths: Set<string>, progress?: Progress) {
        const todo = [...paths].filter(path => !images.has(path))
        let next = 0, done = 0
        async function worker() {
            while (next < todo.length) {
                const path = todo[next++]
                let tex: cc.Texture2D
                if (gameContext) {
                    tex = await gameContext.texture(path)
                    active()
                } else {
                    const image = new Image()
                    image.src = url(path)
                    try { await image.decode() } catch { throw new Error('图片无法解码 ' + path) }
                    active()
                    tex = texture(image)
                }
                tex.addRef()
                images.set(path, tex)
                progress?.(++done, todo.length)
            }
        }
        if (!todo.length) progress?.(0, 0)
        await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker))
    }

    // 动画、嵌套视图和图集都可以间接引用纹理。只扫描声明，不执行游戏组件。
    async function stage(keys: readonly string[], trees: Map<string, Element>, progress?: Progress, fontsReady?: Promise<unknown>) {
        const { frames = {}, clips = {}, fonts = {}, atlases = {}, audio = {} } = index
        const needs = new Set<string>()
        function visit(value: unknown) {
            if (!value || typeof value !== 'object') return
            if ('asset' in value && typeof value.asset === 'string') collect(value.asset)
            else for (const item of Object.values(value)) visit(item)
        }
        function collect(key: string) {
            if (needs.has(key)) return
            needs.add(key)
            if (trees.has(key)) visit(trees.get(key))
            if (Object.hasOwn(clips, key)) visit(clips[key])
            if (Object.hasOwn(atlases, key)) for (const frameKey of Object.values(atlases[key])) collect(frameKey)
        }
        for (const key of keys) collect(key)
        const paths = new Set<string>()
        for (const key of needs) {
            const file = frames[key]?.file ?? fonts[key]?.file
            if (file) paths.add(file)
            for (const page of index.spines?.[key]?.pages ?? []) paths.add(page.file)
        }
        // 离线包中的图片可能先于字体解码完成，两者就绪后才能解析引用。
        await Promise.all([loadImages(paths, progress), fontsReady])
        active()
        for (const [key, info] of Object.entries(frames)) {
            const image = images.get(info.file)
            if (!image || cache.has(key)) continue
            const rect = info.rect ?? [0, 0, image.width, image.height]
            const size = info.size ?? [rect[2], rect[3]]
            const item = new cc.SpriteFrame(image, cc.rect(...rect), info.rotated ?? false,
                cc.v2(...(info.offset ?? [0, 0])), cc.size(...size))
            if (info.edges) [item.insetLeft, item.insetTop, item.insetRight, item.insetBottom] = info.edges
            item.name = key.slice(key.lastIndexOf('#') + 1).replace(/\.png$/, '')
            put(key, item)
        }
        for (const key of needs) {
            if (cache.has(key)) continue
            const skeleton = index.spines?.[key]
            if (skeleton) {
                const data = new (globalThis as any).sp.SkeletonData()
                data._uuid = key
                data.name = key.split('/').pop()
                data.skeletonJson = await json(skeleton.file)
                data.atlasText = skeleton.atlas
                data.scale = skeleton.scale
                data.textures = skeleton.pages.map(page => images.get(page.file))
                data.textureNames = skeleton.pages.map(page => page.name)
                put(key, data)
            } else if (Object.hasOwn(fonts, key)) put(key, bitmapFont(fonts[key], images.get(fonts[key].file)!))
            else if (Object.hasOwn(atlases, key)) {
                const items = Object.entries(atlases[key]).map(([name, id]) => [name, frame(id)])
                put(key, Object.assign(new cc.SpriteAtlas(), { _spriteFrames: Object.fromEntries(items) }))
            } else if (Object.hasOwn(audio, key)) {
                const player = new Audio()
                player.preload = 'none'
                player.src = url(audio[key])
                put(key, Object.assign(new cc.AudioClip(), { name: key, loadMode: 1, _nativeAsset: player, loaded: true }))
            } else if (Object.hasOwn(clips, key)) put(key, new cc.AnimationClip())
            else throw new Error('未找到资源 ' + key)
        }
        for (const key of needs) {
            if (Object.hasOwn(clips, key)) Object.assign(cache.get(key)!, resolve(clips[key], cache))
        }
    }

    async function init(keys: readonly string[], progress?: (percent: number) => void) {
        index = typeof catalog === 'string' ? await json(catalog) : catalog
        active()
        controls(put)
        const used = new Set(cache.keys())
        for (const group of [views, index.frames, index.clips, index.fonts, index.ttfs, index.atlases, index.spines, index.audio, index.tables]) {
            for (const key of Object.keys(group ?? {})) {
                if (!key || used.has(key)) throw new Error('资源键冲突 ' + key)
                used.add(key)
            }
        }
        const trees = new Map<string, Element>()
        for (const [key, view] of Object.entries(views)) {
            const tree = view()
            trees.set(key, tree)
            put(key, template(() => tree, cache))
        }
        const fonts = Object.entries(index.ttfs ?? {}).map(async ([key, info]) => {
            const font = await new FontFace(info.family, 'url("' + url(info.file) + '")').load()
            active()
            document.fonts.add(font)
            faces.push(font)
            put(key, Object.assign(new cc.TTFFont(), { _nativeAsset: font.family }))
        })
        await stage(keys, trees, (done, total) => {
            if (total && done < total) progress?.(Math.floor(done * 100 / total))
        }, Promise.all(fonts))
        progress?.(100)
    }
    // 首次启动时将根视图和额外首屏资源合并。已提前初始化的目录仍可挂载其他根视图。
    let entry: string | undefined
    function prepare(progress?: (percent: number) => void, view?: keyof V & string): Promise<void> {
        active()
        if (!prepared) {
            entry = view
            prepared = init(view ? [view, ...startup] : startup, progress)
        }
        if (view && view !== entry && !startup.includes(view)) return preload()
        return prepared
    }
    function preload(progress?: Progress) {
        active()
        return loaded ??= prepare().then(() => {
            const keys = [index.frames, index.fonts, index.clips, index.atlases, index.spines, index.audio]
                .flatMap(group => Object.keys(group ?? {})).filter(key => !cache.has(key))
            return stage(keys, new Map(), progress)
        })
    }
    async function load(key: string): Promise<cc.Asset> {
        await prepare()
        active()
        const value = cache.get(key)
        if (value) return value
        const tables = index.tables ?? {}
        if (!Object.hasOwn(tables, key)) throw new Error('未加载或未声明资源 ' + key)
        if (!pending.has(key)) {
            pending.set(key, json(tables[key]).then(data => {
                const item = new cc.JsonAsset()
                item.json = data
                put(key, item)
                return item
            }).finally(() => pending.delete(key)))
        }
        return pending.get(key)!
    }
    function asset(key: string): Promise<cc.Asset>
    function asset<T extends cc.Asset>(key: string, kind: new (...args: any[]) => T): Promise<T>
    async function asset(key: string, kind?: typeof cc.Asset) {
        const value = await load(key)
        if (kind && !(value instanceof kind)) throw new Error('资源类型不匹配 ' + key)
        return value
    }
    async function instantiate(key: keyof V & string) {
        return cc.instantiate(await asset(key, cc.Prefab))
    }
    function dispose() {
        if (disposed) return
        disposed = true
        for (const face of faces) document.fonts.delete(face)
        faces.length = 0
        for (const item of cache.values()) item.decRef()
        cache.clear()
        for (const image of images.values()) {
            if (gameContext) gameContext.drop(image)
            else image.decRef()
        }
        images.clear()
        pending.clear()
    }
    return { prepare, preload, asset, instantiate, dispose, owns: (item: cc.Asset) => Array.from(cache.values()).includes(item) }
}
