import { gameContext, startViewGame } from '@cocos/runtime/web'
import { cpStartConfig } from './cp.start'
import { resources } from './platform/resources'

startViewGame({
    scene: 'Car',
    fit: 'landscape',
    resources,
    ready: ['UIMain','UIGame','UIStage'].map(k=>'Canvas/UIRoot/RootCanvas/MiddlePanel/'+k),
    async setup() {
        if (!gameContext?.data) return
        await resources.preload()
        // 大厅可以直接开局。先备好两个界面共用的表，切换时无需等待网络。
        await Promise.all(['Tables/car-map','Tables/car-shop'].map(key=>resources.asset(key)))
    },
    view: cpStartConfig.prefab,
    controller: cpStartConfig.component,
    loading: 'percent/num',
    pauseOnHide: true
})
