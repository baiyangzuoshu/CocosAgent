// Open the release exactly as a player would. Exercise slots never use a
// campaign save, a test-only game bridge, or direct scene mutations.
import {createRequire} from 'node:module'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {writeFileSync,mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as web from '../../../tools/web-test.mjs'
import {root,field,modal,controls,save} from './player.mjs'

const require=createRequire(import.meta.url)
const {chromium}=require(require('../../../.local/toolchain.json').playwright)
const project=fileURLToPath(new URL('../',import.meta.url))
const stages=require('../inventory.json').stages
const output=mkdtempSync(join(project,'.cocos/practice-'))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking']})
const report={pass:false,executable:'dist/web/standalone.html',version:browser.version(),stages:[],errors:[]}
const record=()=>writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2))
console.log(output)
try {
    const page=await browser.newPage({viewport:{width:960,height:640},offline:true})
    page.on('pageerror',error=>report.errors.push(error.message))
    await page.goto(pathToFileURL(join(project,report.executable)).href,{timeout:90000})
    report.renderer=await web.ready(page,'offline',root+'/Welcome/Start',90000)
    const {click,stage,popup,wait,visible}=controls(page,web)
    for (const {id,name,map,width,height} of stages) {
        await stage('Practice')
        for(let i=0;i<Math.floor(id/15);i++) await popup('Next')
        await popup('Battle'+id)
        await stage('Formation')
        await popup('March')
        for (let i=0;i<60;i++) {
            if (await visible(field+'Auto')) break
            if (await visible(field+'Choice/Choice1')) await stage('Choice/Choice1')
            else if (await visible(field+'Skip')) await stage('Skip')
            else if (await visible('Overlay/Modal/WinConditionBg')) await click('Overlay/Modal/WinConditionBg')
            else await page.waitForTimeout(100)
        }
        await wait(field+'World/Terrain/Art')
        await page.waitForFunction(()=>{
            const units=cc.find('Canvas/Theatre/Stage/Content/World')?.children.filter(u=>/^Unit\d+$/.test(u.name))
            return units?.length && units.every(u=>u.getChildByName('Body')?.getChildByName('Art'))
        },null,{timeout:20000})
        const state=await page.evaluate(()=>{
            const view=cc.find('Canvas/Theatre/Stage/Content')
            const world=view.getChildByName('World')
            return {
                name:view.getChildByName('Battle').getComponent(cc.Label).string,
                width:world.width/64,height:world.height/64,
                units:world.children.filter(u=>/^Unit\d+$/.test(u.name)).length
            }
        })
        assert.equal(state.name,name)
        assert.equal(state.width,width)
        assert.equal(state.height,height)
        assert.equal(await save(page),undefined)
        assert.deepEqual(report.errors,[])
        if ([0,1,9,18,27,28,32,45,46,52,57].includes(id)) {
            await stage('Zoom')
            await page.waitForTimeout(260)
            await page.screenshot({path:join(output,'map-'+map+'.png')})
        }
        if (id===27 || id===47) {
            // The two campaign runs use the other Chibi file. Also verify
            // a losing first choice at Maicheng and retry from deployment.
            await stage('Speed')
            await stage('Speed')
            await stage('Auto')
            const outcome=id===27?'Victory':'Defeat'
            for (let i=0;i<10;i++) {
                await page.waitForFunction(()=>{
                    const content=cc.find('Canvas/Theatre/Stage/Content')
                    return ['Victory','Defeat','Choice','Skip'].some(n=>content?.getChildByName(n)?.activeInHierarchy)
                        || !!cc.find('Canvas/Theatre/Overlay/Modal/WinConditionBg')?.activeInHierarchy
                },null,{timeout:60000})
                if (await visible(field+'Choice/Choice1')) await stage('Choice/Choice1')
                else if (await visible('Overlay/Modal/WinConditionBg')) await click('Overlay/Modal/WinConditionBg')
                else if (await visible(field+'Skip')) await stage('Skip')
                else break
            }
            assert.ok(await visible(field+outcome))
            state.result=await page.evaluate(n=>cc.find('Canvas/Theatre/Stage/Content/'+n).getComponent(cc.Label).string,outcome)
            assert.ok(state.result.includes(name))
            await page.waitForTimeout(450)
            await page.screenshot({path:join(output,'stage-'+id+'-'+outcome+'.png')})
            if(id===47) {
                await stage('Next')
                await page.waitForFunction(()=>{
                    const content=cc.find('Canvas/Theatre/Stage/Content')
                    return ['Auto','Choice','Skip'].some(n=>content?.getChildByName(n)?.activeInHierarchy)
                })
                state.restarted=true
            }
        }
        if (id===27) await stage('Title')
        else {
            for (let i=0;i<60;i++) {
                if (await visible(modal+'Title')) break
                if (await visible(field+'Menu')) await stage('Menu')
                await page.waitForTimeout(45)
            }
            await popup('Title')
        }
        await wait('Welcome/Start')
        assert.equal(await save(page),undefined)
        report.stages.push({id,map,...state})
        record()
        if ((id+1)%10===0) console.log('verified',id+1)
    }
    assert.equal(report.stages.length,58)
    assert.deepEqual(report.errors,[])
    report.pass=true
    console.log('verified',report.stages.length)
} catch(error) {
    report.failure=String(error)
    const page=browser.contexts()[0]?.pages()[0]
    await page?.screenshot({path:join(output,'failure.png')}).catch(()=>{})
    throw error
} finally {
    record()
    await browser.close()
}
