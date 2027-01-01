import assert from 'node:assert/strict'
export const root='Canvas/Theatre'
export const field='Stage/Content/'
export const modal='Overlay/Modal/Window/'
export const save=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('ccz.ios.web.1.0'))?.s)
export const controls=(page,web)=>{
    const ui=web.createUI(root)
    const click=path=>ui.click(page,path)
    const wait=path=>ui.wait(page,path)
    const stage=name=>click(field+name)
    const popup=name=>click(modal+name)
    const visible=path=>page.evaluate(p=>!!cc.find(p)?.activeInHierarchy,root+'/'+path)
    const waitForArmy=()=>page.waitForFunction(()=>{
        const s=JSON.parse(localStorage.getItem('ccz.ios.web.1.0'))?.s
        return s?.phase==='battle' && s.field.side===0 && s.field.units.some(u=>u.id===0 && !u.hidden && !u.done)
    })
    async function start(snap=async()=>{},pick=1) {
        await click('Welcome/Start')
        await wait(field+'Dialogue/Line')
        const opening=await save(page)
        assert.equal(opening.message.Message.trim(),'队长，咱们得快点！')
        await snap('opening')
        await stage('Continue')
        assert.equal((await save(page)).message.Message,'我知道！')
        await stage('Skip')
        await wait(field+'Choice/Choice1')
        await snap('choice')
        await stage('Choice/Choice'+pick)
        await stage('Skip')
        await waitForArmy()
        const s=await save(page)
        assert.equal(s.ambition,pick===1?60:40)
        assert.equal(s.field.round,2)
        assert.equal(s.field.name,'颍川之战')
        assert.equal(s.field.units.find(u=>u.id===0).equip[1],23)
        return s
    }
    const choose=async(reply=()=>1)=>{
        for(let i=0;i<50;i++) {
            if (await visible(field+'Formation')) return
            if (await visible(field+'Choice/Choice1')) await stage('Choice/Choice'+reply((await save(page)).message))
            else if (await visible(field+'Skip')) await stage('Skip')
            else await page.waitForTimeout(80)
        }
        throw Error('未抵达军议')
    }
    return {click,stage,popup,wait,start,visible,choose,waitForArmy}
}
