import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {isolated,random} from './skynet.cjs'
import * as web from '../../engine/cocos-cli-2.0/tools/web-test.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const root='Canvas/Village',ui=web.createUI(root)
const dir=fileURLToPath(new URL('../.cocos/online/',import.meta.url))
mkdirSync(dir,{recursive:true})
const touch=process.argv[2]==='touch'
const prefix=touch?'touch-':''
const report={pass:false,browserContexts:2,errors:[],touch,viewports:[]}
await isolated(async({url})=>{
    const browser=await chromium.launch({headless:true,timeout:120000,args:['--disable-background-networking','--disable-gpu']})
    let page
    const front=async p=>{page=p;await p.bringToFront()}
    const tap=async(...ids)=>{
        for(const id of ids){
            if(touch){
                const p=await ui.point(page,id)
                await page.touchscreen.tap(p.x,p.y)
            }else await ui.click(page,id)
            await page.waitForTimeout(230)
        }
    }
    const check=async(id,label)=>page.waitForFunction(([id,label])=>{
        const node=cc.find('Canvas/Village/'+id)
        return node?.activeInHierarchy&&node.getComponent(cc.Label)?.string===label
    },[id,label],{timeout:20000})
    const shot=name=>page.screenshot({path:dir+prefix+name+'.jpg',quality:90})
    async function village(name){
        const viewport=touch?(report.viewports.length?{width:1024,height:768}:{width:844,height:390}):{width:1008,height:612}
        report.viewports.push(viewport)
        await front(await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,serviceWorkers:'block'}))
        page.setDefaultTimeout(24000)
        page.on('pageerror',e=>report.errors.push(e.message))
        await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
        await page.goto(url+'/?renderer=canvas',{waitUntil:'commit'})
        await web.ready(page,'canvas',root+'/Chief',120000)
        if(touch)await page.locator('#register').tap()
        else await page.locator('#register').click()
        await page.locator('[name=account]').fill(random())
        await page.locator('[name=password]').fill(random())
        await page.locator('[name=village]').fill(name)
        if(touch)await page.locator('#village-login [type=submit]').tap()
        else await page.locator('#village-login [type=submit]').click()
        await check('Chief',name)
        if(touch)await shot('village-'+report.viewports.length)
        await tap('Shop','Category4','Buy2','ConfirmPlot','Actionhurry','Accelerate','Actiontrain',...Array(16).fill('Type1'),'TrainAll')
        await ui.wait(page,'TrainAll',false)
        await tap('Close','B55')
        return page
    }
    async function attack(name){
        await check('Opponent',name)
        await ui.wait(page,'Stock1')
        const worker=await ui.point(page,'B4')
        if(touch){
            const scale=await page.evaluate(()=>innerHeight/cc.winSize.height*640/612)
            for(let i=0;i<16;i++)await page.touchscreen.tap(worker.x-165*scale,worker.y+199*scale)
            await check('Stock1','×0')
        }else{
            await page.mouse.move(worker.x-165,worker.y+199)
            await page.mouse.down()
            try{await check('Stock1','×0')}finally{await page.mouse.up()}
        }
        await tap('Speed','Speed')
        await ui.wait(page,'Return')
        await check('Reward2','16')
        await tap('Return')
    }
    try{
        const a=await village('北风堡'),b=await village('南山')
        await front(a)
        await tap('Attack','Find')
        await check('SearchFee','10')
        await shot('scout')
        await tap('NextOpponent')
        await check('Hint','暂时没有合适的对手')
        report.noOpponentRollback=true
        await attack('南山')
        report.attack=16
        await front(b)
        await tap('Mail','LogSwitch')
        await ui.wait(page,'Revenge0')
        await shot('defense')
        await check('LogFood0','-150')
        await check('LogUnit0_1Count','×16')
        report.defense=await page.evaluate(()=>cc.find('Canvas/Village/LogGold0').getComponent(cc.Label).string)
        assert.match(report.defense,/^-(999|1,000)$/)
        await tap('Revenge0')
        await attack('北风堡')
        report.revenge=16
        await front(a)
        await tap('Mail','LogSwitch')
        await ui.wait(page,'Revenge0')
        await check('EnemyName0','南山   100%')
        await tap('Close','Ranking')
        await ui.wait(page,'SocialName0')
        await shot('ranking')
        await tap('Close','Shop','Category1','food0Buy','Close','B55','Actiontrain','Type1','Type1','Type1','TrainAll')
        await ui.wait(page,'TrainAll',false)
        await tap('Close','B55','Attack')
        await check('ReadyCount','3 / 20')
        report.trained=3
        assert.deepEqual(report.errors,[])
        report.pass=true
        console.log('OK: two independent browser contexts, PvP, defensive report, revenge and barracks')
    }catch(e){
        if(!await page.locator('#village-login').count())await shot('pvp-failure').catch(()=>{})
        console.log(await page.evaluate(()=>cc.find('Canvas/Village').children.filter(n=>n.activeInHierarchy&&n.getComponent(cc.Label)).map(n=>[n.name,n.getComponent(cc.Label).string]).slice(-12)))
        throw e
    }finally{
        writeFileSync(dir+prefix+'pvp.json',JSON.stringify(report,null,2))
        await browser.close()
    }
})
