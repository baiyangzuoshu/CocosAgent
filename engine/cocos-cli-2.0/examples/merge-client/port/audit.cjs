'use strict'
// 将当前来源与导入时的摘要逐一比对，检查转换物、字节保留和明确的脚本差异。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { sha, json, walk } = require('../../../tools/common.cjs')
const root = path.resolve(__dirname,'..')
const from = path.resolve(process.argv[2] || 'F:/merge-client-new/mergeClient')
const assets = path.join(from,'assets')
const project = file=>path.join(root,file)
const data = json(project('port/origin.json'))
const inventory = json(project('inventory.json'))
const views = new Map(inventory.views.map(v=>[v.key,v]))
const catalog = json(project('public/catalog.json'))
assert.equal(json(path.join(from,'project.json')).version,data.version)
const sources = walk(assets).filter(f=>!f.endsWith('.meta'))
assert.deepEqual(sources.sort(),Object.keys(data.source).sort(),'来源文件列表已改变')
const counts = {files:sources.length,byteIdentical:0,animations:0,views:0,adaptations:[],documentation:[]}
const scripts = new Set([
    'FrameWork/Fog/CloudFog.ts','FrameWork/Fog/CloudFogBaker.ts','Scripts/Config/Constant.ts',
    'Scripts/Config/NetConfig.ts','Scripts/Config/types.ts','Scripts/HLDDZSDKManager.ts',
    'Scripts/Main/MainEnvironment.ts','Scripts/Main/MainMap.ts','Scripts/Main/MapCloud.ts',
    'Scripts/UI/UILoginUICtrl.ts','Scripts/merge.ts','tests/ui/ApiTestSceneUICtrl.ts'
])
for (const name of sources) {
    const src=path.join(assets,name)
    const entry=data.source[name]
    assert.equal(sha(fs.readFileSync(src)),entry.sha256,'来源已变化 '+name)
    const sidecar=data.metaCase.find(([key])=>key===name)?.[1] || name+'.meta'
    assert.equal(json(path.join(assets,sidecar)).uuid,entry.uuid,name)
    if (views.has(name)) {
        const view=views.get(name)
        assert.equal(sha(fs.readFileSync(project(view.file),'utf8').replaceAll('\r\n','\n')),view.sha256,name)
        counts.views++
    } else if (name.endsWith('.anim')) {
        assert.ok(catalog.clips[name],name)
        counts.animations++
    } else if (name==='tests/TEST_PLAN.md') {
        counts.documentation.push(name)
    } else {
        const target=['src/game','assets','public','materials','port/original'].map(d=>project(d+'/'+name))
            .find(file=>fs.existsSync(file))
        assert.ok(target,'缺少文件 '+name)
        if (sha(fs.readFileSync(target))===entry.sha256) counts.byteIdentical++
        else {
            assert.ok(scripts.has(name),'出现未登记的脚本或资源差异 '+name)
            counts.adaptations.push(name)
        }
    }
}
assert.equal(counts.views,views.size)
assert.equal(counts.animations,Object.keys(catalog.clips).length)
console.log(JSON.stringify(counts,null,2))
