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
    await page.goto(url.href,{waitUntil:'commit'})
    await web.ready(page,'webgl',root)
    assert.equal(await label('Wallet/Cash'),'0')
    await waitLabel('Progress/Count','已开垦  0 / 64')
    await key('F7');await key('F8')
    await key('F9')
    await choose(page,'D4')
    await key('Space');await key('f');await key('p')
    await waitLabel('Tools/Use/UseName','采收')
    await key('f');await key('s')
    await row('出售小青菜');await row('确认出售')
    await row('购买青菜种');await row('确认购买')
    await close()
    await key('F10')
    const dialog=page.locator('#farm-observation[open]')
    await dialog.waitFor()
    const fields=dialog.locator('textarea')
    assert.equal(await fields.count(),5)
    for (let i=0;i<5;i++)await fields.nth(i).fill('演练字段 '+i)
    await capture('practice-form')
    const [download]=await Promise.all([page.waitForEvent('download'),dialog.getByText('导出本地 JSON').click()])
    const record=JSON.parse(await readFile(await download.path(),'utf8'))
    assert.equal(record.phase,'记录工具演练')
    assert.equal(record.review,'演练，不能用于真人验收')
    assert.equal(record.prompts,1)
    assert.equal(record.events[1].words,'演练字段 2')
    assert.deepEqual(record.events.map(e=>e.kind),['停顿','求助','人工提示','开垦','播种','采收','卖菜','买种'])
    assert.equal(record.completionSeconds,record.events.at(-1).seconds)
    assert.equal(record.events.at(-1).cash,3)
    assert.ok(record.completionSeconds>0 && record.completionSeconds<=300)
    assert.deepEqual(await save(),before)
    await dialog.getByText('返回',{exact:true}).click()
    return {kind:record.phase,steps:record.events.length,isolated:true}
}
