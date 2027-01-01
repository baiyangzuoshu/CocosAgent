import { gameContext, startViewGame } from '@cocos/runtime/web'
import UIRootUICtrl from './Scripts/UI/UIRootUICtrl'
import { resources } from './platform/resources'

startViewGame({
    scene: 'LinkUp',
    fit: 'portrait',
    resources,
    ready: ['UIMain','UIGame','UIStage'].map(k=>'Canvas/UIRoot/RootCanvas/MiddlePanel/'+k),
    async setup() { if (gameContext?.data) await resources.preload() },
    view: 'GUI/UIRoot',
    controller: UIRootUICtrl,
    loading: 'node'
})
