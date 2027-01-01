'use strict'
// 独立的一分钟浏览器回归。真实等待，验证模板项目可以只用公开回调接入长测。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { home, directory, json } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const base = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'soak-'))
const project = path.join(base, 'game')
const file = name => path.join(project, name)

async function main() {
    await execute('create', { target: project, template: 'star-tide' })
    const cfg = file('.agents/hooks/workflow.json')
    const config = json(cfg)
    config.tasks.collect = { ...config.tasks.rounds, title: '持续收集星光', scenario: 'collect', rounds: 2, soak: 1 }
    fs.writeFileSync(cfg, JSON.stringify(config, null, 2))
    fs.copyFileSync(file('tests/rounds.mjs'), file('tests/base.mjs'))
    fs.writeFileSync(file('tests/rounds.mjs'), `import assert from 'node:assert/strict'
import { rounds as base } from './base.mjs'
export async function rounds(options) {
    assert.equal(options.soakMinutes, 1)
    assert.equal(options.scenario, 'collect')
    const { page, web } = options
    const ui = web.createUI()
    const balance = () => page.evaluate(() => Number(cc.find('Canvas/Wallet/Balance').getComponent(cc.Label).string))
    let count = 0
    return { ...await base(options), scenario: 'collect', soak({ metric, capture }) {
        return {
            async tick() {
                const before = await balance()
                await ui.click(page, 'Collect')
                await ui.wait(page, 'FlyingStar', false)
                assert.equal(await balance(), before + 10)
                metric('clicks', ++count)
            },
            async verify() {
                assert.ok(count > 0)
                assert.equal(await balance(), 120 + count * 10)
                await capture('wallet')
            }
        }
    } }
}`)
    const result = await execute('agent', { project, target: 'verify', task: 'collect', renderer: 'webgl' })
    const receipt = json(result.report)
    const report = json(receipt.browser)
    const dir = path.dirname(receipt.browser)
    assert.deepEqual(receipt.events.map(e => e.phase), ['start', 'before', 'after', 'delivery'])
    assert.equal(receipt.build, report.build)
    assert.equal(report.completed, 2)
    assert.equal(report.scenario, 'collect')
    assert.ok(report.pass && report.soak.pass && report.soak.summary.seconds >= 60)
    assert.ok(report.soak.summary.samples >= 2 && report.soak.summary.averageFps > 0)
    assert.ok(receipt.screenshots.includes(path.join(dir, 'soak-wallet.png')))
    assert.match(fs.readFileSync(path.join(dir, 'report.md'), 'utf8'), /\(soak\.svg\)/)
    assert.match(fs.readFileSync(path.join(dir, 'soak.svg'), 'utf8'), /<polyline/)
    console.log('PASS 持续收集、两轮前置、1 分钟帧率与 JS 堆、曲线、截图和四阶段交付', report.soak.summary, result.report)
}
main().catch(err => { console.error(base, err); process.exitCode = 1 })
