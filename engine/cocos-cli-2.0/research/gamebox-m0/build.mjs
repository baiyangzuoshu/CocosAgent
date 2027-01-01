// M1 复用 M0 的验收场景。直接消费正式目标，没有游戏源文件副本或文本适配。
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { home, pkg, sha, walk, json } from '../../tools/common.cjs'
import { engine } from '../../tools/project.cjs'
import { prepare } from '../../tools/build.cjs'
import { prepareBundle } from '../../tools/bundle.cjs'
import { compile } from '../../tools/compiler.cjs'

const here = fileURLToPath(new URL('.',import.meta.url))

async function lobby() {
    const scratch = path.resolve(home,'.local')
    fs.mkdirSync(scratch,{recursive:true})
    const root = fs.mkdtempSync(path.join(scratch,'gamebox-lobby-'))
    try {
        fs.mkdirSync(path.join(root,'src'))
        fs.copyFileSync(path.join(here,'lobby.tsx'),path.join(root,'src/main.tsx'))
        fs.copyFileSync(path.join(home,'packages/runtime/engine.d.ts'),path.join(root,'src/engine.d.ts'))
        fs.copyFileSync(path.join(home,'templates/portrait/tsconfig.json'),path.join(root,'tsconfig.json'))
        fs.writeFileSync(path.join(root,'cocos.json'),JSON.stringify({runtime:'builtin-web'}))
        return (await compile(root,false,new Map())).code
    } finally {
        assert.equal(path.dirname(root),scratch)
        assert.match(path.basename(root),/^gamebox-lobby-[a-zA-Z0-9]{6}$/)
        fs.rmSync(root,{recursive:true,force:true})
    }
}

function fromDisk(root,target) {
    const dir = path.join(root,'dist',target)
    const names = walk(dir)
    assert.ok(names.includes('manifest.json'),'请先执行 build '+target)
    const manifest = json(path.join(dir,'manifest.json'))
    assert.equal(manifest.generator,pkg.name)
    assert.equal(manifest.target,target)
    assert.deepEqual(names.sort(),[...Object.keys(manifest.files),'manifest.json'].sort())
    const files = new Map()
    for (const [name,info] of Object.entries(manifest.files)) {
        const bytes = fs.readFileSync(path.join(dir,name))
        assert.equal(bytes.length,info.bytes,name)
        assert.equal(sha(bytes),info.sha256,name)
        files.set(name,bytes)
    }
    return {manifest,files}
}

export async function buildLab(disk=false, projects=['honey-guard','car']) {
    const files = new Map(), builds = {}, uuids = new Set(), versions = {}
    for (const file of ['index.html','host.js']) files.set(file,fs.readFileSync(path.join(here,file)))
    files.set('lobby.js',await lobby())
    for (const project of projects) {
        const root = path.resolve(home,'examples',project)
        const runtime = engine({},root)
        const web = disk ? fromDisk(root,'web') : await prepare(root,{},false)
        const bundle = disk ? fromDisk(root,'bundle') : await prepareBundle(root)
        const {game,modules,textures,api} = bundle.manifest
        assert.equal(api,1)
        const {id,version} = game
        assert.ok(!Object.hasOwn(builds,id))
        versions[id] = { version, name:game.name }
        assert.deepEqual(bundle.manifest.engine,web.manifest.engine)
        assert.equal(bundle.manifest.engine.sha256,runtime.sha256)
        if (!files.has('cocos2d-js.js')) files.set('cocos2d-js.js',runtime.bytes)
        assert.ok(web.files.get('cocos2d-js.js').equals(files.get('cocos2d-js.js')))
        const config = JSON.parse(bundle.files.get('config.json'))
        assert.equal(config.name,id)
        for (const uuid of config.uuids) {
            assert.ok(!uuids.has(uuid),'跨游戏 UUID 冲突')
            uuids.add(uuid)
        }
        for (const [name,bytes] of bundle.files) files.set(version+'/'+id+'/'+name,bytes)
        builds[id] = {version,textures,web:web.manifest.files['game.js'].sha256,
            bundle:bundle.manifest.files['index.js'].sha256,engine:bundle.manifest.engine,modules:modules.length}
    }
    files.set('games.js','window.gameVersions = '+JSON.stringify(versions))
    for (const v of ['v1','v2']) {
        const config = {name:'check',debug:false,uuids:[],types:[],paths:{},scenes:{},packs:{},deps:[],redirect:[]}
        files.set(v+'/check/config.json',JSON.stringify(config))
        files.set(v+'/check/index.js',`CocosGameBox.register({api:1,id:'check',version:'${v}',create(){}})`)
    }
    return {files,builds}
}
