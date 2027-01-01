'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { check, entry, directory, json, sha, CliError } = require('./common.cjs')
const { pack, validate, validateConfig, platforms, layers } = require('./package.cjs')
const { serve } = require('./server.cjs')

function location(root, options) {
    const { module, platform } = options
    check(/^[a-z][a-z0-9-]{0,39}$/.test(module) && Object.hasOwn(platforms, platform), 'MODULE', '模块或目标无效')
    const dir = ['.cocos', 'releases', module, platform].reduce((d, item) => directory(path.join(d, item)), root)
    const sub = name => directory(path.join(dir, name))
    return { origin: sub('origin'), pins: sub('versions'), cache: sub('cache'), dir,
        file: path.join(dir, 'active.json'), engineHash: json(path.join(root, 'cocos.json')).engine.sha256 }
}
function tagName(tag) {
    check(typeof tag === 'string' && /^v?\d{1,8}(\.\d{1,8}){0,2}$/.test(tag), 'VERSION', '版本示例 1.0.0')
    return tag + '.json'
}
function blob(dir, digest) {
    check(/^[a-f0-9]{64}$/.test(digest), 'DIGEST', '摘要格式无效')
    return path.join(dir, digest)
}
function verified(dir, digest) {
    const file = blob(dir, digest)
    check(entry(file)?.isFile(), 'MISSING_BLOB', '缺少内容 ' + digest)
    const data = fs.readFileSync(file)
    check(sha(data) === digest, 'INTEGRITY', '内容校验失败 ' + digest)
    return data
}
function pin(store, tag) {
    const file = path.join(store.pins, tagName(tag))
    check(entry(file)?.isFile(), 'VERSION', '找不到构建版本 ' + tag)
    const bytes = fs.readFileSync(file)
    return { manifest: JSON.parse(bytes), digest: sha(bytes), bytes }
}
function pointer(store) {
    if (!entry(store.file)) return { history: {} }
    const p = json(store.file)
    check(p.history[p.active] && /^[a-f0-9]{64}$/.test(p.history[p.active]), 'POINTER', '活动版本指针损坏')
    return p
}
function installed(store, digest) {
    return JSON.parse(verified(store.cache, digest))
}

async function build(root, options, store) {
    const file = path.join(store.pins, tagName(options.tag))
    check(!entry(file), 'VERSION_EXISTS', '版本已存在，不能覆盖')
    const { manifest, blobs } = await pack(root, options)
    for (const [digest, data] of blobs) {
        const target = blob(store.origin, digest)
        if (entry(target)) verified(store.origin, digest)
        else fs.writeFileSync(target, data, { flag: 'wx' })
    }
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
    return { tag: options.tag, manifest: file, versions: manifest.versions,
        message: '本地分层包已生成 · ' + file }
}

function diff(store, options) {
    const from = pin(store, options.from).manifest
    const to = pin(store, options.tag).manifest
    const names = new Set([...Object.keys(from.files), ...Object.keys(to.files)])
    const changed = [...names].filter(k => from.files[k]?.sha256 !== to.files[k]?.sha256)
    const changedLayers = layers.filter(k => from.versions[k] !== to.versions[k])
    const bytes = changed.reduce((n, k) => n + (to.files[k]?.bytes || 0), 0)
    return { changed, layers: changedLayers, bytes, message: JSON.stringify({ changedLayers, bytes, changed }, null, 2) }
}

async function download(url, name, options) {
    const target = new URL(name, url)
    check(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url) && target.origin + '/' === url,
        'ORIGIN', '仅接受本机回环测试源')
    const timeout = AbortSignal.timeout(15000)
    const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout
    try {
        const res = await fetch(target, { signal, redirect: 'error', credentials: 'omit' })
        if (!res.ok) throw Error('HTTP ' + res.status)
        return Buffer.from(await res.arrayBuffer())
    } catch (e) {
        throw new CliError(options.signal?.aborted ? 'CANCELLED' : 'DOWNLOAD', '下载失败 ' + name + ' · ' + e.message)
    }
}

function verifySet(store, manifest) {
    for (const file of Object.values(manifest.files)) {
        check(verified(store.cache, file.sha256).length === file.bytes, 'INTEGRITY', '内容长度不符')
    }
    const read = name => JSON.parse(verified(store.cache, manifest.files[name].sha256))
    validateConfig(read('config.json'))
    const catalog = read('assets.json')
    check(catalog.format === 1 && Object.values(catalog.keys).every(id => Object.hasOwn(catalog.objects, id)) &&
        Object.values(catalog.objects).every(item => !item.remote && item.file.startsWith('assets/') &&
            manifest.files[item.file]?.sha256 === item.sha256), 'DEPENDENCY', '资源目录与版本不一致')
}

