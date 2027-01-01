'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { home, directory, json } = require('../tools/common.cjs')
const { execute } = require('../tools/core.cjs')
const { writeRounds } = require('../tools/round-report.cjs')

const here = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'round-tests-'))

async function contracts() {
    const { runRounds } = await import('../tools/rounds.mjs')
    const timeouts = []
    const page = { screenshot: async ({ timeout }) => {
        timeouts.push(timeout)
        return Buffer.from('fixture')
    } }
    async function run(changes, failure, options = {}) {
        const dir = fs.mkdtempSync(path.join(here, 'case-'))
        const report = { source: 'local', mode: 'fixture' }
        let moves, handled, opens = 0
        const adapter = {
            first: 4,
            open: ({ stage }) => { moves = handled = 0; return stage },
            guide: () => handled === moves ? { name: 'intro', handle: () => { handled++ } } : null,
            step: () => moves++ ? null : 'slide',
            settle: ({ stage, metric }) => {
                metric('removed', 1)
                return { ok: true, passed: stage, next: stage + 1, token: 'private-test-field' }
            },
            ...changes
        }
        const open = adapter.open
        adapter.open = ctx => { opens++; return open(ctx) }
        const work = runRounds({ page, count: 2, dir, adapter, report, save: () => writeRounds(dir, report), ...options })
        if (failure) await assert.rejects(work, { code: failure })
        else await work
        const disk = json(path.join(dir, 'report.json'))
        assert.equal(disk.pass, !failure)
        assert.equal(disk.failure?.code, failure)
        assert.equal(opens, failure ? 1 : 2)
        assert.equal(disk.completed, failure ? 0 : 2)
        assert.ok(!JSON.stringify(disk).includes('private-test-field'))
        if (failure && !options.canCapture) assert.ok(disk.rounds[0].screenshots.includes('01-failed.png'))
        for (const file of disk.rounds.flatMap(r => r.screenshots)) {
            assert.equal(path.dirname(path.resolve(dir, file)), dir)
            assert.ok(fs.existsSync(path.join(dir, file)))
        }
        return disk
    }
    const pass = await run({})
    assert.deepEqual(pass.rounds.map(r => r.result.next), [5, 6])
    assert.equal(pass.summary.guides, 4)
    assert.equal(pass.summary.screenshots, 8)
    assert.deepEqual(pass.summary.actions, { slide: 2 })
    assert.deepEqual(timeouts.splice(0), Array(8).fill(5000))
    await run({ screenshotTimeoutMs: 30000 })
    assert.deepEqual(timeouts.splice(0), Array(8).fill(30000))
    for (const screenshotTimeoutMs of [0, -1, 1.5, 60001]) {
        await assert.rejects(runRounds({
            page, count: 1, adapter: { open() {}, step() {}, settle() {}, screenshotTimeoutMs }
        }), { code: 'INVALID_TEST' })
    }
    const hidden = await run({ open: () => 2 }, 'ROUND_OPEN', { canCapture: async () => false })
    assert.equal(hidden.summary.screenshots, 0)
    await run({ guide: () => ({ name: 'loop', handle() {} }), maxGuides: 2 }, 'ROUND_GUIDE')
    await run({ guide: () => ({ name: 'blocked', handle: () => false }) }, 'ROUND_GUIDE')
    await run({ guide: undefined, step: () => 'click', maxSteps: 2 }, 'ROUND_LIMIT')
    await run({ step: () => new Promise(() => {}), timeoutMs: 50 }, 'ROUND_TIMEOUT')
    await run({ settle: () => ({ ok: false, passed: 4, next: 5 }) }, 'ROUND_LOST')
    await run({ settle: () => ({ ok: true, passed: 3, next: 5 }) }, 'ROUND_PROGRESS')
    await run({ settle: () => ({ ok: true, passed: 4, next: 6 }) }, 'ROUND_PROGRESS')
    await run({ step: ctx => ctx.capture('../bad') }, 'ROUND_SCREEN')
    const controller = new AbortController()
    await run({ step() { controller.abort(); return 'click' } }, 'CANCELLED', { signal: controller.signal })
    console.log('PASS 连续关卡、局中引导、结算错关、次数上限、超时、取消、截图边界和报告字段')
}

