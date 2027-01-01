import { signal } from '@cocos/runtime'
import { start, initial, type Event, type Move } from './gameplay/rules'

export class MergeStore {
    readonly board = signal(start(initial()))
    readonly selected = signal(-1)
    readonly hint = signal('点击或拖动两颗同级星光进行合成')
    readonly commands: Move[] = []
    readonly events: Event[] = []

    snapshot() {
        return { recording: { ...initial(), commands: this.commands }, state: this.board.value, events: this.events }
    }
}
