import { Piece } from '@cocos/runtime/web'
import { layout } from './layout'

export const stars = [[-247, 168], [-107, 207], [25, 130], [88, -15], [254, -54], [191, -210], [19, -163]]
export const lines = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]

function sprite(asset: string) {
    return { type: 'Sprite', props: { sizeMode: cc.Sprite.SizeMode.CUSTOM, spriteFrame: { asset } } }
}
function label(fontSize: number, string = '') {
    return { type: 'Label', props: { fontSize, lineHeight: fontSize + 10, string } }
}

export function Board() {
    return <Piece name="Board" size={layout.board}>
        <Piece name="Sky" size={layout.sky} parts={[sprite('sky')]} />
        <Piece name="Chapter" size={[0, 0]} at={layout.chapter} tint={[255, 217, 142]}
            parts={[label(25, '北 天 星 图    /    01')]} />
        <Piece name="Title" size={[0, 0]} at={layout.title} parts={[label(76)]} />
        <Piece name="Hint" size={[0, 0]} at={layout.hint} tint={[200, 223, 252]} parts={[label(32)]} />
        <Piece name="Lines" size={[0, 0]} at={layout.map}>
            {lines.map(([a, b], i) => {
                const [x, y] = stars[a], [u, v] = stars[b]
                return <Piece key={i} name={'Line' + i} at={[(x+u)/2, (y+v)/2, 0]}
                    size={[Math.hypot(u-x, v-y), 4]} angle={Math.atan2(v-y, u-x) * 180 / Math.PI}
                    parts={[sprite('builtin/white')]} />
            })}
        </Piece>
        <Piece name="Stars" size={[0, 0]} at={layout.map}>
            {stars.map(([x, y], i) =>
                <Piece key={i} slot={i} name={'Star' + i} at={[x, y, 0]} size={[122, 122]}
                    parts={[sprite('star'), { type: 'Button', props: { target: { slot: i } } }]}>
                    <Piece name="Glow" size={[176, 176]} active={false} parts={[sprite('light')]} />
                </Piece>
            )}
        </Piece>
        <Piece name="Count" size={[0, 0]} at={layout.count} tint={[255, 230, 159]} parts={[label(42)]} />
    </Piece>
}

export function Restart() {
    return <Piece name="Restart" size={[336, 106]} at={layout.restart}
        parts={[sprite('button'), { type: 'Button' }]}>
        <Piece name="Caption" size={[0, 0]} tint={[24, 35, 71]} parts={[label(36)]} />
    </Piece>
}
