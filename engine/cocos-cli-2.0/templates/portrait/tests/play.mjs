import assert from 'node:assert/strict'

function count(page, n) {
    return page.waitForFunction(value =>
        cc.find('Canvas/Board/Count').getComponent(cc.Label).string === value + ' / 7', n)
}

export async function play({ page, control, capture, mode, web }) {
    const { click } = web.createUI('Canvas/Board')
    const [backend] = await Promise.all([web.ready(page, mode), web.ready(control, mode)])
    await count(page, 0)
    const landscape = await page.evaluate(() => cc.find('Canvas/Board').width > cc.find('Canvas/Board').height)
    await capture('start')
    await click(page, 'Stars/Star0')
    await count(page, 1)
    await click(page, 'Stars/Star0')
    for (let i = 1; i < 7; i++) {
        await click(page, 'Stars/Star' + i)
        await count(page, i + 1)
    }
    assert.equal(await page.evaluate(() => cc.find('Canvas/Board/Hint').getComponent(cc.Label).string), '七星已点亮！')
    await page.waitForFunction(() => cc.find('Canvas/Board/Stars').children.every(node =>
        node.scale === 1 && node.getChildByName('Glow').active))
    await capture('complete')
    await count(control, 0)
    async function resize(width, height) {
        await page.setViewportSize({ width, height })
        await page.waitForFunction(([w,h]) => {
            const frame = cc.view.getFrameSize()
            return Math.abs(frame.width-w)<2 && Math.abs(frame.height-h)<2
        }, [landscape ? width : Math.min(width, height * 0.56222), height])
    }
    await resize(900, 600)
    await click(page, 'Restart')
    await count(page, 0)
    if (landscape) {
        await resize(1280, 560)
        await click(page, 'Stars/Star0')
        await count(page, 1)
        await capture('wide')
        await click(page, 'Restart')
        await count(page, 0)
    }
    await resize(390, 844)
    await click(page, 'Stars/Star6')
    await count(page, 1)
    await capture('tall')
    return { backend, landscape, completed: 7, reset: true, idle: 0 }
}
