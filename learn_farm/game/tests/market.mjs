import assert from 'node:assert/strict'
import { choose, root, check } from './field.mjs'

export function driver(page,web) {
    const ui=web.createUI(root)
    const click=name=>ui.click(page,name)
    const label=path=>page.evaluate(path=>cc.find(path).getComponent(cc.Label).string,root+'/'+path)
    const waitLabel=(path,text)=>page.waitForFunction(([p,t])=>cc.find(p)?.getComponent(cc.Label).string===t,[root+'/'+path,text])
    const close=()=>click('Sheet/Desk/Leave')
    const text=()=>page.evaluate(root=>cc.find(root+'/Sheet/Desk/Rows').children
        .filter(row=>row.activeInHierarchy).map(row=>row.children.map(n=>n.getComponent(cc.Label).string)),root)
    async function row(key) {
        for (let i=0;i<12;i++) {
            const rows=await text()
            const id=rows.findIndex(([title])=>title===key)
            if (id>=0) return click('Sheet/Desk/Rows/Row'+id)
            const more=await page.evaluate(root=>cc.find(root+'/Sheet/Desk/Next').activeInHierarchy,root)
            if (!more) throw Error('找不到 '+key+' · '+JSON.stringify(rows))
            await click('Sheet/Desk/Next')
        }
        throw Error('菜单翻页超限 '+key)
    }
    return {click,label,waitLabel,row,close,text,ui}
}

export async function firstIncome(page,web,capture) {
    const {click,label,waitLabel,row,close,text}=driver(page,web)
    await page.bringToFront()
    await click('Wallet')
    await waitLabel('Wallet/Speed','3×')
    await check(page,'B6',1,true,false)
    // 屏幕截图和实际交互耗时随机器负载而变。每次播种前读水量，再通过实际菜单补水。
    async function prepare() {
        await page.keyboard.press('KeyI')
        if (!(await label('Inspector/Diagnose')).includes('水 3/3')) {
            await click('Actions/Field')
            await row('浅井补水')
            for (let i=0;i<3 && !(await label('Inspector/Diagnose')).includes('水 3/3');i++)
                await page.keyboard.press('KeyW')
        }
        assert.match(await label('Inspector/Diagnose'),/水 3\/3/)
        await page.keyboard.press('Escape')
    }
    const cycles=[]
    for (let i=1;i<=2;i++) {
        await prepare()
        await click('Tools/Use')
        await waitLabel('Tools/Use/SeedStock','小青菜')
        await waitLabel('Tools/Use/UseName','采收')
        await click('Wallet')
        await waitLabel('Wallet/Speed','暂停')
        const shown=await page.evaluate(()=>!!cc.find('ValleyLand/Garden/CropRow5')?.activeInHierarchy)
        assert.ok(shown)
        if (i===1) await capture('grown')
        await click('Tools/Use')
        await waitLabel('Tools/Kind','耕地')
        await click('Pockets/Shop')
        if (i===1) await capture('shop')
        await row('出售小青菜')
        await row('确认出售')
        assert.equal(await label('Wallet/Cash'),String(i*3+2))
        await row('购买青菜种')
        await row('确认购买')
        assert.equal(await label('Wallet/Cash'),String(i*3))
        await close()
        await click('Pockets/Shop')
        const summary=await label('Sheet/Desk/Summary')
        assert.equal(summary,'可用 '+(i*3)+' 枚    ·    累计销售 '+(i*5)+' 枚')
        await close()
        const seeds=await label('Tools/Use/SeedStock')
        assert.equal(seeds,'青菜种 × 2')
        cycles.push({summary,seeds})
        await click('Wallet')
        await click('Wallet')
        await waitLabel('Wallet/Speed','3×')
    }
    await click('Pockets/Shop')
    await row('购买藤豆种')
    await row('确认购买')
    await close()
    await click('Pockets/Bag')
    await row('藤豆种 × 1')
    await row('装备种子')
    await prepare()
    await click('Tools/Use')
    await waitLabel('Tools/Use/UseName','采收')
    await click('Wallet')
    await waitLabel('Wallet/Speed','暂停')
    await capture('beans')
    await click('Tools/Edit')
    assert.match(await label('Sheet/Desk/Summary'),/无架/)
    await close()
    await click('Actions/Field')
    await row('田间作业')
    await row('搭建藤架')
    await click('Tools/Edit')
    assert.match(await label('Sheet/Desk/Summary'),/已搭架/)
    await close()
    await capture('beans-rack')
    await click('Tools/Use')
    await waitLabel('Tools/Kind','再结果')
    assert.equal(await page.evaluate(root=>cc.find(root+'/Pickup').children.filter(n=>n.activeInHierarchy).length,root),1)
    assert.equal(await label('Tools/Use/UseName'),'还需 4 秒')
    await click('Wallet')
    await click('Pockets/Save')
    await row('立即保存')
    await capture('save')
    await close()
    return {cycles}
}
