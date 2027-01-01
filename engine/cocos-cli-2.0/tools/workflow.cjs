'use strict'
const path = require('node:path')
const fs = require('node:fs')
const { check, directory, entry, json, sha, walk } = require('./common.cjs')
const { localInput, simulate } = require('./simulate.cjs')
const { runBrowser } = require('./browser.cjs')
const { build } = require('./build.cjs')
const { withWriteLock } = require('./project.cjs')

// 只解释声明式动作，不从项目加载可执行的宿主 Hook。
function workflow(root, command, options) {
    const dir = path.join(root, '.agents')
    const hooks = path.join(dir, 'hooks')
    const file = path.join(hooks, 'workflow.json')
    if (!entry(dir) || !entry(hooks) || !entry(file)) {
        check(command !== 'agent', 'NO_WORKFLOW', '工程没有 .agents/hooks/workflow.json')
        return { run: action => action() }
    }
    const config = json(file)
    // 兼容未安装新版路由的历史工程。仅在具有描述文件时提供内置菜单，保留同名定制。
    const builtinBox = !Object.hasOwn(config.tasks || {},'gamebox') && !!entry(path.join(root,'game.json'))
    if (builtinBox) config.tasks.gamebox = require('./agent-kit.cjs').tasks({}).gamebox
    const phases = { start: 'route', before: 'check-project', after: 'check-report', delivery: 'verify-build' }
    check(config.format === 1 && Object.keys(phases).every(k => Array.isArray(config[k]) &&
        config[k].every(action => action === phases[k])), 'HOOK', '工作流包含不支持的动作')
    const events = []
    function hook(phase, action) {
        if (!config[phase].includes(phases[phase])) return
        action()
        events.push({ phase, action: phases[phase] })
    }
    let task = options.task || options.module
    if (!task && (command === 'simulate' || command === 'replay')) {
        const input = options.input && localInput(root, options.input)
        task = input?.kind === 'interaction' ? (input.scenario ?? input).module : input?.module || 'merge'
    }
    hook('start', () => {
        if (command === 'agent' && options.target !== 'list') check(Object.hasOwn(config.tasks, task), 'TASK', '请指定工作流中的 --task')
        else if (!task && options.case) task = Object.keys(config.tasks).find(t => config.tasks[t].case === options.case)
    })
    hook('before', () => {
        check(json(path.join(root, 'cocos.json')).engine?.version === '2.4.15', 'HOOK', '项目引擎版本不符')
        if (options.module) check(/^[a-z][a-z0-9-]{0,39}$/.test(options.module), 'MODULE', '模块名无效')
    })
    function verify(result) {
        if (result.report) check(json(result.report).pass === true, 'EVIDENCE', '验收报告未通过')
    }
    function delivery(result) {
        if (!result.output || !result.sha256) return
        const file = path.join(result.output, 'manifest.json')
        check(sha(fs.readFileSync(file)) === result.sha256, 'EVIDENCE', '交付清单摘要不符')
        const names = walk(result.output)
        for (const [name, info] of Object.entries(json(file).files)) {
            check(names.includes(name) && sha(fs.readFileSync(path.join(result.output, name))) === info.sha256,
                'EVIDENCE', '交付文件摘要不符 ' + name)
        }
    }
    async function run(action) {
        const result = await action()
        if (command === 'agent' && options.target === 'verify') return { ...result, workflow: { task, events } }
        hook('after', () => verify(result))
        if (result.output && result.sha256) hook('delivery', () => delivery(result))
        return { ...result, workflow: { task, events } }
    }
    function agent() {
        if (options.target === 'list') {
            const tests = entry(path.join(root,'tests')) ? walk(path.join(root,'tests')) : []
            const tasks = Object.entries(config.tasks).map(([name, route]) => {
                const suite = route.suite || 'case'
                const test = suite === 'gamebox' ? 'game.json' : suite === 'case' ? route.case : 'tests/' + suite + '.mjs'
                const ready = suite === 'gamebox' ? !!entry(path.join(root,'game.json')) : typeof test === 'string' && test.startsWith('tests/') &&
                    tests.includes(test.slice(6))
                const requires = name === 'saves' ? '读档后核对并记录 reloads' :
                    name === 'session' ? '核对登录、开局和结算回执' : undefined
                return { name, title: route.title || name, suite, test, ready, requires,
                    rounds: route.rounds, scenario: route.scenario, soak: route.soak }
            })
            return { tasks, message: tasks.map(t => t.name + ' · ' + t.title + ' · ' +
                (t.ready ? t.test : '待补 ' + t.test) + (t.rounds ? ' · ' + t.rounds + ' 轮' : '') +
                (t.scenario ? ' · ' + t.scenario : '') + (t.soak ? ' · ' + t.soak + ' 分钟' : '') +
                (t.requires ? ' · ' + t.requires : '')).join('\n') }
        }
        check(Object.hasOwn(config.tasks, task), 'TASK', '任务不存在')
        const route = config.tasks[task]
        const docs = {}
        const source = builtinBox && task === 'gamebox' ? path.join(__dirname,'game-agent') : dir
        const names = walk(source)
        for (const key of ['knowledge', 'rule', 'skill']) {
            const name = route[key]
            check(names.includes(name) && name.endsWith('.md'), 'WORKFLOW_PATH', '工作流资料缺失 ' + name)
            docs[key] = { name, text: fs.readFileSync(path.join(source, name), 'utf8') }
        }
        if (options.target === 'context') return { task, docs, message: Object.values(docs).map(d => d.text).join('\n') }
        return withWriteLock(root, async () => {
            if (route.suite) {
                check(!options.mcp, 'USAGE', '项目脚本验收请显式使用本机 CLI')
                if (route.suite === 'gamebox') {
                    const web = await build(root,{...options,target:'web'})
                    const built = await build(root,{...options,target:'bundle'})
                    const engine = require('./project.cjs').engine(options,root)
                    const item = require('./box-store.cjs').inspect(built.output,engine,built.sha256)
                    const snapshot = { revision:0, packages:new Map([[item.game.id,item]]) }
                    const pack = await require('./box-host.cjs').host(snapshot,engine)
                    const run = await (await import('./box-test.mjs')).checkBox(pack,{id:item.game.id,cycles:2,signal:options.signal})
                    hook('after', () => verify(run))
                    const result = json(run.report)
                    check(run.sha256===built.sha256 && result.runs.length===2 &&
                        result.runs.every(r=>r.sha256===built.sha256),'EVIDENCE','分包与宿主验收版本不一致')
                    hook('delivery', () => { delivery(web); delivery(built) })
                    return accept(run,built,{web:web.sha256,game:item.game.id,
                        screenshots:result.images.map(file=>path.join(path.dirname(run.report),file))})
                }
                const multiple = route.suite === 'rounds'
                check(multiple || route.suite === 'play', 'HOOK', '未知验收类型')
                if (multiple) check(Number.isInteger(route.rounds) && route.rounds >= 1 && route.rounds <= 999 &&
                    (route.soak === undefined || Number.isInteger(route.soak) && route.soak >= 1 && route.soak <= 240) &&
                    (route.scenario === undefined || /^[a-z][a-z0-9-]{0,47}$/.test(route.scenario)), 'HOOK', '验收参数不合法')
                const { views } = await require('./scene.cjs').scene(root, { ...options, target: 'validate' })
                const migration = task === 'migrate' ? require('./agent-kit.cjs').audit(root, views) : undefined
                const run = await require('./test.cjs').test(root, { engine: options.engine, signal: options.signal,
                    renderer: options.renderer, ...(multiple ? { rounds: route.rounds, soak: route.soak, scenario: route.scenario } : {}) })
                const result = json(run.report)
                check(result.pass && result.build === run.sha256, 'EVIDENCE', '报告与交付的 Web 构建不一致')
                if (task === 'session') check(result.runs.some(({ observations }) => {
                    const calls = observations?.calls ?? observations?.battle?.calls
                    if (!Array.isArray(calls)) return false
                    const login = calls.indexOf('login')
                    const play = calls.findIndex(k => k === 'stage/play' || k === 'stage/playtest')
                    return login >= 0 && play > login && calls.indexOf('stage/result') > play
                }), 'EVIDENCE', '需要登录、开局和结算的有序回执')
                if (task === 'saves') check(result.rounds.some(r => r.metrics.reloads > 0) ||
                    result.soak?.metrics.reloads > 0, 'EVIDENCE', '需要返回读档校验次数 reloads')
                const screenshots = multiple ? result.rounds.flatMap(r => r.screenshots).concat(result.soak?.screenshots || []) :
                    result.runs.flatMap(r => r.screenshots)
                check(screenshots.length && screenshots.every(file => /^[a-z0-9-]+\.png$/.test(file) &&
                    entry(path.join(path.dirname(run.report),file))?.size > 0), 'EVIDENCE', '缺少验收截图')
                hook('after', () => verify(run))
                hook('delivery', () => delivery(run))
                return accept(run, run, { views, migration, screenshots: screenshots.map(file =>
                    path.join(path.dirname(run.report), file)) })
            }
            const scenario = localInput(root, route.case)
            const simulation = route.simulation ? await simulate(root, {
                ...options, module: scenario.module, input: route.simulation
            }) : undefined
            const run = await runBrowser(root, options, scenario)
            hook('after', () => verify(run))
            const built = await build(root, options)
            hook('delivery', () => delivery(built))
            return accept(run, built, { simulation, screenshots: run.screenshots })
        })
        function accept(run, built, evidence) {
            const dir = fs.mkdtempSync(path.join(directory(path.join(root, '.cocos')), 'accept-'))
            const report = path.join(dir, 'acceptance.json')
            fs.writeFileSync(report, JSON.stringify({ pass: true, task, events, ...evidence,
                browser: run.report, build: built.sha256,
                documents: Object.values(docs).map(d => ({ name: d.name, sha256: sha(d.text) }))
            }, null, 2) + '\n')
            return { report, browser: run.report, screenshots: evidence.screenshots, build: built.sha256,
                message: '交付验收通过 · ' + report }
        }
    }
    return { run, agent }
}
module.exports = { workflow }
