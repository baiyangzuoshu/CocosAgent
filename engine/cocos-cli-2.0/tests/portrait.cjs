'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { home, directory, json, walk } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { prepare } = require('../tools/build.cjs')

const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'portrait-'))
const project = path.join(dir, 'game')
const file = name => path.join(project, name)
const write = (name, text) => fs.writeFileSync(file(name), text)
const read = name => fs.readFileSync(file(name), 'utf8')
const run = (command, target, options) => execute(command, { project, target, ...options })

async function resources() {
    const source = read('public/catalog.json')
    const data = JSON.parse(source)
    assert.deepEqual((await run('asset', 'analyze')).result, {
        catalog: 'public/catalog.json', frames: 4, fonts: 0, ttfs: 0, clips: 0, atlases: 0,
        tables: 1, audio: 0, keys: 5, files: 5, referenced: 5
    })
    const reject = async (change, fragment) => {
        const invalid = structuredClone(data)
        change(invalid)
        write('public/catalog.json', JSON.stringify(invalid))
        await assert.rejects(prepare(project, {}), e => e.code === 'ASSET_CATALOG' && e.message.includes(fragment))
    }
    await reject(c => c.frames.star.file = 'assets/gone.png', 'gone.png')
    await reject(c => c.frames.star.rect = [0, 0, 9000, 100], '越界')
    await reject(c => c.tables.star = 'public/messages.json', '冲突')
    await reject(c => c.atlases = { icons: { one: 'missing' } }, 'missing')
    await reject(c => c.clips = { move: { value: { asset: 'lost' } } }, 'lost')
    await reject(c => c.tables.messages = 'public/../../private.json', 'private.json')
    write('public/catalog.json', source)
    const view = read('src/view.tsx')
    write('src/view.tsx', view.replace("sprite('sky')", "{type:'Sprite', props:{spriteFrame:{asset:'unknown'}}}"))
    await assert.rejects(prepare(project, {}), e => e.code === 'ASSET_CATALOG' && /src\/view.tsx:\d+/.test(e.message))
    write('src/view.tsx', view)
    console.log('PASS 资源路径、裁剪、重名、图集、动画和 TSX 静态引用检查')
}

async function runtimes() {
    const local = await prepare(project, {})
    assert.doesNotMatch(local.files.get('game.js').toString(), /__COCOS_BRIDGE__|jsxDEV|[Ll]ink[Uu]p|hlddz|ResLLK/)
    const config = read('cocos.json')
    const builtin = JSON.stringify({ ...JSON.parse(config), runtime: 'builtin-web' })
    write('cocos.json', builtin)
    await assert.rejects(prepare(project, {}), { code: 'RUNTIME_CONFLICT' })
    const demo = path.join(dir, 'builtin')
    fs.cpSync(project, demo, { recursive: true, filter: p => ![file('src/runtime'), file('.cocos'), file('dist')].includes(p) })
    write('cocos.json', config)
    const shared = await prepare(demo, {})
    assert.deepEqual(shared.manifest, local.manifest)
    const dev = await prepare(demo, {}, true)
    assert(dev.manifest.modules.includes('src/runtime/web/layout.ts'))
    assert(!dev.files.get('game.js').toString().includes(home.replaceAll('\\', '/')))
    console.log('PASS 内置源码与工程内源码生成相同清单，拒绝混用，发布无开发入口')
}

