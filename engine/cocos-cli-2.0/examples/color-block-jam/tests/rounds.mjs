import { stageRecords, settleOnce } from '../../../tools/web-test.mjs'
// 适配器只负责本游戏的界面、协议和走法。命令行入口使用本地回包。
import { api, base, click, login, waitUI } from './session.mjs'
import { layout, localResponses, tutorial } from './fixtures.mjs'
import { plan, signature, slide, snapshot } from './slider.mjs'

export function records(limit) {
    return stageRecords(limit, stage => ({ stage, drags: 0, eliminations: 0, tools: [] }))
}

export function observe(r, key, data) {
    if (key === 'stage/playtest') {
        if (r.open || r.stage !== data.stage) throw Error('重复开局或关卡不符')
        r.open = true
    }
    if (key === 'stage/op') r.operation = true
    if (key === 'stage/eliminate') r.eliminations++
    if (key === 'stage/use' || key === 'stage/use2') r.tools.push(key)
    if (key === 'stage/result') {
        settleOnce(r, { won: data.win === 1 && data.cheat !== 1, passed: data.stage_id, next: data.next_id })
    }
}

// 轮换 1 至 4 个红块。第 5、35 关的手势控制器会按指定 ID 查找目标块。
function practice(stage) {
    const map = tutorial()
    const first = map.blockData.at(-1)
    first.id = ({ 5: 9126, 35: 2466 })[stage] ?? 0
    const positions = layout().blockData.filter(b => b.name === 'box1' && b.pos.x === first.pos.x)
    for (const b of positions.slice(1, 1 + (stage - 1) % 4)) {
        map.blockData.push({ ...first, id: b.id, pos: b.pos })
    }
    return map
}

export async function rounds({ page, web, count }) {
    const record = records(count)
    // 重复使用原 31 号布局缩减出的教学盘。仅验证操作与进度流转。
    const respond = localResponses({ stage: 1, map: practice, supplies: true })
    let current = 0, failure
    await web.mockPost(page, api, (key, body) => {
        try {
            const reply = respond(key, body)
            if (reply?.code !== 200) throw Error('本地回包不匹配')
            if (key === 'stage/playtest') {
                const expected = current ? record(current).result?.next : 1
                if (body.param.id !== expected) throw Error('开局顺序不符')
                current = expected
            }
            if (current) {
                const r = record(current)
                if (key === 'stage/result') r.submitted = true
                observe(r, key, reply.data)
            }
            return reply
        } catch (err) {
            failure = err.message
            return undefined
        }
    })
    await login(page)
    await waitUI(page, 'UIGame')
    return battle(page, record, () => failure)
}

export async function panels(page) {
    return page.evaluate(b => cc.find(b.slice(0, -1))?.children.filter(n => n.activeInHierarchy)
        .map(n => n.name).filter(n => /^UI\w+$/.test(n)) || [], base)
}

