import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {isolated,random} from './skynet.cjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const dir=fileURLToPath(new URL('../.cocos/online/',import.meta.url))
mkdirSync(dir,{recursive:true})
await isolated(async({client,dir:tmp})=>{
    const first=client(),second=client()
    const {id}=await first.register('鹰巢')
    await second.register('绿荫镇')
    const key=random()+random()
    const proc=spawn('python',['-u','ops.py','--db',tmp+'/isolated.sqlite','--port','0','--operator','local-test'],{
        windowsHide:true,cwd:new URL('../server/',import.meta.url),env:{...process.env,LOOTERS_ADMIN_KEY:key},stdio:['ignore','pipe','inherit']})
    let browser
    try{
        const root=await Promise.race([once(proc.stdout,'data').then(([s])=>s.toString().trim()),once(proc,'exit').then(()=>{throw Error('ops stopped')})])
        browser=await chromium.launch({headless:true,timeout:120000,args:['--disable-background-networking','--disable-gpu']})
        const page=await browser.newPage({viewport:{width:1280,height:940},serviceWorkers:'block'})
        await page.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort())
        await page.goto(root)
        await page.fill('#key',key)
        await page.click('#auth button')
        await page.getByText('鹰巢').waitFor()
        assert.equal(await page.inputValue('#key'),'')
        await page.fill('#player',String(id))
        await page.fill('#amount','18')
        await page.fill('#ticket','OPS-021')
        page.once('dialog',dialog=>dialog.accept())
        await page.click('#issue')
        await page.getByText('OPS-021',{exact:true}).waitFor()
        const grant=(await first.send('sync')).grants[0].id
        assert.equal((await second.send('sync')).grants.length,0)
        assert.equal((await first.send('claimGrant',{grant})).player.gems,518)
        await page.click('#backup')
        await page.getByText(/已备份并检查完整性/).waitFor()
        await page.getByText('backup',{exact:true}).waitFor()
        await page.screenshot({path:dir+'ops.jpg',quality:92,fullPage:true})
        await page.click('#exit')
        await page.locator('#auth').waitFor({state:'visible'})
        writeFileSync(dir+'ops-web.json',JSON.stringify({pass:true,players:2,ticket:true,claim:true,backup:true,logout:true},null,2))
        console.log('PASS operations UI, grant, in-game claim, backup, audit, logout')
    }finally{
        if(browser)await browser.close()
        if(proc.exitCode==null){const closed=once(proc,'close');proc.kill();await closed}
    }
})
