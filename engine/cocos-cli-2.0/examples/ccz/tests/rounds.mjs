import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {root,field,modal,save,controls} from './player.mjs'
const {route:main,alternate,orders,toggles,reply,victoryFlag}=createRequire(import.meta.url)('./route.cjs')

export function rounds({page,web,mode,scenario}) {
    const low=scenario==='alternate'
    const route=low ? alternate : main
    const {stage,click,popup,wait,start,visible,choose}=controls(page,web)
    let playing=false
    async function locate(name) {
        for(let i=0;i<8;i++) {
            if (await visible(modal+name)) return
            if (!await visible(modal+'Next')) break
            await popup('Next')
        }
        throw Error('未找到 '+name)
    }
    async function refit(capture,plan) {
        if (plan.buy) {
            await stage('Shop')
            if (plan.sell) {
                await popup('Mode')
                for (const [kind,id,qty] of plan.sell) {
                    await popup('Kind'+kind)
                    await locate('Stock'+id)
                    for (let n=0;n<qty;n++) await popup('Stock'+id+'/Trade')
                }
                await popup('Mode')
            }
            for (const [kind,id,qty] of plan.buy) {
                await popup('Kind'+kind)
                await locate('Stock'+id)
                for (let n=0;n<qty;n++) await popup('Stock'+id+'/Trade')
            }
            await capture('supply')
            await popup('Close')
            assert.equal((await save(page)).money,plan.money)
        }
        if (!plan.gear) return
        const before=await save(page)
        for (const who of new Set(plan.gear.map(([id])=>id))) {
            await stage('Roster')
            await locate('Officer'+who)
            await popup('Officer'+who)
            for (const [id,kind,item] of plan.gear) if (id===who) {
                await popup(kind?'Gear'+kind:'Consume')
                await locate('Wear'+item)
                await popup('Wear'+item)
            }
            if (who===0) await capture('equipment')
            await popup('Close')
            await popup('Close')
        }
        const equipped=await save(page)
        for (const [id,k,item] of plan.gear) {
            if (k) assert.equal(equipped.officers[id].equip[k],item)
            else assert.equal(equipped.officers[id].rank,before.officers[id].rank+plan.gear.filter(([who,kind])=>who===id&&!kind).length)
        }
    }
    async function deploy(camp,plan) {
        const ids=[...new Set([...camp.forced,...camp.roster])]
        let page=0
        for (const id of toggles(camp,plan)) {
            const pos=ids.indexOf(id)
            assert.ok(pos>=0)
            const destination=Math.floor(pos/15)
            while(page<destination) {await popup('Next');page++}
            while(page>destination) {await popup('Prev');page--}
            await popup('Hero'+id)
        }
    }
    async function reload(metric) {
        const before=await save(page)
        await page.reload()
        await web.ready(page,mode,root+'/Welcome/Load')
        await click('Welcome/Load')
        await popup('Slot0/Action')
        await wait(field+'Auto')
        const restored=await save(page)
        assert.deepEqual(restored,before)
        metric('reloads',1)
    }
    return {
        scenario:low?'alternate':undefined,
        timeoutMs:240000,
        screenshotTimeoutMs:30000,
        async open({index,metric,capture}) {
            playing=false
            const plan=orders[route[index-1]]
            if (index===1) {
                await start(undefined,low?2:1)
                await reload(metric)
                await capture('restored')
            } else {
                await stage('Next')
                await choose(low?reply:undefined)
                const camp=await save(page)
                assert.equal(camp.at,route[index-1])
                if (plan) await refit(capture,plan)
                await stage('Formation')
                await wait(modal+'March')
                if (plan) await deploy(camp,plan)
                await capture('troops')
                await popup('March')
                for (let n=0;n<15;n++) {
                    if (await visible(field+'Auto')) break
                    if (await visible(field+'Choice/Choice1')) await stage('Choice/Choice'+(plan?.choice||1))
                    else if (await visible(field+'Skip')) await stage('Skip')
                    else if (await visible('Overlay/Modal/WinConditionBg')) await click('Overlay/Modal/WinConditionBg')
                    else await page.waitForTimeout(120)
                }
                await wait(field+'Auto')
            }
            const current=await save(page)
            if (plan) assert.deepEqual(current.selected,plan.formation)
            assert.deepEqual(current.history,route.slice(0,index-1))
            assert.ok(current.field.units.length>0)
            metric('units',current.field.units.length)
            metric('stage-id',current.at)
            return route.indexOf(current.at)+1
        },
        async step() {
            if (!playing) {
                await stage('Speed')
                await stage('Speed')
                await stage('Auto')
                playing=true
                return 'auto'
            }
            await page.waitForFunction(()=>{
                const root='Canvas/Theatre/Stage/Content/'
                return ['Choice/Choice1','Victory','Defeat','Skip'].some(n=>cc.find(root+n)?.activeInHierarchy) || !!cc.find('Canvas/Theatre/Overlay/Modal/WinConditionBg')?.activeInHierarchy
            },null,{timeout:160000})
            if (await visible('Overlay/Modal/WinConditionBg')) {await click('Overlay/Modal/WinConditionBg');return 'objective'}
            if (await visible(field+'Choice/Choice1')) {await stage('Choice/Choice1');return 'choice'}
            if (await visible(field+'Skip')) {await stage('Skip');return 'skip'}
            return null
        },
        async settle({index,metric,capture}) {
            const s=await save(page)
            metric('turns',s.field.round)
            metric('money',s.money)
            metric('next-script',s.next)
            const ok=await visible(field+'Victory') && s.phase==='victory' && s.history.length===index &&
                s.history.at(-1)===s.at && s.flags[victoryFlag(s.at)]
            assert.deepEqual(s.history,route.slice(0,index))
            assert.equal(s.next,s.at===45 ? 58 : s.at+1)
            const afterStory=s.next===27?28:low && s.next===32?46:s.next
            const next=s.next===58 ? route.length+1 : route.indexOf(afterStory)+1
            if (ok && s.next===58) {
                await capture(low?'wuzhang':'jianye')
                await stage('Next')
                await wait(field+'Skip')
                assert.equal((await save(page)).at,58)
                await stage('Skip')
                await wait(field+'End')
                await wait(field+'WelcomeBg/Art')
                await page.waitForTimeout(240)
                const text=await page.evaluate(()=>cc.find('Canvas/Theatre/Stage/Content/Journey').getComponent(cc.Label).string)
                assert.ok(text.includes(route.length+' 战'))
                metric('ambition',s.ambition)
                metric('ending',58)
            }
            return {ok,passed:route.indexOf(s.at)+1,next}
        }
    }
}
