'use strict'
// 只在临时 Creator 工程里规范化本项目的扩展类型。使用原版 CLI 生成场景、脚本和清单。
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const assert = require('node:assert/strict')
const { walk, json, sha } = require(path.resolve('tools/common.cjs'))
const cli = process.cwd()
const origin = path.resolve(process.argv[2])
const out = path.resolve(process.argv[3])
const builtin = path.resolve(process.argv[4] || 'D:/Cocos/Creator/2.4.15/resources/static/default-assets')
const assets = path.join(origin, 'assets')
assert.equal(json(path.join(origin, 'project.json')).version, '2.4.15')
assert(!fs.existsSync(out) && path.relative(origin, out).startsWith('..' + path.sep))
const dir = fs.mkdtempSync(path.join(cli, '.local/merge-input-'))
const write = (file, data) => {
    fs.mkdirSync(path.dirname(file), {recursive:true})
    fs.writeFileSync(file, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data))
}
const save = (name, data) => write(path.join(dir, 'assets', name), data)
const read = name => json(path.join(assets, name))
const get = name => fs.readFileSync(path.join(assets, name))
const fileKey = name => (name.endsWith('.png') ? 'assets/' : 'public/') + name
const meta = new Map(), sources = {}, refs = new Map(), fonts = {}, atlases = {}, frames = {}
const report = { version: '2.4.15', privateLabels:0, customParticles:0, metaCase:[], builtins:[], source: sources }
const list = walk(assets)
const names = new Map(list.map(name=>[name.toLowerCase(),name]))
const files = list.filter(f => !f.endsWith('.meta'))
for (const file of ['creator.d.ts','project.json','settings/builder.json','settings/project.json']) {
    const from = path.join(origin, file)
    // 仅保留启动场景。构建渠道、签名等工程设置不进入迁移工作区。
    if (file.startsWith('settings/')) {
        const k = file.endsWith('builder.json') ? 'startScene' : 'start-scene'
        write(path.join(dir, file), { [k]:json(from)[k] })
    } else write(path.join(dir, file), fs.readFileSync(from))
}
for (const name of files) {
    const sidecar = names.get((name + '.meta').toLowerCase())
    assert(sidecar, '缺少元数据 ' + name)
    if (sidecar !== name + '.meta') report.metaCase.push([name,sidecar])
    const m = read(sidecar)
    assert(m.uuid && !meta.has(m.uuid), name)
    meta.set(m.uuid, {name,m})
    sources[name] = {uuid:m.uuid}
    if (!/\.(plist|fnt|labelatlas)$/.test(name)) save(name + '.meta', m)
}
function image(id) {
    const info = meta.get(id)
    assert(info && info.m.importer === 'texture', '贴图引用无效 ' + id)
    return info
}
for (const [uuid, {name,m}] of meta) {
    if (m.importer === 'texture') {
        refs.set(uuid, name)
    } else if (name.endsWith('.plist')) {
        const texture = image(m.rawTextureUuid)
        refs.set(uuid, name)
        const atlas = atlases[name] = {}
        for (const [label,f] of Object.entries(m.subMetas)) {
            const key = name + '#' + label
            assert(f.uuid && f.rawTextureUuid === m.rawTextureUuid && !refs.has(f.uuid), key)
            refs.set(f.uuid, key)
            atlas[label] = key
            frames[key] = {
                file:fileKey(texture.name), rect:[f.trimX,f.trimY,f.width,f.height],
                offset:[f.offsetX,f.offsetY],rotated:!!f.rotated,size:[f.rawWidth,f.rawHeight],
                edges:[f.borderLeft,f.borderTop,f.borderRight,f.borderBottom]
            }
        }
    } else if (name.endsWith('.fnt')) {
        const text = get(name).toString('utf8')
        const chars = text.split(/\r?\n/).filter(s=>/^char\s/.test(s)).map(line => {
            const row = Object.fromEntries([...line.matchAll(/(\w+)=\s*(-?\d+)/g)].map(r=>[r[1],Number(r[2])]))
            assert.equal(row.page,0)
            return ['id','x','y','width','height','xoffset','yoffset','xadvance'].map(key=>row[key])
        })
        assert.equal(chars.length, Number(/chars count=(\d+)/.exec(text)[1]))
        fonts[name] = {file:fileKey(image(m.textureUuid).name),size:m.fontSize,height:Number(/lineHeight=(\d+)/.exec(text)[1]),chars}
        refs.set(uuid,name)
    } else if (name.endsWith('.labelatlas')) {
        const tex = image(m.rawTextureUuid)
        const w=m.itemWidth, h=m.itemHeight, cols=Math.floor(tex.m.width/w)
        const chars = Array.from({length:cols*Math.floor(tex.m.height/h)},(_,i)=>
            [m.startChar.charCodeAt(0)+i,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,w])
        fonts[name] = {file:fileKey(tex.name),size:m.fontSize,height:h,chars}
        refs.set(uuid,name)
    }
}
// 使用这台机器同版本编辑器提供的默认控件贴图，并保留其真实帧 UUID。
for (const folder of ['image','particle']) {
    for (const name of fs.readdirSync(path.join(builtin,folder)).filter(n=>n.endsWith('.png'))) {
        const file = path.join(builtin,folder,name)
        const sidecar = json(file+'.meta')
        const key = 'Creator/' + folder + '/' + name
        if (!Object.values(sidecar.subMetas).some(f=>refsInViews().has(f.uuid))) continue
        save(key,fs.readFileSync(file))
        save(key+'.meta',sidecar)
        report.builtins.push(key)
    }
}
function refsInViews() {
    if (!report.used) {
        report.used = new Set()
        for (const file of files.filter(f=>/\.(fire|prefab|anim)$/.test(f))) {
            for (const m of get(file).toString().matchAll(/"__uuid__":\s*"([^"]+)"/g)) report.used.add(m[1])
        }
    }
    return report.used
}
delete report.used
function convert(value) {
    if (!value || typeof value !== 'object') return
    if (refs.has(value.__uuid__)) {
        value.asset = refs.get(value.__uuid__)
        delete value.__uuid__
        return
    }
    for (const v of Object.values(value)) convert(v)
}
for (const name of files) {
    const bytes = get(name)
    sources[name].sha256 = sha(bytes)
    if (/\.(plist|fnt|labelatlas)$/.test(name)) continue
    if (/\.(prefab|anim|fire)$/.test(name)) {
        const data = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''))
        if (Array.isArray(data)) for (const node of data) {
            // 编辑器预览时 RichText 产生的临时分段会在运行时重建。
            if (node.__type__ === 'cc.PrivateNode') {
                assert.equal(node._name,'RICHTEXT_CHILD')
                const parent = data[node._parent.__id__]
                parent._children = parent._children.filter(c=>data[c.__id__]!==node)
                report.privateLabels++
            }
            if (node.__type__ === 'cc.ParticleSystem' && node._custom && node._file?.__uuid__?.startsWith('b2687ac4-')) {
                node._file = null
                report.customParticles++
            }
        }
        convert(data)
        save(name,data)
    } else save(name,bytes)
}
write(path.join(dir,'extra.json'),{frames,fonts,atlases,report})
console.log('已准备独立输入',dir)
const run = spawnSync(process.execPath,['tools/cli.cjs','migrate','creator2','--source',dir,'--output',out,'--json'],{stdio:'inherit'})
assert.equal(run.status,0)
const catalog = json(path.join(out,'public/catalog.json'))
Object.assign(catalog.frames,frames)
Object.assign(catalog,{fonts,atlases})
write(path.join(out,'public/catalog.json'),catalog)
const inventory = json(path.join(out,'inventory.json'))
inventory.assets = Object.fromEntries(Object.entries(catalog).map(([key,v])=>[key,Object.keys(v).length]))
write(path.join(out,'inventory.json'),JSON.stringify(inventory,null,2)+'\n')
write(path.join(out,'port/origin.json'),report)
for (const name of files.filter(f=>/\.(plist|fnt|labelatlas|pac)$/.test(f))) {
    write(path.join(out,'port/original',name),get(name))
    write(path.join(out,'port/original',name+'.meta'),get(name+'.meta'))
}
console.log('已转换资源',inventory.assets)
