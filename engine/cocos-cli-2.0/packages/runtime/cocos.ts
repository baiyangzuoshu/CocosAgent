import type { Bind } from './signals'
import type { ButtonProps, CanvasProps, Kind, LabelProps, NodeProps, Size, SpriteProps } from './elements'

export interface RuntimeOptions {
    size: Size
    frame: (src: string) => cc.SpriteFrame | undefined
    retain?: (key: string) => import('./assets').Lease
    material?: cc.Material | null
}

type Dispose = (cleanup: () => void) => void

export function configure(node: cc.Node, kind: Kind, props: NodeProps, options: RuntimeOptions, dispose: Dispose) {
    function component<T extends cc.RenderComponent>(Type: new () => T): T {
        const result = node.addComponent(Type)
        if (options.material) result.setMaterial(0, options.material)
        return result
    }
    function sprite(url: string) {
        const frame = options.frame(url)
        if (!frame) throw new Error('图片尚未就绪 · ' + node.name)
        const sp = component(cc.Sprite)
        if (props.size) sp.sizeMode = cc.Sprite.SizeMode.CUSTOM
        if (options.retain) dispose(options.retain(url).release)
        else {
            frame.addRef()
            dispose(() => frame.decRef())
        }
        sp.spriteFrame = frame
    }
    if (kind === 'Scene') return
    if (kind === 'Canvas') {
        const canvasProps: CanvasProps = props
        const [width, height] = canvasProps.size ?? options.size
        node.setPosition(width / 2, height / 2)
        node.setContentSize(width, height)
        const canvas = node.addComponent(cc.Canvas)
        canvas.designResolution = cc.size(width, height)
        canvas.fitWidth = canvasProps.fitWidth ?? true
        canvas.fitHeight = canvasProps.fitHeight ?? true
        if (options.material) {
            const cameraNode = new cc.Node('HarborCamera')
            cameraNode.parent = node
            const camera = cameraNode.addComponent(cc.Camera)
            const flags = cc.Camera.ClearFlags
            camera.clearFlags = flags.COLOR | flags.DEPTH | flags.STENCIL
            camera.renderStages = 1 | 2
        }
        return
    }
    function bind<T extends string | number | boolean>(input: Bind<T> | undefined, write: (value: T) => void) {
        if (input === undefined) return
        if (typeof input !== 'object') return write(input)
        dispose(input.subscribe(value => {
            if (cc.isValid(node, true)) write(value)
        }))
        write(input.value)
    }
    bind(props.x, value => { node.x = value })
    bind(props.y, value => { node.y = value })
    bind(props.active, value => { node.active = value })
    bind(props.scale, value => { node.scale = value })
    bind(props.angle, value => { node.angle = value })
    bind(props.opacity, value => { node.opacity = value })
    bind(props.color, value => { node.color = cc.Color.fromHEX(new cc.Color(), value) })

    if (kind === 'Sprite') sprite((props as SpriteProps).src)
    if (kind === 'Label') {
        const p = props as LabelProps
        const label = component(cc.Label)
        bind(p.fontFamily ?? 'Microsoft YaHei', value => { label.fontFamily = value })
        bind(p.fontSize ?? 24, value => {
            label.fontSize = value
            label.lineHeight = Math.ceil(value * 1.22)
        })
        label.verticalAlign = cc.Label.VerticalAlign.CENTER
        bind(p.bold ?? false, value => { label.enableBold = value })
        bind(p.text, value => { label.string = String(value) })
    }
    if (kind === 'Button') {
        const p = props as ButtonProps
        if (p.src) sprite(p.src)
        const control = node.addComponent(cc.Button)
        control.target = node
        bind(p.interactable ?? true, value => { control.interactable = value })
        control.transition = cc.Button.Transition.SCALE
        control.zoomScale = p.zoomScale ?? 0.96
        control.duration = p.duration ?? 0.08
        node.on('click', p.onClick)
        dispose(() => node.off('click', p.onClick))
    }
    if (props.size) node.setContentSize(...props.size)
}
