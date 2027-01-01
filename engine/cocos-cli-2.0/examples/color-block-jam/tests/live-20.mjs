// 显式执行的测试服回归。默认命令不创建账号，不发送网络请求。
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { readFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { runRounds } from '../../../tools/rounds.mjs'
import { records, observe } from './rounds.mjs'
import { endpoint, api, waitUI, login, click, base, drag } from './session.mjs'

if (!process.argv.includes('--confirm-new-account-20')) throw Error('需要明确授权在原测试服创建新账号并完成前 20 关')
const require=createRequire(import.meta.url)
const {tool,sha}=require('../../../tools/common.cjs')
const {writeRounds}=require('../../../tools/round-report.cjs')
const {serveBuild}=require('../../../tools/server.cjs')
const root=fileURLToPath(new URL('../',import.meta.url))
const dist=join(root,'dist/web')
const manifest=readFileSync(join(dist,'manifest.json'))
mkdirSync(join(root,'.cocos'),{recursive:true})
const dir=mkdtempSync(join(root,'.cocos/rounds-'))
const limit=20
const report={requested:limit,pass:false,build:sha(manifest),source:'test-server',mode:'webgl',viewport:{width:375,height:667},
    completed:0,rounds:[],requests:{},blocked:0,errors:[],pauses:[]}
const host=await serveBuild(dist,JSON.parse(manifest))
const account='hrd'+randomBytes(6).toString('hex')
const prefix=new URL(api).pathname
const allowed=new Set(['login','role/vip','stage','role/heartbeat','shop/show','stage/dailyshow','role/report',
    'role/errorlog','role/guild','stage/playtest','stage/op','stage/eliminate','stage/result','stage/use','stage/use2'])
let browser,page,failure='',current=0,loginSent=false
const requestStage=new WeakMap()
const record=records(limit)
function save() {
    // 旧版报告中的拖动、请求和道具统计仍保留。仅合并已筛选的游戏字段。
    const rounds=report.rounds.map(r=>({...r,...record(r.stage),tutorials:r.guides.map(g=>g.name)}))
    writeRounds(dir,{...report,rounds})
}
const stop=()=>failure
const canCapture=()=>page.evaluate(b=>!cc.find(b+'UILogin')?.activeInHierarchy,base)
async function filter(r){
    const req=r.request(),url=new URL(req.url())
    if(url.origin===new URL(host.url).origin)return r.continue()
    const key=url.pathname.slice(prefix.length)
    if(url.origin!==endpoint || !url.pathname.startsWith(prefix) || url.search || !allowed.has(key) ||
        !['OPTIONS','POST'].includes(req.method())) {
        report.blocked++
        return r.abort()
    }
    if(req.method()==='OPTIONS')return r.continue()
    const p=req.postDataJSON()?.param
    if(key==='login') {
        if(loginSent || p?.openid!==account || p?.name!==account)return r.abort()
        loginSent=true
    }
    if(key==='stage/playtest'){
        if(!report.fresh || p?.id!==report.completed+1 || p.id>limit || current===p.id){
            failure='开局请求与预期进度不符'
            return r.abort()
        }
        current=p.id
    }
    if(key==='stage/result'){
        if(!current || record(current).submitted)return r.abort()
        record(current).submitted=true
    }
    if(key==='stage/use' && (p?.id!==10001 || current!==8 || p.count!==1))return r.abort()
    if(key==='stage/use2' && (current!==18 || p?.id1!==10005 || p.count1!==1 || p.count2!==0))return r.abort()
    requestStage.set(req,current)
    return r.continue()
}
async function response(res) {
    const url=new URL(res.url()),req=res.request()
    if(url.origin!==endpoint || !requestStage.has(req))return
    const key=url.pathname.slice(prefix.length), stage=requestStage.get(req)
    let reply
    try { reply=await res.json() } catch { reply={} }
    const bucket=report.requests[key]??={count:0,ok:0}
    bucket.count++
    const ok=res.status()===200 && reply.code===200, d=reply.data
    if(ok)bucket.ok++
    else {
        const error={key,stage,http:res.status(),code:Number(reply.code)||0}
        report.errors.push(error)
        console.log('接口异常',error)
        if(['login','stage','stage/playtest','stage/op','stage/result'].includes(key))failure='关键请求未成功 '+key
        return
    }
    if(key==='login') {
        const role=d.role
        report.initial=[role.stage,role.max_stage,role.casual_stage,role.casual_max_stage]
        report.fresh=report.initial.join(',')==='1,0,1,0'
        if(!report.fresh)failure='新账号进度异常'
        console.log('初始进度',report.initial)
    }
    if(!stage)return
    const run=record(stage)
    observe(run,key,d)
    if(key==='stage/result') {
        if(!run.result.ok)failure='未通过第 '+stage+' 关'
        console.log('结算',stage,run.result)
        save()
    }
}
async function run() {
    const {battle}=await import('./rounds.mjs?revision='+Date.now())
    await runRounds({page,report,count:limit,adapter:battle(page,record,stop),save,dir,stop,canCapture})
}
async function inspect() {
    const {panels}=await import('./rounds.mjs')
    const {snapshot}=await import('./slider.mjs')
    const b=await snapshot(page)
    console.log('现场',current,await panels(page),b?.boxes.length,b?.time,b?.locked)
    if(await canCapture())await page.screenshot({path:join(dir,String(current).padStart(2,'0')+'-check.png')})
    save()
}
async function drive(){
    try {await run()} catch(err) {
        report.pauses.push({stage:current,reason:err.code || 'ROUND_FAILED'})
        console.log('停止自动输入',err.message.slice(0,125))
        await inspect()
        if(!process.argv.includes('--interactive')||failure||err.code==='ROUND_TIMEOUT')throw err
        const input=createInterface({input:process.stdin,terminal:false})
        const timer=setTimeout(()=>input.close(),1800000)
        try {
            for await(const line of input) {
                const [op,...args]=line.trim().split(/\s+/)
                if(op==='exit')break
                try {
                    if(op==='resume') {
                        await run()
                        break
                    }
                    if (op==='drag' && args.length===4 && args.every((v,i)=>+v>0 && +v<(i%2?667:375))) {
                        await drag(page,{x:+args[0],y:+args[1]},{x:+args[2],y:+args[3]})
                        record(current).drags++
                    }
                    if(op==='guide' && /^UIGame(?:BagSelect|BlockUnlock|JIZHIUnlock)?\/[a-zA-Z0-9/]+$/.test(args[0]))
                        await click(page,args[0])
                } catch(e){console.log('暂停',e.message.slice(0,160))}
                await page.waitForTimeout(650)
                await inspect()
                if(failure)break
            }
        } finally {clearTimeout(timer);input.close()}
    }
}
try{
    console.log('验收目录',dir)
    browser=await tool('playwright').chromium.launch({args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
    report.chromium=browser.version()
    page=await browser.newPage({viewport:report.viewport,serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    await page.route('**/*',filter)
    page.on('response',res=>response(res).catch(()=>{failure='回执读取失败'}))
    page.on('pageerror',err=>{
        report.errors.push({stage:current,type:err.name})
        console.log('页面异常',current,err.name)
    })
    await page.goto(host.url+'?renderer=webgl',{waitUntil:'commit'})
    await waitUI(page,'UILogin/loginBtn')
    const field='UILogin/user/New EditBox'
    await click(page,field)
    await page.keyboard.press('Control+a')
    await page.keyboard.type(account)
    await page.keyboard.press('Enter')
    await page.waitForFunction(([k,v])=>cc.find(k).getComponent(cc.EditBox).string===v,[base+field,account],{timeout:3500})
    await login(page)
    await waitUI(page,'UIGame')
    await drive()
    console.log('完成',report.completed,'通过',report.pass)
    if(!report.pass)process.exitCode=1
}finally{
    await browser?.close()
    await host.close()
    save()
}
