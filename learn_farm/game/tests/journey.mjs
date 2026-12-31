import assert from 'node:assert/strict'
import { driver } from './market.mjs'
import { choose,root } from './field.mjs'

// 只走公开按钮。重置的是展台局，起点、终点都要核对原来的个人档。
export async function journey(page,web,capture) {
    const {click,label,row,close,waitLabel,text}=driver(page,web)
    const escape=()=>page.keyboard.press('Escape')
    const menu=name=>click('Actions/'+name)
    const personal=await label('Wallet/Cash')
    await click('Pockets/Save')
    await row('进入试玩')
    await waitLabel('Brand/PlotSize','试玩 · 不写档')
    await click('Wallet');await click('Wallet')
    await waitLabel('Wallet/Speed','暂停')
    assert.equal(await label('Wallet/Cash'),'36')
    await capture('trial')
    await click('Tools/Edit')
    await row('锁定田间详情')
    await choose(page,'E5')
    assert.match(await label('Inspector/Diagnose'),/D4 已锁定/)
    await capture('diagnosis')
    await escape()
    await menu('Field');await row('地契与工具');await row('溪湾地契');await row('确认购地')
    assert.equal(await label('Wallet/Cash'),'24')
    await choose(page,'E5')
    await menu('Field');await row('果木与堆肥');await row('种山梨树')
    await menu('Works');await row('研究制油');await row('研究灌溉')
    await row('水磨制油');await row('接进料筐');await row('接出料罐')
    await row('投入两份油籽');await row('压榨一批')
    assert.match(await label('Sheet/Desk/Summary'),/预留/)
    await row('原位升级')
    assert.ok((await text()).some(([a,b])=>a==='原位升级'&&b==='已装双轮'))
    await capture('mill')
    await close();await close()
    await page.waitForFunction(()=>cc.find('ValleyLand/Watermill/Wheel1')?.activeInHierarchy)
    await capture('watermill')
    await menu('Port')
    await waitLabel('WharfBar/Enter/EnterName','菜社')
    const visitorX=()=>page.evaluate(()=>cc.find('ValleyLand/Wharf/Visitor').x)
    const startX=await visitorX()
    await click('WharfBar/Talk')
    assert.equal(await label('Sheet/Desk/Heading'),'赶船的挑担客')
    await close()
    await page.keyboard.press('Space')
    assert.equal(await label('Tools/Cell'),'E5')
    await click('WharfBar/East')
    await waitLabel('WharfBar/Enter/EnterName','茶棚')
    assert.equal(await visitorX(),startX,'暂停时旅客不能随镜头跳到下一站')
    await capture('wharf')
    await click('WharfBar/Enter')
    await row('交一份藤豆')
    await menu('Field')
    await row('寄售小青菜');await row('交船 10 份')
    assert.ok((await text()).some(([a,b])=>a==='寄售小青菜' && b.includes('船上 10')))
    await capture('consign')
    await close()
    await menu('Works')
    assert.match(await label('Sheet/Desk/Summary'),/现金 21 · 未结 0 · 可领 0 枚 · 余货 0 份/)
    await close();await close()
    await page.keyboard.press('ArrowRight')
    await waitLabel('WharfBar/Enter/EnterName','修造铺')
    await page.keyboard.press('Escape')
    assert.equal(await label('Wallet/Cash'),'21')
    await click('Pockets/Save');await row('重置试玩')
    assert.equal(await label('Wallet/Cash'),'36')
    await click('Pockets/Save');await row('回到个人农场')
    assert.equal(await label('Wallet/Cash'),personal)
    const metrics=await page.evaluate(async root=>{
        const intervals=[]
        let last=performance.now()
        for (let i=0;i<24;i++) {
            await new Promise(resolve=>requestAnimationFrame(resolve))
            const now=performance.now()
            intervals.push(now-last);last=now
        }
        const gl=cc.game.canvas.getContext('webgl')
        const ext=gl?.getExtension('WEBGL_debug_renderer_info')
        const groves=cc.find('ValleyLand/DistantWoods').children
        const meshes=cc.find('ValleyLand').getComponentsInChildren(cc.MeshRenderer)
        return {
            renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'webgl',
            threads:navigator.hardwareConcurrency,viewport:[innerWidth,innerHeight],
            blocks:groves.length,visibleBlocks:groves.filter(n=>n.activeInHierarchy).length,
            draws:cc.renderer.drawCalls,meshes:meshes.length,
            active:meshes.filter(m=>m.node.activeInHierarchy).length,
            meanMs:+(intervals.reduce((a,b)=>a+b,0)/intervals.length).toFixed(2),
            samples:intervals.length,returned:cc.find(root+'/Tools').activeInHierarchy
        }
    },root)
    assert.ok(metrics.returned)
    return metrics
}
