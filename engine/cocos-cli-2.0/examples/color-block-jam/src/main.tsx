import { gameContext, startViewGame } from '@cocos/runtime/web'
import { cpStartConfig } from './cp.start'
import { resources } from './platform/resources'

startViewGame({
    scene: 'ColorBlockJam',
    fit: 'portrait',
    resources,
    ready: ['UIMain','UIGame','UIStage'].map(k=>'Canvas/UIRoot/RootCanvas/MiddlePanel/'+k),
    async setup() { if (gameContext?.data) await resources.preload() },
    view: cpStartConfig.prefab,
    controller: cpStartConfig.component,
    loading: 'node',
    pauseOnHide: true
})
