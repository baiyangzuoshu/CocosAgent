import { connect } from '@cocos/runtime/bridge'
import { signal, Node, Scene, Canvas, Sprite, Label, Button, createRef, onMount, type AssetPool } from '@cocos/runtime'
import { game } from '../game.config'
import { images } from '../assets.config'
import { createSession, type Session, type Page } from './scenes'

interface ActionProps {
    id: string
    title: string
    x: number
    y: number
    gold?: boolean
    onClick(): void
}

function Action({ id, title, x, y, gold, onClick }: ActionProps) {
    return (
        <Button id={id} src={gold ? images.sun : images.sea} size={[gold ? 238 : 182, 66]}
                x={x} y={y} onClick={onClick}>
            <Label id="Caption" text={title} x={gold ? 15 : 0} y={4} fontSize={21} bold
                   color={gold ? '#522809' : '#ecf7ff'} />
            {gold && <Sprite id="Star" src={images.star} x={-78} y={3} size={[30, 30]} />}
        </Button>
    )
}

function Sailboat() {
    onMount(boat => {
        const sway = cc.tween(boat).to(2.2, { y: -89, angle: -2 }, { easing: 'sineInOut' })
            .to(2.2, { y: -95, angle: 0 }, { easing: 'sineInOut' }).union().repeatForever()
        sway.start()
        return () => { sway.stop() }
    })
    return <Sprite id="Sailboat" src={images.boat} x={-219} y={-95} size={[139, 114]} />
}

function Harbor({ session }: { session: Session }) {
    const root = createRef()
    const icon = createRef()

    function collect() {
        if (session.runtime.launching || !root.current) return
        session.wallet.collect()
        const token = session.runtime.mount(
            <Sprite id="FlyingStar" src={images.star} x={-190} y={-194} size={[48, 48]} />, root.current)
        cc.tween(token.node).to(0.23, { x: -74, y: -78, scale: 1.42, angle: -30 }, { easing: 'quadOut' })
            .to(0.48, { x: 333, y: 264, scale: 0.6, angle: -180 }, { easing: 'quadInOut' })
            .call(() => {
                token.destroy()
                if (icon.current) cc.tween(icon.current).to(0.13, { scale: 1.38 }).to(0.19, { scale: 1 }).start()
            }).start()
    }

    return (
        <Canvas ref={root}>
            <Sprite id="Horizon" src={images.harbor} size={[game.width, game.height]} />
            <>
                <Label id="Title" text={game.title} x={-352} y={264} fontSize={39} bold color="#fff1ca" />
                <Label id="Subtitle" text={game.subtitle} x={-353} y={225} fontSize={16} color="#bed9f4" />
            </>
            <Sprite id="Wallet" src={images.balance} x={369} y={262} size={[134, 46]}>
                <Sprite id="Star" ref={icon} src={images.star} x={-36} y={2} size={[28, 28]} />
                <Label id="Balance" text={session.wallet.balance} x={14} y={2}
                       fontSize={25} color="#ffeaad" bold />
            </Sprite>
            <Sailboat />
            <Action key="collect" id="Collect" x={-190} y={-228} gold
                    title={'收集星光   +' + game.reward} onClick={collect} />
            <Action key="logbook" id="Logbook" x={44} y={-228} title="航海日志  ›"
                    onClick={() => session.go('Logbook')} />
            <Button id="OpenMerge" x={244} y={-228} size={[182, 66]} src={images.sea}
                    onClick={() => {
                        session.slot = session.getModule('merge')
                        session.go('Activity')
                    }}>
                <Label text="星光合成  ›" y={4} fontSize={21} bold color="#ecf7ff" />
            </Button>
        </Canvas>
    )
}

function Logbook({ session }: { session: Session }) {
    return (
        <Canvas>
            <Sprite id="Horizon" src={images.harbor} size={[game.width, game.height]} />
            <Sprite id="Shade" src={images.shade} size={[game.width, game.height]} opacity={148} />
            <Sprite id="Page" src={images.paper} size={[448, 328]}>
                <Label id="Heading" text="航海日志" y={105} fontSize={32} color="#402e49" bold />
                <Label id="Caption" text="已收集的星光" y={34} fontSize={18} color="#815538" />
                <Sprite id="Star" src={images.star} x={-61} y={-14} size={[48, 48]} />
                <Label id="Balance" text={session.wallet.balance} x={25} y={-14}
                       fontSize={45} color="#2c3659" bold />
                <Action id="Return" x={0} y={-97} title="返回灯塔" onClick={() => session.go('Harbor')} />
            </Sprite>
        </Canvas>
    )
}

function Activity({ session }: { session: Session }) {
    const loading = signal(true)
    const caption = signal('正在点亮星光…')
    const host = createRef()
    async function enter() {
        if (!host.current) return
        caption.value = '正在点亮星光…'
        try {
            await session.slot.enter(host.current)
            if (host.current) loading.value = false
        } catch {
            if (host.current) caption.value = '加载失败，点击重试'
        }
    }
    onMount(() => {
        void enter()
        return () => session.slot.exit()
    })
    return (
        <Canvas>
            <Sprite id="Horizon" src={images.harbor} size={[game.width, game.height]} />
            <Button id="Retry" active={loading} size={[324, 72]} src={images.sea}
                    onClick={() => { if (caption.value.includes('失败')) void enter() }}>
                <Label text={caption} />
            </Button>
            <Node id="Host" ref={host} />
        </Canvas>
    )
}

export function App({ page, session }: { page: Page, session: Session }) {
    return (
        <Scene id={page}>
            {page === 'Activity' ? <Activity session={session} /> : page === 'Harbor' ? <Harbor session={session} /> : <Logbook session={session} />}
        </Scene>
    )
}

export function startGame(assets: AssetPool, material: cc.Material | null, ready: () => void) {
    const session: Session = {
        ...createSession(assets, material),
        go(page) {
            if (!session.runtime.launching) session.runtime.run(<App page={page} session={session} />, ready)
        }
    }
    connect(() => ({
        balance: session.wallet.balance.value, subscriptions: session.wallet.balance.subscribers,
        module: session.slot.snapshot(), assets: session.assets.snapshot(), launching: session.runtime.launching
    }))
    session.onBack(() => session.go('Harbor'))
    session.go((globalThis as { cocosModule?: string }).cocosModule ? 'Activity' : 'Harbor')
}
