import assert from 'node:assert/strict'
import {waitUI,board,base,click} from './session.mjs'
export async function play({page,cycle,capture}){
    if(cycle) {
        const current=await page.evaluate(base=>cc.find(base+'UIMain')?.activeInHierarchy,base)
        if(current){
            const level=await page.evaluate(()=>cc.find('Canvas/UIRoot')._components.find(c=>typeof c.getMapID==='function').getMapID())
            assert.equal(level,2)
            await waitUI(page,'UIMain/middleBottom/battleBtn')
            await page.waitForTimeout(1300)
            await click(page,'UIMain/middleBottom/battleBtn')
        }
    }
    await waitUI(page,'UIGame')
    await page.waitForFunction(()=>cc.find('Canvas/UIRoot')._components.some(m=>m.activeCars?.length>=4))
    await page.waitForTimeout(1100)
    const before=await board(page)
    if(cycle) {
        assert.equal(before.level,2)
        assert.equal(before.cars.length,6)
        assert.equal(before.passengers,24)
        if(cycle===2){
            assert.equal(before.moves,1)
            assert.equal(before.cars.filter(c=>c.state===3 && c.color!==before.front).length,1)
            return {level:2,parked:1,queue:before.passengers,restored:true}
        }
        const car=before.cars.find(c=>c.ready&&c.color!==before.front)
        assert.ok(car)
        const until=Date.now()+18000
        let parked=false
        while(Date.now()<until){
            const state=await board(page)
            parked=state.cars.some(c=>c.state===3)
            if(parked)break
            const target=state.cars.find(c=>c.id===car.id)
            if(!state.moves && target?.ready)await page.mouse.click(target.x,target.y)
            await page.waitForTimeout(900)
        }
        if(!parked)throw Error('第 2 关车辆未停靠 '+JSON.stringify((await board(page)).cars.find(c=>c.id===car.id)))
        await page.waitForTimeout(1050)
        assert.equal((await board(page)).passengers,24)
        return {level:2,restored:true,parked:1,queue:24}
    }
    assert.equal(before.cars.length,4)
    await capture('garage')
    for(let i=0;i<4;i++){
        const current=await board(page)
        assert.equal(current.guide,i+1)
        await click(page,'UIGame/node/new/guide')
        await page.waitForFunction(prev=>{
            const game=cc.find('Canvas/UIRoot')._components.find(x=>x.mapDatas instanceof Map)
            return game.carGoCount>prev
        },current.moves,{timeout:30000})
        await page.waitForTimeout(1500)
    }
    await waitUI(page,'UIWin')
    return {level:before.level,vehicles:4,win:true}
}
