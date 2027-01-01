/** 在 CLI 根目录运行 node <本文件> <原工程> <全新输出目录>。只做导入，Web 适配在生成的工程中维护。 */
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {execFileSync} = require('node:child_process')
const [source, output] = process.argv.slice(2).map(s => path.resolve(s))
const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
const json = file => JSON.parse(read(file))
const save = (file, obj) => fs.writeFileSync(file, JSON.stringify(obj) + '\n')
if (json(path.join(source, 'project.json')).version !== '2.4.5' || fs.existsSync(output)) throw Error('请提供原始 2.4.5 工程和不存在的新目录')
const rel = path.relative(source, output)
if (!path.isAbsolute(rel) && !rel.startsWith('..' + path.sep)) throw Error('输出必须位于原工程外')
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'monster-creator245-'))
console.log('临时目录', stage)
for (const name of ['assets','settings','project.json','creator.d.ts']) {
    fs.cpSync(path.join(source, name), path.join(stage, name), {recursive: true})
}
const assets = path.join(stage, 'assets')
const names = fs.readdirSync(assets, {recursive:true}).map(x=>x.replaceAll('\\','/'))
const at = name => path.join(assets, name)
const ids = new Map()
const fonts = {}, bones = {}, groups = {}
for (const name of names.filter(n=>n.endsWith('.meta'))) {
    const m = json(at(name))
    ids.set(m.uuid, name.slice(0,-5))
    if (name.endsWith('.png.meta')) {
        for (const frame of Object.values(m.subMetas)) frame.importer = 'sprite-frame'
        save(at(name), m)
    } else if (m.textures && name.endsWith('.json.meta')) {
        m.importer = 'spine'
        save(at(name),m)
    }
}
for (const name of names.filter(n=>n.endsWith('.fnt'))) {
    const lines = read(at(name)), m = json(at(name+'.meta'))
    const chars = lines.split(/\r?\n/).filter(l=>/^char\s/.test(l)).map(l=>{
        const attrs = Object.fromEntries(Array.from(l.matchAll(/(\w+)=\s*(-?\d+)/g), match=>[match[1], +match[2]]))
        return ['id','x','y','width','height','xoffset','yoffset','xadvance'].map(k=>attrs[k])
    })
    const key = name + '.json'
    fonts[key] = {file:'assets/'+ids.get(m.textureUuid), chars, size: m.fontSize, height:+lines.match(/lineHeight=(\d+)/)[1]}
    save(at(key),fonts[key])
    save(at(key+'.meta'),m)
    // 原位图字体用同一 UUID 转成字形表，只移除临时目录中的旧格式。
    fs.unlinkSync(at(name))
    fs.unlinkSync(at(name+'.meta'))
}
const defaultFrame = 'a23235d1-15db-4b95-8439-a2e005bfff91'
let privateLabels = 0
for (const name of names.filter(n=>/\.(fire|prefab)$/.test(n))) {
    const tree = json(at(name))
    tree.forEach((item,index)=>{
        if (item.__type__ === 'cc.Node') {
            // 2.4.5 将富文本渲染的临时子节点也序列化了，2.4.15 在排版时重建这些字形。
            item._children = item._children.filter(ref=>{
                const child = tree[ref.__id__]
                if (child.__type__ !== 'cc.PrivateNode' || child._name !== 'RICHTEXT_CHILD') return true
                privateLabels++
                return false
            })
            if (item.groupIndex) (groups[name] ??= {})[index] = item.groupIndex
        }
        if (item.__type__ === 'cc.Sprite') {
            if (item._spriteFrame?.__uuid__.startsWith('8cdb44ac')) item._spriteFrame.__uuid__ = defaultFrame
            if (item._atlas && ids.get(item._atlas.__uuid__)?.endsWith('.pac')) item._atlas = null
        }
        if (item.__type__ === 'cc.ParticleSystem' && item._custom && item._spriteFrame) item._file = null
        if (item.__type__ === 'dragonBones.ArmatureDisplay') {
            const sk = item['_N$dragonAsset'].__uuid__, tex = item['_N$dragonAtlasAsset'].__uuid__
            const atlas = ids.get(tex), png = atlas.replace(/\.json$/,'.png')
            if (!fs.existsSync(at(png)) || sk+'#'+tex !== item._armatureKey) throw Error('龙骨关联异常 '+name)
            bones[item._armatureKey] = [ids.get(sk),atlas,png]
            item.__type__ = 'cc.ArmatureDisplay'
        }
    })
    save(at(name), tree)
}
const util = at('Script/util/util.ts')
fs.writeFileSync(util,read(util).replace('nwdata.push(data[i]))','nwdata.push(data[i])'))
execFileSync(process.execPath,['tools/cli.cjs','migrate','creator2','--source',stage,'--output',output,'--json'],{stdio:'inherit'})
const catalog = path.join(output,'public/catalog.json')
const data = json(catalog)
data.fonts = fonts
for (const key of Object.keys(fonts)) {
    delete data.tables[key]
    fs.unlinkSync(path.join(output,'public',key))
}
save(catalog,data)
const inventory = path.join(output,'inventory.json')
const info = json(inventory)
info.assets = Object.fromEntries(Object.entries(data).map(([k,v])=>[k,Object.keys(v).length]))
info.privateRichTextLabels = privateLabels
info.dragonBones = Object.keys(bones).length
fs.writeFileSync(inventory,JSON.stringify(info,null,2)+'\n')
fs.writeFileSync(path.join(output,'src/creator245.ts'),'// 由 2.4.5 原始元数据生成\nexport const bones: Record<string, string[]> = '+JSON.stringify(bones,null,2)+'\nexport const groups: Record<string, Record<number, number>> = '+JSON.stringify(groups,null,2)+'\n')
