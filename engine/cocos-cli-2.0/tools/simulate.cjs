'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads')
const { check, entry, walk, tool, json, sha, slash, CliError } = require('./common.cjs')

// 只允许使用 ES 标准库的玩法源码。这里是编译约束，执行仍然要求工程可信。
function rules(root, module) {
    check(/^[a-z][a-z0-9-]{0,39}$/.test(module), 'MODULE', '模块名无效')
    const base = path.join(root, 'src', 'modules', module, 'gameplay')
    const names = walk(path.join(root, 'src'), 'src/').filter(p =>
        p.startsWith('src/modules/' + module + '/gameplay/') && p.endsWith('.ts'))
    const files = new Set(names.map(n => path.resolve(root, n)))
    check(files.has(path.join(base, 'rules.ts')), 'RULES', '玩法缺少 gameplay/rules.ts')
    const ts = tool('typescript')
    const options = { strict: true, target: ts.ScriptTarget.ES2022, types: [], lib: ['lib.es2022.d.ts'],
        module: ts.ModuleKind.CommonJS, rootDir: base, skipLibCheck: true, noEmitOnError: true }
    const lib = path.dirname(path.resolve(ts.getDefaultLibFilePath(options)))
    const allow = file => files.has(path.resolve(file)) ||
        (path.dirname(path.resolve(file)) === lib && /^lib\..*\.d\.ts$/.test(path.basename(file)))
    const host = ts.createCompilerHost(options)
    host.fileExists = f => allow(f) && ts.sys.fileExists(f)
    host.readFile = f => allow(f) ? ts.sys.readFile(f) : undefined
    host.getSourceFile = (f, v) => {
        const text = host.readFile(f)
        return text === undefined ? undefined : ts.createSourceFile(f, text, v, true)
    }
    const program = ts.createProgram([...files], options, host)
    for (const file of files) {
        const src = program.getSourceFile(file)
        const reject = reason => check(false, 'RULE_BOUNDARY', slash(path.relative(root, file)) + ' · ' + reason)
        if (/@ts-(?:ignore|nocheck|expect-error)/.test(src.text)) reject('玩法不能关闭类型检查')
        function inspect(node) {
            if ((ts.isIdentifier(node) && /^(Date|globalThis|eval|Function|performance|window|document|cc|random)$/.test(node.text)) ||
                (ts.isStringLiteral(node) && node.text === 'random')) reject('玩法禁止访问时钟、引擎或环境随机源')
            ts.forEachChild(node, inspect)
        }
        inspect(src)
    }
    const errors = ts.getPreEmitDiagnostics(program)
    check(!errors.length, 'RULE_BOUNDARY', errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'))
    const units = Object.create(null)
    program.emit(undefined, (file, text) => { units[slash(path.relative(base, file))] = text })
    return units
}

function validateRules(root) {
    const dir = path.join(root, 'src/modules')
    if (!entry(dir)) return
    for (const id of walk(dir)) {
        if (/^[^/]+\/gameplay\/rules\.ts$/.test(id)) rules(root, id.split('/')[0])
    }
}

function localInput(root, name) {
    check(typeof name === 'string' && name.endsWith('.json'), 'INPUT', '输入须为项目内 JSON 文件')
    const relative = path.relative(root, path.resolve(root, name))
    check(relative && !relative.startsWith('..') && !path.isAbsolute(relative), 'INPUT', '输入文件越界')
    let file = root
    for (const part of relative.split(path.sep)) {
        file = path.join(file, part)
        check(entry(file), 'INPUT', '输入不存在 ' + name)
    }
    check(entry(file).isFile() && entry(file).size <= 8 * 1024 * 1024, 'INPUT', '输入限 8 MB')
    return json(file)
}

async function simulate(root, options) {
    const input = localInput(root, options.input || 'tests/' + (options.module || 'merge') + '.json')
    const module = options.module || input.module || 'merge'
    const units = rules(root, module)
    const recording = input.recording ?? input
    const result = await new Promise((resolve, reject) => {
        const worker = new Worker(__filename, { workerData: { units, recording },
            resourceLimits: { maxOldGenerationSizeMb: 64 } })
        function close(error) {
            clearTimeout(timer)
            options.signal?.removeEventListener('abort', cancel)
            void worker.terminate()
            if (error) reject(error)
        }
        const cancel = () => close(new CliError('CANCELLED', '已取消模拟'))
        const timer = setTimeout(() => close(new CliError('TIMEOUT', '模拟超过 5 秒')), 5000)
        worker.once('message', data => { resolve(data); close() })
        worker.once('error', e => close(new CliError('SIMULATION', e.message)))
        worker.once('exit', () => close(new CliError('SIMULATION', '模拟线程退出')))
        options.signal?.addEventListener('abort', cancel, { once: true })
        if (options.signal?.aborted) cancel()
    })
    const digest = sha(JSON.stringify(result))
    check(!input.digest || input.digest === digest, 'REPLAY_DIVERGENCE', '回放结果与原始摘要不一致', { digest })
    return { kind: 'simulation', module, recording, result, digest, message: JSON.stringify(result, null, 2) }
}

if (!isMainThread && workerData?.units && require.main === module) {
    const cache = new Map()
    function load(id) {
        if (!Object.hasOwn(workerData.units, id)) throw new Error('玩法依赖越界 ' + id)
        if (!cache.has(id)) {
            const exports = {}
            cache.set(id, exports)
            const local = name => {
                if (!/^\.{1,2}\//.test(name)) throw new Error('玩法只能使用本地源码')
                const key = path.posix.join(path.posix.dirname(id), name)
                return load([key, key + '.js', key + '/index.js'].find(k => Object.hasOwn(workerData.units, k)))
            }
            new Function('exports', 'require', workerData.units[id])(exports, local)
        }
        return cache.get(id)
    }
    parentPort.postMessage(load('rules.js').replay(workerData.recording))
}
module.exports = { validateRules, simulate, localInput }
