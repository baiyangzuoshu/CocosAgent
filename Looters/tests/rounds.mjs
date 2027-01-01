import assert from 'node:assert/strict'

// Each repeat attacks the first base. Troops used in a previous round have to be trained again.
export function rounds({page,web}){
    const ui=web.createUI('Canvas/Village')
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('looters.web.v1.village.0')))
    const tap=async(...names)=>{for(const name of names)await ui.click(page,name)}
    let before,done=false
    return {
        repeat:true,timeoutMs:300000,
        async open({index}){
            await ui.wait(page,'Chief')
            {
                let barracks=(await state()).buildings.find(b=>b.t===2)
                if(!barracks){
                    await tap('Shop','Category4','Buy2','ConfirmPlot','Actionhurry','Accelerate')
                    barracks=(await state()).buildings.find(b=>b.t===2)
                }else await tap('B'+barracks.id)
                if((await state()).food<375)await tap('GemPlus','food2Buy','AllShop','Close')
                await tap('Actiontrain')
                for(let n=0;n<15;n++)await tap('Type1')
                await tap('TrainAll','Close')
            }
            await tap('Attack','Campaign','Stage0','StartBattle')
            await ui.wait(page,'Drop1')
            before=await state();done=false
            return before.army[1]>=15
        },
        async step(){
            if(done)return null
            const a=await ui.point(page,'B2'),b=await ui.point(page,'ArmyStrip')
            await page.mouse.move(a.x,a.y+.38*(b.y-a.y))
            await page.mouse.down()
            try{
                await page.waitForFunction(()=>cc.find('Canvas/Village/Stock1').getComponent(cc.Label).string==='×0')
            }finally{await page.mouse.up()}
            await tap('Speed','Speed')
            done=true;return 'deploy'
        },
        async settle({metric}){
            await ui.wait(page,'Return')
            const after=await state()
            assert.equal(after.army[1],0)
            assert.equal(after.reports.length,Math.min(25,before.reports.length+1))
            const m=after.reports[0]
            assert.equal(m.level,0)
            assert.equal(m.stars,3)
            assert.equal(m.orders.length,before.army[1])
            await tap('Return')
            await web.checkpoint({read:state,before:after,transition:async()=>{
                await page.reload({timeout:90000})
                await ui.wait(page,'Chief')
            }})
            metric('reloads',1);metric('stars',m.stars);metric('deployed',m.orders.length)
            return {ok:true}
        }
    }
}
