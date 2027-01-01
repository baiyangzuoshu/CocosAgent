import { loginForm } from '../../../tools/web-test.mjs'
import { createUI } from '../../../tools/web-test.mjs'
import assert from 'node:assert/strict'

export const endpoint = 'https://hlddzcptest.huanle.qq.com/koigame/linkup/'
export const viewport = { width: 375, height: 667 }
export const base = 'Canvas/UIRoot/RootCanvas/MiddlePanel/'

export const { wait: screen, click } = createUI(base)

export async function login(page, name) {
    const form = base + 'UILogin/'
    return loginForm(page, { endpoint, name, button: form + 'loginBtn', account: form + 'user/New EditBox',
        address: form + 'address/New EditBox', submit: () => click(page, 'UILogin/loginBtn') })
}
export async function start(page, stage) {
    await screen(page, 'UIMain')
    await screen(page, 'UIMain/touch', false)
    await page.evaluate(([base, id]) => {
        cc.find(base + 'UIMain/gk/EditBox').getComponent(cc.EditBox).string = String(id)
    }, [base, stage])
    await click(page, 'UIMain/bottom/startBtn')
    await screen(page, 'UIGame')
}
export async function tiles(page) {
    return page.evaluate(base => {
        const result = []
        const game = cc.find(base + 'UIGame')
        if (!game) return result
        const rect = cc.game.canvas.getBoundingClientRect()
        const vp = cc.view.getViewportRect()
        function visit(n) {
            const tile = n._components.find(c => typeof c.getBaseData === 'function' && c.baseData)
            if (tile && tile.isVisible && tile.baseData.id > 0 && tile.baseData.id < 1000) {
                const v = n.convertToWorldSpaceAR(cc.v2())
                result.push({ row: tile.baseData.x, col: tile.baseData.y, id: tile.baseData.id, type: tile.baseData.type,
                    x: rect.left + (v.x * cc.view.getScaleX() + vp.x) * rect.width / cc.game.canvas.width,
                    y: rect.bottom - (v.y * cc.view.getScaleY() + vp.y) * rect.height / cc.game.canvas.height })
            }
            for (const child of n.children) visit(child)
        }
        visit(game)
        return result
    }, base)
}
export async function clickPair(page, row, col, row2, col2) {
    const board = await tiles(page)
    const a = board.find(t => t.row === row && t.col === col)
    const b = board.find(t => t.row === row2 && t.col === col2)
    assert.ok(a && b && a.id === b.id, '棋盘与首关预置牌不一致')
    await page.mouse.click(a.x, a.y)
    await page.waitForTimeout(110)
    await page.mouse.click(b.x, b.y)
    return board.length
}
export async function pair(page, row, col, row2, col2) {
    const before = await clickPair(page, row, col, row2, col2)
    for (let i = 0; i < 35; i++) {
        await page.waitForTimeout(110)
        if ((await tiles(page)).length === before - 2) return before - 2
    }
    throw new Error('点击后未消除 ' + [row, col, row2, col2].join(',') + '，剩余 ' + (await tiles(page)).length)
}

export const moves = [[2,0,2,3], [2,1,5,0], [3,2,4,4], [4,1,2,4], [4,2,5,2], [5,3,5,5], [2,2,6,3]]
