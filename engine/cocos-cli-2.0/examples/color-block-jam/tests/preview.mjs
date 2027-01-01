// 与 Web 正式构建隔离的本机预览。默认只使用本地回包，--test-server 仅提供原始静态文件。
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { endpoint, api } from './session.mjs'
import { layout, localResponses } from './fixtures.mjs'

const require = createRequire(import.meta.url)
const dist = fileURLToPath(new URL('../dist/web/', import.meta.url))
const { files } = require('../dist/web/manifest.json')
const allowed = name => Object.hasOwn(files,name) &&
    (/^(assets|public)\//.test(name) || ['index.html','game.js','cocos2d-js.js'].includes(name))
const read = name => allowed(name) ? readFileSync(join(dist,name)) : undefined
const levels = Object.keys(require('../dist/web/public/catalog.json').tables)
    .filter(k=>k.startsWith('Table/Map/')).map(k=>Number(k.split('/').pop())).sort((a,b)=>a-b)
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json',
    '.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.ttf':'font/ttf'}
const prefix = new URL(api).pathname

export async function startLocal(port=0) {
    const sessions = new Map()
    const server = createServer(async (req,res)=>{
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; connect-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-eval'; frame-ancestors 'none'")
        res.setHeader('X-Content-Type-Options','nosniff')
        if(req.headers.host !== new URL(origin).host)return res.writeHead(403).end()
        try {
            const path = decodeURIComponent(req.url.split('?')[0])
            if(req.method==='GET') {
                const key = path.slice(1)||'index.html'
                const body = key==='game.js'?game:key==='index.html'?index:read(key)
                if(!body)return res.writeHead(404).end()
                return res.writeHead(200,{'Content-Type':types[extname(key)] || 'application/octet-stream'}).end(body)
            }
            if(req.method!=='POST' || !path.startsWith(prefix) || req.headers.origin!==origin)
                return res.writeHead(403).end()
            const key = path.slice(prefix.length)
            let raw = ''
            req.setEncoding('utf8')
            for await (const chunk of req) {
                raw += chunk
                if(raw.length>128*1024)return res.writeHead(413).end()
            }
            const body = JSON.parse(raw)
            let token = body.token
            if(key==='login') {
                if(sessions.size>=32)sessions.delete(sessions.keys().next().value)
                token = randomUUID()
                sessions.set(token,localResponses({
                    stage:3493, supplies:true,
                    map:id=>layout(Number(id)),
                    next:id=>levels[(levels.indexOf(id)+1)%levels.length]
                }))
            }
            const missing = /\/play(test)?$/.test(key) && !levels.includes(Number(body.param?.id))
            const result = missing ? {code:1,msg:'本地布局仅有 31–36 和 3493–3497'} : sessions.get(token)?.(key,body)
            if(key==='login')result.data.token = token
            const response = result || {code:1,msg:'本地试玩不提供此项服务'}
            res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(response))
        } catch {
            res.writeHead(400).end()
        }
    })
    const source = read('game.js').toString()
    if(!source.includes(endpoint))throw new Error('构建与当前测试服配置不一致，请重新构建')
    const index = read('index.html').toString().replace('测试服','本地试玩')
    await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
    const origin = 'http://127.0.0.1:'+server.address().port
    // 只改内存中的测试副本，不写 dist，不转发任何请求。
    const game = Buffer.from(source.replaceAll(endpoint,origin).replaceAll('"测试服"','"本地"').replaceAll('"a11a"','"游客"'))
    return {url:origin+'/',close:()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()})}
}

if (process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
    const live = process.argv.includes('--test-server')
    const host = live ? await require('../../../tools/server.cjs').serve(0,read) : await startLocal()
    console.log(live?'测试服登录页':'本地试玩',host.url)
}
