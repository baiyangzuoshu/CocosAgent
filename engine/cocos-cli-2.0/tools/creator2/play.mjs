import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const inventory = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url)))
export async function checkPrefabs(page, web) {
    const expected = inventory.views.filter(v => v.key.startsWith('resources/') && v.key.endsWith('.prefab'))
        .map(({ key, name, count }) => ({ key: key.slice(10, -7), name, count }))
    return web.inspectViews(page, expected, () => key => new Promise((resolve, reject) => {
        cc.resources.load(key, cc.Prefab, (error, asset) => error ? reject(error) : resolve(asset))
    }))
}

export async function play({ page, control, web, mode, capture }) {
    const names = inventory.views.filter(v => v.key.endsWith('.fire')).map(v => v.name)
    await Promise.all([page, control].map(async target => {
        await web.ready(target, mode)
        await target.waitForFunction(names => names.includes(cc.director.getScene()?.name), names)
    }))
    const scene = await page.evaluate(() => cc.director.getScene().name)
    assert.ok(names.includes(scene))
    await capture('start')
    return { scene, prefabs: await checkPrefabs(page, web) }
}
