'use strict'
const { check } = require('./common.cjs')
const operations = {
    box: ['scan','list','install','update','uninstall','rollback','test','dev','build'],
    doctor: [''], dev: [''], build: ['web','bundle'], test: [''], simulate: [''], replay: [''],
    agent: ['context', 'verify', 'list', 'install'], scene: ['tree', 'validate'],
    asset: ['inspect', 'deps', 'unused', 'duplicate', 'atlas', 'analyze'],
    runtime: ['tree', 'inspect', 'click', 'screenshot', 'logs', 'profile'],
    module: ['create', 'build', 'diff', 'publish', 'rollback', 'serve']
}
const descriptions = {
    doctor: '诊断本地工程与编译器', dev: '启动本机实时预览', build: '构建独立 Web 或 GameBox 分包',
    test: '在浏览器执行指定 JSON 验收场景', simulate: '运行纯 TypeScript 玩法',
    replay: '重放输入或失败报告', agent: '读取任务资料或执行交付验收', scene: '静态分析 TSX',
    asset: '分析资源索引', runtime: '在独立 Chromium 会话中观察或操作实例',
    module: '管理本地业务模块及版本'
}
function schema(command, target) {
    const keys = [], required = []
    if (command === 'box') {
        if (['uninstall','rollback'].includes(target)) { keys.push('id'); required.push('id') }
        if (target==='rollback') { keys.push('tag'); required.push('tag') }
        if (target==='test') keys.push('id','rounds')
    }
    if (command === 'migrate') {
        keys.push('source', 'output')
        required.push('source', 'output')
    }
    if (command === 'create') keys.push('template')
    if (command === 'build' && target === 'web' || ['dev', 'runtime', 'simulate', 'replay', 'module'].includes(command)) keys.push('module')
    if (['test', 'runtime', 'agent', 'replay'].includes(command)) keys.push('renderer')
    if (command === 'module') {
        required.push('module')
        if (target !== 'create') { keys.push('platform'); required.push('platform') }
        if (!['create', 'serve'].includes(target)) { keys.push('tag'); required.push('tag') }
        if (target === 'diff') { keys.push('from'); required.push('from') }
    }
    if (command === 'agent' && ['context','verify'].includes(target)) { keys.push('task'); required.push('task') }
    if (command === 'test') keys.push('case')
    if (['simulate', 'replay'].includes(command)) keys.push('input')
    if (command === 'runtime' && ['click', 'inspect'].includes(target)) keys.push('id', 'type', 'path', 'key')
    const properties = Object.fromEntries(keys.map(k => [k, { type: 'string', minLength: 1 }]))
    if (properties.template) properties.template.enum = require('./project.cjs').templates
    if (properties.renderer) properties.renderer.enum = ['canvas', 'webgl']
    if (properties.platform) properties.platform.enum = ['web', 'mini-game', 'native']
    return { type: 'object', properties, required, additionalProperties: false }
}
function validate(input, fields) {
    const { properties, required } = fields
    check(input && typeof input === 'object' && !Array.isArray(input), 'USAGE', '需要对象参数')
    for (const key of required) check(Object.hasOwn(input, key), 'USAGE', '需要 --' + key)
    for (const [k, v] of Object.entries(input)) {
        check(Object.hasOwn(properties, k) && typeof v === 'string' && v.trim() &&
            (!properties[k].enum || properties[k].enum.includes(v)), 'USAGE', '参数不适用或取值错误 · ' + k)
    }
}
module.exports = { operations, descriptions, schema, validate }
