// 只在测试进程中执行。页面输入、登录、回包解析和胜利界面识别由项目适配器提供。
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import common from './common.cjs'
const { check, CliError } = common

const pad = n => String(n).padStart(2, '0')
const label = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(value)
const positive = n => Number.isSafeInteger(n) && n > 0

// 只保留可核对的字段，不持久化项目返回的原始对象。
function confirmResult(round, value) {
    const { stage } = round
    const result = round.result = { ok: value?.ok === true }
    if (stage !== undefined) {
        result.passed = positive(value?.passed) ? value.passed : null
        result.next = positive(value?.next) ? value.next : null
    }
    check(result.ok, 'ROUND_LOST', '本局未收到胜利确认')
    if (stage !== undefined) {
        check(result.passed === stage && result.next === stage + 1, 'ROUND_PROGRESS',
            '第 ' + stage + ' 关结算不符，收到的关卡和下一关为 ' + result.passed + '、' + result.next)
    }
}

export async function runRounds({ page, count, adapter, report, dir, save, signal, stop, canCapture }) {
    check(adapter && typeof adapter === 'object', 'INVALID_TEST', 'rounds 需要返回适配器')
    const { repeat = false, first = 1, maxSteps = 200, maxGuides = 12, timeoutMs = 180000,
        screenshotTimeoutMs = 5000 } = adapter
    check([count, first, maxSteps, maxGuides, timeoutMs, screenshotTimeoutMs].every(positive) && screenshotTimeoutMs <= 60000 &&
        Number.isSafeInteger(first + count) && timeoutMs <= 2147483647 && typeof repeat === 'boolean' &&
        ['open', 'step', 'settle'].every(k => typeof adapter[k] === 'function') &&
        ['guide', 'canCapture'].every(k => adapter[k] === undefined || typeof adapter[k] === 'function'),
        'INVALID_TEST', '连续测试适配器或参数不完整')
    report.pass = false
    report.requested = count
    report.progression = repeat ? 'repeat' : 'stages'
    report.rounds ??= []
    report.completed ??= 0
    delete report.failure
    canCapture ??= adapter.canCapture

    function checkRun() {
        check(!signal?.aborted, 'CANCELLED', '测试已取消')
        const reason = stop?.()
        check(!reason && !report.errors?.length && !report.blocked, 'BROWSER_ERROR', reason || '浏览器或接口异常')
    }

    while (report.completed < count) {
        const index = report.completed + 1
        const stage = repeat ? undefined : first + index - 1
        const round = report.rounds[index - 1] ??= {
            index, stage, steps: 0, actions: {}, guides: [], metrics: {}, screenshots: [], settled: false
        }
        const started = Date.now()
        let timer, interrupt
        const deadline = new Promise((_, reject) => {
            interrupt = () => reject(new CliError('CANCELLED', '测试已取消'))
            signal?.addEventListener('abort', interrupt, { once: true })
            timer = setTimeout(() => reject(new CliError('ROUND_TIMEOUT', '单局超时')), timeoutMs)
        })
        // 每次只等待当前回调。超时后不会再调下一步或自动重新开局。
        async function invoke(phase, fn) {
            round.phase = phase
            checkRun()
            const value = await Promise.race([Promise.resolve().then(fn), deadline])
            checkRun()
            return value
        }
        async function capture(name) {
            const file = pad(index) + '-' + name + '.png'
            if (round.screenshots.includes(file)) return
            check(!canCapture || await canCapture(), 'ROUND_SCREEN', '当前界面不允许截图')
            const bytes = await page.screenshot({ timeout: screenshotTimeoutMs })
            writeFileSync(join(dir, file), bytes, { flag: 'wx' })
            round.screenshots.push(file)
        }
        function metric(name, value) {
            check(label(name) && Number.isFinite(value), 'ROUND_METRIC', '统计项需要短名称及数值')
            round.metrics[name] = value
        }
        async function guide(name, handle) {
            check(label(name) && typeof handle === 'function', 'ROUND_GUIDE', '无效引导')
            check(round.guides.length < maxGuides, 'ROUND_GUIDE', '引导次数超限')
            const item = { name, handled: false }
            round.guides.push(item)
            await capture('guide-' + pad(round.guides.length) + '-' + name)
            checkRun()
            check(await handle() !== false, 'ROUND_GUIDE', '引导未完成 ' + name)
            item.handled = true
        }
        function extra(name) {
            check(label(name), 'ROUND_SCREEN', '非法截图名')
            return capture('extra-' + name)
        }
        const ctx = { page, index, stage, guide, metric, capture: extra }
        try {
            save()
            const observed = await invoke('open', () => adapter.open(ctx))
            check(observed === (repeat ? true : stage), 'ROUND_OPEN', '开局状态不符，预期' +
                (repeat ? '已重置' : '第 ' + stage + ' 关'))
            round.opened = true
            let startedPlaying = false
            for (;;) {
                if (adapter.guide) {
                    const next = await invoke('guide', () => adapter.guide(ctx))
                    if (next) {
                        await invoke('guide', () => guide(next.name, next.handle))
                        continue
                    }
                }
                if (!startedPlaying) {
                    await invoke('start', () => capture('start'))
                    startedPlaying = true
                }
                round.phase = 'step'
                check(round.steps < maxSteps, 'ROUND_LIMIT', '单局 step 调用次数超限')
                const action = await invoke('step', () => adapter.step(ctx))
                if (action === null) break
                check(label(action), 'ROUND_STEP', 'step 需要返回操作名或 null')
                round.actions[action] = (Object.hasOwn(round.actions, action) ? round.actions[action] : 0) + 1
                round.steps++
            }
            check(round.steps > 0 || round.guides.length, 'ROUND_STEP', '本局没有执行游戏操作')
            const result = await invoke('settle', () => adapter.settle(ctx))
            confirmResult(round, result)
            await invoke('win', () => capture('win'))
            round.settled = true
            round.phase = 'complete'
            report.completed = index
        } catch (error) {
            report.failure = { index, stage, phase: round.phase, code: error.code || 'ROUND_FAILED' }
            throw error
        } finally {
            clearTimeout(timer)
            signal?.removeEventListener('abort', interrupt)
            if (report.failure) await capture('failed').catch(() => {})
            round.durationMs = (round.durationMs || 0) + Date.now() - started
            save()
        }
    }
    checkRun()
    report.pass = true
    save()
}
