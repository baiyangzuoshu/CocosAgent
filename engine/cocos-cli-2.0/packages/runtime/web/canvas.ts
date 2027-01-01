import { installSpineCanvas } from './spine-canvas'

// 针对 2.4.15 的 Canvas 渲染接口。在引擎选择后端之后注册，不修改上游源码。
export function installCanvas() {
    installSpineCanvas()
    const Assembler = (cc as any).Assembler
    const spriteRenderers = (cc.Sprite as any).__assembler__
    class TrimmedSprite extends spriteRenderers.Simple {
        updateVerts(sprite: cc.Sprite) {
            super.updateVerts(sprite)
            if (sprite.trim) return
            // 基类已计算原图的左下角偏移。绘制尺寸也需要按裁剪框的比例折算。
            const frame = sprite.spriteFrame
            const raw = frame.getOriginalSize(), rect = frame.getRect()
            const v = this._renderData.vertices[1]
            const width = sprite.node.width * rect.width / raw.width
            const height = sprite.node.height * rect.height / raw.height
            v.x = frame.isRotated() ? height : width
            v.y = frame.isRotated() ? width : height
        }
    }
    Assembler.register(cc.Sprite, {
        ...spriteRenderers,
        getConstructor(sprite: cc.Sprite) {
            const ctor = spriteRenderers.getConstructor(sprite)
            return ctor === spriteRenderers.Simple ? TrimmedSprite : ctor
        }
    })

    // 保留引擎的发射、寿命、重力和旋转模拟，仅把四顶点写入 CPU 数组。
    class ParticleBuffer {
        _vData = new Float32Array(0)
        _uintVData = new Uint32Array(0)
        request(vertices: number) {
            if (vertices * 5 <= this._vData.length) return
            const data = new Float32Array(vertices * 5)
            data.set(this._vData)
            this._vData = data
            this._uintVData = new Uint32Array(data.buffer)
        }
        reset() {}
        uploadData() {}
    }
    class CanvasParticles extends Assembler {
        _vfmt = { _bytes: 20 }
        _ia = { _count: 0 }
        buffer = new ParticleBuffer()
        getBuffer() { return this.buffer }
        draw(ctx: CanvasRenderingContext2D, system: any) {
            const frame = system._renderSpriteFrame
            if (!frame || !this._ia._count) return 0
            const source = frame.getTexture()._image
            const rect = frame.getRect()
            const data = this.buffer._vData
            const type = cc.ParticleSystem.PositionType
            ctx.save()
            if (system.positionType !== type.FREE) {
                const node = system.positionType === type.RELATIVE ? system.node.parent : system.node
                const m = node._worldMatrix.m
                ctx.transform(m[0], m[1], m[4], m[5], m[12], m[13])
            }
            if (system._dstBlendFactor === 1) ctx.globalCompositeOperation = 'lighter'
            for (let i = 0; i < this._ia._count / 6; i++) {
                const o = i * 20
                ctx.save()
                ctx.globalAlpha = system.node.opacity / 255 * (this.buffer._uintVData[o + 4] >>> 24) / 255
                // 左上角为 Canvas 原点。两个基向量分别指向右上、左下。
                ctx.transform(data[o + 15] - data[o + 10], data[o + 16] - data[o + 11],
                    data[o] - data[o + 10], data[o + 1] - data[o + 11], data[o + 10], data[o + 11])
                ctx.drawImage(source, rect.x, rect.y, rect.width, rect.height, 0, 0, 1, 1)
                ctx.restore()
            }
            ctx.restore()
            return 1
        }
    }
    Assembler.register(cc.ParticleSystem, CanvasParticles)
    const labels = (cc.Label as any).__assembler__
    class CanvasDistanceText extends labels.Bmfont {
        draw(ctx: CanvasRenderingContext2D, label: any) {
            if (!label._N$outlineColor) return super.draw(ctx, label)
            const m = label.node._worldMatrix.m
            ctx.save()
            ctx.transform(m[0], m[1], m[4], m[5], m[12], m[13])
            ctx.scale(1, -1)
            ctx.globalAlpha = label.node.opacity / 255
            if (label._N$enableShadow) {
                ctx.shadowColor = label._N$shadowColor.toCSS()
                ctx.shadowOffsetX = label._N$shadowOffset.x
                ctx.shadowOffsetY = label._N$shadowOffset.y
                ctx.shadowBlur = 1
            }
            const v = this._renderData.vertices
            for (let i = 0; i < v.length; i += 2) {
                const a = v[i], b = v[i + 1]
                if (b.u <= a.u || b.v <= a.v) continue
                const glyph = rasterize(label, a.u, a.v, b.u - a.u, b.v - a.v)
                ctx.drawImage(glyph, a.x, -b.y, b.x - a.x, b.y - a.y)
            }
            ctx.restore()
            return 1
        }
    }
    Assembler.register(cc.Label, {
        ...labels,
        getConstructor(label: cc.Label) {
            const ctor = labels.getConstructor(label)
            return ctor === labels.Bmfont ? CanvasDistanceText : ctor
        }
    })
}

// Canvas 按需生成字形缓存，不为每种描边重复创建整张字库。
const textures = new WeakMap<cc.Texture2D, Map<string, HTMLCanvasElement>>()
function rasterize(label: any, x: number, y: number, w: number, h: number) {
    const ink = label.node.color, stroke = label._N$outlineColor
    const edge = label._N$enableOutline ? label._N$thickness : 0.5
    const soft = label._N$softness
    const texture = label._frame._texture
    let glyphs = textures.get(texture)
    if (!glyphs) textures.set(texture, glyphs = new Map())
    const key = [ink.toHEX(), stroke.toHEX(), edge, soft, x, y, w, h].join('/')
    const cached = glyphs.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(w * 3)
    canvas.height = Math.ceil(h * 3)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(texture._image, x, y, w, h, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const p = pixels.data
    function smooth(distance: number) {
        const f = Math.max(0, Math.min(1, 0.5 + distance / (2 * soft)))
        return f * f * (3 - 2 * f)
    }
    for (let i = 0; i < p.length; i += 4) {
        const d = p[i + 3] / 255
        const a = smooth(d - 0.5)
        p[i] = ink.r * a + stroke.r * (1 - a)
        p[i+1] = ink.g * a + stroke.g * (1 - a)
        p[i+2] = ink.b * a + stroke.b * (1 - a)
        p[i+3] = 255 * smooth(d - edge)
    }
    ctx.putImageData(pixels, 0, 0)
    if (glyphs.size >= 256) glyphs.delete(glyphs.keys().next().value!)
    glyphs.set(key, canvas)
    return canvas
}
