import { loginForm, dragPath } from '../../../tools/web-test.mjs'
import { createUI } from '../../../tools/web-test.mjs'
import assert from 'node:assert/strict'

export const endpoint = 'https://hlddzcptest.huanle.qq.com'
export const api = endpoint + '/koigame/colorblockjam/'
export const base = 'Canvas/UIRoot/RootCanvas/MiddlePanel/'
export const { wait: waitUI, click } = createUI(base)

export async function login(page, name) {
    const form = base + 'UILogin/'
    return loginForm(page, { endpoint, name, button: form + 'loginBtn', account: form + 'user/New EditBox',
        address: form + 'address/New EditBox', submit: () => click(page, 'UILogin/loginBtn') })
}

// 读取运行中的节点及画布投影。所有盘面操作都经鼠标输入。
export async function board(page) {
    return page.evaluate(base => {
        const game = cc.find(base + 'UIGame')
        const grid = game?.getChildByName('map')?.getChildByName('map')
        if (!grid) return null
        const canvas = cc.game.canvas, box = canvas.getBoundingClientRect(), vp = cc.view.getViewportRect()
        const pieces = grid.children.filter(n=>n.activeInHierarchy && /^(box|door)/.test(n.name)).map(node=>{
            const info = node._components.find(c=>c.info?.id!=null)?.info
            const world = node.convertToWorldSpaceAR(cc.v2())
            const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
            return {id:info?.id,color:info?.color,name:node.name,
                x:box.left + (p.x * cc.view.getScaleX() + vp.x) * box.width / canvas.width,
                y:box.bottom - (p.y * cc.view.getScaleY() + vp.y) * box.height / canvas.height}
        })
        return {boxes:pieces.filter(p=>p.name.startsWith('box')),doors:pieces.filter(p=>p.name.startsWith('door')),
            guide:!!game.getChildByName('new')?.activeInHierarchy, art:game.getChildByName('3D')?.activeInHierarchy?'3D':'2D',
            music:cc.audioEngine.isMusicPlaying()}
    }, base)
}

export async function drag(page, from, to) {
    await dragPath(page, from, [to], { steps: 20, hold: 100, release: 150 })
}

export async function exitRed(page) {
    const before = await board(page)
    const red = before.boxes.find(b=>b.id===0 || b.id===300)
    const exit = before.doors.find(d=>d.id===101)
    assert.equal(red.color,1)
    assert.equal(exit.color,red.color)
    await drag(page,red,{x:red.x,y:red.y - 2.4*Math.abs(red.y-exit.y)})
    await page.waitForFunction(([path,expected])=>{
        const map = cc.find(path)
        return map && map.children.filter(n=>n.name.startsWith('box')).length === expected
    },[base+'UIGame/map/map',before.boxes.length-1],{timeout:6500})
    await page.waitForTimeout(850)
    const after = await board(page)
    assert.ok(!after.boxes.some(b=>b.id===red.id))
    return [before.boxes.length,after.boxes.length]
}
