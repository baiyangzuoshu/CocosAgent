import { dragPath } from '../../../tools/web-test.mjs'
import assert from 'node:assert/strict'
import { locate, readSave } from './rounds.mjs'

const pond = 'UIMap/fish/children/Btn'
const garden = 'UIMap/flowers/children/Btn'
const carp = 'fish_JiYu'
const rose = 'flowers_MeiGui'
const tomato = 'farming_XiaHongShi'
const egg = 'farm_JiDan'
const soup = 'eat_XiHongShiJiDanTang'

export function production({ page, click, panel, build, reload, state }) {
    const read = async key => (await readSave(page, key))[0]
    const tap = async ({ x, y }) => {
        await page.mouse.click(x, y)
        await page.waitForTimeout(650)
    }

    async function recycle(ctx) {
        await build(ctx, 'trash', 'UIMap/LaJiZhan/Btn', 16000, 0, 2)
        await panel('RarbageStationPre')
        const root = 'UIAddNode/RarbageStationPre/DiBan/'
        const station = await read('rarbageStation_Data')
        assert.equal(station.stock.length, 16)
        assert.equal(station.collect.data.length, 4)
        assert.equal(station.order.length, 3)
        assert.ok(station.order.every(o => o.endTime === -1 && Object.keys(o.data).length === 3))
        await ctx.capture('orders')
        const before = await state()
        await click(root + 'zhong/children/state0/ShanChu')
        const pending = await state()
        assert.ok(pending.orders[0].endTime > 0)
        assert.equal(pending.gems, before.gems)
        await ctx.capture('waiting')
        // 原工程按钮标价与脚本扣费不同，分别记录，便于对照原版。
        const obtain = root + 'zhong/children/state1/node/Obtain'
        const quoted = await page.evaluate(path => Number(cc.find('Canvas/' + path + '/Num')
            .getComponent(cc.Label).string), obtain)
        ctx.metric('refresh-quoted-gems', quoted)
        await click(obtain)
        const after = await state()
        assert.deepEqual(after.orders, [{ ...pending.orders[0], endTime: -1 }, ...before.orders.slice(1)])
        assert.equal(after.gems, before.gems - 3)
        assert.deepEqual(after.store, before.store)
        ctx.metric('orders', after.orders.length)
        ctx.metric('refresh-gems', before.gems - after.gems)
        await ctx.capture('refreshed')
        await click(root + 'CloseBtn')
        await panel('RarbageStationPre', false)
    }

    // 养殖和种植共用空闲、生产中、成熟、普通收取四个检查点。
    async function harvest(ctx, key, index, item, label, fee, start, speed, collect) {
        const slot = async () => (await read(key)).data[index]
        assert.equal((await slot()).state, 0)
        const before = await state()
        await start()
        const growing = await slot()
        assert.equal(growing.itemId, item)
        assert.equal(growing.itemNum, 1)
        assert.equal(growing.state, 1)
        assert.equal((await state()).cash, before.cash - fee)
        ctx.metric(label + '-cost', fee)
        await ctx.capture(label + '-growing')
        const accelerate = (await slot()).state === 1
        if (accelerate) await speed()
        assert.equal((await slot()).state, 2)
        await ctx.capture(label + '-ready')
        await collect()
        assert.equal((await slot()).state, 0)
        const after = await state()
        assert.equal(after.gems, before.gems - Number(accelerate))
        const gained = after.store[item] - (before.store[item] ?? 0)
        assert.equal(gained, 1)
        ctx.metric(label, gained)
        ctx.metric(label + '-gems', before.gems - after.gems)
    }

    async function feed(ctx, isFish) {
        const name = isFish ? 'FishPre' : 'FarmPre'
        const base = 'UIAddNode/' + name + '/'
        const path = base + (isFish ? 'DiBan/Zhong/state' : 'DiBan/DiKuang/Status')
        await click(isFish ? pond : 'UIMap/farm/children0/Btn')
        await panel(name)
        await harvest(ctx, isFish ? 'Fish_Data' : 'Farm_Data', 0, isFish ? carp : egg,
            isFish ? 'carp' : 'egg', isFish ? 16 : 9,
            () => click(path + (isFish ? '0/FeedingBtn' : '0/Feeding')),
            () => click(path + '1/node/GetNowGem'),
            () => click(path + '2/Receive'))
        await click(base + 'CloseTXT')
        await panel(name, false)
    }

    async function sow(ctx, kind, index, seed, item, label, key) {
        const target = { kind, index }
        // 气球在地图上方横穿种子和田地。等到其触摸区移开，避免误点视频奖励。
        const clear = () => page.waitForFunction(() => {
            const balloon = cc.find('Canvas/VideoRewards')
            return !balloon?.activeInHierarchy || Math.abs(balloon.x) > cc.winSize.width / 2 + balloon.width / 2
        }, null, { timeout: 30000 })
        const tapPlot = async () => {
            await clear()
            await tap((await locate(page, target)).plot)
            const ad = await page.evaluate(() => {
                const n = cc.find('Canvas/UIAddNode/BalloonRewardsPre')
                return n?.activeInHierarchy && n.opacity && n.y > -cc.winSize.height / 2
            })
            if (ad) {
                await click('UIAddNode/BalloonRewardsPre/DiBan/No')
                await panel('BalloonRewardsPre', false)
                await clear()
                await tap((await locate(page, target)).plot)
            }
        }
        await harvest(ctx, key, index, item, label, 0, async () => {
            await tapPlot()
            const { start, plot } = await locate(page, { ...target, seed })
            await ctx.capture(label + '-seeds')
            await clear()
            await dragPath(page, start, [plot], { steps: 24 })
            await page.waitForTimeout(650)
            if ((await locate(page, target)).menu) await tapPlot()
        }, async () => {
            await tapPlot()
            await click('UIAddNode/FeedFastMature/Kuang/ImmediateMaturity')
        }, tapPlot)
    }

    async function restore(ctx) {
        const before = await state()
        assert.equal(before.store[carp], 1)
        assert.equal(before.store[rose], 1)
        assert.deepEqual(before.buildings, { hens: 1, bus: 0, shop: 0, delivery: 0, orchard: 1,
            trash: 0, pond: 1, garden: 1, hall: ctx.index === 16 ? -1 : 0 })
        assert.equal(before.orders.length, 3)
        await reload(before)
        ctx.metric('reloads', 1)
        await ctx.capture('restored')
    }

    async function checkSoup() {
        const [queue, dishes] = await readSave(page, 'messHall_machiningData', 'messHall_itemsNum')
        assert.deepEqual(queue.data, [])
        const remaining = dishes[soup]
        assert.ok(Number.isInteger(remaining) && remaining >= 0 && remaining <= 3)
        // 只有这一批汤。若顾客已用餐，按原版材料单价和食堂倍率核对未领收益。
        const sold = 3 - remaining
        assert.ok(Math.abs(queue.profit - sold * (18 + 36) * 1.3 * 2) < 0.001)
        return { sold, remaining }
    }

    async function cook(ctx) {
        await build(ctx, 'hall', 'UIMap/ShiTang/Btn', 30000, 0, 2)
        await panel('MessHallStationPre')
        const root = 'UIAddNode/MessHallStationPre/DiBan/'
        await tap(await locate(page, { kind: 'soup' }))
        assert.equal(await page.evaluate(path => cc.find('Canvas/' + path).getComponent(cc.Label).string,
            root + 'Zhong/name_'), '西红柿鸡蛋汤')
        const before = await state()
        await ctx.capture('recipe')
        await click(root + 'Zhong/BtnProcessing')
        const queue = await read('messHall_machiningData')
        assert.equal(queue.ownNum, 3)
        assert.equal(queue.data.length, 1)
        const [batch] = queue.data
        assert.equal(batch.id, soup)
        assert.equal(batch.NUm, 3)
        assert.deepEqual(batch.cycle, [30])
        const after = await state()
        for (const id of [tomato, egg]) {
            assert.equal(before.store[id], 1)
            assert.equal(after.store[id] ?? 0, 0)
        }
        await ctx.capture('cooking')
        // 让游戏自然计时，等待加工队列清空。
        const deadline = Date.now() + 90000
        while ((await read('messHall_machiningData')).data.length) {
            assert.ok(Date.now() < deadline, '食堂未出餐')
            await page.waitForTimeout(500)
        }
        await checkSoup()
        await ctx.capture('served')
        await click(root + 'closeBtn')
        await panel('MessHallStationPre', false)
        await restore(ctx)
        const { remaining, sold } = await checkSoup()
        ctx.metric('portions', batch.NUm)
        ctx.metric('soup-stock', remaining)
        ctx.metric('sold', sold)
    }

    return {
        recycle,
        async fish(ctx) {
            await build(ctx, 'pond', pond, 20000, 1, 0)
            await feed(ctx, true)
        },
        async garden(ctx) {
            await build(ctx, 'garden', garden, 10000, 1, 0)
            await sow(ctx, 'flowers', 0, '玫瑰', rose, 'rose', 'Flowers_data')
        },
        restore,
        eggs: ctx => feed(ctx, false),
        crop: (ctx, name, id, label) => sow(ctx, 'farming', 2, name, id, label, 'Farming_data'),
        tomatoes: ctx => sow(ctx, 'farming', 2, '西红柿', tomato, 'tomato', 'Farming_data'),
        soup: cook
    }
}
