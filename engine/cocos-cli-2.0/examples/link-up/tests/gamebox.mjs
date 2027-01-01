import assert from 'node:assert/strict'
import {screen,tiles,pair,moves} from './session.mjs'
export async function play({page,cycle}){
    await screen(page,cycle?'UIGame':'UIGame/new/guide1')
    await page.waitForTimeout(900)
    const before=await tiles(page)
    const size=cycle?12:14
    assert.equal(before.length,size)
    assert.equal(await pair(page,...moves[cycle?1:0]),size-2)
    await page.waitForTimeout(650)
    return {stage:1,tiles:size-2,reentered:!!cycle}
}
