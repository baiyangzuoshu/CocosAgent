// 横竖屏共用。此游戏只有一块棋盘，逐局重置，按真实界面验证点亮和完成。
export function rounds({ page, web }) {
    const ui = web.createUI('Canvas/Board')
    const waitCount = n => page.waitForFunction(expected =>
        cc.find('Canvas/Board/Count')?.getComponent(cc.Label).string === expected + ' / 7', n)
    let lit
    return {
        repeat: true,
        async open({ index }) {
            if (index > 1) await ui.click(page, 'Restart')
            await waitCount(0)
            lit = 0
            return true
        },
        async step() {
            if (lit === 7) return null
            await ui.click(page, 'Stars/Star' + lit)
            await waitCount(++lit)
            return 'click'
        },
        async settle({ metric }) {
            await page.waitForFunction(() => cc.find('Canvas/Board/Stars').children.every(n =>
                n.scale === 1 && n.getChildByName('Glow').active))
            metric('stars', lit)
            const hint = await page.evaluate(() => cc.find('Canvas/Board/Hint').getComponent(cc.Label).string)
            return { ok: hint === '七星已点亮！' }
        }
    }
}
