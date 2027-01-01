import assert from 'node:assert/strict'
import { tutorial, layout, merge, press, uiRoot, claim, reload, guideRoot } from './defense.mjs'

const close = {
    gameSign: 'btn_close', gameUpgrade: 'getBtn2', gameGoldWheel: 'btnCloseNode',
    gameGetOtherTurret: 'getBtn closeLabel getBtn2', gameTreasure: 'closeBtn closeLabel', gameHeavenReward: 'closeLabel btn_videoGet',
    gameOnLinePrize: 'btn_common btn_get', gameTurretRandomRed: 'btn_closeNode',
    gameRandomRedPrize: 'btn_closeNode', gameGetVideoTurret: 'getBtn'
}

export async function rounds({page, web, mode}) {
    await web.ready(page,mode,guideRoot)
    const popup = () => page.evaluate(() =>
        cc.find('Canvas/PopBox').children.filter(n=>n.activeInHierarchy).at(-1)?.name)
    let wave, highest
    return {
        maxSteps: 400,
        async open({metric}) {
            const start = await layout(page)
            assert.equal(start.savedStage,start.stage)
            wave = start.stage
            highest = start.highest
            metric('start-product',start.product)
            return Number(start.stage.split('-')[0])
        },
        async step({capture,metric}) {
            const pop = await popup()
            if (pop === 'gameGuide') {
                await tutorial(page, name=>capture('guide-'+name))
                return 'tutorial'
            }
            if (pop === 'gamePassReward2') return null
            if (pop) {
                assert.ok(close[pop], '未处理的弹窗 ' + pop)
                // 关闭按钮可能延迟出现，期间结算也可能已经切换了弹窗。
                await page.waitForTimeout(400)
                const handle = await page.waitForFunction(({pop,names})=>{
                    const root = cc.find('Canvas/PopBox').children.filter(n=>n.activeInHierarchy).at(-1)
                    if (root?.name !== pop) return 'changed'
                    const visible = root.getComponentsInChildren(cc.Button).filter(b=>
                        b.enabled && b.interactable && b.node.activeInHierarchy && b.node.opacity)
                    return names.find(name=>visible.some(b=>b.node.name === name))
                }, {pop, names: close[pop].split(' ')}, {timeout:8000})
                const name = await handle.jsonValue()
                await handle.dispose()
                if (name === 'changed') return 'transition'
                await press(page, 'Canvas/PopBox/'+pop, name)
                await page.waitForTimeout(420)
                return 'dialog'
            }
            const state = await layout(page)
            if (state.stage !== wave) {
                wave = state.stage
                await capture('wave-'+wave)
            }
            if (state.highest > highest) {
                highest = state.highest
                metric('highest',highest)
            }
            // 根据格子上的实际等级选择一对同级炮塔，合成之后再读取棋盘。
            const seen = new Map()
            for (const [slot,level] of state.turrets) {
                if (seen.has(level)) {
                    await merge(page,seen.get(level),slot)
                    await page.waitForTimeout(330)
                    return 'drag'
                }
                seen.set(level,slot)
            }
            // 第三关起多只怪物会同时进场。持续购买与合成，库存用尽时从同一按钮领取补给。
            const stage = Number(state.stage.split('-')[0])
            if (state.turrets.length < 11 && highest < Math.min(38, 6 + 2 * stage)) {
                await press(page,uiRoot+'/bottomBox','turret')
                await page.waitForTimeout(230)
                return state.product ? 'buy' : 'supply'
            }
            await page.waitForTimeout(750)
            return 'watch'
        },
        async settle({capture,metric,index}) {
            const {win,next,amount} = await claim(page, capture)
            metric('reward',amount)
            metric('end-coins',next.coins)
            metric('end-product',next.product)
            metric('end-highest',next.highest)
            if (index === 1) {
                await reload(page,web,mode,capture)
                metric('reloads',1)
            }
            const passed = Number(win.stage.split('-')[0])
            return {ok: win.monsters === 0 && next.coins >= win.coins + amount,
                passed, next: Number(next.stage.split('-')[0])}
        }
    }
}
