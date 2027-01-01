import assert from 'node:assert/strict'
import { createUI } from '../../../tools/web-test.mjs'
const panel='Canvas/UIRoot/RootCanvas/MiddlePanel'
const board=createUI(panel+'/UIGame/Root/Board/bottom')
const piece=(y,x)=>'group'+y+'/piece'+(x+1)
export async function readGuide(page) {
    return page.evaluate(path=>{
        const middle=cc.find(path)
        if (!middle) return null
        const guide=middle.getChildByName('UIGameGuide')
        const ctrl=guide?.getComponents(cc.Component).find(c=>c.guideModel && c.gameModel)
        const game=middle.getChildByName('UIGame')
        const gameCtrl=game?.getComponentsInChildren(cc.Component).find(c=>c.boardUiReady && c.gameModel)
        const model=ctrl?.gameModel||gameCtrl?.gameModel
        const active=middle.children.filter(c=>c.activeInHierarchy).map(c=>c.name)
        const step=Number(ctrl?.guideModel?.guide)
        const rule=ctrl?.guideModel?.guideInteractionRule
        const main=middle.getChildByName('UIMainGuide')
        const mapGuide=main?.getComponents(cc.Component).find(c=>'guideTriggerID' in c)
        const nodePath=node=>node?.activeInHierarchy ? (node.parent===middle ? node.name : nodePath(node.parent)+'/'+node.name) : undefined
        const covered=active.some(k=>['UIOpen','UICommonLoading','UINetLoading','UINetReconnect'].includes(k))
        return {active,step,visible:!!guide?.activeInHierarchy&&!covered,linear:ctrl?.generatorUpgradeConfirmContext?.guideId||ctrl?.guide,trigger:ctrl?.guideTrigger,
            main:!!main?.activeInHierarchy,rule:rule?.dragCells,click:rule?.clickCells,
            confirm:nodePath(ctrl?.generatorUpgradeConfirmGuide?.clone),order:nodePath(ctrl?.guideOrderProxyNode?.getChildByName('button')),
            icon:nodePath(ctrl?.guideTriggerOrderNode?.getChildByName('icon1')),
            bag:nodePath(ctrl?.guideBagProxyNode),proxy:nodePath(ctrl?.guideBoardItemProxyNode),
            action:nodePath(ctrl?.guideSpeedProxyNode?.getChildByName('open')||ctrl?.guideSpeedProxyNode),
            sub:ctrl?.guideTriggerCount, pending:model?.playerManager?.guideTrigger,
            confirmTrigger:ctrl?.generatorUpgradeConfirmContext?.guideTriggerId,
            hands:ctrl?.currentGuideHandCells,merging:ctrl?.currentGuideMergeCells,selection:model?.currGamePos,
            map:mapGuide&&{id:mapGuide.guideID,trigger:mapGuide.guideTriggerID,ready:mapGuide.step5ProgressReady,
                target:nodePath(mapGuide.guideTargetClickNode),
                tip:mapGuide.waitingForUpgradeTipClick,step:Number(mapGuide.dataModel?.getGuideValue())},
            cells:model?.board?.flatMap(row=>row.filter(c=>c.item&&c.mask!==2).map(c=>[c.guid,c.item,c.mask])),
            power:model?.playerManager?.items?.find(v=>v.id===10003)?.num,
            coins:model?.playerManager?.items?.find(v=>v.id===10002)?.num,
            coinLabel:cc.find(path+'/UIGame/top/itemNum2/Bg/num')?.getComponent(cc.Label)?.string}
    },panel)
}
export async function guard(page,step) {
    const state=await readGuide(page)
    assert.ok(state?.visible && state.step===step && !state.main && state.linear===step && state.trigger===0,
        '引导状态不匹配 '+JSON.stringify(state))
    return state
}
export async function waitStep(page,step,timeout=step===1?120000:30000) {
    const started=Date.now()
    let limit=started+timeout
    let previous=0
    let last
    do {
        last=await readGuide(page)
        if (last?.visible && last.step===step && last.linear===step && last.trigger===0 && !last.main &&
           last.cells?.length && (![2,3,4,7,8].includes(step)||last.rule?.length===2) &&
           (step!==5||last.confirm) && (step!==9||last.order) && (step!==6||last.click?.length)) {
            await page.waitForTimeout(460)
            return guard(page,step)
        }
        if (step===1) {
            // 仅在仍有资源到达时延长入局等待，避免慢磁盘上把下载中的棋盘误判成卡死。
            const loaded=await page.evaluate(()=>performance.getEntriesByType('resource').length)
            if (loaded>previous) limit=Math.min(started+600000,Date.now()+timeout)
            previous=loaded
        }
        await page.waitForTimeout(step===1?450:150)
    } while (Date.now()<limit)
    throw Error('等待引导 '+step+' 超时 '+JSON.stringify(last))
}
export async function welcome(page) {
    await guard(page,1)
    await tapDialogue(page)
    return waitStep(page,2)
}
export async function combine(page,step) {
    const current=await guard(page,step)
    assert.equal(current.rule?.length,2)
    await dragCells(page,step,current.rule)
    return waitStep(page,step+1,20000)
}
async function dragCells(page,step,cells) {
    const [a,b]=await Promise.all(cells.map(({y,x})=>board.point(page,piece(y,x))))
    if(step<31)await guard(page,step)
    else assert.equal((await readGuide(page)).trigger,step)
    await page.mouse.move(a.x,a.y)
    await page.mouse.down()
    await page.waitForTimeout(85)
    await page.mouse.move(b.x,b.y,{steps:14})
    await page.waitForTimeout(90)
    await page.mouse.up()
}
export async function upgrade(page) {
    const ui=createUI(panel)
    const before=await guard(page,5)
    assert.ok(before.confirm && before.active.includes('UIGeneratorUpgrade'),JSON.stringify(before))
    await ui.click(page,before.confirm)
    const limit=Date.now()+140000
    let state
    do {
        await page.waitForTimeout(200)
        state=await readGuide(page)
        const map=state?.map
        if (state?.main && map?.id===5 && map.trigger===0 && map.ready && map.step===6 && map.tip && !state.visible) {
            return state
        }
    } while (Date.now()<limit)
    throw Error('等待主地图餐车提示超时 '+JSON.stringify(state))
}
export async function backToBoard(page) {
    const state=await readGuide(page)
    assert.ok(state.main && state.map?.id===5 && !state.map.trigger && state.map.step===6 && state.map.tip)
    await tapDialogue(page)
    return waitStep(page,6,70000)
}
async function tapDialogue(page) {
    const box=await page.locator('canvas#game').boundingBox()
    await page.mouse.click(box.x+box.width*0.65,box.y+box.height*0.81)
}
export async function produce(page) {
    for (let count=1;count<=2;count++) {
        const state=await guard(page,6)
        assert.ok(state.click?.length===1 && state.cells.some(([guid,id])=>guid===32 && id===21004),JSON.stringify(state))
        const {x,y}=state.click[0]
        await board.click(page,piece(y,x))
        const end=Date.now()+10000
        let updated
        do {
            await page.waitForTimeout(180)
            updated=await readGuide(page)
            if (updated?.cells?.filter(([,id,mask])=>id===31101 && !mask).length===count) break
        } while(Date.now()<end)
        assert.equal(updated?.cells?.filter(([,id,mask])=>id===31101 && !mask).length,count,JSON.stringify(updated))
        await page.waitForTimeout(510)
    }
    return waitStep(page,7)
}
export async function deliver(page) {
    const state=await guard(page,9)
    assert.ok(state.order,JSON.stringify(state))
    await createUI(panel).click(page,state.order)
    return waitStep(page,10,18000)
}
export async function secondOrder(page) {
    await page.waitForTimeout(900)
    const state=await guard(page,12)
    assert.ok(state.order && state.cells.some(([,id,mask])=>id===31108&&!mask))
    await createUI(panel).click(page,state.order)
    await page.waitForFunction(p=>cc.find(p+'/UIGame/top/itemNum2/Bg/num')?.getComponent(cc.Label)?.string==='34',panel)
    await page.waitForTimeout(1400)
    return readGuide(page)
}
async function startBuild(page,capture,first) {
    const ui=createUI(panel)
    for (const [id,target] of [
        [first,'UIGame/orderScroll/view/content/leftGroup/LineTask'],
        [first+1,'UIMainTask/bg/skipBtn'],
        [first+2,'UIMain/buyBuild/zjm_btn_chekon']
    ]) {
        const end=Date.now()+35000
        const matches=state=>state?.main && !state.visible && !state.trigger && state.map?.id===id &&
            state.map.trigger===0 && state.map.step===(id===first+2 ? id : first) && state.map.target===target &&
            !state.active.some(n=>['UIOpen','UICommonLoading','UINetReconnect','UINetLoading'].includes(n))
        let state
        do {
            await page.waitForTimeout(200)
            state=await readGuide(page)
            if (matches(state)) break
        } while(Date.now()<end)
        assert.ok(matches(state),JSON.stringify(state))
        await page.waitForTimeout(850)
        await capture('build-'+id)
        assert.ok(matches(await readGuide(page)))
        await ui.click(page,target)
    }
}
export async function buildFirstTask(page,capture) {
    await startBuild(page,capture,13)
    const end=Date.now()+35000
    do {
        await page.waitForTimeout(320)
        const state=await readGuide(page)
        if (state?.main && state.map?.id===16 && !state.map.trigger && state.map.step===16) {
            await page.waitForTimeout(1300)
            await capture('completed')
            return state.map
        }
    } while(Date.now()<end)
    throw Error('未出现首个建筑完工的提示')
}
async function returnFromMap(page,id,capture) {
    const end=Date.now()+55000
    const ui=createUI(panel)
    let opened=false,level=false
    do {
        const state=await readGuide(page)
        const g=state?.map
        if(id===24 && !state.trigger && !g?.trigger) {
            const popup=state.active.filter(n=>['UIGiftNewPlayer','UICommonReward','UILevel'].includes(n)).at(-1)
            if(popup==='UIGiftNewPlayer' && !opened){
                await ui.wait(page,'UIGiftNewPlayer/root/cxxb_icon_xs_sz')
                await page.waitForTimeout(500)
                await capture('gift')
                for(let i=0;i<3;i++){
                    await ui.click(page,'UIGiftNewPlayer/root/boxEffectNode')
                    await page.waitForTimeout(300)
                }
                opened=true
                continue
            }
            if(popup==='UICommonReward'){
                await page.waitForTimeout(1500)
                await capture('reward-box')
                const box=await page.locator('canvas#game').boundingBox()
                await page.mouse.click(box.x+box.width*0.5,box.y+box.height*0.86)
                await ui.wait(page,'UICommonReward',false)
                continue
            }
            if(popup==='UILevel' && !level){
                await page.waitForTimeout(1800)
                await capture('level')
                await ui.click(page,'UILevel/bg3/useBtn')
                level=true
                await page.waitForTimeout(1700)
                continue
            }
        }
        if(state?.main && !state.visible && !state.trigger && g?.id===id && g.step===id && !g.trigger &&
            ['UIMain/bottom/main/gameBtn','UIMain/bottom/gameBtn'].includes(g.target)){
            await page.waitForTimeout(500)
            await capture('return-'+id)
            if(id===24)assert.ok(level&&opened,'未完成两种奖励展示')
            const again=await readGuide(page)
            assert.ok(again.main&&!again.trigger&&!again.map.trigger&&again.map.id===id&&again.map.target===g.target)
            await createUI(panel).click(page,g.target)
            return
        }
        await page.waitForTimeout(240)
    } while(Date.now()<end)
    throw Error('等待地图返回按钮超时 '+id)
}
export async function buildSecondTask(page,capture) {
    // Let the task reward animation finish before tapping the dialogue.
    await page.waitForTimeout(2600)
    const state=await readGuide(page)
    assert.ok(state.main && state.map?.id===16 && !state.map.trigger && state.map.step===16)
    const box=await page.locator('canvas#game').boundingBox()
    await page.mouse.click(box.x+box.width*0.53,box.y+box.height*0.69)
    await returnFromMap(page,17,capture)
    await waitStep(page,18,60000)
    await page.waitForTimeout(1200)
    await followHints(page,18)
    await page.waitForTimeout(1050)
    const order=await guard(page,19)
    assert.ok(order.order && order.cells.some(([,id,mask])=>id===31105&&!mask))
    await capture('third')
    await createUI(panel).click(page,order.order)
    await page.waitForFunction(p=>cc.find(p+'/UIGame/top/itemNum2/Bg/num')?.getComponent(cc.Label)?.string==='16',panel)
    await startBuild(page,capture,20)
    await returnFromMap(page,24,capture)
    await page.waitForFunction(p=>cc.find(p+'/UIGame')?.activeInHierarchy &&
        !cc.find(p+'/UIOpen')?.activeInHierarchy && !cc.find(p+'/UIMainGuide')?.activeInHierarchy,panel)
    await page.waitForTimeout(1500)
    await capture('return-board')
    return readGuide(page)
}
export async function viewNextOrder(page) {
    const state=await guard(page,10)
    assert.ok(state.icon)
    await createUI(panel).click(page,state.icon)
    const ui=createUI(panel)
    await ui.wait(page,'UITipDetail/btn_close')
    await page.waitForTimeout(700)
    const current=await readGuide(page)
    assert.ok(current.step===11 && current.linear===11 && !current.trigger && !current.main,JSON.stringify(current))
    await ui.click(page,'UITipDetail/btn_close')
    await ui.wait(page,'UITipDetail',false)
    return waitStep(page,11)
}

