import { column,row } from '../farm/plots'
import { distant } from './visibility'
import { watermill } from './watermill'
import { wharf } from './wharf'
import type { Game } from '../app/game'
import { garden } from './cropView'
import { banks, meadow, woodland } from './valley'
import { features,boundary,deedSign } from './buildings'
import { ground, rim } from './terrain'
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
    add('Meadow',meadow())
    add('Buildings',features())
    const estate=spatial(valley,'Estate')
    const fence=new Model(estate,'Fence',material,boundary(field.data.land.extended))
    const sign=new Model(estate,'Deed',material,deedSign())
    models.push(fence,sign)
    let owned=field.data.land.extended
    const style={smooth:true,shadow:true,projected:false}
    const plots=ground(valley,material,field,style)
    const selection=add('Selection',rim())
    const hover=add('Hover',rim(true))
    const footprint=spatial(valley,'Footprint')
    const adjacent=[1,2,3].map(i=>new Model(footprint,'Edge'+i,material,rim(true)))
    for (const m of adjacent) m.node.active=false
    hover.node.active=false
    const burst=soilBurst(valley,material)
    const mill=watermill(valley,material,field)
    const plants=garden(valley,material,field,style)
    let cull=true,ready=false
    function visibility() {
        ready=true
        fringe.update(cull)
        plants.visibility(orbit,cull)
        plots.visibility(orbit,cull)
    }
    orbit.onChange=visibility
    function mark(id:number, m:Model){
        m.node.setPosition(column(id)+.5,0,row(id)+.5)
    }
    function highlight(id:number,tiles:number[]=[id]) {
        hover.node.active = id>=0 && (id!==field.selected || tiles.length>1)
        if(hover.node.active) mark(id,hover)
        adjacent.forEach((m,k)=>{
            m.node.active=id>=0 && tiles.length>k+1
            if (m.node.active) mark(tiles[k+1],m)
        })
    }
    function render(changed:boolean,preview=false,target?:{key:number,tiles:number[]}) {
        orbit.extended=field.data.land.extended
        if (owned!==orbit.extended) {
            owned=orbit.extended
            fence.replace(boundary(owned))
        }
        sign.node.active=!owned
        if(changed) plots.sync()
        plants.sync(preview)
        if (ready) visibility()
        mark(field.selected,selection)
        highlight(target?.key??-1,target?.tiles)
    }
    render(true)
    function release() {
        orbit.onChange=undefined
        fringe.dispose()
        plots.dispose()
        mill.dispose()
        dock?.dispose()
        plants.dispose()
        adjacent.forEach(m=>m.dispose())
        burst.dispose()
        for (const m of models) m.dispose()
        material.decRef()
    }
    return { mill,dock:()=>dock,travel,plants, orbit, render, highlight, release, ui, burst, style,
        get culling(){return cull}, toggleCulling(){cull=!cull;visibility()} }
}
export type Landscape = ReturnType<typeof landscape>
