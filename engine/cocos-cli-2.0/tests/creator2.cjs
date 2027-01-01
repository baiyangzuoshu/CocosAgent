'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { directory, home, json } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')
const { operations } = require('../tools/commands.cjs')
const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'creator2-'))
const source = path.join(dir, '原始 工程')
const output = path.join(dir, 'project')
const migrate = (dest = output) => execute('migrate', { source, output: dest, target: 'creator2' })
function write(file, value) {
    const full = path.join(source, file)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, typeof value === 'string' ? value : JSON.stringify(value))
}
const read = file => fs.readFileSync(path.join(output, file), 'utf8')
const uuid = n => n + '0000000-0000-0000-0000-000000000000'
const slot = __id__ => ({ __id__ })
const node = (__type__, _name) => ({ __type__, _name, _children: [], _components: [],
    _color: { r: 255, g: 255, b: 255 }, _anchorPoint: { x: .5, y: .5 },
    _contentSize: { width: 320, height: 640 } })
const tree = [
    { __type__: 'cc.SceneAsset', scene: slot(1) },
    { ...node('cc.Scene', ''), _children: [slot(2)] },
    { ...node('cc.Node', 'Canvas'), _components: [slot(3), slot(4), slot(5)] },
    { __type__: 'cc.Canvas', _designResolution: { __type__: 'cc.Size', width: 320, height: 640 } },
    { __type__: 'cc.Camera', _renderStages: 1 },
    { __type__: '00000' + 'A'.repeat(18), target: slot(2), events: [slot(6)] },
    { __type__: 'cc.ClickEvent', target: slot(2), handler: 'touch', customEventData: 'abc' }
]
async function test() {
    assert.ok(!Object.hasOwn(operations, 'migrate'))
    await assert.rejects(migrate(), { code: 'MIGRATE_INPUT' })
    write('project.json', { version: '3.8.7' })
    await assert.rejects(migrate(), { code: 'PROJECT_VERSION' })
    write('project.json', { version: '2.4.15', name: '空场景' })
    await assert.rejects(migrate(path.join(source, 'sub', 'copy')), { code: 'MIGRATE_INPUT' })
    write('settings/builder.json', { startScene: uuid(2) })
    write('assets/main.fire', tree)
    write('assets/main.fire.meta', { uuid: uuid(2) })
    const code = 'const { ccclass } = cc._decorator\n@ccclass export default class Unit extends cc.Component { touch() {} }'
    write('assets/Unit.ts', code)
    write('assets/Unit copy.ts', code)
    write('assets/Unit.ts.meta', { uuid: uuid(0) })
    write('assets/Unit copy.ts.meta', { uuid: uuid(2) })
    await assert.rejects(migrate(), { code: 'MIGRATE_META' })
    write('assets/Unit copy.ts.meta', { uuid: uuid(1) })
    const bad = structuredClone(tree)
    bad[5].target = { __uuid__: 'unknown' }
    write('assets/main.fire', bad)
    await assert.rejects(migrate(), { code: 'MIGRATE_ASSET' })
    assert.ok(!fs.existsSync(output))
    write('assets/main.fire', tree)
    // 用本仓库的精简声明模拟 Creator 导出类型，测试不依赖示例游戏。
    const types = fs.readFileSync(path.join(home, 'packages/runtime/engine.d.ts'), 'utf8')
        .replace('const assetManager: {', 'const assetManager: { releaseAsset(a: Asset): void;')
        .replace('const Director: {', 'const Director: { EVENT_AFTER_SCENE_LAUNCH: string;')
        .replace('class Node {', 'class Node { children: Node[];')
    write('creator.d.ts', types + '\ndeclare namespace cc { const _decorator: any }')
    const result = await migrate()
    assert.equal(result.start, 'main')
    assert.equal(result.warnings.length, 1)
    assert.match(read('src/views/main.tsx'), /"_renderStages":3/)
    assert.match(read('src/views/main.tsx'), /"clickEvent":\{"target":\{"slot":2\}/)
    assert.match(read('src/game/Unit.ts'), /@ccclass\("Unit"\)/)
    assert.match(read('src/game/Unit copy.ts'), /@ccclass\("Unit_1/)
    assert.equal(json(path.join(output, 'inventory.json')).views[0].count, 1)
    assert.equal(read('src/main.ts').includes(source), false)
    await assert.rejects(migrate(), { code: 'PROJECT_EXISTS' })
    assert.deepEqual(json(path.join(source, 'assets/main.fire')), tree)
    const built = await prepare(output, {})
    const kit = require('../tools/agent-kit.cjs')
    const context = await execute('agent', { target:'context', project:output, task:'migrate' })
    assert.equal(context.docs.skill.name, 'skills/creator2-migrate/SKILL.md')
    assert.equal(kit.audit(output, built.views).clicks, 1)
    fs.appendFileSync(path.join(output,'src/views/main.tsx'), '\n// edited\n')
    assert.throws(() => kit.audit(output, built.views), { code:'MIGRATE_VIEW' })
    console.log('PASS Creator 2.4 迁移、路径保护、UUID 校验、组件重名、事件和无图片场景编译')
}
test().catch(err => { console.error(err.message); process.exitCode = 1 })
