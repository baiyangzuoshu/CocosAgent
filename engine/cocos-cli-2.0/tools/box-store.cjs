'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { pkg, sha, check, json, entry, directory, walk } = require('./common.cjs')
const { gameId, validateGame, assetId } = require('./bundle.cjs')
const { withWriteLock } = require('./project.cjs')
const assert = (v,msg) => check(v,'BOX_INTEGRITY',msg)
const fingerprint = value => typeof value==='string' && /^[a-f0-9]{64}$/.test(value)
const content = object => Buffer.from(JSON.stringify(object,null,2)+'\n')
const apiVersion = '1.0.0'
function compatible(min) {
    if (!min) return true
    const a = min.split(/[-+]/)[0].split('.').map(Number), b = apiVersion.split('.').map(Number)
    for (let i=0;i<3;i++) if (a[i]!==b[i]) return a[i]<b[i]
    return true
}

// Read through the actual directory tree, never through a path supplied by a manifest.
function inspect(dir,engine,expected) {
    const names = walk(dir), files = new Map()
    assert(names.includes('manifest.json'),'缺少交付清单')
    const raw = fs.readFileSync(path.join(dir,'manifest.json'))
    const digest = sha(raw)
    assert(!expected || expected===digest,'交付清单已被更改')
    const meta = JSON.parse(raw)
    const game = validateGame(meta.game)
    assert(meta.generator===pkg.name && meta.target==='bundle' && meta.api===1 && compatible(game.minRuntimeVersion) &&
        meta.engine?.version===engine.version && meta.engine.sha256===engine.sha256,'构建目标、引擎或运行时不兼容')
    assert(names.length===Object.keys(meta.files).length+1 && !Object.hasOwn(meta.files,'manifest.json'),'分包文件数量不符')
    files.set('manifest.json',raw)
    for(const name of names) {
        if(name==='manifest.json') continue
        assert(!/[\\?#\0]/.test(name) && !name.split('/').some(k=>!k || k==='.' || k==='..'),'非法路径')
        const data = fs.readFileSync(path.join(dir,name))
        const info = meta.files[name]
        assert(info?.bytes===data.length && info.sha256===sha(data),'内容或摘要不匹配 '+name)
        assert(!/\.(?:m?js|html|map)$/i.test(name) || name==='index.js','附加脚本或页面 '+name)
        files.set(name,data)
    }
    const script = files.get('index.js')?.toString('utf8')
    assert(script?.startsWith('globalThis.CocosGameBox.register({') &&
        script.includes('api: 1, id: '+JSON.stringify(game.id)+', version: '+JSON.stringify(game.version)+',') &&
        !/cc\s*\.\s*(game\s*\.\s*run|assetManager\s*\.\s*init)\s*\(|__COCOS_BRIDGE__|__dev\/events|boxM0|sessionM0/.test(script),'入口不兼容')
    const config = JSON.parse(files.get('config.json') || 'null')
    assert(config?.name===game.id && config.debug===false && config.importBase==='import' &&
        config.nativeBase==='native' && config.deps.length===0 && config.redirect.length===0 &&
        config.uuids.length===meta.textures+1 && new Set(config.uuids).size===config.uuids.length &&
        Object.keys(config.paths).length===config.uuids.length,'原生包配置错误')
    const imported = uuid => {
        const data = JSON.parse(files.get('import/'+uuid.slice(0,2)+'/'+uuid+'.json')||'null')
        assert(data?.length===11 && data[0]===1,'无效的导入数据 '+uuid)
        return data
    }
    assert(config.uuids[0]===assetId(game.id,'game') && config.paths[0][0]==='game','身份 UUID 不匹配')
    const {textures,index,...stored} = imported(config.uuids[0])[5][0][2]
    assert(JSON.stringify(stored)===JSON.stringify(game) && Object.keys(textures).length===meta.textures,'分包描述不匹配')
    const keys = new Set()
    for(const [name,v] of Object.entries(textures)) {
        const uuid = assetId(game.id,name), n = config.uuids.indexOf(uuid)
        assert(n>0 && !keys.has(uuid) && config.paths[n][0]===v.name && config.paths[n][1]===1 &&
            files.has(v.native) && v.native==='native/'+uuid.slice(0,2)+'/'+uuid+path.extname(name).toLowerCase(),'纹理路径不匹配 '+name)
        imported(uuid)
        keys.add(uuid)
    }
    for(const key of ['cover','icon','banner']) if(game[key]) {
        assert(meta.artwork?.[key]===(textures[game[key]]?.native ?? game[key]) && files.has(meta.artwork[key]),'缺少展示图')
    }
    return {game:{...game,sha256:digest,artwork:meta.artwork},files,uuids:config.uuids}
}

function createStore(root,engine) {
    const db = path.join(root,'registry.json')
    const blank = () => ({schema:1,revision:0,active:{},versions:{}})
    function registry() {
        if(!entry(root) || !entry(db)) return blank()
        const data = json(db)
        assert(data.schema===1 && Number.isSafeInteger(data.revision) && data.active && data.versions,'无效的安装索引')
        for(const [id,versions] of Object.entries(data.versions))
            assert(gameId(id) && Array.isArray(versions) && versions.every(v=>fingerprint(v.sha256) && typeof v.version==='string'),'无效的版本索引')
        for(const [id,digest] of Object.entries(data.active))
            assert(gameId(id) && data.versions[id]?.some(v=>v.sha256===digest),'未登记的活动版本')
        return data
    }
    function location(digest,id) {
        assert(fingerprint(digest) && gameId(id),'非法版本地址')
        const versions = path.join(root,'versions')
        entry(versions)
        const container = path.join(versions,digest)
        entry(container)
        return path.join(container,id)
    }
    function snapshot(data=registry()) {
        const packages = new Map(), ids = new Set()
        for(const [id,digest] of Object.entries(data.active)) {
            const value = inspect(location(digest,id),engine,digest)
            assert(value.game.id===id && value.game.enabled!==false,'索引与包身份不匹配')
            for (const uuid of value.uuids) {
                assert(!ids.has(uuid),'跨包 UUID 冲突')
                ids.add(uuid)
            }
            packages.set(id,value)
        }
        return {revision:data.revision,packages}
    }
    async function mutate(fn) {
        directory(root)
        return withWriteLock(root,async()=>{
            const data = registry()
            const previous = JSON.stringify(data)
            const result = await fn(data)
            if (JSON.stringify(data)===previous) return result
            data.revision++
            const temp = path.join(root,'.index-'+randomUUID()+'.json')
            fs.writeFileSync(temp,content(data),{flag:'wx'})
            fs.renameSync(temp,db)
            return result
        })
    }
    function install(dir,{expected,update=false,verify}) {
        return mutate(async data=>{
            const candidate = inspect(dir,engine,expected)
            const {id,version,sha256:digest,enabled} = candidate.game
            check(enabled!==false,'BOX_DISABLED','游戏已禁用')
            const active = data.active[id], versions = data.versions[id] ||= []
            const known = versions.find(v=>v.version===version)
            check(!known || known.sha256===digest,'BOX_IMMUTABLE','已登记版本内容有变，请提升 game.json 的版本')
            check(!update || active,'BOX_MISSING','请先安装游戏')
            check(!active || active===digest || update,'BOX_EXISTS','请使用 update 更新游戏')
            const current = active && versions.find(v=>v.sha256===active)
            const target = location(digest,id)
            if(!entry(target)) {
                const parent = directory(path.join(root,'versions'))
                const stage = fs.mkdtempSync(path.join(parent,'.candidate-'))
                const temp = path.join(stage,id)
                try {
                    for(const [name,bytes] of candidate.files) {
                        const file = path.join(temp,name)
                        fs.mkdirSync(path.dirname(file),{recursive:true})
                        fs.writeFileSync(file,bytes,{flag:'wx'})
                    }
                    inspect(temp,engine,digest)
                    fs.renameSync(stage,path.dirname(target))
                } finally {
                    if(entry(stage)?.isDirectory() && path.dirname(stage)===parent &&
                        /^\.candidate-[a-zA-Z0-9]{6}$/.test(path.basename(stage))) fs.rmSync(stage,{recursive:true,force:true})
                }
            }
            data.active[id] = digest
            const pending = snapshot(data)
            const proof = await verify(pending,id)
            check(proof?.pass===true && proof.sha256===digest,'BOX_VERIFY','分包验收未通过')
            // Re-read after the asynchronous browser check, before activating this revision.
            snapshot(data)
            if(!known) versions.push({version,sha256:digest})
            return {game:candidate.game,previous:current?.version,proof}
        })
    }
    function rollback(id,version) {
        return mutate(async data=>{
            const old = data.versions[id]?.find(v=>v.version===version)
            check(gameId(id) && old && data.active[id],'BOX_MISSING','没有可回滚的已验收版本')
            data.active[id] = old.sha256
            return snapshot(data).packages.get(id).game
        })
    }
    function uninstall(id) {
        return mutate(async data=>{
            check(gameId(id) && data.active[id],'BOX_MISSING','游戏未安装')
            delete data.active[id]
            return id
        })
    }
    return { registry,snapshot,install,uninstall,rollback }
}
module.exports = { createStore, inspect, apiVersion }
