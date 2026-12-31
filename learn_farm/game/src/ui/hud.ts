import { cellName, side, type Field } from '../farm/field'
import { artwork } from './art'

export function hud(root: cc.Node, field: Field) {
    const art = artwork()
    const node = (path: string) => path.split('/').reduce((p, key) => p.getChildByName(key)!, root)
    const panel = node('HelpPanel')
    const controls = ['Brand','Progress','Help','Tools','Navigation','Zoom'].map(node)
    for (const n of controls) art.apply(n)
    for (const path of [
        'Tools/Undo','Navigation/TurnLeft','Navigation/Home','Navigation/TurnRight',
        'Zoom/Plus','Zoom/Minus','HelpPanel/Card','HelpPanel/Card/Close'
    ]) art.apply(node(path))
    const label = (path: string) => node(path).getComponent(cc.Label)!
    const fill = node('Progress/Fill'), undo = node('Tools/Undo')
    function refresh() {
        const tilled = field.soil.has(field.selected)
        label('Tools/Cell').string = cellName(field.selected)
        label('Tools/Kind').string = tilled ? '耕地' : '草地'
        label('Tools/Edit/Action').string = tilled ? '恢复草地' : '开垦地块'
        label('Progress/Count').string = '已开垦  ' + field.soil.size + ' / ' + side*side
        fill.active = field.soil.size > 0
        if (fill.active) fill.width = 132 * field.soil.size / (side*side)
        art.apply(node('Tools/PlotIcon'), tilled ? 'Soil' : 'Grass')
        art.apply(node('Tools/Edit'), tilled ? 'Restore' : 'Edit')
        undo.getComponent(cc.Button)!.interactable = field.canUndo
        undo.opacity = field.canUndo ? 255 : 82
    }
    refresh()
    // 整块工具栏（包括按钮之间的留白）归界面所有，避免点穿。
    function blocks(p: cc.Point) {
        const x = p.x - cc.visibleRect.width/2, y = p.y - cc.visibleRect.height/2
        return panel.active || controls.some(n => Math.abs(x-n.x) <= n.width/2 && Math.abs(y-n.y) <= n.height/2)
    }
    const cleanup: Array<() => void> = []
    function bind(path: string, action: () => void) {
        const button = node(path)
        button.on('click', action)
        cleanup.push(() => { if (cc.isValid(button)) button.off('click', action) })
    }
    return { panel, blocks, refresh, bind, dispose() {
        cleanup.forEach(remove => remove())
        art.dispose()
    }}
}

export type Hud = ReturnType<typeof hud>
