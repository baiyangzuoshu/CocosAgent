// 每个面使用独立颜色，颜色由建模代码给出，GPU 负责世界变换与深度测试。
export type P = [number, number, number]
export function tone(color: number, k: number) {
    const c = (v: number) => Math.min(255, Math.round((v & 255) * k))
    return c(color >> 16) * 65536 + c(color >> 8) * 256 + c(color)
}

export class Geometry {
    positions: number[] = []
    colors: number[] = []
    indices: number[] = []
    min: P = [Infinity, Infinity, Infinity]
    max: P = [-Infinity, -Infinity, -Infinity]

    vertex(p: P, color: number) {
        const id = this.positions.length / 3
        if (id >= 65535) throw new Error('网格顶点过多，请拆分几何批次')
        this.positions.push(...p)
        this.colors.push(color >> 16, color >> 8 & 255, color & 255, 255)
        for (let i=0; i<3; ++i) {
            this.min[i] = Math.min(this.min[i], p[i])
            this.max[i] = Math.max(this.max[i], p[i])
        }
        return id
    }
    face(color: number, ...points: P[]) {
        const first = this.positions.length / 3
        points.forEach(p => this.vertex(p, color))
        for (let j=2; j<points.length; j++) this.indices.push(first, first+j-1, first+j)
    }
    box(x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
        const a = x-w/2, b = x+w/2, l = z-d/2, r = z+d/2, t = y+h
        this.face(c,[a,t,l],[a,t,r],[b,t,r],[b,t,l])
        this.face(tone(c,.82),[a,y,r],[b,y,r],[b,t,r],[a,t,r])
        this.face(tone(c,.68),[a,y,l],[a,t,l],[b,t,l],[b,y,l])
        this.face(tone(c,.63),[b,y,l],[b,t,l],[b,t,r],[b,y,r])
        this.face(tone(c,.91),[a,y,l],[a,y,r],[a,t,r],[a,t,l])
        this.face(tone(c,.56),[a,y,l],[b,y,l],[b,y,r],[a,y,r])
    }
}

const gfx = cc.gfx as typeof cc.gfx & cc.VertexAPI
// 不使用模板的精灵着色器。3D 顶点与索引为本项目生成，顶点颜色以 RGBA8 存放。
export function valleyMaterial() {
    const effect = new cc.EffectAsset()
    const name = 'valley-color'
    const shader = {
        name,
        glsl1: {
            vert: `precision highp float;
                attribute vec3 a_position;
                attribute vec4 a_color;
                uniform mat4 cc_matWorld;
                uniform mat4 cc_matViewProj;
                varying lowp vec4 pigment;
                void main() {
                    pigment = a_color;
                    gl_Position = cc_matViewProj * cc_matWorld * vec4(a_position, 1.);
                }`,
            frag: `precision mediump float;
                varying lowp vec4 pigment;
                void main() { gl_FragColor = pigment; }`
        },
        defines: [], extensions: [], uniforms: [],
        attributes: [{ name:'a_position' }, { name:'a_color' }]
    }
    const pass = {
        program: name, stage: 'opaque', name,
        rasterizerState: { cullMode: gfx.CULL_NONE },
        depthStencilState: { depthTest:true, depthWrite:true, depthFunc:gfx.DS_FUNC_LESS },
        blendState: { targets: [{ blend:false }] }
    }
    Object.assign(effect, { name, shaders: [shader], techniques: [{ name, passes:[pass] }] })
    effect.onLoad()
    return cc.Material.create(effect, 0).addRef()
}

export function spatial(parent: cc.Node, name: string) {
    const n = new cc.Node(name)
    n.is3DNode = true
    n.groupIndex = 1
    n.parent = parent
    return n
}

export class Model {
    readonly node: cc.Node
    private renderer: cc.MeshRenderer
    private shape?: cc.Mesh
    constructor(parent: cc.Node, name: string, material: cc.Material, data: Geometry) {
        this.node = spatial(parent,name)
        // 播种会在已激活的场景中新建行。材质就绪前避免 2.4.15 立即预加载空材质。
        this.node.active = false
        this.renderer = this.node.addComponent(cc.MeshRenderer)
        this.renderer.setMaterial(0,material)
        this.replace(data)
        this.node.active = true
    }
    replace(data: Geometry) {
        // 运行时网格由这个 Model 独占。换好引用再释放旧顶点和索引缓冲。
        const mesh = new cc.Mesh()
        const format = new gfx.VertexFormat([
            { name: gfx.ATTR_POSITION, type:gfx.ATTR_TYPE_FLOAT32, num:3 },
            { name: gfx.ATTR_COLOR, type:gfx.ATTR_TYPE_UINT8, num:4, normalize:true }
        ])
        mesh.init(format,data.positions.length / 3)
        mesh.setVertices(gfx.ATTR_POSITION,data.positions)
        mesh.setVertices(gfx.ATTR_COLOR,data.colors)
        mesh.setIndices(data.indices)
        mesh.setBoundingBox(cc.v3(...data.min),cc.v3(...data.max))
        this.renderer.mesh = mesh
        this.shape?.destroy()
        this.shape = mesh
    }
    // 只移动叶片上部的顶点，着根点、支架与地块坐标保持原值。
    sway(data:Geometry,phase:number) {
        const v=data.positions.slice()
        for(let i=0;i<v.length;i+=3) {
            const weight=Math.max(0,v[i+1]-.12)
            v[i]+=Math.sin(phase+v[i+2]*.87+v[i]*.43)*weight*.056
        }
        this.shape?.setVertices(gfx.ATTR_POSITION,v)
    }
    dispose() {
        if (cc.isValid(this.renderer)) this.renderer.mesh = null
        this.shape?.destroy()
        this.shape = undefined
    }
}
