import { gameContext } from './game-context'

type RecordInfo = {
    file: string, remote?: string, sha256: string, bytes: number
    rect: [number, number, number, number]
}
export type Catalog = { format: 1, keys: Record<string, string>, objects: Record<string, RecordInfo> }
export interface Lease { readonly frame: cc.SpriteFrame, release(): void }
type Texture = { ready: Promise<cc.Texture2D>, refs: number, value?: cc.Texture2D }
type Frame = { texture: Texture, info: RecordInfo, refs: number, value?: cc.SpriteFrame }

async function texture(info: RecordInfo) {
    if (gameContext) return (await gameContext.texture(info.file)).addRef()
    const embedded = (globalThis as { embeddedImages?: Record<string, string> }).embeddedImages?.[info.file]
    const url = embedded || new URL(info.remote || info.file, document.baseURI).href
    const response = await fetch(url, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error('图片下载失败 ' + response.status)
    const bytes = await response.arrayBuffer()
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
    if (bytes.byteLength !== info.bytes || hash !== info.sha256) throw new Error('图片校验失败 ' + info.file)
    const image = new Image()
    image.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    try {
        await image.decode()
        const tex = new cc.Texture2D()
        tex.initWithElement(image)
        if (!tex.loaded) await new Promise<void>(done => tex.once('load', done))
        return tex.addRef()
    } finally { URL.revokeObjectURL(image.src) }
}

// 2.4.15 手工创建的帧没有 AssetDB UUID。池持有一份原生引用，最后一个使用方退出时显式销毁。
function free(asset?: cc.Asset) {
    if (!asset) return
    asset.decRef(false)
    if (!asset.refCount && cc.isValid(asset, true)) asset.destroy()
}

export class AssetPool {
    private readonly frames = new Map<string, Frame>()
    private readonly textures = new Map<string, Texture>()
    constructor(private readonly catalog: Catalog) {
        if (catalog?.format !== 1) throw new Error('缺少资源索引')
    }
    private id(key: string) {
        const id = this.catalog.keys[key]
        if (typeof id !== 'string') throw new Error('资源键不存在 ' + key)
        return id
    }
    frame = (key: string) => this.frames.get(this.catalog.keys[key])?.value
    private drop(id: string, entry: Frame) {
        if (--entry.refs) return
        this.frames.delete(id)
        free(entry.value)
        if (!--entry.texture.refs) {
            this.textures.delete(entry.info.sha256)
            if (gameContext && entry.texture.value) gameContext.drop(entry.texture.value)
            else free(entry.texture.value)
        }
    }
    private lease(id: string, entry: Frame): Lease {
        let active = true
        const frame = entry.value!.addRef()
        return { frame, release: () => {
            if (!active) return
            active = false
            frame.decRef(false)
            this.drop(id, entry)
        } }
    }
    retain = (key: string) => {
        const id = this.id(key)
        const frame = this.frames.get(id)
        if (!frame?.value) throw new Error('图片尚未就绪 ' + key)
        frame.refs++
        return this.lease(id, frame)
    }
    async acquire(key: string, signal?: AbortSignal): Promise<Lease> {
        signal?.throwIfAborted()
        const id = this.id(key)
        let entry = this.frames.get(id)
        if (!entry) {
            const info = this.catalog.objects[id]
            let tex = this.textures.get(info.sha256)
            if (!tex) {
                tex = { ready: texture(info), refs: 0 }
                this.textures.set(info.sha256, tex)
            }
            tex.refs++
            entry = { info, texture: tex, refs: 0 }
            this.frames.set(id, entry)
        }
        entry.refs++
        try {
            const tex = entry.texture.value = await entry.texture.ready
            signal?.throwIfAborted()
            if (!entry.value) entry.value = new cc.SpriteFrame(tex, cc.rect(...entry.info.rect)).addRef()
            return this.lease(id, entry)
        } catch (error) {
            this.drop(id, entry)
            throw error
        }
    }
    async group(keys: readonly string[], signal?: AbortSignal) {
        const results = await Promise.allSettled([...new Set(keys)].map(key => this.acquire(key, signal)))
        const release = () => {
            for (const r of results) if (r.status === 'fulfilled') r.value.release()
        }
        const error = results.find(r => r.status === 'rejected')
        if (error || signal?.aborted) {
            release()
            throw error?.reason ?? signal?.reason
        }
        return release
    }
    snapshot() {
        return {
            textures: this.textures.size,
            frames: Array.from(this.frames, ([id, frame]) => ({
                id, refs: frame.refs, native: frame.value?.refCount, texture: frame.info.sha256
            }))
        }
    }
}
