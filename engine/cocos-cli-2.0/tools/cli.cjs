#!/usr/bin/env node
'use strict'
const { parseArgs } = require('node:util')
const { pkg, check, problem } = require('./common.cjs')
const { operations, schema, validate } = require('./commands.cjs')
const { execute } = require('./core.cjs')

const usage = [
    'cocos-cli-2.0 · 本地 TypeScript 游戏工具 ' + pkg.version,
    '  cocos create <目录> [--template star-tide|portrait|landscape]',
    '                                默认星潮灯塔，点亮北斗可选竖屏 portrait 或横屏 landscape',
    '  cocos migrate creator2 --source <Creator 2.4 工程> --output <新目录>',
    '  cocos doctor                  诊断工具、引擎及当前工程',
    '  cocos dev [--port 7457]       启动本机预览并监听修改，0 为随机端口',
    '  cocos box scan|list           发现描述文件或列出已启用游戏',
    '  cocos box install|update      --project <游戏目录> 构建、验收并启用本地版本',
    '  cocos box uninstall|rollback  --id <游戏>，回滚另传 --tag <已验收版本>',
    '  cocos box test                本机联合验收，可指定 --id 和 --rounds',
    '  cocos box dev|build           本机试玩或构建已启用的游戏盒子',
    '  cocos build bundle            用 game.json 构建 dist/bundle 原生资源包，复用宿主引擎',
    '  cocos build web               构建 dist/web 和离线 standalone.html',
    '  cocos test                    重建并执行受信任工程的 tests/play.mjs',
    '  cocos test --rounds N --scenario <名称>  执行适配器声明的指定路线',
    '  cocos test --rounds N --soak M  连续验收结束后按项目脚本再运行 M 分钟，采样堆内存与帧率',
    '  cocos test --rounds <次数>     在本地连续运行 tests/rounds.mjs，支持 --renderer canvas 或 webgl',
    '  cocos asset <操作>            inspect / deps / unused / duplicate / atlas / analyze',
    '  cocos simulate | replay       用 --input 指定回放 JSON，默认 tests/merge.json',
    '  cocos scene tree | validate   查看 TSX 声明和动态分支，或检查编译',
    '  cocos runtime <操作>          tree / inspect / click / screenshot / logs / profile',
    '  cocos test --case <JSON>      交互验收，支持 --renderer canvas 或 webgl',
    '  cocos mcp                     为指定可信工程启动 stdio MCP',
    '  cocos agent install | list     安装缺少的项目资料或查看当前任务',
    '  cocos agent context | verify  --task <任务名>，按需加载资料或运行验收',
    '  cocos module <操作>           create / build / diff / publish / rollback / serve，指定 --module',
    '  --tag --platform --from       本地版本、目标平台和差异比较的起始版本',
    '  --id --type --path --key      按实例选择器定位节点',
    '  --module <名称>               单独预览或构建指定模块',
    '  --project <目录>              指定工程，默认当前目录，create 除外',
    '  --engine <文件>               本地 2.4.15 引擎，或设置 COCOS_ENGINE_JS',
    '  --json                        输出 JSON，dev 每个事件一行',
    '  --help / -h    --version / -v'
].join('\n')

function parse(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
        help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
        project: { type: 'string' }, module: { type: 'string' }, port: { type: 'string' },
        ...Object.fromEntries(['source', 'output', 'template', 'case', 'rounds', 'soak', 'scenario', 'renderer', 'id', 'type', 'path', 'key', 'task', 'tag', 'platform', 'from'].map(k => [k, { type: 'string' }])),
        engine: { type: 'string' }, input: { type: 'string' }, json: { type: 'boolean' }
    } })
    if (values.version) return { message: pkg.version }
    if (values.help || !args.length) return { message: usage }
    const [command, target] = positionals
    if (command === 'create') check(positionals.length === 2 && target && !values.project, 'USAGE', usage)
    else if (command === 'migrate') check(positionals.length === 2 && target === 'creator2' && !values.project, 'USAGE', usage)
    else if (command === 'mcp') check(positionals.length === 1 && values.project, 'USAGE', 'mcp 需要 --project')
    else check(Object.hasOwn(operations, command) && operations[command].includes(target || '') &&
        positionals.length === (target ? 2 : 1), 'USAGE', usage)
    if (command==='box') check(!values.project || ['scan','install','update'].includes(target),'USAGE','此 GameBox 命令不需要 --project')
    const { project, port, json, engine, ...argsOnly } = values
    const fields = schema(command, target)
    // 与 play.mjs 一样，项目适配器只允许 CLI 显式加载。MCP 的 test 仍只接受 JSON 场景。
    if (command === 'test') for (const k of ['rounds', 'soak', 'scenario']) fields.properties[k] = { type: 'string' }
    validate(argsOnly, fields)
    for (const key of ['engine', 'project']) {
        check(values[key] === undefined || values[key].trim(), 'USAGE', '--' + key + ' 不能为空')
    }
    if (values.port !== undefined) {
        check((command === 'dev' || command==='box' && target==='dev' || command === 'module' && target === 'serve') &&
            /^\d+$/.test(values.port) && Number(values.port) <= 65535,
            'USAGE', '--port 只适用于 dev、box dev 和 module serve，范围 0 至 65535')
        values.port = Number(values.port)
    }
    return { command, options: { ...values, target } }
}

async function main(args) {
    const json = args.includes('--json')
    function log(result) {
        if (json) console.log(JSON.stringify(result))
        else if (result.ok) console.log(result.message)
        else console.error('[' + result.code + '] ' + result.message +
            (result.report ? '\n报告 ' + result.report : '') + (result.url ? '\n' + result.url : ''))
    }
    try {
        const { command, message, options } = parse(args)
        if (message) return log({ ok: true, message })
        if (command === 'mcp') return await require('./mcp.cjs').stdio(options)
        if (command === 'box' || command === 'dev' || command === 'module' || command === 'runtime' || command === 'simulate' ||
            command === 'replay' || command === 'agent' || (command === 'test' && (options.case || options.rounds))) {
            const controller = new AbortController()
            options.signal = controller.signal
            for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => controller.abort())
        } else if (command === 'build' || command === 'test') {
            process.once('SIGINT', () => process.exit(130))
            process.once('SIGTERM', () => process.exit(143))
        }
        const result = await execute(command, options, event => log({ command, ...event }))
        log({ ok: true, command, ...result })
    } catch (err) {
        const failure = problem(err)
        if (failure.code.startsWith('ERR_PARSE_ARGS')) failure.code = 'USAGE'
        log(failure)
        process.exitCode = failure.code === 'USAGE' ? 2 : 1
    }
}
main(process.argv.slice(2))
