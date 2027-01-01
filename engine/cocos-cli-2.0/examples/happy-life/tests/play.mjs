import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { enter, readProgress } from './rounds.mjs'
const inventory = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url)))
export async function checkPrefabs(page, web) {
    const expected = inventory.views.filter(v => v.key.startsWith('resources/') && v.key.endsWith('.prefab'))
        .map(({ key, name, count }) => ({ key: key.slice(10, -7), name, count }))
    return web.inspectViews(page, expected, () => key => new Promise((resolve, reject) => {
        cc.resources.load(key, cc.Prefab, (error, asset) => error ? reject(error) : resolve(asset))
    }))
}

export async function play({ page, control, web, mode, capture }) {
    await Promise.all([page, control].map(target => web.ready(target, mode, 'Canvas/Node2/Button')))
    await capture('start')
    await enter(page, web)
    const initial = await readProgress(page)
    assert.equal(initial.fields, 1)
    assert.equal(initial.house, 0)
    assert.equal(await page.evaluate(() => cc.find('Canvas/Guide')?.activeInHierarchy), true)
    assert.equal(await control.evaluate(() => cc.director.getScene().name), 'scene_Load')
    await capture('guide')
    const prefabs = await checkPrefabs(page, web)
    return { initial, prefabs, scene: 'scene_Game' }
}
