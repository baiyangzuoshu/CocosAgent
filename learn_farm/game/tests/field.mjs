import assert from 'node:assert/strict'

export const root = 'Canvas/FieldView'

export function inspect(page) {
    return page.evaluate(root => {
        const label = path => cc.find(root+'/'+path).getComponent(cc.Label).string
        return {
            selected: label('Tools/Cell'),
            kind: label('Tools/Kind'),
            action: label('Tools/Edit/Action'),
            count: label('Progress/Count'),
            undo: cc.find(root+'/Tools/Undo').getComponent(cc.Button).interactable
        }
    }, root)
}

export async function check(page, selected, count, soil, undo = count > 0) {
    const actual = await inspect(page)
    assert.deepEqual(actual, {
        selected, count: '已开垦  ' + count + ' / 64', undo,
        kind: soil ? '耕地' : '草地', action: soil ? '恢复草地' : '开垦地块'
    })
}

// 测试只沿投影方向求 CSS 点击位置。反向射线与坐标离散计算全部由实际游戏处理。
export function project(page, x, z, height=0) {
    return page.evaluate(([x,z,height]) => {
        const cam = cc.find('FarmCamera').getComponent(cc.Camera)
        const p = cam.getWorldToScreenPoint(cc.v3(x,height,z))
        const canvas = cc.game.canvas, view = cc.view
        const r = canvas.getBoundingClientRect(), vp = view.getViewportRect()
        return {
            x: r.left + (p.x * view.getScaleX() + vp.x) * r.width / canvas.width,
            y: r.bottom - (p.y * view.getScaleY() + vp.y) * r.height / canvas.height
        }
    }, [x,z,height])
}
export function center(page, name) {
    return project(page, name.charCodeAt(0)-65+.5, Number(name[1])-.5)
}

export async function choose(page, expected) {
    const {x,y} = await center(page, expected)
    const size = page.viewportSize()
    assert.ok(x > 0 && y > 0 && x < size.width && y < size.height, expected+' 超出屏幕')
    await page.mouse.click(x,y)
    const actual = (await inspect(page)).selected
    assert.equal(actual, expected, JSON.stringify({size,x,y,expected,actual}))
    return { x:+x.toFixed(2), y:+y.toFixed(2), expected, actual }
}
