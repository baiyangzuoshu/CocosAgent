import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import common from '../tools/common.cjs'
import { dragPath, readStorage, checkpoint, stageRecords, settleOnce, connectTestServer } from '../tools/web-test.mjs'
import { postEndpoint } from '../tools/protocol.mjs'
import { recycling } from '../examples/happy-life/tests/operations.mjs'
import { summarize, runSoak } from '../tools/soak.mjs'
import { rounds as business } from '../examples/happy-life/tests/rounds.mjs'

const route = postEndpoint('https://test.invalid/api/')
assert.equal(route('https://test.invalid/api/stage/op?q=secret'), 'stage/op')
for (const url of ['https://test.invalid/apis/login','https://test.invalid/api/../login',
    'https://test.invalid:8040/api/login','https://test.invalid/api/x%2Fy','https://test.invalid.evil.test/api/login'])
    assert.equal(route(url), null)
const record = stageRecords(3, stage => ({ stage }))
assert.throws(() => record(4))
const r = record(1)
assert.equal(r, record(1))
const receipt = { won: true, passed: 1, next: 2 }
assert.throws(() => settleOnce(r, receipt))
r.open = r.submitted = true
assert.throws(() => settleOnce(r, { ...receipt, next: 3 }))
settleOnce(r, receipt)
assert.throws(() => settleOnce(r, receipt))
const order = [{ endTime: -1, data: { a: 2, b: 2 } }]
const plan = items => recycling({ order, collect: { data: [{ progress: 0 }] }, stock: [...items, null] }, 0)
assert.deepEqual(plan(['a','b','a','b']), { exchange: 0 })
assert.equal(plan(['a','a']), undefined)
assert.deepEqual(plan(['a','x','x']), { pair: [1,2], id: 'x' })
const skills = { items: 2, seconds: 0 }
const verify = () => checkpoint({ read:async () => skills, select: s => s.items,
    transition:async () => { skills.seconds++ } })
await verify()
await assert.rejects(checkpoint({ read:async () => skills, transition: async () => { skills.items-- } }))
const up = []
await assert.rejects(dragPath({mouse:{down(){}, up(){up.push(1)}, move(x){if(x===1)throw Error('mouse')}}},
    {x:0,y:0}, [{x:1,y:1}]))
assert.equal(up.length, 1)
assert.equal(summarize([{seconds:0,heapMiB:4},{seconds:10,frames:450,heapMiB:8,fps:45}]).averageFps, 45)
await assert.rejects(business({ count: 21, soakMinutes: 1 }), /至少 30 分钟/)
await assert.rejects(business({ count: 8, soakMinutes: 30 }), /至少 30 分钟/)
let detached = 0, screens = 0
const browserPage = {
    isClosed: () => false, evaluate: async () => 100,
    context: () => ({ newCDPSession: async () => ({
        send: async () => ({ usedSize: 1024, totalSize: 2048 }), detach: async () => { detached++ }
    }) }),
    screenshot: async () => { screens++ }
}
for (const cancel of [true, false]) {
    const controller = new AbortController()
    const report = { errors: [] }
    const adapter = { canCapture: () => false, soak: () => ({
        verify() {}, tick() {
            if (!cancel) throw Error('invalid')
            controller.abort()
            return new Promise(() => {})
        }
    }) }
    await assert.rejects(runSoak({ page: browserPage, adapter, report, minutes: 1,
        signal: controller.signal, save() {} }))
    assert.equal(report.pass, false)
    assert.equal(report.failure.code, cancel ? 'CANCELLED' : 'SOAK_FAILED')
}
assert.equal(detached, 2)
assert.equal(screens, 0)
console.log('PASS 长测时长、取消、禁止截图与采样会话释放')
console.log('PASS 路径、回执、拖动释放、读档、垃圾订单和帧率')
if (!process.argv.includes('--unit')) {
    const calls = []
    const host = createServer((_req,res) => res.end('<main>loopback</main>'))
    const server = createServer((req,res) => {
        res.setHeader('access-control-allow-origin','*')
        res.setHeader('access-control-allow-headers','content-type')
        res.setHeader('access-control-allow-methods','POST, OPTIONS')
        if (req.method === 'OPTIONS') {res.writeHead(204);res.end();return}
        calls.push(req.url.split('?')[0])
        if(req.url.endsWith('/redirect')) {res.writeHead(302,{location:'/other'});res.end();return}
        res.setHeader('content-type','application/json')
        res.end(JSON.stringify({code:200,data:{token:'secret',map:[1]}}))
    })
    async function serve(s) {
        s.listen(0,'127.0.0.1')
        await once(s,'listening')
        return 'http://127.0.0.1:' + s.address().port + '/'
    }
    let browser
    try {
        const local = await serve(host), endpoint = await serve(server) + 'api/'
        browser = await common.tool('playwright').chromium.launch({args:['--disable-background-networking']})
        const page = await browser.newPage({serviceWorkers:'block'})
        const requests = [], errors = []
        const received = await connectTestServer(page, { local, endpoint, requests, errors,
            allowed: ['login','stage/play','stage/result','redirect'] })
        await page.goto(local)
        await page.evaluate(async base => {
            localStorage.setItem('state',JSON.stringify({level:9}))
            for(const name of ['login?ticket=secret','stage/play','stage/result','denied','redirect']){
                await fetch(base + name,{ method:'POST',headers:{'content-type':'application/json'},
                    body:JSON.stringify({name:'secret'}) }).catch(()=>{})
            }
        },endpoint)
        assert.deepEqual(await readStorage(page, ['state','missing']), [{level:9},null])
        received('login','stage/play','stage/result')
        assert.throws(() => received('denied'))
        assert.deepEqual(calls, ['/api/login','/api/stage/play','/api/stage/result','/api/redirect'])
        assert.equal(errors.length,2)
        assert.ok(!JSON.stringify({errors,requests}).includes('secret'))
        console.log('PASS Chromium 双回环服务登录、开局、结算、脱敏、重定向阻止及本地存档')
    } finally {
        await browser?.close()
        host.close()
        server.close()
    }
}
