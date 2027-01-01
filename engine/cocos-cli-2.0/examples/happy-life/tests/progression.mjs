import assert from 'node:assert/strict'
import { enter, readSave } from './rounds.mjs'
import { production } from './production.mjs'

// 主房存档从 0 开始，面板显示 Lv.(MainRoomLevel + 1)。第 8 次升级才开放外出。
const housePrices = [0, 1600, 3600, 6400, 10000, 14400, 19600, 25600, 32400,
    40000, 48400, 57600, 67600, 78400, 90000, 102000, 115600, 129600, 144400, 160000, 174600, 193600]
const materials = ['material_MuCai', 'material_DaoCao', 'material_ShaZi']
const goOut = 'UIBtn/bottom/WaiChu'
const upgrade = 'UIAddNode/UpgradeBuildingPre/DiBan/UpBtn'
const buy = 'UIAddNode/BuildPurchasePre/DiBan/purchaseBtn'

async function state(page) {
    const [master, store, farm, orchard, fields, truck, energy, fish, garden, trash] = await readSave(page,
        'MasterData', 'StorageRoomList', 'Farm_Data', 'Orchard_data', 'Farming_data', 'GoOut_DSata', 'Energy',
        'Fish_Data', 'Flowers_data', 'rarbageStation_Data')
    return {
        house: master.MainRoomLevel, cash: master.GameCash, gems: master.GameGem, fields: fields.count,
        buildings: { hens: farm.own[0], shop: master.CanteenLevel, bus: master.transitStationLevel,
            delivery: master.deliverGoodsLevel, orchard: orchard.count ?? 0,
            trash: master.rarbageStationLevel, pond: fish.count ?? 0, garden: garden.count ?? 0,
            hall: master.messHallStationLevel },
        orders: trash.order,
        store, cargo: truck.get, energy: energy.Existing
    }
}

// 体力按真实时间恢复，回家时会刷新下次的卖货清单。只核对应该保持不变的存档。
function stable({ energy, ...rest }) { return rest }
function debit(before, after, price, units) {
    assert.equal(after.cash, before.cash - price, '现金扣除不符')
    for (const key of materials) assert.equal(after.store[key], before.store[key] - units, key)
}

