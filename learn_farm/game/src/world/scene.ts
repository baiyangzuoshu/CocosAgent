import { column,row } from '../farm/plots'
import { distant } from './visibility'
import { watermill } from './watermill'
import { wharf } from './wharf'
import type { Game } from '../app/game'
import { garden } from './cropView'
import { banks, meadow, woodland } from './valley'
import { features } from './buildings'
import { terrain, rim } from './terrain'
import { Model, spatial, valleyMaterial, type Geometry } from './mesh'
import { soilBurst } from './soil-burst'
import { Orbit } from './camera'

export function landscape(root:cc.Node, field:Game) {
    if(!cc.Mesh || !cc.MeshRenderer || !cc.geomUtils) throw new Error('当前引擎缺少网格或射线能力')
    const scene = root.parent!
    const ui = root.getChildByName('MainCamera')!.getComponent(cc.Camera)!
    const orbit = new Orbit(scene,ui)
    const valley = spatial(scene,'ValleyLand')
    const material = valleyMaterial()
    let dock:ReturnType<typeof wharf>|undefined
    function travel(stop:number) {
        orbit.stop=stop
        if (stop>=0 && !dock) {
            dock=wharf(valley,material)
            dock.group.setPosition(100,0,0)
        }
        if (dock) dock.group.active=stop>=0
        orbit.sync()
        highlight(-1)
    }
    const models:Model[] = []
    function add(name:string, data:Geometry) {
        const m=new Model(valley,name,material,data)
        models.push(m)
        return m
    }
    add('Banks',banks())
    const blocks:Geometry[]=[]
    add('Woodland',woodland(blocks))
    const fringe=distant(valley,material,orbit,blocks)
    orbit.onChange=fringe.update
    add('Meadow',meadow())
    add('Buildings',features())
    const plots=add('Plots',terrain(field))
    const selection=add('Selection',rim())
    const hover=add('Hover',rim(true))
    hover.node.active=false
    const burst=soilBurst(valley,material)
    const mill=watermill(valley,material,field)
    const plants=garden(valley,material,field)
    function mark(id:number, m:Model){
        m.node.setPosition(column(id)+.5,0,row(id)+.5)
    }
    function highlight(id:number) {
        hover.node.active = id>=0 && id!==field.selected
        if(hover.node.active) mark(id,hover)
    }
    function render(changed:boolean,preview=false) {
        orbit.extended=field.data.land.extended
        if(changed) plots.replace(terrain(field))
        plants.sync(preview)
        mark(field.selected,selection)
        highlight(-1)
    }
    render(false)
    function release() {
        orbit.onChange=undefined
        fringe.dispose()
        mill.dispose()
        dock?.dispose()
        plants.dispose()
        burst.dispose()
        for (const m of models) m.dispose()
        material.decRef()
    }
    return { mill,dock:()=>dock,travel,plants, orbit, render, highlight, release, ui, burst }
}
export type Landscape = ReturnType<typeof landscape>
