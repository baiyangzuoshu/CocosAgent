'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { check, entry, json, walk, sha } = require('./common.cjs')
const base = path.join(__dirname, 'game-agent')
const workflow = '.agents/hooks/workflow.json'
const phases = { start: ['route'], before: ['check-project'], after: ['check-report'], delivery: ['verify-build'] }
const routes = {
    migrate: ['creator2', 'creator2-migrate', '迁移检查与首屏'],
    gamebox: ['gamebox', 'cocos2-gamebox', '双构建与大厅往返'],
    web: ['web', 'cocos2-web', '玩法开发与三模式运行'],
    session: ['session', 'cocos2-session', '本地登录与协议'],
    rounds: ['rounds', 'cocos2-rounds', '连续回合'],
    saves: ['saves', 'cocos2-saves', '跨场景存档与长测']
}

function tasks(profile) {
    const result = {}
    const include = ['web', 'gamebox', 'session', 'rounds', 'saves']
    if (profile.creator2) include.unshift('migrate')
    for (const key of include) {
        const [topic, name, title] = routes[key]
        const route = { title, knowledge: 'knowledge/' + topic + '.md', rule: 'rules/local-web.md',
            skill: 'skills/' + name + '/SKILL.md', suite: 'play' }
        if (key === 'gamebox') {
            route.suite = 'gamebox'
            route.rule = 'rules/gamebox.md'
        }
        if (key === 'rounds' || key === 'saves') {
            route.suite = 'rounds'
            route.rounds = key === 'saves' ? profile.saves || 1 : profile.rounds || 1
            if (key === 'saves' && profile.soak) route.soak = profile.soak
        }
        result[key] = route
    }
    return result
}

function builtinContext() {
    const docs = {}
    for (const [key, name] of Object.entries(tasks({creator2:true}).migrate)) {
        if (['knowledge','rule','skill'].includes(key)) docs[key] = { name, text: fs.readFileSync(path.join(base, name),'utf8') }
    }
    return { task:'migrate', docs, message:Object.values(docs).map(d=>d.text).join('\n') }
}

function pack(profile = {}, existing) {
    const files = new Map()
    const config = existing ?? { format: 1, ...phases, tasks: {} }
    const menu = tasks(profile)
    config.tasks = { ...menu, ...config.tasks }
    for (const name of walk(base)) files.set('.agents/' + name, fs.readFileSync(path.join(base, name)))
    files.set(workflow, JSON.stringify(config, null, 2) + '\n')
    files.set('AGENTS.md', '# Cocos 2.4.15 项目入口\n\n先读[项目规则](.agents/rules/local-web.md)。运行 `cocos agent list` 确认本项目支持的任务。使用 `cocos agent context --task <任务>` 按需读取知识和操作步骤。\n\n' +
        Object.entries(menu).map(([key, item]) => '- `' + key + '` [' + item.title + '](.agents/' + item.skill + ')').join('\n') +
        '\n\n按任务补充操作断言，再用 `cocos agent verify --task <任务>` 校验。浏览器脚本只在受信任的工程中运行。\n')
    return files
}

// 已有项目只补缺失文件。保留用户的入口、工作流和自定义任务。
function install(root) {
    const creator2 = !!json(path.join(root, 'cocos.json')).creator2
    const files = pack({creator2})
    const added = [], kept = []
    for (const file of files.keys()) {
        let dest = root
        for (const part of file.split('/')) {
            dest = path.join(dest, part)
            if (!entry(dest)) break
            check(dest === path.join(root,file) ? entry(dest).isFile() : entry(dest).isDirectory(), 'UNSAFE_PATH', file)
        }
    }
    for (const [file, bytes] of files) {
        const dest = path.join(root, file)
        if (entry(dest)) { kept.push(file); continue }
        fs.mkdirSync(path.dirname(dest), {recursive:true})
        fs.writeFileSync(dest, bytes, { flag: 'wx' })
        added.push(file)
    }
    return { added, kept, message: '新增 ' + added.length + ' 个文件，保留 ' + kept.length +
        ' 个已有文件。用 cocos agent list 查看当前工作流。' }
}

function audit(root, views) {
    const inventory = json(path.join(root, 'inventory.json'))
    const files = new Set(walk(path.join(root, 'src')).map(s => 'src/' + s))
    let nodes = 0, scenes = 0, events = 0
    for (const item of inventory.views) {
        check(files.has(item.file), 'MIGRATE_VIEW', '迁移文件缺失 ' + item.file)
        const content = fs.readFileSync(path.join(root, item.file),'utf8').replaceAll('\r\n','\n')
        const count = (content.match(/^\s*<Piece\s/gm) || []).length
        const clicks = (content.match(/"clickEvent":\{/g) || []).length
        if (item.clicks != null) check(item.clicks === clicks, 'MIGRATE_VIEW', '点击事件变化 ' + item.file)
        const scene = Number(item.key.endsWith('.fire'))
        check(count === item.count + scene, 'MIGRATE_VIEW', '节点数量变化 ' + item.file)
        if (item.sha256) check(sha(content) === item.sha256, 'MIGRATE_VIEW', '视图已变更 ' + item.file)
        nodes += count
        scenes += scene
        events += clicks
    }
    const components = Object.values(inventory.components).reduce((a, b) => a + b, 0)
    check(scenes > 0 && inventory.views.some(v => v.name === inventory.start && v.key.endsWith('.fire')) &&
        views.nodes === nodes && views.components === components && views.trees === inventory.views.length &&
        !views.dynamicTrees, 'MIGRATE_VIEW', '迁移清单与编译视图不一致')
    return { scenes, prefabs: views.trees - scenes, nodes: nodes - scenes, components,
        clicks: events, start: inventory.start }
}

module.exports = { tasks, pack, install, audit, builtinContext, workflow }
