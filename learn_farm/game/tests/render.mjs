import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { center,choose,root } from './field.mjs'
import { driver } from './market.mjs'

// 与课堂读图使用同一张坐标表检查控件位置、尺寸和可按状态。
async function grayControls(page,stage) {
    const html=readFileSync(new URL('../tools/gray.html',import.meta.url),'utf8')
    const regions=JSON.parse(html.split('id="regions">')[1].split('</script>')[0])
    const paths=regions.filter(r=>r.path)
    const actual=await page.evaluate(([root,paths])=>paths.map(path=>{
        const node=cc.find(root+'/'+path)
        const screen=cc.Camera.main.getWorldToScreenPoint(node.convertToWorldSpaceAR(cc.v2()))
        return {box:[Math.round(screen.x),Math.round(cc.game.canvas.height-screen.y),node.width,node.height],
            enabled:node.activeInHierarchy && !!node.getComponent(cc.Button)?.interactable}
    }),[root,paths.map(r=>r.path)])
    assert.deepEqual(actual,paths.map(r=>({box:r.box,enabled:r.enabled[stage]})))
}

// 记录实际绘制帧，避免把浏览器 requestAnimationFrame 间隔当成游戏帧率。
async function sample(page) {
    return page.evaluate(()=>new Promise(resolve=>{
        const nodes=['DistantWoods','Plots','Garden'].flatMap(k=>cc.find('ValleyLand/'+k).children)
            .filter(n=>n.getComponent(cc.MeshRenderer)?.mesh)
        const times=[],draws=[]
        const read=()=>{
            times.push(performance.now())
            draws.push(cc.renderer.drawCalls)
            if(times.length<14)return
            cc.director.off(cc.Director.EVENT_AFTER_DRAW,read)
            const steps=times.slice(2).map((t,i)=>t-times[i+1]).sort((a,b)=>a-b)
            resolve({candidates:nodes.length,visible:nodes.filter(n=>n.activeInHierarchy).length,
                draws:draws.slice(2).sort((a,b)=>a-b)[6],medianMs:+steps[6].toFixed(1),samples:steps.length})
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,read)
    }))
}

// 在实际提交绘制后读回树影颜色。机位复位后对比最右像素，避免只核对相机矩阵。
async function shadowEdge(page) {
    return page.evaluate(()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
        const gl=cc.game.canvas.getContext('webgl')
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
        const pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let right=-1,count=0
        for(let i=0;i<pixels.length;i+=4) {
            if (pixels[i]!==116 || pixels[i+1]!==158 || pixels[i+2]!==70) continue
            right=Math.max(right,(i/4)%w);count++
        }
        resolve({right,count})
    })))
}

