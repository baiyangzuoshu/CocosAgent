import { batch } from '@cocos/runtime'
import { initial, start, step } from './gameplay/rules'
import type { MergeStore } from './store'

export class MergeService {
    constructor(readonly store: MergeStore) {}
    select(index: number) {
        const from = this.store.selected.value
        if (from === -1) {
            this.store.selected.value = index
            this.store.hint.value = '再选一颗同级星光'
        } else this.merge(from, index)
    }
    merge(from: number, to: number) {
        const store = this.store
        if (store.commands.length >= 10000) {
            store.hint.value = '本轮记录已满，请重新开始'
            return
        }
        const move = { type: 'merge' as const, from, to }
        const { state, events } = step(store.board.value, move)
        const event = events[0]
        store.commands.push(move)
        store.events.push(...events)
        batch(() => {
            store.board.value = state
            store.selected.value = -1
            store.hint.value = event.type === 'ItemMerged' ? '合成成功  ·  亮度 +' + event.points :
                event.type === 'Rejected' && event.reason === 'limit' ? '已到最高级' : '请选择两颗同级星光'
        })
    }
    reset() {
        const s = this.store
        s.commands.length = s.events.length = 0
        batch(() => {
            s.board.value = start(initial())
            s.selected.value = -1
            s.hint.value = '点击或拖动两颗同级星光进行合成'
        })
    }
}
