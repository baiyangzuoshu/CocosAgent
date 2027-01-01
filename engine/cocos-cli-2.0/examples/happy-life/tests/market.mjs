import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readSave } from './rounds.mjs'

const names = JSON.parse(readFileSync(new URL('../public/resources/i18n/TxTString/zhj.json', import.meta.url))).item
const goOut = 'UIBtn/bottom/WaiChu'

// 推荐携带数量是 10 至 15，实际每次交易每种最多用 4 件。普通出发允许少带。
export async function market({ page, ctx, click, panel, depart, reload, state, business }) {
    const manifest = async () => Object.keys(Object.assign({}, ...(await readSave(page, 'GoOut_DSata'))[0].sell))
    let refreshed = 0, harvested = 0, sold = 0, cycles = 0, trips = 0, purchases = 0
    while (!sold && trips < 4) {
        const first = await state()
        if (first.energy < 5) break
        let goods = await manifest()
        const suitable = () => goods.length === 4 && goods.every(key => key.startsWith('farming_'))
        if (!suitable()) {
            await click(goOut)
            await panel('goOut1Pre')
            const limit = refreshed + 500
            while (!suitable()) {
                assert.ok(refreshed < limit, '未刷到可在耕地生产的四种货物')
                const before = await state()
                await click('UIAddNode/goOut1Pre/DiBan/Zhong/Btn/Refresh')
                assert.equal((await state()).gems, before.gems - 5)
                goods = await manifest()
                refreshed++
            }
            await ctx.capture('shopping-list')
            await reload(await state())
            assert.deepEqual(await manifest(), goods)
        }
        for (const [i, key] of goods.entries()) {
            const lack = 4 - ((await state()).store[key] ?? 0)
            for (let n = 0; n < lack; n++) {
                await business.crop(ctx, names[key]._Name, key, 'crop-' + (i + 1))
                harvested++
            }
        }
        ctx.metric('produce', harvested)
        ctx.metric('refreshes', refreshed)
        await depart(ctx)
        trips++
        const expected = await page.evaluate(() => cc.find('Canvas').getComponent('scene_GoOut').EventType)
        assert.equal(expected.length, 14)
        let snapshot = await state()
        const empty = snapshot.cargo
        let bought = false
        for (let i = 1; i <= 13; i++) {
            if (expected[i] === -1 && i !== 13) continue
            await click('Bottom/GuangJie')
            await page.waitForFunction(() => cc.find('Canvas/EventNode')?.activeInHierarchy ||
                cc.director.getScene()?.name === 'scene_Game', null, { timeout: 60000 })
            if (i === 13) {
                assert.equal(await page.evaluate(() => cc.director.getScene().name), 'scene_Game')
                break
            }
            const offer = await page.evaluate(() => {
                const game = cc.find('Canvas').getComponent('scene_GoOut')
                return { step: game._Steps, type: game.EventType[game._Steps], ...game.orderData }
            })
            assert.equal(offer.step, i)
            assert.equal(offer.type, expected[i])
            const items = Object.assign({}, ...offer.data)
            const count = Object.values(items).reduce((a,b) => a + b, 0)
            const sell = offer.type === 4
            const accept = sell ? !sold : !bought
            if (accept) {
                assert.ok(offer.profit > 0 && count > 0)
                await ctx.capture(sell ? 'vendor-sale' : 'market-purchase')
                await click('EventNode/BtnNode/BtnGouMai')
                await page.waitForFunction(() => cc.find('Canvas/Bottom/GuangJie')?.activeInHierarchy)
                const after = await state()
                if (sell) {
                    const store = { ...snapshot.store }
                    for (const [key,n] of Object.entries(items)) {
                        assert.ok(goods.includes(key) && n >= 2 && n <= 4 && store[key] >= n)
                        if (!(store[key] -= n)) delete store[key]
                    }
                    assert.deepEqual(after.store, store)
                    assert.deepEqual(after.cargo, snapshot.cargo)
                    assert.equal(after.cash, snapshot.cash + offer.profit)
                    sold = count
                    ctx.metric('sold', sold)
                    ctx.metric('sale-income', offer.profit)
                    await ctx.capture('paid')
                } else {
                    assert.deepEqual(after.store, snapshot.store)
                    assert.deepEqual(after.cargo, { ...empty, Mounted: count,
                        [offer.type === 3 ? 'rare' : 'other']: items })
                    assert.equal(after.cash, snapshot.cash - offer.profit)
                    bought = true
                    purchases += count
                }
                snapshot = after
            } else {
                await click('EventNode/BtnNode/BtnGiveUp')
            }
        }
        assert.ok(bought)
        await panel('goOut2Pre')
        const home = await state()
        assert.deepEqual(home.cargo, snapshot.cargo)
        assert.deepEqual(home.store, snapshot.store)
        assert.equal(home.cash, snapshot.cash)
        await ctx.capture('automatic-return')
        await click('UIAddNode/goOut2Pre/DiBan/Btn/uninstall')
        await panel('goOut1Pre')
        const delivered = await state()
        const store = { ...home.store }
        for (const [k,n] of Object.entries({ ...home.cargo.other, ...home.cargo.rare })) store[k] = (store[k] || 0) + n
        assert.deepEqual(delivered.store, store)
        assert.deepEqual(delivered.cargo, empty)
        await reload(delivered)
        ctx.metric('auto-returns', ++cycles)
        ctx.metric('route-end', 13)
        ctx.metric('unloaded', purchases)
    }
    assert.ok(sold > 0 && purchases > 0 && cycles === trips, '未发生有效买卖及自动返程')
    return state()
}
