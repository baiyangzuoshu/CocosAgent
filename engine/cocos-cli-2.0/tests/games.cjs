'use strict'
// 仓库示例的离线回归。只执行 CLI 本地流程，不调用各工程的 live.mjs。
const assert = require('node:assert/strict')
const path = require('node:path')
const { home, json } = require('../tools/common.cjs')
const { execFileSync } = require('node:child_process')

function checkGame(name) {
    const project = path.join(home, 'examples', name)
    // 各命令独立运行，避免多款游戏的编译缓存和浏览器状态累积在同一个进程里。
    function run(...args) {
        const data = execFileSync(process.execPath, [
            path.join(home, 'tools/cli.cjs'), ...args, '--project', project, '--json'
        ], { encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
        return JSON.parse(data)
    }
    const inventory = json(path.join(project, 'inventory.json'))
    const expected = {
        views: inventory.views.length,
        nodes: inventory.views.reduce((n, tree) => n + tree.count, 0)
    }
    const { views, message } = run('scene', 'validate')
    assert.equal(views.dynamicTrees, 0)
    assert.equal(views.trees, expected.views)
    assert.equal(views.nodes, expected.nodes)
    assert.equal(views.components, Object.values(inventory.components).reduce((a, b) => a + b))
    assert.equal(views.slots, views.nodes + views.components)
    console.log(name, message)
    const { result, report: inspect } = run('runtime', 'inspect', '--id', 'loginBtn')
    assert.equal(result.interactable, true)
    assert.equal(result.source.fileName, 'src/views/GUI/UILogin.tsx')
    assert.equal(json(inspect).initial.state.launching, false)
    console.log('PASS', name, '登录节点与启动状态', inspect)
    const verify = task => {
        const result = run('agent', 'verify', '--task', task)
        const receipt = json(result.report)
        assert.ok(receipt.pass)
        assert.deepEqual(receipt.events.map(e => e.phase), ['start', 'before', 'after', 'delivery'])
        assert.equal(receipt.documents.length, 3)
        console.log('PASS', name, task, result.report)
        return { report: receipt.browser, sha256: receipt.build }
    }
    const tested = verify('session')
    const report = json(tested.report)
    assert.equal(report.pass, true)
    assert.equal(report.build, tested.sha256)
    assert.deepEqual(report.runs.map(r => r.mode), ['canvas', 'webgl', 'offline'])
    for (const run of report.runs) assert.deepEqual(run.observations.inventory, expected)
    console.log('PASS', name, tested.sha256, tested.report)
    if (name === 'color-block-jam') {
        const batch = verify('rounds')
        const rounds = json(batch.report)
        assert.equal(rounds.source, 'local')
        assert.equal(rounds.build, tested.sha256)
        assert.equal(rounds.pass, true)
        assert.equal(rounds.completed, 20)
        assert.deepEqual(rounds.rounds[0].guides, [{ name: 'drag', handled: true }])
        assert.deepEqual(rounds.rounds.map(r => r.result.next), Array.from({length:20},(_,i)=>i+2))
        assert.deepEqual(rounds.rounds.map(r => r.metrics.eliminations), Array.from({length:20},(_,i)=>i%4+1))
        assert.ok(rounds.summary.actions.drag >= 50)
        console.log('PASS 华容道连续二十关', batch.report)
    }
}

for (const name of ['link-up', 'car', 'color-block-jam']) checkGame(name)
