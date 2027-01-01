import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {isolated,random} from './skynet.cjs'
import * as web from '../../engine/cocos-cli-2.0/tools/web-test.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const root='Canvas/Village'
const ui=web.createUI(root)
const dir=fileURLToPath(new URL('../.cocos/online/',import.meta.url))
mkdirSync(dir,{recursive:true})
export async function checkOnline(mode='canvas'){
assert(['canvas','webgl'].includes(mode))
const report={pass:false,mode,events:[],errors:[]}
await isolated(async({url,client})=>{
    const browser=await chromium.launch({headless:true,timeout:120000,args:['--disable-background-networking',...(report.mode==='canvas'?['--disable-gpu']:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-compositing'])]})
    const secret=random(),account=random()
    const page=await browser.newPage({viewport:{width:1008,height:612},serviceWorkers:'block'})
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
    page.on('response',r=>{
        if(r.url()===url+'/api/game'){
            const op=r.request().postDataJSON().op
            if(report.events.at(-1)!==op)report.events.push(op)
        }else if(!r.ok())console.log(r.status(),r.url().split('/').pop())
    })
    let disconnect=true
    await page.route('**/*',async route=>{
        const r=route.request()
        if(!r.url().startsWith(url+'/'))return route.abort()
        if(disconnect&&r.url()===url+'/api/game'&&r.postDataJSON().op==='drill'){
            // Drop one real acknowledgement after COMMIT and observe recovery from the server.
            disconnect=false
            const response=await route.fetch({maxRedirects:0})
            assert.equal((await response.json()).player.army[7],5)
            await response.dispose()
            return route.abort('connectionclosed')
        }
        return route.continue()
    })
    const shot=name=>page.screenshot({path:dir+report.mode+'-'+name+'.jpg',quality:90})
    const ready=()=>web.ready(page,report.mode,root+'/Chief',180000)
    const label=id=>page.evaluate(id=>cc.find('Canvas/Village/'+id)?.getComponent(cc.Label)?.string,id)
    const waitLabel=(id,expected)=>page.waitForFunction(([id,expected])=>cc.find('Canvas/Village/'+id)?.getComponent(cc.Label)?.string===expected,[id,expected],{timeout:20000})
    const tap=async(...ids)=>{
        for(const id of ids){
            await ui.click(page,id)
            await page.waitForTimeout(200)
        }
    }
    const login=async register=>{
        const form=page.locator('#village-login')
        await form.waitFor()
        if(register)await form.locator('#register').click()
        await form.locator('[name=account]').fill(account)
        await form.locator('[name=password]').fill(secret)
        if(register)await form.locator('[name=village]').fill('风铃谷')
        await form.locator('[type=submit]').click()
        await form.waitFor({state:'detached',timeout:20000})
        await waitLabel('Chief','风铃谷')
    }
    try{
        await page.goto(url+'/?renderer='+report.mode,{waitUntil:'commit'})
        await ready()
        await shot('login')
        await login(true)
        await tap('B2Collect')
        await waitLabel('gold','1,000')
        await tap('TaskCard',...Array(6).fill('LessonNext'),'ConfirmPlot','Actionhurry','Accelerate','B55')
        await waitLabel('TaskTitle','保卫村庄')
        await tap('TaskCard','LessonNext')
        await ui.wait(page,'Disconnected')
        await ui.wait(page,'Disconnected',false)
        await waitLabel('TaskTitle','反击地精')
        assert.equal(disconnect,false)
        report.recovered=true
        await shot('village')
        await page.reload({waitUntil:'commit'})
        await ready()
        await waitLabel('Chief','风铃谷')
        assert.equal(await label('gold'),'750')
        await tap('Settings','Logout')
        await login(false)
        assert.equal(await label('gold'),'750')
        assert.equal(await page.evaluate(()=>localStorage.getItem('looters.web.v1.village.0')),null)
        console.log('Browser login, session restore and logout OK')
        await tap('Attack','Campaign','StartBattle')
        const a=await ui.point(page,'B2'),b=await ui.point(page,'ArmyStrip')
        await page.mouse.move(a.x,a.y+(b.y-a.y)*.39)
        await page.mouse.down()
        try{await waitLabel('Stock7','×0')}finally{await page.mouse.up()}
        await tap('Speed','Speed')
        await ui.wait(page,'Return')
        await shot('victory')
        assert.equal(await label('Reward1'),'250')
        await tap('Return','Mail','Replay0','Speed','Speed')
        await ui.wait(page,'Replay0')
        await tap('Close')
        const peer=client()
        await peer.register('星桥镇')
        await peer.send('createClan',{name:'星桥部落'})
        await tap('Community')
        await ui.wait(page,'Row0Btn0')
        await tap('Row0Btn0')
        await ui.wait(page,'RequestTroops')
        await shot('clan')
        await tap('Tab3')
        page.once('dialog',d=>d.accept('欢迎加入'))
        await tap('SendMessage')
        await waitLabel('SocialMsg0','欢迎加入')
        assert.equal((await peer.send('sync')).social.chat[0].content,'欢迎加入')
        await tap('Close','Settings','Logout')
        await page.locator('#village-login').waitFor()
        await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()})
        await page.reload({waitUntil:'commit'})
        await ready()
        await login(false)
        await tap('Mail')
        await ui.wait(page,'Replay0')
        assert.ok((await label('EnemyName0')).includes('100%'))
        assert.deepEqual(report.errors,[])
        assert.ok(['register','sync','logout','login','start','orders','finish','join','chat'].every(k=>report.events.includes(k)))
        report.pass=true
        console.log('Browser campaign, replay, chat, clear storage and relogin OK')
    }catch(e){
        if(!await page.locator('#village-login').count())await shot('failure').catch(()=>{})
        console.error(report.events)
        console.error(await page.evaluate(()=>({status:document.querySelector('#status')?.textContent,error:document.querySelector('output')?.textContent,hint:window.cc?.find('Canvas/Village/Hint')?.getComponent(cc.Label)?.string})).catch(()=>null))
        throw e
    }finally{
        writeFileSync(dir+report.mode+'.json',JSON.stringify(report,null,2))
        await browser.close()
    }
})
return report
}
if(process.argv[1]===fileURLToPath(import.meta.url))await checkOnline(process.argv[2])
