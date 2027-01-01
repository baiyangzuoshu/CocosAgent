import assert from 'node:assert/strict'
import {escortPlayer,prepareEscort} from './escort.mjs'

export const viewport={width:1152,height:648}
export async function rounds({page,web,count}){
    const ui=web.createUI('Canvas/Board')
    page.setDefaultTimeout(120000)
    const click=k=>ui.click(page,k)
    const wait=k=>ui.wait(page,k)
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('zqsg.sim.v1')))
    const inputs={click,wait,save,page,ui}
    const escort=escortPlayer(inputs)
    await click('Start')
    await click('Field/lord/Lord7')
    await click('Field/lord/Confirm')
    await click('Field/world/Campaign')
    await click('Field/select/Deploy')
    let prior,stage,acted=false
    return {
        // War IDs in the source are non-monotonic. Read the actual next ID from the save every time.
        repeat:true,timeoutMs:480000,screenshotTimeoutMs:60000,
        async open({index,metric}){
            if(index===7)await prepareEscort(inputs)
            else if(index>1)await click('Field/result/Advance')
            await wait('Field/deploy/Fight')
            prior=await save()
            stage=prior.current
            assert(!prior.clear[stage])
            await click('Field/deploy/Fight')
            await wait('Field/combat/Terrain')
            if(index===2){
                const started=await save()
                assert.equal(started.pending.war,stage)
                await page.reload({waitUntil:'load'})
                await click('Start')
                await wait('Field/combat/Terrain')
                const restored=await save()
                assert.equal(restored.food,started.food)
                assert.deepEqual(restored.pending.position.units,started.pending.position.units)
                assert.equal(restored.pending.position.round,started.pending.position.round)
                metric('battle-reloads',1)
            }
            metric('war',stage)
            metric('generals',Object.keys(prior.heroes).length)
            acted=false
            return true
        },
        async step(ctx){
            if(acted)return null
            if(ctx.index===7){
                assert.equal(stage,112)
                const action=await escort(ctx)
                if(action)return action
                // S112 can award jerky, so check the five uses before the final loot roll.
                assert.equal((await save()).inventory[2001],prior.inventory[2001]-5)
            }
            if(await page.evaluate(()=>cc.find('Canvas/Board/Field/combat/Skip')?.activeInHierarchy))await click('Field/combat/Skip')
            if(prior.speed===1){await click('Field/combat/Fast');await page.waitForTimeout(100);await click('Field/combat/Fast')}
            await click('Field/combat/Auto')
            await wait('Field/result/Advance')
            await page.waitForFunction(()=>{
                const root=cc.find('Canvas/Board/Field/result')
                return root&&root.children.filter(n=>['siege','Result_title_win','Result_title_lose','icon_star'].includes(n.name)||
                    /^(heads|items)-/.test(n.name)).every(n=>n.getComponent(cc.Sprite)?.spriteFrame)
            })
            await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
            acted=true
            return 'autobattle'
        },
        async settle({metric,index}){
            const after=await save()
            assert(!after.pending)
            if(index===7){
                assert(after.heroes[22],'典韦未加入')
            }
            const pass=after.wins===prior.wins+1&&after.clear[stage]>0&&after.current!==stage
            metric('stars',after.clear[stage]||0)
            metric('next',after.current)
            if(index===count&&pass){
                await page.reload({waitUntil:'load'})
                await wait('Start')
                await click('Start')
                await wait('Field/world/Campaign')
                const restored=await save()
                for(const k of ['current','wins','gold','heroes','clear','inventory'])assert.deepEqual(restored[k],after[k])
                metric('reloads',1)
            }
            return {ok:pass}
        }
    }
}
