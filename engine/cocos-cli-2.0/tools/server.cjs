'use strict'
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { check, problem, slash, json, home } = require('./common.cjs')
const { prepare } = require('./build.cjs')

const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg'
}

function serve(port, read) {
    const server = http.createServer((req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('X-Content-Type-Options', 'nosniff')
        if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + server.address()?.port) {
            return res.writeHead(403).end()
        }
        let name
        try {
            name = decodeURIComponent(req.url.split('?')[0].slice(1)) || 'index.html'
        } catch {
            return res.writeHead(400).end()
        }
        const bytes = read(name, res)
        if (res.headersSent) return
        if (!bytes) return res.writeHead(404).end()
        res.setHeader('Content-Type', types[path.extname(name).toLowerCase()] || 'text/plain; charset=utf-8')
        res.end(bytes)
    })
    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, '127.0.0.1', () => resolve({
            url: 'http://127.0.0.1:' + server.address().port + '/',
            close: () => new Promise(done => {
                server.close(done)
                server.closeAllConnections()
            })
        }))
    })
}

function liveClient(version) {
    const stream = new EventSource('/__dev/events')
    stream.onmessage = event => {
        const state = JSON.parse(event.data)
        if (state.version !== version) {
            stream.close()
            location.reload()
            return
        }
        if (state.error) {
            let box = document.querySelector('#build-error')
            if (!box) {
                box = document.createElement('pre')
                box.id = 'build-error'
                box.style.cssText = 'position:fixed;inset:0;background:#201e30ef;color:#ffe4bb;z-index:9999;' +
                    'padding:32px;margin:0;overflow:auto;white-space:pre-wrap;font:16px/1.6 monospace'
                document.body.appendChild(box)
            }
            box.textContent = '编译失败，保存后会自动重试\n\n' + state.error
        }
    }
}

async function develop(root, options, log) {
    let current = new Map(), version = 0, error = '', closed = false
    const clients = new Set()
    const state = () => 'data: ' + JSON.stringify({ version, error }) + '\n\n'
    const host = await serve(options.port ?? 7457, (name, res) => {
        if (name === '__dev/events') {
            res.writeHead(200, { 'Content-Type': 'text/event-stream' })
            clients.add(res)
            res.on('close', () => clients.delete(res))
            res.write(state())
            return
        }
        if (name === 'index.html') {
            const source = current.get(name)?.toString() || '<!doctype html><meta charset="utf-8"><body></body>'
            const script = '<script>(' + liveClient.toString() + ')(' + version + ')</script>'
            return source.includes('</body>') ? source.replace('</body>', () => script + '</body>') : source + script
        }
        return current.get(name)
    })
    let timer, running, dirty = false
    async function rebuild() {
        do {
            dirty = false
            try {
                const next = await prepare(root, options, true)
                current = next.files
                error = ''
                version++
                log({ ok: true, event: version === 1 ? 'ready' : 'rebuilt',
                    url: host.url, version, message: '开发预览 ' + host.url + ' · 第 ' + version + ' 次编译' })
            } catch (err) {
                error = err.message
                log({ ...problem(err), event: 'diagnostics', version, url: host.url })
            }
            for (const res of clients) res.write(state())
        } while (dirty && !closed)
    }
    function schedule() {
        if (closed) return
        clearTimeout(timer)
        timer = setTimeout(() => {
            if (running) dirty = true
            else running = rebuild().finally(() => { running = undefined })
        }, 100)
    }
    let watcher, runtimeWatcher
    try {
        watcher = fs.watch(root, { recursive: true }, (_, file) => {
            if (!file || /^(src|assets|public)(\/|$)|^(game\.config\.ts|assets\.config\.ts|tsconfig\.json|index\.html|cocos\.json)$/.test(slash(file))) {
                schedule()
            }
        })
        if (json(path.join(root, 'cocos.json')).runtime === 'builtin-web') {
            runtimeWatcher = fs.watch(path.join(home, 'packages', 'runtime'), { recursive: true }, schedule)
        }
        const signal = options.signal
        const stopped = new Promise((resolve, reject) => {
            watcher.once('error', reject)
            runtimeWatcher?.once('error', reject)
            if (signal.aborted) resolve()
            else signal.addEventListener('abort', resolve, { once: true })
        })
        running = rebuild().finally(() => { running = undefined })
        await stopped
        return { event: 'stopped', message: '开发服务已停止' }
    } finally {
        closed = true
        clearTimeout(timer)
        watcher?.close()
        runtimeWatcher?.close()
        for (const client of clients) client.end()
        await host.close()
        await running
    }
}

// 用已落盘的文件复验，服务白名单与构建清单相同。
function serveBuild(root, manifest) {
    const content = new Map()
    for (const name of Object.keys(manifest.files)) {
        const file = path.resolve(root, name)
        check(file.startsWith(root + path.sep), 'BAD_MANIFEST', '构建清单路径越界')
        content.set(name, fs.readFileSync(file))
    }
    return serve(0, name => content.get(name))
}

module.exports = { develop, serveBuild, serve }
