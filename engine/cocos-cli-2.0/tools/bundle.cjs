'use strict'
const path = require('node:path')
const fs = require('node:fs')
const { pkg, sha, check, json, entry, walk } = require('./common.cjs')
const { engine } = require('./project.cjs')
const { pipeline } = require('./assets.cjs')
const { compile } = require('./compiler.cjs')
const { addPublic } = require('./build.cjs')

// game.json 是工程的稳定身份。目录可改名，已经发布的 id 不随目录变化。
const reserved = /^(?:main|internal|resources|start-scene|gamebox|constructor|con|prn|aux|nul|com[1-9]|lpt[1-9])$/
const gameId = id => typeof id === 'string' && id.length <= 64 &&
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) && !reserved.test(id)
const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|[0-9A-Za-z-]*[a-zA-Z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|[0-9A-Za-z-]*[a-zA-Z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const valid = (ok, message) => check(ok, 'GAME_DESCRIPTOR', 'game.json · ' + message)
const fields = new Set(['schema','id','name','version','orientation','resolution','minRuntimeVersion','category',
    'tags','icon','cover','banner','checkpoint','dataProvider','autoLogin','cache','preload','enabled','includeStyles'])

function starter(name, template) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
    const id = gameId(slug) ? slug : 'game-' + sha(name).slice(0,12)
    // 即使目录名很长，生成的描述也应能直接用于双构建。
    const title = name.trim().slice(0,100).replace(/[\uD800-\uDBFF]$/,'') || id
    return { schema:1, id, name:title, version:'1.0.0',
        orientation:template === 'portrait' ? 'portrait' : 'landscape',
        resolution:template === 'portrait' ? [750,1334] : template === 'landscape' ? [1334,750] : [960,640] }
}

function descriptor(root) {
    const file = path.join(root,'game.json')
    valid(entry(file)?.isFile(), '缺少描述文件。请提供 schema、id、name、version、orientation、resolution')
    return validateGame(json(file))
}

function validateGame(game) {
    valid(game && typeof game === 'object' && !Array.isArray(game) && game.schema === 1, '需要 schema 1')
    for (const key of Object.keys(game)) valid(fields.has(key), '未知字段 ' + key)
    valid(gameId(game.id), 'id 需要小写字母开头的短横线分隔标识，不能占用保留包名')
    valid(typeof game.name === 'string' && game.name.trim() && game.name.length <= 100, 'name 无效')
    for (const key of ['version','minRuntimeVersion']) {
        if (key === 'version' || key in game)
            valid(typeof game[key] === 'string' && game[key].length <= 100 && semver.test(game[key]),key+' 需要语义化版本')
    }
    const size = game.resolution
    valid(Array.isArray(size) && size.length === 2 && size.every(n=>Number.isInteger(n) && n>0 && n<=16384),
        'resolution 需要两个 1 到 16384 的整数')
    valid(game.orientation === 'portrait' && size[1]>=size[0] ||
        game.orientation === 'landscape' && size[0]>=size[1], 'orientation 与设计尺寸不符')
    for (const key of ['checkpoint','autoLogin','cache','preload','enabled','includeStyles'])
        if (key in game) valid(typeof game[key] === 'boolean', key + ' 需要布尔值')
    if ('category' in game) valid(typeof game.category === 'string' && game.category.trim(),'category 无效')
    if ('tags' in game) valid(Array.isArray(game.tags) && game.tags.every(t=>typeof t === 'string' && t.trim()),'tags 无效')
    if ('dataProvider' in game) valid(['local','mock','remote'].includes(game.dataProvider),'dataProvider 无效')
    return game
}

// 版本 8 UUID。游戏和原始路径决定身份，内容变更由清单的 SHA-256 判定。
function assetId(id, key) {
    const hash = Buffer.from(sha('cocos-gamebox/1/'+id+'/'+key),'hex')
    hash[6] = (hash[6] & 15) | 128
    hash[8] = (hash[8] & 63) | 128
    const value = hash.toString('hex',0,16)
    return [value.slice(0,8),value.slice(8,12),value.slice(12,16),value.slice(16,20),value.slice(20)].join('-')
}

const encoded = value => Buffer.from(JSON.stringify(value)+'\n')
function nativeFiles(game, media, paths, index) {
    const files = new Map()
    const config = { name:game.id, debug:false, importBase:'import', nativeBase:'native', deps:[],
        uuids:[], paths:{}, types:['cc.JsonAsset','cc.Texture2D'], scenes:{}, packs:{},
        versions:{import:[],native:[]}, redirect:[] }
    const textures = Object.create(null)
    const uuid = assetId(game.id,'game')
    config.uuids.push(uuid)
    config.paths[0] = ['game',0]
    for (const file of [...paths].sort()) {
        const ext = path.posix.extname(file).toLowerCase()
        check(media.has(file) && ['.png','.jpg'].includes(ext),'BUNDLE_ASSET','不支持的纹理或未找到原文件 · '+file)
        const key = assetId(game.id,file)
        const n = config.uuids.push(key)-1
        const stem = key.slice(0,2)+'/'+key
        const native = 'native/'+stem+ext
        const name = 'image/'+n
        textures[file] = { name, native }
        config.paths[n] = [name,1]
        // deserialize-compiled.ts::packCustomObjData，根索引 ~0 表示有原生依赖。
        files.set('import/'+stem+'.json',encoded([1,0,0,['cc.Texture2D'],0,[ext === '.png'?'0':'1',-1],[0],0,[],[],[]]))
        files.set(native,media.get(file))
    }
    check(new Set(config.uuids).size === config.uuids.length,'BUNDLE_UUID','包内 UUID 冲突')
    // 2.4.15 编译格式 v1。普通类、掩码和实例分别占一个槽。
    files.set('import/'+uuid.slice(0,2)+'/'+uuid+'.json',encoded([
        1,0,0,[['cc.JsonAsset',['_name','json'],-1]],[[0,0,1,3]],[[0,'game',{...game,textures,index}]],0,0,[],[],[]
    ]))
    files.set('config.json',encoded(config))
    for (const [name, bytes] of media) if (!paths.has(name)) files.set(name,bytes)
    return { files, textures }
}

function styles(root, game) {
    if (!game.includeStyles) return ''
    const file = path.join(root,'index.html')
    valid(entry(file)?.isFile(),'includeStyles 需要 index.html')
    const css = [...fs.readFileSync(file,'utf8').matchAll(/<style\s*>([\s\S]*?)<\/style\s*>/gi)].map(m=>m[1]).join('\n')
    valid(css && !/@import\b|url\s*\(/i.test(css),'仅支持无外部依赖的内联 style')
    return css
}

async function prepareBundle(root, options = {}) {
    check(!options.module, 'USAGE', 'build bundle 以完整游戏为目标，不接受 --module')
    const game = descriptor(root)
    const runtime = engine(options,root)
    require('./simulate.cjs').validateRules(root)
    const assets = pipeline(root)
    const media = new Map(assets.files)
    addPublic(root,media)
    const paths = new Set()
    const catalog = assets.report?.inspect
    if (assets.index) {
        for (const item of Object.values(assets.index.objects)) {
            delete item.remote
            paths.add(item.file)
        }
    } else if (catalog) {
        for (const item of [...Object.values(catalog.frames || {}),...Object.values(catalog.fonts || {})]) paths.add(item.file)
        for (const spine of Object.values(catalog.spines || {})) for (const page of spine.pages) paths.add(page.file)
    }
    // 只读取已遍历的工程内图片。未声明的大厅素材不进入分包。
    let art
    for (const key of ['icon','cover','banner']) if (key in game) {
        const name = game[key]
        valid(typeof name === 'string' && /\.(png|jpg|webp)$/i.test(name),key+' 必须是本地图片')
        if (name.startsWith('art/')) {
            const dir = path.join(root,'art')
            valid(entry(dir)?.isDirectory(),key+' 引用了不存在的 art 目录')
            art ??= new Set(walk(dir,'art/'))
            valid(art.has(name),key+' 的图片路径不存在或越界')
            media.set(name,fs.readFileSync(path.join(root,name)))
        }
        valid(media.has(name),key+' 必须是已收录的本地图片')
    }
    const { files, textures } = nativeFiles(game,media,paths,assets.index)
    // 大厅无需先启动子游戏或下载 import，就可以定位复用的原生图片。
    const artwork = {}
    for (const key of ['icon','cover','banner']) if (key in game) {
        const name = game[key]
        artwork[key] = textures[name]?.native ?? name
    }
    const { code,modules } = await compile(root,false,assets.inputs,!!assets.index,false,'bundle')
    const css = styles(root,game)
    const source = `globalThis.CocosGameBox.register({
    api: 1, id: ${JSON.stringify(game.id)}, version: ${JSON.stringify(game.version)},
    create(__cocosGameContext) {
        ${css ? '__cocosGameContext.style(' + JSON.stringify(css) + ');' : ''}
        ${code}
        if (!__cocosGameContext.mounted) throw new Error('游戏入口没有同步提交挂载请求');
        return __cocosGameContext.mounted;
    }
});\n`
    check(!/__COCOS_(?:BRIDGE|TSX)__|__dev\/events|sourceMappingURL=data:|\bjsxDEV\b|sessionM0|boxM0/.test(source),
        'DEBUG_LEAK','分包包含调试或研究入口')
    check(!/\bcc\s*\.\s*(?:game\s*\.\s*run|assetManager\s*\.\s*init)\s*\(/.test(source),
        'BUNDLE_BOOT','子游戏不得初始化引擎。请使用 @cocos/runtime/web 的 startViewGame 或 startWebGame')
    check(modules.includes('src/runtime/game-context.ts') && /\b__cocosGameContext\b/.test(code),
        'BUNDLE_ENTRY','缺少分包运行时，请使用支持双构建的运行时和启动入口')
    files.set('index.js',Buffer.from(source))
    const manifest = { generator:pkg.name, version:pkg.version, target:'bundle', api:1, game, textures:paths.size,
        ...(Object.keys(artwork).length ? {artwork} : {}),
        engine:{version:runtime.version,sha256:runtime.sha256}, modules,
        files:Object.fromEntries([...files].map(([name,bytes])=>[name,{sha256:sha(bytes),bytes:bytes.length}])) }
    return { files,manifest }
}
module.exports = { prepareBundle, starter, descriptor, validateGame, gameId, assetId }
