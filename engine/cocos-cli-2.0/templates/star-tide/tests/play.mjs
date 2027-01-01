import assert from 'node:assert/strict'

async function ready(page, scene) {
    await page.waitForFunction(name => document.querySelector('#status').dataset.error ||
        (document.querySelector('#status').hidden && cc.director.getScene()?.name === name), scene)
    assert.equal(await page.locator('#status').isVisible(), false, await page.locator('#status').textContent())
    const frame = await page.evaluate(() => cc.director.getTotalFrames())
    await page.waitForFunction(f => cc.director.getTotalFrames() > f + 1, frame)
}

async function balance(page) {
    return page.evaluate(() => Number((cc.find('Canvas/Wallet/Balance') ||
        cc.find('Canvas/Page/Balance')).getComponent(cc.Label).string))
}

async function click(page, target) {
    const [x, y] = await page.evaluate(id => {
        const node = cc.find('Canvas/' + id)
        if (!node?.activeInHierarchy) throw new Error('找不到按钮 ' + id)
        const world = node.convertToWorldSpaceAR(cc.v2())
        const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
        const view = cc.view, vp = view.getViewportRect(), dpr = view.getDevicePixelRatio()
        const rect = cc.game.canvas.getBoundingClientRect()
        return [rect.left + (p.x * view.getScaleX() + vp.x) / dpr,
            rect.bottom - (p.y * view.getScaleY() + vp.y) / dpr]
    }, target)
    await page.mouse.click(x, y)
}

export async function play({ mode, page, control, capture }) {
    await Promise.all([ready(page, 'Harbor'), ready(control, 'Harbor')])
    const info = await page.evaluate(() => {
        const gl = cc.game.renderType === cc.game.RENDER_TYPE_WEBGL
        return { version: cc.ENGINE_VERSION, editor: window.CC_EDITOR, preview: window.CC_PREVIEW,
            build: window.CC_BUILD, renderer: gl ? 'webgl' : 'canvas',
            draws: cc.renderer.drawCalls, glError: gl ? cc.game._renderContext.getError() : null,
            texture: cc.find('Canvas/Horizon').getComponent(cc.Sprite).spriteFrame.textureLoaded() }
    })
    assert.equal(info.version, '2.4.15')
    assert(info.build && !info.editor && !info.preview && info.texture)
    if (mode !== 'offline') assert.equal(info.renderer, mode)
    if (info.renderer === 'webgl') assert(info.draws > 0 && info.glError === 0)
    assert.equal(await balance(page), 100)
    assert.equal(await balance(control), 100)
    const before = await capture('start')
    await page.evaluate(() => {
        window.observed = { clicks: 0, xs: [], max: 1, old: cc.director.getScene() }
        cc.find('Canvas/Collect').on('click', () => observed.clicks++)
        observed.sample = () => {
            const star = cc.find('Canvas/FlyingStar')
            if (star) observed.xs.push(star.x)
            observed.max = Math.max(observed.max, cc.find('Canvas/Wallet/Star').scale)
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW, observed.sample)
    })
    await click(page, 'Collect')
    await page.waitForFunction(() => observed.xs.length > 1)
    await capture('flight')
    await page.waitForFunction(() => !cc.find('Canvas/FlyingStar') && observed.max > 1.2 &&
        Math.abs(cc.find('Canvas/Wallet/Star').scale - 1) < 0.01)
    const animation = await page.evaluate(() => {
        cc.director.off(cc.Director.EVENT_AFTER_DRAW, observed.sample)
        return { frames: observed.xs.length, distance: observed.xs.at(-1) - observed.xs[0], clicks: observed.clicks }
    })
    assert(animation.distance > 250)
    assert.equal(animation.clicks, 1)
    const after = await balance(page), idle = await balance(control)
    assert.equal(after, 110)
    assert.equal(idle, 100)
    const claimed = await capture('claimed')
    const changes = await page.evaluate(async inputs => {
        const pixels = await Promise.all(inputs.map(async input => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + input
            await img.decode()
            const c = document.createElement('canvas')
            c.width = 960
            c.height = 640
            const ctx = c.getContext('2d')
            ctx.drawImage(img, 0, 0)
            return ctx.getImageData(838, 34, 66, 46).data
        }))
        let count = 0
        for (let i = 0; i < pixels[0].length; i += 4) {
            if (Math.abs(pixels[0][i] - pixels[1][i]) > 65) count++
        }
        return count
    }, [before, claimed].map(x => x.toString('base64')))
    assert(changes > 12, '余额区域画面没有变化')
    await click(page, 'Logbook')
    await ready(page, 'Logbook')
    assert(await page.evaluate(() => !cc.isValid(observed.old)))
    assert.equal(await balance(page), after)
    await capture('logbook')
    await click(page, 'Page/Return')
    await ready(page, 'Harbor')
    await click(page, 'Collect')
    const final = await balance(page)
    assert.equal(final, 120)
    return { ...info, animation, after, idle, final, changes }
}
