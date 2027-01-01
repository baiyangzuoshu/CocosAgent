// 2.4.15 的 Spine 组装器只写入 WebGL 缓冲。Canvas 复用同一套骨骼和动画状态。
export function installSpineCanvas() {
    const Skeleton = (globalThis as any).sp?.Skeleton
    if (!Skeleton) return
    const Assembler = (cc as any).Assembler
    class CanvasSpine extends Assembler {
        vertices = new Float32Array(8)
        // Skeleton 固定开启后绘制标记。Canvas 的变换在本次 draw 末尾已恢复。
        postDraw() {}
        draw(ctx: CanvasRenderingContext2D, component: any) {
            const skeleton = component._skeleton
            if (!skeleton) return 0
            skeleton.updateWorldTransform()
            const world = component.node._worldMatrix.m
            ctx.save()
            ctx.transform(world[0], world[1], world[4], world[5], world[12], world[13])
            const alpha = component.node.opacity / 255 * skeleton.color.a
            let draws = 0
            for (const slot of skeleton.drawOrder) {
                if (!slot?.bone.active) continue
                const part = slot.getAttachment()
                const image = part?.region?.texture?._texture?._image
                if (!image || !part.uvs || !part.computeWorldVertices) continue
                const opacity = alpha * part.color.a * slot.color.a
                if (opacity <= 0) continue
                ctx.globalAlpha = opacity
                ctx.globalCompositeOperation = slot.data.blendMode === 1 ? 'lighter' : 'source-over'
                if (part.triangles) {
                    const len = part.worldVerticesLength
                    if (this.vertices.length < len) this.vertices = new Float32Array(len)
                    part.computeWorldVertices(slot, 0, len, this.vertices, 0, 2)
                    const t = part.triangles
                    for (let i = 0; i < t.length; i += 3) {
                        paint(ctx, image, this.vertices, part.uvs, t[i]*2, t[i+1]*2, t[i+2]*2, true)
                    }
                } else {
                    part.computeWorldVertices(slot.bone, this.vertices, 0, 2)
                    paint(ctx, image, this.vertices, part.uvs, 0, 2, 4, false)
                }
                draws++
            }
            ctx.restore()
            component.attachUtil._syncAttachedNode()
            return draws
        }
    }
    Assembler.register(Skeleton, CanvasSpine)
}

// 求出贴图像素到骨骼局部坐标的仿射变换。矩形附件一次绘制，网格沿三角形裁剪。
function paint(ctx: CanvasRenderingContext2D, image: HTMLImageElement, xy: Float32Array,
    uv: ArrayLike<number>, i: number, j: number, k: number, clip: boolean) {
    const u = uv[i]*image.width, v = uv[i+1]*image.height
    const uj = uv[j]*image.width, vj = uv[j+1]*image.height
    const uk = uv[k]*image.width, vk = uv[k+1]*image.height
    const det = (uj-u)*(vk-v) - (uk-u)*(vj-v)
    if (Math.abs(det) < 1e-7) return
    const x = xy[i], y = xy[i+1]
    const a = ((xy[j]-x)*(vk-v) - (xy[k]-x)*(vj-v)) / det
    const b = ((xy[j+1]-y)*(vk-v) - (xy[k+1]-y)*(vj-v)) / det
    const c = ((xy[k]-x)*(uj-u) - (xy[j]-x)*(uk-u)) / det
    const d = ((xy[k+1]-y)*(uj-u) - (xy[j+1]-y)*(uk-u)) / det
    const left = Math.min(u,uj,uk), top = Math.min(v,vj,vk)
    const w = Math.max(u,uj,uk) - left, h = Math.max(v,vj,vk) - top
    ctx.save()
    if (clip) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(xy[j], xy[j+1])
        ctx.lineTo(xy[k], xy[k+1])
        ctx.closePath()
        ctx.clip()
    }
    ctx.transform(a, b, c, d, x - a*u - c*v, y - b*u - d*v)
    ctx.drawImage(image, left, top, w, h, left, top, w, h)
    ctx.restore()
}
