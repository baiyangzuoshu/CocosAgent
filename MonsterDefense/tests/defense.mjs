import assert from 'node:assert/strict'

export const guideRoot = 'Canvas/PopBox/gameGuide'
export const uiRoot = 'Canvas/UiBox/ui'
export const arena = 'Canvas/BaseBox/game/content'

export async function layout(page) {
    return page.evaluate(() => {
        const content = cc.find('Canvas/BaseBox/game/content')
        const turrets = content.getChildByName('turretBox').children
            .filter(node => node.activeInHierarchy)
            .map(node => {
                const { no, level } = node.getComponent('turret').initData
                return [no, Number(level)]
            }).sort((a,b) => a[0]-b[0])
        const read = key => JSON.parse(localStorage.getItem('monster-defense:' + key))
        const saved = read('mappool').filter(item => item.level > 0).map(item => [item.no, Number(item.level)])
        return {
            stage: cc.find('Canvas/UiBox/ui').getComponent('ui').customsLabel.string,
            savedStage: read('customsbig') + '-' + read('customssmall'),
            product: read('product'), highest: read('turretLevel'), coins: read('goldhb'),
            turrets, saved, monsters: content.getChildByName('monsterBox').childrenCount
        }
    })
}

// 通过节点世界坐标投影到画布，所有输入均来自真实的鼠标操作。
export async function point(page, root, selector, slot) {
    return page.evaluate(({root, selector, slot}) => {
        const search = n => {
            if (!n.activeInHierarchy || !n.opacity) return
            if (n.name === selector && (slot == null || n.getComponent('turret')?.initData.no === slot)) return n
            for (const child of n.children) {
                const hit = search(child)
                if (hit) return hit
            }
        }
        const n = search(cc.find(root))
        if (!n) throw Error('未找到 ' + root + '/' + selector)
        const pos = n.convertToWorldSpaceAR(cc.v2((0.5-n.anchorX)*n.width, (0.5-n.anchorY)*n.height))
        const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(pos) : pos
        const canvas = cc.game.canvas, box = canvas.getBoundingClientRect(), vp = cc.view.getViewportRect()
        return [box.left+(p.x*cc.view.getScaleX()+vp.x)*box.width/canvas.width,
            box.bottom-(p.y*cc.view.getScaleY()+vp.y)*box.height/canvas.height]
    }, {root, selector, slot})
}

export async function press(page, root, name) {
    await page.mouse.click(...await point(page, root, name))
}

export async function merge(page, from, to) {
    const root = arena + '/turretBox'
    const start = await point(page, root, 'turret', from), end = await point(page, root, 'turret', to)
    await page.mouse.move(...start)
    await page.mouse.down()
    await page.mouse.move(...end, {steps: 15})
    await page.mouse.up()
}

export async function tutorial(page, capture) {
    const step = async n => {
        await page.waitForFunction(path => cc.find(path)?.activeInHierarchy, guideRoot + '/content/no' + n, {timeout: 10000})
        await page.waitForTimeout(340)
    }
    await step(1)
    await capture('start')
    const initial = await layout(page)
    assert.deepEqual(initial.turrets, [[1,1]])
    assert.equal(initial.stage, '1-1')
    await press(page, guideRoot, 'skip')
    await step(2)
    await press(page, uiRoot + '/bottomBox', 'turret')
    await step(3)
    const bought = await layout(page)
    assert.deepEqual(bought.turrets, [[1,1],[2,1]])
    assert.equal(bought.product, initial.product-1)
    await capture('merge')
    await merge(page,1,2)
    await step(4)
    const merged = await layout(page)
    assert.deepEqual(merged.turrets, [[2,2]])
    assert.deepEqual(merged.saved, merged.turrets)
    assert.equal(merged.highest, 2)
    await press(page,guideRoot,'skip')
    await step(5)
    await press(page,guideRoot,'skip')
    await page.waitForFunction(root => {
        const scene = cc.find(root)
        return scene.getChildByName('monsterBox').childrenCount && scene.getChildByName('bulletBox').childrenCount
    },arena,{timeout:10000})
    await capture('battle')
    return { initial, bought, merged }
}

export async function waitStage(page, stage) {
    await page.waitForFunction(expected => {
        const ui = cc.find('Canvas/UiBox/ui')?.getComponent('ui')
        return ui?.customsLabel?.string === expected && cc.find('Canvas/BaseBox/game/content/monsterBox')?.childrenCount > 0
    }, stage, {timeout:30000})
}

export async function claim(page, capture) {
    const root = 'Canvas/PopBox/gamePassReward2'
    await page.waitForFunction(path=>cc.find(path)?.activeInHierarchy, root, {timeout:38000})
    await page.waitForTimeout(700)
    const win = await layout(page)
    assert.equal(win.monsters,0)
    assert.equal(win.savedStage, (Number(win.stage.split('-')[0])+1)+'-1')
    const amount = await page.evaluate(path=>Number(cc.find(path).getComponent('gamePassReward2').rewardLabel1.string.match(/\d+/)[0]),root)
    assert.ok(amount > 0)
    await capture('victory')
    await press(page,root,'btn_closeNode')
    await waitStage(page,win.savedStage)
    await page.waitForFunction(min=>Number(localStorage.getItem('monster-defense:goldhb')) >= min, win.coins + amount,{timeout:8000})
    const next = await layout(page)
    await capture('next')
    return { win, amount, next }
}

export async function reload(page, web, mode, capture) {
    await press(page,uiRoot+'/bottomBox','turret')
    await page.waitForTimeout(250)
    const before = await layout(page)
    assert.deepEqual(before.turrets,before.saved)
    assert.ok(before.turrets.length > 1)
    await page.reload({waitUntil:'load'})
    await web.ready(page,mode,uiRoot,90000)
    await waitStage(page,before.stage)
    const after = await layout(page)
    assert.deepEqual(after.turrets,before.turrets)
    assert.equal(after.highest,before.highest)
    assert.equal(after.product,before.product)
    assert.ok(after.coins >= before.coins)
    assert.equal(await page.evaluate(path=>!!cc.find(path)?.activeInHierarchy,guideRoot),false)
    await capture('resume')
    return {before, after}
}
