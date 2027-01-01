import assert from 'node:assert/strict'
import { command } from './driver.mjs'
import levels from '../public/levels.json' with { type:'json' }

const root = 'Canvas/Outpost'
const keys = ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']

// 只读画面上真实的节点、结算和分数。只用 Playwright 的鼠标与按键推进。
async function inspect(page) {
    return page.evaluate(base=>{
        const node = key=>cc.find(base+'/'+key)
        const text = key=>node(key).getComponent(cc.Label).string
        const stage = Number(text('Arena/HUD/Stage'))
        if (node('Overlay/Result').activeInHierarchy) {
            return { end:text('Overlay/Result/Head'), stage, summary:text('Overlay/Result/Summary'),
                left:Number(text('Arena/HUD/Left')), score:Number(text('Arena/HUD/Score')),
                action:text('Overlay/Result/Primary/Caption') }
        }
        const point = n=>({x:n.x/54+9,y:6-n.y/54,dir:(Math.round(-n.angle/90)+4)%4})
        const actors = node('Arena/Field/Units').children.filter(n=>n.activeInHierarchy)
        const player = actors.find(n=>n.name==='Player')
        return { stage, player:player && point(player),
            enemies:actors.filter(n=>n.name.startsWith('Enemy')).map(point),
            ready:text('Arena/HUD/ChargeLabel')==='脉冲就绪' }
    },root)
}

export function rounds({page, web, count}) {
    const ui=web.createUI(root)
    assert.ok(count<=levels.length)
    let held, walls, stage, shots, pulse, captured
    async function release() {
        if (held) await page.keyboard.up(held)
        held = null
    }
    return {
        // 末关的下一步是选关页，没有第六关。自行核对每局实际关号和下一步。
        repeat:true, maxSteps:1400,
        async open({index,metric}) {
            await ui.click(page,index===1?'Home/Start':'Overlay/Result/Primary')
            await ui.wait(page,'Overlay',false)
            await ui.wait(page,'Arena/Field/Units/Player')
            const state=await inspect(page)
            stage = state.stage
            assert.equal(stage,index)
            metric('stage',stage)
            shots=false
            pulse=0
            captured=false
            walls=levels[stage-1].map.flatMap((row,y)=>[...row].flatMap((c,x)=>c==='X'?[{x,y}]:[]))
            return true
        },
        async step({capture}) {
            const s = await inspect(page)
            if (s.end) {
                await release()
                await page.keyboard.up('j')
                return null
            }
            if (!shots) { await page.keyboard.down('j'); shots=true }
            if (!s.player) { await page.waitForTimeout(80); return 'wait' }
            const {dir,tap,pulse:emp}=command(s.player,s.enemies,walls,s.ready)
            const key=keys[dir]
            if (key!==held) await release()
            if (emp) { await page.keyboard.press('k'); pulse++ }
            if (key && tap) await page.keyboard.press('Shift+'+key)
            else if (key && key!==held) {
                await page.keyboard.down(key)
                held=key
            }
            if (!captured && s.enemies.length>0 && !held) {
                captured=true
                await capture('combat')
            }
            await page.waitForTimeout(56)
            return key ? (tap?'turn':'drive') : 'fire'
        },
        async settle({metric}) {
            const s=await inspect(page), last=stage===levels.length
            assert.equal(s.stage,stage)
            assert.equal(s.end,last?'要塞攻克':'防守成功',s.summary)
            assert.equal(s.action,last?'选择关卡':'下一关')
            const total = levels[stage-1].wave.split(' ').length
            assert.ok(s.summary.includes('击毁 '+total+' / '+total))
            assert.equal(s.left,0)
            const best=await page.evaluate(i=>JSON.parse(localStorage.getItem('iron-outpost.preview.v1')).high[i],stage-1)
            assert.equal(best,s.score)
            metric('score',s.score)
            metric('kills',total)
            metric('pulse',pulse)
            return {ok:best>0}
        }
    }
}
