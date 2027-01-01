import { loginForm } from '../../../tools/web-test.mjs'
import { createUI } from '../../../tools/web-test.mjs'
import assert from 'node:assert/strict'

export const endpoint = 'https://hlddzcptest.huanle.qq.com'
export const base = 'Canvas/UIRoot/RootCanvas/MiddlePanel/'
export const { wait: waitUI, click } = createUI(base)

export async function login(page, name) {
    const form = base + 'UILogin/'
    return loginForm(page, { endpoint, name, button: form + 'loginBtn', account: form + 'user/New EditBox',
        address: form + 'address/New EditBox', submit: () => click(page, 'UILogin/loginBtn') })
}
export async function board(page) {
    return page.evaluate(base => {
        const root = cc.find('Canvas/UIRoot')
        const manager = root._components.find(x => Array.isArray(x.activeCars))
        const game = root._components.find(x => x.mapDatas instanceof Map)
        const player = root._components.find(x => typeof x.getMapID === 'function')
        const box = cc.game.canvas.getBoundingClientRect(), vp = cc.view.getViewportRect()
        const cars = manager.activeCars.filter(c => cc.isValid(c,true)).map((n,i) => {
            const car = n._components.find(c => typeof c.OnClick === 'function')
            const world = (n.getChildByName('event') ?? n).convertToWorldSpaceAR(cc.v2())
            const p = cc.Camera.main ? cc.Camera.main.getWorldToScreenPoint(world) : world
            return { i, x: Math.round(box.left + (p.x * cc.view.getScaleX() + vp.x) * box.width / cc.game.canvas.width),
                y: Math.round(box.bottom - (p.y * cc.view.getScaleY() + vp.y) * box.height / cc.game.canvas.height),
                state: car?.state, color: car?.getColor(), type: car?.type, angle: n.angle,
                id: car?.getID(), seats: car?.getMaxpass(), front: car?.curFront, loaded: car?.getCurpass(),
                ready: !!(car && car.canChange() && car.isSpceialCarGo() && n.activeInHierarchy) }
        })
        return { level: player?.getMapID(), guide: cc.find(base+'UIGame/node/new')?.activeInHierarchy ? game?.newGuideStep : null,
            moves: game?.carGoCount, cars, passengers: manager.passMap.length,
            front: manager.passMap[0]?._components.find(c=>typeof c.getType === 'function')?.getType(),
            visible: cc.find(base.slice(0,-1))?.children?.filter(n => n.activeInHierarchy).map(n => n.name) }
    }, base)
}

export async function dispatchCar(page) {
    const before = await board(page)
    const available = before.cars.filter(c=>c.ready && (c.front <= 0 ||
        before.cars.some(other=>other.id===c.front && other.state!==1)))
    const car = before.guide ? before.cars[before.guide-1] :
        available.find(c=>c.color===before.front) ?? available[0]
    assert.ok(car, '盘面没有可直接驶出的车辆')
    await page.mouse.click(car.x, car.y)
    await page.waitForFunction(prev=>{
        const g = cc.find('Canvas/UIRoot')._components.find(x => x.mapDatas instanceof Map)
        return g.carGoCount > prev
    }, before.moves, {timeout:8000})
    return { car, before }
}
