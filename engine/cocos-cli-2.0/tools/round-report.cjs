'use strict'
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')

// 数据只来自采样器的有限数值。按秒绘图，避免慢区间在等距采样轴上被压缩。
function soakChart({ samples, summary, minutes }) {
    const width = 890, left = 78, height = 115, last = samples.at(-1).seconds
    const values = [last, minutes, summary.averageFps, ...samples.flatMap(p => [p.seconds, p.fps ?? 0, p.heapMiB])]
    if (!values.every(Number.isFinite) || last <= 0) throw Error('无效的长测数据')
    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 438" width="1000" height="438" role="img">',
        '<title>连续运行的帧率和 JavaScript 堆占用</title>',
        '<rect width="1000" height="438" rx="14" fill="#f7f9fc"/>',
        '<g font-family="Segoe UI,Microsoft YaHei,sans-serif" font-size="13" fill="#526478">'
    ]
    const time = t => left + t / last * width
    function line(key, title, unit, color, top, label) {
        const rows = samples.filter(p => p[key] != null)
        const max = Math.ceil(Math.max(...rows.map(p => p[key])) / 20) * 20 || 20
        const y = v => top + height * (1 - v / max)
        svg.push(`<text x="${left}" y="${top-16}" font-size="18" fill="#152d46" font-weight="600">${title} · ${unit}</text>`,
            `<text x="968" y="${top-16}" text-anchor="end" fill="${color}" font-size="15">${label}</text>`)
        for (const v of [0, max/2, max]) {
            svg.push(`<path stroke="#dce4ec" d="M${left} ${y(v)}h${width}"/><text x="66" text-anchor="end" y="${y(v)+5}">${v}</text>`)
        }
        const points = rows.map(p => time(p.seconds).toFixed(1) + ',' + y(p[key]).toFixed(1)).join(' ')
        svg.push(`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`)
        for (const p of rows) svg.push(`<circle cx="${time(p.seconds)}" cy="${y(p[key])}" r="2" fill="${color}"><title>${p.seconds} s · ${p[key]} ${unit}</title></circle>`)
    }
    line('fps', '区间帧率', 'FPS', '#0566b0', 54, '全程平均 ' + summary.averageFps + '　最低区间 ' + summary.minFps)
    line('heapMiB', '已用 JS 堆', 'MiB', '#077363', 242, '峰值 ' + summary.peakHeapMiB + '　结束 ' + summary.lastHeapMiB)
    for (let i = 0; i <= 6; i++) {
        const m = minutes * i / 6
        svg.push(`<text x="${time(m*60)}" y="383" text-anchor="middle">${+m.toFixed(2)} min</text>`)
    }
    svg.push(`<text x="78" y="416">共 ${samples.length} 个采样点　·　按实际时间间隔统计帧率　·　JS 堆不含 GPU 和浏览器进程内存</text></g></svg>`)
    return svg.join('\n')
}

// 只汇总通用字段。回执和报错里的业务文本不拼入 Markdown。
function writeRounds(dir, report) {
    const rounds = report.rounds || []
    const summary = { steps: 0, actions: {}, guides: 0, screenshots: 0, durationMs: 0 }
    const rows = []
    for (const r of rounds) {
        summary.steps += r.steps
        summary.guides += r.guides.filter(g => g.handled).length
        summary.screenshots += r.screenshots.length
        summary.durationMs += r.durationMs || 0
        const actions = Object.entries(r.actions).map(([name, n]) => {
            summary.actions[name] = (Object.hasOwn(summary.actions, name) ? summary.actions[name] : 0) + n
            return name + ' × ' + n
        })
        const guides = r.guides.map(g => g.name + (g.handled ? '' : '（未完成）'))
        const metrics = Object.entries(r.metrics).map(([k, v]) => k + ' ' + v)
        const pictures = r.screenshots.map(file => {
            const name = file.slice(file.indexOf('-') + 1, -4)
            return '[' + name + '](' + file + ')'
        })
        const status = r.settled ? '通过' : report.failure ? '失败' : '进行中'
        const cells = [r.index, r.stage, status, r.result?.passed, r.result?.next, actions.join('、'), guides.join('、'),
            metrics.join('、'), r.durationMs, pictures.join(' · ')]
        rows.push('| ' + cells.map(v => v === undefined || v === '' ? '—' : v).join(' | ') + ' |')
    }
    const source = report.source === 'test-server' ? '测试服' : '本地'
    const kind = report.progression === 'repeat' ? '重复对局' : '连续关卡'
    const result = report.pass ? '通过' : report.failure ? '失败' : '未完成'
    const lines = [
        '# ' + kind + ' · ' + result + ' ' + report.completed + '/' + report.requested, '',
        source + ' · ' + report.mode + ' · Chromium ' + (report.chromium || '—') + ' · [JSON 报告](report.json)', '',
        '共 ' + summary.steps + ' 步，已处理 ' + summary.guides + ' 次引导，保存 ' + summary.screenshots + ' 张截图。', ''
    ]
    if (report.soak) {
        const { minutes, summary: stats, metrics, samples, screenshots, pass } = report.soak
        lines.push('## 连续运行 ' + minutes + ' 分钟 · ' + (pass ? '通过' : report.failure ? '失败' : '进行中'), '',
            '已采样 ' + samples.length + ' 次，运行 ' + (samples.at(-1)?.seconds ?? 0) + ' 秒。', '')
        if (stats) {
            writeFileSync(join(dir, 'soak.svg'), soakChart(report.soak))
            lines.push('![帧率与 JS 堆采样](soak.svg)', '')
        }
        if (stats) lines.push('平均 ' + stats.averageFps + ' FPS，采样区间 P5 为 ' + stats.p05Fps +
            ' FPS。JS 堆起始、峰值、结束分别为 ' + [stats.firstHeapMiB, stats.peakHeapMiB, stats.lastHeapMiB].join(' / ') + ' MiB。', '')
        lines.push(Object.entries(metrics).map(([k,v]) => k + ' ' + v).join('、'), '',
            screenshots.map(file => '[' + file.slice(5, -4) + '](' + file + ')').join(' · '), '')
    }
    if (report.failure) {
        const { index, phase, code } = report.failure
        const reason = String(code).replace(/[^A-Za-z0-9_]/g, '').slice(0, 48)
        lines.push((index ? '第 ' + index + ' 局 · ' + phase : phase === 'soak' ? '长测阶段' : '准备阶段') + ' · `' + reason + '`', '')
    }
    lines.push('| 局次 | 关卡 | 结果 | 回执关卡 | 下一关 | 操作 | 引导 | 统计 | 毫秒 | 截图 |',
        '| ---: | ---: | --- | ---: | ---: | --- | --- | --- | ---: | --- |', ...rows, '')
    report.summary = summary
    writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
    writeFileSync(join(dir, 'report.md'), lines.join('\n'))
}

module.exports = { writeRounds }
