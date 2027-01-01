'use strict'

// 本地游戏样例的引擎输入检查。只接受完整且逐文件归一化后匹配的 2.4.15。
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const work = path.join(__dirname, '.work')
const engine = path.join(work, 'engine')
const tag = 'cbbfa85937965792f9188f44b13721905b08c090'
const expected = '55cf957db27b9f17ac35ddb112f87c94518e53a1089d21b8c5b70f4e6749a19a'
const sha = data => crypto.createHash('sha256').update(data).digest('hex')
const skip = new Set(['.git', 'node_modules', 'test', 'bin', 'DebugInfos.json'])
const mapping = 'cocos2d/renderer/build/mappings/index.js'

function entries(dir, prefix = '') {
    const names = []
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!prefix && skip.has(item.name)) continue
        const name = prefix + item.name
        assert(!item.isSymbolicLink(), '不跟随引擎目录内的符号链接 ' + name)
        if (item.isDirectory()) names.push(...entries(path.join(dir, item.name), name + '/'))
        else if (item.isFile()) names.push(name)
    }
    return names
}

function normalize(file, data) {
    const text = data.toString('utf8')
    if (text.includes('\uFFFD')) return data
    let result = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd() + '\n'
    // 上游标签保留两个发布占位符。只在本地副本中同步为发行版标识。
    if (file === 'package.json') result = result.replace('"version": "2.4.0"', '"version": "2.4.15"')
    if (file === 'predefine.js') result = result.replace("const engineVersion = '2.0.0 alpha'", "const engineVersion = '2.4.15'")
    return Buffer.from(result)
}

function verify(dir) {
    const files = new Map()
    const manifest = []
    for (const name of entries(dir).sort()) {
        const bytes = normalize(name, fs.readFileSync(path.join(dir, name)))
        files.set(name, bytes)
        manifest.push(sha(bytes) + '  ' + name + '\n')
    }
    assert(files.has(mapping), '缺少 ' + mapping + '，请使用完整的授权 2.4.15 源码')
    const digest = sha(manifest.join(''))
    assert.equal(digest, expected, '引擎文件与 2.4.15 基线不匹配，停止构建。实际摘要 ' + digest)
    return { files, digest, manifest }
}

function prepare(from) {
    for (const dir of [work, engine]) {
        if (fs.existsSync(dir)) assert(!fs.lstatSync(dir).isSymbolicLink(), '要求独立的本地工作副本 ' + dir)
    }
    if (from) {
        const input = verify(path.resolve(from))
        if (!fs.existsSync(engine)) {
            fs.mkdirSync(work, { recursive: true })
            const stage = fs.mkdtempSync(path.join(work, 'source-'))
            for (const [name, data] of input.files) {
                const target = path.join(stage, name)
                fs.mkdirSync(path.dirname(target), { recursive: true })
                fs.writeFileSync(target, data, { flag: 'wx' })
            }
            verify(stage)
            fs.renameSync(stage, engine)
        }
    }
    if (!fs.existsSync(engine)) throw new Error('先运行 node prepare.cjs <完整的 2.4.15 源码目录>')
    const { files, digest, manifest } = verify(engine)
    const enums = files.get('cocos2d/renderer/enums.js').toString()
    const fields = [...new Set(Array.from(enums.matchAll(/\btypeMap\.(\w+)/g), m => m[1]))]
    const { typeMap } = require(path.join(engine, mapping))
    assert.equal(fields.length, 13)
    const types = Object.fromEntries(fields.map(name => [name, typeMap[name]]))
    assert(Object.values(types).every(Number.isInteger))
    assert.equal(new Set(Object.values(types)).size, fields.length)
    fs.writeFileSync(path.join(work, 'source.sha256'), manifest.join(''))
    return {
        tag, files: files.size, digest, mapping: sha(files.get(mapping)),
        license: sha(files.get('licenses/LICENSE')), types
    }
}

if (require.main === module) console.log(JSON.stringify(prepare(process.argv[2]), null, 2))
module.exports = { prepare, engine, work, sha }
