import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forest } from './ui.mjs'

const orders = JSON.parse(readFileSync(new URL('./orders.json', import.meta.url), 'utf8'))
const stages = JSON.parse(readFileSync(new URL('./stages.json', import.meta.url), 'utf8'))
const waves = stages.map(row => row[1])
const kills = stages.map(row => row[2])

export async function rounds({ page, web, count }) {
    assert.ok(count >= 1 && count <= orders.length, '超出六章战役范围')
    const { value, visible, expect, click, pad, card, option } = forest(page, web, 24)
    const storage = () => page.evaluate(() => JSON.parse(localStorage.getItem('honeygrove-defense-v1')))
    const region = async () => parseInt(await value('Sign/Region'), 10)
    const spot = n => 'Plots/Pad' + n + '/'
    const built = n => visible(spot(n) + 'Plant')
    const gold = async () => Number(await value('Gold'))
    async function prepare(plan) {
        for (const [n, k] of plan) {
            if (await built(n)) continue
            const price = Number(await value('Cards/Card' + k + '/Cost'))
            const before = await gold()
            if (price > before) continue
            await pad(n)
            await card(k)
            await expect('Gold', String(before - price))
            assert.ok(await built(n))
        }
        for (const [n] of plan) {
            if (await gold() < 65) break
            if (!(await built(n))) continue
            const rank = spot(n) + 'Rank/Stars'
            const level = (await value(rank)).length
            if (level === 3) continue
            await pad(n)
            const fee = Number((await value('Cards/Card0/Cost')).replace('−', ''))
            assert.ok(fee > 0)
            if (fee <= await gold()) {
                await card(0)
                await expect(rank, '★'.repeat(level + 1))
            }
            await card(2)
        }
    }
    return {
        first: 1, timeoutMs: 300000, screenshotTimeoutMs: 45000,
        async open({ index }) {
            if (index === 1) {
                await click('Grove/Depart')
                for (let i=0;i<4;i++) await click('Speed')
            } else await option(0)
            await expect('Speed/Value', '×12')
            const id = String(index).padStart(2, '0')
            await expect('Sign/Region', id + ' / 60  ' + stages[index - 1][0])
            assert.equal(await visible('Overlay'), false)
            const current = await region()
            await expect('Wave', '0 / ' + waves[current - 1])
            await expect('Lives', '10')
            return current
        },
        async step({ capture, metric }) {
            if (await visible('Overlay')) return null
            const level = await region() - 1
            const wave = parseInt(await value('Wave'), 10) + 1
            await prepare(orders[level])
            const saved = await storage()
            assert.equal(saved.checkpoint.cleared, wave - 1)
            assert.equal(saved.checkpoint.gold, await gold())
            // 先在浏览器中监听战斗、首领与血条，再从画布迎战。短波可能在两次往返间结束。
            const expected=wave+' / '+waves[level]
            const listeners = [page.waitForFunction(label=>{
                const read = id => cc.find('Canvas/Forest/'+id).getComponent(cc.Label).string
                return read('Wave')===label && read('Ready/Action')==='闪电'
            },expected,{timeout:45000})]
            const finalWave=wave===waves[level]
            if (finalWave || (wave===3 && level%10===0)) {
                const photo=finalWave?'boss':'combat'
                listeners.push(page.waitForFunction(({expected,finalWave})=>{
                    const at=id=>cc.find('Canvas/Forest/'+id)
                    if(at('Wave').getComponent(cc.Label).string!==expected)return false
                    const units=at('Swarm').children
                    if(!finalWave)return units.length>=2
                    return at('Sign/Danger').activeInHierarchy && units.some(n=>
                        n.getChildByName('Shell').getComponent(cc.Sprite).spriteFrame.name==='bug3')
                },{expected,finalWave},{timeout:60000}).then(async()=>{
                    await capture(photo)
                    metric(photo,1)
                }))
            }
            await Promise.all([...listeners,click('Ready')])
            await page.waitForFunction(() => cc.find('Canvas/Forest/Overlay').activeInHierarchy ||
                cc.find('Canvas/Forest/Ready/Action').getComponent(cc.Label).string === '迎战',
                null, { timeout: 60000 })
            metric('waves', wave)
            if (!(await visible('Overlay'))) {
                assert.equal((await storage()).checkpoint.cleared, wave)
                await expect('Lives', '10')
            }
            return 'wave'
        },
        async settle({ metric }) {
            const passed = await region()
            await expect('Overlay/Heading', passed === stages.length ? '蜜林全境守住了！' : '守护成功')
            await expect('Overlay/Options/Option0/Title', passed === stages.length ? '再战第一关' : passed % 10 === 0 ? '前往下一章' : '前往下一关')
            const total = waves[passed - 1]
            await expect('Wave', total + ' / ' + total)
            const match = /^击退 (\d+) 只\s+蜂屋生命 (\d+) \/ 10$/.exec(await value('Overlay/Detail'))
            assert.ok(match, '未能无损守住蜂屋')
            assert.equal(Number(match[1]), kills[passed - 1])
            const profile = await storage()
            assert.equal(profile.level + 1, passed)
            assert.equal(profile.checkpoint, undefined)
            assert.equal(profile.player.counts.clears, passed)
            assert.equal(profile.player.bag.energy, 20)
            assert.equal(profile.player.last.kills, kills[passed-1])
            assert.equal(profile.player.last.won, true)
            assert.equal(profile.player.last.stars, 3)
            assert.equal(profile.player.last.level, passed-1)
            assert.ok(Object.values(profile.player.last.damage).some(n=>n>0))
            assert.deepEqual(profile.stars.slice(0, passed), Array(passed).fill(3))
            const awarded = await page.evaluate(() => cc.find('Canvas/Forest/Overlay/Medals').children
                .filter(n => n.activeInHierarchy && n.opacity === 255).length)
            assert.equal(profile.stars[passed - 1], awarded)
            const lives = Number(await value('Lives'))
            assert.equal(lives, Number(match[2]))
            metric('lives', lives)
            metric('stars', awarded)
            metric('kills', Number(match[1]))
            metric('gold', await gold())
            // 进度游标是首个未通关的位置。61 表示六十关全部通关，界面提供重玩。
            const cursor = profile.stars.findIndex(n => !n)
            const next = (cursor < 0 ? profile.stars.length : cursor) + 1
            return { ok: lives === 10 && awarded === 3, passed, next }
        }
    }
}