// 信任边界是本机生成并固定在 versions 的清单。测试源只传输该清单及其哈希指定的对象。
async function install(store, options, source, availableBytes) {
    const previous = pointer(store)
    const rollback = options.target === 'rollback'
    const { tag } = options
    tagName(tag)
    if (rollback) check(Object.hasOwn(previous.history, tag), 'ROLLBACK', '只能回滚到已完整安装的版本')
    const digest = rollback ? previous.history[tag] : pin(store, tag).digest
    const bytes = rollback ? verified(store.cache, digest) : await download(source, 'manifest.json', options)
    check(sha(bytes) === digest && (!previous.history[tag] || previous.history[tag] === digest),
        'INTEGRITY', '候选版本与固定清单不一致')
    const manifest = JSON.parse(bytes)
    const old = previous.active && installed(store, previous.history[previous.active])
    validate(manifest, options, store.engineHash, old)
    const objects = new Map(Object.values(manifest.files).map(f => [f.sha256, f.bytes]))
    const needed = [...objects].filter(([hash]) => !entry(blob(store.cache, hash)))
    const required = needed.reduce((n, [, size]) => n + size, bytes.length + 4096)
    const disk = fs.statfsSync(store.dir)
    check(rollback || (availableBytes ?? disk.bavail * disk.bsize) >= required, 'STORAGE', '可用空间不足')
    const stage = fs.mkdtempSync(path.join(store.dir, '.stage-'))
    const next = path.join(store.dir, '.next-' + randomUUID())
    let transferred = 0
    try {
        if (!rollback) {
            for (const [hash, size] of needed) {
                const data = await download(source, hash, options)
                check(data.length === size && sha(data) === hash, 'INTEGRITY', '下载内容与清单不符 ' + hash)
                fs.writeFileSync(blob(stage, hash), data, { flag: 'wx' })
                transferred += size
            }
            if (!entry(blob(store.cache, digest))) fs.writeFileSync(blob(stage, digest), bytes, { flag: 'wx' })
            for (const hash of fs.readdirSync(stage)) fs.renameSync(blob(stage, hash), blob(store.cache, hash))
        }
        verifySet(store, manifest)
        verified(store.cache, digest)
        options.signal?.throwIfAborted()
        const record = { active: tag, history: { ...previous.history, [tag]: digest } }
        fs.writeFileSync(next, JSON.stringify(record, null, 2) + '\n', { flag: 'wx', flush: true })
        fs.renameSync(next, store.file)
        return { active: tag, previous: previous.active, digest, transferred, versions: manifest.versions,
            pointer: store.file, message: (rollback ? '已在本地回滚至 ' : '本地活动版本已切换到 ') + tag }
    } finally {
        if (entry(next)) fs.unlinkSync(next)
        if (path.dirname(stage) === store.dir && path.basename(stage).startsWith('.stage-') && entry(stage)?.isDirectory()) {
            for (const name of fs.readdirSync(stage)) fs.unlinkSync(blob(stage, name))
            fs.rmdirSync(stage)
        }
    }
}

async function release(root, options) {
    const store = location(root, options)
    switch (options.target) {
        case 'build': return build(root, options, store)
        case 'diff': return diff(store, options)
        case 'rollback': return install(store, options)
        case 'publish': {
            const { bytes, manifest } = pin(store, options.tag)
            const allowed = new Set(Object.values(manifest.files).map(f => f.sha256))
            const host = await serve(0, name => {
                if (name === 'manifest.json') return bytes
                if (!allowed.has(name)) return
                const file = blob(store.origin, name)
                if (entry(file)?.isFile()) return fs.readFileSync(file)
            })
            try { return await install(store, options, host.url) } finally { await host.close() }
        }
        default: throw new CliError('USAGE', '未知版本操作')
    }
}

// 首次访问固定整套版本。即使活动指针切换，旧页面也从自己的 URL 前缀读取资源。
async function serveActive(store, port = 0) {
    check(pointer(store).active, 'VERSION', '尚未发布本地版本')
    return serve(port, (name, res) => {
        try {
            const p = pointer(store)
            if (name === 'index.html') {
                res.writeHead(302, { Location: '/' + p.history[p.active] + '/index.html' })
                res.end()
                return
            }
            const hash = name.split('/')[0]
            if (!Object.values(p.history).includes(hash)) return
            const files = installed(store, hash).files
            const key = name.slice(hash.length + 1)
            if (Object.hasOwn(files, key)) return verified(store.cache, files[key].sha256)
        } catch {
            res.writeHead(503).end()
        }
    })
}
async function preview(root, options, log) {
    check(options.platform === 'web', 'PLATFORM', '浏览器预览只接受 Web 包')
    const host = await serveActive(location(root, options), options.port)
    try {
        log({ ok: true, event: 'ready', url: host.url, message: '本地活动版本 · ' + host.url })
        if (!options.signal.aborted) await new Promise(resolve => options.signal.addEventListener('abort', resolve, { once: true }))
        return { message: '活动版本预览已停止' }
    } finally { await host.close() }
}
module.exports = { release, preview, location, install, serveActive, pin }
