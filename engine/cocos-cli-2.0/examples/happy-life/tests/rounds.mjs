import { dragPath, readStorage } from '../../../tools/web-test.mjs'
import assert from 'node:assert/strict'

export async function readSave(page, ...keys) {
    const rows = await readStorage(page, keys, { encoding: 'base64-json', suffix: '_LaoWangHappy' })
    return rows.map(row => row ?? {})
}

export async function readProgress(page) {
    const [master, field, store] = await readSave(page, 'MasterData', 'Farming_data', 'StorageRoomList')
    return { cash: master.GameCash, house: master.MainRoomLevel, fields: field.count,
        planted: field.data?.map(d => d.state), wheat: store.farming_XiaoMai }
}

// 重名地块与种子不能仅靠 cc.find 定位。取实际节点中心，输入仍交给浏览器鼠标。
export async function locate(page, query) {
    return page.evaluate(query => {
        function center(node) {
            const world = node.convertToWorldSpaceAR(cc.v2((.5-node.anchorX)*node.width,(.5-node.anchorY)*node.height))
            const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
            const canvas = cc.game.canvas, rect = canvas.getBoundingClientRect(), vp = cc.view.getViewportRect()
            return { x: rect.left+(p.x*cc.view.getScaleX()+vp.x)*rect.width/canvas.width,
                y: rect.bottom-(p.y*cc.view.getScaleY()+vp.y)*rect.height/canvas.height }
        }
        if (query?.path) {
            const node = cc.find('Canvas/' + query.path).children[query.index]
            const target = query.child ? cc.find(query.child, node) : node
            if (!target?.activeInHierarchy) throw Error('节点未显示 ' + query.path)
            return center(target)
        }
        if (query?.kind === 'soup') {
            return center(cc.find('Canvas/UIAddNode/MessHallStationPre/DiBan/Xia/Btnlist').children[3])
        }
        if (query) {
            const { kind, index, seed } = query
            const area = cc.find('Canvas/UIMap/' + kind)
            const plot = center(area.children[index].getChildByName('Btn'))
            const menu = area.getComponent('V_' + kind).seedList
            if (!seed) return { plot, menu: menu.node.activeInHierarchy }
            const row = menu.ListNode.children.find(n => n.activeInHierarchy &&
                n.getChildByName('name_').getComponent(cc.Label).string === seed)
            if (!row) throw Error('未找到种子 ' + seed)
            return { plot, start: center(row.getChildByName('Btn')) }
        }
        const g = cc.find('Canvas/Guide')?.getComponent('GuideMask')
        if (!g?.node.activeInHierarchy) return null
        const step = g.Steps
        if (step < 0) return { wait: true, step }
        const farmer = cc.find('Canvas/UIMap/farming')
        const plots = () => farmer.children.slice(0,3).map(n => center(n.getChildByName('Btn')))
        const seed = farmer.getComponent('V_farming')?.seedList
        if (seed?.node.activeInHierarchy && step === 8)
            return { step, name: 'sow', points: [center(seed.ListNode.children[0].getChildByName('Btn')), ...plots().slice(1)] }
        if (g.TipsBox.activeInHierarchy) return { step, name: 'dialog', complete: g.countStatus, points: [center(g.TipsBox)] }
        if (!g.Hole.activeInHierarchy || g.MaskNode.activeInHierarchy) return { wait: true, step }
        if (step === 15) return { step, name: 'harvest', points: plots() }
        return { step, name: 'target', points: [center(g.Hole)] }
    }, query)
}

export async function enter(page, web) {
    await web.ready(page, undefined, undefined, 120000)
    await page.waitForFunction(() => cc.director.getScene()?.name === 'scene_Load' && cc.find('Canvas/Node2/Button')?.activeInHierarchy,
        null, {timeout: 60000})
    await web.createUI().click(page, 'Node2/Button')
    await page.waitForFunction(() => cc.director.getScene()?.name === 'scene_Game' && cc.find('Canvas/UIMap/farming')?.activeInHierarchy)
    await page.waitForTimeout(900)
}

export async function rounds({ page, web, count, scenario, soakMinutes }) {
    assert.ok(soakMinutes === undefined || count === 21 && soakMinutes >= 30,
        '本项目需 --rounds 21 且 --soak 至少 30 分钟，以覆盖顾客用餐、自然收获和回收订单')
    assert.ok([1, 8, 16, 21].includes(count), '请指定 --rounds 1（引导）、8（外出）、16（花园）或 21（食堂）')
    assert.ok(!scenario || (scenario === 'market' && count === 8), 'market 路线需要 --rounds 8')
    const tutorial = newcomer(page, web)
    if (count === 1) return tutorial
    const { progression } = await import('./progression.mjs')
    return progression(page, web, tutorial, count, scenario)
}

