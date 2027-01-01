import assert from 'node:assert/strict'
import { checkPrefabs } from './catalog.mjs'
import { attach, endpoint } from './local-session.mjs'
import { guard, waitStep, welcome, combine, upgrade, backToBoard, produce, deliver } from './guide.mjs'

const login='Canvas/UIRoot/RootCanvas/MiddlePanel/UILogin'
export async function ready(page,web,mode) {
    const renderer=await web.ready(page,mode,login+'/loginBtn',180000)
    assert.equal(await page.evaluate(()=>cc.director.getScene().name),'merge')
    await page.waitForFunction(p=>cc.find(p+'/user/New EditBox')?.getComponent(cc.EditBox)?.enabled,login)
    return renderer
}
export async function signIn(page,web) {
    const ui=web.createUI(login)
    await web.loginForm(page,{endpoint,address:login+'/address/New EditBox',button:login+'/loginBtn',submit:async()=>{
        await ui.click(page,'user/New EditBox')
        await page.waitForTimeout(150)
        await page.keyboard.type('local')
        await page.keyboard.press('Enter')
        await page.waitForTimeout(200)
        await ui.click(page,'loginBtn')
    }})
    return waitStep(page,1)
}
export async function firstOrder(page,web,capture) {
    const first=await signIn(page,web)
    assert.equal(first.power,100)
    assert.equal(first.coins,0)
    await welcome(page)
    await capture('board')
    for (const step of [2,3,4]) {
        const next=await combine(page,step)
        assert.ok(next.cells.some(([,id,mask])=>id===21000+step && !mask),'合成结果不符')
    }
    await page.waitForTimeout(850)
    await capture('upgrade')
    await upgrade(page)
    await capture('town')
    const board=await backToBoard(page)
    assert.ok(board.cells.some(([guid,id,mask])=>guid===32 && id===21004 && !mask))
    const food=await produce(page)
    assert.equal(food.power,98)
    await capture('food')
    await combine(page,7)
    const order=await combine(page,8)
    assert.ok(order.cells.some(([,id,mask])=>id===31103 && !mask))
    await page.waitForTimeout(1100)
    await capture('order')
    await deliver(page)
    await page.waitForFunction(()=>cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIGame/top/itemNum2/Bg/num')
        ?.getComponent(cc.Label)?.string==='2')
    const result=await guard(page,10)
    assert.equal(result.coins,2)
    assert.equal(result.power,98)
    assert.ok(!result.cells.some(([,id,mask])=>id===31103 && !mask))
    await capture('reward')
    return {guide:result.step,power:result.power,coins:result.coins,coinLabel:result.coinLabel}
}
export function verifySession(session) {
    assert.deepEqual(session.failures,[])
    assert.deepEqual(session.receipts.map(v=>v.after??v.coins),[21002,21003,21004,31101,31101,31102,31103,2])
    assert.equal(session.receipts.at(-1).route,'MenuReward')
    assert.equal(session.receipts.at(-1).order,1)
    assert.equal(session.state.menus[0].id,2)
    assert.equal(new Set(session.state.maps.map(v=>v.guid)).size,session.state.maps.length)
    // CLI 的事件名对应本游戏的入局和首单结算，保留原始路径供核对。
    const routes=session.calls.slice()
    const events={'stage/enter':'stage/play','ws/MenuReward':'stage/result'}
    const calls=routes.map(path=>events[path]??path)
    assert.ok(calls.indexOf('login')===0 && calls.indexOf('stage/play')>0 && calls.indexOf('stage/result')>calls.indexOf('stage/play'))
    return {routes,calls,receipts:session.receipts}
}
export async function play({page,control,web,mode,capture}) {
    for(const target of [page,control]) target.setDefaultTimeout(90000)
    const [renderer]=await Promise.all([page,control].map(target=>ready(target,web,mode)))
    await capture('login')
    const output={scene:'merge',renderer}
    if (mode!=='offline') {
        const session=await attach(page)
        output.firstOrder=await firstOrder(page,web,capture)
        Object.assign(output,verifySession(session))
        output.prefabs=await checkPrefabs(control,web)
    }
    assert.ok(await control.evaluate(path=>cc.find(path)?.activeInHierarchy,login))
    return output
}
