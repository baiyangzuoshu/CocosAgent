// Creator 2.4 的 MotionStreak 只注册了 WebGL 组装器。Canvas 沿世界坐标轨迹分段绘制原贴图。
export function installCanvasTrail() {
    const Assembler = (cc as any).Assembler
    class CanvasTrail extends Assembler {
        matrix = cc.mat4()
        // MotionStreak.reset 自行清空 _points，并通知组装器清空顶点。
        _renderData = { clear() {} }
        update(trail: any, dt: number) {
            const points = trail._points
            for (const pt of points) pt.time -= dt
            while (points.length && points[0].time <= 0) points.shift()
            trail.node.getWorldMatrix(this.matrix)
            const m = (this.matrix as any).m
            const x = m[12], y = m[13]
            const last = points[points.length - 1]
            const sample = { x, y, time: trail.fadeTime }
            if (last && Math.hypot(last.x-x,last.y-y) < Math.max(0.01,trail.minSeg)) {
                points[points.length - 1] = sample
            } else points.push(sample)
        }
        draw(ctx: CanvasRenderingContext2D, trail: any) {
            const texture = trail.texture?._image
            const points = trail._points
            if (!texture || points.length < 2 || trail.fadeTime <= 0) return 0
            ctx.save()
            if (trail._dstBlendFactor === 1) ctx.globalCompositeOperation = 'lighter'
            for (let i = 1; i < points.length; i++) {
                const a = points[i-1], b = points[i]
                const length = Math.hypot(b.x-a.x,b.y-a.y)
                if (!length) continue
                const start = Math.max(0,a.time/trail.fadeTime)
                const end = Math.min(1,b.time/trail.fadeTime)
                ctx.save()
                ctx.translate(a.x,a.y)
                ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x) - Math.PI/2)
                ctx.globalAlpha = (start+end)/2 * trail.node.opacity/255 * trail._color.a/255
                ctx.drawImage(texture, 0, texture.height*start, texture.width, Math.max(1,texture.height*(end-start)),
                    -trail.stroke/2, 0, trail.stroke, length+0.5)
                ctx.restore()
            }
            ctx.restore()
            return 1
        }
    }
    Assembler.register(cc.MotionStreak, CanvasTrail)
}
