// 重复收集星光，逐次核对界面余额。修改游戏奖励时同步更新预期增量。
export function rounds({ page, web }) {
    const ui = web.createUI()
    const balance = () => page.evaluate(() => Number(cc.find('Canvas/Wallet/Balance').getComponent(cc.Label).string))
    let before, clicked
    return {
        repeat: true,
        async open({ index }) {
            await ui.wait(page, 'Collect')
            before = await balance()
            clicked = false
            return before === 100 + (index - 1) * 10
        },
        async step() {
            if (clicked) return null
            await ui.click(page, 'Collect')
            clicked = true
            return 'collect'
        },
        async settle({ metric }) {
            await ui.wait(page, 'FlyingStar', false)
            const after = await balance()
            metric('balance', after)
            return { ok: after === before + 10 }
        }
    }
}
