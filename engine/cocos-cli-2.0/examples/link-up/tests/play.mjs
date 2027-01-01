import assert from 'node:assert/strict'
import { intercept } from './fixtures.mjs'
import { base, screen, click, login, tiles, pair, clickPair, moves } from './session.mjs'
import { readFileSync } from 'node:fs'
export { viewport } from './session.mjs'


const { views } = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url), 'utf8'))
function loader() {
    const manager = cc.find('Canvas/UIRoot')._components.find(c => c.IE_GetAsset)
    return key => manager.IE_GetAsset('BundleLLK', key, cc.Prefab)
}

export async function play({ page, control, mode, capture, web }) {
    const [backend] = await Promise.all([page, control].map(p => web.ready(p, mode, base + 'UILogin')))
    await screen(page, 'UILogin/loginBtn')
    const inventory = await web.inspectViews(control, views, loader)
    const calls = await intercept(page)
    await login(page, 'llk_test_a')
    await screen(page, 'UIGame/new/guide1')
    await page.waitForTimeout(650)
    assert.equal((await tiles(page)).length, 14)
    await capture('guide')
    assert.equal(await pair(page, ...moves[0]), 12)
    await page.waitForTimeout(650)
    await capture('match')
    await screen(control, 'UILogin')
    if (mode === 'canvas') {
        for (let i = 1; i < moves.length - 1; i++) {
            assert.equal(await pair(page, ...moves[i]), 14 - 2 * (i + 1))
            await page.waitForTimeout(520)
        }
        // 末对消除后会立即换盘。校验旧盘最后两张、结算顺序和新盘，避免轮询漏掉空盘。
        const from = calls.length
        assert.equal(await clickPair(page, ...moves.at(-1)), 2)
        await page.waitForFunction(() => cc.find('Canvas/UIRoot/RootCanvas/MiddlePanel/UIGame/top/name')?.getComponent(cc.Label).string === '第2关')
        assert.deepEqual(calls.slice(from).filter(path => path === 'stage/result' || path === 'stage/playtest'),
            ['stage/result', 'stage/playtest'])
        await page.waitForTimeout(1900)
        assert.equal((await tiles(page)).length, 112)
        await capture('second')
    }
    if (mode !== 'offline') {
        const homeCalls = await intercept(control, 12)
        await login(control, 'llk_test_a')
        await screen(control, 'UIMain')
        await screen(control, 'UIMain/touch', false)
        await control.waitForTimeout(800)
        await capture('home', control)
        await click(control, 'UIMain/bottom/setBtn')
        await screen(control, 'UISet')
        await control.waitForTimeout(420)
        await capture('settings', control)
        await click(control, 'UISet/bg/closeBtn')
        await screen(control, 'UISet', false)
        await control.waitForTimeout(2150)
        await click(control, 'UIMain/bottom/rankBtn')
        await screen(control, 'UIRank')
        await control.waitForTimeout(600)
        await capture('rank', control)
        assert.ok(homeCalls.includes('role/rank'))
        await click(control, 'UIRank/closeBtn')
        await screen(control, 'UIRank', false)
    }
    return { backend, source: 'Playwright fixtures', calls, inventory, firstPair: [14, 12] }
}
