import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import common from './common.cjs'
const { CliError } = common

const round = n => Math.round(n * 100) / 100
const mib = bytes => round(bytes / 1048576)

export function summarize(samples) {
    const last = samples.at(-1), fps = samples.slice(1).map(s => s.fps).sort((a, b) => a - b)
    const heap = samples.map(s => s.heapMiB)
    return { seconds: last.seconds, samples: samples.length, averageFps: round(last.frames / last.seconds),
        p05Fps: fps[Math.floor(fps.length * .05)], minFps: fps[0],
        firstHeapMiB: heap[0], peakHeapMiB: Math.max(...heap), lastHeapMiB: heap.at(-1) }
}

// 在单个游戏页面上持续测量，不改引擎时钟。最后一次读档验证在采样完成后执行。
export async function runSoak({ page, adapter, minutes, report, dir, signal, save }) {
    let session
    const result = report.soak = { minutes, pass: false, samples: [], metrics: {}, screenshots: [] }
    const samples = result.samples
    const duration = minutes * 60000
    const check = () => {
        if (signal?.aborted) throw new CliError('CANCELLED', '长测已取消')
        assert.ok(!report.errors.length && !page.isClosed(), '长测遇到页面异常')
    }
    // 每次只限制当前回调，长测总时长由实际经过的时间决定。
    async function invoke(fn) {
        check()
        let timer, interrupt
        const deadline = new Promise((_, reject) => {
            interrupt = () => reject(new CliError('CANCELLED', '长测已取消'))
            signal?.addEventListener('abort', interrupt, { once: true })
            timer = setTimeout(() => reject(new CliError('SOAK_TIMEOUT', '长测回调超时')), 120000)
        })
        try {
            return await Promise.race([Promise.resolve().then(fn), deadline])
        } finally {
            clearTimeout(timer)
            signal?.removeEventListener('abort', interrupt)
        }
    }
    function key(name) {
        assert.match(name, /^[a-z][a-z0-9-]{0,47}$/)
        return name
    }
    const ctx = {
        page, signal, minutes,
        async capture(name) {
            const file = 'soak-' + key(name) + '.png'
            if (result.screenshots.includes(file)) return
            assert.ok(!adapter.canCapture || await adapter.canCapture(), '当前界面禁止截图')
            const bytes = await page.screenshot({ timeout: 30000 })
            writeFileSync(join(dir, file), bytes, { flag: 'wx' })
            result.screenshots.push(file)
        },
        metric(name, value) {
            assert.ok(Number.isFinite(value))
            result.metrics[key(name)] = value
        }
    }
    let started, firstFrame, lastTime, lastFrames
    async function sample() {
        check()
        const total = await page.evaluate(() => cc.director.getTotalFrames())
        const now = performance.now()
        const { usedSize, totalSize } = await session.send('Runtime.getHeapUsage')
        firstFrame ??= total
        started ??= now
        const data = { seconds: round((now - started) / 1000), frames: total - firstFrame,
            heapMiB: mib(usedSize), heapCapacityMiB: mib(totalSize) }
        if (samples.length) {
            data.fps = round((total - lastFrames) * 1000 / (now - lastTime))
            assert.ok(data.fps > 0, '游戏帧计数停滞或页面被重载')
        }
        samples.push(data)
        lastTime = now
        lastFrames = total
        save()
    }
    report.pass = false
    try {
        session = await invoke(() => page.context().newCDPSession(page))
        const plan = await invoke(() => adapter.soak(ctx))
        assert.ok(typeof plan.tick === 'function' && typeof plan.verify === 'function')
        await invoke(sample)
        while (performance.now() - started < duration) {
            check()
            await invoke(() => plan.tick(Math.floor((performance.now() - started) / 1000)))
            const elapsed = performance.now() - started
            if (elapsed >= duration) break
            if (performance.now() - lastTime >= 10000 && duration - elapsed > 5000) await invoke(sample)
            await delay(Math.min(2000, Math.max(0, duration - (performance.now() - started))), null, { signal })
        }
        await invoke(sample)
        result.summary = summarize(samples)
        assert.ok(samples.length >= minutes * 2 && result.summary.seconds >= minutes * 60, '长测有效样本不足')
        await invoke(() => plan.verify())
        check()
        result.pass = report.pass = true
    } catch (error) {
        const failure = signal?.aborted ? new CliError('CANCELLED', '长测已取消') : error
        report.failure = { phase: 'soak', code: failure.code || 'SOAK_FAILED' }
        if (!signal?.aborted) await invoke(() => ctx.capture('failed')).catch(() => {})
        throw failure
    } finally {
        await session?.detach().catch(() => {})
        save()
    }
}
