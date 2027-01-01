import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const inventory = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url)))
import {guideRoot, tutorial, claim, waitStage, reload, layout} from './defense.mjs'
export const preloadView = guideRoot
export const serialPages = true
export async function checkPrefabs(page, web) {
    const expected = inventory.views.filter(v => v.key.startsWith('resources/') && v.key.endsWith('.prefab'))
        .map(({ key, name, count }) => ({ key: key.slice(10, -7), name, count }))
    return web.inspectViews(page, expected, () => key => new Promise((resolve, reject) => {
        cc.resources.load(key, cc.Prefab, (error, asset) => error ? reject(error) : resolve(asset))
    }))
}


export async function play({ page, openControl, web, mode, capture }) {
    await web.ready(page, mode, guideRoot)
    const scene = await page.evaluate(() => cc.director.getScene().name)
    assert.equal(scene, inventory.start)
    const prefabs = await checkPrefabs(page, web)
    const guide = await tutorial(page,capture)
    await waitStage(page,'1-2')
    await page.waitForTimeout(1700)
    await capture('attack')
    const result = await claim(page,capture)
    assert.equal(result.win.stage,'1-2')
    assert.equal(result.next.stage,'2-1')
    const saved = mode === 'offline' ? null : await reload(page, web, mode, capture)
    const control = await openControl()
    await web.ready(control, mode, guideRoot)
    const separate = await layout(control)
    assert.deepEqual(separate.turrets,guide.initial.turrets)
    assert.equal(separate.stage, '1-1')
    return { scene, prefabs, guide, result, saved, separate }
}
