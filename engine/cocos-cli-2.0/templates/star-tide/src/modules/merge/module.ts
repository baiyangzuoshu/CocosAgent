import { jsx } from '@cocos/runtime/jsx-runtime'
import type { Module } from '@cocos/runtime'
import { images } from '../../../assets.config'
import { MergeStore } from './store'
import { MergeService } from './service'
import { Board } from './views/Board'
import type { ModuleContext } from '../registry'

export function createModule({ runtime, assets, back }: ModuleContext): Module {
    const store = new MergeStore()
    const service = new MergeService(store)
    return {
        async onLoad(scope) {
            const keys = [images.star, images.sun, images.paper, images.sea, 'icons/shade']
            scope.defer(await assets.group(keys, scope.signal))
        },
        onEnter(root, scope) {
            const view = runtime.mount(jsx(Board, { service, back }), root, 'merge')
            scope.defer(() => view.destroy())
        },
        onExit() {
            store.selected.value = -1
            store.hint.value = '点击或拖动两颗同级星光进行合成'
        },
        onUnload() { service.reset() },
        state: () => store.snapshot()
    }
}
