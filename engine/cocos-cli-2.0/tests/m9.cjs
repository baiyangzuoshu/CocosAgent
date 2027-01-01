'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const { createInterface } = require('node:readline')
const { once } = require('node:events')
const { home, directory, json } = require('../tools/common.cjs')
const dir = fs.mkdtempSync(path.join(directory(path.join(home, '.local')), 'agent-'))
const project = path.join(dir, 'game')
const file = name => path.join(project, name)
const cli = path.join(home, 'tools/cli.cjs')
function run(...args) {
    const result = spawnSync(process.execPath, [cli, ...args, '--json'], {
        encoding: 'utf8', windowsHide: true, timeout: args.includes('verify') ? 180000 : 60000
    })
    assert.equal(result.status, 0, result.stdout + result.stderr)
    return JSON.parse(result.stdout)
}

async function main() {
    console.log('Evidence', dir)
    run('create', project)
    const local = (...args) => run(...args, '--project', project)
    const child = spawn(process.execPath, [cli, 'mcp', '--project', project], {
        windowsHide: true, stdio: ['pipe', 'pipe', 'inherit']
    })
    const closed = once(child, 'exit')
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
    const send = data => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n')
    let id = 0
    async function rpc(method, params) {
        send({ id: ++id, method, params })
        const line = await lines.next()
        const response = JSON.parse(line.value)
        assert.equal(response.id, id)
        assert.equal(response.jsonrpc, '2.0')
        assert(!response.error, JSON.stringify(response.error))
        return response.result
    }
    async function call(name, args = {}, error) {
        const reply = await rpc('tools/call', { name: 'cocos_' + name, arguments: args })
        assert.deepEqual(reply.structuredContent, JSON.parse(reply.content[0].text))
        assert.equal(reply.isError, !!error, reply.content[0].text.slice(0, 500))
        assert.equal(reply.structuredContent.code, error)
        return reply.structuredContent
    }
    const timer = setTimeout(() => child.kill(), 240000)
    try {
        const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {},
            clientInfo: { name: 'integration', version: '1' } })
        assert.equal(init.protocolVersion, '2025-06-18')
        send({ method: 'notifications/initialized' })
        const tools = (await rpc('tools/list')).tools
        assert(tools.find(t => t.name === 'cocos_runtime_inspect').inputSchema.properties.id)
        assert(!tools.some(t => t.inputSchema.properties.project || t.inputSchema.properties.engine))
        const test = tools.find(t => t.name === 'cocos_test').inputSchema
        assert.deepEqual(test.required, ['case'])
        assert(!test.properties.rounds)
        await call('test', { case: 'tests/claim.json', rounds: '2' }, 'USAGE')
        await call('simulate', { project: '..' }, 'USAGE')
        await call('simulate', { input: '../escape.json' }, 'INPUT')
        const context = local('agent', 'context', '--task', 'merge')
        assert.deepEqual(await call('agent_context', { task: 'merge' }), context)
        assert.deepEqual(Object.keys(context.docs), ['knowledge', 'rule', 'skill'])
        assert(context.docs.skill.name.includes('star-merge'))
        assert.deepEqual(await call('simulate'), local('simulate'))
        assert.deepEqual(await call('asset_analyze'), local('asset', 'analyze'))
        assert.deepEqual(await call('scene_tree'), local('scene', 'tree'))
        assert.deepEqual(await call('build_web'), local('build', 'web'))
        await call('build_bundle', {module:'merge'}, 'USAGE')
        assert.deepEqual(await call('build_bundle'), local('build', 'bundle'))
        const walletFile = file('.agents/knowledge/wallet.md')
        fs.renameSync(walletFile, walletFile + '.hold')
        assert.deepEqual(await call('agent_context', { task: 'merge' }), context)
        await call('agent_context', { task: 'wallet' }, 'WORKFLOW_PATH')
        fs.renameSync(walletFile + '.hold', walletFile)
        console.log('PASS M9 · stdio 握手和工具发现、项目范围、任务按需加载、CLI 和 MCP 结果一致')
        await call('module_create', { module: 'bonus' })
        await call('module_create', { module: 'bonus' }, 'MODULE_EXISTS')
        const preview = await call('dev', { module: 'bonus' })
        assert((await (await fetch(preview.url)).text()).includes('cocosModule="bonus"'))
        await call('dev_stop')
        await assert.rejects(fetch(preview.url))
        const hit = await call('runtime_click', { id: 'Add', module: 'bonus' })
        assert.equal(hit.result.state.module.state.count, 1)
        const cliResult = local('agent', 'verify', '--task', 'merge')
        const mcpResult = await call('agent_verify', { task: 'merge' })
        const a = json(cliResult.report), b = json(mcpResult.report)
        assert(a.pass && b.pass && a.build === b.build && a.simulation.digest === b.simulation.digest)
        assert.notEqual(a.browser, b.browser)
        for (const result of [a, b]) {
            assert.deepEqual(result.events.map(e => e.phase), ['start', 'before', 'after', 'delivery'])
            assert(json(result.browser).pass)
            assert(result.screenshots.every(f => fs.statSync(f).size > 1000))
        }
        fs.writeFileSync(file('.agents/hooks/workflow.json'), '{"format":1,"start":["shell"]}')
        await call('agent_verify', { task: 'merge' }, 'HOOK')
        fs.writeFileSync(path.join(dir, 'm9.json'), JSON.stringify({ pass: true, tools: tools.map(t => t.name),
            cli: cliResult.report, mcp: mcpResult.report }, null, 2))
        console.log('PASS M9 · 模块脚手架、预览生停、交付 Hook、两通道独立验收和非法动作拒绝')
    } finally {
        child.stdin.end()
        const [status] = await closed
        clearTimeout(timer)
        assert.equal(status, 0)
    }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
