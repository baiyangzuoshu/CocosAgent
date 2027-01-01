import assert from 'node:assert/strict'
import { readSave, locate } from './rounds.mjs'

const soup = 'eat_XiHongShiJiDanTang'
const unitPrice = (18 + 36) * 1.3 * 2
const waste = { Waste_YuGu: 5, Waste_BingQiLinQianTong: 6, Waste_XiangJiaoPi: 7,
    Waste_JuZiPi: 8, Waste_PingGuoHe: 9, Waste_GuTou: 10 }
const station = 'UIAddNode/RarbageStationPre/DiBan/'
const hall = 'UIAddNode/MessHallStationPre/DiBan/'
const closeEnough = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' ≠ ' + b)
const amount = (stock, id) => stock.filter(x => x === id).length

// 只用本局真实拾取的物品。先换建材，未凑齐首单前留足三种原料，余量再配对。
export function recycling({ order, stock, collect }, exchanges) {
    const open = order.filter(o => o.endTime === -1)
    const missing = o => Object.entries(o.data).reduce((n, [id, need]) =>
        n + Math.max(0, need - amount(stock, id)), 0)
    const target = open.sort((a,b) => missing(a) - missing(b))[0]
    if (target && missing(target) === 0) return { exchange: order.indexOf(target) }
    if (collect.data[0].progress === 20) return { payout: true }
    const ids = [...new Set(stock.filter(Boolean))]
    const id = ids.find(k => amount(stock, k) >= 2 + (!exchanges ? target?.data[k] ?? 0 : 0)) ??
        (!stock.includes(null) && ids.find(k => amount(stock, k) >= 2))
    if (id) return { pair: [stock.indexOf(id), stock.lastIndexOf(id)], id }
}

