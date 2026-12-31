import assert from 'node:assert/strict'
import { check, choose, root } from './field.mjs'

// 同一页完成三次操作。撤销前换一个选格，确认历史中记录的是被编辑的格。
export function rounds({ page, web, mode }) {
    assert.equal(mode, 'webgl')
    const ui = web.createUI(root)
    const route = ['A1', 'H8', 'D4']
    let id, phase = 0, last = 'D4'
    return {
        repeat:true,
        async open({ index }) {
            await check(page,last,0,false)
            id = route[(index-1) % route.length]
            phase = 0
            return true
        },
        async step({ capture }) {
            switch (phase++) {
                case 0:
                    await choose(page,id)
                    return 'select'
                case 1:
                    await ui.click(page,'Tools/Edit')
                    await check(page,id,1,true)
                    await capture('soil')
                    return 'till'
                case 2:
                    await choose(page,'E5')
                    await check(page,'E5',1,false)
                    return 'move'
                case 3:
                    await ui.click(page,'Tools/Undo')
                    return 'undo'
                default: return null
            }
        },
        async settle({ metric }) {
            await check(page,id,0,false)
            last = id
            metric('edits',1)
            metric('remaining',0)
            return { ok:true }
        }
    }
}