export function battle(page, record, stop) {
    const wait = ms => page.waitForTimeout(ms)
    const shown = path => page.evaluate(k => !!cc.find(k)?.activeInHierarchy, base + path)
    async function press(path, ms = 600) {
        if (!await shown(path)) return false
        await click(page, path)
        await wait(ms)
        return true
    }
    async function until(condition, message, timeout = 10000) {
        const deadline = Date.now() + timeout
        do {
            if (stop()) throw Error(stop())
            if (await condition()) return
            await wait(160)
        } while (Date.now() < deadline)
        throw Error(message)
    }
    const popups = ['UIGameJIZHIUnlock/cancleBtn', 'UIGameBlockUnlock/bg/cancleBtn', 'UIGameUnlock/bg/closeBtn']
    const skills = ['timeBtn', 'rocketBtn', 'cleanBtn', 'colorBtn']
    async function guide({ stage }) {
        const active = await panels(page)
        const popup = popups.find(v => active.includes(v.split('/')[0]))
        if (popup) return { name: 'unlock', handle: async () => {
            if (!await press(popup, 850)) throw Error('找不到机关提示关闭按钮')
        } }
        if (await shown('UIGame/new')) return { name: 'drag', handle: () => press('UIGame/new', 440) }
        const root = 'UIGame/bottomBtn/guide/'
        if (!await shown(root + 'mask')) return
        const index = [8, 10, 12, 16].indexOf(stage)
        if (index < 0) throw Error('未知教学')
        return { name: ['freeze', 'rocket', 'hammer', 'vacuum'][index], handle: async () => {
            await press(root + 'bg' + (index + 2) + '/cancleBtn')
            if (!await press(root + 'bag/' + skills[index], 1300)) throw Error('道具引导未进入下一步')
            if (index > 0) await press('UIGame/bottomBtn/tip_bgnew' + (index + 2) + '/closeBtn')
        } }
    }
    async function advance(ctx) {
        const active = await panels(page)
        if (active.includes('UIWin')) {
            const ad = await page.evaluate(b => cc.find(b + 'UIWin')._components.some(c => c.typeAD === 1), base)
            if (ad) throw Error('需要广告，停止')
            if (!await press('UIWin/bg/battleBtn', 1100) && !await press('UIWin/bg3/battleBtn', 1100))
                throw Error('未找到继续按钮')
        } else if (active.includes('UIMain') && !active.includes('UIGameBagSelect')) {
            await press('UIMain/bottom/startBtn', 1300)
        }
        if (await shown('UIGameBagSelect')) {
            await wait(420)
            const clock = 'UIGameBagSelect/bg2/guide18/timeBtn'
            if (await shown(clock)) await ctx.guide('clock', () => press(clock, 700))
            else await ctx.capture('bag')
            for (const btn of ['bg2/guideStart/useBtn', 'bg2/useBtn', 'bg/useBtn']) {
                if (await press('UIGameBagSelect/' + btn, 1200)) break
            }
        }
    }

    const tried = new Map()
    let idle, r
    async function open(ctx) {
        const { stage, metric } = ctx
        r = record(stage)
        tried.clear()
        idle = 0
        if (r.result && r.open) return r.stage // 交互暂停时服务器可能已经结算
        if (!r.open) await advance(ctx)
        await until(async () => {
            if (!r.open) return false
            const b = await snapshot(page)
            return b?.level === stage && b.boxes.length > 0 && !await shown('UIGameBagSelect')
        }, '未进入第 ' + stage + ' 关', 14000)
        await wait(1250)
        const initial = await snapshot(page)
        r.boxes ??= initial.boxes.length
        r.doors ??= initial.doors.length
        metric('boxes', r.boxes)
        metric('doors', r.doors)
        return initial.level
    }
    async function step({ stage }) {
        if (stop()) throw Error(stop())
        if (r.result || await shown('UIWin')) return null
        const b = await snapshot(page)
        if (!b || b.level !== stage) throw Error('当前关卡已变化')
        if (!b.boxes.length) return null
        if (b.locked) {
            await wait(160)
            return 'wait'
        }
        const key = signature(b)
        if (!tried.has(key)) tried.set(key, new Set())
        const avoid = tried.get(key)
        const move = plan(b, avoid)
        if (!move) {
            if (++idle > 2) throw Error('未找到下一步，剩余 ' + b.boxes.length + ' 块')
            await wait(620)
            return 'wait'
        }
        avoid.add(move.key)
        await slide(page, move)
        r.drags++
        await wait(move.exit ? 480 : 240)
        const next = await snapshot(page)
        if (next?.boxes.length && !r.result) {
            if (signature(next) !== key) {
                idle = 0
                if (next.boxes.length < b.boxes.length) tried.clear()
            } else {
                await wait(430)
                if (++idle >= 4) throw Error('输入后棋盘未变化')
            }
        }
        return 'drag'
    }
    async function settle({ metric }) {
        await until(async () => r.result && await shown('UIWin'), '等待胜利结算超时', 15000)
        await wait(1550)
        if (!r.open || !r.submitted || !r.operation || !r.eliminations) throw Error('缺少操作或提交回执')
        metric('eliminations', r.eliminations)
        metric('tools', r.tools.length)
        return r.result
    }
    const canCapture = async () => !await shown('UILogin')
    return { open, guide, step, settle, canCapture, maxSteps: 150 }
}
