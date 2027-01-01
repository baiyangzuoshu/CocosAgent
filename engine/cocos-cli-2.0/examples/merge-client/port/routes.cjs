'use strict'
// Inventory of named client requests. This is a source comparison, not a
// count of executable features. Some names are legacy or share a route.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname,'..')
const read = name=>fs.readFileSync(path.join(root,name),'utf8')
const client = name=>read('src/game/Scripts/ServerProxy/'+name+'.ts').replace(/^\s*\/\/.*$/gm,'')
const requests = client('NetRequestCode')
const socketMap = client('HttpCSocketRConfigs')
const names = new Map([...client('msgID').matchAll(/^\s*(C2S_\w+)\s*[:=]\s*'(\w+)'/gm)].map(m=>[m[1],m[2]]))
const ws = new Map()
for (const [,key,code] of socketMap.matchAll(/msgId:\s*NetRequestCode\.(\w+),\s*config:\s*\{\s*route:\s*(?:Cake)?SocketId\.(\w+)/g)) {
    assert.ok(names.has(code),code)
    ws.set(key,names.get(code))
}
assert.equal(ws.size,[...socketMap.matchAll(/msgId:\s*NetRequestCode\./g)].length)
const http = read('server/lib/http_api.lua')
const player = read('server/service/merge_player.lua')
const registered = new Set(['stage','login'])
for (const [,url] of http.matchAll(/handlers\["([\w/]+)"\]\s*=/g)) registered.add(url)
const empty = new Set(['shop/show','shop/giftinfo','onhook/dailyshareinfo','role/dayrefresh'])
for(const [,url] of http.match(/for _,route in ipairs\(\{(.*?)\}\)/)[1].matchAll(/"([\w/]+)"/g)) empty.add(url)
for (const [,name] of player.match(/local actions = \{([^}]+)\}/)[1].matchAll(/(\w+)="/g)) registered.add('ws/'+name)
for (const [,name] of player.match(/local empty = \{([^}]+)\}/)[1].matchAll(/(\w+)=true/g)) empty.add('ws/'+name)
const tutorial = JSON.parse(read('evidence/skynet/tutorial.json'))
assert.equal(tutorial.transport,'native-skynet')
const seen = new Set(tutorial.routes)
const rows = []
for (const [,name,value] of requests.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)) {
    if(!value.startsWith('koigame/merge/') && !ws.has(name)) continue
    const route = ws.has(name)?'ws/'+ws.get(name):value.slice('koigame/merge/'.length)
    assert.match(route,/^[a-z0-9_/]+$/i)
    const status = empty.has(route)?'固定或空响应':registered.has(route)?'有本地处理':'未实现'
    rows.push({name,route,status,seen:seen.has(route)})
}
assert.ok([...ws.keys()].every(k=>rows.some(row=>row.name===k)))
const lines = [
    '# 本地服务接口对照','',
    '按原客户端 NetRequestCode 中的请求名称列出，已注册 WebSocket 的请求显示实际消息名。来源包含旧入口和别名，不按行数推算游戏完成度。握手、心跳与服务器主动推送另由连接层处理。','',
    '“有本地处理”表示可以找到对应的 Lua 入口，具体限制见[服务端说明](../../server/README.md)。“浏览器记录”仅指[这次引导复验](tutorial.json)中出现过请求，未记录的操作可能另有[协议测试](protocol.json)或[规则测试](rules.txt)。',''
]
for (const status of ['有本地处理','固定或空响应','未实现']) {
    const entries = rows.filter(r=>r.status===status)
    console.log(status,entries.length)
    lines.push('## '+status+'（'+entries.length+'）','','| 客户端名称 | 路径或消息 | 浏览器记录 |','| --- | --- | --- |')
    for(const r of entries) lines.push('| '+r.name+' | '+r.route+' | '+(r.seen?'出现':'')+' |')
    lines.push('')
}
fs.writeFileSync(path.join(root,'evidence/skynet/routes.md'),lines.join('\n'))
