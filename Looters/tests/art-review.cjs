// Open the offline inspection page from disk, without any game or network service.
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
async function main(){
    const root=path.resolve(__dirname,'..')
    const browser=await chromium.launch({headless:true,args:['--disable-background-networking','--disable-gpu']})
    try{
        const page=await browser.newPage({viewport:{width:1300,height:900},reducedMotion:'reduce'})
        const errors=[]
        page.on('pageerror',err=>errors.push(err.message))
        page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
        await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort())
        await page.goto(pathToFileURL(path.join(root,'verification/art.html')).href)
        await page.waitForSelector('#units small')
        for(const [id,n] of Object.entries({units:4,buildings:9,obstacles:21,extra:4,adaptations:8}))
            assert.equal(await page.locator('#'+id+' canvas').count(),n)
        assert.equal(await page.textContent('#toggle'),'播放')
        await page.screenshot({path:path.join(root,'.cocos/art-review.jpg'),quality:92})
        await page.click('[data-action=stand]')
        assert.match(await page.locator('#units small').first().textContent(),/1 \/ 1 帧/)
        await page.click('[data-action=run]')
        for(const dir of ['lefttop','leftbottom','left']){
            await page.selectOption('#facing',dir)
            for(const rank of await page.locator('#units select').all()){
                for(let i=0;i<await rank.locator('option').count();i++)await rank.selectOption({index:i})
            }
            await page.click('#step')
            for(const name of await page.locator('#units small').allTextContents())assert.match(name,/2 \/ /)
        }
        await page.click('[data-action=attack1]')
        await page.click('#toggle')
        await page.waitForFunction(()=>document.querySelector('#clock').textContent.startsWith('播放中')&&!document.querySelector('#clock').textContent.endsWith('0.00 秒'))
        await page.click('#toggle')
        assert.deepEqual(errors,[])
        await page.setViewportSize({width:390,height:844})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await page.screenshot({path:path.join(root,'.cocos/art-mobile.jpg'),quality:90})
        console.log('PASS: 46 canvases, 4 unit types, 13 ranks, directions, playback, frame step and narrow viewport')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
