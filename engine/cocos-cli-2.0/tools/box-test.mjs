import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {home,tool,sha} from './common.cjs'
import {openBox} from './box-host.cjs'
import * as web from './web-test.mjs'

function read() {
    const n=cc.director.getScene(), canvas=cc.game.canvas
    const count=node=>1+node.children.reduce((a,b)=>a+count(b),0)
    const listeners=x=>Object.values(x._callbackTable).reduce((a,b)=>a+b.callbackInfos.filter(Boolean).length,0)
    return {scene:n.name,nodes:count(n),assets:cc.assetManager.assets.count,bundles:cc.assetManager.bundles.count,
        persistent:Object.keys(cc.game._persistRootNodes).length,gameListeners:listeners(cc.game),
        directorListeners:listeners(cc.director),classes:Object.keys(cc.js._registeredClassNames).length,
        scheduler:cc.director.getScheduler()._arrayForTimers.length,fonts:document.fonts.size,
        audio:Object.keys(cc.audioEngine._id2audio).length,canvases:document.querySelectorAll('canvas').length,
        width:canvas.clientWidth,height:canvas.clientHeight,...canvas.dataset}
}
const wait=async(page,state)=>page.waitForFunction(state=>{
    const msg=document.querySelector('#info')
    if(document.querySelector('#retry')||document.body.dataset.state==='quarantined'||document.querySelector('#status[data-error]'))
        throw new Error(msg?.textContent||document.querySelector('#status')?.textContent)
    return document.body.dataset.state===state
},state,{timeout:180000})
export async function checkLobbyViewport(page){
    const result=await page.evaluate(()=>{
        const view=cc.view,cv=cc.game.canvas,viewport=view.getViewportRect()
        const design=view.getDesignResolutionSize(), canvas=cc.Canvas.instance.designResolution
        const lobby=cc.find('Canvas/Lobby'),art=cc.find('Canvas/Lobby/Illustration')
        const rect=cv.getBoundingClientRect()
        const near=(a,b)=>Math.abs(a-b)<1
        const misaligned=[]
        // Cocos 按钮与 DOM 键盘焦点框使用不同坐标系，检查实际投影的四边。
        for(const el of document.querySelectorAll('[data-hit]')){
            const node=cc.find('Canvas/Lobby/Cards/'+el.dataset.hit)
            if(!node){misaligned.push(el.dataset.hit);continue}
            const corner=sign=>{
                const p=node.convertToWorldSpaceAR(cc.v2(sign*node.width/2,sign*node.height/2))
                const t=cc.Camera.main?cc.Camera.main.getWorldToScreenPoint(p):p
                return {x:rect.left+t.x*view.getScaleX()*rect.width/cv.width,
                    y:rect.bottom-t.y*view.getScaleY()*rect.height/cv.height}
            }
            const b=el.getBoundingClientRect(),lo=corner(-1),hi=corner(1)
            if(!near(lo.x,b.left)||!near(lo.y,b.bottom)||!near(hi.x,b.right)||!near(hi.y,b.top))misaligned.push(el.dataset.hit)
        }
        return {
            size:[innerWidth,innerHeight],design:[design.width,design.height],canvas:[canvas.width,canvas.height],
            full:rect.left===0&&rect.top===0&&rect.width===innerWidth&&rect.height===innerHeight&&
                !viewport.x&&!viewport.y&&near(viewport.width,cv.width)&&near(viewport.height,cv.height)&&
                Math.abs(view.getScaleX()-view.getScaleY())<1e-5&&
                near(art.width*lobby.scaleX,cc.winSize.width)&&near(art.height*lobby.scaleY,cc.winSize.height),
            misaligned
        }
    })
    const [width,height]=result.size, design=width>height?[1334,640]:[640,1334]
    assert.deepEqual(result.design,design,'大厅设计分辨率')
    assert.deepEqual(result.canvas,design,'大厅 Canvas 方向')
    assert.ok(result.full,'大厅未等比铺满设备 '+result.size.join('×'))
    assert.deepEqual(result.misaligned,[],'大厅按钮与可见卡片错位')
}
export async function checkViewport(page){
    const {full,viewport,ratio,safe}=await page.evaluate(()=>{
        const cv=cc.game.canvas, v=cc.view.getViewportRect()
        const rect=id=>document.getElementById(id).getBoundingClientRect()
        const bar=rect('bar'), content=rect('safe')
        return {
            full:['stage','game'].every(id=>{
                const r=rect(id)
                return !r.left&&!r.top&&r.width===innerWidth&&r.height===innerHeight
            }),
            viewport:!v.x&&!v.y&&Math.abs(v.width-cv.width)<1&&Math.abs(v.height-cv.height)<1,
            ratio:Math.abs(cc.view.getScaleX()-cc.view.getScaleY())<0.00001,
            safe:bar.height>0&&bar.top>=0&&bar.left>=0&&bar.right<=innerWidth&&bar.bottom<=innerHeight&&
                 (bar.bottom<=content.top||bar.left>=content.right)&&content.width>0&&content.height>0
        }
    })
    assert.ok(full,'游戏未铺满设备可视区')
    assert.ok(viewport,'Cocos 视口存在黑边或裁剪')
    assert.ok(ratio,'游戏发生非等比拉伸')
    assert.ok(safe,'平台胶囊越过安全区')
}
export async function checkBox(build,{id,cycles=1,adapters={},signal,log=()=>{},faults=false,mobile=false}={}) {
    assert.ok(Number.isInteger(cycles)&&cycles>0&&cycles<=999,'验收轮数无效')
    const dir=fs.mkdtempSync(path.join(home,'.local','box-proof-'))
    const report={pass:false,source:'loopback',engine:build.index.engine,build:build.sha256,cycles,mobile,runs:[],errors:[],images:[]}
    const selected=build.index.games.filter(g=>!id||g.id===id)
    assert.ok(selected.length,'找不到要验收的游戏')
    report.renderer='WebGL / Chromium SwiftShader'
    report.scope=selected.map(g=>({id:g.id,version:g.version,sha256:g.sha256,play:!!adapters[g.id]}))
    const requests=new Map(), loading=new Set()
    let broken=false
    const server=await openBox(build,0,k=>{
        requests.set(k,(requests.get(k)||0)+1)
        if(k.startsWith('games/'))loading.add(k)
        if(broken && k.endsWith('/manifest.json')){broken=false;return false}
    })
    let browser,page,step='boot'
    const stop=()=>browser?.close().catch(()=>{})
    signal?.addEventListener('abort',stop,{once:true})
    const shot=async name=>{
        const file=name+'.png'
        await page.screenshot({path:path.join(dir,file)})
        report.images.push(file)
    }
    const file=path.join(dir,'report.json')
    const elapsed=Date.now()
    try {
        signal?.throwIfAborted()
        browser=await tool('playwright').chromium.launch({headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=127.0.0.1','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
        report.browser=browser.version()
        const phone=mobile?{isMobile:true,hasTouch:true,userAgent:tool('playwright').devices['Pixel 5'].userAgent}:{}
        const context=await browser.newContext({...phone,viewport:{width:1067,height:660},serviceWorkers:'block'})
        // CSP restricts the page to the immutable loopback origin. Disable external DNS and
        // route non-loopback traffic to a closed proxy without intercepting thousands of local images.
        context.on('request',req=>{
            if(/^https?:/.test(req.url()) && !req.url().startsWith(server.url))
                report.errors.push({step,kind:'external'})
        })
        page=await context.newPage()
        page.setDefaultTimeout(120000)
        const cdp=await context.newCDPSession(page)
        await cdp.send('Performance.enable')
        let navigations=0
        page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++})
        page.on('pageerror',e=>{report.errors.push({step,kind:e.name});console.error(step,e.stack?.slice(0,370))})
        page.on('console',m=>{
            if(m.type()!=='error'||step==='fault'&&m.text().includes('404'))return
            report.errors.push({step,kind:'console'})
            console.error(step,m.text().slice(0,160))
        })
        page.on('requestfailed',r=>{if(!r.failure()?.errorText?.includes('ABORTED'))report.errors.push({step,kind:'request'})})
        await page.goto(server.url+'?renderer=webgl')
        await wait(page,'lobby')
        const objects=await page.evaluateHandle(()=>({game:cc.game,canvas:cc.game.canvas,gl:cc.game._renderContext}))
        assert.equal([...requests.keys()].some(name=>name.startsWith('games/') && !build.index.games.some(g=>g.artwork?.cover&&name.endsWith('/'+g.artwork.cover))),false)
        assert.ok(await page.evaluate(ref=>ref.gl instanceof WebGLRenderingContext ||
            (typeof WebGL2RenderingContext!=='undefined' && ref.gl instanceof WebGL2RenderingContext),objects))
        await shot('lobby')
        const activate=async game=>{
            const input=page.locator('#search')
            await input.fill(game.name)
            await page.waitForFunction(id=>document.querySelectorAll('[data-hit]:not([data-hit^="Like-"])').length>=1 &&
                !!document.querySelector('[data-hit="'+id+'"]') && !document.querySelector('[data-hit="Featured"]'),game.id)
            const loc=page.locator('[data-hit="'+game.id+'"]')
            await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
            const b=await loc.boundingBox()
            assert.ok(b?.width && b?.height,'卡片不可见')
            if(mobile)await page.touchscreen.tap(b.x+b.width*.42,b.y+b.height*.52)
            else await page.mouse.click(b.x+b.width*.42,b.y+b.height*.52)
        }
        if(faults){
            step='fault'
            broken=true
            await activate(selected[0])
            await page.locator('#retry').waitFor()
            assert.equal(await page.evaluate(()=>cc.assetManager.bundles.count),0)
            await page.locator('#close').click()
            report.configRecovery=true
            // 在下载清单时取消。拦截只限一条请求，之后恢复真实的本地服务。
            let unblock
            const gate=new Promise(done=>{unblock=done})
            const route='**/games/*/*/manifest.json'
            await page.route(route,async r=>{
                await gate
                await r.abort('aborted').catch(()=>{})
            },{times:1})
            try {
                const request=page.waitForRequest(route)
                await activate(selected[0])
                await request
                await page.locator('#cancel').click()
                await wait(page,'lobby')
                assert.equal(await page.evaluate(()=>cc.assetManager.bundles.count),0)
                assert.equal(await page.evaluate(()=>cc.game.canvas.dataset.cancelled),'1')
                report.cancelRecovery=true
            }finally{
                unblock()
                await page.unroute(route)
            }
        }
        for(let cycle=0;cycle<cycles;cycle++)for(const game of selected) {
            signal?.throwIfAborted()
            step='enter '+game.id
            log(step)
            const viewport=mobile||game.orientation==='portrait'?{width:640,height:1334}:{width:1334,height:640}
            await page.setViewportSize(viewport)
            await page.waitForFunction(()=>Math.abs(cc.view.getFrameSize().width-innerWidth)<2)
            await page.locator('#search').fill(game.name)
            await page.waitForFunction(id=>!!cc.find('Canvas/Lobby/Cards/'+id) && !cc.find('Canvas/Lobby/Cards/Featured'),game.id)
            // 等待搜索重排产生的旧节点和一次性渲染回调被引擎回收。
            await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))))
            await checkLobbyViewport(page)
            const before=await page.evaluate(read)
            if(before.width!==viewport.width||before.height!==viewport.height)throw Error('大厅没有恢复窗口尺寸 '+before.width+'×'+before.height)
            const start=Date.now()
            loading.clear()
            await activate(game)
            // 大型分包首次进场可能持续读取上千张纹理。只在资源数确实增长时继续等。
            const deadline=start+600000
            for(;;){
                const progress=loading.size
                try{
                    await wait(page,'playing')
                    break
                }catch(error){
                    if(error.name!=='TimeoutError'||report.errors.length||Date.now()>=deadline||
                        loading.size===progress)throw error
                }
            }
            const run={id:game.id,version:game.version,sha256:game.sha256,cycle,enterMs:Date.now()-start}
            report.runs.push(run)
            step='play '+game.id
            await page.waitForFunction(()=>cc.director.getScene().name!=='GameBox')
            await checkViewport(page)
            const capture=label=>shot(game.id+'-'+cycle+'-'+label)
            const adapter=adapters[game.id]
            if(adapter)run.play=await adapter({page,web,game,cycle,capture})
            else await page.waitForTimeout(1700)
            await checkViewport(page)
            run.playing=await page.evaluate(read)
            assert.ok(run.playing.nodes>1 && run.playing.bundles>before.bundles,game.id+' 未挂载到实际场景')
            run.before=before
            if(cycle===0)await capture('playing')
            await page.locator('#menu').click()
            await wait(page,'paused')
            await page.locator('#resume').click()
            await wait(page,'playing')
            step='exit '+game.id
            await page.locator('#back').click()
            await wait(page,'lobby')
            await page.waitForFunction(()=>cc.game.canvas.clientHeight===innerHeight && cc.game.canvas.clientWidth===innerWidth)
            await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
            await checkLobbyViewport(page)
            run.after=await page.evaluate(read)
            for(const k of ['scene','nodes','assets','bundles','persistent','audio','scheduler','fonts','gameListeners','directorListeners','classes','canvases'])
                assert.equal(run.after[k],before[k],game.id+' 离场残留 '+k)
            assert.equal(run.after.timers,'0')
            assert.equal(run.after.pending,'0')
            assert.equal(run.after.textures,run.after.dropped)
            assert.equal(navigations,1)
            assert.ok(await page.evaluate(ref=>ref.game===cc.game && ref.canvas===cc.game.canvas &&
                ref.gl===cc.game._renderContext && !ref.gl.isContextLost() && document.querySelectorAll('iframe').length===0,objects))
            assert.deepEqual(report.errors,[])
            await cdp.send('HeapProfiler.collectGarbage')
            run.heap=(await cdp.send('Performance.getMetrics')).metrics.find(t=>t.name==='JSHeapUsedSize')?.value
            log(game.id+' '+run.playing.scene+' → 大厅 · '+run.enterMs+'ms')
        }
        await objects.dispose()
        report.navigations=navigations
        assert.equal(requests.get('cocos2d-js.js'),1)
        assert.equal(Number(report.runs.at(-1).after.scripts),selected.length)
        assert.deepEqual(report.errors,[])
        report.pass=true
    }catch(error){
        report.failed=step
        if(page && !page.isClosed()){
            const diag=await page.evaluate(read).catch(()=>null)
            console.error(step,diag?.scene,diag?.assets,'已记录异常数',report.errors.length)
            if(diag && !await page.evaluate(()=>!!cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UILogin')).catch(()=>true))
                await shot('failure').catch(()=>{})
        }
        error.report=file
        throw error
    }finally{
        signal?.removeEventListener('abort',stop)
        await browser?.close()
        await server.close()
        report.elapsedMs=Date.now()-elapsed
        report.screenshots=report.images.map(name=>({name,sha256:sha(fs.readFileSync(path.join(dir,name)))}))
        fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n')
        const header=['# GameBox 本机回归','',
            (report.pass?'通过':'失败 · '+step)+' · Chromium '+(report.browser||'未启动')+' · '+report.renderer,
            '', '构建 `'+report.build+'`，引擎 `'+report.engine.sha256+'`。','',
            '堆为强制 GC 后的 JavaScript 已用堆，单位 MiB。该值不能表示 GPU 显存。详见 [JSON 回执](report.json)。','',
            '| 轮次 | 游戏 | 验证 | 进入 ms | 大厅节点前后 | 累计纹理释放 / 创建 | 堆 |',
            '| --- | --- | --- | --- | --- | --- | --- |']
        const rows=report.runs.map(r=>'| '+[r.cycle+1,r.id+'@'+r.version,mobile?'手机适配':r.play?'玩法':'挂载',r.enterMs,
            (r.before?.nodes??'-')+' → '+(r.after?.nodes??'-'),(r.after?.dropped??'-')+' / '+(r.after?.textures??'-'),
            r.heap?(r.heap/1048576).toFixed(2):'-'].join(' | ')+' |')
        fs.writeFileSync(path.join(dir,'report.md'),[...header,...rows,'',...report.images.map(name=>'['+name+']('+name+')'),''].join('\n'))
        log(file)
    }
    return {pass:true,report:file,sha256:id?selected[0].sha256:build.sha256,entries:report.runs.length}
}
