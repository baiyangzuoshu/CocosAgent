'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const pkg = require('../package.json')
const home = path.resolve(__dirname, '..')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const slash = file => file.split(path.sep).join('/')

class CliError extends Error {
    constructor(code, message, details = {}) {
        super(message)
        this.code = code
        this.details = details
    }
}

function check(ok, code, message, details) {
    if (!ok) throw new CliError(code, message, details)
}

function problem(error) {
    return { ok: false, code: error.code || 'INTERNAL', message: error.message, ...error.details }
}

function json(file) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    } catch (err) {
        throw new CliError('INVALID_CONFIG', '无法读取 ' + file + ' · ' + err.message)
    }
}

// 仅从 CLI 自身解析构建工具，不从待编译的游戏工程加载插件。
function tool(name) {
    const expected = pkg.dependencies[name]
    const localFile = path.join(home, '.local', 'toolchain.json')
    const external = fs.existsSync(localFile) && json(localFile)[name]
    try {
        const target = external || name
        const meta = require(target + '/package.json')
        check(meta.name === name && meta.version === expected, 'TOOL_VERSION',
            '需要 ' + name + '@' + expected + '，实际为 ' + meta.name + '@' + meta.version)
        return require(target)
    } catch (err) {
        if (err instanceof CliError) throw err
        throw new CliError('MISSING_TOOL', '请检查 CLI 依赖 ' + name + '@' + expected + ' · ' + err.message)
    }
}

function entry(file) {
    const info = fs.lstatSync(file, { throwIfNoEntry: false })
    check(!info?.isSymbolicLink(), 'UNSAFE_PATH', '不跟随符号链接或目录联接 ' + file)
    return info
}

function directory(dir) {
    if (!entry(dir)) fs.mkdirSync(dir)
    check(entry(dir).isDirectory(), 'UNSAFE_PATH', '需要目录 ' + dir)
    return dir
}

function walk(dir, prefix = '') {
    check(entry(dir)?.isDirectory(), 'MISSING_DIR', '缺少目录 ' + dir)
    const names = []
    for (const name of fs.readdirSync(dir).sort()) {
        const full = path.join(dir, name)
        const info = entry(full)
        if (info.isDirectory()) names.push(...walk(full, prefix + name + '/'))
        else if (info.isFile()) names.push(prefix + name)
        else throw new CliError('UNSAFE_PATH', '仅支持普通文件 ' + full)
    }
    return names
}

module.exports = { pkg, home, tool, sha, slash, CliError, check, problem, json, entry, directory, walk }
