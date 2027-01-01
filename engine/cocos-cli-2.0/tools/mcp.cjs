'use strict'
const { createInterface } = require('node:readline')
const { pkg, problem, check, CliError } = require('./common.cjs')
const { operations, descriptions, schema, validate } = require('./commands.cjs')
const { projectRoot } = require('./project.cjs')
const { execute } = require('./core.cjs')

function registry() {
    const entries = new Map()
    for (const [command, targets] of Object.entries(operations)) {
        if (command==='box') continue
        for (const target of targets) {
            if ((command === 'module' && target === 'serve') || (command === 'agent' && target === 'install')) continue
            const name = ['cocos', command, target].filter(Boolean).join('_')
            const inputSchema = schema(command, target)
            if (command === 'test') inputSchema.required.push('case')
            const description = descriptions[command] + (target ? ' · ' + target : '')
            entries.set(name, { command, target, tool: { name, description, inputSchema } })
        }
    }
    const name = 'cocos_dev_stop'
    entries.set(name, { command: 'stop', tool: { name, description: '关闭本会话的开发预览',
        inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false } } })
    return entries
}

async function stdio(options) {
    const project = projectRoot(options.project)
    const input = createInterface({ input: process.stdin, crlfDelay: Infinity })
    const entries = registry(), running = new Map()
    const send = value => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...value }) + '\n')
    const error = (id, code, message) => send({ id, error: { code, message } })
    let ready = false, initialized = false, dev
    async function call(params, controller) {
        const entry = entries.get(params?.name)
        if (!entry) throw new CliError('USAGE', '未知工具')
        const args = params.arguments ?? {}
        validate(args, entry.tool.inputSchema)
        const { command, target } = entry
        const config = { ...args, project, mcp: true, engine: options.engine, target: target || undefined, signal: controller.signal }
        if (command === 'stop') {
            dev?.controller.abort()
            await dev?.done
            return { message: '预览已停止' }
        }
        if (command !== 'dev') return execute(command, config)
        check(!dev, 'PROJECT_BUSY', '当前会话已有预览')
        return new Promise((resolve, reject) => {
            const done = execute('dev', { ...config, port: 0 }, event => {
                if (event.ok) resolve(event)
                else { controller.abort(); reject(new CliError(event.code, event.message)) }
            }).then(() => reject(new CliError('CANCELLED', '预览已停止')), reject).finally(() => { dev = null })
            dev = { controller, done }
        })
    }
    async function request(line) {
        let msg
        try { msg = JSON.parse(line) } catch { return error(null, -32700, 'Invalid JSON') }
        if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string') return error(null, -32600, 'Invalid Request')
        const { id, method, params } = msg
        if (id === undefined) {
            if (method === 'notifications/initialized') ready = initialized
            if (method === 'notifications/cancelled') running.get(params?.requestId)?.abort()
            return
        }
        if (!['number', 'string'].includes(typeof id) || running.has(id)) return error(null, -32600, 'Invalid id')
        const reply = result => send({ id, result })
        if (method === 'ping') return reply({})
        if (method === 'initialize') {
            const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
            initialized = true
            return reply({ protocolVersion: versions.includes(params?.protocolVersion) ? params.protocolVersion : versions[0],
                capabilities: { tools: {} }, serverInfo: { name: pkg.name, version: pkg.version } })
        }
        if (!ready) return error(id, -32002, 'Not initialized')
        if (method === 'tools/list') return reply({ tools: Array.from(entries.values(), r => r.tool) })
        if (method !== 'tools/call') return error(id, -32601, 'Method not found')
        const controller = new AbortController()
        running.set(id, controller)
        try {
            let result
            try {
                result = { ok: true, command: entries.get(params?.name)?.command, ...await call(params, controller) }
            } catch (e) { result = problem(e) }
            if (controller.signal.aborted && result.ok) return error(id, -32800, 'Cancelled')
            reply({ isError: !result.ok, structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] })
        } finally { running.delete(id) }
    }
    const pending = new Set()
    for await (const line of input) {
        const task = request(line).catch(e => error(null, -32603, e.message))
        pending.add(task)
        task.finally(() => pending.delete(task))
    }
    dev?.controller.abort()
    await dev?.done
    await Promise.allSettled(pending)
}
module.exports = { stdio }
