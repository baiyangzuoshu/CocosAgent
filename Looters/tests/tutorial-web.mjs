import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {isolated,random} from './skynet.cjs'
import * as web from '../../engine/cocos-cli-2.0/tools/web-test.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const data=require('../public/game.json')
const root='Canvas/Village', ui=web.createUI(root)
const dir=fileURLToPath(new URL('../.cocos/tutorial/',import.meta.url))
mkdirSync(dir,{recursive:true})
const report={pass:false,steps:[],lines:0,errors:[]}
await isolated(async({url})=>{
    const browser=await chromium.launch({headless:true,timeout:120000,args:['--disable-background-networking','--disable-gpu']})
    const page=await browser.newPage({viewport:{width:1080,height:720},serviceWorkers:'block'})
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>report.errors.push(e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort())
    let player,last
    page.on('response',async r=>{
        if(r.url()!==url+'/api/game')return
        try{
            const result=await r.json()
            if(result.player)player=result.player
            if(result.error)report.errors.push(result.error)
        }catch{}
    })
    const tap=async(...ids)=>{
        for(const id of ids){
            last=id
            await ui.click(page,id)
            await page.waitForTimeout(200)
        }
    }
    const shot=name=>page.screenshot({path:dir+name+'.jpg',quality:92})
    const lesson=async(step,lines)=>{
        if(step!==2)await tap('TaskCard')
        await ui.wait(page,'LessonNext')
        assert.equal(player.tutorial,step)
        report.steps.push(step)
        console.log('Step',step+1, data.missions[step].name)
        if([0,2,5,8,12].includes(step))await shot('mission-'+(step+1))
        for(let i=0;i<lines;i++){
            await tap('LessonNext')
            report.lines++
        }
    }
    const dismiss=async()=>{
        for(let i=0;i<2;i++){
            if(await page.evaluate(()=>!!cc.find('Canvas/Village/TaskCard')?.activeInHierarchy))break
            await page.mouse.click(885,274)
            await page.waitForTimeout(300)
        }
        await ui.wait(page,'TaskCard')
    }
    async function build(step,lines){
        await lesson(step,lines)
        await tap('ConfirmPlot')
        if(player.buildings.at(-1).job)await tap('Actionhurry','Accelerate')
        assert.equal(player.tutorial,step+1)
        await dismiss()
    }
    async function attack(level,unit){
        await tap('StartBattle')
        await ui.wait(page,'Stock'+unit)
        // Approach the cannon from the west and the watchtower from the south, using the visible battlefield projection.
        const objects=data.levels[level].layout.filter(([t])=>t<600&&t!==400&&(t<501||t>503))
        const x=[],y=[]
        for(const [t,l,i,j] of objects){
            x.push((i-j)*32); y.push((i+j+data.defs[t*100+l].n-44)*16+74)
        }
        const left=Math.min(...x),right=Math.max(...x),top=Math.min(...y),bottom=Math.max(...y)
        const [w,h]=await page.evaluate(()=>[cc.winSize.width,cc.winSize.height])
        const z=Math.min(1.1,(w-132)/(right-left+290),(h-132)/(bottom-top+280))
        const [a,b]=level===0?[16.5,19.5]:[22.5,25.25]
        await page.mouse.move(540+((a-b)*32-(left+right)/2)*z*1080/w,360+((a+b-44)*16+74-(top+bottom)/2-12)*z*720/h)
        await page.mouse.down()
        try{
            await page.waitForFunction(t=>cc.find('Canvas/Village/Stock'+t)?.getComponent(cc.Label)?.string==='×0',unit)
        }finally{await page.mouse.up()}
        await shot('attack-'+level)
        await tap('Speed','Speed')
        await ui.wait(page,'Return')
        await shot('result-'+level)
        assert.equal(player.stars[level],3)
        await tap('Return')
    }
    try{
        await page.goto(url+'/?renderer=canvas',{waitUntil:'commit'})
        await web.ready(page,'canvas',root+'/Chief',120000)
        await page.locator('#register').click()
        await page.locator('[name=account]').fill(random())
        await page.locator('[name=password]').fill(random())
        await page.locator('[name=village]').fill('林间营地')
        await page.locator('#village-login [type=submit]').click()
        await ui.wait(page,'TaskCard')
        await tap('B2Collect')
        await build(0,6)
        await lesson(1,1)
        await lesson(2,3)
        assert.equal(player.army[7],5)
        await attack(0,7)
        for(const [step,lines] of [[3,2],[4,2],[5,2],[6,3],[7,1]])await build(step,lines)
        await lesson(8,2)
        await tap(...Array(15).fill('Type1'),'TrainAll')
        await ui.wait(page,'TrainAll',false)
        await tap('Close')
        await dismiss()
        await lesson(9,1)
        await attack(1,1)
        await lesson(10,1)
        await shot('rename')
        page.once('dialog',d=>d.accept('青山村'))
        await tap('Rename')
        assert.equal(player.name,'青山村')
        await lesson(11,1)
        await shot('upgrade')
        await tap('ConfirmUpgrade','Actionhurry','Accelerate')
        await dismiss()
        await lesson(12,3)
        await ui.wait(page,'Goal0')
        assert.equal(player.tutorial,13)
        await shot('achievements')
        await tap('Close','B1','Actioninfo')
        await shot('info')
        assert.equal(player.buildings[0].l,2)
        assert.equal(report.lines,28)
        assert.deepEqual(report.errors,[])
        report.stars=player.stars
        report.steps.push(13)
        report.pass=true
        console.log('PASS browser tutorial',report)
    }catch(e){
        console.log('Last button',last,'step',player?.tutorial,report.errors)
        console.log(await page.evaluate(()=>cc.find('Canvas/Village').children.filter(n=>n.activeInHierarchy&&n.getComponent(cc.Label)).map(n=>[n.name,n.getComponent(cc.Label).string]).slice(-13)))
        await shot('failure').catch(()=>{})
        throw e
    }finally{
        writeFileSync(dir+'report.json',JSON.stringify(report,null,2))
        await browser.close()
    }
})