function cli(...args) {
    const result = spawnSync(process.execPath, [path.join(home, 'tools/cli.cjs'), 'test', '--json', ...args],
        { windowsHide: true, encoding: 'utf8', timeout: 90000 })
    if (result.error) throw result.error
    return { status: result.status, ...JSON.parse(result.stdout) }
}

async function integration() {
    for (const args of [['0'], ['1.5'], ['1000'], ['2', '--case', 'tests/play.json']]) {
        const bad = cli('--rounds', ...args)
        assert.equal(bad.status, 2)
        assert.equal(bad.code, 'USAGE')
    }
    for (const template of ['star-tide', 'landscape', 'portrait']) {
        const project = path.join(here, template)
        await execute('create', { target: project, template })
        const mode = template === 'landscape' ? 'canvas' : 'webgl'
        const result = cli('--project', project, '--rounds', '2', '--renderer', mode)
        assert.equal(result.status, 0, result.message)
        const report = json(result.report)
        assert.ok(report.pass && report.completed === 2 && report.build === result.sha256)
        assert.equal(report.mode, mode)
        assert.equal(report.progression, 'repeat')
        assert.equal(report.summary.screenshots, 4)
        assert.equal(report.summary.steps, template === 'star-tide' ? 2 : 14)
        assert.deepEqual(report.summary, result.summary)
        assert.deepEqual(report.errors, [])
        const md = fs.readFileSync(result.markdown, 'utf8')
        for (const file of report.rounds.flatMap(r => r.screenshots)) {
            assert.ok(md.includes('](' + file + ')'))
            assert.ok(fs.statSync(path.join(path.dirname(result.report), file)).size > 1000)
        }
        console.log('PASS', template, mode, result.markdown)
    }
    const project = path.join(here, 'portrait')
    const file = path.join(project, 'tests/rounds.mjs')
    fs.writeFileSync(file, `export function rounds() {
        let done
        return {
            open({ stage }) { done = false; return stage },
            step() { if (done) return null; done = true; return 'click' },
            settle({ stage }) { return { ok: true, passed: stage, next: stage === 1 ? 2 : 5 } }
        }
    }`)
    const lost = cli('--project', project, '--rounds', '3')
    assert.equal(lost.status, 1)
    const partial = json(lost.report)
    assert.equal(partial.completed, 1)
    assert.equal(partial.rounds.length, 2)
    assert.equal(partial.failure.code, 'ROUND_PROGRESS')
    assert.equal(partial.failure.phase, 'settle')
    assert.equal(partial.rounds[1].result.next, 5)
    assert.deepEqual(lost.failure, partial.failure)
    assert.ok(fs.existsSync(lost.markdown))
    assert.ok(partial.rounds[1].screenshots.includes('02-failed.png'))
    fs.writeFileSync(file, `export function rounds() {
        return {
            async open({ page }) {
                await page.evaluate(() => fetch('https://unmatched.invalid/').catch(() => {}))
                return 1
            },
            step() {}, settle() {}
        }
    }`)
    const blocked = cli('--project', project, '--rounds', '1')
    assert.equal(blocked.status, 1)
    assert.ok(json(blocked.report).errors.includes('拦截非本地请求'))
    fs.renameSync(file, file + '.hold')
    assert.equal(cli('--project', project, '--rounds', '2').code, 'MISSING_TEST')
    assert.ok(!fs.existsSync(path.join(project, '.cocos/write.lock')))
    console.log('PASS CLI 参数、部分通过、失败截图、非本地请求拦截、缺少适配器和写锁释放')
}

async function main() {
    await contracts()
    if (!process.argv.includes('--unit')) await integration()
}
main().catch(error => { console.error(here, error); process.exitCode = 1 })