// 独立测试工程额外挂载两个资源目录，检查不同实例、前向引用和销毁，避免给游戏增加测试入口。
async function isolation() {
    write('src/main.tsx', `import { Piece, createResources, startWebGame, template } from '@cocos/runtime/web'

function Card() {
    return <Piece name="Card" size={[80,80]} parts={[{type:'Button', props:{target:{slot:9}}}]}>
        <Piece name="Target" slot={9} size={[80,80]} />
    </Piece>
}
let checks = 0
function valid(value: boolean) {
    if (!value) throw new Error('check ' + checks)
    checks++
}
startWebGame({
    scene: 'Test', snapshot: () => ({ checks }),
    async mount(root) {
        const options = { views: { Card }, catalog: { tables: { copy: 'public/messages.json' } } }
        const first = createResources(options), second = createResources(options)
        valid(first.prepare() === first.prepare())
        valid(first.preload() === first.preload())
        const [one, same, other] = await Promise.all([first.asset('copy'), first.asset('copy'), second.asset('copy')])
        valid(one === same && other !== one)
        valid((await first.asset('copy', cc.JsonAsset)) === one)
        valid(await first.asset('copy', cc.SpriteFrame).then(() => false, e => e.message.includes('copy')))
        const a = await first.instantiate('Card'), b = await second.instantiate('Card')
        valid(a.getComponent(cc.Button)!.target === a.getChildByName('Target'))
        valid(b.getComponent(cc.Button)!.target !== a.getComponent(cc.Button)!.target)
        a.destroy()
        first.dispose()
        first.dispose()
        valid((await second.asset('copy')) === other)
        valid(await first.asset('copy').then(() => false, () => true))
        b.parent = root
        for (const [view, reason] of [
            [() => <Piece name="Double" size={[1,1]} slot={Number(0)} parts={[{slot:0,type:'Label'}]} />, 'slot'],
            [() => <Piece name="Missing" size={[1,1]} parts={[{type:'Button',props:{target:{slot:Number(8)}}}]} />, '未注册 8'],
            [() => <Piece name="Invalid" size={[1,1]} parts={[{type:'Node'}]} />, '组件 Node']
        ] as const) {
            let message = ''
            try { cc.instantiate(template(view)) } catch (error) { message = String(error) }
            valid(message.includes(reason))
        }
    }
})`)
    const runInfo = await run('runtime', 'tree')
    const { initial, requests } = json(runInfo.report)
    assert.equal(initial.state.checks, 12)
    assert.deepEqual(initial.nodes.map(node => node.id), ['Card', 'Target'])
    assert.equal(requests.filter(([, url]) => url.endsWith('/messages.json')).length, 2)
    console.log('PASS 两个目录缓存隔离、并发合并、引用解析、槽位诊断及销毁后的实例清理')
}

async function main() {
    const created = await execute('create', { target: project, template: 'portrait' })
    assert.equal(created.entry, 'src/main.tsx')
    assert.equal(json(file('tsconfig.json')).compilerOptions.strict, true)
    for (const name of walk(project)) {
        if (!name.endsWith('.png') && name !== '.cocos/engine.json') {
            assert.doesNotMatch(read(name), /LinkUp|ResLLK|hlddz|llk_test_|星潮灯塔|[A-Z]:\\\\/i, name)
        }
    }
    await resources()
    await runtimes()
    const { nodes } = await run('scene', 'validate')
    assert(nodes.some(n => n.type === 'Piece' && n.id === 'Board' && n.source.fileName === 'src/view.tsx'))
    const context = await run('agent', 'context', { task: 'play' })
    assert.deepEqual(Object.keys(context.docs), ['knowledge', 'rule', 'skill'])
    const verified = await run('agent', 'verify', { task: 'play', renderer: 'webgl' })
    const log = json(verified.browser)
    assert.deepEqual(log.viewport, { width: 375, height: 667 })
    assert.equal(log.steps[0].target.source.fileName, 'src/view.tsx')
    assert.equal(log.steps[0].target.key, 0)
    assert.equal(log.steps.at(-1).after.state.count, 0)
    console.log('PASS 竖屏开发版真实点击、TSX 来源和四阶段工作流', verified.report)
    const tested = await run('test')
    assert.deepEqual(tested.cases, ['canvas', 'webgl', 'offline'])
    console.log('PASS 竖屏发布版全亮、重开、旋转、长屏和离线单文件', tested.report)
    await isolation()
}
main().catch(error => {
    console.error(dir, error)
    process.exitCode = 1
})
