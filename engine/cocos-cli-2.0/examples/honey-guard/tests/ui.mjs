import assert from 'node:assert/strict'

// 只从实际节点和标签读取信息，输入全部经过画布。
export function forest(page, web, delay=85) {
    const ui = web.createUI('Canvas/Forest')
    const path = key => 'Canvas/Forest/' + key
    const value = key => page.evaluate(id => cc.find(id).getComponent(cc.Label).string, path(key))
    const visible = key => page.evaluate(id => cc.find(id).activeInHierarchy, path(key))
    async function expect(key, content) {
        await page.waitForFunction(([id, text]) => cc.find(id).getComponent(cc.Label).string === text,
            [path(key), content], { timeout: key === 'Sign/Region' ? 45000 : 8000 }).catch(async () => assert.equal(await value(key), content, key))
    }
    async function click(key) {
        await ui.click(page, key)
        await page.waitForTimeout(delay)
        // 章节图片按需读取。操作完成以加载层退出为准。
        if (key.startsWith('Overlay/Options/') || key.startsWith('Atlas/List/')) await ui.wait(page,'Transit',false)
    }
    const pad = i => click('Plots/Pad' + i)
    const card = i => click('Cards/Card' + i)
    const option = i => click('Overlay/Options/Option' + i)
    return { value, visible, expect, click, pad, card, option }
}
