import { createResources, startViewGame } from '@cocos/runtime/web'
import { Field, cellAt, cellName, side } from './farm/field'
import { controls } from './input/controls'
import { size, fitScreen, positionHUD } from './layout'
import { hud, type Hud } from './ui/hud'
import { FieldView } from './view'
import { landscape, type Landscape } from './world/scene'

const resources = createResources({ views: { FieldView } })
const field = new Field()
let root: cc.Node
let world: Landscape | undefined
let ui: Hud | undefined

function update(changed: boolean) {
    world!.render(changed)
    ui!.refresh()
}
const commands = {
    select(id: number) {
        field.select(id)
        update(false)
    },
    move(dx: number, dz: number) {
        const x = field.selected % side, z = Math.floor(field.selected / side)
        this.select(cellAt(x+dx,z+dz))
    },
    edit() {
        field.edit()
        update(true)
        if (field.soil.has(field.selected)) world?.burst.play(field.selected)
    },
    undo() {
        if (field.undo()) update(true)
    }
}

cc.macro.ENABLE_WEBGL_ANTIALIAS = true
startViewGame({
    scene:'Valley', size, resources, view:'FieldView', pauseOnHide:true,
    fit() {
        fitScreen()
        positionHUD(root)
        world?.orbit.sync()
    },
    async setup(view) {
        root = view
        const messages = (await resources.asset('messages',cc.JsonAsset)).json as { title:string, fallback:string }
        if (cc.game.renderType !== cc.game.RENDER_TYPE_WEBGL) {
            for (const child of view.children) child.active = child.name === 'Unsupported'
            view.getChildByName('Unsupported')!.getComponent(cc.Label)!.string = messages.fallback
            return
        }
        view.getChildByName('Brand')!.getChildByName('Title')!.getComponent(cc.Label)!.string = messages.title
        world = landscape(view.parent!, field)
        ui = hud(view, field)
    },
    snapshot() {
        return {
            selected:cellName(field.selected), count:field.soil.size, tilled:field.soil.has(field.selected),
            canUndo:field.canUndo, help:ui?.panel.active, yaw:world?.orbit.yaw
        }
    }
}).then(() => {
    let detach: (() => void) | undefined
    if (world && ui) {
        // 场景激活会按 depth 选择相机。二维控件与开发桥使用 UI 相机，拾取只用 FarmCamera。
        cc.Camera.main = world.ui
        detach = controls(world, ui, commands)
    }
    cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH, () => {
        detach?.()
        ui?.dispose()
        world?.release()
        resources.dispose()
    })
})
