import { createResources } from '@cocos/runtime/web'
import { views } from '../views'

export const resources = createResources({
    views,
    startup: ['Art/prefab/FX_lodjimu', 'Art/prefab/FX_loding']
})
export const { asset } = resources
