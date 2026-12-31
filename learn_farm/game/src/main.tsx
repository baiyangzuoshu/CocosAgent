import { createResources, startViewGame } from '@cocos/runtime/web'
import { cellName } from './farm/field'
import { size, fitScreen, positionHUD } from './layout'
import { session } from './app/session'
import { FieldView } from './view'

const resources=createResources({views:{FieldView}})
let root:cc.Node
let farm:ReturnType<typeof session> | undefined

// 软件 WebGL 多窗口时，默认省去 MSAA 颜色缓冲。可在启动地址加 ?aa=1 做对照。
cc.macro.ENABLE_WEBGL_ANTIALIAS=new URLSearchParams(location.search).get('aa')==='1'
startViewGame({
    scene:'Valley',size,resources,view:'FieldView',pauseOnHide:true,
    fit() {
        fitScreen()
        positionHUD(root)
        farm?.world.orbit.sync()
    },
    async setup(view) {
        root=view
        const messages=(await resources.asset('messages',cc.JsonAsset)).json as {title:string,fallback:string}
        if (cc.game.renderType!==cc.game.RENDER_TYPE_WEBGL) {
            for (const child of view.children) child.active=child.name==='Unsupported'
            view.getChildByName('Unsupported')!.getComponent(cc.Label)!.string=messages.fallback
            return
        }
        view.getChildByName('Brand')!.getChildByName('Title')!.getComponent(cc.Label)!.string=messages.title
        farm=session(view)
    },
    snapshot() {
        if (!farm) return {}
        const {game,ui,world}=farm
        return {
            selected:cellName(game.selected),count:game.soil.size,tilled:game.soil.has(game.selected),
            canUndo:game.canUndo,help:ui.panel.active,yaw:world.orbit.yaw,
            seeds:game.quantity('greensSeed'),planted:!!game.plant,cash:game.data.cash
        }
    }
}).then(()=>{
    const detach=farm?.start()
    cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH,()=>{
        detach?.()
        resources.dispose()
    })
})