export async function operate({ page, click, panel, state, reload, metric, capture }) {
    const read = async key => (await readSave(page, key))[0]
    const trash = () => read('rarbageStation_Data')
    let collected = 0, pairs = 0, exchanges = 0, payouts = 0, received = false, fish = 0
    let lastCheck = -60, lastFish = -30, checks = 0
    const tap = async (path, index, child) => {
        const { x, y } = await locate(page, { path, index, child })
        await page.mouse.click(x, y)
        await page.waitForTimeout(650)
    }
    async function serve() {
        const [dishes, queue] = await readSave(page, 'messHall_itemsNum', 'messHall_machiningData')
        const sold = 3 - dishes[soup]
        closeEnough(queue.profit, sold * unitPrice)
        metric('soup-sold', sold)
        if (sold < 3) return
        await capture('customers')
        await click('UIMap/ShiTang/Btn')
        await panel('MessHallStationPre')
        await capture('income')
        const before = await state()
        await click(hall + 'ShuoMing/node/harvest')
        const earned = (await state()).cash - before.cash
        // 原版本普通按钮也走 receiveMessHallIncome(2)。不触发视频按钮。
        closeEnough(earned, queue.profit * 2)
        assert.equal((await read('messHall_machiningData')).profit, 0)
        metric('sales', queue.profit)
        metric('income', Math.round(earned * 100) / 100)
        await capture('income-collected')
        await click(hall + 'closeBtn')
        await panel('MessHallStationPre', false)
        received = true
    }
    async function sort(items, action) {
        await click('UIMap/LaJiZhan/Btn')
        await panel('RarbageStationPre')
        await page.waitForTimeout(250)
        const before = await state()
        const bucket = items.collect.data[0]
        if (action.exchange !== undefined) {
            const { Material, data } = items.order[action.exchange]
            await capture('exchange')
            await tap(station + 'zhong', action.exchange, 'state0/DuiHuan')
            const after = await trash()
            assert.ok(after.order[action.exchange].endTime > 0)
            for (const [k, n] of Object.entries(data)) assert.equal(amount(after.stock,k), amount(items.stock,k) - n)
            assert.equal((await state()).store[Material], before.store[Material] + 3)
            metric('exchanges', ++exchanges)
            metric('materials', exchanges * 3)
            await capture('exchanged')
        } else if (action.payout) {
            await capture('full-bin')
            await tap(station + 'shang', 0)
            assert.equal((await state()).cash, before.cash + bucket.reward)
            assert.equal((await trash()).collect.data[0].progress, 0)
            metric('bin-payouts', ++payouts)
        } else {
            const [a, b] = action.pair
            await tap(station + 'Xia/Out/xiao', a, 'Btn')
            await capture('matching')
            await tap(station + 'Xia/Out/xiao', b, 'Btn')
            const after = await trash()
            const expected = items.stock.slice()
            expected[a] = expected[b] = null
            assert.deepEqual(after.stock, expected)
            assert.deepEqual(after.collect.data[0], {
                progress: bucket.progress + 2, reward: bucket.reward + 2 * waste[action.id] })
            assert.deepEqual(after.collect.data.slice(1), items.collect.data.slice(1))
            metric('pairs', ++pairs)
            await capture('sorted')
        }
        await click(station + 'CloseBtn')
        await panel('RarbageStationPre', false)
    }
    async function gather() {
        const items = await trash()
        const path = 'UIMap/NpcAnimationNode/addLaJi'
        const count = await page.evaluate(p => cc.find('Canvas/' + p).childrenCount, path)
        if (count && items.stock.includes(null)) {
            await capture('litter')
            await tap(path, count - 1)
            const after = await trash()
            const slot = items.stock.indexOf(null)
            if (after.stock[slot]) {
                assert.ok(Object.hasOwn(waste, after.stock[slot]))
                metric('picked', ++collected)
            }
            return
        }
        const action = recycling(items, exchanges)
        if (action) await sort(items, action)
    }
    async function raiseFish() {
        const base = 'UIAddNode/FishPre/DiBan/Zhong/'
        const status = async () => (await read('Fish_Data')).data[0].state
        if (await status() === 1) return
        await click('UIMap/fish/children/Btn')
        await panel('FishPre')
        if (await status() === 2) {
            const before = (await state()).store.fish_JiYu
            await click(base + 'state2/Receive')
            assert.equal((await state()).store.fish_JiYu, before + 1)
            metric('natural-harvests', ++fish)
        }
        if (await status() === 0) {
            await click(base + 'state0/FeedingBtn')
            assert.equal(await status(), 1)
        }
        await click('UIAddNode/FishPre/CloseTXT')
        await panel('FishPre', false)
    }
    const busPrices = [0,18000,30000,45000,63000,84000,108000,135000,165000]
    return {
        async tick(seconds) {
            const before = await state()
            const level = before.buildings.bus
            if (level < 8) {
                await click('UIMap/GongJiaoZhan/Btn')
                await panel('UpgradeBuildingPre')
                await click('UIAddNode/UpgradeBuildingPre/DiBan/UpBtn')
                await panel('UpgradeBuildingPre', false)
                const after = await state()
                assert.equal(after.buildings.bus, level + 1)
                assert.equal(after.cash, before.cash - busPrices[level + 1])
                metric('bus-level', level + 1)
                return
            }
            if (!received) await serve()
            if (seconds - lastFish >= 30) {
                await raiseFish()
                lastFish = seconds
            }
            await gather()
            if (seconds - lastCheck >= 60) {
                const data = await state()
                assert.equal(data.house, 21)
                assert.equal(data.store.fish_JiYu, fish + 1)
                assert.equal(data.store.flowers_MeiGui, 1)
                assert.equal(data.cargo.Mounted, 0)
                assert.ok(Number.isFinite(data.cash) && data.cash > 0)
                metric('cash', data.cash)
                metric('save-checks', ++checks)
                lastCheck = seconds
                if (seconds >= 900) await capture('midpoint')
            }
        },
        async verify() {
            await capture('finish')
            const keys = ['rarbageStation_Data', 'messHall_itemsNum', 'messHall_machiningData']
            const original = await readSave(page, ...keys)
            await reload(await state())
            assert.deepEqual(await readSave(page, ...keys), original)
            await capture('restored')
            metric('reloads', 1)
            assert.ok(received && pairs && exchanges && fish, '未完成全部经营事件，查看长测指标')
        }
    }
}