export async function followRewardGuide(page,capture) {
    const ui=createUI(panel)
    for(const [id,sub,field] of [[31,0,'bag'],[32,0,'rule'],[33,0,'proxy'],[34,0,'rule'],
        [35,0,'bag'],[36,0,'click'],[36,1,'action'],[37,0,'action']]){
        const deadline=Date.now()+65000
        const matches=g=>g.visible&&g.trigger===id&&g.sub===sub&&g[field]?.length
        let confirmed=false,back=false
        let g=await readGuide(page)
        while(!matches(g) && Date.now()<deadline){
            if(id===33 && !confirmed && g.confirm && g.active.includes('UIGeneratorUpgrade') &&
                (g.confirmTrigger===41 || g.trigger===41)){
                await page.waitForTimeout(600)
                await capture('upgrade-41')
                await ui.click(page,g.confirm)
                confirmed=true
            }
            if(id===33 && !back && g.main && g.map?.trigger===41 && g.map.tip){
                await page.waitForTimeout(550)
                await capture('town-41')
                await tapDialogue(page)
                back=true
            }
            await page.waitForTimeout(300)
            g=await readGuide(page)
        }
        assert.ok(matches(g),'缺少触发引导目标 '+id+'/'+sub+' '+field)
        await page.waitForTimeout(600)
        await capture('guide-'+id+'-'+sub)
        g=await readGuide(page)
        assert.ok(matches(g))
        if(field==='rule')await dragCells(page,id,g.rule)
        else if(field==='click')await board.click(page,piece(g.click[0].y,g.click[0].x))
        else await ui.click(page,g[field])
        console.log('点击触发引导',id,sub)
    }
    await page.waitForTimeout(1900)
    await capture('unlocked')
}
// 只跟随当前软引导的手指坐标。棋盘或提示没有实际变化时停止输入。
export async function followHints(page,step,limit=100) {
    for(let count=0;count<limit;count++) {
        const hint=await guard(page,step)
        assert.ok(hint.active.every(name=>name==='UIGame'||name==='UIGameGuide'),JSON.stringify(hint))
        const targets=hint.hands
        if (hint.merging?.length===2) {
            assert.deepEqual(hint.merging,targets)
            await dragCells(page,step,targets)
        } else {
            assert.equal(targets?.length,1,JSON.stringify(hint))
            const {x,y}=targets[0]
            await board.click(page,piece(y,x))
        }
        const changed=state=>state?.step===step+1 || state?.cells && JSON.stringify(state.cells)!==JSON.stringify(hint.cells)
        const selected=state=>targets.length===1 && state?.selection?.[0]===targets[0].x && state.selection[1]===targets[0].y
        const end=Date.now()+11000
        let current
        do {
            await page.waitForTimeout(170)
            current=await readGuide(page)
            if (changed(current) || (!selected(hint) && selected(current))) break
        } while(Date.now()<end)
        assert.ok(changed(current) || (!selected(hint) && selected(current)),'引导目标没有变化')
        await page.waitForTimeout(550)
        current=await readGuide(page)
        if (current?.step===step+1) return waitStep(page,step+1)
    }
    throw Error('软引导未完成')
}
