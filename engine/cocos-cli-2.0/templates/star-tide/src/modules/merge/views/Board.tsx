import { Node, Sprite, Button, Label, computed, onMount } from '@cocos/runtime'
import { images } from '../../../../assets.config'
import type { MergeService } from '../service'

const positions = [-183, -61, 61, 183]
function Star({ index, service }: { index: number, service: MergeService }) {
    const { board, selected } = service.store
    const level = computed(() => board.value.cells[index])
    const focus = computed(() => selected.value === index)
    onMount(root => {
        // 2.4.15 在按钮外松手时发送 touchcancel，位置由父节点坐标系换算。
        function drop(event: cc.TouchEvent) {
            const pos = root.parent!.convertToNodeSpaceAR(event.getLocation())
            const to = positions.findIndex(x => Math.abs(pos.x - x) < 54)
            if (Math.abs(pos.y) < 58 && to !== -1 && to !== index) service.merge(index, to)
        }
        root.on('touchcancel', drop)
        return () => root.off('touchcancel', drop)
    })
    return (
        <Button id={'Cell' + index} size={[108, 116]} x={positions[index]}
                y={computed(() => focus.value ? 10 : 0)} onClick={() => service.select(index)}>
            <Sprite src={images.sea} size={[108, 116]} />
            <Sprite src={images.sun} size={[108, 116]} active={focus} />
            <Sprite id="Gem" src={images.star} size={[46, 46]} y={19}
                    scale={computed(() => 0.78 + level.value * 0.095)}
                    angle={computed(() => (level.value - 1) * 15)} />
            <Label id={'Level' + index} y={-27} text={computed(() => 'Lv. ' + level.value)}
                   fontSize={20} bold color={computed(() => focus.value ? '#5b3316' : '#ffedbc')} />
        </Button>
    )
}

export function Board({ service, back }: { service: MergeService, back(): void }) {
    const { board, hint } = service.store
    return (
        <Node id="Board">
            <Sprite src={images.shade} size={[960, 640]} opacity={170} />
            <Sprite src={images.paper} size={[610, 432]} />
            <Label id="Heading" text="星光合成" y={153} fontSize={36} bold color="#402e49" />
            <Label id="Score" text={computed(() => '灯塔亮度   ' + board.value.score)}
                   y={101} fontSize={21} bold color="#975729" />
            {positions.map((_, index) => <Star key={index} index={index} service={service} />)}
            <Label id="Hint" text={hint} y={-87} fontSize={18} color="#6c4a3c" />
            <Button id="Restart" src={images.sun} x={-102} y={-146} size={[180, 60]}
                    onClick={() => service.reset()}>
                <Label text="重新开始" y={3} fontSize={20} bold color="#522809" />
            </Button>
            <Button id="Back" src={images.sea} x={102} y={-146} size={[180, 60]} onClick={back}>
                <Label text="返回灯塔" y={3} fontSize={20} bold />
            </Button>
        </Node>
    )
}
