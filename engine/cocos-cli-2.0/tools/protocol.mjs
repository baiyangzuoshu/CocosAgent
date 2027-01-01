import assert from 'node:assert/strict'

export function postEndpoint(endpoint) {
    const url = new URL(endpoint)
    assert.ok(/^https?:$/.test(url.protocol) && !url.search && !url.hash && !url.username && !url.password,
        '测试接口需要 HTTP(S) 目录地址')
    const base = url.pathname.replace(/\/?$/, '/')
    return value => {
        const u = new URL(value)
        if (u.origin !== url.origin || u.username || u.password || !u.pathname.startsWith(base)) return null
        const name = u.pathname.slice(base.length)
        return /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(name) ? name : null
    }
}

export async function loginForm(page, { endpoint, button, address, account, name, submit }) {
    await page.waitForFunction(p => cc.find(p)?.activeInHierarchy, button)
    const actual = await page.evaluate(p => cc.find(p).getComponent(cc.EditBox).string, address)
    assert.ok(actual === new URL(endpoint).origin, '登录页服务地址与指定环境不符')
    if (name !== undefined) {
        assert.ok(account && typeof name === 'string' && name.trim(), '需要账号输入框和测试账号')
        await page.evaluate(([p, value]) => { cc.find(p).getComponent(cc.EditBox).string = value }, [account, name])
    }
    await submit()
}

// 仅供单独运行的测试服脚本。固定页面来源和 API 名单，禁止重试和跳转，报告中不出现正文、查询串和账号。
export async function connectTestServer(page, { local, endpoint, allowed, requests, errors, prefix = '' }) {
    const host = new URL(local)
    const target = new URL(endpoint)
    const loopback = u => ['127.0.0.1', '[::1]', 'localhost'].includes(u.hostname)
    assert.ok(host.protocol === 'file:' || (loopback(host) && /^https?:$/.test(host.protocol)))
    assert.ok(target.protocol === 'https:' || loopback(target))
    assert.notEqual(host.origin, target.origin)
    const keyOf = postEndpoint(endpoint)
    const routes = new Set(allowed)
    const block = route => {
        errors.push('请求被阻止')
        return route.abort()
    }
    await page.routeWebSocket('**/*', socket => {
        errors.push('WebSocket 被阻止')
        return socket.close()
    })
    await page.route('**/*', async route => {
        const req = route.request()
        const url = new URL(req.url())
        if ((host.protocol === 'file:' ? url.href === host.href : url.origin === host.origin)
            && ['GET','HEAD'].includes(req.method())) return route.continue()
        const key = keyOf(url)
        if (!key || !routes.has(key) || !['OPTIONS','POST'].includes(req.method())) return block(route)
        try {
            const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 20000 })
            if (response.status() >= 300 && response.status() < 400) return block(route)
            if (req.method() === 'POST') {
                const item = { path: prefix + key, http: response.status(), code: null }
                requests.push(item)
                const reply = await response.json()
                if (Number.isInteger(reply.code)) item.code = reply.code
                if (Array.isArray(reply.data?.map)) item.mapCount = reply.data.map.length
            }
            await route.fulfill({ response })
        } catch {
            errors.push('接口失败 ' + key)
            await route.abort().catch(() => {})
        }
    })
    return (...names) => {
        for (const name of names) assert.ok(requests.some(r =>
            r.path === prefix + name && r.http === 200 && r.code === 200), '缺少成功回执 ' + name)
    }
}
