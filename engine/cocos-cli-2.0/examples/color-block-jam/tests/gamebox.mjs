import assert from 'node:assert/strict'
import {waitUI,click,board,exitRed,base} from './session.mjs'
export async function play({page,cycle,capture}){
    if(await page.evaluate(path=>cc.find(path)?.activeInHierarchy,base+'UIMain')) {
        await waitUI(page,'UIMain/bottom/startBtn')
        await page.waitForTimeout(1200)
        await click(page,'UIMain/bottom/startBtn')
    }
    await waitUI(page,'UIGame/map/map/box1')
    await page.waitForTimeout(1300)
    const first=await board(page)
    if(cycle){
        assert.equal(first.boxes.length,19)
        assert.ok(!first.boxes.some(b=>b.id===300))
        return {layout:31,remaining:19,restored:true}
    }
    assert.equal(first.boxes.length,20)
    if(!cycle) await capture('level')
    assert.deepEqual(await exitRed(page),[20,19])
    return {layout:31,remaining:19,reentered:!!cycle}
}
