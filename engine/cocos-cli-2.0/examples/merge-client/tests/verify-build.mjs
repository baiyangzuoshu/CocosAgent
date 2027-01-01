// 逐页复核已有构建。与 CLI 验收分开记录，使用真实本机 HTTP / WS 及单文件离线页。
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {tool,sha} from '../../../tools/common.cjs'
import * as web from '../../../tools/web-test.mjs'
import {ready,firstOrder,verifySession} from './play.mjs'
import {checkPrefabs} from './catalog.mjs'
import {listen} from './skynet-host.mjs'
import {observe} from './observe.mjs'
import {attach,endpoint,socketUrl} from './local-session.mjs'
import {serveBuild} from '../../../tools/server.cjs'
import {viewNextOrder,followHints,secondOrder,buildFirstTask} from './guide.mjs'

assert.equal(process.env.CREATOR_SERVER_ENV,'local')
assert.equal(process.env.CREATOR_ALLOW_GAME_ACTIONS,'1')
const folder=fileURLToPath(new URL('../.cocos/',import.meta.url))
mkdirSync(folder,{recursive:true})
const dir=mkdtempSync(join(folder,'serial-'))
const manifest=readFileSync(new URL('../dist/web/manifest.json',import.meta.url))
const build=sha(manifest)
const isolated=process.argv.includes('--isolated')
const report={pass:false,build,transport:isolated?'playwright-local':'native-skynet',runs:[]}
const save=()=>writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
const browser=await tool('playwright').chromium.launch({headless:true,args:[
    '--disable-background-networking','--disable-accelerated-2d-canvas','--disable-gpu-compositing',
    '--enable-unsafe-swiftshader','--use-angle=swiftshader'
]})
console.log(dir)
try {
    for(const mode of ['offline','canvas','webgl']){
        const offline=mode==='offline'
        const server=offline?null:isolated
            ?await serveBuild(fileURLToPath(new URL('../dist/web',import.meta.url)),JSON.parse(manifest))
            :await listen()
        const url=offline?new URL('../dist/web/standalone.html',import.meta.url).href:
            (server.url||endpoint+'/')+'?renderer='+mode
        const sample={mode,pass:false,errors:[],screenshots:[]}
        report.runs.push(sample)
        const page=await browser.newPage({viewport:{width:475,height:844},serviceWorkers:'block',offline})
        const native=!offline&&!isolated?observe(page):null
        page.setDefaultTimeout(180000)
        const capture=async name=>{
            const file=mode+'-'+name+'.png'
            await page.screenshot({path:join(dir,file)})
            sample.screenshots.push(file)
        }
        page.on('pageerror',e=>sample.errors.push(e.name))
        page.on('console',msg=>{if(msg.type()==='error')sample.errors.push(msg.text().slice(0,140))})
        page.on('response',res=>{if(res.status()>=400)sample.errors.push('HTTP '+res.status())})
        try {
            await page.route(u=>offline?u.href!==url:u.origin!==new URL(url).origin,r=>{
                sample.errors.push('拦截非预期请求')
                return r.abort()
            })
            await page.routeWebSocket(u=>offline||isolated||u.href!==socketUrl,s=>{
                sample.errors.push('拦截非预期连接')
                return s.close()
            })
            await page.goto(url,{waitUntil:'load'})
            sample.renderer=await ready(page,web,mode)
            await capture('login')
            if(!offline) {
                const local=isolated?await attach(page):null
                sample.firstOrder=await firstOrder(page,web,capture)
                const session=local||native
                await native?.snapshot()
                Object.assign(sample,structuredClone(verifySession(session)))
                if(mode==='canvas' && process.argv.includes('--construction')) {
                    await page.waitForTimeout(1200)
                    await viewNextOrder(page)
                    const order=await followHints(page,11)
                    assert.equal(order.step,12)
                    await capture('second')
                    const after=await secondOrder(page)
                    assert.deepEqual(session.receipts.at(-1),{route:'MenuReward',order:2,coins:34})
                    sample.second={guide:session.state.guide,coins:after.coins,coinLabel:after.coinLabel}
                    await capture('task')
                    const guide=await buildFirstTask(page,capture)
                    if(native){
                        await native.snapshot()
                        assert.equal(native.state.coins,8)
                        assert.equal(native.state.experience,15)
                        assert.equal(native.state.line[0].task_id,10002)
                    }
                    const placed=session.receipts.find(v=>v.route==='BuyBuilding')
                    assert.deepEqual(placed,{route:'BuyBuilding',id:64,task:10001,coins:8})
                    sample.construction={guide:guide.id,...placed}
                    sample.extraReceipts=session.receipts.slice(sample.receipts.length)
                }
                sample.prefabs=await checkPrefabs(page,web)
                if(native) Object.assign(sample,{native:server.log,sequences:native.sequences,routes:native.calls})
                assert.deepEqual(session.failures,[])
            }
            assert.deepEqual(sample.errors,[])
            sample.pass=true
            console.log(mode,'通过',sample.prefabs??'登录页')
        } catch(e) {
            await capture('failed').catch(()=>{})
            throw e
        } finally {
            save()
            await page.close()
            await server?.close()
        }
    }
    report.pass=true
    save()
} finally {await browser.close()}
