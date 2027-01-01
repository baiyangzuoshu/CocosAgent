// 2.4.15 的龙骨组装器只提供 WebGL 缓冲。Canvas 直接绘制同一份实时插槽顶点。
// 每个顶点依次存储局部 x、y 和归一化的 u、v。蒙皮网格每帧由龙骨运行时更新。
function mesh(ctx: CanvasRenderingContext2D, image: HTMLImageElement, vertices: number[], indices: number[]) {
    for (let i = 0; i < indices.length; i += 3) {
        const p = indices[i] * 4, q = indices[i+1] * 4, r = indices[i+2] * 4
        const x = vertices[p], y = vertices[p+1]
        const u = vertices[p+2] * image.width, v = vertices[p+3] * image.height
        const du = vertices[q+2] * image.width - u, dv = vertices[q+3] * image.height - v
        const eu = vertices[r+2] * image.width - u, ev = vertices[r+3] * image.height - v
        const det = du * ev - dv * eu
        if (Math.abs(det) < 1e-7) continue
        const dx = vertices[q] - x, dy = vertices[q+1] - y
        const ex = vertices[r] - x, ey = vertices[r+1] - y
        const a = (dx*ev - ex*dv)/det, b = (dy*ev - ey*dv)/det
        const c = (du*ex - eu*dx)/det, d = (du*ey - eu*dy)/det
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(x+dx,y+dy)
        ctx.lineTo(x+ex,y+ey)
        ctx.closePath()
        ctx.clip()
        ctx.transform(a,b,c,d,x-a*u-c*v,y-b*u-d*v)
        ctx.drawImage(image,0,0)
        ctx.restore()
    }
}

function transform(ctx: CanvasRenderingContext2D, m: ArrayLike<number>) {
    ctx.transform(m[0],m[1],m[4],m[5],m[12],m[13])
}

function renderSlots(ctx: CanvasRenderingContext2D, armature: any, opacity: number): number {
    let draws = 0
    for (const slot of armature._slots) {
        if (!slot._visible || !slot._displayData) continue
        const alpha = opacity * slot._color.a / 255
        if (alpha <= 0) continue
        ctx.save()
        transform(ctx, slot._matrix.m)
        if (slot.childArmature) {
            draws += renderSlots(ctx, slot.childArmature, alpha)
        } else {
            const image = slot.getTexture()?._image
            const v = slot._localVertices
            if (image && slot._indices.length) {
                ctx.globalAlpha = alpha
                ctx.globalCompositeOperation = slot._blendMode === 1 ? 'lighter' : 'source-over'
                if (v.length === 16 && v[0] === 0 && v[1] === 0 && v[9] > 0 && !slot._deformVertices) {
                    ctx.scale(1, -1)
                    ctx.drawImage(image, v[2]*image.width, v[11]*image.height, v[4], v[9], 0, -v[9], v[4], v[9])
                } else {
                    mesh(ctx, image, v, slot._indices)
                }
                draws++
            }
        }
        ctx.restore()
    }
    return draws
}

export function installDragonCanvas(type: any) {
    const Assembler = (cc as any).Assembler
    class DragonCanvas extends Assembler {
        postDraw() {}
        draw(ctx: CanvasRenderingContext2D, component: any) {
            if (!component._armature) return 0
            ctx.save()
            transform(ctx, component.node._worldMatrix.m)
            const draws = renderSlots(ctx, component._armature, component.node.opacity / 255)
            ctx.restore()
            component.attachUtil._syncAttachedNode()
            return draws
        }
    }
    Assembler.register(type, DragonCanvas)
}
