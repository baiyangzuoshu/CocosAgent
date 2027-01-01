import assert from 'node:assert/strict'

export const viewport={width:864,height:486}
export const preloadView='Canvas/Village/Chief'
const key='looters.web.v1.village.0'
const read=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
export async function play({page,control,capture,mode,web}){
    page.setDefaultTimeout(300000)
    control.setDefaultTimeout(300000)
    const ui=web.createUI('Canvas/Village')
    const [backend]=await Promise.all([web.ready(page,mode,'Canvas/Village/Chief',300000),web.ready(control,mode,'Canvas/Village/Chief',300000)])
    const tap=async (...ids)=>{for(const id of ids)await ui.click(page,id)}
    const label=id=>page.evaluate(id=>cc.find('Canvas/Village/'+id)?.getComponent(cc.Label)?.string,id)
    await page.bringToFront()
    await capture('village')
    const controlBefore=await read(control)
    const start=await read(page)
    assert.deepEqual([start.gold,start.food,start.gems,start.buildings.length],[750,750,500,54])
    await tap('B2Collect')
    assert.equal((await read(page)).gold,1000)
    await tap('Shop','Category4','Buy2')
    await ui.wait(page,'ConfirmPlot')
    await capture('construction')
    await tap('ConfirmPlot')
    const before=await read(page)
    assert.equal(before.buildings.at(-1).job,'build')
    assert.equal(before.food,550)
    await tap('Actionhurry','Accelerate','Actiontrain','Type1','Type1','Type1')
    await ui.wait(page,'TrainAll')
    await capture('training')
    await tap('TrainAll','Close')
    const camp=await read(page)
    assert.deepEqual([camp.army[1],camp.food,camp.gems],[3,475,498])
    await tap('Actiontrain',...Array(16).fill('Type1'),'TrainAll','Close','B55')
    assert.equal((await read(page)).army[1],19)
    await tap('Attack','Campaign')
    await capture('campaign')
    await tap('StartBattle')
    const cannon=await ui.point(page,'B2')
    const strip=await ui.point(page,'ArmyStrip')
    const x=cannon.x,y=cannon.y+(strip.y-cannon.y)*.39
    await page.mouse.move(x,y)
    await page.mouse.down()
    try{
        await page.waitForFunction(()=>cc.find('Canvas/Village/Stock1')?.getComponent(cc.Label)?.string==='×0'||cc.find('Canvas/Village/Return')?.activeInHierarchy)
    }finally{await page.mouse.up()}
    if(!await page.evaluate(()=>!!cc.find('Canvas/Village/Return')?.activeInHierarchy))await tap('Speed','Speed')
    await capture('raid')
    await ui.wait(page,'Return')
    const after=await read(page)
    assert.equal(after.reports.length,1)
    assert.equal(after.reports[0].orders.length,19)
    assert.equal(after.stars[0],3)
    assert.equal(after.reports[0].percent,100)
    assert.equal(after.army[1],0)
    assert.equal(await label('Reward1'),'500')
    await capture('victory')
    await tap('Return','Mail','Replay0','Pause','Speed','Speed')
    await capture('replay')
    await tap('Pause')
    await ui.wait(page,'Replay0')
    assert.deepEqual(await read(page),after,'回放不能再次结算')
    await tap('Close')
    if(mode!=='offline'){
        await page.reload({waitUntil:'commit'})
        await web.ready(page,mode,'Canvas/Village/Chief',300000)
        assert.deepEqual(await read(page),after)
    }
    await tap('Settings','Profiles','Slot3')
    assert.equal(await label('Chief'),'前哨 3')
    await capture('outpost')
    await tap('Settings','Profiles','Slot0')
    assert.deepEqual(await read(page),after)
    async function resize(width,height){
        await page.setViewportSize({width,height})
        await page.waitForFunction(([w,h])=>{
            const frame=cc.view.getFrameSize(),stage=cc.find('Canvas/Village')
            return Math.abs(frame.width-w)<2&&Math.abs(frame.height-h)<2&&
                Math.abs(stage.width-cc.winSize.width)<1&&Math.abs(stage.height-cc.winSize.height)<1&&
                Math.abs(stage.getChildByName('Attack').x+stage.width/2-76)<1
        },[width,height])
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    }
    await resize(900,600)
    await ui.wait(page,'Attack')
    await tap('Attack','Campaign')
    await ui.wait(page,'Stage1')
    assert.equal(await label('MapName'),'地精森林')
    await tap('Close','Close')
    await resize(390,844)
    await tap('Settings')
    await capture('portrait')
    await tap('Close')
    assert.deepEqual(await read(control),controlBefore)
    // The CLI session route additionally runs the real server in its own isolated browser.
    // Map only observed replies to the CLI's canonical session event names.
    let calls
    if(mode==='canvas'&&process.argv.includes('session')){
        const {checkOnline}=await import('./skynet-web.mjs')
        const session=await checkOnline(mode)
        assert.equal(session.pass,true)
        calls=session.events.map(op=>op==='start'?'stage/play':op==='finish'?'stage/result':op)
    }
    return {backend,calls,stars:after.stars[0],reports:after.reports.length,combatTicks:after.reports[0].ticks,
        replay:true,trained:19,slots:2,reloaded:mode!=='offline'}
}

