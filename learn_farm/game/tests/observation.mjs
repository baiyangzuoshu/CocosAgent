import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { driver } from './market.mjs'
import { root,choose } from './field.mjs'

// 只在演练入口测试表单，导出结果不会进入真人资料目录。
export async function observation(page,web,capture) {
    const url=new URL(page.url())
    const save=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('valley-farm.'))))
    const {row,close,click,waitLabel,label}=driver(page,web)
    const key=k=>page.keyboard.press(k)
    assert.equal(await page.locator('#farm-observation').count(),0)
    await click('Pockets/Save')
    const before=await save()
    url.searchParams.set('observe','practice')
    async function harvest(mark=false) {
        await page.goto(url.href,{waitUntil:'commit'})
        await web.ready(page,'webgl',root)
        assert.equal(await label('Wallet/Cash'),'0')
        await waitLabel('Progress/Count','已开垦  0 / 64')
        if (mark) await key('F7')
        await choose(page,'D4')
        await key('Space')
        if (mark) {await key('F8');await key('F9')}
        await key('f');await key('p')
        await waitLabel('Tools/Use/UseName','采收')
        await key('f')
    }
    const dialog=page.locator('#farm-observation[open]')
    async function exportPractice() {
        const [download]=await Promise.all([page.waitForEvent('download'),dialog.getByText('导出本地 JSON').click()])
        const record=JSON.parse(await readFile(await download.path(),'utf8'))
        assert.equal(record.phase,'记录工具演练')
        assert.equal(record.review,'演练，不能用于真人验收')
        assert.equal(record.completionSeconds,record.events.at(-1).seconds)
        assert.ok(record.completionSeconds>0 && record.completionSeconds<=300)
        assert.deepEqual(await save(),before)
        await dialog.getByText('返回',{exact:true}).click()
        return record
    }
    await harvest(true)
    await key('s')
    await row('出售小青菜');await row('确认出售')
    await row('购买青菜种');await row('确认购买')
    await close()
    await key('F10')
    await dialog.waitFor()
    const fields=dialog.locator('textarea')
    assert.equal(await fields.count(),5)
    for (let i=0;i<5;i++)await fields.nth(i).fill('演练字段 '+i)
    await dialog.locator('input[type=number]').fill('3.5')
    await capture('practice-form')
    const record=await exportPractice()
    assert.equal(record.prompts,1)
    assert.equal(record.resetSeconds,3.5)
    assert.equal(record.events[2].words,'演练字段 2')
    assert.equal(record.firstActionSeconds,record.events[1].seconds)
    assert.equal(record.firstHelpSeconds,record.events[2].seconds)
    assert.equal(record.events[3].previousAction,1)
    assert.match(record.events[2].hint,/播下第一粒种子/)
    assert.deepEqual(record.events.map(e=>e.kind),['停顿','开垦','求助','人工提示','播种','采收','卖菜','买种'])
    assert.equal(record.events[record.firstSale].channel,'菜社')
    assert.equal(record.events.at(-1).cash,3)
    await harvest()
    await key('t');await key('ArrowRight');await key('Enter')
    await key('F8')
    await row('交一份小青菜')
    assert.equal(await label('Wallet/Cash'),'6')
    await key('s')
    await row('购买青菜种');await row('确认购买')
    await close()
    await key('F9') // 达标后不再追加提示
    await click('Pockets/Save')
    const tea=await exportPractice()
    assert.equal(tea.prompts,0)
    assert.equal(tea.resetSeconds,null)
    assert.equal(tea.events[3].view,'茶棚订单')
    assert.match(tea.events[3].hint,/交齐/)
    assert.equal(tea.events[tea.firstSale].channel,'茶棚')
    assert.equal(tea.events.at(-1).cash,4)
    assert.deepEqual(tea.events.map(e=>e.kind),['开垦','播种','采收','求助','卖菜','买种'])
    return {kind:record.phase,steps:[record.events.length,tea.events.length],cash:[3,4],isolated:true}
}
