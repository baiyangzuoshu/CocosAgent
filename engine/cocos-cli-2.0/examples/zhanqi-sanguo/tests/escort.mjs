import assert from 'node:assert/strict'

// S112, Liu Bei campaign. Each entry names a unit, an optional destination,
// an optional target or provision, and an optional strategy. No target means wait.
const orders=[
    [[8,[10,8]],[818,[15,12]]],
    [[8,[5,9]],[818,[10,12]]],
    [[8,[1,9]],[7,[1,8]],[10,[1,7]],[144,[1,10]],[818,[9,12],'food'],[5,[1,6],8,26]],
    [[8,null,524],[7,null,524],[10,[1,11]],[144,[4,10]],[818,null,'food'],[5,[0,9],10,26]],
    [[8,[4,10],517],[7,[4,7],518],[10,[1,10],517,6],[818,null,'food'],[5,[2,8],8,26]],
    [[8,null,516],[7,[4,8],518],[10,[1,8],565,6],[818,null,'food'],[5,null,8,26]],
    [[7,null,562],[10,[1,9],561,6],[818,null,'food']]
].flatMap((turn,i)=>turn.map(order=>[i+1,...order]))

export async function prepareEscort({click,save}){
    await click('Field/result/Home')
    await click('Field/world/Shop')
    await click('Field/shop/Previous')
    const prev=await save()
    for(let i=0;i<5;i++)await click('Field/shop/Buy2001')
    const now=await save()
    assert.equal(now.gold,prev.gold-250)
    assert.equal(now.inventory[2001],(prev.inventory[2001]||0)+5)
    await click('Field/shop/Back')
    await click('Field/world/Campaign')
    await click('Field/select/Deploy')
}

export function escortPlayer({click,save,page,wait,ui}){
    let index=0
    const unit=hid=>'Field/combat/Terrain/Unit'+hid
    async function ready(){
        for(;;){
            const status=await page.waitForFunction(()=>{
                const active=k=>cc.find('Canvas/Board/Field/'+k)?.activeInHierarchy
                return active('result/Advance')?'done':active('combat/Skip')?'story':active('combat/End')?'ready':false
            },null,{timeout:60000})
            if(await status.jsonValue()!=='story')return
            await click('Field/combat/Skip')
        }
    }
    return async function playTurn({capture,metric}){
        await ready()
        if(!index)await click('Field/combat/Zoom')
        if(index===orders.length){
            assert.equal((await save()).pending.position.usedItems,5)
            await capture('after-escort')
            metric('provisions',5)
            return null
        }
        const [round,hid,to,target,skill]=orders[index++]
        const b=(await save()).pending.position
        assert.equal(b.round,round)
        assert(b.units.some(u=>u.hid===hid&&!u.hidden&&u.hp>0&&!u.acted))
        await click(unit(hid))
        await wait('Field/combat/Cancel')
        if(to){
            // S112 is 24 by 20 cells. Measure the terrain and click its cell centre on the actual canvas.
            const center=await ui.point(page,'Field/combat/Terrain')
            const {dx,dy}=await page.evaluate(()=>{
                const t=cc.find('Canvas/Board/Field/combat/Terrain')
                const box=cc.game.canvas.getBoundingClientRect()
                return {dx:t.width*cc.view.getScaleX()*box.width/cc.game.canvas.width/24,
                    dy:t.height*cc.view.getScaleY()*box.height/cc.game.canvas.height/20}
            })
            const x=center.x+(to[0]-11.5)*dx,y=center.y+(to[1]-9.5)*dy
            await page.mouse.click(x,y)
            const dest=await ui.point(page,unit(hid))
            assert(Math.hypot(dest.x-x,dest.y-y)<3,'move preview')
        }
        if(skill){
            await click('Field/combat/Skill')
            await click('Field/combat/Skill'+skill)
        }
        if(target==='food'){
            await click('Field/combat/Supply')
            if(round===3)await capture('provisions')
            await click('Field/combat/Use2001')
        }else if(target)await click(unit(target))
        else await click('Field/combat/Wait')
        await page.waitForFunction(prev=>{
            const s=JSON.parse(localStorage.getItem('zqsg.sim.v1'))
            return !s.pending||s.pending.position.steps>prev
        },b.steps,{timeout:30000})
        return skill?'skill':target==='food'?'food':target?'attack':'move'
    }
}
