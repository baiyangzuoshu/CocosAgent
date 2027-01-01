'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { check, entry, walk } = require('./common.cjs')

function scaffold(root, name) {
    check(/^[a-z][a-z0-9-]{0,39}$/.test(name), 'MODULE', '需要 --module 和小写模块名')
    const src = path.join(root, 'src')
    check(walk(src).includes('modules/registry.ts'), 'MODULE', '缺少模块注册表')
    const dir = path.join(src, 'modules', name)
    const registry = path.join(src, 'modules/registry.ts')
    const text = fs.readFileSync(registry, 'utf8')
    check(!entry(dir), 'MODULE_EXISTS', '模块目录已存在')
    check(/export const modules: Record<[^\n]+ = \{/.test(text) && /\}\s*$/.test(text),
        'MODULE', '注册表已自定义，请检查模块入口')
    const id = 'create_' + name.replaceAll('-', '_')
    const next = "import { createModule as " + id + " } from './" + name + "/public'\n" +
        text.replace(/\}\s*$/, "    '" + name + "': " + id + ",\n}\n")
    fs.mkdirSync(dir)
    const write = (file, data) => fs.writeFileSync(path.join(dir, file), data, { flag: 'wx' })
    write('public.ts', "export { createModule } from './module'\n")
    write('store.ts', "import { signal } from '@cocos/runtime'\nexport const createStore = () => ({ count: signal(0) })\n")
    write('service.ts', "import { createStore } from './store'\n" +
        "export function createService() {\n    const store = createStore()\n" +
        "    return { store, add: () => ++store.count.value }\n}\n")
    write('View.tsx', `import { Node, Button, Label } from '@cocos/runtime'
import type { createService } from './service'

export function View({ service, back }: { service: ReturnType<typeof createService>, back(): void }) {
    return <Node id="${name}">
        <Button id="Add" size={[240, 80]} onClick={service.add}>
            <Label text={service.store.count} bold fontSize={42} />
        </Button>
        <Button id="Back" size={[200, 60]} y={-100} onClick={back}>
            <Label text="返回灯塔" />
        </Button>
    </Node>
}
`)
    write('module.ts', `import { jsx } from '@cocos/runtime/jsx-runtime'
import type { Module } from '@cocos/runtime'
import type { ModuleContext } from '../registry'
import { createService } from './service'
import { View } from './View'

export function createModule({ runtime, back }: ModuleContext): Module {
    const service = createService()
    return {
        onLoad() {},
        onEnter(root, scope) {
            const view = runtime.mount(jsx(View, { service, back }), root, '${name}')
            scope.defer(() => view.destroy())
        },
        onExit() {},
        onUnload() {},
        state: () => ({ count: service.store.count.value })
    }
}
`)
    check(fs.readFileSync(registry, 'utf8') === text, 'MODULE', '注册表已被修改，请手动注册新模块')
    const temp = path.join(dir, '.registry.tmp')
    fs.writeFileSync(temp, next, { flag: 'wx' })
    fs.renameSync(temp, registry)
    return { module: name, directory: dir, message: '已创建模块 · ' + dir }
}
module.exports = { scaffold }
