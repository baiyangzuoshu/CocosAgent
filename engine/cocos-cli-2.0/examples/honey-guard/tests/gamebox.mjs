import assert from 'node:assert/strict'
import {forest} from './ui.mjs'
export async function play({page,web,cycle,capture}){
    const game=forest(page,web)
    await game.click('Grove/Depart')
    if(!cycle) {
        await game.expect('Gold','205')
        await game.pad(4)
        await game.card(2)
    }
    await game.expect('Gold','85')
    assert.ok(await game.visible('Plots/Pad4/Plant'))
    await game.click('Ready')
    await game.expect('Wave','1 / 5')
    await page.waitForFunction(()=>cc.find('Canvas/Forest/Swarm')?.children.length>0)
    if(!cycle)await capture('battle')
    return {gold:85,wave:1,restored:!!cycle}
}
