import { createResources, startViewGame } from '@cocos/runtime/web'
import { fit } from './layout'
import { Board, Restart, stars, lines } from './view'

const resources = createResources({ views: { Board, Restart } })
const lit = new Set<number>()

startViewGame({
    scene: 'Sky',
    fit,
    resources,
    view: 'Board',
    snapshot: () => ({ count: lit.size, complete: lit.size === stars.length }),
    async setup(board) {
        const [, messages] = await Promise.all([resources.preload(), resources.asset('messages', cc.JsonAsset)])
        const copy = messages.json as Record<string, string>
        const restart = await resources.instantiate('Restart')
        restart.parent = board

        const label = (parent: cc.Node, name: string) => parent.getChildByName(name)!.getComponent(cc.Label)!
        const group = board.getChildByName('Stars')!
        const nodes = stars.map((_, i) => group.getChildByName('Star' + i)!)
        label(board, 'Title').string = copy.title

        function draw() {
            const complete = lit.size === stars.length
            label(board, 'Count').string = lit.size + ' / ' + stars.length
            label(board, 'Hint').string = complete ? copy.complete : copy.hint
            label(restart, 'Caption').string = complete ? copy.again : copy.reset
            nodes.forEach((node, i) => { node.getChildByName('Glow')!.active = lit.has(i) })
            lines.forEach(([a, b], i) => {
                const line = board.getChildByName('Lines')!.getChildByName('Line' + i)!
                const on = lit.has(a) && lit.has(b)
                line.color = on ? cc.color(255, 219, 128) : cc.color(172, 210, 255)
                line.opacity = on ? 255 : 94
            })
        }
        nodes.forEach((node, i) => node.on('click', () => {
            if (lit.has(i)) return
            lit.add(i)
            cc.tween(node).to(0.10, { scale: 1.18 }).to(0.14, { scale: 1 }).start()
            draw()
        }))
        restart.on('click', () => {
            lit.clear()
            draw()
        })
        draw()
    }
})
