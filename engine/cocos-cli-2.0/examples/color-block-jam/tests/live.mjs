// 单独显式启动。仅在测试账号获得授权后使用，不属于 CLI 常规回归。
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
import { endpoint, api, waitUI, login, click, board, base } from './session.mjs'

if (!process.argv.includes('--confirm-test-login')) throw new Error('该脚本会产生测试账号记录，需要 --confirm-test-login')
const require = createRequire(import.meta.url)
const { tool, sha } = require('../../../tools/common.cjs')
const { serveBuild } = require('../../../tools/server.cjs')
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root,'dist/web')
const manifest = readFileSync(join(dist,'manifest.json'))
const fresh = process.argv.includes('--new-account')
const account = fresh ? 'hrd'+randomBytes(6).toString('hex') : 'a11a'
mkdirSync(join(root,'.cocos'),{recursive:true})
const dir = fresh ? mkdtempSync(join(root,'.cocos/live-new-')) : join(root,'.cocos/live')
mkdirSync(dir,{recursive:true})
console.log('验收目录',dir)
const report = {pass:false,build:sha(manifest),requests:[],blocked:0,errors:0,drags:0}
const host = await serveBuild(dist,JSON.parse(manifest))
const permitted = new Set(['login','role/vip','stage','role/heartbeat','stage/casual/restore','shop/show',
    'stage/dailyshow','role/report','role/errorlog','role/guild','stage/playtest','stage/casual/playtest',
    'stage/op','stage/casual/op','stage/eliminate'])
const path = new URL(api).pathname
const allowed = url=>url.origin===endpoint && url.pathname.startsWith(path) && !url.search &&
    permitted.has(url.pathname.slice(path.length))
