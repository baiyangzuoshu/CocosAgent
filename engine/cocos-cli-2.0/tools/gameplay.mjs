// 浏览器测试的共享操作。路径、业务字段与存档格式由游戏适配器提供。
import assert from 'node:assert/strict'

export async function dragPath(page, start, points, { hold = 0, release = 0, steps, spacing = 12 } = {}) {
    assert.ok(points.length && spacing > 0 && (!steps || Number.isSafeInteger(steps) && steps > 0))
    for (const p of [start, ...points]) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), '坐标无效')
    let prev = start
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    try {
        if (hold) await page.waitForTimeout(hold)
        for (const p of points) {
            const distance = Math.hypot(p.x - prev.x, p.y - prev.y)
            await page.mouse.move(p.x, p.y, { steps: steps ?? Math.max(4, Math.ceil(distance / spacing)) })
            prev = p
        }
        if (release) await page.waitForTimeout(release)
    } finally {
        await page.mouse.up()
    }
}

export async function readStorage(page, keys, { suffix = '', encoding = 'json' } = {}) {
    assert.ok(['json', 'base64-json'].includes(encoding))
    return page.evaluate(({ keys, suffix, encoding }) => keys.map(name => {
        const encoded = encoding === 'base64-json'
        const key = name + suffix
        const bytes = localStorage.getItem(encoded ? btoa(JSON.stringify(key)) : key)
        if (bytes === null) return null
        const text = encoded ? new TextDecoder().decode(Uint8Array.from(atob(bytes), c => c.charCodeAt(0))) : bytes
        return JSON.parse(text)
    }), { keys, suffix, encoding })
}

// 投影只保留跨场景不应变化的字段。结构比较在 Node 中执行，调用方决定是否保存数值摘要。
export async function checkpoint({ read, transition, select = value => value, before }) {
    const expected = structuredClone(select(before ?? await read()))
    await transition()
    const after = await read()
    assert.deepEqual(select(after), expected, '场景切换或读档后状态不一致')
    return after
}

export function stageRecords(limit, create) {
    const stages = new Map()
    return stage => {
        if (!Number.isSafeInteger(stage) || stage < 1 || stage > limit) throw Error('关卡超出范围')
        if (!stages.has(stage)) stages.set(stage, create(stage))
        return stages.get(stage)
    }
}

// 兼容“本关、下一关”型服务端回执。缺字段、重发或关卡错位都不能以胜利面板替代。
export function settleOnce(record, { won, passed, next }) {
    assert.ok(record.open && record.submitted && !record.result, '缺少开局、提交或重复结算')
    assert.equal(passed, record.stage, '结算关卡不符')
    if (won) assert.equal(next, passed + 1, '下一关不符')
    return record.result = { ok: won === true, passed, next }
}
