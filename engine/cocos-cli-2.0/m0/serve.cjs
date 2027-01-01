'use strict'
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const out = path.join(__dirname, 'dist')
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' }

function serve(port = 0) {
    const server = http.createServer((request, response) => {
        const file = request.url.split('?')[0].replace(/^\/$/, '/index.html')
        if (request.method !== 'GET' || !/^\/(?:(?:standalone|index)\.html|(?:game|material|cocos2d-js)\.js|assets\/[a-z0-9-]+\.png)$/.test(file)) {
            response.writeHead(404).end()
            return
        }
        fs.readFile(path.join(out, file), (err, data) => {
            if (err) return response.writeHead(404).end()
            response.writeHead(200, { 'Content-Type': mime[path.extname(file)], 'Cache-Control': 'no-store' })
            response.end(data)
        })
    })
    return new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/' }))
    })
}

if (require.main === module) serve(Number(process.argv[2] || 7456)).then(({ url }) => console.log(url))
module.exports = serve
