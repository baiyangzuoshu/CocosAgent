import { parcel } from '../farm/plots'
import { spatial } from './mesh'

const rad = Math.PI / 180
const limit = (v:number, min:number, max:number) => Math.max(min,Math.min(max,v))

export class Orbit {
    readonly camera: cc.Camera
    onChange?:()=>void
    extended=false
    stop=-1
    yaw = 28
    pitch = 42
    zoom = 1
    x = 4
    z = 4

    constructor(scene: cc.Node, ui: cc.Camera) {
        ui.cullingMask = 1
        ui.depth = 1
        ui.clearFlags = cc.Camera.ClearFlags.DEPTH | cc.Camera.ClearFlags.STENCIL
        const c = this.camera = spatial(scene,'FarmCamera').addComponent(cc.Camera)
        c.depth = 0
        c.alignWithScreen = false
        c.cullingMask = 2
        c.renderStages = 1
        c.ortho = true
        c.nearClip = .1
        c.farClip = 100
        c.backgroundColor = cc.color(162,198,125)
        c.clearFlags = cc.Camera.ClearFlags.COLOR | cc.Camera.ClearFlags.DEPTH | cc.Camera.ClearFlags.STENCIL
        this.sync()
    }

    reset() {
        this.yaw = 28
        this.pitch = 42
        this.zoom = 1
        this.x = this.z = 4
        this.sync()
    }
    turn(dx:number, dy:number) {
        this.yaw = ((this.yaw + dx) % 360 + 360) % 360
        this.pitch = limit(this.pitch+dy,38,66)
        this.sync()
    }
    magnify(ratio:number) {
        this.zoom = limit(this.zoom*ratio,.76,1.95)
        this.sync()
    }
    pan(dx:number, dy:number) {
        const a = this.yaw*rad, k = 2*this.camera.orthoSize / cc.visibleRect.height
        const dz = dy/Math.sin(this.pitch*rad)
        this.x = limit(this.x - k*(Math.cos(a)*dx - Math.sin(a)*dz),1,7)
        this.z = limit(this.z + k*(Math.sin(a)*dx + Math.cos(a)*dz),1,7)
        this.sync()
    }
    sync() {
        if (this.stop>=0) {
            const c=this.camera,x=100+this.stop*5
            c.orthoSize=Math.max(3.4,4.8*cc.visibleRect.height/cc.visibleRect.width)
            c.node.setPosition(x+3,13,18)
            c.node.lookAt(cc.v3(x,.43,3.45),cc.v3(0,1,0))
            c.beforeDraw()
            this.onChange?.()
            return
        }
        const a = this.yaw*rad, p = this.pitch*rad
        const d = 32 * Math.cos(p)
        const c = this.camera
        c.orthoSize = Math.max(5.25, 6.1 * cc.visibleRect.height / cc.visibleRect.width) / this.zoom
        const target = cc.v3(this.x+.45*Math.sin(a),0,this.z+.45*Math.cos(a))
        c.node.setPosition(target.x+d*Math.sin(a),32*Math.sin(p),target.z+d*Math.cos(a))
        c.node.lookAt(target,cc.v3(0,1,0))
        c.beforeDraw()
        this.onChange?.()
    }
    pick(point:cc.Point) {
        const ray = this.camera.getRay(point)
        if (!ray.o || !ray.d) throw new Error('缺少三维拾取能力')
        const {o,d} = ray
        if (Math.abs(d.y)<1e-6) return -1
        const t = -o.y/d.y
        return t>0 ? parcel(o.x + t*d.x, o.z + t*d.z,this.extended) : -1
    }
}
