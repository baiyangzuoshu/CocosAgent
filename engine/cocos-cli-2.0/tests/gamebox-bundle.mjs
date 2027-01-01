import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { home, sha, json, walk, tool } from '../tools/common.cjs'
import { starter } from '../tools/bundle.cjs'
import { execute } from '../tools/core.cjs'
import { serve } from '../tools/server.cjs'
import { buildLab } from '../research/gamebox-m0/build.mjs'
import { ready, createUI } from '../tools/web-test.mjs'

const scratch = path.resolve(home,'.local')
fs.mkdirSync(scratch,{recursive:true})
const root = fs.mkdtempSync(path.join(scratch,'bundle-test-'))
const projects = ['portrait','landscape','star-tide'].map(name => path.join(root,name))
const run = (project,target) => execute('build',{project,target})
function cli(project,...args) {
    const result = spawnSync(process.execPath,[path.join(home,'tools/cli.cjs'),...args,'--json'],
        {cwd:project,encoding:'utf8',timeout:90000})
    if (result.error) throw result.error
    const response = JSON.parse(result.stdout)
    assert.equal(result.status===0,response.ok,response.message)
    return response
}
function verify(dir,target) {
    const file = path.join(dir,'dist',target)
    const manifest = json(path.join(file,'manifest.json'))
    assert.equal(manifest.target,target)
    assert.deepEqual(walk(file).sort(),[...Object.keys(manifest.files),'manifest.json'].sort())
    for (const [key,meta] of Object.entries(manifest.files)) {
        const data = fs.readFileSync(path.join(file,key))
        assert.equal(data.length,meta.bytes)
        assert.equal(sha(data),meta.sha256)
    }
    return manifest
}

