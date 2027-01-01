// 直接从本地文件打开观察台。所有操作与下载只走演练入口。
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require=createRequire(import.meta.url)
const game=fileURLToPath(new URL('../',import.meta.url))
const cli=process.argv[2]?dirname(resolve(process.argv[2])):resolve(game,'../../engine/cocos-cli-2.0')
const {chromium}=require(require(resolve(cli,'.local/toolchain.json')).playwright)
const dir=resolve(game,'.cocos/study')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
    const ctx=await browser.newContext({viewport:{width:1067,height:850},offline:true})
    ctx.setDefaultTimeout(15000)
    const errors=[]
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(String(e))))
    const page=await ctx.newPage()
    await page.goto(new URL('../tools/observe.html',import.meta.url).href)
    const snap=(p,name)=>p.screenshot({path:resolve(dir,name+'.png'),fullPage:true})
    await snap(page,'console')
    const open=async name=>{
        const [tab]=await Promise.all([page.waitForEvent('popup'),page.getByText(name,{exact:true}).click()])
        return tab
    }
    const download=async (tab,name)=>{
        const [file]=await Promise.all([tab.waitForEvent('download'),tab.getByText(name,{exact:true}).click()])
        assert.match(file.suggestedFilename(),/practice/)
        return JSON.parse(await readFile(await file.path(),'utf8'))
    }
    const reject=async (report,pattern)=>{
        for(let i=0;i<2;i++) {
            await page.locator('input').nth(i).setInputFiles({name:'check.json',mimeType:'application/json',
                buffer:Buffer.from(JSON.stringify(report))})
            const result=page.locator('pre').nth(i)
            await result.getByText(pattern).waitFor()
        }
    }
    const trial=await open('演练记录工具')
    await trial.locator('dialog').waitFor({state:'attached'})
    await trial.keyboard.press('Space')
    await trial.keyboard.press('F8')
    await trial.keyboard.press('F9')
    await trial.keyboard.press('F10')
    const form=trial.locator('dialog[open]')
    await form.locator('textarea').nth(1).fill('演练字段')
    const file=await download(trial,'导出本地 JSON')
    assert.equal(file.phase,'记录工具演练')
    assert.equal(file.prompts,1)
    // 摘要函数可独立检查，不把演练写入任何真人栏位。
    const summary=await page.evaluate(r=>window.summary(r),file)
    assert.match(summary,/首次经营　[0-9.]+ 秒/)
    assert.match(summary,/首次求助　[0-9.]+ 秒/)
    assert.match(summary,/开垦 D4/)
    assert.match(summary,/播下第一粒种子/)
    assert.match(summary,/演练字段/)
    await reject(file,/演练文件/)
    await reject({phase:'无法识别'},/核对 JSON/)
    await trial.close()

    for (const width of [1067,390]) {
        const tab=await open('演练读图')
        await tab.setViewportSize({width,height:844})
        const part=tab.locator('.strip canvas')
        const tap=async (x,y)=>{
            const top=y<176?0:600
            const canvas=part.nth(top?1:0)
            const rect=await canvas.boundingBox()
            await canvas.click({position:{x:(x-331)*rect.width/672,y:(y-top)*rect.height/(top?150:176)}})
        }
        const undo=tab.locator('#undo')
        await part.first().waitFor()
        assert.equal(await undo.isDisabled(),true)
        await tap(442,669)
        await undo.click()
        assert.equal(await tab.locator('.mark').count(),0)
        assert.equal(await undo.isDisabled(),true)
        await tap(638,61);await tap(667,128);await tap(924,670);await tap(621,670)
        await snap(tab,'grass-'+width)
        await tab.locator('#next').click()
        assert.equal(await tab.locator('.mark').count(),0)
        assert.equal(await tab.locator('#result').isVisible(),false)
        await tap(638,61);await tap(621,670);await tap(803,670);await tap(924,670)
        await tab.locator('#next').click()
        await snap(tab,'digits-'+width)
        const fields=tab.locator('.line input')
        await fields.nth(0).fill('386')
        await fields.nth(1).fill('111')
        await tab.locator('#notes').fill('工具演练')
        await tab.getByText('提交并核对').click()
        await snap(tab,'result-'+width)
        const data=await download(tab,'导出本地 JSON')
        assert.equal(data.practice,true)
        assert.equal(data.words,'工具演练')
        assert.deepEqual(data.answers.map(a=>a.extra),[['果露与双收状态','撤销'],[]])
        assert.deepEqual(data.answers.map(a=>a.missed),[['播种'],[]])
        assert.deepEqual(data.digits.map(d=>d.correct),[true,false,false])
        assert.equal(data.digits[2].read,'')
        assert.equal(await tab.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
        await reject(data,/演练文件/)
        await tab.close()
    }
    assert.deepEqual(errors,[])
    console.log('M11 离线记录摘要、演练拒收、灰度两种视口的标点、撤回、误选、漏选与读数导出通过')
} finally {await browser.close()}
