import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { base, login, click, waitUI, board, dispatchCar } from './session.mjs'
import { intercept } from './fixtures.mjs'


const { views } = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url), 'utf8'))
function loader() {
    const manager = cc.find('Canvas/UIRoot')._components.find(c => c.IE_GetAsset)
    return key => manager.IE_GetAsset('BundleSSCW', key, cc.Prefab)
}

async function nextRound(page, capture) {
    await click(page, 'UIWin/battleBtn')
    await waitUI(page, 'UIGameRank/useBtn')
    await page.waitForTimeout(1400)
    await capture('round-rank')
    await click(page, 'UIGameRank/useBtn')
    await waitUI(page, 'UIGameRank', false)
    await page.waitForFunction(() => cc.find('Canvas/UIRoot')._components.some(c=>c.activeCars?.length===6))
    await page.waitForTimeout(1400)
    const start = await board(page)
    assert.equal(start.level, 2)
    assert.equal(start.moves, 0)
    assert.equal(start.passengers, 24)
    await capture('next')
    const parked = start.cars.filter(c=>c.color!==start.front).slice(0,4)
    assert.equal(parked.length, 4)
    for (const [i,car] of parked.entries()) {
        await page.mouse.click(car.x, car.y)
        await page.waitForFunction(count=>cc.find('Canvas/UIRoot')._components.some(c=>c.carGoCount===count),i+1)
        await page.waitForTimeout(650)
    }
    await waitUI(page, 'UIRestart/mainBtn')
    await page.waitForTimeout(700)
    const full = await board(page)
    assert.equal(full.passengers, start.passengers)
    assert.equal(full.cars.filter(c=>c.state===3).length, 4)
    await capture('full')
    await click(page, 'UIRestart/mainBtn')
    await waitUI(page, 'UIFail/normal/mainBtn')
    await page.waitForTimeout(800)
    await capture('loss')
    await click(page, 'UIFail/normal/mainBtn')
    await waitUI(page, 'UIGame', false)
    await waitUI(page, 'UIMain/middleBottom/battleBtn')
    return { level:start.level, parked:full.moves, passengers:full.passengers, home:true }
}

export const preloadView = base + 'UILogin'
export const serialPages = true

export async function play({ page, control, openControl, mode, capture, web }) {
    const backend = await web.ready(page, mode, preloadView, 120000)
    // 验证登录按钮可交互，避免把预填账号留在构建回执的截图里。
    await waitUI(page,'UILogin/loginBtn')
    const results = []
    page.on('request', req => {
        if (req.method()==='POST' && new URL(req.url()).pathname==='/stage/result') {
            results.push(JSON.parse(req.postData()).param.win)
        }
    })
    const calls = await intercept(page)
    await login(page)
    await waitUI(page, 'UIGame/node/new/guide')
    await page.waitForFunction(() => cc.find('Canvas/UIRoot')._components.some(m=>m.activeCars?.length===4))
    await page.waitForTimeout(1050)
    const initial = await board(page)
    assert.equal(initial.guide,1)
    assert.equal(initial.cars.length,4)
    await capture('tutorial')
    const moves = mode === 'canvas' ? 4 : 1
    const boarded = page.waitForResponse(r=>r.request().method()==='POST' &&
        new URL(r.url()).pathname==='/stage/eliminate',{timeout:60000})
    boarded.catch(()=>{})
    for (let i = 0; i < moves; i++) {
        const { before } = await dispatchCar(page)
        assert.equal(before.guide, i+1)
        await page.waitForTimeout(1100)
    }
    await page.waitForFunction(count=>cc.find('Canvas/UIRoot')._components.some(m=>m.passMap?.length < count),initial.passengers)
    // 先等首辆满载车的回包完成，避免截图或关闭页面与请求重叠。
    const elimination=await boarded
    assert.ok(elimination.ok())
    assert.equal(await elimination.finished(),null)
    await capture('pickup')
    let next
    if (mode === 'canvas') {
        await waitUI(page, 'UIWin')
        assert.ok(calls.includes('stage/result'))
        await page.waitForTimeout(1300)
        await capture('win')
        next = await nextRound(page, capture)
        assert.equal(calls.filter(k=>k==='stage/play').length,2)
        assert.deepEqual(results,[1,0])
    }
    // 主页面的对局断言已完成。先释放其场景和渲染上下文，再操作对照页。
    await page.close()
    control ??= await openControl()
    await web.ready(control, mode, preloadView, 120000)
    const inventory = await web.inspectViews(control, views, loader)
    const homeCalls = await intercept(control, 4)
    await login(control)
    await waitUI(control, 'UIMain')
    await control.waitForTimeout(1200)
    await capture('home', control)
    await click(control,'UIMain/leftBottom/setBtn')
    await waitUI(control,'UISet')
    await control.waitForTimeout(550)
    await capture('settings',control)
    await click(control,'UISet/bg/closeBtn')
    await waitUI(control,'UISet',false)
    await control.waitForTimeout(450)
    await click(control,'UIMain/middleBottom/battleBtn')
    await waitUI(control,'UIGame')
    await control.waitForTimeout(1600)
    const test = await board(control)
    assert.equal(test.cars.length,5)
    assert.ok(homeCalls.includes('stage/play'))
    assert.equal(test.cars.find(car=>car.id===2).front,1)
    assert.equal(test.cars.find(car=>car.id===5).ready,false)
    const blocked = test.cars.find(car=>car.id===2)
    await control.mouse.click(blocked.x,blocked.y)
    await control.waitForTimeout(1150)
    const still = await board(control)
    assert.equal(still.moves,0)
    assert.equal(still.passengers,test.passengers)
    assert.equal(still.cars.find(car=>car.id===2).state,1)
    await capture('blocked',control)
    return {backend, inventory, calls, homeCalls, moves, passengers:initial.passengers, next, results}
}
