import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const inventory=JSON.parse(readFileSync(new URL('../inventory.json',import.meta.url),'utf8'))
export async function checkPrefabs(page, web) {
    const expected = inventory.views.filter(v=>v.key.endsWith('.prefab')).map(({key,name,count})=>({
        key:key.replace(/^BundleDWCSZ\//,'').replace(/\.prefab$/,''),name,count
    }))
    assert.ok(expected.length && expected.every(v=>inventory.views.some(row=>row.key==='BundleDWCSZ/'+v.key+'.prefab')))
    const counts=await web.inspectViews(page,expected,()=> key=>new Promise((resolve,reject)=>{
        const bundle=cc.assetManager.getBundle('BundleDWCSZ')
        bundle.load(key,cc.Prefab,(err,asset)=>err?reject(new Error(key+' · '+err.message)):resolve(asset))
    }))
    const templates=await page.evaluate(()=>{
        const base=cc.assetManager.getBundle('BundleDWCSZ')
        const node=key=>base.get(key,cc.Prefab).data
        const style=node('Prefab/path')
        const building=node('Prefab/build')
        return {
            grid:['grid','lv','hong'].every(name=>!!style.getChildByName(name)?.getComponent(cc.Sprite)?.spriteFrame),
            building:!!building.getChildByName('sp') && !!building.getChildByName('loading'),
            finger:!!node('GUI/Guide/UIGuideCommon').getChildByName('fingerRoot')
        }
    })
    assert.deepEqual(templates,{grid:true,building:true,finger:true})
    return {...counts,templates}
}
