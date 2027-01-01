import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { base, login, click, waitUI, board, drag, exitRed } from './session.mjs'
import { layout, tutorial, intercept } from './fixtures.mjs'

const {views} = JSON.parse(readFileSync(new URL('../inventory.json', import.meta.url)))
function loader() {
    const manager = cc.find('Canvas/UIRoot')._components.find(c=>c.IE_GetAsset)
    return key=>manager.IE_GetAsset('BundleHRD',key,cc.Prefab)
}

async function playRound(page, casual, capture) {
    const stage = casual ? 3 : 1
    const route = casual ? 'stage/casual/' : 'stage/'
    const tag = casual ? 'casual' : 'battle'
    const calls = await intercept(page,{stage, casual, art:+casual, map:id=>id===stage?tutorial():layout()})
    await login(page)
    if (casual) {
        await waitUI(page,'UIMain/top/stage')
        await page.waitForTimeout(1400)
        await capture('home',page)
        await click(page,'UIMain/bottom/startBtn')
    } else {
        await waitUI(page,'UIGame/new/FX_ui_shouzhi')
    }
    await waitUI(page,'UIGame/map/map/box1')
    await page.waitForTimeout(1200)
    const first = await board(page)
    assert.equal(first.art,casual?'3D':'2D')
    assert.equal(first.guide,!casual)
    assert.equal(first.boxes.length,1)
    assert.ok(first.music)
    await capture(tag+'-first',page)
    if (first.guide) {
        await click(page,'UIGame/new')
        await waitUI(page,'UIGame/new',false)
    }
    const solved = await exitRed(page)
    assert.deepEqual(solved,[1,0])
    const win = casual ? 'UIStageWin' : 'UIWin'
    await waitUI(page,win+'/bg/battleBtn')
    await page.waitForTimeout(2100)
    await capture(tag+'-win',page)
    assert.equal(calls.filter(k=>k===route+'result').length,1)
    await click(page,win+'/bg/battleBtn')
    await waitUI(page,win,false)
    await waitUI(page,'UIGame/map/map/box1')
    await page.waitForTimeout(1350)
    const next = await board(page)
    assert.equal(next.boxes.length,20)
    assert.equal(next.doors.length,4)
    assert.equal(next.art,first.art)
    assert.equal(next.guide,false)
    assert.equal(calls.filter(k=>k===route+'playtest').length,2)
    await capture(tag+'-next',page)
    // 31 号本地布局中，橙色方块与红色方块并排。先验证异色不能穿过红门。
    const orange = next.boxes.find(b=>b.id===301)
    assert.equal(orange.color,2)
    await drag(page,orange,{x:orange.x,y:orange.y-92})
    await page.waitForTimeout(600)
    const blocked = await board(page)
    assert.equal(blocked.boxes.length,20)
    assert.ok(Math.abs(blocked.boxes.find(b=>b.id===301).y-orange.y)<2)
    const removed = await exitRed(page)
    assert.deepEqual(removed,[20,19])
    await capture(tag+'-cleared',page)
    assert.ok(calls.includes(route+'op'))
    assert.equal(calls.filter(k=>k==='stage/eliminate').length,2)
    return {art:first.art, guide:first.guide, solved, wrongColorBlocked:true, removed, calls}
}

export async function play({page, control, mode, capture, web}) {
    const [backend] = await Promise.all([page,control].map(p=>web.ready(p,mode,base+'UILogin')))
    await waitUI(page, 'UILogin/loginBtn')
    const inventory = await web.inspectViews(control,views,loader)
    const battle = await playRound(page,false,capture)
    const casual = await playRound(control,true,capture)
    return {backend,inventory,battle,casual}
}
