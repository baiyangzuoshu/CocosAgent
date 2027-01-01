// 只在 Playwright 进程使用，不向游戏页面添加全局对象或调试接口。
import assert from 'node:assert/strict'
import { postEndpoint } from './protocol.mjs'
export { loginForm, connectTestServer } from './protocol.mjs'
export { dragPath, stageRecords, settleOnce, readStorage, checkpoint } from './gameplay.mjs'

async function waitForNode(page, path, visible, timeout) {
    try {
        await page.waitForFunction(([key, state]) => {
            const status = document.querySelector('#status')
            if (status?.dataset.error) throw new Error(status.textContent)
            if (!window.cc?.director?.getScene()) return false
            return key ? !!cc.find(key)?.activeInHierarchy === state : status?.hidden
        }, [path, visible], { timeout })
    } catch (error) {
        if (error.name !== 'TimeoutError') throw error
        const detail = await page.evaluate(key => {
            if (!window.cc?.director?.getScene()) return '场景未激活'
            if (!document.querySelector('#status')?.hidden) return '启动尚未结束'
            const count = performance.getEntriesByType('resource').length
            const state = cc.find(key)?.activeInHierarchy ? '已激活' : '缺失或未激活'
            return '场景已启动，节点' + state + '，浏览器记录的资源请求 ' + count
        }, path)
        throw new Error('等待' + (path || '首屏') + (visible ? '显示' : '隐藏') + '超时 · ' + detail, { cause: error })
    }
}

export async function ready(page, mode, firstView, timeout = 45000) {
    await waitForNode(page, '', true, timeout)
    if (firstView) await waitForNode(page, firstView, true, timeout)
    const actual = await page.evaluate(() => {
        if (window.__COCOS_BRIDGE__) throw new Error('发布包残留开发入口')
        return cc.game.renderType === cc.game.RENDER_TYPE_WEBGL ? 'webgl' : 'canvas'
    })
    if (mode && mode !== 'offline') assert.equal(actual, mode)
    return actual
}

export function createUI(root = 'Canvas') {
    const path = name => [root.replace(/\/$/, ''), name].filter(Boolean).join('/')
    function wait(page, name, visible = true) {
        return waitForNode(page, path(name), visible)
    }
    async function point(page, name) {
        await wait(page, name)
        return page.evaluate(key => {
            const node = cc.find(key)
            const world = node.convertToWorldSpaceAR(cc.v2())
            const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
            const canvas = cc.game.canvas
            const box = canvas.getBoundingClientRect(), vp = cc.view.getViewportRect()
            return {
                x: box.left + (p.x * cc.view.getScaleX() + vp.x) * box.width / canvas.width,
                y: box.bottom - (p.y * cc.view.getScaleY() + vp.y) * box.height / canvas.height
            }
        }, path(name))
    }
    async function click(page, name) {
        const p = await point(page, name)
        await page.mouse.click(p.x, p.y)
    }
    return { wait, point, click }
}

// loader 在页面上下文返回按键加载视图的函数。只将名称和计数带回 Node。
export async function inspectViews(page, expected, loader, options) {
    const load = await page.evaluateHandle(loader, options)
    try {
        const actual = await page.evaluate(async ({ keys, load }) => {
            const counts = []
            const count = node => node.children.reduce((n, child) => n + count(child), 1)
            for (const key of keys) {
                const root = cc.instantiate(await load(key))
                try { counts.push({ key, name: root.name, count: count(root) }) }
                finally { root.destroy() }
            }
            return counts
        }, { keys: expected.map(item => item.key), load })
        assert.deepEqual(actual, expected)
        return { views: actual.length, nodes: actual.reduce((n, view) => n + view.count, 0) }
    } finally {
        await load.dispose()
    }
}

// 按来源和完整目录前缀拦截 JSON 接口，只记录相对路径。未知接口和方法不转发。
export async function mockPost(page, endpoint, respond) {
    const keyOf = postEndpoint(endpoint)
    const calls = []
    await page.route(u => keyOf(u) !== null, async route => {
        const req = route.request()
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS',
            'access-control-allow-headers': 'content-type' }
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
        if (req.method() !== 'POST') return route.fulfill({ status: 405, headers })
        const key = keyOf(req.url())
        calls.push(key)
        let body
        try { body = req.postDataJSON() }
        catch { return route.fulfill({ status: 400, headers }) }
        const result = await respond(key, body)
        if (result === undefined) return route.fulfill({ status: 400, headers })
        return route.fulfill({ headers, json: result })
    })
    return calls
}
