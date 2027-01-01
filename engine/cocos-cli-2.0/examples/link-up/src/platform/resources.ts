import { createResources } from '@cocos/runtime/web'
import { views } from '../views'

export const resources = createResources({
    views,
    startup: ['Art/prefab/nongminloding', 'Art/prefab/FX_ldshandian']
})

export const { asset, preload: preloadGame } = resources