function newcomer(page, web) {
    let initial, last = -1, lastAction
    const seen = new Set()
    let checkedAchievements = false
    return {
        repeat: true,
        timeoutMs: 420000,
        screenshotTimeoutMs: 30000,
        maxGuides: 90,
        async open() {
            await enter(page, web)
            initial = await readProgress(page)
            assert.equal(initial.fields, 1)
            return !!await locate(page)
        },
        async guide({ metric }) {
            const until = Date.now() + 12000
            while (Date.now() < until) {
                const info = await locate(page)
                if (!info) return
                const { step, name, complete, points } = info
                if (info.wait || last === step && name === lastAction) {
                    await page.waitForTimeout(140)
                    continue
                }
                return { name, handle: async () => {
                    if ([7, 9, 16, 26, 43, 48].includes(step)) {
                        const state = await readProgress(page)
                        if (step === 7) assert.equal(state.cash, initial.cash - 500)
                        if (step === 9) assert.ok(state.planted.every(x => x > 0))
                        if (step === 16) {
                            assert.equal(state.wheat, initial.wheat + 3)
                            metric('harvest', state.wheat - initial.wheat)
                        }
                        if (step === 26) assert.equal(state.wheat, initial.wheat + 1)
                        if (step === 43) assert.equal(state.cash, initial.cash - 500 + 1500)
                        if (step === 48) assert.ok(state.cash > initial.cash + 1000)
                    }
                    seen.add(step)
                    last = step
                    lastAction = name
                    const [p, ...rest] = points
                    if (rest.length) {
                        await dragPath(page, p, rest, { steps: 10 })
                    } else {
                        await page.mouse.click(p.x, p.y)
                        if (name === 'dialog' && !complete) {
                            await page.waitForTimeout(220)
                            const next = await locate(page)
                            if (next?.step === step && next.name === 'dialog') await page.mouse.click(p.x, p.y)
                        }
                    }
                    await page.waitForTimeout(name === 'dialog' ? 500 : 860)
                } }
            }
            throw Error('引导未推进 · ' + last + ' ' + lastAction)
        },
        async step({ capture, metric }) {
            if (checkedAchievements) return null
            const ui = web.createUI()
            const list = 'Canvas/UIAddNode/ChengJiuPre/DiBan/ScrollView/view/content'
            await page.waitForTimeout(650)
            await ui.click(page, 'UIBtn/bottom/ChengJiu')
            await page.waitForFunction(path => {
                const content = cc.find(path)
                const panel = cc.find('Canvas/UIAddNode/ChengJiuPre')?.getComponent('V_ChengJiuPre')
                return content?.activeInHierarchy && panel?.ndSv && content.childrenCount > 0 &&
                    content.childrenCount === panel.keyArr.length
            }, list)
            metric('achievements', await page.evaluate(path => cc.find(path).childrenCount, list))
            await page.waitForTimeout(600)
            await capture('achievements')
            await ui.click(page, 'UIAddNode/ChengJiuPre/CloseTXT')
            // 原版 CloseGamePrefab 缓存面板，移出屏幕并设为透明，active 保持不变。
            await page.waitForFunction(() => {
                const panel = cc.find('Canvas/UIAddNode/ChengJiuPre')
                return !panel?.activeInHierarchy || (panel.opacity === 0 && panel.y < -cc.winSize.height / 2)
            })
            checkedAchievements = true
            return 'achievements'
        },
        async settle({ metric, capture }) {
            const data = await readProgress(page)
            assert.equal(seen.size, 56)
            metric('guide-steps', seen.size)
            assert.equal(data.fields, 3)
            assert.equal(data.house, initial.house + 1)
            assert.ok(data.cash !== initial.cash)
            metric('fields', data.fields)
            metric('house', data.house)
            metric('cash', data.cash)
            await capture('business')
            await page.reload()
            await enter(page, web)
            const saved = await readProgress(page)
            metric('reloads', 1)
            assert.equal(saved.fields, data.fields)
            assert.equal(saved.house, data.house)
            assert.equal(saved.cash, data.cash)
            assert.equal(saved.wheat, data.wheat)
            return { ok: !await locate(page) }
        }
    }
}
