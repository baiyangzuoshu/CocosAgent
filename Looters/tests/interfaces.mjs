// Capture the CCB-based panels that aren't visible in the default CLI scene capture.
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {isolated} from './skynet.cjs'
import * as web from '../../engine/cocos-cli-2.0/tools/web-test.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const root='Canvas/Village',ui=web.createUI(root)
const dir=fileURLToPath(new URL('../.cocos/panels/',import.meta.url))
mkdirSync(dir,{recursive:true})
await isolated(async({url})=>{
    const browser=await chromium.launch({headless:true,timeout:120000,args:['--disable-background-networking','--disable-gpu']})
    const page=await browser.newPage({viewport:{width:1080,height:720},serviceWorkers:'block'})
    const report={pass:false,panels:[],errors:[]}
    const tap=async(...ids)=>{for(const id of ids){await ui.click(page,id);await page.waitForTimeout(210)}}
    const shot=async (name,id)=>{
        await ui.wait(page,id)
        await page.screenshot({path:dir+name+'.jpg',quality:92})
        report.panels.push(name)
    }
    try{
        page.setDefaultTimeout(20000)
        page.on('pageerror',e=>report.errors.push(e.message))
        await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
        await page.goto(url+'/?renderer=canvas',{waitUntil:'commit'})
        await web.ready(page,'canvas',root+'/Chief',120000)
        await page.locator('#local').click()
        await ui.wait(page,'TaskCard')
        await tap('Shop')
        await shot('Shop','Category4')
        await tap('Close','Settings')
        await shot('Settings','GuideButton')
        await tap('Close','Attack')
        await shot('PvpAndPve','Find')
        await tap('Close','B3','Actionarmy','Type7')
        await shot('Info','UnitArt')
        await tap('Close')
        await ui.wait(page,'CampHelp')
        assert.deepEqual(report.errors,[])
        report.pass=true
        console.log(report)
    }catch(e){
        await page.screenshot({path:dir+'failed.jpg'}).catch(()=>{})
        throw e
    }finally{
        writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
        await browser.close()
    }
})