async function builds() {
    assert.ok(starter('中'.repeat(110),'portrait').name.length <= 100)
    assert.match(starter('constructor','portrait').id,/^game-/)
    const ids = new Set()
    for (const project of projects) {
        const name = path.basename(project)
        await execute('create',{target:project,template:name})
        const descriptor = json(path.join(project,'game.json'))
        assert.equal(descriptor.id,name)
        if (name==='portrait') {
            const art = path.join(project,'art')
            fs.mkdirSync(art)
            const png = walk(path.join(project,'assets')).find(k=>k.endsWith('.png'))
            fs.copyFileSync(path.join(project,'assets',png),path.join(art,'cover.png'))
            descriptor.cover = 'art/cover.png'
            descriptor.icon = 'assets/'+png
            fs.writeFileSync(path.join(project,'game.json'),JSON.stringify(descriptor))
        }
        const web = await run(project,'web')
        const first = cli(project,'build','bundle')
        assert.ok(first.ok,first.message)
        assert.equal(first.workflow.events.at(-1).phase,'delivery')
        assert.equal(first.target,'bundle')
        assert.ok(!first.standalone)
        const standalone = verify(project,'web')
        assert.equal(sha(fs.readFileSync(path.join(web.output,'manifest.json'))),web.sha256)
        assert.ok(standalone.files['standalone.html'])
        assert.doesNotMatch(fs.readFileSync(path.join(web.output,'game.js'),'utf8'),/CocosGameBox|__cocosGameContext/)
        const meta = verify(project,'bundle')
        assert.deepEqual(meta.engine,standalone.engine)
        assert.deepEqual(meta.game,descriptor)
        if (descriptor.cover) {
            assert.equal(meta.artwork.cover,descriptor.cover)
            assert.ok(meta.files[meta.artwork.cover])
            assert.match(meta.artwork.icon,/^native\//)
            assert.equal(meta.files[meta.artwork.icon].sha256,sha(fs.readFileSync(path.join(project,descriptor.icon))))
            assert.ok(!meta.files[descriptor.icon])
        }
        assert.ok(meta.textures>0)
        assert.ok(!Object.keys(meta.files).some(key => /(\.html$|cocos2d-js\.js|game\.js$|\.map$)/.test(key)))
        const script = fs.readFileSync(path.join(first.output,'index.js'),'utf8')
        assert.match(script,/^globalThis.CocosGameBox.register\(/)
        assert.doesNotMatch(script,/cc\.game\.run|assetManager\.init|sessionM0|__COCOS_BRIDGE__|jsxDEV/)
        const cfg = json(path.join(first.output,'config.json'))
        assert.equal(cfg.name,name)
        assert.equal(cfg.uuids.length,meta.textures+1)
        assert.equal(Object.keys(meta.files).filter(key=>key.startsWith('native/')).length,meta.textures)
        for (const uuid of cfg.uuids) {
            assert.ok(!ids.has(uuid))
            ids.add(uuid)
            assert.ok(meta.files['import/'+uuid.slice(0,2)+'/'+uuid+'.json'])
        }
        assert.equal((await run(project,'bundle')).sha256,first.sha256)
        console.log(name,'双构建、重复构建、清单与原生配置通过')
    }
}

async function negative() {
    const project = projects[0]
    const file = path.join(project,'game.json')
    const descriptor = json(file)
    const saved = path.join(project,'dist/bundle/index.js')
    const digest = sha(fs.readFileSync(saved))
    assert.equal(cli(project,'build','bundle','--module','merge').code,'USAGE')
    for (const delta of [{schema:2},{id:'main'},{id:'constructor'},{id:'../other'},{name:''},{version:'01.0.0'},
        {resolution:[0,500]},{orientation:'landscape'},{cover:'../art.png'},{cover:'art/../art/cover.png'},{icon:'art/missing.png'},{unknown:true}]) {
        fs.writeFileSync(file,JSON.stringify({...descriptor,...delta}))
        await assert.rejects(run(project,'bundle'),{code:'GAME_DESCRIPTOR'})
        assert.equal(sha(fs.readFileSync(saved)),digest)
    }
    fs.writeFileSync(file,JSON.stringify(descriptor))
    const source = path.join(project,'src/main.tsx')
    const before = fs.readFileSync(source,'utf8')
    fs.writeFileSync(source,before+'\ncc.assetManager.init({})\n')
    await assert.rejects(run(project,'bundle'),{code:'BUNDLE_BOOT'})
    fs.writeFileSync(source,before+'\nconst bad: number = "invalid"\n')
    await assert.rejects(run(project,'bundle'),{code:'TYPESCRIPT'})
    fs.writeFileSync(source,before)
    assert.equal(sha(fs.readFileSync(saved)),digest)
    fs.appendFileSync(saved,'\n// preserved')
    await assert.rejects(run(project,'bundle'),{code:'OUTPUT_CONFLICT'})
    await run(project,'web')
    assert.ok(fs.readFileSync(saved,'utf8').endsWith('// preserved'))
    const backup = path.join(project,'descriptor.backup')
    fs.renameSync(file,backup)
    await assert.rejects(run(project,'bundle'),{code:'GAME_DESCRIPTOR'})
    await run(project,'web')
    console.log('描述校验、重复启动、类型检查、冲突保护、无描述的独立构建通过')
}

async function interactive(browser,pair) {
    const {files,builds} = await buildLab(true,pair)
    const server = await serve(0,key=>files.get(key))
    const errors = []
    const context = await browser.newContext({viewport:{width:1067,height:650},serviceWorkers:'block'})
    try {
        await context.route('**/*',r=>{
            if (r.request().url().startsWith(server.url)) return r.continue()
            errors.push('外联')
            return r.abort()
        })
        const page = await context.newPage()
        page.on('pageerror',err=>errors.push(err.message))
        page.on('console',msg=>{ if (msg.type()==='error') errors.push(msg.text().slice(0,150)) })
        await page.goto(server.url+'?renderer=webgl')
        const ui = createUI()
        await ready(page,'webgl','Canvas/Lobby')
        for (const id of [...Object.keys(builds),...Object.keys(builds)]) {
            await ui.click(page,'Lobby/'+id)
            await page.waitForFunction(()=>{
                const status = document.getElementById('status')
                if (status.dataset.error || status.dataset.retry) throw new Error(status.textContent)
                return boxM0.read().state==='playing'
            })
            const star = id==='star-tide'
            const label = star ? 'Canvas/Wallet/Balance' : 'Canvas/Board/Count'
            const expect = value => page.waitForFunction(([key,text])=>
                cc.find(key)?.getComponent(cc.Label)?.string===text,[label,value],{timeout:8000})
            await expect(star?'100':'0 / 7')
            await ui.click(page,star?'Collect':'Board/Stars/Star0')
            await expect(star?'110':'1 / 7')
            await page.locator('#back').click()
            await page.waitForFunction(()=>boxM0.read().state==='lobby')
            const state = await page.evaluate(()=>boxM0.read())
            assert.ok(state.stable && state.totals.run===1 && state.assets===0 && state.bundles===0)
            assert.equal(state.registrations[id+'@'+builds[id].version],1)
            assert.deepEqual(errors,[])
        }
        console.log(Object.keys(builds).join(' / '),'同一宿主进入、点击、返回、重进通过')
    } catch (e) {
        console.error(errors.slice(0,3))
        throw e
    } finally {
        await context.close()
        await server.close()
    }
}

try {
    await builds()
    if (!process.argv.includes('--no-browser')) {
        const browser = await tool('playwright').chromium.launch({headless:true,args:[
            '--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
        try {
            await interactive(browser,projects.slice(0,2))
            await interactive(browser,projects.slice(1))
        } finally {await browser.close()}
    }
    await negative()
} finally {
    assert.equal(path.dirname(root),scratch)
    assert.match(path.basename(root),/^bundle-test-[a-zA-Z0-9]{6}$/)
    fs.rmSync(root,{recursive:true,force:true,maxRetries:3,retryDelay:100})
}
