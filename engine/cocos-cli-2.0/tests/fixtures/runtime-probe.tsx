// 只复制到集成测试的临时工程，检验公开接口。测试不改动运行时实现。
import { signal, computed, Button, Keyed, Label, Node, Sprite, createRef, onDestroy, onMount, onUpdate,
         type Mount, type NodeRef } from '@cocos/runtime'
import { images } from '../assets.config'
import type { Session } from './scenes'

const scene = { mounts: 0, destroys: 0, cleanups: 0 }
function state() {
    return { mounts: 0, updates: 0, clicks: 0, cleanups: 0, destroys: 0, ready: false, ref: createRef() }
}
const ticks = signal(0)
const dependent = computed(() => ticks.value * 3)
let rows: ReturnType<typeof state>[] = []

function Probe({ index }: { index: number }) {
    const row = state()
    rows[index] = row
    onMount(root => {
        row.mounts++
        row.ready = !!(root.activeInHierarchy && row.ref.current?.getComponent(cc.Label))
        return () => { row.cleanups++ }
    })
    onUpdate(() => { row.updates++ })
    onDestroy(() => { row.destroys++ })
    const clicks = signal(0)
    return <Button id="Twin" x={index ? 120 : -120} size={[182, 66]} src={images.sea}
                   onClick={() => {
                       row.clicks = ++clicks.value
                   }}>
        <Label id="Value" text={clicks} x={dependent} ref={row.ref} />
    </Button>
}

export function observeScene(session: Session) {
    onMount(() => {
        scene.mounts++
        return () => { scene.cleanups++ }
    })
    onDestroy(() => { scene.destroys++ })
    const rt = session.runtime
    const registry = rt.instances
    let pair: Mount | undefined
    let old: number[] = []
    let inactive: NodeRef | undefined
    function canvas() {
        const target = registry.find({ type: 'Canvas' })[0]
        return registry.resolve(target.uid)!
    }
    function refs() {
        return canvas().getChildByName('Logbook')!.getComponent(cc.Sprite)!.spriteFrame.refCount
    }
    function snapshot() {
        const entries = registry.find({ type: 'Probe' })
        return {
            scene, refs: refs(), count: registry.find().length, entries,
            stale: old.filter(uid => registry.resolve(uid) !== null),
            rows: rows.map(({ ref, ...row }) => ({
                ...row, label: ref.current?.getComponent(cc.Label)?.string ?? null
            }))
        }
    }
    function expectRollback(render: (ref: NodeRef) => import('@cocos/runtime').Element) {
        const ref = createRef()
        try {
            rt.mount(render(ref), canvas())
        } catch (err) {
            if (ref.current) throw new Error('构造失败后 ref 残留')
            return String(err)
        }
        throw new Error('构造失败没有被拒绝')
    }
    Object.assign(window, { probe: {
        snapshot,
        signals() {
            return { wallet: session.wallet.balance.subscribers, values: dependent.subscribers, sources: ticks.subscribers }
        },
        shift() { ticks.value++ },
        list() {
            const keys = signal(['a', 'b'])
            const text = signal('old')
            const list = rt.mount(<Keyed runtime={rt} keys={keys}
                item={k => <Label id={'row-' + k} text={text} />} />, canvas())
            const find = (key: string) => registry.find({ type: 'Label', key })[0]
            const a = find('a'), b = find('b')
            const node = registry.resolve(b.uid)!
            keys.value = ['b', 'c', 'a']
            const reused = node === registry.resolve(find('b').uid) && node.getSiblingIndex() === 0 &&
                find('a').uid === a.uid && registry.resolve(a.uid)!.getSiblingIndex() === 2
            keys.value = ['c', 'b']
            text.value = 'new'
            const removed = registry.resolve(a.uid) === null && text.subscribers === 2
            let duplicate = false
            try { keys.value = ['b', 'b'] } catch { duplicate = true }
            const label = node.getComponent(cc.Label)!.string
            list.destroy()
            return { reused, removed, duplicate, label, subscriptions: keys.subscribers + text.subscribers }
        },
        removeBeforeActivation() {
            inactive = createRef()
            const hidden = rt.mount(<Sprite ref={inactive} id="Hidden" y={dependent} active={false} src={images.sea} />, canvas())
            if (hidden.node.activeInHierarchy) throw new Error('预期节点未激活')
            hidden.node.destroy()
        },
        hasHiddenRef() { return !!inactive?.current },
        mount() {
            pair = rt.mount(<Node id="Pair">
                {[0, 1].map(index => <Probe key={index} index={index} />)}
            </Node>, canvas())
            old = registry.find({ type: 'Probe' }).map(item => item.uid)
        },
        active(flag: boolean) {
            const item = registry.find({ type: 'Probe', key: 0 })[0]
            registry.resolve(item.uid)!.active = flag
        },
        destroy(native: boolean) {
            if (native) pair!.node.destroy()
            else {
                pair!.destroy()
                pair!.destroy()
            }
        },
        failures() {
            return [
                expectRollback(ref => <Node id="Bad" x={dependent}>
                    <Sprite src={images.sea} ref={ref} />
                    <Sprite src="missing" />
                </Node>),
                expectRollback(ref => <Node ref={ref}>
                    <Node key="same" /><Node key="same" />
                </Node>),
                expectRollback(ref => <Node ref={ref}><Node ref={ref} /></Node>)
            ]
        }
    }, sceneTrace: scene })
}
