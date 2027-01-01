import { fileURLToPath } from 'node:url'
import { dirname, join, resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'
import server from '../../../tools/server.cjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../dist/web')
const { files } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'))
const port = Number(process.argv[2] ?? 7479)
if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('无效端口')
// 只提供本次 Web 构建的静态文件，固定来源便于重启后继续读取同一份浏览器存档。
const host = await server.serve(port, key => {
    if (!Object.hasOwn(files, key)) return
    const file = resolve(root, key)
    if (!file.startsWith(root + sep)) return
    try { return readFileSync(file) } catch { return undefined }
})
console.log('王大爷的幸福生活 · ' + host.url)
process.once('SIGINT', () => host.close())
