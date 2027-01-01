import assert from 'node:assert/strict'
import {enter,locate} from './rounds.mjs'
export async function play({page,web,cycle,capture}){
    if(!cycle)await capture('start')
    await enter(page,web)
    const snapshot=()=>page.evaluate(()=>{
        const key=Object.keys(localStorage).find(s=>s.startsWith('gb/v1/local/')&&s.endsWith('/happy-life'))
        const values=JSON.parse(localStorage.getItem(key)).current.values
        const read=name=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(values[btoa(JSON.stringify(name+'_LaoWangHappy'))]),c=>c.charCodeAt(0))))
        const master=read('MasterData')
        return {scene:cc.director.getScene().name,house:master.MainRoomLevel,fields:read('Farming_data').count,cash:master.GameCash}
    })
    const state=await snapshot()
    assert.equal(state.house,0)
    if(cycle){
        assert.ok(state.fields>1,'未恢复引导中开垦的农田')
        return {...state,restored:true}
    }
    assert.equal(state.fields,1)
    // 通过引导开垦农田。用真实支出及地块数量核对离场存档。
    let last=''
    for(let attempt=0;attempt<120;attempt++){
        const target=await locate(page)
        if(!target)break
        if(target.step>=7)break
        const key=target.name+'-'+target.step
        if(target.wait||key===last){await page.waitForTimeout(200);continue}
        last=key
        const p=target.points[0]
        await page.mouse.click(p.x,p.y)
        if(target.name==='dialog'&&!target.complete){
            await page.waitForTimeout(220)
            const next=await locate(page)
            if(next?.name==='dialog'&&next.step===target.step)await page.mouse.click(p.x,p.y)
        }
        await page.waitForTimeout(target.name==='dialog'?500:860)
    }
    const after=await snapshot()
    assert.ok(after.fields>1,'未完成开垦')
    assert.equal(after.cash,state.cash-500)
    return {...after,spent:state.cash-after.cash}
}