export function progression(page, web, tutorial, count, scenario) {
    const ui = web.createUI()
    const click = async path => {
        await ui.click(page, path)
        // 原游戏对连续点击有 0.3 秒冷却，弹窗还会播放缩放动画。
        await page.waitForTimeout(650)
    }
    const panel = async (name, visible = true) => {
        await page.waitForFunction(([name, visible]) => {
            const n = cc.find('Canvas/UIAddNode/' + name)
            return !!(n?.activeInHierarchy && n.opacity > 0 && n.y > -cc.winSize.height / 2) === visible
        }, [name, visible], { timeout: 8000 })
    }
    const confirm = async () => {
        await page.waitForFunction(() => cc.find('Popup/DiBan/state1/Yes')?.activeInHierarchy &&
            !cc.find('Popup/PingBiCeng').activeInHierarchy)
        await web.createUI('Popup').click(page, 'DiBan/state1/Yes')
        await page.waitForTimeout(750)
    }
    async function locked(path, displayLevel, capture) {
        const before = await state(page)
        await click(path)
        await page.waitForFunction(level => cc.director.getScene().children.some(n =>
            n.name === 'FloatLabel' && n.getComponent(cc.Label).string === '主房' + level + '级解锁'),
            displayLevel, { timeout: 3000 })
        assert.deepEqual(stable(await state(page)), stable(before))
        await capture('locked-lv' + displayLevel)
    }

    async function raise({ index, capture, metric }) {
        const before = await state(page)
        await click('UIMap/ZhuFang/region')
        await panel('MainRoomPre')
        assert.equal(await page.evaluate(() => cc.find('Canvas/UIAddNode/MainRoomPre/DiBan/shang/Level')
            .getComponent(cc.Label).string), 'Lv.' + index)
        await capture('upgrade')
        await click('UIAddNode/MainRoomPre/DiBan/UpBtn')
        await panel('MainRoomPre', false)
        const after = await state(page)
        assert.equal(after.house, index)
        debit(before, after, housePrices[index], index)
        metric('house-cost', housePrices[index])
    }

    async function build(ctx, key, target, price, expected, units) {
        const before = await state(page)
        const room = units ? 'UpgradeBuildingPre' : 'BuildPurchasePre'
        await click(target)
        await panel(room)
        if (key === 'bus') {
            // 先申请建小卖部，缺少公交站时应拒绝扣款，确认后转向公交站。
            await click(upgrade)
            assert.deepEqual(stable(await state(page)), stable(before))
            await ctx.capture('requires-bus')
            await confirm()
        }
        await ctx.capture(key + '-price')
        await click(units ? upgrade : buy)
        await panel(room, false)
        const after = await state(page)
        assert.equal(after.buildings[key], before.buildings[key] + 1)
        debit(before, after, price, units)
        assert.equal(after.buildings[key], expected)
        ctx.metric(key + '-cost', price)
        if (key === 'shop' || key === 'delivery') {
            const menu = key === 'shop' ? 'CanteenPre' : 'DeliverGoodsPre'
            await panel(menu)
            await ctx.capture(key)
            await click('UIAddNode/' + menu + (key === 'shop' ? '/DiBan/closeBtn' : '/CloseTXT'))
            await panel(menu, false)
        }
    }

    async function reload(before) {
        await web.checkpoint({ before, read: () => state(page), select: stable, transition: async () => {
            await page.reload({ timeout: 90000 })
            await enter(page, web)
        } })
        assert.equal(await page.evaluate(() => cc.director.getScene().name), 'scene_Game')
        // 已完成引导的存档可能根本不实例化 Guide 节点。
        assert.equal(await page.evaluate(() => !!cc.find('Canvas/Guide')?.activeInHierarchy), false)
    }

    async function depart(ctx) {
        const before = await state(page)
        assert.deepEqual(before.buildings, { hens: 1, bus: 0, shop: 0, delivery: 0, orchard: 1,
            trash: -1, pond: 0, garden: 0, hall: -1 })
        await click(goOut)
        await panel('goOut1Pre')
        await ctx.capture('departure')
        await click('UIAddNode/goOut1Pre/DiBan/Zhong/Btn_ChuFa')
        // 新档的订单原料不足，使用游戏提供的“仍然出发”选项。
        await confirm()
        await page.waitForFunction(() => cc.director.getScene()?.name === 'scene_GoOut' &&
            cc.find('Canvas/Bottom/GuangJie')?.activeInHierarchy)
        const after = await state(page)
        assert.deepEqual(stable(after), stable(before))
        assert.equal(after.energy, before.energy - 5)
        assert.equal(after.cargo.Mounted, 0)
        ctx.metric('energy-spent', before.energy - after.energy)
        await ctx.capture('market')
    }

    async function trade(ctx) {
        // 事件随机生成，原有“出售”订单库存不足时选择离开，遇到采购订单再交易。
        let offer
        for (let stop = 1; stop <= 12; stop++) {
            await click('Bottom/GuangJie')
            await page.waitForFunction(() => cc.find('Canvas/EventNode')?.activeInHierarchy ||
                cc.director.getScene()?.name === 'scene_Game', null, { timeout: 60000 })
            offer = await page.evaluate(() => {
                const game = cc.find('Canvas').getComponent('scene_GoOut')
                if (!game) return null
                return { type: game.EventType[game._Steps], ...game.orderData }
            })
            assert.ok(offer, '外出路线没有采购事件')
            if (offer.type !== 4) break
            await ctx.capture('vendor-' + stop)
            await click('EventNode/BtnNode/BtnGiveUp')
            await ui.wait(page, 'Bottom/GuangJie')
        }
        assert.ok([0, 3].includes(offer.type) && offer.profit > 0)
        const goods = Object.assign({}, ...offer.data)
        const count = Object.values(goods).reduce((sum, n) => sum + n, 0)
        assert.equal(Object.keys(goods).length, 4)
        const before = await state(page)
        assert.ok(count > 0 && count <= before.cargo.capacity)
        await ctx.capture('order')
        await click('EventNode/BtnNode/BtnGouMai')
        await ui.wait(page, 'Bottom/KuCun')
        const loaded = await state(page)
        const cargo = { ...before.cargo, Mounted: count, [offer.type === 3 ? 'rare' : 'other']: goods }
        assert.deepEqual(stable(loaded), { ...stable(before), cash: before.cash - offer.profit, cargo })
        ctx.metric('event-type', offer.type)
        ctx.metric('order-cost', offer.profit)
        ctx.metric('cargo', count)
        await click('Bottom/KuCun')
        await ui.wait(page, 'addNode/goOutStockPre/CloseTXT')
        await ctx.capture('stock')
        await click('addNode/goOutStockPre/CloseTXT')
        await ui.wait(page, 'addNode/goOutStockPre', false)
        await click('Bottom/HuiJia')
        await page.waitForFunction(() => cc.director.getScene()?.name === 'scene_Game')
        await panel('goOut2Pre')
        assert.deepEqual(stable(await state(page)), stable(loaded), '返程后车载货物或经营数据不符')
        await ctx.capture('return')
        await reload(loaded)
        await click(goOut)
        await panel('goOut2Pre')
        await ctx.capture('restored-cargo')
        await click('UIAddNode/goOut2Pre/DiBan/Btn/uninstall')
        await panel('goOut1Pre')
        const delivered = await state(page)
        const store = { ...loaded.store }
        for (const [item, n] of Object.entries(goods)) store[item] = (store[item] || 0) + n
        assert.deepEqual(stable(delivered), { ...stable(loaded), cargo: before.cargo, store }, '卸货后库存不符')
        await reload(delivered)
        ctx.metric('unloaded', count)
        ctx.metric('remaining-cargo', delivered.cargo.Mounted)
        ctx.metric('reloads', 2)
        return delivered
    }

    // 每一轮以本次主房升级为目标，保持同一页面和同一份新档。
    const business = production({ page, click, panel, build, reload, state: () => state(page) })
    let actions, finalState
    return {
        ...tutorial, repeat: false, scenario,
        timeoutMs: scenario === 'market' ? 1500000 : tutorial.timeoutMs,
        ...(count === 21 && { async soak(ctx) {
            const { operate } = await import('./operations.mjs')
            return operate({ ...ctx, click, panel, web, state: () => state(page), reload })
        } }),
        async open(ctx) {
            if (ctx.index === 1) assert.equal(await tutorial.open(ctx), true)
            const { house } = await state(page)
            actions = [['upgrade', raise]]
            const add = (name, fn) => actions.push([name, fn])
            switch (ctx.index) {
                case 2:
                    add('hens', c => build(c, 'hens', 'UIMap/farm/children0/Btn', 5000, 1, 0))
                    break
                case 3:
                    add('locked-shop', c => locked('UIMap/XiaoMaiBu/Btn', 5, c.capture))
                    break
                case 4:
                    add('bus', c => build(c, 'bus', 'UIMap/XiaoMaiBu/Btn', 9000, 0, 1))
                    add('shop', c => build(c, 'shop', 'UIMap/XiaoMaiBu/Btn', 24000, 0, 2))
                    break
                case 6:
                    add('locked-delivery', c => locked('UIMap/YunShuZhan/Btn', 8, c.capture))
                    break
                case 7:
                    add('delivery', c => build(c, 'delivery', 'UIMap/YunShuZhan/Btn', 30000, 0, 2))
                    add('locked-outing', c => locked(goOut, 9, c.capture))
                    break
                case 8:
                    add('orchard', c => build(c, 'orchard', 'UIMap/orchard/children/Btn', 1000, 1, 0))
                    if (scenario === 'market') {
                        add('market', async c => {
                            const { market } = await import('./market.mjs')
                            finalState = await market({ page, ctx: c, click, panel, depart, reload, business,
                                state: () => state(page) })
                        })
                        break
                    }
                    add('depart', depart)
                    add('trade-return', async c => { finalState = await trade(c) })
                    if (count > 8) add('locked-trash', c => locked('UIMap/LaJiZhan/Btn', 10, c.capture))
                    break
                case 9:
                    add('recycle', business.recycle)
                    break
                case 12:
                    add('fish', business.fish)
                    break
                case 16:
                    add('garden', business.garden)
                    add('locked-hall', c => locked('UIMap/ShiTang/Btn', 22, c.capture))
                    add('restore', business.restore)
                    break
                case 17:
                    add('eggs', business.eggs)
                    break
                case 18:
                    add('tomatoes', business.tomatoes)
                    break
                case 21:
                    add('soup', business.soup)
                    break
            }
            return house + 1
        },
        async guide(ctx) {
            if (ctx.index === 1) return tutorial.guide(ctx)
        },
        async step(ctx) {
            if (ctx.index === 1) return tutorial.step(ctx)
            const action = actions.shift()
            if (!action) return null
            await action[1](ctx)
            return action[0]
        },
        async settle(ctx) {
            if (ctx.index === 1) assert.equal((await tutorial.settle(ctx)).ok, true)
            const data = await state(page)
            assert.equal(data.house, ctx.index)
            assert.equal(data.fields, 3)
            if (ctx.index === 8) {
                assert.deepEqual(stable(data), stable(finalState))
                assert.equal(data.cargo.Mounted, 0)
            }
            ctx.metric('house', data.house)
            ctx.metric('cash', data.cash)
            return { ok: true, passed: data.house, next: data.house + 1 }
        }
    }
}
