// 仅供开发编译。发布编译把此模块替换为空实现。
import { observe, type Instance } from './instances'

const live = new Map<number, { node: cc.Node, describe: () => Instance & { active: boolean } }>()
const events: object[] = []
const session = crypto.randomUUID()
let state: () => object = () => ({})
let serial = 0
export function connect(snapshot: () => object) { state = snapshot }

function measure(node: cc.Node) {
    const world = node.convertToWorldSpaceAR(cc.v2())
    const point = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
    const view = cc.view, vp = view.getViewportRect(), dpr = view.getDevicePixelRatio()
    const rect = cc.game.canvas.getBoundingClientRect()
    return { x: rect.left + (point.x * view.getScaleX() + vp.x) / dpr,
        y: rect.bottom - (point.y * view.getScaleY() + vp.y) / dpr }
}

observe((uid, describe, node) => {
    // 普通节点由引擎销毁。在新增节点或读取快照时回收失效记录，无需常驻定时器。
    if (uid % 128 === 0) prune()
    live.set(uid, { node, describe })
    const listen = describe().type === 'Button'
    function click() {
        events.push({ ...describe(), seq: ++serial, kind: 'click', frame: cc.director.getTotalFrames() })
        if (events.length > 128) events.shift()
    }
    if (listen) node.on('click', click)
    return () => {
        if (listen && cc.isValid(node)) node.off('click', click)
        live.delete(uid)
    }
})

function prune() {
    for (const [uid, item] of live) if (!cc.isValid(item.node, true)) live.delete(uid)
}
function tree() { prune(); return Array.from(live.values(), item => item.describe()) }
function inspect(uid: number) {
    const target = live.get(uid)
    if (!target || !cc.isValid(target.node, true)) return null
    const { node, describe } = target
    const data = describe()
    if (node instanceof cc.Scene) return data
    const { x, y, width, height, scaleX, scaleY, angle, opacity } = node
    const label = node.getComponent(cc.Label)
    // 2.4.15 的 Scene 禁止调用 getComponent。只检查文本节点的普通父节点。
    const privateText = label && cc.EditBox && node.parent && !(node.parent instanceof cc.Scene) &&
        node.parent.getComponent(cc.EditBox)
    return { ...data, x, y, width, height, scaleX, scaleY, angle, opacity,
        text: privateText ? undefined : label?.string,
        interactable: node.getComponent(cc.Button)?.interactable,
        screen: data.active ? measure(node) : undefined }
}

function snapshot() {
    prune()
    return structuredClone({
        session, scene: cc.director.getScene()?.name,
        nodes: Array.from(live.keys(), inspect).filter(Boolean),
        events, state: state(),
        profile: { frame: cc.director.getTotalFrames(), draws: cc.renderer.drawCalls,
            dt: cc.director.getDeltaTime(), instances: live.size, renderer: cc.game.renderType }
    })
}

// 所有跨窗口结果是副本。外部调用者拿不到可变的节点或业务对象。
Object.defineProperty(window, '__COCOS_TSX__', {
    value: Object.freeze({ tree: () => structuredClone(tree()) }), configurable: true
})
Object.defineProperty(window, '__COCOS_BRIDGE__', {
    value: Object.freeze({ snapshot, inspect: (id: string, uid: number) =>
        id === session ? structuredClone(inspect(uid)) : null }), configurable: true
})
