import { Model,spatial,type Geometry } from './mesh'
import type { Orbit } from './camera'

// 使用包含树梢的三维包围盒。正交相机下，八个角的投影包含整块的所有投影点。
export function inFrame(orbit:Orbit,data:Geometry) {
    if (orbit.stop>=0) return false
    let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
    for (const x of [data.min[0],data.max[0]]) for (const y of [data.min[1],data.max[1]])
        for (const z of [data.min[2],data.max[2]]) {
            const p=orbit.camera.getWorldToScreenPoint(cc.v3(x,y,z))
            left=Math.min(left,p.x);right=Math.max(right,p.x)
            bottom=Math.min(bottom,p.y);top=Math.max(top,p.y)
        }
    const pad=8+cc.visibleRect.height*.07/(2*orbit.camera.orthoSize)
    return right>=-pad && left<=cc.visibleRect.width+pad && top>=-pad && bottom<=cc.visibleRect.height+pad
}

export function distant(parent:cc.Node,material:cc.Material,orbit:Orbit,blocks:Geometry[]) {
    const root=spatial(parent,'DistantWoods')
    const models=blocks.map((g,i)=>new Model(root,'Grove'+i,material,g))
    function update(cull:boolean) {
        models.forEach((m,i)=>m.node.active=orbit.stop<0 && (!cull || inFrame(orbit,blocks[i])))
    }
    // 等场景激活，FarmCamera 才关联底层相机。首帧由 fit 触发更新。
    return {update,dispose:()=>models.forEach(m=>m.dispose())}
}