export async function render(page,web,capture) {
    const snap=async name=>{
        await page.evaluate(()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>requestAnimationFrame(()=>resolve(true)))))
        await capture(name)
    }
    const {click,label,row,close,waitLabel}=driver(page,web)
    const key=k=>page.keyboard.press(k)
    const trial=async name=>{await click('Pockets/Save');await row(name);await key('p');await key('p')}
    const field=async (...names)=>{await click('Actions/Field'); for(const name of names)await row(name)}
    const setting=async name=>{await click('Actions/Works');await row('画面与声音');await row(name);await close()}
    await trial('进入试玩')
    // 只在测试页旁听原生音源生命周期。所有实际 start / stop 和 ended 均由 Web Audio 执行。
    const meter=await page.evaluateHandle(()=>{
        const proto=AudioBufferSourceNode.prototype,original=proto.start
        const entries=[]
        proto.start=function(...args){
            const result=original.apply(this,args)
            const item={loop:this.loop,rate:+this.playbackRate.value.toFixed(1),ended:false}
            entries.push(item)
            this.addEventListener('ended',()=>item.ended=true,{once:true})
            return result
        }
        return {entries,restore(){proto.start=original}}
    })
    async function hoe(cell,n,muted=false) {
        await field('田间作业','连续开垦')
        const p=await center(page,cell)
        await page.mouse.move(p.x,p.y)
        await page.mouse.down()
        await page.mouse.up()
        await page.mouse.down()
        await waitLabel('Progress/Count','已开垦  '+n+' / 64')
        await page.mouse.up()
        await key('Escape')
        if (!muted) await page.waitForFunction(m=>m.entries.every(e=>e.ended),meter)
    }
    let sounds
    try {
        await hoe('C5',3)
        await field('地契与工具','更换快锄')
        await hoe('D5',4)
        await setting('动作音效')
        await hoe('E5',5,true)
        await setting('动作音效')
        sounds=await meter.evaluate(m=>m.entries)
        assert.deepEqual(sounds.map(e=>e.loop?e.rate:0),[1,1,0,1.6,1.6,0])
        assert.ok(sounds.every(e=>e.ended))
    } finally {await meter.evaluate(m=>m.restore());await meter.dispose()}
    await trial('重置试玩')
    await choose(page,'E5')
    await field('果木与堆肥','种山梨树')
    for (const cell of ['F4','F5','G5']) {
        await choose(page,cell)
        await field('田间作业','铺步道')
    }
    for(let i=0;i<4;i++) {
        await choose(page,'F5')
        assert.equal(await label('Tools/Kind'),'步道')
        await snap('joint-'+i)
        await key('e');await key('e')
    }
    await click('Navigation/Home')
    await choose(page,'D4')
    await setting('叶片摆动')
    await click('Zoom/Plus');await click('Zoom/Plus');await click('Zoom/Plus')
    await snap('smooth')
    await setting('叶面光照')
    await snap('facets')
    await setting('叶面光照')
    async function route() {
        await click('Navigation/Home')
        const points=[await sample(page)]
        for(let i=0;i<5;i++) await click('Zoom/Plus')
        points.push(await sample(page))
        const from=await center(page,'D4')
        await page.mouse.move(from.x,from.y);await page.mouse.down({button:'right'})
        await page.mouse.move(from.x+393,from.y+156,{steps:6})
        await page.mouse.up({button:'right'})
        points.push(await sample(page))
        await click('Navigation/Home')
        return points
    }
    await click('Navigation/Home')
    const nearStart=await shadowEdge(page)
    assert.ok(nearStart.count>50)
    const contact=await route()
    const nearEnd=await shadowEdge(page)
    assert.equal(nearEnd.right,nearStart.right)
    await setting('视野剔除')
    const uncropped=await route()
    assert.ok(uncropped.every(x=>x.visible===x.candidates))
    assert.ok(contact[1].visible<uncropped[1].visible)
    await setting('视野剔除')
    await setting('阴影对照')
    const farStart=await shadowEdge(page)
    assert.ok(farStart.count>50)
    assert.notEqual(farStart.right,nearStart.right)
    const projection=await route()
    const farEnd=await shadowEdge(page)
    assert.equal(farEnd.right,farStart.right)
    await snap('projection')
    await setting('阴影对照')
    await setting('叶片摆动')
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Emulation.setEmulatedVisionDeficiency',{type:'achromatopsia'})
    await choose(page,'E6');await snap('gray-grass');await grayControls(page,0)
    await key('Space');await snap('gray-soil');await grayControls(page,1)
    await cdp.send('Emulation.setEmulatedVisionDeficiency',{type:'none'})
    await cdp.detach()
    await trial('重置试玩')
    await choose(page,'C4');await key('i');await key('p');await key('p')
    await page.waitForFunction(root=>cc.find(root+'/Inspector/Diagnose').getComponent(cc.Label).string.includes('水 1/3'),root)
    await key('p')
    const bursts=()=>page.evaluate(()=>cc.find('ValleyLand/SoilBurst').children.flatMap(n=>n.children).filter(m=>m.activeInHierarchy).length)
    await key('w');await key('w');await key('ArrowDown');await key('Space')
    const particles=await bursts()
    assert.ok(particles>6 && particles<=18)
    assert.match(await label('Actions/Field/FieldHint'),/壶 1/)
    await key('t');assert.equal(await bursts(),0)
    await key('t')
    await setting('粒子和飞入背包')
    await trial('重置试玩')
    await choose(page,'C4');await key('i');await key('p');await key('p')
    await page.waitForFunction(root=>cc.find(root+'/Inspector/Diagnose').getComponent(cc.Label).string.includes('水 1/3'),root)
    await key('p');await key('w');await key('w');await key('ArrowDown');await key('Space')
    assert.equal(await bursts(),0)
    assert.match(await label('Actions/Field/FieldHint'),/壶 1/)
    await waitLabel('Progress/Count','已开垦  3 / 64')
    await setting('粒子和飞入背包')
    await click('Pockets/Save');await row('回到个人农场')
    return {contact,uncropped,projection,edges:[nearStart,nearEnd,farStart,farEnd],particles,sounds}
}
