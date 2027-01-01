// Alternate development check for machines that need longer to open two independent pages.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const {prepare}=require('../../engine/cocos-cli-2.0/tools/build.cjs')
const {serve}=require('../../engine/cocos-cli-2.0/tools/server.cjs')
const {decode}=require('../../engine/cocos-cli-2.0/tools/png.cjs')
const {chromium}=require(require('../../engine/cocos-cli-2.0/.local/toolchain.json').playwright)
const scenario=require('./play.json')
const viewport=require('../cocos.json').viewport
const dir=path.join(root,'.cocos/development')
const report={pass:false,viewport,steps:[],errors:[]}
const read=page=>page.evaluate(()=>window.__COCOS_BRIDGE__.snapshot())
function check(s,values){
    for(const [k,v] of Object.entries(values))assert.equal(k.split('.').reduce((prev,q)=>prev[q],s),v,k)
}
async function run(){
    const built=await prepare(root,{},true)
    const host=await serve(0,name=>built.files.get(name))
    let browser
    fs.mkdirSync(dir,{recursive:true})
    try{
        browser=await chromium.launch({headless:true,timeout:180000,args:['--disable-background-networking','--disable-gpu']})
        const open=async()=>{
            const p=await browser.newPage({viewport,serviceWorkers:'block'})
            p.setDefaultTimeout(240000)
            p.on('pageerror',e=>report.errors.push(e.message))
            p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,160))})
            await p.route('**/*',route=>route.request().url().startsWith(host.url)?route.continue():route.abort())
            await p.goto(host.url+'?renderer=canvas',{waitUntil:'commit'})
            await p.waitForFunction(()=>window.__COCOS_BRIDGE__&&document.querySelector('#status').hidden&&cc.find('Canvas/Village/Chief')?.activeInHierarchy)
            check(await read(p),scenario.initial)
            return p
        }
        const page=await open(),control=await open()
        const baseline=await read(control)
        for(const step of scenario.steps){
            const before=await read(page)
            const target=before.nodes.find(n=>n.id===step.click.id&&n.type==='Button')
            assert(target.interactable&&target.active)
            const pixels=step.pixels?decode(await page.screenshot()):null
            await page.mouse.click(target.screen.x,target.screen.y)
            await page.waitForFunction(seq=>window.__COCOS_BRIDGE__.snapshot().events.length>seq,before.events.length)
            const after=await read(page)
            assert.equal(after.events.length,before.events.length+1)
            assert.equal(after.events.at(-1).uid,target.uid)
            check(after,step.expect)
            if(pixels){
                const b=decode(await page.screenshot({path:path.join(dir,'shop.png')}))
                const [x,y,w,h]=step.pixels.rect
                let n=0
                for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
                    const off=4*(j*b.w+i)
                    if([0,1,2].some(c=>Math.abs(pixels.rgba[off+c]-b.rgba[off+c])>50))n++
                }
                assert(n>=step.pixels.min)
                report.changed=n
            }
            report.steps.push(target.id)
        }
        const idle=await read(control)
        assert.deepEqual(idle.state,baseline.state)
        assert.equal(idle.events.length,0)
        const pos=idle.nodes.find(n=>n.id===scenario.steps[0].click.id).screen
        await control.evaluate(({x,y})=>{
            const div=document.createElement('div')
            div.id='cover'
            div.style.cssText='position:fixed;z-index:10000;background:#543;width:110px;height:80px;top:'+(y-40)+'px;left:'+(x-55)+'px'
            document.body.append(div)
            if(document.elementFromPoint(x,y)!==div)throw Error('overlay')
        },pos)
        await control.mouse.click(pos.x,pos.y)
        await control.screenshot({path:path.join(dir,'blocked.png')})
        const blocked=await read(control)
        assert.deepEqual(blocked.state,baseline.state)
        assert.equal(blocked.events.length,0)
        assert.deepEqual(report.errors,[])
        report.blocked=true;report.pass=true
    }catch(e){report.error=e.message;process.exitCode=1}
    finally{
        fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2))
        console.log(report)
        await browser?.close()
        await host.close()
    }
}
run().catch(e=>{console.error(e);process.exitCode=1})