const ok = key=>report.requests.some(q=>q.key===key && q.http===200 && q.code===200)
let browser, page, input, deadline
async function visible(name) {
    return page.evaluate(key=>!!cc.find(key)?.activeInHierarchy,base+name)
}
async function inspect() {
    const active = await page.evaluate(b=>cc.find(b.slice(0,-1)).children
        .filter(n=>n.activeInHierarchy).map(n=>n.name).filter(n=>/^UI\w+$/.test(n)),base)
    console.log('界面',active)
    const state = await board(page)
    if (!state || !active.includes('UIGame')) return
    if(!report.before) {
        report.before = state.boxes.length
        report.doors = state.doors.length
        report.art = state.art
        report.guide = state.guide
        report.hand = await visible('UIGame/new/FX_ui_shouzhi')
    }
    report.after = state.boxes.length
    report.guideVisible = state.guide
    console.log('方块',state.boxes.length,'出口',state.doors.length,'引导',state.guide,'皮肤',state.art)
    if (active.every(n=>['UIGame','UIGameBlockUnlock','UIGameJIZHIUnlock','UIGameUnlock','UIGameBagSelect'].includes(n))) {
        const image = report.after<report.before ? 'after' : report.guide && !state.guide ? 'dismissed' : 'board'
        await page.screenshot({path:join(dir,image+'.png')})
    }
}
async function firstMove() {
    // 首关第一次触摸交给引导层。手势结束后，再将上方的方块拖向同色出口。
    const p = report.progress
    assert.ok(p?.stage===1 && p?.passed===0 && p?.casualStage===1 && p?.casualPassed===0,
        '登录返回的进度不符合新账号，停止操作')
    if (report.level!==1 || !report.guide || !report.hand || report.before!==2) return false
    await attempt('guide')
    if (report.guideVisible) return false
    const {boxes,doors} = await board(page)
    const pair = boxes.flatMap(box=>doors.map(door=>({box,door}))).find(({box,door})=>
        box.color===door.color && Math.abs(box.x-door.x)<60 && door.y<box.y)
    if (!pair) return false
    const {box,door} = pair
    return attempt(['drag',box.x,box.y,box.x,Math.max(1,door.y-60)].join(' '))
}
async function attempt(line) {
    const [action,...args] = line.trim().split(/\s+/)
    if(action==='exit')return true
    const points = args.map(Number)
    const valid = points.every((n,i)=>Number.isFinite(n)&&n>=0&&n<(i%2?667:375))
    if(action==='start' && await visible('UIMain') && !await visible('UIGame') && !await visible('UIGameBagSelect')) {
        await click(page,'UIMain/bottom/startBtn')
        await page.waitForTimeout(1800)
    }
    if(action==='bag' || action==='start') {
        for(const group of ['bg','bg2']) {
            const btn = 'UIGameBagSelect/'+group+'/useBtn'
            if(await visible(btn)) {
                await click(page,btn)
                await page.waitForTimeout(2900)
                break
            }
        }
    }
    if(action==='guide' && await visible('UIGame/new'))await click(page,'UIGame/new')
    if(action==='drag' && report.before && valid && points.length>=4 && points.length%2===0) {
        report.drags++
        await page.mouse.move(points[0],points[1])
        await page.mouse.down()
        await page.waitForTimeout(100)
        for(let i=2;i<points.length;i+=2) {
            await page.mouse.move(points[i],points[i+1],{steps:18})
        }
        await page.waitForTimeout(160)
        await page.mouse.up()
    }
    await page.waitForTimeout(1400)
    await inspect()
    if (report.before>report.after || ok('stage/eliminate')) {
        await page.waitForTimeout(850)
        await inspect()
        const game = ok('stage/playtest') ? 'stage/' : 'stage/casual/'
        report.pass = ok('login') && ok('stage') && ok(game+'playtest') && ok(game+'op') &&
            ok('stage/eliminate') && report.before>report.after && !report.errors
        if (fresh) {
            const p = report.progress
            report.pass = report.pass && report.level===1 && p?.stage===1 && p?.passed===0 &&
                p?.casualStage===1 && p?.casualPassed===0 && report.guide && report.hand && !report.guideVisible
        }
        return true
    }
    return false
}
try {
    browser = await tool('playwright').chromium.launch({args:['--disable-background-networking',
        '--enable-unsafe-swiftshader','--use-angle=swiftshader']})
    page = await browser.newPage({viewport:{width:375,height:667},serviceWorkers:'block'})
    page.setDefaultTimeout(18000)
    let loginSent = false, roundSent = false
    await page.route('**/*',r=>{
        const req = r.request()
        const url = new URL(req.url())
        if (url.origin===new URL(host.url).origin) return r.continue()
        if (allowed(url) && ['POST','OPTIONS'].includes(req.method())) {
            const key = url.pathname.slice(path.length)
            if (req.method()==='POST' && key==='login') {
                const user = req.postDataJSON()?.param
                if(loginSent || user?.name!==account || user?.openid!==account)return r.abort()
                loginSent=true
            }
            if (req.method()==='POST' && key.endsWith('/playtest')) {
                if(roundSent || (fresh && req.postDataJSON()?.param?.id!==1))return r.abort()
                roundSent=true
            }
            return r.continue()
        }
        report.blocked++
        return r.abort()
    })
    page.on('pageerror',e=>{ report.errors++;console.log('页面异常',e.name) })
    page.on('requestfailed',req=>{
        const u = new URL(req.url())
        if(allowed(u))console.log('网络错误',u.pathname.slice(path.length),req.failure()?.errorText?.match(/net::[A-Z_]+/)?.[0])
    })
    page.on('response',async res=>{
        const url = new URL(res.url())
        if (!allowed(url) || res.request().method()!=='POST')return
        const item = {key:url.pathname.slice(path.length),http:res.status()}
        report.requests.push(item)
        try {
            const reply = await res.json()
            if(Number.isInteger(reply.code))item.code=reply.code
            if (fresh && item.key==='login' && reply.data?.role) {
                const role = reply.data.role
                report.progress = {stage:role.stage,passed:role.max_stage,
                    casualStage:role.casual_stage,casualPassed:role.casual_max_stage}
                console.log('初始进度',report.progress)
            }
            if(item.key.endsWith('/playtest') && Number.isInteger(reply.data?.stage)) report.level=reply.data.stage
        } catch {}
        console.log(item.key,item.http,item.code)
    })
    await page.goto(host.url+'?renderer=webgl',{waitUntil:'commit'})
    await waitUI(page,'UILogin/loginBtn')
    const field = 'UILogin/user/New EditBox'
    if (fresh) {
        await click(page,field)
        await page.keyboard.press('Control+a')
        await page.keyboard.type(account)
        await page.keyboard.press('Enter')
    }
    await page.waitForFunction(([key,name])=>cc.find(key).getComponent(cc.EditBox).string===name,
        [base+field,account],{timeout:3500})
    await login(page)
    await page.waitForFunction(b=>['UIMain','UIGame'].some(k=>cc.find(b+k)?.activeInHierarchy),base)
    await page.waitForTimeout(2200)
    let done = false
    if (fresh) {
        assert.ok(await visible('UIGame'), '新账号未直接进入首关')
        await waitUI(page,'UIGame/new/FX_ui_shouzhi')
        await inspect()
        done = await firstMove()
    } else {
        await attempt('start')
    }
    if (!done) {
        input = createInterface({input:process.stdin,terminal:false})
        deadline = setTimeout(()=>input.close(),900000)
        console.log('等待操作。可用指令有 guide、bag、drag x1 y1 x2 y2、check 和 exit。')
        for await (const line of input) {
            if(await attempt(line))break
        }
    }
    console.log(report.pass?'PASS':'未完成',report.level,report.before,report.after)
    if(!report.pass)process.exitCode=1
} finally {
    clearTimeout(deadline)
    input?.close()
    await browser?.close()
    await host.close()
    writeFileSync(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n')
}
